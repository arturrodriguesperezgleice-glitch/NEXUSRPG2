// Mesa Virtual: site + servidor "burro" (WebSocket). Só repassa mensagens; nenhuma imagem fica salva aqui.
import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { timingSafeEqual, randomBytes, scryptSync } from 'crypto';
import { networkInterfaces } from 'os';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4321;

// Senha do mestre: não existe senha global. A senha que o host digita no site ao abrir a sala pela
// primeira vez vira a senha daquela sala (guardada só como hash, na memória do servidor).
const senhas = new Map(); // codigo da sala -> { salt, hash }
const MAX_SENHAS = 5000;
const hashSenha = (p, salt) => scryptSync(p, salt, 32);
const b64 = b => b.toString('base64');
const phDe = reg => ({ s: b64(reg.salt), h: b64(reg.hash) }); // verificador que o host guarda no HD dele
const phLido = ph => { // aceita só o formato certo
  if (!ph || typeof ph.s !== 'string' || typeof ph.h !== 'string') return null;
  const salt = Buffer.from(ph.s, 'base64'), hash = Buffer.from(ph.h, 'base64');
  return salt.length === 16 && hash.length === 32 ? { salt, hash } : null;
};
const checaSenha = (codigo, p, ph) => {
  if (typeof p !== 'string' || p.length < 4 || p.length > 100) return 'curta';
  const hd = phLido(ph);
  if (hd) { // o host trouxe o verificador guardado no HD: ele manda, mesmo se o servidor esqueceu ou alguém chegou antes
    if (!timingSafeEqual(hd.hash, hashSenha(p, hd.salt))) return 'errada';
    senhas.set(codigo, hd);
    return 'ok';
  }
  const reg = senhas.get(codigo);
  if (!reg) { // primeira vez desta sala: esta senha passa a valer
    if (senhas.size >= MAX_SENHAS) return 'cheio';
    const salt = randomBytes(16);
    senhas.set(codigo, { salt, hash: hashSenha(p, salt) });
    return 'ok';
  }
  return timingSafeEqual(reg.hash, hashSenha(p, reg.salt)) ? 'ok' : 'errada';
};
const tentativas = new Map(); // IP -> horários das tentativas de senha (máx. 10 por minuto)
const muitas = ip => { const t = Date.now(), a = (tentativas.get(ip) || []).filter(x => t - x < 60000); a.push(t); tentativas.set(ip, a); return a.length > 10; };

const app = express();
app.use(express.static(join(__dirname, 'public')));
app.get('/health', (req, res) => res.send('ok'));
const server = createServer(app);

const wss = new WebSocketServer({ server, maxPayload: 4 * 1024 * 1024 });
// codigo -> { key, host, players: Map(id, ws), states: Map(cena -> estado), def (cena de entrada), valid (Set de cenas), last: Map(nome -> cena) }
const rooms = new Map();
let seq = 0;

