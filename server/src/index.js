// Snow Day multiplayer server.
// One Cloudflare Worker in front of one Durable Object ("World") that keeps everything in SQLite.
// Players connect with a WebSocket to /ws and talk in small JSON messages (see PROTOCOL.md).
//
// Safety rules this file enforces:
//  - Each player has a secret token; only its SHA-256 hash is stored. Tokens are never sent to anyone else.
//  - Every message is size-checked, type-checked and rate-limited. Unknown messages are ignored.
//  - Chat, notes and names are filtered (bad words masked, links removed, control characters stripped).
//  - Mail and trades only between friends; waves/snowballs/chat only with friends or lobby-mates.
//  - Blocking hides you from each other everywhere. Several reports in a day mute chat automatically.
//  - Gift presents are rolled here, not on the sender's or receiver's computer.
//  - Trades need both players to confirm the exact same offer; any change resets both confirmations.
import { DurableObject } from 'cloudflare:workers';
import CATALOG from './catalog.js';

const VERSION = 1;
const ITEM = new Map(CATALOG.items.map((i) => [i.id, i]));
const MAX_MSG = 4096;
const FREE_SENDS_PER_DAY = 2;
const ITEM_GIFTS_PER_DAY = 10;
const LOBBY_MAX = 8;
const TRADE_MAX_ITEMS = 8;
const TRADE_TTL = 10 * 60 * 1000;
const MAIL_FLIGHT_MS = 22 * 1000;          // the sender's truck + plane take about this long before the mail lands
const HOME_OFFLINE_MS = 50 * 1000;         // friend offline: the sender's plane comes home this long after sending
const HOME_FALLBACK_MS = 90 * 1000;        // friend online but their app never says the plane left: send it home anyway
const TEAM_GOAL = 300000;                  // keys typed together (you + friends) in a week
const REPORT_MUTE = 3;                     // distinct reporters in 24 h -> chat muted for 24 h
const ACH_ID = /^[a-z0-9-]{2,32}$/;
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ---------- text safety ----------
const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'fag', 'faggot', 'nigger', 'nigga', 'retard', 'rape', 'nazi', 'kys', 'kill yourself', 'porn', 'nude', 'nudes', 'sex'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
function norm(s) { return s.toLowerCase().replace(/[0134578@$!]/g, (c) => LEET[c] || c); }
function hasBad(s) {
  const n = norm(s).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  let words = n.split(' ').filter(Boolean);
  // spaced-out letters ("f u c k") count as one word
  const joined = []; let run = '';
  for (const x of words) { if (x.length === 1) run += x; else { if (run.length > 2) joined.push(run); run = ''; joined.push(x); } }
  if (run.length > 2) joined.push(run);
  words = joined;
  const squashed = words.join('');
  for (const w of BAD) {
    if (w.includes(' ')) { if (n.includes(w)) return true; continue; }
    // short words must match a whole word (so "cocktail" or "Dickens" are fine); long ones can start a word or hide in run-together text
    if (words.some((x) => x === w || x === w + 's' || x === w + 'es' || (w.length >= 5 && x.startsWith(w)))) return true;
    if (w.length >= 6 && squashed.includes(w)) return true;
  }
  return false;
}
function clean(text, max) {
  let s = String(text == null ? '' : text).normalize('NFC');
  s = s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ');     // control + bidi tricks
  s = s.replace(/\b(?:https?:\/\/|www\.)\S+/gi, '[link removed]').replace(/\b[a-z0-9-]+\.(?:com|net|org|io|gg|xyz|ru|cn|link|me|co|app|ly)\b\S*/gi, '[link removed]');
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length > max) s = s.slice(0, max);
  // mask bad words in place
  const words = s.split(' ');
  return words.map((w) => (hasBad(w) ? '\u2605'.repeat(Math.min(6, Math.max(3, w.length))) : w)).join(' ').replace(/kill yourself/gi, '\u2605\u2605\u2605');
}
function validName(n) {
  if (typeof n !== 'string') return null;
  const s = n.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > 16) return null;
  if (!/^[\p{L}\p{N} _.\-']+$/u.test(s)) return null;
  if (hasBad(s)) return null;
  return s;
}

// ---------- small helpers ----------
const now = () => Date.now();
function rid(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function token() { const b = new Uint8Array(32); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function code(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map((x) => CODE_ABC[x % CODE_ABC.length]).join(''); }
async function sha(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function dayId(tz) { const d = new Date(now() - (tz || 0) * 60000); return d.toISOString().slice(0, 10); }
function weekId(tz) {
  const d = new Date(now() - (tz || 0) * 60000);
  const day = (d.getUTCDay() + 6) % 7;
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return m.toISOString().slice(0, 10);
}
const J = (v, d) => { try { return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const isStr = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
const isPid = (v) => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);

// token bucket
function bucket(cap, perSec) { return { cap, perSec, n: cap, t: now() }; }
function take(b, k) { const t = now(); b.n = Math.min(b.cap, b.n + ((t - b.t) / 1000) * b.perSec); b.t = t; if (b.n < (k || 1)) return false; b.n -= k || 1; return true; }

export class World extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.mem = new Map();       // ws -> { pid, ip, rl:{...} }  (rebuilt after hibernation)
    this.lastHit = new Map();   // `${from}>${to}:${kind}` -> time  (pokes)
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, token_hash TEXT UNIQUE, code TEXT UNIQUE, name TEXT, avatar TEXT, company TEXT,
        created INTEGER, seen INTEGER, owned TEXT, spares TEXT, stats TEXT, tz INTEGER DEFAULT 0, lobby TEXT, muted_until INTEGER DEFAULT 0, reg_ip TEXT);
      CREATE TABLE IF NOT EXISTS friends (a TEXT, b TEXT, created INTEGER, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS requests (from_id TEXT, to_id TEXT, created INTEGER, PRIMARY KEY (from_id, to_id));
      CREATE TABLE IF NOT EXISTS blocks (a TEXT, b TEXT, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS mail (id TEXT PRIMARY KEY, from_id TEXT, to_id TEXT, kind TEXT, item TEXT, text TEXT, company TEXT,
        created INTEGER, deliver_at INTEGER, delivered INTEGER DEFAULT 0, opened INTEGER DEFAULT 0, result TEXT, landed INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS mail_to ON mail (to_id, opened);
      CREATE TABLE IF NOT EXISTS sends (pid TEXT, day TEXT, free INTEGER DEFAULT 0, items INTEGER DEFAULT 0, PRIMARY KEY (pid, day));
      CREATE TABLE IF NOT EXISTS trades (id TEXT PRIMARY KEY, a TEXT, b TEXT, a_items TEXT, b_items TEXT, a_ok INTEGER, b_ok INTEGER, ver INTEGER,
        status TEXT, created INTEGER, updated INTEGER);
      CREATE TABLE IF NOT EXISTS lobbies (code TEXT PRIMARY KEY, owner TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, from_id TEXT, target TEXT, reason TEXT, text TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS regs (ip TEXT, day TEXT, n INTEGER, PRIMARY KEY (ip, day));
      CREATE TABLE IF NOT EXISTS team (pid TEXT, week TEXT, PRIMARY KEY (pid, week));
    `);
    for (const col of ['home_at INTEGER', 'home INTEGER DEFAULT 0']) { try { this.sql.exec(`ALTER TABLE mail ADD COLUMN ${col}`); } catch (e) { /* already there */ } }
  }

  // ---------- connections ----------
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ pid: null, ip: req.headers.get('X-Client-IP') || 'local' });
    return new Response(null, { status: 101, webSocket: client });
  }
  info(ws) {
    let m = this.mem.get(ws);
    if (!m) { const a = ws.deserializeAttachment() || {}; m = { pid: a.pid || null, ip: a.ip || 'local', rl: {}, bad: 0 }; this.mem.set(ws, m); }
    return m;
  }
  socketsOf(pid) { const out = []; for (const ws of this.ctx.getWebSockets()) { if (this.info(ws).pid === pid) out.push(ws); } return out; }
  online(pid) { return this.socketsOf(pid).length > 0; }
  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch (e) { /* closed */ } }
  to(pid, msg) { for (const ws of this.socketsOf(pid)) this.send(ws, msg); }
  limit(m, key, cap, perSec, k) { if (!m.rl[key]) m.rl[key] = bucket(cap, perSec); return take(m.rl[key], k); }

  async webSocketMessage(ws, raw) {
    const m = this.info(ws);
    if (typeof raw !== 'string' || raw.length > MAX_MSG) { this.send(ws, { t: 'err', code: 'too-big' }); return; }
    if (!this.limit(m, 'all', 30, 6)) { m.bad++; if (m.bad > 50) ws.close(1008, 'slow down'); return this.send(ws, { t: 'err', code: 'slow-down' }); }
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    const reply = (o) => this.send(ws, Object.assign(msg.rid != null ? { rid: msg.rid } : {}, o));
    try {
      if (!m.pid) {
        if (msg.t === 'hello') return await this.hello(ws, m, msg, reply);
        if (msg.t === 'register') return await this.register(ws, m, msg, reply);
        return reply({ t: 'err', code: 'not-signed-in' });
      }
      const me = this.player(m.pid);
      if (!me) { ws.close(1008, 'unknown player'); return; }
      this.sql.exec('UPDATE players SET seen = ? WHERE id = ?', now(), me.id);
      if (!this.lastDue || now() - this.lastDue > 2000) this.deliverDue();
      const h = this.handlers[msg.t];
      if (!h) return;
      return await h.call(this, ws, m, me, msg, reply);
    } catch (e) {
      reply({ t: 'err', code: 'server', msg: String(e && e.message || e).slice(0, 120) });
    }
  }
  async webSocketClose(ws) { await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const m = this.info(ws);
    this.mem.delete(ws);
    if (!m.pid) return;
    const pid = m.pid;
    // still online in another window? then nothing changed
    if (this.socketsOf(pid).some((s) => s !== ws)) return;
    this.cancelTradesOf(pid, 'left');
    this.broadcastPresence(pid, false);
    const p = this.player(pid);
    if (p && p.lobby) this.lobbyChanged(p.lobby);
  }

  // ---------- players ----------
  player(id) { const r = [...this.sql.exec('SELECT * FROM players WHERE id = ?', id)][0]; return r || null; }
  byCode(c) { return [...this.sql.exec('SELECT * FROM players WHERE code = ?', c)][0] || null; }
  owned(p) { return new Set(J(p.owned, [])); }
  spares(p) { return J(p.spares, {}); }
  pub(p, viewer) {
    if (!p) return null;
    const friend = viewer && (viewer === p.id || this.areFriends(viewer, p.id));
    return { id: p.id, name: p.name, avatar: p.avatar, company: p.company, online: this.online(p.id), seen: p.seen, ...(friend ? { code: p.code } : {}) };
  }
  me(p) { return { id: p.id, name: p.name, avatar: p.avatar, company: p.company, code: p.code, lobby: p.lobby || null }; }
  areFriends(a, b) { return [...this.sql.exec('SELECT 1 FROM friends WHERE a = ? AND b = ?', a, b)].length > 0; }
  blocked(a, b) { return [...this.sql.exec('SELECT 1 FROM blocks WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', a, b, b, a)].length > 0; }
  friendIds(pid) { return [...this.sql.exec('SELECT b FROM friends WHERE a = ?', pid)].map((r) => r.b); }
  sameLobby(a, b) { const pa = this.player(a), pb = this.player(b); return !!(pa && pb && pa.lobby && pa.lobby === pb.lobby); }
  canReach(a, b) { return a !== b && !this.blocked(a, b) && (this.areFriends(a, b) || this.sameLobby(a, b)); }

  async hello(ws, m, msg, reply) {
    if (!isStr(msg.token, 100)) return reply({ t: 'err', code: 'bad-token' });
    const h = await sha(msg.token);
    const p = [...this.sql.exec('SELECT * FROM players WHERE token_hash = ?', h)][0];
    if (!p) return reply({ t: 'err', code: 'bad-token' });
    this.signIn(ws, m, p, msg);
    reply({ t: 'welcome', v: VERSION, me: this.me(p) });
    this.sendState(ws, p);
  }
  async register(ws, m, msg, reply) {
    const name = validName(msg.name);
    if (!name) return reply({ t: 'err', code: 'bad-name' });
    const day = dayId(0);
    const r = [...this.sql.exec('SELECT n FROM regs WHERE ip = ? AND day = ?', m.ip, day)][0];
    if (r && r.n >= (Number(this.env.REG_LIMIT) || 5)) return reply({ t: 'err', code: 'too-many-accounts' });
    this.sql.exec('INSERT INTO regs (ip, day, n) VALUES (?, ?, 1) ON CONFLICT (ip, day) DO UPDATE SET n = n + 1', m.ip, day);
    const id = rid(16), tok = token();
    let c;
    do { c = `${code(4)}-${code(4)}`; } while (this.byCode(c));
    this.sql.exec('INSERT INTO players (id, token_hash, code, name, avatar, company, created, seen, owned, spares, stats, reg_ip) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      id, await sha(tok), c, name, 'snowman', 'polar-post', now(), now(), '[]', '{}', '{}', m.ip);
    const p = this.player(id);
    this.signIn(ws, m, p, msg);
    reply({ t: 'welcome', v: VERSION, token: tok, me: this.me(p) });
    this.sendState(ws, p);
  }
  signIn(ws, m, p, msg) {
    m.pid = p.id;
    ws.serializeAttachment({ pid: p.id, ip: m.ip });
    const tz = Number.isFinite(msg.tz) ? Math.max(-840, Math.min(840, Math.round(msg.tz))) : 0;
    this.sql.exec('UPDATE players SET seen = ?, tz = ? WHERE id = ?', now(), tz, p.id);
    if (this.socketsOf(p.id).length === 1) this.broadcastPresence(p.id, true);
  }
  sendState(ws, p) {
    this.send(ws, { t: 'friends', list: this.friendIds(p.id).map((id) => this.pub(this.player(id), p.id)).filter(Boolean) });
    const reqs = [...this.sql.exec('SELECT from_id FROM requests WHERE to_id = ?', p.id)].map((r) => this.pub(this.player(r.from_id), p.id)).filter(Boolean);
    this.send(ws, { t: 'requests', list: reqs });
    this.send(ws, { t: 'daily', ...this.daily(p) });
    this.send(ws, { t: 'blocked', list: [...this.sql.exec('SELECT b FROM blocks WHERE a = ?', p.id)].map((r) => this.pub(this.player(r.b), p.id)).filter(Boolean) });
    // mail that already landed while they were away
    const box = [...this.sql.exec('SELECT * FROM mail WHERE to_id = ? AND opened = 0 AND deliver_at <= ? ORDER BY created', p.id, now())];
    for (const ml of box) { this.sql.exec('UPDATE mail SET delivered = 1 WHERE id = ?', ml.id); this.send(ws, { t: 'mail-in', mail: this.mailPub(ml), late: true }); }
    if (p.lobby) { if (this.lobbyExists(p.lobby)) { this.send(ws, { t: 'lobby', ...this.lobbyState(p.lobby, p.id) }); this.lobbyChanged(p.lobby); } else this.sql.exec('UPDATE players SET lobby = NULL WHERE id = ?', p.id); }
    for (const tr of [...this.sql.exec("SELECT * FROM trades WHERE (a = ? OR b = ?) AND status = 'open'", p.id, p.id)]) this.send(ws, { t: 'trade', trade: this.tradePub(tr) });
  }
  broadcastPresence(pid, on) {
    const p = this.player(pid);
    if (!p) return;
    for (const f of this.friendIds(pid)) this.to(f, { t: 'presence', id: pid, online: on, seen: p.seen });
  }

  // ---------- message handlers ----------
  get handlers() {
    return {
      ping(ws, m, me, msg, reply) { reply({ t: 'pong', at: now() }); },

      profile(ws, m, me, msg, reply) {
        const sets = [];
        if (msg.name != null) { const n = validName(msg.name); if (!n) return reply({ t: 'err', code: 'bad-name' }); sets.push(['name', n]); }
        const own = this.owned(me);
        if (msg.avatar != null) { if (!isStr(msg.avatar, 32) || !(ITEM.get('avatar-' + msg.avatar)) || !(own.has('avatar-' + msg.avatar) || ITEM.get('avatar-' + msg.avatar).default)) return reply({ t: 'err', code: 'not-owned' }); sets.push(['avatar', msg.avatar]); }
        if (msg.company != null) { if (!isStr(msg.company, 40) || !(ITEM.get('mail-' + msg.company)) || !(own.has('mail-' + msg.company) || ITEM.get('mail-' + msg.company).default)) return reply({ t: 'err', code: 'not-owned' }); sets.push(['company', msg.company]); }
        if (!this.limit(m, 'profile', 6, 0.1)) return reply({ t: 'err', code: 'slow-down' });
        for (const [k, v] of sets) this.sql.exec(`UPDATE players SET ${k} = ? WHERE id = ?`, v, me.id);
        const p = this.player(me.id);
        reply({ t: 'me', me: this.me(p) });
        for (const f of this.friendIds(me.id)) this.to(f, { t: 'friend', friend: this.pub(p, f) });
        if (p.lobby) this.lobbyChanged(p.lobby);
      },

      // the player's own inventory, as their game reports it (honour system for items from before 3.0)
      inv(ws, m, me, msg, reply) {
        if (!Array.isArray(msg.owned) || msg.owned.length > ITEM.size) return reply({ t: 'err', code: 'bad-inv' });
        const owned = [...new Set(msg.owned.filter((id) => typeof id === 'string' && ITEM.has(id)))];
        const spares = {};
        if (msg.spares && typeof msg.spares === 'object') for (const [id, n] of Object.entries(msg.spares)) { if (ITEM.has(id) && Number.isInteger(n) && n > 0) spares[id] = Math.min(99, n); }
        this.sql.exec('UPDATE players SET owned = ?, spares = ? WHERE id = ?', JSON.stringify(owned), JSON.stringify(spares), me.id);
        reply({ t: 'ok' });
      },

      stats(ws, m, me, msg, reply) {
        const st = J(me.stats, {}), wk = weekId(me.tz);
        const prev = st.week === wk ? st.weekKeys || 0 : 0;
        let k = Number.isFinite(msg.weekKeys) ? Math.max(0, Math.floor(msg.weekKeys)) : prev;
        // nobody types faster than ~20 keys a second for long
        const since = Math.max(1, (now() - (st.at || now() - 60000)) / 1000);
        k = Math.min(k, prev + Math.ceil(since * 20) + 2000, 3000000);
        const next = { week: wk, weekKeys: Math.max(prev, k), pass: Math.max(0, Math.min(99, Number(msg.pass) | 0)), ach: Math.max(0, Math.min(200, Number(msg.ach) | 0)), at: now() };
        this.sql.exec('UPDATE players SET stats = ? WHERE id = ?', JSON.stringify(next), me.id);
        reply({ t: 'ok' });
      },

      board(ws, m, me, msg, reply) {
        const ids = [me.id, ...this.friendIds(me.id)], wk = weekId(me.tz);
        const rows = ids.map((id) => { const p = this.player(id); const st = J(p.stats, {}); return { ...this.pub(p, me.id), weekKeys: st.week === wk ? st.weekKeys || 0 : 0, pass: st.pass || 0, ach: st.ach || 0 }; });
        rows.sort((a, b) => b.weekKeys - a.weekKeys);
        const total = rows.reduce((s, r) => s + r.weekKeys, 0);
        const claimed = [...this.sql.exec('SELECT 1 FROM team WHERE pid = ? AND week = ?', me.id, wk)].length > 0;
        reply({ t: 'board', rows, team: { total, goal: TEAM_GOAL, claimed, week: wk } });
      },
      'team-claim'(ws, m, me, msg, reply) {
        const wk = weekId(me.tz);
        const ids = [me.id, ...this.friendIds(me.id)];
        const total = ids.reduce((s, id) => { const st = J(this.player(id).stats, {}); return s + (st.week === wk ? st.weekKeys || 0 : 0); }, 0);
        if (total < TEAM_GOAL) return reply({ t: 'err', code: 'goal-not-reached' });
        if ([...this.sql.exec('SELECT 1 FROM team WHERE pid = ? AND week = ?', me.id, wk)].length) return reply({ t: 'err', code: 'already-claimed' });
        this.sql.exec('INSERT INTO team (pid, week) VALUES (?, ?)', me.id, wk);
        reply({ t: 'team-reward', presents: 1 });
      },

      // ---- friends ----
      'friend-add'(ws, m, me, msg, reply) {
        if (!this.limit(m, 'friend', 10, 10 / 3600)) return reply({ t: 'err', code: 'slow-down' });
        let them = null;
        if (isStr(msg.code, 12)) them = this.byCode(msg.code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})$/, '$1-$2'));
        else if (isPid(msg.id) && this.sameLobby(me.id, msg.id)) them = this.player(msg.id);
        if (!them || them.id === me.id || this.blocked(me.id, them.id)) return reply({ t: 'err', code: them && them.id === me.id ? 'thats-you' : 'not-found' });
        if (this.areFriends(me.id, them.id)) return reply({ t: 'err', code: 'already-friends' });
        if ([...this.sql.exec('SELECT 1 FROM requests WHERE from_id = ? AND to_id = ?', them.id, me.id)].length) return this.handlers['friend-accept'].call(this, ws, m, me, { id: them.id }, reply);
        if (this.friendIds(me.id).length >= 200) return reply({ t: 'err', code: 'too-many-friends' });
        this.sql.exec('INSERT OR IGNORE INTO requests (from_id, to_id, created) VALUES (?, ?, ?)', me.id, them.id, now());
        this.to(them.id, { t: 'friend-request', from: this.pub(me, them.id) });
        reply({ t: 'ok', sent: true, name: them.name });
      },
      'friend-accept'(ws, m, me, msg, reply) {
        if (!isPid(msg.id)) return;
        const r = [...this.sql.exec('SELECT 1 FROM requests WHERE from_id = ? AND to_id = ?', msg.id, me.id)];
        if (!r.length) return reply({ t: 'err', code: 'no-request' });
        this.sql.exec('DELETE FROM requests WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)', msg.id, me.id, me.id, msg.id);
        this.sql.exec('INSERT OR IGNORE INTO friends (a, b, created) VALUES (?, ?, ?), (?, ?, ?)', me.id, msg.id, now(), msg.id, me.id, now());
        const them = this.player(msg.id), p = this.player(me.id);
        this.to(me.id, { t: 'friend', friend: this.pub(them, me.id), added: true });
        this.to(them.id, { t: 'friend', friend: this.pub(p, them.id), added: true });
        reply({ t: 'ok' });
      },
      'friend-decline'(ws, m, me, msg, reply) { if (!isPid(msg.id)) return; this.sql.exec('DELETE FROM requests WHERE from_id = ? AND to_id = ?', msg.id, me.id); reply({ t: 'ok' }); },
      'friend-remove'(ws, m, me, msg, reply) {
        if (!isPid(msg.id)) return;
        this.sql.exec('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', me.id, msg.id, msg.id, me.id);
        this.to(msg.id, { t: 'unfriend', id: me.id });
        this.cancelTradesBetween(me.id, msg.id);
        reply({ t: 'ok' });
      },
      block(ws, m, me, msg, reply) {
        if (!isPid(msg.id) || msg.id === me.id) return;
        this.sql.exec('INSERT OR IGNORE INTO blocks (a, b) VALUES (?, ?)', me.id, msg.id);
        this.sql.exec('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', me.id, msg.id, msg.id, me.id);
        this.sql.exec('DELETE FROM requests WHERE (from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?)', me.id, msg.id, msg.id, me.id);
        this.cancelTradesBetween(me.id, msg.id);
        this.to(msg.id, { t: 'unfriend', id: me.id });
        reply({ t: 'ok' });
      },
      unblock(ws, m, me, msg, reply) { if (!isPid(msg.id)) return; this.sql.exec('DELETE FROM blocks WHERE a = ? AND b = ?', me.id, msg.id); reply({ t: 'ok' }); },
      report(ws, m, me, msg, reply) {
        if (!isPid(msg.id) || !['spam', 'mean', 'cheating', 'other'].includes(msg.reason)) return reply({ t: 'err', code: 'bad-report' });
        if (!this.limit(m, 'report', 5, 5 / 3600)) return reply({ t: 'err', code: 'slow-down' });
        this.sql.exec('INSERT INTO reports (from_id, target, reason, text, created) VALUES (?, ?, ?, ?, ?)', me.id, msg.id, msg.reason, clean(msg.text || '', 300), now());
        const n = [...this.sql.exec('SELECT COUNT(DISTINCT from_id) AS n FROM reports WHERE target = ? AND created > ?', msg.id, now() - 86400000)][0].n;
        if (n >= REPORT_MUTE) this.sql.exec('UPDATE players SET muted_until = ? WHERE id = ?', now() + 86400000, msg.id);
        reply({ t: 'ok' });
      },

      // ---- lobbies ----
      'lobby-create'(ws, m, me, msg, reply) {
        if (!this.limit(m, 'lobby', 5, 5 / 600)) return reply({ t: 'err', code: 'slow-down' });
        this.leaveLobby(me.id);
        let c;
        do { c = code(6); } while (this.lobbyExists(c));
        this.sql.exec('INSERT INTO lobbies (code, owner, created) VALUES (?, ?, ?)', c, me.id, now());
        this.sql.exec('UPDATE players SET lobby = ? WHERE id = ?', c, me.id);
        this.lobbyChanged(c);
        reply({ t: 'ok', code: c });
      },
      'lobby-join'(ws, m, me, msg, reply) {
        if (!this.limit(m, 'lobby', 5, 5 / 600)) return reply({ t: 'err', code: 'slow-down' });
        const c = isStr(msg.code, 12) ? msg.code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
        if (!this.lobbyExists(c)) return reply({ t: 'err', code: 'no-lobby' });
        const members = this.lobbyMembers(c);
        if (members.length >= LOBBY_MAX) return reply({ t: 'err', code: 'lobby-full' });
        this.leaveLobby(me.id);
        this.sql.exec('UPDATE players SET lobby = ? WHERE id = ?', c, me.id);
        this.lobbyChanged(c);
        reply({ t: 'ok', code: c });
      },
      'lobby-leave'(ws, m, me, msg, reply) { this.leaveLobby(me.id); this.to(me.id, { t: 'lobby', code: null, members: [] }); reply({ t: 'ok' }); },
      chat(ws, m, me, msg, reply) {
        if (!me.lobby) return reply({ t: 'err', code: 'no-lobby' });
        if (me.muted_until > now()) return reply({ t: 'err', code: 'muted' });
        if (!this.limit(m, 'chat', 5, 1)) return reply({ t: 'err', code: 'slow-down' });
        const text = clean(msg.text, 200);
        if (!text) return;
        const out = { t: 'chat', from: me.id, name: me.name, avatar: me.avatar, text, at: now() };
        for (const id of this.lobbyMembers(me.lobby)) if (!this.blocked(me.id, id)) this.to(id, out);
        reply({ t: 'ok' });
      },

      // ---- waves and snowballs ----
      poke(ws, m, me, msg, reply) {
        if (!isPid(msg.to) || !['wave', 'snowball'].includes(msg.kind)) return;
        if (!this.canReach(me.id, msg.to)) return reply({ t: 'err', code: 'cant-reach' });
        if (!this.limit(m, 'poke', 4, 0.5)) return reply({ t: 'err', code: 'slow-down' });
        const k = `${me.id}>${msg.to}`, last = this.lastHit.get(k) || 0;
        if (now() - last < 4000) return reply({ t: 'err', code: 'slow-down' });
        this.lastHit.set(k, now());
        this.to(msg.to, { t: 'poke', kind: msg.kind, from: this.pub(me, msg.to) });
        reply({ t: 'ok' });
      },
      // "a friend unlocked something": forwarded to friends + lobby-mates
      brag(ws, m, me, msg, reply) {
        if (!this.limit(m, 'brag', 10, 10 / 60)) return;
        let ev = null;
        if (msg.kind === 'item' && ITEM.has(msg.id)) ev = { kind: 'item', id: msg.id, rarity: ITEM.get(msg.id).rarity };
        else if (msg.kind === 'ach' && typeof msg.id === 'string' && ACH_ID.test(msg.id)) ev = { kind: 'ach', id: msg.id };
        else if (msg.kind === 'pass' && Number.isInteger(msg.level) && msg.level >= 1 && msg.level <= 30) ev = { kind: 'pass', level: msg.level };
        if (!ev) return;
        const lob = me.lobby ? this.lobbyMembers(me.lobby) : [];
        for (const id of new Set([...this.friendIds(me.id), ...lob])) if (id !== me.id && !this.blocked(me.id, id)) this.to(id, { t: 'news', from: this.pub(me, id), ...ev });
      },

      // ---- mail ----
      'mail-send'(ws, m, me, msg, reply) {
        if (!isPid(msg.to) || !this.areFriends(me.id, msg.to) || this.blocked(me.id, msg.to)) return reply({ t: 'err', code: 'friends-only' });
        if (!['present', 'note', 'item'].includes(msg.kind)) return reply({ t: 'err', code: 'bad-kind' });
        if (!this.limit(m, 'mail', 6, 6 / 60)) return reply({ t: 'err', code: 'slow-down' });
        const day = dayId(me.tz), d = this.daily(me);
        const text = msg.text != null ? clean(msg.text, 140) : '';
        let item = null;
        if (msg.kind === 'note' && !text) return reply({ t: 'err', code: 'empty-note' });
        if (msg.kind === 'present' || msg.kind === 'note') {
          if (d.free >= FREE_SENDS_PER_DAY) return reply({ t: 'err', code: 'no-free-sends', daily: d });
        } else {
          if (d.items >= ITEM_GIFTS_PER_DAY) return reply({ t: 'err', code: 'no-item-sends', daily: d });
          if (!isStr(msg.item, 64) || !ITEM.has(msg.item) || ITEM.get(msg.item).default) return reply({ t: 'err', code: 'bad-item' });
          // only spare copies (duplicates) can be gifted, so you never give away your own
          const sp = this.spares(me);
          if (!(sp[msg.item] > 0)) return reply({ t: 'err', code: 'no-spare' });
          sp[msg.item] -= 1; if (!sp[msg.item]) delete sp[msg.item];
          this.sql.exec('UPDATE players SET spares = ? WHERE id = ?', JSON.stringify(sp), me.id);
          item = msg.item;
        }
        this.sql.exec(`INSERT INTO sends (pid, day, free, items) VALUES (?, ?, ?, ?) ON CONFLICT (pid, day) DO UPDATE SET free = free + excluded.free, items = items + excluded.items`,
          me.id, day, item ? 0 : 1, item ? 1 : 0);
        const id = rid(12), at = now() + MAIL_FLIGHT_MS;
        this.sql.exec('INSERT INTO mail (id, from_id, to_id, kind, item, text, company, created, deliver_at) VALUES (?,?,?,?,?,?,?,?,?)', id, me.id, msg.to, msg.kind, item, text, me.company, now(), at);
        this.scheduleAlarm(at);
        const to = this.player(msg.to);
        reply({ t: 'mail-sent', id, to: this.pub(to, me.id), kind: msg.kind, item, text, company: me.company, daily: this.daily(this.player(me.id)) });
      },
      'mail-done'(ws, m, me, msg, reply) {
        if (!isStr(msg.id, 32)) return;
        const ml = [...this.sql.exec('SELECT * FROM mail WHERE id = ? AND to_id = ?', msg.id, me.id)][0];
        if (ml && ml.landed && !ml.home) this.sendHome(ml, 'delivered');
        reply({ t: 'ok' });
      },
      'mail-open'(ws, m, me, msg, reply) {
        if (!isStr(msg.id, 32)) return;
        const ml = [...this.sql.exec('SELECT * FROM mail WHERE id = ? AND to_id = ?', msg.id, me.id)][0];
        if (!ml || ml.deliver_at > now()) return reply({ t: 'err', code: 'no-mail' });
        if (ml.opened) return reply({ t: 'mail-opened', mail: this.mailPub(ml), result: J(ml.result, null), again: true });
        let result = null;
        if (ml.kind === 'present') result = this.rollFor(me);
        else if (ml.kind === 'item') result = this.giveItem(me, ml.item);
        this.sql.exec('UPDATE mail SET opened = 1, result = ? WHERE id = ?', JSON.stringify(result), ml.id);
        reply({ t: 'mail-opened', mail: this.mailPub(ml), result });
      },

      // ---- trades ----
      'trade-start'(ws, m, me, msg, reply) {
        if (!isPid(msg.with) || !this.areFriends(me.id, msg.with) || this.blocked(me.id, msg.with)) return reply({ t: 'err', code: 'friends-only' });
        if (!this.online(msg.with)) return reply({ t: 'err', code: 'offline' });
        if (!this.limit(m, 'trade', 5, 5 / 300)) return reply({ t: 'err', code: 'slow-down' });
        this.expireTrades();
        const busy = [...this.sql.exec("SELECT 1 FROM trades WHERE status = 'open' AND (a IN (?, ?) OR b IN (?, ?))", me.id, msg.with, me.id, msg.with)];
        if (busy.length) return reply({ t: 'err', code: 'busy' });
        const id = rid(12);
        this.sql.exec("INSERT INTO trades (id, a, b, a_items, b_items, a_ok, b_ok, ver, status, created, updated) VALUES (?, ?, ?, '[]', '[]', 0, 0, 1, 'open', ?, ?)", id, me.id, msg.with, now(), now());
        this.pushTrade(id);
        reply({ t: 'ok', id });
      },
      'trade-set'(ws, m, me, msg, reply) {
        const tr = this.openTrade(msg.id, me.id);
        if (!tr) return reply({ t: 'err', code: 'no-trade' });
        if (!Array.isArray(msg.items) || msg.items.length > TRADE_MAX_ITEMS) return reply({ t: 'err', code: 'too-many-items' });
        const items = msg.items.filter((x) => typeof x === 'string');
        if (!this.canGive(this.player(me.id), items)) return reply({ t: 'err', code: 'not-tradeable' });
        const col = tr.a === me.id ? 'a_items' : 'b_items';
        this.sql.exec(`UPDATE trades SET ${col} = ?, a_ok = 0, b_ok = 0, ver = ver + 1, updated = ? WHERE id = ?`, JSON.stringify(items), now(), tr.id);
        this.pushTrade(tr.id);
        reply({ t: 'ok' });
      },
      'trade-ready'(ws, m, me, msg, reply) {
        const tr = this.openTrade(msg.id, me.id);
        if (!tr) return reply({ t: 'err', code: 'no-trade' });
        if (msg.ver !== tr.ver) return reply({ t: 'err', code: 'trade-changed' });     // you confirmed an older version of the offer
        const col = tr.a === me.id ? 'a_ok' : 'b_ok';
        this.sql.exec(`UPDATE trades SET ${col} = ?, updated = ? WHERE id = ?`, msg.ok ? 1 : 0, now(), tr.id);
        const t2 = this.trade(tr.id);
        if (t2.a_ok && t2.b_ok) { this.finishTrade(t2); return reply({ t: 'ok', done: true }); }
        this.pushTrade(tr.id);
        reply({ t: 'ok' });
      },
      'trade-cancel'(ws, m, me, msg, reply) {
        const tr = this.openTrade(msg.id, me.id);
        if (!tr) return;
        this.sql.exec("UPDATE trades SET status = 'cancelled', updated = ? WHERE id = ?", now(), tr.id);
        this.pushTrade(tr.id, me.id === tr.a ? 'a-cancelled' : 'b-cancelled');
        reply({ t: 'ok' });
      },
    };
  }

  // ---------- lobbies ----------
  lobbyExists(c) { return !!c && [...this.sql.exec('SELECT 1 FROM lobbies WHERE code = ?', c)].length > 0; }
  lobbyMembers(c) { return [...this.sql.exec('SELECT id FROM players WHERE lobby = ?', c)].map((r) => r.id); }
  lobbyState(c, viewer) {
    const members = this.lobbyMembers(c).filter((id) => this.online(id) || id === viewer).filter((id) => id === viewer || !this.blocked(viewer, id));
    return { code: c, members: members.map((id) => this.pub(this.player(id), viewer)) };
  }
  lobbyChanged(c) {
    const ids = this.lobbyMembers(c);
    if (!ids.some((id) => this.online(id))) {      // empty lobbies close
      this.sql.exec('DELETE FROM lobbies WHERE code = ?', c);
      this.sql.exec('UPDATE players SET lobby = NULL WHERE lobby = ?', c);
      return;
    }
    for (const id of ids) this.to(id, { t: 'lobby', ...this.lobbyState(c, id) });
  }
  leaveLobby(pid) {
    const p = this.player(pid);
    if (!p || !p.lobby) return;
    this.sql.exec('UPDATE players SET lobby = NULL WHERE id = ?', pid);
    this.lobbyChanged(p.lobby);
  }

  // ---------- mail ----------
  daily(p) { const r = [...this.sql.exec('SELECT free, items FROM sends WHERE pid = ? AND day = ?', p.id, dayId(p.tz))][0] || { free: 0, items: 0 }; return { free: r.free, freeMax: FREE_SENDS_PER_DAY, items: r.items, itemsMax: ITEM_GIFTS_PER_DAY }; }
  mailPub(ml) { const f = this.player(ml.from_id); return { id: ml.id, kind: ml.kind, item: ml.item, text: ml.text, company: ml.company, at: ml.created, from: f ? { id: f.id, name: f.name, avatar: f.avatar, company: f.company } : null }; }
  scheduleAlarm(at) {
    // an alarm time already in the past (e.g. lost during a restart) counts as no alarm
    this.ctx.storage.getAlarm().then((cur) => { if (!cur || cur > at || cur < now() - 1000) this.ctx.storage.setAlarm(at); });
  }
  async alarm() {
    this.deliverDue();
    const next = [...this.sql.exec('SELECT MIN(at) AS at FROM (SELECT deliver_at AS at FROM mail WHERE landed = 0 UNION ALL SELECT home_at AS at FROM mail WHERE home = 0 AND home_at IS NOT NULL)')][0];
    if (next && next.at) await this.ctx.storage.setAlarm(Math.max(now() + 200, next.at));
    this.expireTrades();
  }
  // land every piece of mail whose flight is over (called by the alarm, and as a backup on any message)
  deliverDue() {
    this.lastDue = now();
    const due = [...this.sql.exec('SELECT * FROM mail WHERE landed = 0 AND deliver_at <= ?', now() + 500)];
    for (const ml of due) {
      // the sender's plane comes home when it leaves the friend's screen (they tell us with mail-done);
      // if the friend is offline it waits in their mailbox and the plane comes home a little later
      const on = this.online(ml.to_id) && !ml.opened;
      const homeAt = on ? now() + HOME_FALLBACK_MS : ml.created + (Number(this.env.HOME_OFFLINE_MS) || HOME_OFFLINE_MS);
      this.sql.exec('UPDATE mail SET landed = 1, home_at = ? WHERE id = ?', homeAt, ml.id);
      if (on) { this.sql.exec('UPDATE mail SET delivered = 1 WHERE id = ?', ml.id); this.to(ml.to_id, { t: 'mail-in', mail: this.mailPub(ml) }); }
      this.scheduleAlarm(homeAt);
    }
    for (const ml of [...this.sql.exec('SELECT * FROM mail WHERE home = 0 AND home_at IS NOT NULL AND home_at <= ?', now() + 500)]) this.sendHome(ml, ml.delivered ? 'delivered' : 'waiting');
  }
  sendHome(ml, status) {
    if (ml.home) return;
    this.sql.exec('UPDATE mail SET home = 1 WHERE id = ?', ml.id);
    const to = this.player(ml.to_id);
    this.to(ml.from_id, { t: 'mail-landed', id: ml.id, to: ml.to_id, status, toName: to ? to.name : '', toAvatar: to ? to.avatar : 'snowman' });
  }
  // a gift present: rolled here, preferring something they don't have yet
  rollFor(p) {
    const own = this.owned(p);
    const d = new Date(now() - (p.tz || 0) * 60000), xmas = d.getUTCMonth() === 11 && (d.getUTCDate() === 24 || d.getUTCDate() === 25);
    const rs = CATALOG.rarities, tot = rs.reduce((s, r) => s + r.weight, 0);
    let x = (crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * tot, rarity = 'common';
    for (const r of rs) { if ((x -= r.weight) <= 0) { rarity = r.id; break; } }
    const pool = CATALOG.items.filter((i) => i.rarity === rarity && !i.default && (!i.limited || (i.limited === 'xmas' && xmas)));
    const fresh = pool.filter((i) => !own.has(i.id)), from = fresh.length ? fresh : pool;
    const it = from[crypto.getRandomValues(new Uint32Array(1))[0] % from.length];
    return this.giveItem(p, it.id);
  }
  giveItem(p, id) {
    const own = this.owned(p), sp = this.spares(p);
    let duplicate = false;
    if (own.has(id)) { sp[id] = Math.min(99, (sp[id] || 0) + 1); duplicate = true; } else own.add(id);
    this.sql.exec('UPDATE players SET owned = ?, spares = ? WHERE id = ?', JSON.stringify([...own]), JSON.stringify(sp), p.id);
    return { item: id, duplicate };
  }

  // ---------- trades ----------
  trade(id) { return [...this.sql.exec('SELECT * FROM trades WHERE id = ?', id)][0] || null; }
  openTrade(id, pid) { if (!isStr(id, 32)) return null; this.expireTrades(); const t = this.trade(id); return t && t.status === 'open' && (t.a === pid || t.b === pid) ? t : null; }
  tradePub(t, why) { return { id: t.id, a: this.pub(this.player(t.a), null), b: this.pub(this.player(t.b), null), aItems: J(t.a_items, []), bItems: J(t.b_items, []), aOk: !!t.a_ok, bOk: !!t.b_ok, ver: t.ver, status: t.status, why: why || null, expires: t.updated + TRADE_TTL }; }
  pushTrade(id, why) { const t = this.trade(id); if (!t) return; const pub = this.tradePub(t, why); this.to(t.a, { t: 'trade', trade: pub }); this.to(t.b, { t: 'trade', trade: pub }); }
  // what a player can trade away: anything they own that isn't a starter item (honour system), or spare copies
  canGive(p, items) {
    const own = this.owned(p), sp = { ...this.spares(p) }, used = {};
    for (const id of items) {
      const it = ITEM.get(id);
      if (!it || it.default) return false;
      used[id] = (used[id] || 0) + 1;
      const have = (own.has(id) ? 1 : 0) + (sp[id] || 0);
      if (used[id] > have) return false;
    }
    return true;
  }
  take(p, id) {
    const own = this.owned(p), sp = this.spares(p);
    if (sp[id] > 0) { sp[id] -= 1; if (!sp[id]) delete sp[id]; } else own.delete(id);
    this.sql.exec('UPDATE players SET owned = ?, spares = ? WHERE id = ?', JSON.stringify([...own]), JSON.stringify(sp), p.id);
  }
  finishTrade(t) {
    const A = this.player(t.a), B = this.player(t.b), ai = J(t.a_items, []), bi = J(t.b_items, []);
    if (!ai.length && !bi.length) { this.pushTrade(t.id); return; }
    // re-check both sides at the moment of the swap
    if (!this.canGive(A, ai) || !this.canGive(B, bi)) {
      this.sql.exec("UPDATE trades SET a_ok = 0, b_ok = 0, ver = ver + 1 WHERE id = ?", t.id);
      return this.pushTrade(t.id, 'items-changed');
    }
    this.ctx.storage.transactionSync(() => {
      for (const id of ai) this.take(this.player(A.id), id);
      for (const id of bi) this.take(this.player(B.id), id);
      const ga = bi.map((id) => this.giveItem(this.player(A.id), id));
      const gb = ai.map((id) => this.giveItem(this.player(B.id), id));
      this.sql.exec("UPDATE trades SET status = 'done', updated = ? WHERE id = ?", now(), t.id);
      this.to(A.id, { t: 'trade-done', id: t.id, gain: ga, lose: ai, with: this.pub(B, A.id) });
      this.to(B.id, { t: 'trade-done', id: t.id, gain: gb, lose: bi, with: this.pub(A, B.id) });
    });
    this.pushTrade(t.id);
  }
  expireTrades() {
    const old = [...this.sql.exec("SELECT id FROM trades WHERE status = 'open' AND updated < ?", now() - TRADE_TTL)];
    for (const r of old) { this.sql.exec("UPDATE trades SET status = 'expired' WHERE id = ?", r.id); this.pushTrade(r.id, 'expired'); }
  }
  cancelTradesOf(pid, why) { for (const r of [...this.sql.exec("SELECT id FROM trades WHERE status = 'open' AND (a = ? OR b = ?)", pid, pid)]) { this.sql.exec("UPDATE trades SET status = 'cancelled' WHERE id = ?", r.id); this.pushTrade(r.id, why); } }
  cancelTradesBetween(a, b) { for (const r of [...this.sql.exec("SELECT id FROM trades WHERE status = 'open' AND ((a = ? AND b = ?) OR (a = ? AND b = ?))", a, b, b, a)]) { this.sql.exec("UPDATE trades SET status = 'cancelled' WHERE id = ?", r.id); this.pushTrade(r.id, 'cancelled'); } }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/health') return new Response(JSON.stringify({ ok: true, v: VERSION }), { headers: { 'content-type': 'application/json' } });
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      const h = new Headers(req.headers);
      h.set('X-Client-IP', req.headers.get('CF-Connecting-IP') || 'local');
      const stub = env.WORLD.get(env.WORLD.idFromName('world'));
      return stub.fetch(new Request(url.toString(), { headers: h }));
    }
    return new Response('Snow Day server is running.', { headers: { 'content-type': 'text/plain' } });
  },
};
// exported for tests
export { clean, validName, hasBad };
