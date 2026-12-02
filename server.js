// Mesa Virtual: site + servidor "burro" (WebSocket). Só repassa mensagens; nenhuma imagem fica salva aqui.
import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { timingSafeEqual } from 'crypto';
import { networkInterfaces } from 'os';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4321;

// Senha do mestre: defina VTT_HOST_PASS. No Render ela é obrigatória; no seu PC, sem ela vale "nexus123".
const NO_RENDER = !!process.env.RENDER;
const HOST_PASS = process.env.VTT_HOST_PASS || (NO_RENDER ? '' : 'nexus123');
if (!process.env.VTT_HOST_PASS) console.warn(NO_RENDER
  ? 'ATENÇÃO: defina a variável VTT_HOST_PASS no Render, senão ninguém consegue entrar como mestre.'
  : 'Aviso: usando a senha padrão "nexus123". Defina VTT_HOST_PASS para trocar.');
const passOk = p => {
  if (!HOST_PASS || typeof p !== 'string') return false;
  const a = Buffer.from(p), b = Buffer.from(HOST_PASS);
  return a.length === b.length && timingSafeEqual(a, b);
};
const tentativas = new Map(); // IP -> horários das tentativas de senha (máx. 10 por minuto)
const muitas = ip => { const t = Date.now(), a = (tentativas.get(ip) || []).filter(x => t - x < 60000); a.push(t); tentativas.set(ip, a); return a.length > 10; };

const app = express();
app.use(express.static(join(__dirname, 'public')));
app.get('/health', (req, res) => res.send('ok'));
const server = createServer(app);

const wss = new WebSocketServer({ server, maxPayload: 4 * 1024 * 1024 });
const rooms = new Map(); // codigo -> { key, host, players: Map(id, ws), state }
let seq = 0;

const send = (ws, o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
const bcast = (r, o, skip) => r.players.forEach((p, id) => id !== skip && send(p, o));
const roster = r => {
  const o = { t: 'roster', list: [{ n: r.hostName || 'Mestre', h: 1, on: !!r.host }, ...[...r.players.values()].map(p => ({ id: p.id, n: p.name, on: 1 }))] };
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
        h.from = ws.id;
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
      if (!passOk(m.pass)) return send(ws, { t: 'auth-err', msg: HOST_PASS ? 'Senha do mestre incorreta.' : 'O servidor está sem senha de mestre (VTT_HOST_PASS).' });
      if (typeof m.room !== 'string' || typeof m.key !== 'string' || m.room.length > 20) return;
      let r = rooms.get(m.room);
      if (!r) { r = { key: m.key, host: null, players: new Map(), state: null }; rooms.set(m.room, r); }
      else r.key = m.key; // a senha já provou que é o mestre
      if (r.host && r.host !== ws) r.host.close();
      r.host = ws; ws.room = m.room; ws.name = r.hostName = String(m.name || 'Mestre').slice(0, 20);
      send(ws, { t: 'hosted' });
      bcast(r, { t: 'host-status', on: true });
      roster(r);
    } else if (m.t === 'join') {
      const r = rooms.get(m.room);
      if (!r) return send(ws, { t: 'err', msg: 'Sala não encontrada. Peça um novo convite ao mestre.' });
      r.players.set(ws.id, ws); ws.room = m.room; ws.name = String(m.name || 'Jogador').slice(0, 20);
      send(ws, { t: 'joined', id: ws.id, state: r.state, hostOn: !!r.host });
      roster(r);
    } else if (!room) {
      return;
    } else if (ws === room.host) {
      if (m.t === 'sig') return send(room.players.get(m.to), { t: 'sig', d: m.d });
      if (m.t === 'state') room.state = m.state;
      if (m.t === 'state' || m.t === 'mv' || m.t === 'ms') bcast(room, m, m.from);
    } else if (['need', 'mv', 'upd', 'sig', 'dr', 'de', 'dc', 'fg', 'sc', 'ms'].includes(m.t)) {
      send(room.host, { ...m, from: ws.id });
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
