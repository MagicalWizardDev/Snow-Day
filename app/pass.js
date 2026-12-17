// Winter Pass (#115): a 99-level December track you climb by typing. Shared by the app and the Snow Day window.
(function (root) {
  'use strict';
  const LEVELS = 99;
  const KEYS_PER_LEVEL = 2000;
  // reward kinds: crowbar (n), present (n), golden (n), item (id)
  const R = {
    1: { crowbar: 1 }, 2: { present: 1 }, 3: { crowbar: 1 }, 4: { present: 1 }, 5: { item: 'sky-pass' },
    6: { crowbar: 1 }, 7: { present: 1 }, 8: { crowbar: 2 }, 9: { present: 1 }, 10: { item: 'radio-pass' },
    11: { crowbar: 1 }, 12: { golden: 1 }, 13: { present: 1 }, 14: { crowbar: 1 }, 15: { item: 'lights-pass' },
    16: { present: 1 }, 17: { crowbar: 1 }, 18: { present: 1 }, 19: { crowbar: 2 }, 20: { item: 'plow-pass' },
    21: { present: 1 }, 22: { crowbar: 1 }, 23: { golden: 1 }, 24: { present: 2 }, 25: { item: 'mini-pass' },
    26: { crowbar: 1 }, 27: { present: 1 }, 28: { crowbar: 2 }, 29: { golden: 1 }, 30: { item: 'radio-passgold', crowbar: 3 },
  };
  // 3.0: levels 31-99. Every 5th level is an item; the rest alternate crowbars, presents and golden presents.
  const MILESTONES = {
    35: { item: 'avatar-husky' }, 40: { item: 'mail-aurora-courier' }, 45: { item: 'sign-ice' },
    50: { item: 'avatar-nutcracker', golden: 2 }, 55: { item: 'plow-frost' }, 60: { item: 'mail-midnight-sleigh' },
    65: { item: 'radio-frost' }, 70: { item: 'sky-aurora' }, 75: { item: 'avatar-santa', golden: 2 },
    80: { item: 'train-gold' }, 85: { item: 'hat-santagold' }, 90: { item: 'lights-gold' }, 95: { item: 'sign-gold' },
    99: { item: 'mail-golden-bell', golden: 3, crowbar: 5 },
  };
  for (let l = 31; l <= LEVELS; l++) {
    if (MILESTONES[l]) { R[l] = MILESTONES[l]; continue; }
    const k = l % 5;
    R[l] = k === 1 ? { crowbar: l > 60 ? 2 : 1 }
      : k === 2 ? { present: 1 }
      : k === 3 ? { crowbar: l > 60 ? 2 : 1 }
      : l % 10 === 4 || l > 96 ? { golden: 1 } : { present: l > 70 ? 2 : 1 };
  }
  function season(d) { d = d || new Date(); return d.getMonth() === 11 ? `${d.getFullYear()}-12` : null; }
  function levelFor(keys) { return Math.min(LEVELS, Math.floor((keys || 0) / KEYS_PER_LEVEL)); }
  function describe(r, items) {
    const out = [];
    if (r.item) { const it = items && items.BY_ID[r.item]; out.push(it ? it.name : r.item); }
    if (r.golden) out.push(r.golden > 1 ? `${r.golden} golden presents` : 'Golden present');
    if (r.present) out.push(r.present > 1 ? `${r.present} presents` : 'Present');
    if (r.crowbar) out.push(r.crowbar > 1 ? `${r.crowbar} crowbars` : 'Crowbar');
    return out.join(' + ');
  }
  // how big the celebration is when a reward is claimed
  const RANK = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'spirit'];
  function rarityOf(r, items) {
    let best = 0;
    if (r.crowbar) best = Math.max(best, r.crowbar >= 3 ? 2 : r.crowbar >= 2 ? 1 : 0);
    if (r.present) best = Math.max(best, r.present >= 2 ? 2 : 1);
    if (r.golden) best = Math.max(best, 3);
    if (r.item) { const it = items && items.BY_ID[r.item]; best = Math.max(best, it ? RANK.indexOf(it.rarity) : 3); }
    return RANK[best];
  }
  function bestRarity(list) { let b = 0; for (const x of list) b = Math.max(b, RANK.indexOf(x)); return RANK[b]; }

  // ---------- daily quests (#163; daily since 3.0) ----------
  const QUEST_KEYS = 1000;            // each finished quest: half a pass level
  const QUESTS = [
    { id: 'keys', name: 'Type 5,000 key presses', goal: 5000, icon: '\u2328\uFE0F' },
    { id: 'presents', name: 'Open a present', goal: 1, icon: '\uD83C\uDF81' },
    { id: 'train', name: 'Watch the holiday train go by', goal: 1, icon: '\uD83D\uDE82', needs: 'train' },
    { id: 'plows', name: 'Send out 3 plows', goal: 3, icon: '\uD83D\uDE9C' },
    { id: 'flurry', name: 'Shake up 2 flurries', goal: 2, icon: '\uD83C\uDF28\uFE0F', needs: 'shakeFlurry' },
    { id: 'flake', name: 'Catch a rare snowflake', goal: 1, icon: '\u2744\uFE0F', needs: 'rareFlakes' },
    { id: 'snowmen', name: 'Meet a snowman', goal: 1, icon: '\u26C4' },
    { id: 'claim', name: 'Claim 2 Winter Pass rewards', goal: 2, icon: '\uD83C\uDFBF' },
  ];
  // weeks start on Monday; the id is that Monday's date
  function weekId(d) {
    d = d ? new Date(d) : new Date();
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return `${m.getFullYear()}-${m.getMonth() + 1}-${m.getDate()}`;
  }
  // a new set of quests every day at midnight
  function dayId(d) { d = d ? new Date(d) : new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
  function pickQuests(week, settings) {
    const ok = QUESTS.filter((q) => !q.needs || !settings || settings[q.needs] !== false);
    let h = 2166136261;
    for (const ch of week) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return h / 4294967296; };
    const pool = ok.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, 3).map((q) => ({ id: q.id, goal: q.goal, n: 0, done: false }));
  }
  const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

  const api = { LEVELS, KEYS_PER_LEVEL, REWARDS: R, season, levelFor, describe, rarityOf, bestRarity, RANK, QUESTS, QUEST_BY_ID, QUEST_KEYS, weekId, dayId, pickQuests };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SnowPass = api;
})(typeof window !== 'undefined' ? window : this);
