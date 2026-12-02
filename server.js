
// Mesa Virtual - servidor "burro": só repassa mensagens. Nenhuma imagem fica salva aqui.
import { WebSocketServer } from 'ws';

export function attachVtt(server) {
const wss = new WebSocketServer({ server, maxPayload: 4 * 1024 * 1024 });
const rooms = new Map(); // codigo -> { key, host, players: Map(id, ws), state }
let seq = 0;

const HOST_PASS = process.env.VTT_HOST_PASS || 'nexus123';

const send = (ws, o) => ws && ws.readyState === 1 && ws.send(JSON.stringify(o));
const bcast = (r, o, skip) => r.players.forEach((p, id) => id !== skip && send(p, o));
const roster = r => {
  const o = { t: 'roster', list: [{ n: r.hostName || 'Mestre', h: 1, on: !!r.host }, ...[...r.players.values()].map(p => ({ id: p.id, n: p.name, on: 1 }))] };
  send(r.host, o); bcast(r, o);
};

wss.on('connection', ws => {
  ws.id = 'p' + (++seq);
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));

  ws.on('message', (data, bin) => {
    const room = rooms.get(ws.room);

    // binário (arquivos) vindo do host: [4 bytes tam][json cabeçalho][dados]
    if (bin) {
      if (!room || room.host !== ws) return;
      let h;
      try { h = JSON.parse(data.subarray(4, 4 + data.readUInt32BE(0))); } catch { return; }
      const t = room.players.get(h.to);
      if (t && t.readyState === 1) t.send(data, { binary: true });
      return;
    }

    let m;
    try { m = JSON.parse(data); } catch { return; }

    if (m.t === 'host') {
      if (m.pass !== HOST_PASS) return send(ws, { t: 'auth-err', msg: 'Senha do mestre incorreta.' });
      if (typeof m.room !== 'string' || typeof m.key !== 'string' || m.room.length > 20) return;
      let r = rooms.get(m.room);
      if (!r) { r = { key: m.key, host: null, players: new Map(), state: null }; rooms.set(m.room, r); }
      else if (r.key !== m.key) return send(ws, { t: 'err', msg: 'Esta sala pertence a outro anfitrião.' });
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

}
Analisando