const send = (ws, o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
const bcast = (r, o, skip) => r.players.forEach((p, id) => id !== skip && send(p, o));
// Cenas: cada jogador está em uma cena (padrão = cena de entrada). Só recebe o que acontece nela.
const scOf = (r, p) => p.scene || r.def || null;
const sk = sc => sc || '_';
const toScene = (r, sc, o, skip) => { const s = sc || r.def || null; r.players.forEach((p, id) => id !== skip && scOf(r, p) === s && send(p, o)); };
const EMAIL_OK = e => typeof e === 'string' && e.length <= 80 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
const quem = p => ({ t: 'who', id: p.id, n: p.name, email: p.email }); // o e-mail só vai para o mestre (nunca no roster dos jogadores)
const sendScene = (r, p) => { const s = scOf(r, p); send(p, { t: 'state', sc: s, go: 1, state: r.states.get(sk(s)) || { items: [] } }); };
const roster = r => {
  const o = { t: 'roster', list: [{ n: r.hostName || 'Mestre', h: 1, on: !!r.host }, ...[...r.players.values()].map(p => ({ id: p.id, n: p.name, on: 1, sc: scOf(r, p) }))] };
  send(r.host, o); bcast(r, o);
};

wss.on('connection', (ws, req) => {
  ws.id = 'p' + (++seq);
  ws.ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));

  ws.on('message', (data, bin) => {
    const room = rooms.get(ws.room);

    // binário (arquivos): [4 bytes tam][json cabeçalho][dados]
    if (bin) {
      if (!room) return;
      const hl = data.readUInt32BE(0);
      let h;
      try { h = JSON.parse(data.subarray(4, 4 + hl)); } catch { return; }
      if (room.host === ws) { // mestre -> jogador
        const t = room.players.get(h.to);
        if (t && t.readyState === 1) t.send(data, { binary: true });
      } else if (room.host && data.length < 300000) { // jogador -> mestre: marca quem enviou
        h.from = ws.id; h.sc = scOf(room, ws);
        const hb = Buffer.from(JSON.stringify(h)), o = Buffer.alloc(4);
        o.writeUInt32BE(hb.length);
        room.host.send(Buffer.concat([o, hb, data.subarray(4 + hl)]), { binary: true });
      }
      return;
    }

    let m;
    try { m = JSON.parse(data); } catch { return; }

    if (m.t === 'host') {
      if (muitas(ws.ip)) return send(ws, { t: 'auth-err', msg: 'Muitas tentativas. Espere um minuto.' });
      if (typeof m.room !== 'string' || typeof m.key !== 'string' || m.room.length > 20 || !m.room) return;
      const ck = checaSenha(m.room, m.pass, m.ph);
      if (ck !== 'ok') return send(ws, { t: 'auth-err', msg: {
        curta: 'A senha do host precisa ter pelo menos 4 caracteres.',
        errada: 'Senha do host incorreta para esta sala.',
        cheio: 'O servidor atingiu o limite de salas. Tente mais tarde.' }[ck] });
      let r = rooms.get(m.room);
      if (!r) { r = { key: m.key, host: null, players: new Map(), states: new Map(), def: null, valid: null, last: new Map() }; rooms.set(m.room, r); }
      else r.key = m.key; // a senha já provou que é o mestre
      if (r.host && r.host !== ws) r.host.close();
      r.host = ws; ws.room = m.room; ws.name = r.hostName = String(m.name || 'Mestre').slice(0, 20);
      send(ws, { t: 'hosted', ph: phDe(senhas.get(m.room)) });
      r.players.forEach(p => send(ws, quem(p)));
      bcast(r, { t: 'host-status', on: true });
      roster(r);
    } else if (m.t === 'join') {
      const r = rooms.get(m.room);
      if (!r) return send(ws, { t: 'err', msg: 'Sala não encontrada. Peça um novo convite ao mestre.' });
      if (!EMAIL_OK(m.email)) return send(ws, { t: 'err', msg: 'Informe um e-mail válido para entrar.' });
      r.players.set(ws.id, ws); ws.room = m.room; ws.name = String(m.name || 'Jogador').slice(0, 20); ws.email = m.email.trim();
      const back = r.last.get(ws.name.toLowerCase()); // quem caiu e voltou retorna para a própria cena
      if (back && (!r.valid || r.valid.has(back))) ws.scene = back;
      const sc = scOf(r, ws);
      send(r.host, quem(ws));
      send(ws, { t: 'joined', id: ws.id, sc, state: r.states.get(sk(sc)) || null, hostOn: !!r.host });
      roster(r);
    } else if (!room) {
      return;
    } else if (ws === room.host) {
      if (m.t === 'sig') return send(room.players.get(m.to), { t: 'sig', d: m.d });
      if (m.t === 'tell') { // mensagem do mestre para um jogador (to = id) ou para todos de uma cena (to = '*')
        if (m.to === '*') return typeof m.sc === 'string' && m.sc.length <= 20 ? toScene(room, m.sc, { t: 'tell', d: m.d }) : undefined;
        return send(room.players.get(m.to), { t: 'tell', d: m.d });
      }
      if (m.sc !== undefined && (typeof m.sc !== 'string' || m.sc.length > 20)) return;
      if (m.t === 'state') room.states.set(sk(m.sc || room.def), m.state);
      if (m.t === 'scenes' && Array.isArray(m.list)) { // lista de cenas e cena de entrada
        const ids = m.list.filter(x => typeof x === 'string' && x.length <= 20).slice(0, 60);
        room.valid = new Set(ids);
        room.def = room.valid.has(m.def) ? m.def : ids[0] || null;
        for (const k of [...room.states.keys()]) if (k !== '_' && !room.valid.has(k)) room.states.delete(k);
        room.players.forEach(p => { if (p.scene && !room.valid.has(p.scene)) { p.scene = null; sendScene(room, p); } });
        roster(room);
      }
      if (m.t === 'go' && typeof m.sc === 'string' && (!room.valid || room.valid.has(m.sc))) { // manda jogador(es) para outra cena
        const alvo = m.to === '*' ? [...room.players.values()] : [room.players.get(m.to)].filter(Boolean);
        for (const p of alvo) { p.scene = m.sc; room.last.set(String(p.name).toLowerCase(), m.sc); sendScene(room, p); }
        roster(room);
      }
      if (m.t === 'state' || m.t === 'mv' || m.t === 'ms') toScene(room, m.sc, m, m.from);
    } else if (['need', 'mv', 'upd', 'sig', 'dr', 'de', 'dc', 'fg', 'sc', 'ms', 'au', 'lk', 'tm', 'mem', 'memq'].includes(m.t)) {
      send(room.host, { ...m, from: ws.id, sc: scOf(room, ws) });
    }
  });

  ws.on('close', () => {
    const r = rooms.get(ws.room);
    if (!r) return;
    if (r.host === ws) { r.host = null; bcast(r, { t: 'host-status', on: false }); roster(r); }
    else if (r.players.delete(ws.id)) roster(r);
    if (!r.host && !r.players.size) rooms.delete(ws.room);
  });
});

// mantém as conexões vivas no Render
setInterval(() => wss.clients.forEach(w => {
  if (!w.alive) return w.terminate();
  w.alive = false; w.ping();
}), 25000);

server.listen(PORT, () => {
  console.log(`Mesa virtual: http://localhost:${PORT}`);
  for (const l of Object.values(networkInterfaces())) for (const i of l || [])
    if (i.family === 'IPv4' && !i.internal) console.log(`Mesma rede Wi-Fi: http://${i.address}:${PORT}`);
});
