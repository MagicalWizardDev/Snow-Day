// Snow Day window: home, presents (case opening), inventory, settings, stats, welcome.
(() => {
  'use strict';
  const A = window.SnowArt, I = window.SnowItems;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // ---------- bridge (with an in-browser stand-in for previews) ----------
  const api = window.snowHub || makeMock();
  function makeMock() {
    const st = {
      platform: 'darwin', version: '3.0.0', settings: { intensity: 'normal', paused: false, lights: true, autoPlow: true, hidden: false, vehicles: 'mix', icicles: true, garland: true, cursorPush: true, storms: true, skyIntensity: 1, plowTimes: ['12:00'], sounds: true, volume: 0.6, globe: true, globeMinutes: 5, shuffle: { plow: true } },
      progress: { keyProgress: 640, keysTotal: 18640, crowbars: 3, presents: 4, goldenPresents: 1, presentClock: 600000, owned: I.ITEMS.filter((i) => i.default).map((i) => i.id).concat(['plow-candy', 'wp-cabin', 'sky-aurora', 'hat-santa', 'flakes-stars', 'plow-gold', 'mini-spirit', 'sky-holly', 'sky-pine', 'radio-candy', 'train-candy']), equipped: I.defaults(), welcomed: true, streak: 4, bestStreak: 6, achievements: { 'first-present': 1, 'keys-10k': 1, rare: 1, epic: 1 } },
      xmas: false,
      stats: { flakesToday: 48211, flakesTotal: 310554, plowsTotal: 37, snowmenBuilt: 4, snowmenKnocked: 2, deepestDrift: 71, presentsOpened: 12, goldenOpened: 0, presentsReceived: 16, storms: 1 },
      pass: { active: true, season: '2026-12', keys: 95456, level: 47, levels: 99, perLevel: 2000, claimed: Array.from({ length: 44 }, (_, i) => i + 1), ready: [45, 46, 47] },
      quests: { day: '2026-12-16', bonus: false, list: [{ id: 'keys', goal: 5000, n: 3240, done: false }, { id: 'train', goal: 2, n: 2, done: true }, { id: 'flake', goal: 1, n: 0, done: false }] },
      unseen: ['sky-holly', 'sky-pine', 'radio-candy', 'train-candy'], eventsReadAt: Date.now() - 3600e3,
      events: [{ at: Date.now() - 7200e3, kind: 'info', text: 'A present arrived!' }, { at: Date.now() - 5400e3, kind: 'storm', text: 'A snowstorm blew through' }, { at: Date.now() - 1800e3, kind: 'train', text: 'The holiday train came by and dropped off a present' }, { at: Date.now() - 600e3, kind: 'info', text: 'Winter Pass level 12! Golden present' }, { at: Date.now() - 120e3, kind: 'info', text: 'Achievement: All Aboard!' }],
      keysPerCrowbar: 1000, presentEveryMs: 1800000, keyStatus: { ok: true }, countdown: '12 days to Christmas', daysToChristmas: 12, loginOpen: false,
    };
    st.progress.spares = { 'sky-holly': 2, 'radio-candy': 1 };
    const LT = window.SnowLetters ? window.SnowLetters.BY_ID : {};
    st.letters = ['notes-3.0.1', 'notes-3.0', 'welcome'].filter((id) => LT[id]).map((id, i) => ({ id, at: Date.now() - (i * 3 + 1) * 3600e3, read: i > 0, title: LT[id].title, from: LT[id].from, body: LT[id].body }));
    const pending = new Set();
    st.progress.owned.push('avatar-penguin', 'avatar-reindeer', 'avatar-elf', 'mail-snowflake-express', 'mail-aurora-courier');
    st.progress.equipped.avatar = 'avatar-elf'; st.progress.equipped.mail = 'mail-snowflake-express';
    const T = Date.now();
    const fr = (id, name, avatar, company, online, seen) => ({ id, name, avatar, company, online, seen: T - (seen || 0), code: 'ABCD-EFGH' });
    st.net = {
      status: 'online', enabled: true, server: 'wss://snow-day.example.workers.dev/ws', online: 3,
      me: { id: 'me', name: 'Alex', avatar: 'elf', company: 'snowflake-express', code: '7K2P-QX4M', lobby: 'COCOA4' },
      friends: [fr('f1', 'Maya', 'penguin', 'aurora-courier', true), fr('f2', 'Leo', 'reindeer', 'polar-post', true), fr('f3', 'Sam', 'fox', 'candy-cane-couriers', true), fr('f4', 'Ava', 'yeti', 'golden-bell', false, 7200e3), fr('f5', 'Noah', 'santa', 'midnight-sleigh', false, 90000e3)],
      requests: [{ id: 'r1', name: 'Jordan', avatar: 'cocoa', company: 'polar-post' }],
      blocked: [],
      lobby: { code: 'COCOA4', members: [{ id: 'me', name: 'Alex', avatar: 'elf', online: true }, { id: 'f1', name: 'Maya', avatar: 'penguin', online: true }, { id: 'f2', name: 'Leo', avatar: 'reindeer', online: true }, { id: 'x9', name: 'Riley', avatar: 'snow-globe', online: true }] },
      chat: [
        { from: 'f1', name: 'Maya', avatar: 'penguin', text: 'Merry Christmas everyone!! 🎄❄️', at: T - 300e3 },
        { from: 'f2', name: 'Leo', avatar: 'reindeer', text: 'my train just dropped a golden present 🎁', at: T - 240e3 },
        { from: 'me', name: 'Alex', avatar: 'elf', text: 'no way 😂 what was in it?', at: T - 200e3 },
        { from: 'f2', name: 'Leo', avatar: 'reindeer', text: 'Golden Bell Delivery!! legendary ✨', at: T - 180e3 },
        { from: 'x9', name: 'Riley', avatar: 'snow-globe', text: 'anyone want to trade for Holly Corners?', at: T - 60e3 },
      ],
      mailbox: [{ id: 'm1', kind: 'present', from: { id: 'f1', name: 'Maya', avatar: 'penguin' }, text: 'Happy holidays! 🎅', at: T - 600e3, company: 'aurora-courier' }, { id: 'm2', kind: 'note', from: { id: 'f3', name: 'Sam', avatar: 'fox' }, text: 'thanks for the snowball war yesterday ❄️ rematch tonight?', at: T - 3600e3, company: 'candy-cane-couriers' }],
      daily: { free: 1, freeMax: 2, items: 0, itemsMax: 10 },
      trade: null,
      board: { rows: [{ id: 'f2', name: 'Leo', avatar: 'reindeer', weekKeys: 84210, pass: 14 }, { id: 'me', name: 'Alex', avatar: 'elf', weekKeys: 61904, pass: 11 }, { id: 'f1', name: 'Maya', avatar: 'penguin', weekKeys: 55320, pass: 12 }, { id: 'f3', name: 'Sam', avatar: 'fox', weekKeys: 31877, pass: 7 }, { id: 'f4', name: 'Ava', avatar: 'yeti', weekKeys: 12040, pass: 5 }], team: { total: 245351, goal: 300000, claimed: false } },
    };
    if (new URLSearchParams(location.search).get('trade')) st.net.trade = { id: 't1', a: { id: 'me', name: 'Alex' }, b: { id: 'f1', name: 'Maya' }, aItems: ['sky-holly'], bItems: ['mail-aurora-courier', 'avatar-penguin'], aOk: false, bOk: true, ver: 4, status: 'open' };
    window.__mockForce = null;
    return {
      on() {},
      invoke: async (ch, arg) => {
        if (ch === 'hub:get') return JSON.parse(JSON.stringify(st));
        if (ch === 'hub:net') return { t: 'ok' };
        if (ch === 'hub:parade' || ch === 'hub:train' || ch === 'hub:seen' || ch === 'hub:events-read' || ch === 'hub:copy-report' || ch === 'hub:fix') return true;
        if (ch === 'hub:diag') return { info: { version: '2.7.0', os: 'macOS 25.1 (arm64)', displays: '1440×900@2x' }, rows: [{ name: 'Snow on screen', level: 'ok', detail: '1 screen, drawing with the graphics card' }, { name: 'Snow on windows', level: 'ok', detail: 'Tracking 6 windows, last checked 1s ago' }, { name: 'Key counting (for crowbars)', level: 'bad', detail: 'Needs Input Monitoring permission', fix: 'keys' }, { name: 'Spotify radio', level: 'warn', detail: 'Spotify is closed', fix: 'spotify' }, { name: 'Wallpaper', level: 'off', detail: 'Not changed since Snow Day started' }, { name: 'Sounds', level: 'ok', detail: 'On • volume 60%' }], log: '2026-12-15T16:00:00Z radio connect: granted' };
        if (ch === 'hub:radio') { const m = window.__mockRadio || { state: 'denied' }; return arg === 'connect' ? { result: 'granted', status: { state: 'playing', track: 'Snowfall', artist: 'The Lanterns' } } : { status: m, enabled: true }; }
        if (ch === 'hub:open-present') {
          const golden = !!arg;
          if ((golden ? st.progress.goldenPresents : st.progress.presents) < 1) return { error: 'no-present' };
          if (st.progress.crowbars < 1) return { error: 'no-crowbar' };
          if (golden) st.progress.goldenPresents--; else st.progress.presents--;
          st.progress.crowbars--;
          let r = I.roll(st.progress.owned, { golden });
          if (window.__mockForce) { const it = I.ITEMS.find((i) => i.rarity === window.__mockForce && !i.default); r = { item: it, duplicate: false }; }
          if (!r.duplicate) pending.add(r.item.id);
          return { item: r.item, duplicate: r.duplicate, bonus: r.duplicate ? 250 : 0 };
        }
        if (ch === 'hub:revealed') { for (const id of arg ? [arg] : [...pending]) { if (pending.delete(id)) { st.progress.owned.push(id); st.unseen.push(id); } } return JSON.parse(JSON.stringify(st)); }
        if (ch === 'hub:letter-read') { for (const l of st.letters) if (arg === 'all' || l.id === arg) l.read = true; return JSON.parse(JSON.stringify(st)); }
        if (ch === 'hub:report-bug' || ch === 'hub:copy-bug') { window.__lastBug = { ch, arg }; return true; }
        if (ch === 'hub:equip') { st.progress.equipped[I.BY_ID[arg].cat] = arg; return true; }
        if (ch === 'hub:set-wallpaper') { st.progress.equipped.wallpaper = arg.id; return { ok: true }; }
        if (ch === 'hub:display-sizes') return [{ width: 1280, height: 800 }];
        if (ch === 'hub:settings') { Object.assign(st.settings, arg); return st.settings; }
        if (ch === 'hub:pass-claim') {
          const P = window.SnowPass, lv = arg === 'all' ? st.pass.ready.slice() : [arg];
          const got = lv.filter((l) => st.pass.ready.includes(l)).map((l) => { const r = P.REWARDS[l]; return { level: l, reward: r, rarity: P.rarityOf(r, I), item: r.item ? I.BY_ID[r.item] : null }; });
          st.pass.ready = st.pass.ready.filter((l) => !lv.includes(l)); st.pass.claimed.push(...got.map((g) => g.level));
          for (const g of got) if (g.item) st.progress.owned.push(g.item.id);
          return { got, best: P.bestRarity(got.map((g) => g.rarity)), state: JSON.parse(JSON.stringify(st)) };
        }
        return null;
      },
    };
  }

  let S = null;
  window.HubCtx = { get S() { return S; }, api, toast: (...a) => toast(...a), showReveal: (r) => showReveal(r), celebrate: (r) => celebrate(r), fmt: (n) => fmt(n), thumb: (i) => thumb(i) };
  const MOD = () => (S && S.platform === 'darwin' ? 'Cmd+Option' : 'Ctrl+Alt');
  const rarity = (id) => I.RARITY_BY_ID[id];
  function rarityVars(el, rid) {
    const r = rarity(rid);
    el.style.setProperty('--rc', r.color);
    el.style.setProperty('--rcg', hexA(r.color, 0.35));
  }
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
  function fmt(n) { return Number(n || 0).toLocaleString(); }
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.tm); toast.tm = setTimeout(() => { t.hidden = true; }, ms || 2600); }

  // ---------- art helpers ----------
  const thumbCache = new Map();
  function thumb(item) {
    if (thumbCache.has(item.id)) return thumbCache.get(item.id);
    const c = document.createElement('canvas'); c.width = 280; c.height = 175;
    A.drawItemPreview(c.getContext('2d'), item, 280, 175, 1.3);
    const url = c.toDataURL('image/png');
    thumbCache.set(item.id, url);
    return url;
  }
  function drawCrowbar(ctx, w, h) {
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.75); ctx.scale(w / 160, h / 160);
    const path = () => { ctx.beginPath(); ctx.moveTo(-6, 62); ctx.lineTo(-6, -40); ctx.arc(14, -40, 20, Math.PI, Math.PI * 1.9); };
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 15; path(); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; path(); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#e8323c'; ctx.lineWidth = 11.5; ctx.setLineDash([9, 9]); path(); ctx.stroke(); ctx.setLineDash([]);
    // flat chisel end and claw
    ctx.fillStyle = '#e8323c';
    ctx.beginPath(); ctx.moveTo(-12, 60); ctx.lineTo(0, 60); ctx.lineTo(-3, 74); ctx.lineTo(-9, 74); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-9, 50); ctx.lineTo(-9, -36); ctx.stroke();
    ctx.restore();
  }
  $$('.crowbar-ico').forEach((c) => drawCrowbar(c.getContext('2d'), c.width, c.height));

  (() => {
    const c = $('#brandFlake'), g = c.getContext('2d');
    const at = A.makeFlakeAtlas(64);
    g.drawImage(at, 64, 0, 64, 64, 0, 0, 64, 64);
  })();

  // ---------- navigation ----------
  function show(tab) {
    if (tab === 'welcome') { openWelcome(); tab = 'home'; }
    if (tab === 'letters') { tab = 'home'; setTimeout(() => openLetter(null), 60); }
    if (!$('#tab-' + tab)) tab = 'home';
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + tab));
    $$('.nav').forEach((n) => n.classList.toggle('active', n.dataset.tab === tab));
    if (tab === 'inventory') renderInventory();
    if (tab === 'stats') renderStats();
    if (tab === 'pass') {
      renderPass();
      // 99 levels is a long track: bring the first reward to claim (or the next level) into view
      const el = document.querySelector('.pl.ready') || document.querySelector('.pl.next');
      if (el && Number(el.dataset.lv) > 12) setTimeout(() => el.scrollIntoView({ block: 'center' }), 60);
    }
    if (tab === 'home') renderMissed();
    if (tab === 'friends' && window.Friends) window.Friends.onShow();
    if (tab === 'inventory') setTimeout(watchNew, 50);
    clearInterval(diagTimer); diagTimer = null;
    if (tab === 'diag') { renderDiag(); diagTimer = setInterval(renderDiag, 3000); }
    clearInterval(radioTimer); radioTimer = null;
    if (tab === 'settings') { refreshRadio(); radioTimer = setInterval(refreshRadio, 2000); }
  }
  $$('.nav').forEach((n) => n.addEventListener('click', () => show(n.dataset.tab)));

  // ---------- Spotify radio: status + connect ----------
  const isMacHub = () => S && S.platform === 'darwin';
  function radioDescribe(st, enabled) {
    if (enabled === false) return ['', 'The radio is turned off (Decorations).'];
    switch (st && st.state) {
      case 'playing': return ['ok', `Connected \u2022 playing ${[st.track, st.artist].filter(Boolean).join(' \u2022 ') || 'Spotify'}`];
      case 'paused': return ['ok', 'Connected \u2022 Spotify is paused'];
      case 'closed': return ['warn', 'Spotify is closed. Connect opens it.'];
      case 'missing': return ['bad', 'Spotify isn\u2019t installed. Connect opens the download page.'];
      case 'needs-permission': return ['warn', 'Snow Day needs your OK to control Spotify. Press Connect, then OK.'];
      case 'denied': return ['bad', 'Spotify access is turned off for Snow Day. Press Connect to open the switch.'];
      case 'unsupported': return ['bad', 'The radio isn\u2019t available on this computer.'];
      case 'error': return ['bad', `Couldn\u2019t reach Spotify: ${st.error || 'unknown error'}`];
      default: return ['', 'Checking Spotify\u2026'];
    }
  }
  function renderRadio(r) {
    if (!r) return;
    const [cls, text] = radioDescribe(r.status, r.enabled);
    $('#radioDot').className = 'dot ' + cls;
    $('#radioStatus').textContent = text;
    $('#radioPrivacy').style.display = isMacHub() ? '' : 'none';
    $('#radioHelp').innerHTML = isMacHub()
      ? 'Connect shows macOS\u2019s question \u201cSnow Day wants access to control Spotify\u201d: click <b>OK</b>. If you clicked Don\u2019t Allow before, it opens <b>System Settings \u203a Privacy &amp; Security \u203a Automation</b>: find <b>Snow Day</b> and turn on <b>Spotify</b>, then come back and press Connect again.'
      : 'The radio works with the Spotify app\u2019s media controls: open Spotify and play something. Connect opens Spotify if it\u2019s closed.';
  }
  var radioTimer = null, radioWorking = false;
  async function refreshRadio() {
    if (radioWorking) return;
    try { renderRadio(await api.invoke('hub:radio', 'status')); } catch (e) {}
  }
  $('#radioConnect').addEventListener('click', async () => {
    radioWorking = true;
    $('#radioStatus').textContent = isMacHub() ? 'Waiting for your answer in the macOS prompt\u2026' : 'Opening Spotify\u2026';
    $('#radioDot').className = 'dot warn';
    try {
      const r = await api.invoke('hub:radio', 'connect');
      radioWorking = false;
      if (r.result === 'granted') toast('Spotify connected! The radio\u2019s buttons are ready.');
      else if (r.result === 'denied') toast('Turn on Spotify under Snow Day in the window that just opened, then press Connect again.', 9000);
      else if (r.result === 'closed') toast('Spotify didn\u2019t open. Start it yourself, then press Connect again.', 7000);
      renderRadio({ status: r.status, enabled: true });
    } catch (e) { radioWorking = false; }
    refreshRadio();
  });
  $('#radioPrivacy').addEventListener('click', () => api.invoke('hub:radio', 'privacy'));
  $('#radioTest').addEventListener('click', async () => {
    const r = await api.invoke('hub:radio', 'test');
    if (r && r.error) toast('Spotify didn\u2019t respond: ' + r.error.slice(0, 120), 8000);
    setTimeout(refreshRadio, 900);
  });
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));
  $('#helpBtn').addEventListener('click', openWelcome);
  api.on('hub:navigate', (tab) => show(tab));
  api.on('hub:update', (st) => { S = st; render(); });

  // ---------- rendering ----------
  let nextTick = 0;
  function render() {
    if (!S) return;
    const p = S.progress;
    const pct = (p.keyProgress / S.keysPerCrowbar) * 100;
    $('#countdownSmall').textContent = S.countdown;
    $('#appVersion').textContent = S.version ? `Version ${S.version}` : '';
    $('#countdownBig').textContent = S.daysToChristmas === 0 ? 'Merry Christmas!' : S.countdown;

    $('#sideCrowbars').textContent = p.crowbars;
    $('#sideBar').style.width = pct + '%';
    $('#homeBar').style.width = pct + '%';
    const left = S.keysPerCrowbar - p.keyProgress;
    $('#sideKeys').textContent = `${fmt(left)} keys to the next crowbar`;
    $('#homeKeys').textContent = `${fmt(p.keyProgress)} / ${fmt(S.keysPerCrowbar)} key presses \u2014 ${fmt(left)} to go`;
    $('#homeCrowbars').textContent = p.crowbars;
    $('#homeCollection').textContent = `${p.owned.length} / ${I.ITEMS.length}`;
    const unseen = (S.unseen || []).filter((id) => p.owned.includes(id));
    $('#navInv').textContent = unseen.length ? unseen.length : '';
    const unread = (S.events || []).filter((e) => e.at > (S.eventsReadAt || 0)).length;
    const lettersNew = (S.letters || []).filter((l) => !l.read).length;
    const homeN = (unread && !$('#tab-home').classList.contains('active') ? unread : 0) + lettersNew;
    $('#navHome').textContent = homeN || '';
    renderMissed();
    renderLetters();
    renderSnowDay();
    if (window.Friends) window.Friends.render();
    if (S.pass) {
      const ready = (S.pass.ready || []).length;
      const nb = $('#navPass');
      nb.textContent = S.pass.active && ready ? `${ready} \uD83C\uDF81` : '';   // only while there's something to claim
      nb.title = ready ? `${ready} reward${ready === 1 ? '' : 's'} to claim` : '';
      nb.classList.toggle('gold', ready > 0);
      nb.style.display = S.pass.active ? '' : 'none';
    }
    if ($('#tab-pass').classList.contains('active')) renderPass();
    $('#actPause').textContent = S.settings.paused ? '\u2744\uFE0F Resume snowfall' : '\u23F8 Pause snowfall';
    nextTick = Math.max(0, S.presentEveryMs - p.presentClock);
    renderNext();
    const gp = p.goldenPresents || 0;
    $('#pCount').textContent = p.presents;
    $('#gCount').textContent = gp;
    $('#cCount').textContent = p.crowbars;
    $('#openBtn').disabled = !(p.presents > 0 && p.crowbars > 0) || opening;
    $('#openGoldBtn').disabled = !(gp > 0 && p.crowbars > 0) || opening;
    $('#openGoldBtn').hidden = gp < 1;
    Gift.setState({ normal: p.presents, golden: gp });
    $('#openHint').textContent = p.presents + gp < 1 ? `No presents yet. One arrives every ${S.xmas ? 15 : 30} minutes.` : p.crowbars < 1 ? `You need a Candy Cane Crowbar. Keep typing: ${fmt(left)} key presses to go.` : '';
    $('#xmasNote').textContent = S.xmas ? 'It\u2019s Christmas! Presents come every 15 minutes, Santa\u2019s sleigh flies by, and limited items can drop today.' : 'Limited items (marked Dec 24\u201325) can only come out of presents on Christmas Eve and Christmas Day.';
    $('#navPresents').textContent = p.presents + gp > 0 ? p.presents + gp : '';
    $('#homePresents').textContent = gp ? `${p.presents} + ${gp}\u2728` : p.presents;
    $('#homeStreak').textContent = `${p.streak || 1} day${(p.streak || 1) === 1 ? '' : 's'}`;
    const ns = p.streak || 1, nb = [3, 5, 7].find((d) => d > ns % 7) || 3;
    $('#homeStreakNote').textContent = `Bonus crowbars on days 3, 5 and 7. Best: ${p.bestStreak || ns}. Next bonus on day ${ns - (ns % 7) + nb}.`;
    if (window.SnowSound) { SnowSound.setEnabled(!!S.settings.sounds); SnowSound.setVolume(S.settings.volume == null ? 0.6 : S.settings.volume); }
    const ks = S.keyStatus || {};
    const notice = $('#keyNotice');
    if (ks.needsPermission) {
      notice.hidden = false;
      notice.innerHTML = 'Typing isn\u2019t being counted yet. Turn on <b>Snow Day</b> in System Settings \u2192 Privacy &amp; Security \u2192 Input Monitoring, then restart Snow Day.';
    } else if (ks.unavailable) {
      notice.hidden = false; notice.textContent = 'Typing can\u2019t be counted on this computer, so crowbars won\u2019t be earned.';
    } else notice.hidden = true;
    renderSettings();
    if ($('#tab-stats').classList.contains('active')) renderStats();
    if ($('#tab-inventory').classList.contains('active') && !invBusy) renderInventory(true);
  }
  function renderNext() {
    const m = Math.floor(nextTick / 60000), s = Math.floor((nextTick % 60000) / 1000);
    $('#homeNext').textContent = `Next present in ${m}:${String(s).padStart(2, '0')}`;
  }
  setInterval(() => { nextTick = Math.max(0, nextTick - 1000); renderNext(); }, 1000);

  function drawHero() {
    const c = $('#heroArt');
    const g = c.getContext('2d');
    A.paintWallpaper(g, 360, 200, 'village');
    A.drawSnowman(g, 290, 188, 0.75, 1, 'santa', 1);
    A.drawPlow(g, { x: 170, gy: 192, dir: 1, s: 0.55, pal: I.BY_ID['plow-classic'].data, mound: 10, spin: 0 }, 1.2);
  }

  // odds
  (() => {
    const tb = $('#oddsTable');
    const n = I.chances(false), g = I.chances(true);
    const pc = (c) => `${(c * 100).toFixed(c < 0.01 ? 2 : 1)}%`;
    tb.innerHTML = '<tr><th>Rarity</th><th>Present</th><th>Golden</th></tr>' + I.RARITIES.map((r, i) => `<tr><td><span class="pill ${r.id === 'spirit' ? 'spirit' : ''}" style="background:${r.id === 'spirit' ? '' : r.color}">${r.name}</span></td><td>${pc(n[i].chance)}</td><td class="g">${pc(g[i].chance)}</td></tr>`).join('');
  })();

  // ---------- inventory ----------
  const GROUPS = ['All', 'Vehicles', 'Train', 'Sign', 'Wallpapers', 'Sky tints', 'Lights', 'Snowflakes', 'Snowman', 'Radio'];
  let invGroup = 'All';
  let invBusy = false;
  function renderChips() {
    $('#invChips').innerHTML = GROUPS.map((g) => `<button class="chip ${g === invGroup ? 'active' : ''}" data-g="${g}">${g}</button>`).join('');
    $$('#invChips .chip').forEach((b) => b.addEventListener('click', () => { invGroup = b.dataset.g; renderInventory(); }));
  }
  // ---------- "New" badges (#144) ----------
  const isNew = (id) => !!(S && S.unseen && S.unseen.includes(id));
  let newObserver = null, seenQueue = new Set(), seenTimer = null;
  function watchNew() {
    if (newObserver) newObserver.disconnect();
    if (!('IntersectionObserver' in window)) return;
    const timers = new Map();
    newObserver = new IntersectionObserver((entries) => {
      for (const en of entries) {
        const id = en.target.dataset.id;
        if (en.isIntersecting && $('#tab-inventory').classList.contains('active')) {
          if (!timers.has(id)) timers.set(id, setTimeout(() => markSeen(id, en.target), 1300));   // on screen for a moment = seen
        } else if (timers.has(id)) { clearTimeout(timers.get(id)); timers.delete(id); }
      }
    }, { threshold: 0.6 });
    $$('#invGrid .item.is-new').forEach((el) => newObserver.observe(el));
  }
  function markSeen(id, el) {
    seenQueue.add(id);
    const b = el && el.querySelector('.new'); if (b) b.classList.add('gone');
    clearTimeout(seenTimer);
    seenTimer = setTimeout(() => {
      const ids = [...seenQueue]; seenQueue.clear();
      if (S && S.unseen) S.unseen = S.unseen.filter((x) => !ids.includes(x));
      api.invoke('hub:seen', ids);
      const n = (S.unseen || []).length; $('#navInv').textContent = n ? n : '';
    }, 900);
  }

  // ---------- What did I miss? (#145) ----------
  let missedAll = false, readTimer = null;
  function evIcon(e) {
    const k = e.kind, x = e.text || '';
    if (k === 'storm') return '🌨️';
    if (k === 'train') return '🚂';
    if (k === 'sleigh') return '🦌';
    if (k === 'parade') return '🎺';
    if (k === 'quest') return '🗺️';
    if (k === 'flake') return '❄️';
    if (k === 'pass') return '🎿';
    if (/Winter Pass/.test(x)) return '❄️';
    if (/Achievement/.test(x)) return '🏆';
    if (/GOLDEN/.test(x)) return '✨';
    if (/present/i.test(x)) return '🎁';
    if (/[Cc]rowbar/.test(x)) return '🍭';
    if (/streak/i.test(x)) return '🔥';
    if (/[Cc]ocoa/.test(x)) return '☕';
    return '•';
  }
  function when(at) {
    const s = Math.round((Date.now() - at) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    const d = new Date(at), today = new Date();
    const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (d.toDateString() === today.toDateString()) return `today ${time}`;
    const y = new Date(today); y.setDate(y.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return `yesterday ${time}`;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + time;
  }
  function renderMissed() {
    const list = (S.events || []).slice().reverse();
    const show = missedAll ? list : list.slice(0, 8);
    $('#missedMore').hidden = list.length <= 8;
    $('#missedMore').textContent = missedAll ? 'Show fewer' : `Show all (${list.length})`;
    $('#missedList').innerHTML = show.length ? show.map((e) => `<div class="ev ${e.at > (S.eventsReadAt || 0) ? 'unread' : ''}"><div class="ic">${evIcon(e)}</div><div class="tx">${escapeHtml(e.text)}</div><div class="tm">${when(e.at)}</div></div>`).join('') : '<div class="missed-empty">Nothing yet. Presents, pass levels, trains and storms will show up here.</div>';
    // looking at Home counts as reading them
    if ($('#tab-home').classList.contains('active') && list.some((e) => e.at > (S.eventsReadAt || 0))) {
      clearTimeout(readTimer);
      readTimer = setTimeout(() => { S.eventsReadAt = Date.now(); api.invoke('hub:events-read'); $('#navHome').textContent = ''; }, 2500);
    }
  }
  function escapeHtml(t) { return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // ---------- Diagnostics (#148) ----------
  let diagTimer = null;
  async function renderDiag() {
    let d; try { d = await api.invoke('hub:diag'); } catch (e) { return; }
    if (!d) return;
    $('#diagInfo').textContent = `Snow Day ${d.info.version} • ${d.info.os} • ${d.info.displays}`;
    const fixLabel = { keys: 'Fix', spotify: 'Connect', show: 'Show snow' };
    $('#diagRows').innerHTML = d.rows.map((r) => `<div class="drow"><div class="dot ${r.level}"></div><div class="nm">${escapeHtml(r.name)}</div><div class="dt">${escapeHtml(r.detail)}</div><div>${r.fix ? `<button class="btn small-btn" data-fix="${r.fix}">${fixLabel[r.fix] || 'Fix'}</button>` : ''}</div></div>`).join('');
    $('#diagLog').textContent = d.log || '';
    const bad = d.rows.filter((r) => r.level === 'bad').length;
    $('#navDiag').textContent = bad ? '!' : '';
    $$('#diagRows [data-fix]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; await api.invoke('hub:fix', b.dataset.fix); setTimeout(renderDiag, 800); }));
  }

  function renderInventory(soft) {
    if (!S) return;
    const owned = new Set(S.progress.owned), eq = S.progress.equipped;
    $('#invCount').textContent = `${owned.size} of ${I.ITEMS.length} collected`;
    if (!soft) renderChips();
    const cats = I.CATEGORIES.filter((c) => invGroup === 'All' || c.group === invGroup);
    const html = cats.map((cat) => {
      const items = I.ITEMS.filter((i) => i.cat === cat.id).sort((a, b) => rarity(a.rarity).rank - rarity(b.rarity).rank);
      const have = items.filter((i) => owned.has(i.id)).length;
      const canShuffle = cat.id !== 'wallpaper';
      const sh = canShuffle ? `<label class="shuffle">Shuffle my unlocked ones <input type="checkbox" class="switch" data-shuffle="${cat.id}" ${S.settings.shuffle && S.settings.shuffle[cat.id] ? 'checked' : ''}></label>` : '';
      return `<div class="inv-section"><div class="sec-head"><h3>${cat.name} <span class="small">(${have}/${items.length})</span></h3>${sh}</div><div class="inv-grid">` +
        items.map((it) => {
          const r = rarity(it.rarity), has = owned.has(it.id), on = eq[it.cat] === it.id;
          return `<div class="item ${has ? '' : 'locked'} ${on ? 'equipped' : ''} ${has && isNew(it.id) ? 'is-new' : ''}" data-id="${it.id}" style="--rc:${r.color}">
            <img src="${thumb(it)}" alt="">${has && isNew(it.id) ? '<div class="new">NEW</div>' : ''}${has ? '' : '<div class="lock">\uD83D\uDD12</div>'}${on ? '<div class="eq">EQUIPPED</div>' : ''}${it.limited === 'pass' ? '<div class="limited pass">WINTER PASS</div>' : it.limited ? '<div class="limited">DEC 24\u201325</div>' : ''}
            <div class="meta"><div class="nm">${has ? it.name : '???'}</div><div class="rr">${r.name}</div></div></div>`;
        }).join('') + '</div></div>';
    }).join('');
    $('#invGrid').innerHTML = html;
    watchNew();
    $$('#invGrid .item').forEach((el) => el.addEventListener('click', () => equip(el.dataset.id, el)));
    $$('#invGrid [data-shuffle]').forEach((el) => {
      el.addEventListener('click', (e) => e.stopPropagation());
      el.addEventListener('change', () => { const sh = { ...(S.settings.shuffle || {}) }; sh[el.dataset.shuffle] = el.checked; setS({ shuffle: sh }); toast(el.checked ? 'Shuffling your unlocked ones' : 'Shuffle off'); });
    });
  }
  async function equip(id, el) {
    if (!S || !S.progress.owned.includes(id) || invBusy) return;
    const it = I.BY_ID[id];
    if (S.progress.equipped[it.cat] === id) return;
    if (it.cat === 'wallpaper') {
      invBusy = true; if (el) el.classList.add('busy');
      const res = await setWallpaperItem(it);
      invBusy = false; if (el) el.classList.remove('busy');
      if (!res || !res.ok) { toast(res && res.error ? `Couldn\u2019t change the wallpaper: ${res.error}` : 'Couldn\u2019t change the wallpaper.', 9000); return; }
      toast(it.data.scene ? `Wallpaper set: ${it.name}` : 'Your own wallpaper is back');
    } else {
      await api.invoke('hub:equip', id);
      toast(`Equipped ${it.name}`);
    }
    S.progress.equipped[it.cat] = id;
    renderInventory(true);
  }
  async function setWallpaperItem(it) {
    try {
      if (!it.data.scene) return await api.invoke('hub:set-wallpaper', { id: it.id, images: null });
      const sizes = await api.invoke('hub:display-sizes');
      const images = sizes.map((sz) => {
        const c = document.createElement('canvas'); c.width = sz.width; c.height = sz.height;
        A.paintWallpaper(c.getContext('2d'), sz.width, sz.height, it.data.scene);
        // Windows handles JPEG wallpapers most reliably; macOS gets lossless PNG
        const data = S.platform === 'win32' ? c.toDataURL('image/jpeg', 0.95) : c.toDataURL('image/png');
        return { width: sz.width, height: sz.height, nativeW: sz.nativeW, nativeH: sz.nativeH, png: data };
      });
      return await api.invoke('hub:set-wallpaper', { id: it.id, images });
    } catch (e) { return { ok: false, error: e.message }; }
  }

  // ---------- settings ----------
  function renderSettings() {
    const st = S.settings;
    $('#setIntensity').value = st.intensity;
    $('#setPaused').checked = !!st.paused;
    $('#setCursor').checked = !!st.cursorPush;
    $('#setIcicles').checked = !!st.icicles;
    $('#setStorms').checked = !!st.storms;
    $('#setVehicles').value = st.vehicles || 'mix';
    $('#setAuto').checked = !!st.autoPlow;
    $('#setLights').checked = !!st.lights;
    $('#setGarland').checked = !!st.garland;
    $('#setSky').value = st.skyIntensity || 1;
    $('#setGlobe').checked = st.globe !== false;
    $('#setRadio').checked = st.radio !== false;
    $('#setParade').checked = st.parade !== false;
    $('#setGlobeMin').value = String(st.globeMinutes || 5);
    $('#setSounds').checked = !!st.sounds;
    for (const [id, key] of [['#setSoundWind', 'soundWind'], ['#setSoundEngines', 'soundEngines'], ['#setSoundCrunch', 'soundCrunch'], ['#setSoundTrain', 'soundTrain']]) { $(id).checked = st[key] !== false; $(id).disabled = !st.sounds; }
    $('#soundRows').classList.toggle('off', !st.sounds);
    $('#setTrain').checked = st.train !== false;
    $('#setShake').checked = st.shakeFlurry !== false;
    $('#setTips').checked = st.tips !== false;
    $('#setRareFlakes').checked = st.rareFlakes !== false;
  $('#setShowLobby').checked = st.showLobby !== false;
  $('#setFocus').checked = !!st.focus;
  $('#setFriendNews').checked = st.friendNews !== false;
    $('#setCornerFrost').checked = st.cornerFrost !== false;
    $('#setCocoa').checked = st.cocoa !== false;
    $('#setCocoaMin').value = String(st.cocoaMinutes || 50);
    $('#setVolume').value = st.volume == null ? 0.6 : st.volume;
    $('#setHidden').checked = !!st.hidden;
    $('#setLogin').checked = !!S.loginOpen;
    const times = (st.plowTimes || []).slice().sort();
    $('#plowTimes').innerHTML = times.length ? times.map((tm) => `<span class="time">${tm}<button data-t="${tm}" title="Remove">\u00d7</button></span>`).join('') : '<span class="muted small">No scheduled plows</span>';
    $$('#plowTimes button').forEach((b) => b.addEventListener('click', () => setS({ plowTimes: (S.settings.plowTimes || []).filter((x) => x !== b.dataset.t) })));
    const ks = S.keyStatus || {};
    const acts = $('#keyActions');
    acts.innerHTML = '';
    if (ks.unavailable) $('#keyStatus').textContent = 'Not available on this computer.';
    else if (ks.needsPermission) {
      $('#keyStatus').textContent = 'Needs Input Monitoring permission. Snow Day only counts key presses; it never sees what you type.';
      acts.innerHTML = '<button class="btn small" id="kAllow">Ask for permission</button><button class="btn small" id="kOpen">Open System Settings</button><button class="btn small" id="kRestart">Restart Snow Day</button>';
      $('#kAllow').onclick = () => api.invoke('hub:request-keys');
      $('#kOpen').onclick = () => api.invoke('hub:open-privacy');
      $('#kRestart').onclick = () => api.invoke('hub:relaunch');
    } else $('#keyStatus').textContent = `Counting key presses (only how many, never what). ${fmt(S.progress.keysTotal)} so far.`;
    $('#modKey').textContent = MOD();
    $$('.modKey2').forEach((e) => { e.textContent = MOD(); });
  }
  async function setS(patch) { S.settings = await api.invoke('hub:settings', patch) || { ...S.settings, ...patch }; renderSettings(); render(); }
  const bind = (sel, key, conv) => $(sel).addEventListener('change', (e) => setS({ [key]: conv ? conv(e.target) : e.target.checked }));
  bind('#setIntensity', 'intensity', (t) => t.value);
  bind('#setPaused', 'paused');
  bind('#setCursor', 'cursorPush');
  bind('#setIcicles', 'icicles');
  bind('#setStorms', 'storms');
  bind('#setVehicles', 'vehicles', (t) => t.value);
  bind('#setAuto', 'autoPlow');
  bind('#setLights', 'lights');
  bind('#setGarland', 'garland');
  bind('#setSky', 'skyIntensity', (t) => Number(t.value));
  bind('#setGlobe', 'globe');
  bind('#setRadio', 'radio');
  bind('#setParade', 'parade');
  $('#paradeBtn').addEventListener('click', async () => {
    const ok = await api.invoke('hub:parade');
    toast(ok ? 'Here comes the parade! Look at the bottom of your screen.' : 'Turn the snow back on to see the parade.');
  });
  $('#radioHome').addEventListener('click', async () => {
    await api.invoke('hub:settings', { radioPos: null });
    toast('The radio is back under the sign.');
  });
  bind('#setGlobeMin', 'globeMinutes', (t) => Number(t.value));
  bind('#setSounds', 'sounds');
  bind('#setSoundWind', 'soundWind');
  bind('#setSoundEngines', 'soundEngines');
  bind('#setSoundCrunch', 'soundCrunch');
  bind('#setSoundTrain', 'soundTrain');
  bind('#setTrain', 'train');
  bind('#setShake', 'shakeFlurry');
  bind('#setTips', 'tips');
  bind('#setRareFlakes', 'rareFlakes');
  bind('#setCornerFrost', 'cornerFrost');
  bind('#setShowLobby', 'showLobby');
  bind('#setFocus', 'focus');
  bind('#setFriendNews', 'friendNews');
  $('#missedMore').addEventListener('click', () => { missedAll = !missedAll; renderMissed(); });
  $('#diagCopy').addEventListener('click', async () => { await api.invoke('hub:copy-report'); toast('Report copied. Paste it into a message.'); });
  $('#trainBtn').addEventListener('click', async () => {
    const ok = await api.invoke('hub:train');
    toast(ok ? 'All aboard! Look at the bottom of your screen.' : 'Turn the snow back on to see the train.');
  });
  bind('#setCocoa', 'cocoa');
  bind('#setCocoaMin', 'cocoaMinutes', (t) => Number(t.value));
  bind('#setVolume', 'volume', (t) => Number(t.value));
  $('#refreshSnow').addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Refreshing\u2026';
    await api.invoke('hub:refresh-snow');
    setTimeout(() => { b.disabled = false; b.textContent = 'Refresh the snow'; }, 2500);
  });
  $('#quitApp').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (b.dataset.sure) { api.invoke('hub:quit'); return; }
    b.dataset.sure = '1'; b.textContent = 'Click again to quit';
    setTimeout(() => { delete b.dataset.sure; b.textContent = 'Quit Snow Day'; }, 4000);
  });
  $('#testSound').addEventListener('click', () => { SnowSound.setEnabled(true); SnowSound.setVolume(Number($('#setVolume').value)); SnowSound.fanfare('rare'); SnowSound.setEnabled(!!S.settings.sounds); });
  bind('#setHidden', 'hidden');
  $('#setLogin').addEventListener('change', async (e) => { const st = await api.invoke('hub:login', e.target.checked); if (st) S.loginOpen = st.loginOpen; });
  $('#addTime').addEventListener('click', () => {
    const v = $('#newTime').value;
    if (!/^\d\d:\d\d$/.test(v)) return;
    const list = new Set(S.settings.plowTimes || []); list.add(v);
    setS({ plowTimes: [...list] });
  });
  $('#actPlow').addEventListener('click', () => { api.invoke('hub:command', 'plow'); toast('The plow is on its way!'); });
  $('#actMelt').addEventListener('click', () => { api.invoke('hub:command', 'melt'); toast('All the snow melted'); });
  $('#actPause').addEventListener('click', () => setS({ paused: !S.settings.paused }));

  // ---------- stats (#32) ----------
  // ---------- Winter Pass (#115) ----------
  function renderPass() {
    if (!S || !window.SnowPass) return;
    const P = window.SnowPass, ps = S.pass || { active: false, keys: 0, level: 0 };
    $('#passLevel').textContent = ps.level;
    $('#passOf').textContent = `of ${P.LEVELS}`;
    const inLevel = ps.level >= P.LEVELS ? P.KEYS_PER_LEVEL : ps.keys - ps.level * P.KEYS_PER_LEVEL;
    $('#passBar').style.width = (ps.active ? (inLevel / P.KEYS_PER_LEVEL) * 100 : 0) + '%';
    if (!ps.active) {
      $('#passSub').textContent = 'The Winter Pass runs December 1–31. See you next December!';
      $('#passKeys').textContent = '';
    } else {
      const daysLeft = 31 - new Date().getDate();
      $('#passSub').textContent = `Type to climb ${P.LEVELS} levels this December. Every level has a reward. ${daysLeft === 0 ? 'Last day!' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left.`}`;
      $('#passKeys').textContent = ps.level >= P.LEVELS ? `Pass complete! ${fmt(ps.keys)} key presses this December.` : `${fmt(inLevel)} / ${fmt(P.KEYS_PER_LEVEL)} key presses to level ${ps.level + 1} • ${fmt(ps.keys)} this December`;
    }
    const icon = (r) => r.golden ? '✨' : r.present ? '🎁' : '🍭';
    const ready = new Set(ps.ready || []), claimed = new Set(ps.claimed || []);
    let html = '';
    for (let l = 1; l <= P.LEVELS; l++) {
      const r = P.REWARDS[l] || {};
      const it = r.item && I.BY_ID[r.item];
      const isReady = ready.has(l), isGot = claimed.has(l);
      const cls = ['pl', isGot ? 'got' : '', isReady ? 'ready' : '', ps.active && l === ps.level + 1 ? 'next' : '', it ? 'item' : ''].join(' ');
      html += `<div class="${cls}" data-lv="${l}"><div class="lv">Level ${l}</div>${it ? `<img src="${thumb(it)}" alt="">` : `<div class="ic">${icon(r)}</div>`}<div class="rw">${P.describe(r, I)}</div>${isReady ? `<button class="btn gold claim" data-claim="${l}">Claim</button>` : ''}</div>`;
    }
    $('#passTrack').innerHTML = html;
    // claim banner
    const n = ready.size;
    $('#claimBanner').hidden = !ps.active || !n;
    $('#claimTitle').textContent = n === 1 ? '1 reward ready to claim!' : `${n} rewards ready to claim!`;
    $('#claimAll').textContent = n > 1 ? 'Claim all' : 'Claim';
    // daily quests (#163)
    const qs = S.quests;
    $('#quests').hidden = !ps.active || !qs;
    if (qs) {
      const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const hrs = Math.floor((mid - now) / 3600000), mins = Math.floor(((mid - now) % 3600000) / 60000);
      $('#questNote').textContent = hrs >= 1 ? `New quests in ${hrs} h ${mins} min` : `New quests in ${mins} min`;
      const QB = P.QUEST_BY_ID || {};
      $('#questList').innerHTML = qs.list.map((q) => {
        const d = QB[q.id] || { name: q.id, icon: '' };
        const pct = Math.min(100, (q.n / q.goal) * 100);
        const count = q.done ? '\u2713 Done' : q.goal >= 1000 ? `${fmt(q.n)} / ${fmt(q.goal)}` : `${q.n} / ${q.goal}`;
        return `<div class="q ${q.done ? 'done' : ''}"><div class="qi">${d.icon}</div><div class="qn">${d.name}</div><div class="qc">${count}</div><div class="qb"><div style="width:${pct}%"></div></div></div>`;
      }).join('') + `<div class="q-bonus ${qs.bonus ? 'got' : ''}">${qs.bonus ? '\uD83C\uDF81 All three done! Your bonus present is on the sign.' : 'Each quest: +half a pass level. Finish all three for a bonus present.'}</div>`;
    }
  }
  // ---------- claiming pass rewards (2.8) ----------
  let claiming = false;
  async function claimPass(which, btn) {
    if (claiming) return;
    claiming = true;
    if (btn) btn.disabled = true;
    try {
      const res = await api.invoke('hub:pass-claim', which);
      if (!res || res.error) { if (res && res.state) { S = res.state; render(); } return; }
      const got = res.got || [];
      // a pop on the cards that were just claimed
      S = res.state; render();
      for (const g of got) { const el = document.querySelector(`.pl[data-lv="${g.level}"]`); if (el) el.classList.add('claimed-now'); }
      // the biggest item gets the full reveal card; otherwise confetti and a fanfare sized to the best reward
      const items = got.filter((g) => g.item).sort((a, b) => window.SnowPass.RANK.indexOf(b.rarity) - window.SnowPass.RANK.indexOf(a.rarity));
      if (items.length) showReveal({ item: items[0].item, duplicate: !!items[0].spare, bonus: 0, pass: items[0].level });
      else {
        celebrate(res.best);
        if (window.SnowSound) SnowSound.fanfare(res.best);
        if (['epic', 'legendary', 'spirit'].includes(res.best)) api.invoke('hub:celebrate', res.best);
      }
      const P = window.SnowPass;
      toast(got.length === 1 ? `Claimed: ${P.describe(got[0].reward, I)}` : `Claimed ${got.length} rewards!`);
    } finally { claiming = false; if (btn) btn.disabled = false; }
  }
  $('#passTrack').addEventListener('click', (e) => { const b = e.target.closest('[data-claim]'); if (b) claimPass(Number(b.dataset.claim), b); });
  $('#claimAll').addEventListener('click', (e) => claimPass('all', e.currentTarget));

  function renderStats() {
    const st = S.stats, p = S.progress;
    const tiles = [
      ['Snowflakes landed today', fmt(st.flakesToday)],
      ['Snowflakes all time', fmt(st.flakesTotal)],
      ['Plows sent', fmt(st.plowsTotal)],
      ['Snowmen built', fmt(st.snowmenBuilt)],
      ['Snowmen knocked over', fmt(st.snowmenKnocked || 0)],
      ['Golden presents opened', fmt(st.goldenOpened || 0)],
      ['Best snow streak', `${fmt(p.bestStreak || p.streak || 1)} days`],
      ['Deepest drift', `${(st.deepestDrift / 8).toFixed(1)} in`],
      ['Surprise snowstorms', fmt(st.storms)],
      ['Key presses counted', fmt(p.keysTotal)],
      ['Presents received', fmt(st.presentsReceived)],
      ['Presents opened', fmt(st.presentsOpened)],
      ['Items collected', `${p.owned.length} / ${I.ITEMS.length}`],
      ['Days to Christmas', S.daysToChristmas === 0 ? 'Today!' : fmt(S.daysToChristmas)],
    ];
    $('#trainNote').textContent = S.settings.train === false ? 'The train is turned off in Settings.' : 'It rolls by at the top of every hour, and sometimes drops off a present.';
    $('#paradeNote').textContent = S.settings.parade === false ? 'The parade is turned off in Settings.' : 'It also rolls by on its own on Christmas Eve after 6 pm.';
    $('#statGrid').innerHTML = tiles.map(([k, v]) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
    const got = p.achievements || {};
    const AL = window.SnowAchievements ? SnowAchievements.LIST : [];
    $('#achCount').textContent = `${AL.filter((a) => got[a.id]).length} of ${AL.length}`;
    $('#achGrid').innerHTML = AL.map((a) => (a.secret && !got[a.id])
      ? '<div class="ach locked secret"><div class="ic">\u2754</div><div><div class="nm">???</div><div class="ds">Secret achievement. Keep playing to find it.</div></div></div>'
      : `<div class="ach ${got[a.id] ? 'got' : 'locked'}${a.secret ? ' secret' : ''}"><div class="ic">${a.icon}</div><div><div class="nm">${a.name}</div><div class="ds">${a.secret ? 'Secret: ' : ''}${a.desc}</div></div></div>`).join('');
  }


  // ---------- the present on the Presents page (canvas, animated) ----------
  const Gift = (() => {
    const cv = $('#giftCanvas'), g = cv.getContext('2d');
    const W = cv.width, H = cv.height, K = W / 340; // canvas is drawn at 2x
    let counts = { normal: 0, golden: 0 };
    let mode = 'idle', t0 = performance.now(), openT0 = 0, openGolden = false, done = null;
    let parts = [];
    let lastWiggle = 0;
    const ease = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

    function crowbar(x, y, s, rot) {
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
      const path = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -100); g.arc(18, -100, 18, Math.PI, Math.PI * 1.85); };
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 15; path(); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 12; path(); g.stroke();
      g.lineCap = 'butt'; g.strokeStyle = '#e8323c'; g.lineWidth = 11.5; g.setLineDash([9, 9]); path(); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#e8323c'; g.beginPath(); g.moveTo(-6, -2); g.lineTo(6, -2); g.lineTo(3, 12); g.lineTo(-3, 12); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-3, -10); g.lineTo(-3, -96); g.stroke();
      g.restore();
    }
    function sparkle(x, y, vx, vy, life, col, size) { parts.push({ x, y, vx, vy, life: 0, max: life, col, size, kind: 'star' }); }
    function ribbonBit(x, y, vx, vy, col) { parts.push({ x, y, vx, vy, life: 0, max: 1.3, col, size: 10 * K, kind: 'ribbon', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14 }); }

    function frame(now) {
      requestAnimationFrame(frame);
      if (!$('#tab-presents').classList.contains('active') && mode !== 'opening') return;
      const t = (now - t0) / 1000;
      g.clearRect(0, 0, W, H);
      const cx = W / 2, gy = H * 0.86, size = 175 * K;
      const total = counts.normal + counts.golden;
      const style = mode === 'opening' ? (openGolden ? 'gold' : 0) : counts.normal > 0 ? 0 : counts.golden > 0 ? 'gold' : 0;

      // floor glow
      const fg = g.createRadialGradient(cx, gy, 4, cx, gy, size * 1.1);
      fg.addColorStop(0, style === 'gold' ? 'rgba(255,214,90,0.3)' : 'rgba(255,255,255,0.12)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = fg; g.fillRect(0, 0, W, H);

      if (mode !== 'opening') {
        if (!total) {
          g.globalAlpha = 0.35; g.filter = 'grayscale(1)';
          A.drawGift3D(g, cx, gy, size, { style: 0, t });
          g.filter = 'none'; g.globalAlpha = 1;
        } else {
          // a second, smaller gift peeking from behind when there's more than one kind
          if (counts.golden > 0 && counts.normal > 0) A.drawGift3D(g, cx + size * 0.62, gy - 4 * K, size * 0.55, { style: 'gold', t });
          if (counts.normal > 1 || (counts.golden > 1 && !counts.normal)) A.drawGift3D(g, cx - size * 0.64, gy - 2 * K, size * 0.5, { style: counts.normal > 1 ? 3 : 'gold', t: t + 1 });
          const bob = Math.sin(t * 2) * 5 * K;
          let rot = 0;
          if (t - lastWiggle > 3.6) lastWiggle = t;
          const wk = t - lastWiggle;
          if (wk < 0.55) rot = Math.sin(wk * 30) * 0.05 * (1 - wk / 0.55);
          g.save(); g.translate(cx, gy); g.rotate(rot); g.translate(-cx, -gy);
          A.drawGift3D(g, cx, gy + bob * 0.3 - Math.max(0, bob), size, { style, t, tag: 'For you' });
          g.restore();
          if (Math.random() < 0.08) sparkle(cx + (Math.random() - 0.5) * size * 1.3, gy - Math.random() * size * 1.1, 0, -10 * K, 1.2, style === 'gold' ? '#ffe08a' : '#ffffff', 6 * K);
        }
      } else {
        const ot = (now - openT0) / 1000;
        let lift = 0, lidRot = 0, glow = 0, shake = 0, snapped = false, lidOff = false;
        // the crowbar's flat end wedges into the gap under the lid; the hooked handle sticks out up-right
        const wedgeX = cx + size * 0.12, wedgeY = gy - size * 0.66;
        let cbx = W + 80 * K, cby = wedgeY - 80 * K, cbr = 0.95, cbShow = true;
        if (ot < 0.4) {                               // crowbar slides in
          const k = ease(ot / 0.4);
          cbx = W + 120 * K + (wedgeX - W - 120 * K) * k; cby = wedgeY - 90 * K * (1 - k); cbr = 0.95 - 0.25 * (1 - k);
        } else if (ot < 1.5) {                        // three pry pulses
          const k = (ot - 0.4) / 0.35, pulse = Math.floor(k), f = k - pulse;
          const pump = Math.sin(Math.min(1, f) * Math.PI);
          lift = (5 + pulse * 3) * K * pump;
          cbx = wedgeX; cby = wedgeY - lift * 0.6; cbr = 0.95 + 0.38 * pump;
          shake = (2 + pulse * 1.5) * K * pump;
          glow = 0.25 + pulse * 0.22;
          if (pump > 0.7 && Math.random() < 0.5) sparkle(cx + (Math.random() - 0.5) * size, gy - size * 0.78, (Math.random() - 0.5) * 60 * K, -(40 + Math.random() * 80) * K, 0.8, '#fff2b0', 7 * K);
        } else if (ot < 1.95) {                       // the lid bursts off
          const k = ease((ot - 1.5) / 0.45);
          lift = (14 + 260 * k) * K; lidRot = -1.4 * k; glow = 0.9; snapped = true;
          cbx = wedgeX + 140 * K * k; cby = wedgeY + 220 * K * k * k; cbr = 1.33 + 2.4 * k;
          if (!openGolden ? !Gift._snapped : !Gift._snapped) {
            Gift._snapped = true;
            const st = openGolden ? '#ffffff' : '#ffd23f';
            for (let i = 0; i < 10; i++) ribbonBit(cx, gy - size * 0.85, (Math.random() - 0.5) * 420 * K, -(160 + Math.random() * 260) * K, st);
            for (let i = 0; i < 30; i++) sparkle(cx, gy - size * 0.8, (Math.random() - 0.5) * 380 * K, -(120 + Math.random() * 300) * K, 1.1, '#fff6c8', 8 * K);
          }
        } else {                                      // light pours out
          lidOff = true; glow = 1; cbShow = false;
          const k = (ot - 1.95) / 0.7;
          const bx = cx, by = gy - size * 0.82;
          g.save(); g.translate(bx, by); g.rotate(ot * 0.6);
          for (let i = 0; i < 12; i++) {
            g.rotate(Math.PI / 6);
            const len = size * (1.1 + 0.8 * ease(k));
            const rg = g.createLinearGradient(0, 0, 0, -len);
            rg.addColorStop(0, `rgba(255,244,190,${0.55 * Math.min(1, k * 2)})`); rg.addColorStop(1, 'rgba(255,244,190,0)');
            g.fillStyle = rg; g.beginPath(); g.moveTo(-6 * K, 0); g.lineTo(-22 * K, -len); g.lineTo(22 * K, -len); g.lineTo(6 * K, 0); g.closePath(); g.fill();
          }
          g.restore();
          if (Math.random() < 0.6) sparkle(cx + (Math.random() - 0.5) * size * 0.8, gy - size * 0.8, (Math.random() - 0.5) * 40 * K, -(80 + Math.random() * 160) * K, 1, openGolden ? '#ffe08a' : '#ffffff', 7 * K);
        }
        const sx = (Math.random() - 0.5) * shake * 2;
        g.save(); g.translate(sx, 0);
        A.drawGift3D(g, cx, gy, size, { style, t, lift, lidRot, glow, ribbonSnapped: snapped, lidOff });
        g.restore();
        if (cbShow) crowbar(cbx, cby, 0.8 * K, cbr);
        if (ot >= 2.45) {
          // flash, then hand over to the reel
          const k = Math.min(1, (ot - 2.45) / 0.2);
          g.fillStyle = `rgba(255,250,230,${0.85 * Math.sin(k * Math.PI)})`; g.fillRect(0, 0, W, H);
          if (ot >= 2.65 && done) { const d = done; done = null; d(); }
        }
      }

      // particles
      const dt = 1 / 60;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt; p.vy += (p.kind === 'ribbon' ? 600 : 60) * K * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life > p.max) { parts.splice(i, 1); continue; }
        const a = 1 - p.life / p.max;
        g.globalAlpha = a;
        if (p.kind === 'ribbon') {
          p.rot += p.vr * dt;
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.col; g.fillRect(-p.size, -p.size * 0.2, p.size * 2, p.size * 0.4); g.restore();
        } else {
          g.fillStyle = p.col; A.star(g, p.x, p.y, p.size * a + 1, (p.size * a + 1) * 0.4, 4); g.fill();
        }
        g.globalAlpha = 1;
      }
    }
    requestAnimationFrame(frame);
    return {
      setState(c) { counts = c; },
      open(golden) {
        return new Promise((resolve) => {
          mode = 'opening'; openGolden = !!golden; openT0 = performance.now(); Gift._snapped = false; done = resolve;
          if (window.SnowSound) { SnowSound.creak(); setTimeout(() => SnowSound.creak(), 380); }
        });
      },
      reset() { mode = 'idle'; parts = []; },
      _snapped: false,
    };
  })();

  // ---------- opening a present ----------
  let opening = false, openingGolden = false;
  const CARD = 148; // 140 + 8 gap
  const WIN_INDEX = 52;
  function fillerItem() {
    const rid = I.rollRarity();
    const pool = I.ITEMS.filter((i) => i.rarity === rid && !i.default);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function cardHTML(it) {
    const r = rarity(it.rarity);
    return `<div class="rcard" style="--rc:${r.color};--rcg:${hexA(r.color, 0.35)}"><img src="${thumb(it)}"><div class="nm">${it.name}</div><div class="rr">${r.name}</div></div>`;
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function openPresent(golden) {
    if (opening || !S) return;
    golden = !!golden;
    if ((golden ? S.progress.goldenPresents || 0 : S.progress.presents) < 1 || S.progress.crowbars < 1) return;
    opening = true; openingGolden = golden; render();
    const res = await api.invoke('hub:open-present', golden);
    if (!res || res.error) {
      opening = false; openingGolden = false; render();
      toast(res && res.error === 'no-crowbar' ? 'You need a Candy Cane Crowbar first.' : 'No presents to open.');
      return;
    }
    if (golden) S.progress.goldenPresents -= 1; else S.progress.presents -= 1;
    S.progress.crowbars -= 1;
    render();      // the new item isn't in the inventory yet: it appears once you equip it or close the reveal
    await Gift.open(golden);

    // the reel
    const reel = $('#reel');
    const items = [];
    for (let i = 0; i < 60; i++) items.push(i === WIN_INDEX ? res.item : fillerItem());
    reel.innerHTML = items.map(cardHTML).join('');
    reel.style.transition = 'none';
    reel.style.transform = 'translateX(0px)';
    $('#opening').hidden = false;
    const wrapW = $('.reel-wrap').clientWidth;
    void reel.offsetWidth;
    const jitter = (Math.random() - 0.5) * 110;
    const target = -(WIN_INDEX * CARD + 70 - wrapW / 2 + jitter);
    reel.style.transition = 'transform 7s cubic-bezier(0.08, 0.6, 0.1, 1)';
    reel.style.transform = `translateX(${target}px)`;
    // a tick each time a card passes the marker
    let lastIdx = null, lastX = 0, lastT = performance.now();
    const tickLoop = (now) => {
      if (!opening) return;
      const m = new DOMMatrixReadOnly(getComputedStyle(reel).transform);
      const x = -m.m41 + wrapW / 2;
      const idx = Math.floor(x / CARD);
      if (lastIdx !== null && idx !== lastIdx && window.SnowSound) SnowSound.tick(Math.abs(x - lastX) / Math.max(1, now - lastT) / 4);
      lastIdx = idx; lastX = x; lastT = now;
      requestAnimationFrame(tickLoop);
    };
    requestAnimationFrame(tickLoop);
    await wait(7150);
    const win = reel.children[WIN_INDEX];
    win.classList.add('win');
    await wait(700);
    $('#opening').hidden = true;
    Gift.reset();
    opening = false; openingGolden = false;
    showReveal(res);
    render();
  }
  $('#openBtn').addEventListener('click', () => openPresent(false));
  $('#openGoldBtn').addEventListener('click', () => openPresent(true));

  // ---------- reveal ----------
  let revealItem = null, revealAnim = 0;
  function showReveal(res) {
    const it = res.item, r = rarity(it.rarity);
    revealItem = it;
    const rv = $('#reveal');
    rv.className = 'reveal ' + it.rarity;
    rarityVars($('#revealCard'), it.rarity);
    rv.style.setProperty('--rayc', hexA(r.color, it.rarity === 'spirit' ? 0.22 : 0.16));
    const rr = $('#revealRarity');
    rr.textContent = r.name;
    rr.className = 'reveal-rarity' + (it.rarity === 'spirit' ? ' rar-spirit' : '');
    $('#revealName').textContent = it.name;
    const cat = I.CATEGORIES.find((c) => c.id === it.cat);
    $('#revealSub').textContent = res.from ? `${cat.name} \u2022 a gift from ${res.from}!` + (res.duplicate ? ' You already had it, so it\u2019s a spare to gift or trade.' : '') : (res.duplicate
      ? `${cat.name} \u2014 already in your collection, so you got +${res.bonus} typing progress${res.bonus ? '' : ''} and a spare to gift or trade.`
      : res.pass ? `${cat.name} \u2022 your Winter Pass level ${res.pass} reward!` : `New ${cat.name.toLowerCase()} unlocked!`) + (it.limited && !res.pass && it.limited !== 'pass' ? ' (Christmas limited edition)' : '');
    $('#revealEquip').hidden = !!res.duplicate && S.progress.equipped[it.cat] === it.id;
    $('#revealEquip').textContent = it.cat === 'wallpaper' ? 'Set as wallpaper' : 'Equip';
    $('#revealAgain').hidden = !!res.pass || !((S.progress.presents > 0 || (S.progress.goldenPresents || 0) > 0) && S.progress.crowbars > 0);
    rv.hidden = false;
    const c = $('#revealArt'), g = c.getContext('2d');
    const t0 = performance.now();
    cancelAnimationFrame(revealAnim);
    const loop = (now) => { A.drawItemPreview(g, it, c.width, c.height, (now - t0) / 1000 + 1); revealAnim = requestAnimationFrame(loop); };
    revealAnim = requestAnimationFrame(loop);
    celebrate(it.rarity);
    if (window.SnowSound) SnowSound.fanfare(it.rarity);
    if (['epic', 'legendary', 'spirit'].includes(it.rarity)) api.invoke('hub:celebrate', it.rarity);
  }
  // The opened item is held back (inventory, NEW badge, achievements, friends, the screen) until the reveal is done
  async function finishReveal() {
    const it = revealItem;
    if (!it) return;
    revealItem = null;
    const st = await api.invoke('hub:revealed', it.id);
    if (st && st.progress) { S = st; render(); }
  }
  function closeReveal() { $('#reveal').hidden = true; cancelAnimationFrame(revealAnim); finishReveal(); }
  $('#revealClose').addEventListener('click', closeReveal);
  $('#revealAgain').addEventListener('click', () => { closeReveal(); show('presents'); openPresent(S.progress.presents < 1); });
  $('#revealEquip').addEventListener('click', async () => {
    if (!revealItem) return;
    const it = revealItem;
    const btn = $('#revealEquip'); btn.disabled = true; btn.textContent = it.cat === 'wallpaper' ? 'Setting wallpaper\u2026' : 'Equipping\u2026';
    await finishReveal();
    await equip(it.id);
    btn.disabled = false; btn.hidden = true;
  });

  // ---------- confetti (wilder for rarer items) ----------
  const cf = $('#confetti'), cg = cf.getContext('2d');
  let parts = [], cfRun = false;
  function sizeConfetti() { cf.width = innerWidth * devicePixelRatio; cf.height = innerHeight * devicePixelRatio; }
  sizeConfetti(); addEventListener('resize', sizeConfetti);
  const PAL = {
    common: ['#cfd8dc', '#ffffff', '#90a4ae'],
    uncommon: ['#5cc56b', '#c8f5cf', '#ffffff', '#2e9e4a'],
    rare: ['#4a90ff', '#a9cdff', '#ffffff', '#2a5fd6'],
    epic: ['#b05cff', '#e2c3ff', '#ffffff', '#7a2fd6', '#ff7be0'],
    legendary: ['#ffb300', '#ffe08a', '#fff6d6', '#ff8f00', '#ffffff'],
    spirit: ['#d4202f', '#2e9e4a', '#ffd700', '#ffffff', '#ff5a66', '#4cd07a'],
    sparkle: ['#fff6c2', '#ffd23f', '#ffffff'],
  };
  const LEVEL = {
    common: { n: 70, waves: 1, fw: 0, shake: 0 },
    uncommon: { n: 140, waves: 1, fw: 0, shake: 0 },
    rare: { n: 260, waves: 2, fw: 0, shake: 0, streamers: 20 },
    epic: { n: 420, waves: 3, fw: 2, shake: 0, streamers: 40 },
    legendary: { n: 650, waves: 4, fw: 6, shake: 1, streamers: 60, rain: 200 },
    spirit: { n: 900, waves: 6, fw: 16, shake: 2, streamers: 100, rain: 500, stars: 120 },
  };
  function add(p) { parts.push(p); if (!cfRun) { cfRun = true; requestAnimationFrame(stepConfetti); } }
  function piece(x, y, vx, vy, cols, kind) {
    add({ x, y, vx, vy, g: kind === 'spark' ? 220 : 600, life: 0, max: kind === 'spark' ? 1.4 + Math.random() : 3.5 + Math.random() * 2.5,
      w: kind === 'streamer' ? 4 : 6 + Math.random() * 6, h: kind === 'streamer' ? 22 + Math.random() * 18 : 3 + Math.random() * 3,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14, flip: Math.random() * 6.28, vf: 4 + Math.random() * 8,
      c: cols[(Math.random() * cols.length) | 0], kind: kind || 'rect' });
  }
  function burst(rid, x, y, n) {
    const cols = PAL[rid] || PAL.common;
    n = n || 40;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 150 + Math.random() * 450; piece(x, y, Math.cos(a) * s, Math.sin(a) * s - 200, cols, rid === 'sparkle' ? 'spark' : 'rect'); }
  }
  function firework(cols) {
    const x = innerWidth * (0.15 + Math.random() * 0.7), y = innerHeight * (0.12 + Math.random() * 0.35);
    const c = cols[(Math.random() * cols.length) | 0];
    for (let i = 0; i < 70; i++) { const a = (i / 70) * 6.28, s = 160 + Math.random() * 260; piece(x, y, Math.cos(a) * s, Math.sin(a) * s, [c, '#ffffff'], 'spark'); }
  }
  function celebrate(rid) {
    const L = LEVEL[rid] || LEVEL.common, cols = PAL[rid] || PAL.common;
    const W = innerWidth, H = innerHeight;
    for (let w = 0; w < L.waves; w++) {
      setTimeout(() => {
        const per = Math.round(L.n / L.waves);
        for (let i = 0; i < per / 2; i++) {
          piece(0, H * 0.75, 300 + Math.random() * 700, -(500 + Math.random() * 900), cols);
          piece(W, H * 0.75, -(300 + Math.random() * 700), -(500 + Math.random() * 900), cols);
        }
        burst(rid, W / 2, H * 0.42, Math.round(per / 3));
        for (let i = 0; i < (L.streamers || 0) / L.waves; i++) piece(Math.random() * W, -20, (Math.random() - 0.5) * 80, 80 + Math.random() * 200, cols, 'streamer');
      }, w * 450);
    }
    for (let i = 0; i < (L.rain || 0); i++) setTimeout(() => piece(Math.random() * W, -20, (Math.random() - 0.5) * 60, 60 + Math.random() * 160, cols), Math.random() * 3500);
    for (let f = 0; f < L.fw; f++) setTimeout(() => firework(cols), 300 + f * 330 + Math.random() * 200);
    for (let i = 0; i < (L.stars || 0); i++) setTimeout(() => { const x = Math.random() * W; add({ x, y: -20, vx: (Math.random() - 0.5) * 40, vy: 120 + Math.random() * 200, g: 40, life: 0, max: 5, w: 14 + Math.random() * 10, h: 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 4, flip: 0, vf: 0, c: '#ffd700', kind: 'star' }); }, Math.random() * 4000);
    if (L.shake) { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 1000 * L.shake); }
  }
  let lastCf = performance.now();
  function stepConfetti(now) {
    const dt = Math.min(0.05, (now - lastCf) / 1000); lastCf = now;
    const d = devicePixelRatio;
    cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, cf.width, cf.height); cg.setTransform(d, 0, 0, d, 0, 0);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      const drag = Math.exp(-(p.kind === 'spark' ? 1.8 : 1.2) * dt);
      p.vx *= drag; if (p.kind === 'spark') p.vy *= drag;
      p.vy += p.g * dt;
      if (p.kind !== 'spark' && p.kind !== 'star') { p.vy = Math.min(p.vy, 170); p.vx += Math.sin(p.life * 3 + p.flip) * 40 * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt;
      if (p.life > p.max || p.y > innerHeight + 60) { parts.splice(i, 1); continue; }
      const a = Math.min(1, (p.max - p.life) * 1.5);
      cg.globalAlpha = a;
      if (p.kind === 'spark') {
        cg.fillStyle = p.c; cg.beginPath(); cg.arc(p.x, p.y, 2.2 * (1 - p.life / p.max) + 0.6, 0, 6.28); cg.fill();
      } else if (p.kind === 'star') {
        cg.save(); cg.translate(p.x, p.y); cg.rotate(p.rot);
        A.star(cg, 0, 0, p.w / 2, p.w / 4.5, 5); cg.fillStyle = p.c; cg.shadowColor = '#ffd700'; cg.shadowBlur = 12; cg.fill(); cg.restore();
      } else {
        cg.save(); cg.translate(p.x, p.y); cg.rotate(p.rot);
        cg.fillStyle = p.c; cg.fillRect(-p.w / 2 * Math.abs(Math.cos(p.flip)), -p.h / 2, p.w * Math.abs(Math.cos(p.flip)) + 0.5, p.h);
        cg.restore();
      }
    }
    cg.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(stepConfetti); else { cfRun = false; cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, cf.width, cf.height); }
  }

  // ---------- welcome (#34) ----------
  function openWelcome() {
    const w = $('#welcome');
    w.hidden = false;
    const c = $('#welcomeArt'), g = c.getContext('2d');
    A.paintWallpaper(g, c.width, c.height, 'pines');
    A.drawSign(g, 26, c.height - 6 + 0, ['Snow Day', S ? S.countdown : ''], true, 1, null, null, S && S.progress.equipped && I.BY_ID[S.progress.equipped.sign] ? I.BY_ID[S.progress.equipped.sign].data : null);
    A.drawPresent(g, 34, c.height - 6 - A.SIGN.lift - 30, 24, 0, false, 0);
    A.drawPresent(g, 63, c.height - 6 - A.SIGN.lift - 30, 24, 1, false, 0);
    A.drawSnowman(g, 470, c.height - 10, 0.9, 1, 'tophat', 1);
    A.drawPlow(g, { x: 360, gy: c.height - 8, dir: 1, s: 0.6, pal: I.BY_ID['plow-classic'].data, mound: 12, spin: 0 }, 1.1);
    $('#trayWord').textContent = S && S.platform === 'win32' ? 'system tray' : 'menu bar';
    const needs = S && S.keyStatus && S.keyStatus.needsPermission;
    $('#welcomeAllow').hidden = !needs;
    const pn = $('#welcomePerm');
    pn.hidden = !needs;
    if (needs) pn.innerHTML = 'On Mac, counting key presses needs <b>Input Monitoring</b> permission. Click <b>Allow typing to count</b>, switch on Snow Day in the list that opens, then restart Snow Day from Settings.';
    $$('.modKey2').forEach((e) => { e.textContent = MOD(); });
  }
  $('#welcomeAllow').addEventListener('click', async () => {
    const st = await api.invoke('hub:request-keys');
    if (st && st.needsPermission) api.invoke('hub:open-privacy');
    toast('Turn on Snow Day under Input Monitoring, then restart it');
  });
  $('#welcomeGo').addEventListener('click', () => { $('#welcome').hidden = true; api.invoke('hub:welcomed'); });

  // ---------- background snow ----------
  (() => {
    const c = $('#bgsnow'), g = c.getContext('2d');
    let fl = [];
    const size = () => { c.width = innerWidth; c.height = innerHeight; fl = Array.from({ length: 70 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: 0.6 + Math.random() * 1.8, v: 12 + Math.random() * 25, p: Math.random() * 6 })); };
    size(); addEventListener('resize', size);
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (const f of fl) {
        f.y += f.v * dt; f.x += Math.sin(now / 1000 + f.p) * 8 * dt;
        if (f.y > c.height + 4) { f.y = -4; f.x = Math.random() * c.width; }
        g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.28); g.fill();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  })();

  // ---------- start ----------
  (async () => {
    S = await api.invoke('hub:get');
    drawHero();
    render();
    const tab = new URLSearchParams(location.search).get('tab') || 'home';
    show(tab);
    if (tab !== 'welcome' && S && !S.progress.welcomed) openWelcome();
  })();

  // ---------- a Snow Day announcement: banner with the time left ----------
  function renderSnowDay() {
    const until = (S && S.snowDayUntil) || 0, left = Math.ceil((until - Date.now()) / 1000);
    $('#snowDayBanner').hidden = !(left > 0);
    if (left > 0) $('#snowDayLeft').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`;
  }
  setInterval(() => { if (S) renderSnowDay(); }, 1000);

  // ---------- letters (update notes and news from your mail truck) ----------
  function ago(at) { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function renderLetters() {
    const L = (S && S.letters) || [];
    $('#lettersBox').hidden = !L.length;
    $('#lettersList').innerHTML = L.slice(0, 8).map((l) => `<button class="lt ${l.read ? '' : 'unread'}" data-id="${esc(l.id)}"><span class="env">${l.read ? '\u2709\uFE0F' : '\uD83D\uDC8C'}</span><span><div class="tt">${esc(l.title)}</div><div class="fr">${esc(l.from)}</div></span><span class="tm">${ago(l.at)}</span></button>`).join('');
    $$('#lettersList .lt').forEach((b) => b.addEventListener('click', () => openLetter(b.dataset.id)));
  }
  let letterNow = null;
  async function openLetter(id) {
    const L = (S && S.letters) || [];
    const l = id ? L.find((x) => x.id === id) : (L.filter((x) => !x.read).pop() || L[0]);     // oldest unread first
    if (!l) return;
    letterNow = l.id;
    $('#letterFrom').textContent = `From: ${l.from}`;
    $('#letterTitle').textContent = l.title;
    $('#letterBody').innerHTML = (l.body || []).map((p) => `<p>${esc(p)}</p>`).join('');
    const more = L.filter((x) => !x.read && x.id !== l.id).length;
    $('#letterNext').hidden = !more;
    $('#letterCount').textContent = more ? `${more} more unread` : '';
    $('#letterModal').hidden = false;
    if (!l.read) {
      l.read = true; render();
      const st = await api.invoke('hub:letter-read', l.id);
      if (st && st.progress) { S = st; render(); }
    }
    if (window.SnowSound && SnowSound.tick) SnowSound.tick(0.5);
  }
  $('#letterClose').addEventListener('click', () => { $('#letterModal').hidden = true; letterNow = null; });
  $('#letterNext').addEventListener('click', () => openLetter(null));
  $('#letterModal').addEventListener('click', (e) => { if (e.target.id === 'letterModal') { $('#letterModal').hidden = true; letterNow = null; } });

  // ---------- report a bug ----------
  $('#reportBug').addEventListener('click', () => { $('#bugModal').hidden = false; setTimeout(() => $('#bugTitle').focus(), 30); });
  $('#bugCancel').addEventListener('click', () => { $('#bugModal').hidden = true; });
  const bugData = () => ({ title: $('#bugTitle').value.trim(), text: $('#bugText').value.trim(), diag: $('#bugDiag').checked });
  $('#bugSend').addEventListener('click', async () => {
    const d = bugData();
    if (!d.title && !d.text) { toast('Write a few words about what went wrong first.'); $('#bugText').focus(); return; }
    await api.invoke('hub:report-bug', d);
    $('#bugModal').hidden = true; $('#bugTitle').value = ''; $('#bugText').value = '';
    toast('Opened the bug report in your browser. Press Submit there to send it. Thank you!', 5000);
  });
  $('#bugCopy').addEventListener('click', async () => {
    const d = bugData();
    await api.invoke('hub:copy-bug', { text: (d.title ? d.title + '\n\n' : '') + d.text });
    toast('Copied! Paste it in a message to whoever shared Snow Day with you.', 4500);
  });

  window.__hub = { celebrate, showReveal, openPresent, show, get state() { return S; } };
})();
