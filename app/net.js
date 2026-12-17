// Snow Day multiplayer connection (main process).
// Talks to the Snow Day server over one WebSocket. Everything here is optional: when you're
// offline, haven't turned multiplayer on, or the server is down, the game works exactly as before.
'use strict';
const fs = require('fs');
const path = require('path');

const PING_MS = 25000;
const REQ_TIMEOUT = 9000;

function createNet(opts) {
  const { dir, store, getSettings, emit, log } = opts;
  const file = path.join(dir, 'online.json');       // kept apart from progress.json so sharing progress never shares the key
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch (e) { saved = {}; }
  const persist = () => { try { fs.writeFileSync(file, JSON.stringify(saved), { mode: 0o600 }); } catch (e) { log('online.json: ' + e.message); } };

  let ws = null, status = 'off', lastError = null, backoff = 2000, retryTimer = null, pingTimer = null, invTimer = null, statsTimer = null, rid = 0;
  const pending = new Map();
  const S = { me: null, friends: new Map(), requests: [], blocked: [], lobby: { code: null, members: [] }, chat: [], mailbox: new Map(), outbox: new Map(), daily: null, trade: null, board: null };

  function state() {
    return {
      status, error: lastError, server: serverUrl(), enabled: !!getSettings().online,
      me: S.me, friends: [...S.friends.values()].sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name)),
      requests: S.requests, blocked: S.blocked, lobby: S.lobby, chat: S.chat.slice(-60), mailbox: [...S.mailbox.values()].sort((a, b) => b.at - a.at),
      daily: S.daily, trade: S.trade, board: S.board, online: [...S.friends.values()].filter((f) => f.online).length,
    };
  }
  const changed = (why) => emit('state', state(), why);

  function serverUrl() {
    let u = String(getSettings().server || '').trim();
    if (!u) return '';
    if (/^https:\/\//i.test(u)) u = 'wss://' + u.slice(8);
    else if (/^http:\/\//i.test(u)) u = 'ws://' + u.slice(7);
    else if (!/^wss?:\/\//i.test(u)) u = 'wss://' + u;          // a bare address: always encrypted
    if (!/\/ws$/.test(u)) u = u.replace(/\/+$/, '') + '/ws';
    return u;
  }

  // ---------- connection ----------
  function connect() {
    clearTimeout(retryTimer);
    const st = getSettings();
    if (!st.online || !serverUrl()) { setStatus('off'); return; }
    if (typeof WebSocket === 'undefined') { setStatus('error', 'This version of Electron has no WebSocket'); return; }
    if (ws) return;
    setStatus('connecting');
    let sock;
    try { sock = new WebSocket(serverUrl()); } catch (e) { setStatus('offline', e.message); return retry(); }
    ws = sock;
    // a connection that never opens (firewall, wrong address) gives up after 10 s
    const openTimer = setTimeout(() => { if (sock.readyState !== 1) { lastError = "Can't reach the Snow Day server"; dropped(sock); try { sock.close(); } catch (e) {} } }, 10000);
    sock.onopen = () => {
      clearTimeout(openTimer);
      backoff = 2000;
      const tz = new Date().getTimezoneOffset();
      if (saved.token && saved.server === serverUrl()) raw({ t: 'hello', token: saved.token, tz, rid: 'hello' });
      else raw({ t: 'register', name: st.playerName || 'Snow friend', tz, rid: 'hello' });
    };
    sock.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } onMessage(m); };
    sock.onclose = () => { clearTimeout(openTimer); dropped(sock); };
    sock.onerror = () => { lastError = "Can't reach the Snow Day server"; };
  }
  function dropped(sock) {
      if (sock._dropped) return;
      sock._dropped = true;
      if (ws === sock) ws = null;
      clearInterval(pingTimer);
      for (const [, p] of pending) p.reject(new Error('offline'));
      pending.clear();
      for (const f of S.friends.values()) f.online = false;
      S.lobby = { code: S.lobby.code, members: [] };
      if (getSettings().online && serverUrl()) { setStatus('offline', lastError); retry(); } else setStatus('off');
  }
  function retry() { clearTimeout(retryTimer); retryTimer = setTimeout(connect, backoff); backoff = Math.min(60000, backoff * 1.8); }
  function disconnect() { clearTimeout(retryTimer); if (ws) { const s = ws; ws = null; try { s.close(); } catch (e) {} } setStatus('off'); }
  function setStatus(s, err) { status = s; lastError = err || (s === 'online' ? null : lastError); changed('status'); }
  function raw(o) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; }
  function req(o) {
    return new Promise((resolve, reject) => {
      if (status !== 'online') return reject(new Error('offline'));
      const id = ++rid;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('timeout')); }, REQ_TIMEOUT);
      pending.set(id, { resolve: (m) => { clearTimeout(timer); resolve(m); }, reject: (e) => { clearTimeout(timer); reject(e); } });
      raw({ ...o, rid: id });
    });
  }

  // ---------- incoming ----------
  function onMessage(m) {
    if (m.rid === 'hello') {
      if (m.t === 'welcome') {
        if (m.token) { saved = { token: m.token, server: serverUrl() }; persist(); }
        S.me = m.me; S.chat = []; S.mailbox.clear();
        setStatus('online');
        clearInterval(pingTimer); pingTimer = setInterval(() => raw({ t: 'ping' }), PING_MS);
        syncInventory(true); syncStats(); syncProfile();
        if (saved.lobby && !m.me.lobby) req({ t: 'lobby-join', code: saved.lobby }).catch(() => { saved.lobby = null; persist(); });
      } else if (m.code === 'bad-token') {
        // the account is gone (new server?): start fresh
        saved = {}; persist();
        try { ws.close(); } catch (e) {}
      } else { lastError = m.code === 'too-many-accounts' ? 'Too many new accounts from this network today' : 'Could not sign in'; try { ws.close(); } catch (e) {} }
      return;
    }
    if (m.rid != null && pending.has(m.rid)) { const p = pending.get(m.rid); pending.delete(m.rid); p.resolve(m); }
    switch (m.t) {
      case 'me': S.me = m.me; changed('me'); break;
      case 'friends': S.friends = new Map(m.list.map((f) => [f.id, f])); changed('friends'); break;
      case 'friend': { const was = S.friends.get(m.friend.id); S.friends.set(m.friend.id, m.friend); S.requests = S.requests.filter((r) => r.id !== m.friend.id); changed('friends'); if (m.added && !was) emit('toast', `${m.friend.name} is now your friend!`); break; }
      case 'unfriend': S.friends.delete(m.id); changed('friends'); break;
      case 'requests': S.requests = m.list; changed('requests'); break;
      case 'friend-request': if (!S.requests.some((r) => r.id === m.from.id)) S.requests.push(m.from); changed('requests'); emit('toast', `${m.from.name} wants to be friends`); break;
      case 'blocked': S.blocked = m.list; changed('blocked'); break;
      case 'presence': { const f = S.friends.get(m.id); if (f) { const was = f.online; f.online = m.online; f.seen = m.seen; changed('presence'); if (m.online && !was) emit('presence', f); } break; }
      case 'daily': S.daily = { free: m.free, freeMax: m.freeMax, items: m.items, itemsMax: m.itemsMax }; changed('daily'); break;
      case 'lobby': S.lobby = { code: m.code, members: m.members || [] }; saved.lobby = m.code; persist(); changed('lobby'); emit('lobby', S.lobby); break;
      case 'chat': S.chat.push({ from: m.from, name: m.name, avatar: m.avatar, text: m.text, at: m.at }); if (S.chat.length > 120) S.chat.shift(); changed('chat'); emit('chat', m); break;
      case 'poke': emit('poke', m); break;
      case 'news': emit('news', m); break;
      case 'mail-in': if (!S.mailbox.has(m.mail.id)) { S.mailbox.set(m.mail.id, m.mail); emit('mail-in', m.mail, !!m.late); changed('mail'); } break;   // mail-in first: main holds it back until the truck drops it off
      case 'mail-landed': { const o = S.outbox.get(m.id) || {}; S.outbox.delete(m.id); emit('mail-landed', { ...o, id: m.id, status: m.status || 'delivered', toName: m.toName || (o.to && o.to.name) || 'your friend', toAvatar: m.toAvatar || (o.to && o.to.avatar) || 'snowman' }); break; }
      case 'trade': S.trade = m.trade.status === 'open' ? m.trade : (S.trade && S.trade.id === m.trade.id ? { ...m.trade } : S.trade); changed('trade'); emit('trade', m.trade); break;
      case 'trade-done': applyTrade(m); break;
      case 'err': if (m.code === 'too-big' || m.code === 'slow-down') log('server: ' + m.code); break;
    }
  }

  // ---------- keeping the server's copy of your collection current ----------
  const sendInv = () => raw({ t: 'inv', owned: store.get().owned, spares: store.spares() });
  function syncInventory(now) {
    clearTimeout(invTimer);
    if (now) sendInv();            // right away (at sign-in, before the profile, which needs it)
    else invTimer = setTimeout(sendInv, 1500);
  }
  function syncStats() {
    const s = store.get();
    raw({ t: 'stats', weekKeys: store.weekKeys(), pass: store.passInfo().level, ach: Object.keys(s.achievements || {}).length });
    clearTimeout(statsTimer); statsTimer = setTimeout(syncStats, 5 * 60 * 1000);
  }
  function syncProfile() {
    const eq = store.get().equipped;
    const av = (eq.avatar || 'avatar-snowman').replace(/^avatar-/, ''), co = (eq.mail || 'mail-polar-post').replace(/^mail-/, '');
    const want = {};
    if (S.me && S.me.avatar !== av) want.avatar = av;
    if (S.me && S.me.company !== co) want.company = co;
    const nm = getSettings().playerName;
    if (S.me && nm && nm !== S.me.name) want.name = nm;
    if (Object.keys(want).length) setTimeout(() => req({ t: 'profile', ...want }).then((r) => { if (r.me) { S.me = r.me; changed('me'); } }).catch(() => {}), 300);
  }
  function applyTrade(m) {
    const got = [];
    for (const id of m.lose || []) store.loseItem(id);
    for (const g of m.gain || []) { const r = store.receiveItem(g.item); if (r) got.push(r); }
    S.trade = null;
    changed('trade');
    emit('trade-done', { with: m.with, gain: got, lose: m.lose || [] });
    syncInventory();
  }

  // ---------- actions (each returns a promise of the server's reply) ----------
  const api = {
    state, connect, disconnect,
    reconnect() { disconnect(); connect(); },
    status: () => status,
    syncInventory, syncStats, syncProfile,
    addFriend: (code) => req({ t: 'friend-add', code }),
    addFriendFromLobby: (id) => req({ t: 'friend-add', id }),
    accept: (id) => req({ t: 'friend-accept', id }),
    decline: (id) => req({ t: 'friend-decline', id }).then((r) => { S.requests = S.requests.filter((x) => x.id !== id); changed('requests'); return r; }),
    unfriend: (id) => req({ t: 'friend-remove', id }).then((r) => { S.friends.delete(id); changed('friends'); return r; }),
    block: (id) => req({ t: 'block', id }).then((r) => { S.friends.delete(id); changed('friends'); return r; }),
    unblock: (id) => req({ t: 'unblock', id }).then((r) => { S.blocked = S.blocked.filter((b) => b.id !== id); changed('blocked'); return r; }),
    report: (id, reason, text) => req({ t: 'report', id, reason, text }),
    lobbyCreate: () => req({ t: 'lobby-create' }),
    lobbyJoin: (code) => req({ t: 'lobby-join', code }),
    lobbyLeave: () => req({ t: 'lobby-leave' }).then((r) => { saved.lobby = null; persist(); S.lobby = { code: null, members: [] }; S.chat = []; changed('lobby'); return r; }),
    chat: (text) => req({ t: 'chat', text }),
    poke: (to, kind) => req({ t: 'poke', to, kind }),
    brag: (kind, id, extra) => raw({ t: 'brag', kind, id, ...(extra || {}) }),
    async sendMail(to, kind, item, text) {
      const r = await req({ t: 'mail-send', to, kind, item, text });
      if (r.t === 'mail-sent') {
        if (r.daily) { S.daily = r.daily; changed('daily'); }
        if (r.item) { store.loseItem(r.item); syncInventory(); }
        S.outbox.set(r.id, r);
        emit('mail-out', r);
      }
      return r;
    },
    async openMail(id) {
      const r = await req({ t: 'mail-open', id });
      if (r.t === 'mail-opened') {
        let got = null;
        if (r.result && r.result.item && !r.again) got = store.receiveItem(r.result.item);
        S.mailbox.delete(id); changed('mail');
        syncInventory();
        return { ...r, got };
      }
      return r;
    },
    tradeStart: (withId) => req({ t: 'trade-start', with: withId }),
    tradeSet: (id, items) => req({ t: 'trade-set', id, items }),
    tradeReady: (id, ver, ok) => req({ t: 'trade-ready', id, ver, ok }),
    tradeCancel: (id) => req({ t: 'trade-cancel', id }).then((r) => { S.trade = null; changed('trade'); return r; }),
    async board() { const r = await req({ t: 'board' }); if (r.t === 'board') { S.board = { rows: r.rows, team: r.team }; changed('board'); } return r; },
    teamClaim: () => req({ t: 'team-claim' }),
    // our screen finished showing a friend's plane leave: their plane can fly home now
    mailDone: (id) => raw({ t: 'mail-done', id }),
    forget() { saved = {}; persist(); disconnect(); },
  };
  return api;
}

module.exports = { createNet };
