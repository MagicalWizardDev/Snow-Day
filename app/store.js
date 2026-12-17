// Saved progress: typing progress, crowbars, presents, inventory, equipped items, stats.
'use strict';
const fs = require('fs');
const path = require('path');
const Items = require('./items');
const Ach = require('./achievements');
const Pass = require('./pass');

const KEYS_PER_CROWBAR = 1000;
const PRESENT_EVERY_MS = 30 * 60 * 1000;
const XMAS_PRESENT_EVERY_MS = 15 * 60 * 1000;
const GOLDEN_CHANCE = 1 / 25;
const DUPLICATE_BONUS_KEYS = 250;

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function createStore(dir) {
  const file = path.join(dir, 'progress.json');
  const fresh = () => ({
    keyProgress: 0,
    keysTotal: 0,
    crowbars: 0,
    crowbarsEarned: 0,
    presents: 0,
    goldenPresents: 0,
    presentClock: 0,
    streak: 0,
    bestStreak: 0,
    lastDay: null,
    achievements: {},
    sawSleigh: false,
    owned: Items.ITEMS.filter((i) => i.default).map((i) => i.id),
    equipped: Items.defaults(),
    stats: { day: today(), flakesToday: 0, flakesTotal: 0, plowsTotal: 0, snowmenBuilt: 0, snowmenKnocked: 0, deepestDrift: 0, presentsOpened: 0, goldenOpened: 0, presentsReceived: 0, storms: 0 },
    welcomed: false,
    pass: { season: null, keys: 0, level: 0, claimed: [] },
    quests: null,
    spares: {},
    week: { id: null, keys: 0 },
    flags: {},
    unseen: [],
    events: [],
    eventsReadAt: 0,
    tipsSeen: {},
    letters: { got: [], inbox: [] },   // letters from your mail truck: ids delivered, and {id, at, read} in your mailbox
    paradeYear: 0,
    originalWallpaper: null,
    wallpaperFile: null,
  });

  let s = fresh();
  try {
    const loaded = JSON.parse(fs.readFileSync(file, 'utf8'));
    s = { ...s, ...loaded, stats: { ...s.stats, ...(loaded.stats || {}) }, equipped: { ...s.equipped, ...(loaded.equipped || {}) }, achievements: { ...(loaded.achievements || {}) } };
    const owned = new Set(s.owned);
    Items.ITEMS.forEach((i) => { if (i.default) owned.add(i.id); });
    s.owned = [...owned].filter((id) => Items.BY_ID[id]);
    for (const [cat, id] of Object.entries(s.equipped)) {
      if (!Items.BY_ID[id] || !owned.has(id)) s.equipped[cat] = Items.defaults()[cat];
    }
  } catch (e) { /* first run */ }
  // before 2.8, pass rewards were handed out on the spot: count those levels as claimed
  if (s.pass && !Array.isArray(s.pass.claimed)) s.pass.claimed = Array.from({ length: s.pass.level || 0 }, (_, i) => i + 1);

  let saveTimer = null;
  function markNew(id) { if (!Array.isArray(s.unseen)) s.unseen = []; if (!s.unseen.includes(id)) s.unseen.push(id); if (s.unseen.length > 200) s.unseen.shift(); }
  function save(now) {
    if (saveTimer) clearTimeout(saveTimer);
    const write = () => {
      saveTimer = null;
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(file + '.tmp', JSON.stringify(s, null, 1));
        fs.renameSync(file + '.tmp', file);
      } catch (e) { console.error('[snow] save failed', e.message); }
    };
    if (now) write(); else saveTimer = setTimeout(write, 1500);
  }

  function rollDay() {
    if (s.stats.day !== today()) { s.stats.day = today(); s.stats.flakesToday = 0; }
  }

  return {
    get: () => s,
    save,
    KEYS_PER_CROWBAR,
    PRESENT_EVERY_MS,
    XMAS_PRESENT_EVERY_MS,

    /** Winter Pass: add progress in December. Returns the new levels reached (their rewards wait to be claimed). */
    addPassKeys(n) {
      const season = Pass.season();
      if (!season || !(n > 0)) return [];
      if (!s.pass || s.pass.season !== season) s.pass = { season, keys: 0, level: 0, claimed: [] };
      s.pass.keys += n;
      const reached = Pass.levelFor(s.pass.keys);
      const got = [];
      while (s.pass.level < reached) { s.pass.level += 1; got.push(s.pass.level); }
      if (got.length) save(true);
      return got;
    },
    passInfo() {
      const season = Pass.season();
      const p = s.pass && s.pass.season === season ? s.pass : { season, keys: 0, level: 0, claimed: [] };
      const claimed = Array.isArray(p.claimed) ? p.claimed : [];
      const ready = [];
      for (let l = 1; l <= p.level; l++) if (!claimed.includes(l)) ready.push(l);
      return { active: !!season, season, keys: p.keys, level: p.level, levels: Pass.LEVELS, perLevel: Pass.KEYS_PER_LEVEL, claimed, ready };
    },
    /** claim one reached level's reward; returns {level, reward, rarity, item?} or {error} */
    claimPass(level) {
      const season = Pass.season();
      const p = s.pass;
      level = Number(level);
      if (!season || !p || p.season !== season) return { error: 'no-pass' };
      if (!Number.isInteger(level) || level < 1 || level > p.level) return { error: 'not-reached' };
      if (!Array.isArray(p.claimed)) p.claimed = [];
      if (p.claimed.includes(level)) return { error: 'claimed' };
      const r = Pass.REWARDS[level] || {};
      if (r.crowbar) { s.crowbars += r.crowbar; s.crowbarsEarned += r.crowbar; }
      if (r.present) { s.presents += r.present; s.stats.presentsReceived = (s.stats.presentsReceived || 0) + r.present; }
      if (r.golden) { s.goldenPresents += r.golden; s.stats.presentsReceived = (s.stats.presentsReceived || 0) + r.golden; }
      let item = null;
      let spare = false;
      if (r.item && Items.BY_ID[r.item]) {
        item = Items.BY_ID[r.item];
        if (!s.owned.includes(r.item)) { s.owned.push(r.item); markNew(r.item); }
        else if (!item.default) { if (!s.spares) s.spares = {}; s.spares[r.item] = Math.min(99, (s.spares[r.item] || 0) + 1); spare = true; }   // already had it: a spare to gift or trade
      }
      p.claimed.push(level);
      s.stats.passClaims = (s.stats.passClaims || 0) + 1;
      save(true);
      return { level, reward: r, rarity: Pass.rarityOf(r, Items), item, spare };
    },

    /** daily quests (#163), only while the Winter Pass runs */
    quests(settings) {
      if (!Pass.season()) return null;
      const day = Pass.dayId();
      if (!s.quests || s.quests.day !== day) { s.quests = { day, list: Pass.pickQuests('day ' + day, settings), bonus: false }; save(); }
      return s.quests;
    },
    /** count progress; returns {done: [quest], all: bool, levels: [new pass levels]} */
    questProgress(kind, n, settings) {
      const q = this.quests(settings);
      const out = { done: [], all: false, levels: [] };
      if (!q) return out;
      for (const it of q.list) {
        if (it.id !== kind || it.done) continue;
        it.n = Math.min(it.goal, it.n + (n || 1));
        if (it.n >= it.goal) { it.done = true; out.done.push(it); }
      }
      if (!out.done.length) { save(); return out; }
      out.levels = this.addPassKeys(Pass.QUEST_KEYS * out.done.length);
      if (!q.bonus && q.list.every((it) => it.done)) {
        q.bonus = true; out.all = true;
        s.presents += 1; s.stats.presentsReceived = (s.stats.presentsReceived || 0) + 1;
      }
      save(true);
      return out;
    },
    // ---------- multiplayer bookkeeping (3.0) ----------
    weekKeys() { return s.week && s.week.id === Pass.weekId() ? s.week.keys : 0; },
    spares() { return { ...(s.spares || {}) }; },
    /** an item arrives (gift, trade, gift present): new ones go to the collection, repeats become spares */
    receiveItem(id) {
      const it = Items.BY_ID[id];
      if (!it) return null;
      if (!s.spares) s.spares = {};
      let duplicate = false;
      if (s.owned.includes(id)) { if (!it.default) s.spares[id] = Math.min(99, (s.spares[id] || 0) + 1); duplicate = true; }
      else { s.owned.push(id); markNew(id); }
      save(true);
      return { item: it, duplicate };
    },
    /** an item leaves (traded or gifted): spares go first, then the item itself (and anything using it goes back to the default) */
    loseItem(id) {
      const it = Items.BY_ID[id];
      if (!it || it.default) return false;
      if (!s.spares) s.spares = {};
      if (s.spares[id] > 0) { s.spares[id] -= 1; if (!s.spares[id]) delete s.spares[id]; }
      else {
        const i = s.owned.indexOf(id);
        if (i < 0) return false;
        s.owned.splice(i, 1);
        if (s.equipped[it.cat] === id) s.equipped[it.cat] = Items.defaults()[it.cat];
      }
      save(true);
      return true;
    },
    caughtFlake() { s.stats.flakesCaught = (s.stats.flakesCaught || 0) + 1; save(); return s.stats.flakesCaught; },
    /** #145: remember what happened (kept: the last 60 events) */
    logEvent(kind, text) {
      if (!Array.isArray(s.events)) s.events = [];
      s.events.push({ at: Date.now(), kind, text: String(text).slice(0, 160) });
      if (s.events.length > 60) s.events.splice(0, s.events.length - 60);
      save();
    },
    markEventsRead() { s.eventsReadAt = Date.now(); save(); },
    /** #144: items the person hasn't looked at yet */
    markSeen(ids) {
      if (!Array.isArray(ids) || !Array.isArray(s.unseen)) return;
      const drop = new Set(ids);
      const before = s.unseen.length;
      s.unseen = s.unseen.filter((id) => !drop.has(id));
      if (s.unseen.length !== before) save();
    },
    /** #152: one-time tips */
    // ---- letters (update notes and news, brought by your own mail truck) ----
    letters() { if (!s.letters || !Array.isArray(s.letters.got)) s.letters = { got: [], inbox: [] }; if (!Array.isArray(s.letters.inbox)) s.letters.inbox = []; return s.letters; },
    letterGot(id) { const L = this.letters(); if (!L.got.includes(id)) { L.got.push(id); save(true); } },
    letterDropped(id) { const L = this.letters(); if (!L.got.includes(id)) L.got.push(id); if (!L.inbox.some((x) => x.id === id)) L.inbox.unshift({ id, at: Date.now(), read: false }); L.inbox = L.inbox.slice(0, 40); save(true); },
    letterRead(id) { const L = this.letters(); let ch = false; for (const x of L.inbox) if ((id === 'all' || x.id === id) && !x.read) { x.read = true; ch = true; } if (ch) save(); return ch; },
    tipSeen(id) { if (!s.tipsSeen) s.tipsSeen = {}; if (typeof id === 'string' && id.length < 40) { s.tipsSeen[id] = Date.now(); save(); } },
    setFlag(k) { if (!s.flags) s.flags = {}; if (s.flags[k]) return false; s.flags[k] = Date.now(); save(); return true; },
    addPresent() { s.presents += 1; s.stats.presentsReceived = (s.stats.presentsReceived || 0) + 1; save(true); },
    paradeDone(year) { s.paradeYear = year; save(true); },

    /** returns number of crowbars earned by these key presses */
    addKeys(n) {
      if (!(n > 0)) return 0;
      s.keysTotal += n;
      { const wk = Pass.weekId(); if (!s.week || s.week.id !== wk) s.week = { id: wk, keys: 0 }; s.week.keys += n; }
      s.keyProgress += n;
      let earned = 0;
      while (s.keyProgress >= KEYS_PER_CROWBAR) {
        s.keyProgress -= KEYS_PER_CROWBAR;
        s.crowbars += 1;
        s.crowbarsEarned += 1;
        earned += 1;
      }
      save();
      return earned;
    },

    /** bonus progress toward the next crowbar (doesn't count as typed keys) */
    addBonus(n) {
      if (!(n > 0)) return 0;
      s.keyProgress += n;
      let earned = 0;
      while (s.keyProgress >= KEYS_PER_CROWBAR) {
        s.keyProgress -= KEYS_PER_CROWBAR;
        s.crowbars += 1;
        s.crowbarsEarned += 1;
        earned += 1;
      }
      save();
      return earned;
    },

    /** advance the present timer; returns {golden} when a new present arrives, else null */
    tickPresentClock(ms, everyMs) {
      const every = everyMs || PRESENT_EVERY_MS;
      s.presentClock += ms;
      if (s.presentClock >= every) {
        s.presentClock = Math.max(0, s.presentClock - every);
        const golden = Math.random() < GOLDEN_CHANCE;
        if (golden) s.goldenPresents += 1; else s.presents += 1;
        s.stats.presentsReceived += 1;
        save();
        return { golden };
      }
      save();
      return null;
    },

    /** call on launch and now and then; returns {streak, bonus} when a new day starts */
    checkStreak() {
      const d = new Date();
      const t0 = today();
      if (s.lastDay === t0) return null;
      const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
      const yesterday = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
      s.streak = s.lastDay === yesterday ? s.streak + 1 : 1;
      s.bestStreak = Math.max(s.bestStreak || 0, s.streak);
      s.lastDay = t0;
      let bonus = 0;
      if ([3, 5, 0].includes(s.streak % 7) && s.streak >= 3) { bonus = 1; s.crowbars += 1; s.crowbarsEarned += 1; }
      save(true);
      return { streak: s.streak, bonus };
    },

    /** returns achievements earned since the last check */
    checkAchievements() {
      const owned = new Set(s.owned);
      const ctx = { p: s, st: s.stats, owned, items: Items.ITEMS };
      const fresh = [];
      for (const a of Ach.LIST) {
        if (s.achievements[a.id]) continue;
        let ok = false;
        try { ok = a.test(ctx); } catch (e) { ok = false; }
        if (ok) { s.achievements[a.id] = Date.now(); fresh.push(a); }
      }
      if (fresh.length) save();
      return fresh;
    },

    openPresent(golden) {
      if (golden ? s.goldenPresents < 1 : s.presents < 1) return { error: 'no-present' };
      if (s.crowbars < 1) return { error: 'no-crowbar' };
      if (golden) s.goldenPresents -= 1; else s.presents -= 1;
      s.crowbars -= 1;
      const { item, duplicate } = Items.roll(s.owned, { golden: !!golden });
      let bonus = 0, crowbarsFromBonus = 0;
      if (!duplicate) { s.owned.push(item.id); markNew(item.id); }
      else {
        if (!item.default) s.spares[item.id] = Math.min(99, (s.spares[item.id] || 0) + 1);   // keep a spare to gift or trade
        bonus = DUPLICATE_BONUS_KEYS;
        s.keyProgress += bonus;
        while (s.keyProgress >= KEYS_PER_CROWBAR) { s.keyProgress -= KEYS_PER_CROWBAR; s.crowbars += 1; s.crowbarsEarned += 1; crowbarsFromBonus += 1; }
      }
      s.stats.presentsOpened += 1;
      if (golden) s.stats.goldenOpened = (s.stats.goldenOpened || 0) + 1;
      save(true);
      return { item, duplicate, bonus, crowbarsFromBonus, golden: !!golden };
    },

    equip(id) {
      const item = Items.BY_ID[id];
      if (!item || !s.owned.includes(id)) return false;
      s.equipped[item.cat] = id;
      save();
      return true;
    },

    /** equipped items as data; shuffle: {cat:true}, picks: {cat:itemId} for rotating categories */
    loadout(shuffle, picks) {
      const out = {};
      for (const [cat, id] of Object.entries(s.equipped)) {
        const useId = (picks && picks[cat]) || id;
        const it = Items.BY_ID[useId] || Items.BY_ID[id];
        if (it) out[cat] = { id: it.id, ...it.data, rarity: it.rarity };
      }
      const pools = {};
      for (const cat of ['plow', 'salt', 'blower', 'mini', 'kid', 'hat']) {
        if (!shuffle || !shuffle[cat]) continue;
        pools[cat] = s.owned.filter((id) => Items.BY_ID[id] && Items.BY_ID[id].cat === cat).map((id) => ({ id, ...Items.BY_ID[id].data }));
      }
      out.pools = pools;
      return out;
    },
    ownedIn(cat) { return s.owned.filter((id) => Items.BY_ID[id] && Items.BY_ID[id].cat === cat); },

    addStats(d) {
      rollDay();
      if (d.landed) { s.stats.flakesToday += d.landed; s.stats.flakesTotal += d.landed; }
      if (d.plows) s.stats.plowsTotal += d.plows;
      if (d.snowmen) s.stats.snowmenBuilt += d.snowmen;
      if (d.knocked) s.stats.snowmenKnocked = (s.stats.snowmenKnocked || 0) + d.knocked;
      if (d.deepest && d.deepest > s.stats.deepestDrift) s.stats.deepestDrift = Math.round(d.deepest);
      save();
    },
    countStorm() { s.stats.storms += 1; save(); },
    stats() { rollDay(); return s.stats; },
  };
}

module.exports = { createStore, KEYS_PER_CROWBAR, PRESENT_EVERY_MS, XMAS_PRESENT_EVERY_MS, GOLDEN_CHANCE };
