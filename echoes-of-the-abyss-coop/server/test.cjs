'use strict';
const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { WebSocket } = require('ws'),
  { createRelay } = require('./index.cjs');
function read(s, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      s.off('message', on);
      reject(Error('Timeout ' + type));
    }, 3000);
    function on(raw) {
      const m = JSON.parse(raw);
      if (m.type === type) {
        clearTimeout(timer);
        s.off('message', on);
        resolve(m);
      }
    }
    s.on('message', on);
  });
}
async function socket(url, origin = 'http://test.local') {
  const s = new WebSocket(url, { origin });
  await new Promise((resolve, reject) => {
    s.once('open', resolve);
    s.once('error', reject);
  });
  return s;
}
const send = (s, m) => s.send(JSON.stringify(m)),
  profile = { name: 'Test', look: { head: 'mint', body: 'mint' }, meta: {} };
test('rooms, roles, isolation, capacity, disconnect and malformed packets', async () => {
  const app = createRelay({ origins: 'http://test.local' });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = 'ws://127.0.0.1:' + app.server.address().port + '/coop';
  const sockets = [];
  try {
    const host = await socket(url);
    sockets.push(host);
    let msg = read(host, 'room');
    send(host, { type: 'create', protocol: 2, profile });
    const room = await msg;
    assert.match(room.code, /^[0-9A-F]{10}$/);
    const guest = await socket(url);
    sockets.push(guest);
    msg = read(guest, 'error');
    send(guest, { type: 'join', protocol: 2, code: '0000000000', profile });
    assert.match((await msg).message, /introuvable/);
    const readyH = read(host, 'ready'),
      readyG = read(guest, 'ready'),
      stateH = read(host, 'lobby_state'),
      stateG = read(guest, 'lobby_state');
    send(guest, { type: 'join', protocol: 2, code: room.code, profile });
    await readyH;
    await readyG;
    const initialH = await stateH,
      initialG = await stateG;
    assert.deepEqual(
      initialH.players.map(p => p.ready),
      [true, false],
    );
    assert.deepEqual(
      initialG.players.map(p => !!p.profile),
      [true, true],
    );
    const third = await socket(url);
    sockets.push(third);
    msg = read(third, 'error');
    send(third, { type: 'join', protocol: 2, code: room.code, profile });
    assert.match((await msg).message, /complet/);
    msg = read(host, 'error');
    send(host, { type: 'start' });
    assert.match((await msg).message, /prêt/);
    const updated = read(host, 'lobby_state');
    send(guest, {
      type: 'lobby_update',
      profile: { ...profile, look: { head: 'red', body: 'blue' } },
      ready: true,
    });
    const lobby = await updated;
    assert.equal(lobby.players[1].profile.look.head, 'red');
    assert.equal(lobby.players[1].ready, true);
    const hstart = read(host, 'start'),
      gstart = read(guest, 'start');
    send(host, { type: 'start' });
    await hstart;
    await gstart;
    msg = read(host, 'input');
    send(guest, { type: 'input', data: { keys: { d: true }, seq: 1 } });
    assert.equal((await msg).data.keys.d, true);
    msg = read(guest, 'state');
    send(host, { type: 'state', data: { floor: 2 } });
    assert.equal((await msg).data.floor, 2);
    let illicit = 0;
    host.on('message', raw => {
      if (JSON.parse(raw).type === 'state') illicit++;
    });
    send(guest, { type: 'state', data: { floor: 999 } });
    await new Promise(r => setTimeout(r, 30));
    assert.equal(illicit, 0);
    const ended = read(host, 'ended');
    guest.close();
    assert.match((await ended).message, /quitté/);
    assert.equal(app.rooms.size, 0);
    const bad = await socket(url);
    sockets.push(bad);
    const closed = new Promise(r => bad.once('close', r));
    bad.send('not-json');
    assert.equal(await closed, 1007);
    await assert.rejects(socket(url, 'http://evil.invalid'));
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});

// ---------- Étape 5 : chat, expulsion, reconnexion ----------
async function relay(opts = {}) {
  const app = createRelay({ origins: 'http://test.local', ...opts });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  return { app, url: 'ws://127.0.0.1:' + app.server.address().port + '/coop' };
}
const caps = ['chat', 'kick', 'rejoin'];
async function pair(url, sockets, { start = false, hostCaps = caps, guestCaps = caps } = {}) {
  const host = await socket(url);
  sockets.push(host);
  let msg = read(host, 'room');
  send(host, {
    type: 'create',
    protocol: 2,
    caps: hostCaps,
    profile: { ...profile, name: 'Aube' },
  });
  const room = await msg;
  const guest = await socket(url);
  sockets.push(guest);
  msg = read(guest, 'room');
  const lobby = read(host, 'ready');
  send(guest, {
    type: 'join',
    protocol: 2,
    caps: guestCaps,
    code: room.code,
    profile: { ...profile, name: 'Mina' },
  });
  const joined = await msg;
  await lobby;
  if (start) {
    const ready = read(host, 'lobby_state');
    send(guest, { type: 'lobby_update', profile, ready: true });
    await ready;
    const started = read(guest, 'start');
    send(host, { type: 'start' });
    await started;
  }
  return { host, guest, code: room.code, hostToken: room.token, guestToken: joined.token };
}
test('the relay announces its features and gives each player a secret token', async () => {
  const { app, url } = await relay();
  const sockets = [];
  try {
    const health = await new Promise((resolve, reject) =>
      require('node:http')
        .get(url.replace('ws:', 'http:').replace('/coop', '/health'), res => {
          let body = '';
          res.on('data', c => (body += c));
          res.on('end', () => resolve(JSON.parse(body)));
        })
        .on('error', reject),
    );
    assert.deepEqual(health, { ok: true, protocol: 2, features: caps });
    const { hostToken, guestToken } = await pair(url, sockets);
    assert.match(hostToken, /^[0-9a-f]{32}$/);
    const { host } = await pair(url, sockets);
    const pong = read(host, 'pong');
    send(host, { type: 'ping' });
    await pong;
    assert.match(guestToken, /^[0-9a-f]{32}$/);
    assert.notEqual(hostToken, guestToken);
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
test('a guest who leaves the lobby frees the seat, the host keeps the room', async () => {
  const { app, url } = await relay();
  const sockets = [];
  try {
    const { host, guest, code } = await pair(url, sockets);
    const state = read(host, 'lobby_state');
    guest.close();
    const lobby = await state;
    assert.equal(lobby.players[1].profile, null);
    assert.equal(app.rooms.size, 1);
    const next = await socket(url);
    sockets.push(next);
    const room = read(next, 'room');
    send(next, { type: 'join', protocol: 2, code, profile });
    assert.equal((await room).role, 'guest');
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
test('the host can remove the guest from the lobby, who cannot come straight back', async () => {
  const { app, url } = await relay({ kickBanMs: 300 });
  const sockets = [];
  try {
    const { host, guest, code } = await pair(url, sockets);
    const ended = read(guest, 'ended'),
      state = read(host, 'lobby_state');
    send(guest, { type: 'kick' }); // seul l'hôte peut expulser
    await new Promise(r => setTimeout(r, 30));
    assert.equal(app.rooms.get(code).peers.length, 2);
    send(host, { type: 'kick' });
    assert.match((await ended).message, /retiré/);
    assert.equal((await state).players[1].profile, null);
    const again = await socket(url);
    sockets.push(again);
    let msg = read(again, 'error');
    send(again, { type: 'join', protocol: 2, code, profile });
    assert.match((await msg).message, /retiré de ce salon/);
    await new Promise(r => setTimeout(r, 350));
    const later = await socket(url);
    sockets.push(later);
    msg = read(later, 'room');
    send(later, { type: 'join', protocol: 2, code, profile });
    assert.equal((await msg).role, 'guest', 'après le délai, on peut revenir');
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
test('chat messages reach both players, cleaned, short and not too fast', async () => {
  const { app, url } = await relay();
  const sockets = [];
  try {
    const { host, guest } = await pair(url, sockets);
    const atHost = read(host, 'chat'),
      atGuest = read(guest, 'chat');
    send(guest, { type: 'chat', text: '  Salut\u0007 <b>toi</b>  ' });
    const [h, g] = [await atHost, await atGuest];
    assert.deepEqual([h.from, h.name, h.text], ['guest', 'Mina', 'Salut  <b>toi</b>']);
    assert.equal(g.text, h.text);
    const long = read(host, 'chat');
    send(host, { type: 'chat', text: 'x'.repeat(500) });
    assert.equal((await long).text.length, 200);
    for (let i = 0; i < 4; i++) send(guest, { type: 'chat', text: 'spam ' + i });
    const refused = read(guest, 'chat_refused');
    send(guest, { type: 'chat', text: 'un de trop' });
    assert.match((await refused).message, /Doucement/);
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
test('a player cut off during the run comes back with the token, in time', async () => {
  const { app, url } = await relay();
  const sockets = [];
  try {
    const { host, guest, code, guestToken } = await pair(url, sockets, { start: true });
    const lost = read(host, 'peer_lost');
    guest.terminate();
    assert.equal((await lost).grace, 30);
    const intruder = await socket(url);
    sockets.push(intruder);
    let msg = read(intruder, 'error');
    send(intruder, { type: 'rejoin', protocol: 2, code, token: 'f'.repeat(32) });
    assert.match((await msg).message, /Impossible de reprendre/);
    const back = await socket(url);
    sockets.push(back);
    msg = read(back, 'rejoined');
    const hostBack = read(host, 'peer_back');
    send(back, { type: 'rejoin', protocol: 2, code, token: guestToken });
    assert.equal((await msg).role, 'guest');
    await hostBack;
    msg = read(host, 'input');
    send(back, { type: 'input', data: { keys: { d: true }, seq: 9 } });
    assert.equal((await msg).data.seq, 9);
    msg = read(back, 'state');
    send(host, { type: 'state', data: { floor: 3 } });
    assert.equal((await msg).data.floor, 3);
    // L'hôte aussi peut revenir.
    const lostHost = read(back, 'peer_lost');
    host.terminate();
    await lostHost;
    assert.equal(app.rooms.size, 1);
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
test('the run ends when the player does not come back in time', async () => {
  const { app, url } = await relay({ graceMs: 150 });
  const sockets = [];
  try {
    const { host, guest } = await pair(url, sockets, { start: true });
    const lost = read(host, 'peer_lost'),
      ended = read(host, 'ended');
    guest.terminate();
    await lost;
    assert.match((await ended).message, /pas revenu à temps/);
    assert.equal(app.rooms.size, 0);
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
test('older clients without the new features keep the old behaviour', async () => {
  const { app, url } = await relay();
  const sockets = [];
  try {
    const { host, guest } = await pair(url, sockets, {
      start: true,
      hostCaps: null,
      guestCaps: null,
    });
    const ended = read(host, 'ended');
    guest.close();
    assert.match((await ended).message, /quitté/);
    assert.equal(app.rooms.size, 0);
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
test('a new connection with the token replaces a connection that looks alive but is dead', async () => {
  const { app, url } = await relay();
  const sockets = [];
  try {
    const { host, guest, code, guestToken } = await pair(url, sockets, { start: true });
    const oldClosed = new Promise(r => guest.once('close', r)),
      hostBack = read(host, 'peer_back');
    const fresh = await socket(url);
    sockets.push(fresh);
    const rejoined = read(fresh, 'rejoined');
    send(fresh, { type: 'rejoin', protocol: 2, code, token: guestToken });
    assert.equal((await rejoined).role, 'guest');
    await hostBack;
    await oldClosed;
    const room = app.rooms.get(code);
    assert.equal(room.peers.length, 2);
    assert.deepEqual(
      room.peers.map(p => p.role),
      ['host', 'guest'],
    );
    const input = read(host, 'input');
    send(fresh, { type: 'input', data: { keys: {}, seq: 4 } });
    assert.equal((await input).data.seq, 4);
    // Le salon (pas encore lancé) ne se reprend pas : on recrée simplement un salon.
    const other = await pair(url, sockets);
    const late = await socket(url);
    sockets.push(late);
    const refused = read(late, 'error');
    send(late, { type: 'rejoin', protocol: 2, code: other.code, token: other.guestToken });
    assert.match((await refused).message, /Impossible de reprendre/);
  } finally {
    for (const s of sockets) s.terminate();
    await app.close();
  }
});
