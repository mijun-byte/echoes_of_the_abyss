'use strict';
const http = require('node:http'),
  crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
// Fonctions en plus du protocole 2, annoncées dans /health et dans le message « room » :
// chat, expulsion depuis le salon, reconnexion après une coupure courte. Un client qui ne les
// annonce pas (ancienne version) garde exactement l'ancien comportement.
const FEATURES = ['chat', 'kick', 'rejoin'];
const CHAT = { max: 200, burst: 5, window: 5000 };
function createRelay({
  origins = process.env.ALLOWED_ORIGINS ||
    'https://mijun-byte.github.io,http://localhost:8080,http://127.0.0.1:8080',
  maxRooms = 100,
  graceMs = 30000, // temps laissé à un joueur coupé pour revenir dans une partie lancée
  kickBanMs = 120000, // un joueur retiré ne peut pas revenir dans ce salon pendant ce temps
} = {}) {
  const allowed = new Set(
      origins
        .split(',')
        .map(s => s.trim())
        .filter(Boolean),
    ),
    rooms = new Map();
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.writeHead(req.url === '/health' ? 200 : 404);
    res.end(
      JSON.stringify(
        req.url === '/health'
          ? { ok: true, protocol: 2, features: FEATURES }
          : { error: 'Not found' },
      ),
    );
  });
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 256 * 1024,
    perMessageDeflate: false,
  });
  const send = (s, m) => {
    if (s?.readyState === WebSocket.OPEN) {
      if (s.bufferedAmount > 1024 * 1024) {
        s.close(1013, 'Slow connection');
        return;
      }
      s.send(JSON.stringify(m));
    }
  };
  const fail = (s, message) => send(s, { type: 'error', message });
  const lobbyState = room => ({
    type: 'lobby_state',
    players: ['host', 'guest'].map(role => {
      const peer = room.peers.find(p => p.role === role);
      return peer
        ? { profile: peer.profile, ready: !!peer.ready }
        : { profile: null, ready: false };
    }),
  });
  const broadcastLobby = room => {
    const state = lobbyState(room);
    for (const peer of room.peers) send(peer, state);
  };
  const token = () => crypto.randomBytes(16).toString('hex');
  // Ferme le salon : chaque joueur encore là reçoit le message (compris par toutes les versions).
  function endRoom(code, message, except = null) {
    const room = rooms.get(code);
    if (!room) return;
    rooms.delete(code);
    clearTimeout(room.graceTimer);
    for (const peer of room.peers) {
      peer.code = null;
      if (peer !== except) {
        send(peer, { type: 'ended', message });
        peer.close(1000);
      }
    }
  }
  function leave(s) {
    const code = s.code,
      room = rooms.get(code);
    if (!room || !room.peers.includes(s)) return;
    s.code = null;
    const quit = 'Ton partenaire a quitté le salon. L’expédition coop est terminée.';
    // Dans le salon, l'invité qui part libère sa place : l'hôte garde son salon et son code.
    if (!room.started && s.role === 'guest') {
      room.peers = room.peers.filter(p => p !== s);
      broadcastLobby(room);
      return;
    }
    // Partie lancée : un client récent a quelques secondes pour revenir (même jeton).
    if (room.started && s.caps?.includes('rejoin') && !room.lost) {
      room.peers = room.peers.filter(p => p !== s);
      const other = room.peers[0];
      if (!other) return endRoom(code, quit);
      room.lost = { role: s.role, token: s.token, profile: s.profile, caps: s.caps };
      send(other, { type: 'peer_lost', grace: Math.round(graceMs / 1000) });
      room.graceTimer = setTimeout(
        () =>
          endRoom(code, 'Ton partenaire n’est pas revenu à temps. L’expédition coop est terminée.'),
        graceMs,
      );
      room.graceTimer.unref?.();
      return;
    }
    endRoom(code, quit, s);
  }
  server.on('upgrade', (req, socket, head) => {
    if (
      req.url !== '/coop' ||
      !allowed.has(req.headers.origin) ||
      wss.clients.size >= maxRooms * 2
    ) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, s => wss.emit('connection', s, req));
  });
  wss.on('connection', (s, req) => {
    s.ip =
      String(req?.headers?.['x-forwarded-for'] || '')
        .split(',')[0]
        .trim() ||
      req?.socket?.remoteAddress ||
      '';
    s.chat = [];
    s.alive = true;
    s.created = Date.now();
    s.window = Date.now();
    s.count = 0;
    s.joinTries = 0;
    s.on('pong', () => (s.alive = true));
    s.on('error', () => {});
    s.on('close', () => leave(s));
    s.on('message', (raw, binary) => {
      if (binary) return s.close(1003);
      const now = Date.now();
      if (now - s.window > 1000) {
        s.window = now;
        s.count = 0;
      }
      if (++s.count > 90) return s.close(1008, 'Rate limit');
      let m;
      try {
        m = JSON.parse(raw.toString());
      } catch {
        return s.close(1007);
      }
      if (!m || typeof m !== 'object') return;
      if (m.type === 'create' || m.type === 'join') {
        if (s.code) return fail(s, 'Tu es déjà dans un salon.');
        if (++s.joinTries > 12) return s.close(1008);
        if (m.protocol !== 2)
          return fail(s, 'Versions incompatibles : actualisez tous les deux le jeu.');
        if (!m.profile || JSON.stringify(m.profile).length > 4096)
          return fail(s, 'Profil invalide.');
        s.caps = Array.isArray(m.caps) ? FEATURES.filter(f => m.caps.includes(f)) : [];
        s.token = token();
        if (m.type === 'create') {
          if (rooms.size >= maxRooms) return fail(s, 'Serveur complet, réessaie plus tard.');
          let code;
          do {
            code = crypto.randomBytes(5).toString('hex').toUpperCase();
          } while (rooms.has(code));
          s.code = code;
          s.role = 'host';
          s.profile = m.profile;
          s.ready = true;
          const room = { peers: [s], started: false, kicked: new Map() };
          rooms.set(code, room);
          send(s, { type: 'room', role: 'host', code, token: s.token, features: FEATURES });
          broadcastLobby(room);
        } else {
          const code = typeof m.code === 'string' ? m.code.toUpperCase().trim() : '';
          const room = rooms.get(code);
          if (!room || room.started || room.peers.length !== 1)
            return fail(s, 'Salon introuvable, complet ou déjà lancé.');
          if ((room.kicked.get(s.ip) || 0) > Date.now())
            return fail(
              s,
              'L’hôte t’a retiré de ce salon. Attends deux minutes ou demande un nouveau code.',
            );
          s.code = code;
          s.role = 'guest';
          s.profile = m.profile;
          s.ready = false;
          room.peers.push(s);
          send(s, { type: 'room', role: 'guest', code, token: s.token, features: FEATURES });
          broadcastLobby(room);
          for (const peer of room.peers)
            send(peer, { type: 'ready', profiles: room.peers.map(p => p.profile) });
        }
        return;
      }
      // Battement de cœur : le client vérifie que le serveur l'entend encore.
      if (m.type === 'ping') return send(s, { type: 'pong' });
      // Retour d'un joueur coupé : même salon, même rôle, prouvé par son jeton.
      if (m.type === 'rejoin') {
        if (s.code) return fail(s, 'Tu es déjà dans un salon.');
        if (++s.joinTries > 12) return s.close(1008);
        const code = typeof m.code === 'string' ? m.code.toUpperCase().trim() : '',
          room = rooms.get(code),
          same = t =>
            typeof m.token === 'string' &&
            typeof t === 'string' &&
            m.token.length === t.length &&
            crypto.timingSafeEqual(Buffer.from(m.token), Buffer.from(t)),
          // L'ancienne connexion peut sembler encore ouverte (Wi-Fi coupé) : le jeton la remplace.
          stale = room?.started ? room.peers.find(p => same(p.token)) : null,
          from = stale || (room?.lost && same(room.lost.token) ? room.lost : null);
        if (!from) return fail(s, 'Impossible de reprendre : la partie est terminée.');
        if (stale) {
          room.peers = room.peers.filter(p => p !== stale);
          stale.code = null;
          stale.terminate();
        } else {
          clearTimeout(room.graceTimer);
          room.lost = null;
        }
        Object.assign(s, {
          code,
          role: from.role,
          token: from.token,
          profile: from.profile,
          caps: from.caps,
          ready: true,
        });
        room.peers.push(s);
        room.peers.sort((a, b) => (a.role === 'host' ? -1 : 1) - (b.role === 'host' ? -1 : 1));
        send(s, { type: 'rejoined', role: s.role, code });
        for (const peer of room.peers) if (peer !== s) send(peer, { type: 'peer_back' });
        return;
      }
      const room = rooms.get(s.code);
      if (!room) return;
      const other = room.peers.find(p => p !== s);
      if (m.type === 'chat') {
        const now = Date.now();
        s.chat = s.chat.filter(t => now - t < CHAT.window);
        if (s.chat.length >= CHAT.burst)
          return send(s, { type: 'chat_refused', message: 'Doucement : attends un instant.' });
        const text = String(m.text ?? '')
          .replace(/[\u0000-\u001f\u007f]/g, ' ')
          .trim()
          .slice(0, CHAT.max);
        if (!text) return;
        s.chat.push(now);
        const name = String(s.profile?.name || (s.role === 'host' ? 'Hôte' : 'Invité')).slice(
          0,
          20,
        );
        for (const peer of room.peers)
          send(peer, { type: 'chat', from: s.role, name, text, at: now });
        return;
      }
      if (m.type === 'kick' && s.role === 'host' && !room.started) {
        const guest = room.peers.find(p => p.role === 'guest');
        if (!guest) return;
        room.kicked.set(guest.ip, Date.now() + kickBanMs);
        room.peers = room.peers.filter(p => p !== guest);
        guest.code = null;
        send(guest, { type: 'ended', message: 'L’hôte t’a retiré du salon.' });
        guest.close(1000);
        broadcastLobby(room);
        return;
      }
      if (m.type === 'lobby_update' && !room.started) {
        if (m.profile && JSON.stringify(m.profile).length <= 4096) s.profile = m.profile;
        if (s.role === 'guest' && typeof m.ready === 'boolean') s.ready = m.ready;
        broadcastLobby(room);
        return;
      }
      if (m.type === 'start' && s.role === 'host' && room.peers.length === 2 && !room.started) {
        if (!room.peers.every(p => p.ready && p.profile))
          return fail(s, 'Attends que ton partenaire soit prêt avant de lancer.');
        room.started = true;
        for (const peer of room.peers) send(peer, { type: 'start' });
        return;
      }
      if (!room.started) return;
      if (m.type === 'input' && s.role === 'guest') {
        if (!m.data || JSON.stringify(m.data).length > 2048) return s.close(1009);
        send(other, { type: 'input', data: m.data });
      } else if (m.type === 'state' && s.role === 'host') {
        if (!m.data || typeof m.data !== 'object') return;
        send(other, { type: 'state', data: m.data });
      }
    });
  });
  const timer = setInterval(() => {
    for (const s of wss.clients) {
      if (!s.alive || (!s.code && Date.now() - s.created > 60000)) {
        s.terminate();
        continue;
      }
      s.alive = false;
      s.ping();
    }
  }, 15000);
  timer.unref();
  server.on('close', () => clearInterval(timer));
  return {
    server,
    wss,
    rooms,
    close: () => {
      clearInterval(timer);
      for (const s of wss.clients) s.terminate();
      wss.close();
      return new Promise(r => server.close(r));
    },
  };
}
if (require.main === module) {
  const app = createRelay();
  app.server.listen(Number(process.env.PORT) || 3000, '0.0.0.0', () =>
    console.log('Abyss relay ready'),
  );
  process.on('SIGTERM', () => app.close().then(() => process.exit(0)));
}
module.exports = { createRelay };
