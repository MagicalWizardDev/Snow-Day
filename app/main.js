'use strict';
const { app, BrowserWindow, screen, Tray, Menu, nativeImage, globalShortcut, ipcMain, shell, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const { startTracker } = require('./tracker');
const { startKeyCounter } = require('./keys');
const { getWallpaper, setWallpaper } = require('./wallpaper');
const { createStore } = require('./store');
const { createRadio } = require('./radio');
const { createNet } = require('./net');
const Pass = require('./pass');
const Items = require('./items');
const Letters = require('./letters');

const isMac = process.platform === 'darwin';
const isWin = process.platform === 'win32';

// Only one Snow Day runs at a time. A newer version that starts while an older one is
// running tells the old one, which then hands over to it (#44).
if (!app.requestSingleInstanceLock({ version: app.getVersion(), exec: process.execPath })) app.quit();
else run();

function isNewer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}

function run() {
  const DEFAULTS = {
    intensity: 'normal', paused: false, lights: true, autoPlow: true, hidden: false,
    vehicles: 'mix', icicles: true, garland: true, cursorPush: true, storms: true,
    skyIntensity: 1, plowTimes: [], sounds: false, volume: 0.6, globe: true, globeMinutes: 5, shuffle: {}, cocoa: true, cocoaMinutes: 50, radio: true, radioPos: null, parade: true, train: true, tips: true, shakeFlurry: true, rareFlakes: true, cornerFrost: true, online: false, server: '', playerName: '', showLobby: true, friendNews: true, focus: false,
  soundWind: true, soundEngines: true, soundCrunch: true, soundTrain: true,
  };
  const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
  let settings = { ...DEFAULTS };
  let store = null;
  let net = null;
  const overlays = new Map(); // display.id -> { win, bounds, primary, cursorIn }
  let latestWindows = { list: [], active: null };
  let tray = null;
  let hub = null;
  let helper = null;
  let keyCounter = null;
  let stopTracker = () => {};
  const startedAt = Date.now();
  let lastStormAt = 0, lastIceAt = 0, lastSnowDayAt = 0, snowDayUntil = 0, iceCracks = 0;
  let lastScheduled = '';
  let lastSleighAt = 0;
  let globeOn = false;
  // hot cocoa break (#75): a long stretch of typing without a pause shows a mug on the sign
  let typingSince = 0, lastKeyAt = 0, cocoaOn = false;
  const shufflePicks = {};
  const SHUFFLE_ROTATE = ['lights', 'flakes', 'sky', 'radio', 'sign'];

  // ---------- settings ----------
  // a small log file in the app's data folder, for problems you can send in
  function log(msg) {
    try { fs.appendFileSync(path.join(app.getPath('userData'), 'snowday.log'), `${new Date().toISOString()} ${msg}\n`); } catch (e) {}
  }
  function loadSettings() {
    try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch (e) {}
  }
  function saveSettings() {
    try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (e) {}
  }
  function broadcast(channel, data) {
    for (const { win } of overlays.values()) if (!win.isDestroyed()) win.webContents.send(channel, data);
  }
  // what the diagnostics page reports (#148)
  const diag = { windows: { count: 0, at: 0 }, sessionKeys: 0, renderer: null, wallpaper: null, startedAt: Date.now() };
  // a message on screen that is also kept in "What did I miss?" (#145)
  // in focus mode nothing pops up on the sign: it's only written down for later
  function notify(msg, kind) { if (!settings.focus) toPrimary('toast', msg); store.logEvent(kind || 'info', msg); pushHub(); }
  function toPrimary(channel, data) {
    for (const o of overlays.values()) if (o.primary && !o.win.isDestroyed()) o.win.webContents.send(channel, data);
  }
  function updateSettings(patch) {
    const focusChanged = 'focus' in patch && !!patch.focus !== !!settings.focus;
    Object.assign(settings, patch);
    if (focusChanged) broadcast('sign', signLines());
    saveSettings();
    broadcast('settings', settings);
    applyVisibility();
    buildMenu();
    pushHub();
  }

  function loadoutNow() { return store.loadout(settings.shuffle, shufflePicks); }
  function rotateShuffle(force) {
    let changed = false;
    for (const cat of SHUFFLE_ROTATE) {
      if (!settings.shuffle || !settings.shuffle[cat]) { if (shufflePicks[cat]) { delete shufflePicks[cat]; changed = true; } continue; }
      const own = store.ownedIn(cat);
      if (!own.length) continue;
      { shufflePicks[cat] = own[Math.floor(Math.random() * own.length)]; changed = true; }
    }
    if (changed) broadcast('loadout', loadoutNow());
  }
  function progressInfo() { const s = store.get(); return { frac: s.keyProgress / store.KEYS_PER_CROWBAR, crowbars: s.crowbars, passReady: store.passInfo().ready.length }; }
  function cleanRadioPos(pos) {
    if (!pos || typeof pos !== 'object') return null;
    const x = Number(pos.x), y = Number(pos.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
  }
  // A new present is saved right away (so it's never lost), but it only counts (sign, menu, Snow Day window)
  // once you can see it: falling from the sky, the sleigh or the train, or sitting on the sign.
  const inbound = [];   // presents on their way down: { golden, onShow, timer }
  function presentCounts() {
    const s = store.get();
    let n = s.presents, g = s.goldenPresents;
    for (const p of inbound) { if (p.golden) g -= 1; else n -= 1; }
    return { n: Math.max(0, n), g: Math.max(0, g) };
  }
  function countsWith(golden) { const c = presentCounts(); return golden ? { n: c.n, g: c.g + 1 } : { n: c.n + 1, g: c.g }; }
  const canShowPresents = () => !settings.hidden && [...overlays.values()].some((o) => o.primary && !o.win.isDestroyed());
  function presentInbound(golden, onShow) {
    const p = { golden: !!golden, onShow };
    p.timer = setTimeout(() => presentShown(p.golden, p), 4 * 60 * 1000);   // never drawn (screen asleep, snow hidden): count it anyway
    inbound.push(p);
  }
  function presentShown(golden, which) {
    let i = which ? inbound.indexOf(which) : inbound.findIndex((p) => p.golden === !!golden);
    if (i < 0) i = 0;
    const p = inbound[i];
    if (!p) return;
    inbound.splice(i, 1); clearTimeout(p.timer);
    const counts = presentCounts();
    for (const o of overlays.values()) if (!o.primary && !o.win.isDestroyed()) o.win.webContents.send('presents', counts);
    if (p.onShow) p.onShow();
    buildMenu(); pushHub();
  }
  function checkAch() {
    for (const a of store.checkAchievements()) { notify(`Achievement: ${a.name}`); if (net) net.brag('ach', a.id); }
  }

  // ---------- christmas countdown (#29) ----------
  function daysToChristmas() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let xmas = new Date(now.getFullYear(), 11, 25);
    if (today > xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
    return Math.round((xmas - today) / 86400000);
  }
  function countdownText() {
    const d = daysToChristmas();
    if (d === 0) return 'Merry Christmas!';
    if (d === 1) return 'Christmas Eve!';
    return `${d} days to Christmas`;
  }
  function signLines() { return settings.focus ? ['Snow Day', 'Focus mode \u2022 quiet snow'] : ['Snow Day', countdownText()]; }

  // ---------- overlays ----------
  function overlayBounds(d) {
    const b = { ...d.bounds };
    if (isWin) b.height -= 1; // exact-monitor-size topmost windows look "fullscreen" to Windows
    return b;
  }
  function initPayload(o) {
    return {
      bounds: o.bounds, primary: o.primary, settings, loadout: loadoutNow(),
      windows: latestWindows, sign: signLines(), presents: presentCounts(), progress: progressInfo(), globe: globeOn, cocoa: cocoaOn, radio: radioState, letters: unreadLetters(), snowDay: snowDayUntil, tipsSeen: store.get().tipsSeen || {},
    };
  }
  function createOverlay(d, primaryId) {
    const bounds = overlayBounds(d);
    const win = new BrowserWindow({
      ...bounds,
      transparent: true, backgroundColor: '#00000000', frame: false, resizable: false, movable: false,
      minimizable: false, maximizable: false, fullscreenable: false, focusable: false, skipTaskbar: true,
      hasShadow: false, alwaysOnTop: true, enableLargerThanScreen: true, show: false, title: 'Snow Day',
      webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', contextIsolation: true, nodeIntegration: false },
    });
    win.setIgnoreMouseEvents(true);
    win.setAlwaysOnTop(true, 'screen-saver');
    if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    const o = { win, bounds, primary: d.id === primaryId, cursorIn: false, beat: Date.now(), reloadedAt: 0, displayId: d.id };
    win.webContents.on('render-process-gone', (_e, det) => {
      log(`overlay renderer gone (${det && det.reason}); rebuilding`);
      setTimeout(() => { if (overlays.get(d.id) === o) { overlays.delete(d.id); if (!win.isDestroyed()) win.destroy(); syncDisplays(); } }, 500);
    });
    win.webContents.on('unresponsive', () => { log('overlay unresponsive; reloading'); reloadOverlay(o, 'unresponsive'); });
    win.webContents.on('did-finish-load', () => {
      win.setBounds(bounds);
      win.webContents.send('init', initPayload(o));
      o.beat = Date.now();
      if (!settings.hidden) win.showInactive();
    });
    win.loadFile(path.join(__dirname, 'overlay.html'));
    overlays.set(d.id, o);
  }
  function syncDisplays() {
    const displays = screen.getAllDisplays();
    const primaryId = screen.getPrimaryDisplay().id;
    const ids = new Set(displays.map((d) => d.id));
    for (const [id, o] of overlays) {
      if (!ids.has(id)) { if (!o.win.isDestroyed()) o.win.destroy(); overlays.delete(id); }
    }
    for (const d of displays) {
      const o = overlays.get(d.id);
      const nb = overlayBounds(d);
      if (!o) { createOverlay(d, primaryId); continue; }
      const wasPrimary = o.primary;
      o.primary = d.id === primaryId;
      const b = o.bounds;
      if (b.x !== nb.x || b.y !== nb.y || b.width !== nb.width || b.height !== nb.height) {
        o.bounds = nb; o.win.setBounds(nb); o.win.webContents.send('bounds', nb);
      }
      if (wasPrimary !== o.primary) o.win.webContents.send('init', initPayload(o));
    }
  }
  // ---------- waking up after sleep (Windows lid close etc.) ----------
  // While a laptop sleeps, Windows can move or shrink our windows, drop their
  // always-on-top or click-through state, or lose the GPU. On wake we put every
  // overlay back exactly where it belongs and reset its click state, and reload
  // any overlay that stops drawing.
  let lastResume = 0;
  function reloadOverlay(o, why) {
    if (!o || o.win.isDestroyed()) return;
    if (Date.now() - o.reloadedAt < 30000) return;     // never loop
    o.reloadedAt = Date.now(); o.beat = Date.now();
    log(`reloading overlay (${why})`);
    o.win.setIgnoreMouseEvents(true);
    o.win.webContents.reload();
  }
  function healOverlays(why) {
    try { syncDisplays(); } catch (e) {}
    for (const o of overlays.values()) {
      const win = o.win;
      if (win.isDestroyed()) continue;
      const b = win.getBounds(), t = o.bounds;
      // a pixel or two of rounding is normal with display scaling; only a real move counts
      const off = Math.max(Math.abs(b.x - t.x), Math.abs(b.y - t.y), Math.abs(b.width - t.width), Math.abs(b.height - t.height));
      if (why !== 'tick') o.fixTries = 0;
      if (off > 4 && (o.fixTries || 0) < 3) {
        o.fixTries = (o.fixTries || 0) + 1;
        win.setBounds(t);
        win.webContents.send('bounds', t);
        log(`overlay was at ${b.x},${b.y} ${b.width}x${b.height}; put back (${why})`);
      } else if (off <= 4) o.fixTries = 0;
      if (why === 'tick') continue;
      win.setIgnoreMouseEvents(true);
      win.setAlwaysOnTop(true, 'screen-saver');
      if (isWin) win.moveTop();
      if (!settings.hidden && !win.isVisible()) win.showInactive();
      o.cursorIn = false;
      win.webContents.send('wake', { bounds: t });
    }
  }
  function onResume(kind) {
    lastResume = Date.now();
    log(`system ${kind}`);
    for (const o of overlays.values()) o.beat = Date.now();
    // displays come back in stages, so check more than once
    for (const ms of [800, 3000, 8000]) setTimeout(() => healOverlays(kind), ms);
  }
  ipcMain.on('alive', (e) => {
    for (const o of overlays.values()) if (!o.win.isDestroyed() && o.win.webContents === e.sender) { o.beat = Date.now(); break; }
  });
  ipcMain.on('gl-lost', (e) => {
    for (const o of overlays.values()) if (!o.win.isDestroyed() && o.win.webContents === e.sender) { reloadOverlay(o, 'graphics reset'); break; }
  });
  function watchOverlays() {
    if (settings.hidden) return;
    healOverlays('tick');
    // a frozen overlay right after waking gets reloaded
    if (Date.now() - lastResume > 120000) return;
    for (const o of overlays.values()) {
      if (o.win.isDestroyed() || !o.win.isVisible()) continue;
      if (Date.now() - o.beat > 10000) reloadOverlay(o, 'stopped drawing after wake');
    }
  }
  function applyVisibility() {
    for (const { win } of overlays.values()) {
      if (win.isDestroyed()) continue;
      if (settings.hidden) win.hide();
      else if (!win.isVisible()) win.showInactive();
    }
  }

  // overlays become clickable only while the pointer is over the sign or a present
  ipcMain.on('set-clickable', (e, on) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(!on);
  });
  ipcMain.on('open-hub', (_e, tab) => openHub(tab || 'home'));
  // ---------- the radio (Spotify remote) ----------
  const radio = createRadio();
  let radioState = { state: 'unknown' };
  let radioBusy = false;
  async function pollRadio() {
    if (radioBusy || !settings.radio || settings.hidden) return;
    radioBusy = true;
    try {
      const st = await radio.status();
      st.volumeKind = radio.volumeKind;
      if (st.state === 'error' && st.error !== (radioState && radioState.error)) log(`radio status: ${st.error}`);
      if (JSON.stringify(st) !== JSON.stringify(radioState)) { radioState = st; toPrimary('radio', st); }
      if (st.state === 'playing' || st.state === 'paused') flag('spotify');
    } catch (e) { log(`radio: ${e.message}`); }
    radioBusy = false;
  }
  const RADIO_CMDS = new Set(['playpause', 'next', 'prev', 'volume', 'volup', 'voldown', 'open', 'privacy', 'connect']);
  async function radioConnect() {
    let result = 'error';
    try { result = await radio.connect(); } catch (e) { log(`radio connect: ${e.message}`); }
    log(`radio connect: ${result}`);
    await pollRadio();
    return { result, status: radioState };
  }
  ipcMain.handle('hub:radio', async (_e, what) => {
    if (what === 'connect') return radioConnect();
    if (what === 'privacy') { await radio.command('privacy'); return { status: radioState }; }
    if (what === 'test') { try { await radio.command('playpause'); } catch (e) { log(`radio test: ${e.message}`); return { status: radioState, error: e.message }; } setTimeout(pollRadio, 300); return { status: radioState }; }
    await pollRadio();
    return { status: radioState, platform: process.platform, enabled: settings.radio !== false };
  });
  ipcMain.on('radio-cmd', async (_e, msg) => {
    if (!msg || !RADIO_CMDS.has(msg.cmd)) return;
    if (msg.cmd === 'connect') { radioConnect(); return; }
    try { await radio.command(msg.cmd, msg.arg); } catch (e) { log(`radio ${msg.cmd}: ${e.message}`); }
    setTimeout(pollRadio, 250);
    setTimeout(pollRadio, 1200);
    if (msg.cmd === 'open') setTimeout(pollRadio, 4000);
  });

  // clicking the cocoa mug: drink it for a boost toward the next crowbar
  const COCOA_BONUS = 150;
  ipcMain.on('cocoa-drink', () => {
    if (!cocoaOn) return;
    cocoaOn = false;
    typingSince = Date.now();
    toPrimary('cocoa', false);
    const earned = store.addBonus(COCOA_BONUS);
    notify(earned > 0 ? `Cocoa boost! +${COCOA_BONUS} and a Candy Cane Crowbar!` : `Cocoa boost! +${COCOA_BONUS} toward your crowbar`);
    if (earned > 0) { buildMenu(); checkAch(); }
    sendProgress(true);
    pushHub();
  });
  ipcMain.on('stats', (_e, d) => {
    if (!d || typeof d !== 'object') return;
    store.addStats(d); checkAch(); pushHub();
    if (d.plows > 0) quest('plows', d.plows);
    if (d.snowmen > 0) quest('snowmen', d.snowmen);
  });
  // the radio was dragged somewhere else (null = back under the sign)
  ipcMain.on('radio-pos', (_e, pos) => {
    const clean = cleanRadioPos(pos);
    updateSettings({ radioPos: clean });
    if (clean) flag('radioMoved');
  });

  // cursor position for snow pushing (#19) and hover detection
  function pollCursor() {
    if (settings.hidden || !overlays.size) return;
    const p = screen.getCursorScreenPoint();
    for (const o of overlays.values()) {
      if (o.win.isDestroyed()) continue;
      const b = o.bounds;
      const inside = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
      if (inside) { o.win.webContents.send('cursor', { x: p.x - b.x, y: p.y - b.y }); o.cursorIn = true; }
      else if (o.cursorIn) { o.win.webContents.send('cursor', null); o.cursorIn = false; }
    }
  }

  // ---------- window tracking (#12) ----------
  function onWindows(snap) {
    let list = snap.list;
    if (isWin) {
      list = list.map((w) => {
        const r = screen.screenToDipRect(null, { x: w.x, y: w.y, width: w.w, height: w.h });
        return { id: w.id, x: r.x, y: r.y, w: r.width, h: r.height };
      });
    }
    latestWindows = { list, active: snap.active };
    diag.windows = { count: list.length, at: Date.now() };
    broadcast('windows', latestWindows);
  }

  // ---------- typing -> crowbars, timer -> presents ----------
  function onKeys(n) {
    diag.sessionKeys += n;
    const now = Date.now();
    if (!lastKeyAt || now - lastKeyAt > 5 * 60 * 1000) typingSince = now;   // a 5-minute pause starts a new stretch
    lastKeyAt = now;
    if (settings.cocoa && !settings.focus && !cocoaOn && now - typingSince >= (Number(settings.cocoaMinutes) || 50) * 60 * 1000) {
      cocoaOn = true;
      toPrimary('cocoa', true);
      notify('Time for a hot cocoa break?');
    }
    const boost = snowDayOn() ? 2 : 1;     // a Snow Day announcement: typing counts double toward crowbars and the pass
    passLevelsUp(store.addPassKeys(n * boost));
    quest('keys', n);
    const hr = new Date().getHours();
    if (hr === 3) flag('nightOwl');
    const earned = store.addKeys(n) + (boost > 1 ? store.addBonus(n * (boost - 1)) : 0);
    if (earned > 0) {
      notify(earned > 1 ? `+${earned} Candy Cane Crowbars!` : '+1 Candy Cane Crowbar!');
      buildMenu();
      checkAch();
    }
    sendProgress();
    pushHub();
  }
  let lastProgressSent = 0;
  function sendProgress(force) {
    const now = Date.now();
    if (!force && now - lastProgressSent < 1000) return;
    lastProgressSent = now;
    toPrimary('progress', progressInfo());
  }
  function tickPresents() {
    const xmas = Items.isChristmasWindow();
    const got = store.tickPresentClock(10000, xmas ? store.XMAS_PRESENT_EVERY_MS : store.PRESENT_EVERY_MS);
    if (!got) return;
    const arrived = () => notify(got.golden ? 'A GOLDEN present arrived!' : 'A present arrived!');
    if (!canShowPresents()) { broadcast('presents', presentCounts()); arrived(); buildMenu(); pushHub(); return; }
    const counts = countsWith(got.golden);      // what the sign shows once it lands
    presentInbound(got.golden, arrived);           // counts from the moment it starts falling ('present-released')
    for (const o of overlays.values()) {
      if (o.win.isDestroyed() || !o.primary) continue;
      if (xmas) { o.win.webContents.send('sleigh', { drop: true, golden: got.golden, counts }); lastSleighAt = Date.now(); }
      else o.win.webContents.send('present-drop', { counts, golden: got.golden });
    }
  }
  // Snow Day FM (#122): the radio warns a minute before storms, sleigh fly-bys and the parade
  const BULLETIN_LEAD_MS = 60 * 1000;
  function bulletin(kind, then) {
    if (settings.radio && !settings.hidden) {
      toPrimary('bulletin', { kind, ms: BULLETIN_LEAD_MS });
      if (kind !== 'parade-now') flag('bulletin');   // a real warning, not a replay
      setTimeout(then, BULLETIN_LEAD_MS);
    } else then();
  }
  // Christmas Eve plow parade (#117): every vehicle you own drives past, once, in the evening
  function paradeSkins() {
    const owned = new Set(store.get().owned);
    const order = ['plow', 'salt', 'blower', 'mini', 'kid'];
    return Items.ITEMS.filter((i) => order.includes(i.cat) && owned.has(i.id))
      .sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat) || Items.RARITIES.findIndex((r) => r.id === a.rarity) - Items.RARITIES.findIndex((r) => r.id === b.rarity))
      .map((i) => i.id);
  }
  function flag(k) { if (store.setFlag(k)) checkAch(); }

  // ---------- Winter Pass rewards wait to be claimed (2.8) ----------
  function passLevelsUp(levels) {
    if (!levels || !levels.length) return;
    const ready = store.passInfo().ready.length;
    const lv = levels.length === 1 ? `level ${levels[0]}` : `levels ${levels[0]}\u2013${levels[levels.length - 1]}`;
    notify(`Winter Pass ${lv}! ${ready === 1 ? 'A reward is' : `${ready} rewards are`} ready to claim`, 'pass');
    if (net) net.brag('pass', null, { level: levels[levels.length - 1] });
    sendProgress(true); buildMenu(); checkAch(); pushHub();
  }
  // ---------- daily quests (#163) ----------
  function quest(kind, n) {
    const r = store.questProgress(kind, n || 1, settings);
    if (!r.done.length) return;
    for (const q of r.done) notify(`Quest complete: ${(Pass.QUEST_BY_ID[q.id] || {}).name || q.id}! +half a pass level`, 'quest');
    if (r.all) { notify('All three daily quests done! A bonus present is on the sign', 'quest'); flag('questsAll'); broadcast('presents', presentCounts()); }
    passLevelsUp(r.levels);
    pushHub();
  }
  // ---------- rare snowflakes (#170) ----------
  const FLAKE_BONUS = 200;
  let flakeTimer = null;
  function scheduleFlake(firstMs) {
    clearTimeout(flakeTimer);
    const ms = firstMs != null ? firstMs : (35 + Math.random() * 55) * 60 * 1000;   // a few a day
    flakeTimer = setTimeout(() => {
      if (!settings.hidden && !settings.paused && !settings.focus && settings.rareFlakes !== false) toPrimary('rareflake', {});
      scheduleFlake();
    }, ms);
  }
  ipcMain.on('flake-caught', () => {
    const n = store.caughtFlake();
    const crowbars = store.addBonus(FLAKE_BONUS);
    notify(crowbars ? `You caught a rare snowflake! +1 Candy Cane Crowbar` : `You caught a rare snowflake! +${FLAKE_BONUS} crowbar progress`, 'flake');
    if (n === 1) store.logEvent('flake', 'First rare snowflake caught');
    sendProgress(true); quest('flake'); checkAch(); buildMenu(); pushHub();
  });
  // things that happen in the snow window
  ipcMain.on('snow-event', (_e, d) => {
    if (!d || typeof d !== 'object') return;
    if (d.kind === 'flurry') {
      quest('flurry');
      if (d.storm) flag('flurryStorm');
      if (d.music) flag('flurryMusic');
    }
  });
  function startParade() { toPrimary('parade', { skins: paradeSkins() }); store.logEvent('parade', 'The plow parade rolled by'); pushHub(); flag('parade'); }
  // Holiday train (#125): rolls in at the top of every hour; 1 in 4 drops off a present
  let lastTrainKey = '';
  function startTrain() {
    if (settings.hidden) return;
    const n = 3 + Math.floor(Math.random() * 3);
    const cars = [];
    for (let i = 0; i < n; i++) cars.push(i === Math.floor(n / 2) ? 'tree' : 'gifts');
    const drop = Math.random() < 0.25;
    if (drop) { store.addPresent(); flag('trainGift'); presentInbound(false, null); }   // counts once it hops off the train
    quest('train');
    toPrimary('train', { cars, drop, counts: drop ? countsWith(false) : presentCounts() });
    store.logEvent('train', drop ? 'The holiday train came by and dropped off a present' : 'The holiday train came by');
    pushHub();
    flag('train');
  }
  function checkTrain() {
    if (!settings.train || settings.hidden || settings.paused || settings.focus) return;
    const d = new Date();
    if (d.getMinutes() !== 59) return;
    const key = `${d.toDateString()} ${d.getHours()}`;
    if (key === lastTrainKey) return;
    lastTrainKey = key;
    if (settings.radio) bulletin('train', startTrain);   // the radio announces it a minute early
    else setTimeout(startTrain, BULLETIN_LEAD_MS);
  }
  function checkParade() {
    if (!settings.parade || settings.hidden || settings.focus) return;   // in focus mode the parade waits until you're done
    const d = new Date();
    if (d.getMonth() !== 11 || d.getDate() !== 24 || d.getHours() < 18) return;
    if (store.get().paradeYear === d.getFullYear()) return;
    store.paradeDone(d.getFullYear());
    bulletin('parade', startParade);
  }
  // Christmas Eve & Day: Santa's sleigh flies past at least once an hour (#53)
  function checkSleigh() {
    if (!Items.isChristmasWindow() || settings.hidden || settings.focus) return;
    if (Date.now() - lastSleighAt < 60 * 60 * 1000) return;
    lastSleighAt = Date.now();
    bulletin('sleigh', () => { broadcast('sleigh', { drop: false }); store.logEvent('sleigh', 'Santa\u2019s sleigh flew past'); pushHub(); });
    if (!store.get().sawSleigh) { store.get().sawSleigh = true; store.save(); checkAch(); }
  }
  // Snow globe while you're away (#59)
  function checkIdle() {
    let idle = 0;
    try { idle = powerMonitor.getSystemIdleTime(); } catch (e) { return; }
    const want = !!settings.globe && !settings.hidden && idle >= (Number(settings.globeMinutes) || 5) * 60;
    const back = idle < 2;
    broadcast('idle', idle);
    if (cocoaOn && (idle >= 60 || !settings.cocoa || settings.focus)) { cocoaOn = false; typingSince = Date.now(); toPrimary('cocoa', false); }
    if (want && !globeOn) { globeOn = true; broadcast('globe', true); }
    else if (globeOn && (back || !settings.globe)) { globeOn = false; broadcast('globe', false); }
  }
  function checkStreak() {
    const r = store.checkStreak();
    if (!r) return;
    if (r.streak > 1) notify(`Day ${r.streak} snow streak!`);
    if (r.bonus) { notify('Streak bonus: +1 Candy Cane Crowbar!'); sendProgress(true); }
    checkAch();
    buildMenu(); pushHub();
  }

  // ---------- storms (#20, very rare) and plow schedule (#26) ----------
  function maybeStorm() {
    if (!settings.storms || settings.hidden || settings.paused || settings.focus) return;
    const now = Date.now();
    if (now - startedAt < 30 * 60 * 1000) return;            // never in the first half hour
    if (now - lastStormAt < 4 * 60 * 60 * 1000) return;      // at most one every 4 hours
    if (Math.random() < 1 / 480) {                           // ~once every 8 hours of use
      lastStormAt = now;
      const duration = 120 + Math.round(Math.random() * 180);   // 2-5 minutes
      bulletin('storm', () => { broadcast('storm', { duration }); store.logEvent('storm', 'A snowstorm blew through'); pushHub(); });
      store.countStorm();
      checkAch();
      // after a big blizzard, schools might just close...
      if (Math.random() < 0.35) setTimeout(() => startSnowDay(), (duration + 40) * 1000 + BULLETIN_LEAD_MS);
    }
  }

  // ---------- Snow Day announcement (3.1): school's out, typing counts double for 10 minutes ----------
  const SNOW_DAY_MS = 10 * 60 * 1000;
  function snowDayOn() { return Date.now() < snowDayUntil; }
  function startSnowDay() {
    if (snowDayOn() || settings.hidden || settings.paused || settings.focus) return;
    lastSnowDayAt = Date.now();
    bulletin('snowday', () => {
      snowDayUntil = Date.now() + SNOW_DAY_MS;
      broadcast('snowday', { until: snowDayUntil, ms: SNOW_DAY_MS });
      notify('It\u2019s a SNOW DAY! Typing counts double for 10 minutes', 'snowday');
      flag('snowDay');
      sendProgress(true); pushHub();
      setTimeout(() => { if (!snowDayOn()) { broadcast('snowday', { until: 0 }); store.logEvent('snowday', 'The Snow Day is over. Back to it!'); pushHub(); } }, SNOW_DAY_MS + 500);
    });
  }
  function maybeSnowDay() {
    if (settings.hidden || settings.paused || settings.focus || snowDayOn()) return;
    const now = Date.now();
    if (now - startedAt < 20 * 60 * 1000) return;               // never in the first 20 minutes
    if (now - lastSnowDayAt < 3 * 60 * 60 * 1000) return;       // at most one every 3 hours
    if (Math.random() < 1 / 360) startSnowDay();                // ~once every 6 hours of use
  }

  // ---------- ice storm (3.1): freezing rain glazes the snow, icicles shoot down, the salt trucks come out ----------
  function startIceStorm() {
    lastIceAt = Date.now(); iceCracks = 0;
    const duration = 120 + Math.round(Math.random() * 60);     // 2-3 minutes
    bulletin('ice', () => { broadcast('icestorm', { duration }); store.logEvent('storm', 'An ice storm glazed everything'); flag('iceStorm'); pushHub(); });
  }
  function maybeIceStorm() {
    if (!settings.storms || settings.hidden || settings.paused || settings.focus) return;
    const now = Date.now();
    if (now - startedAt < 30 * 60 * 1000) return;
    if (now - lastIceAt < 4 * 60 * 60 * 1000 || now - lastStormAt < 60 * 60 * 1000) return;   // never right after a blizzard
    if (Math.random() < 1 / 600) startIceStorm();               // ~once every 10 hours of use
  }
  global.__snowDev = { startSnowDay, startIceStorm, keys: (n) => onKeys(n) };   // used by the test harness only
  // cracking an icicle off during an ice storm: a little crowbar progress (up to 12 per storm)
  ipcMain.on('icicle-crack', () => {
    if (Date.now() - lastIceAt > 10 * 60 * 1000 || iceCracks >= 12) return;
    iceCracks += 1;
    if (iceCracks >= 5) flag('iceBreaker');
    const got = store.addBonus(25);
    if (got > 0) notify('+1 Candy Cane Crowbar!');
    sendProgress(true);
  });
  function checkSchedule() {
    { const d = new Date(); if (d.getMonth() === 11 && d.getDate() === 25 && d.getHours() === 0) flag('silentNight'); }
    const times = Array.isArray(settings.plowTimes) ? settings.plowTimes : [];
    if (!times.length) return;
    const d = new Date();
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const key = `${d.toDateString()} ${hm}`;
    if (times.includes(hm) && lastScheduled !== key) { lastScheduled = key; broadcast('command', 'plow'); }
  }

  // ---------- the Snow Day window (menu, presents, inventory) ----------
  function openHub(tab) {
    if (hub && !hub.isDestroyed()) {
      hub.webContents.send('hub:navigate', tab);
      if (hub.isMinimized()) hub.restore();
      hub.show(); hub.focus();
      if (isMac) app.focus({ steal: true });
      return;
    }
    hub = new BrowserWindow({
      width: 1040, height: 720, minWidth: 860, minHeight: 600, show: false, title: 'Snow Day',
      backgroundColor: '#0f2a22', autoHideMenuBar: true,
      icon: isWin ? path.join(__dirname, 'assets', 'tray.ico') : undefined,
      webPreferences: { preload: path.join(__dirname, 'preload-hub.js'), contextIsolation: true, nodeIntegration: false },
    });
    hub.loadFile(path.join(__dirname, 'hub.html'), { query: { tab: tab || 'home' } });
    hub.once('ready-to-show', () => { hub.show(); hub.focus(); if (isMac) app.focus({ steal: true }); });
    hub.on('closed', () => { hub = null; finishReveal(null); });
  }
  const revealing = new Map();   // item id -> { duplicate, after }: opened, but the reveal isn't finished yet
  function finishReveal(id) {
    const ids = id ? [id] : [...revealing.keys()];
    let any = false;
    for (const k of ids) { const r = revealing.get(k); if (!r) continue; revealing.delete(k); any = true; try { r.after(); } catch (e) { log(`reveal: ${e.message}`); } }
    if (any) { buildMenu(); pushHub(); }
  }
  function hubState() {
    const s = store.get();
    const hide = (list) => (revealing.size ? (list || []).filter((x) => !(revealing.has(x) && !revealing.get(x).duplicate)) : list);
    return {
      platform: process.platform,
      version: app.getVersion(),
      settings,
      progress: { keyProgress: s.keyProgress, keysTotal: s.keysTotal, crowbars: s.crowbars, presents: presentCounts().n, goldenPresents: presentCounts().g, presentClock: s.presentClock, owned: hide(s.owned), spares: s.spares || {}, equipped: s.equipped, welcomed: s.welcomed, streak: s.streak, bestStreak: s.bestStreak, achievements: s.achievements },
      xmas: Items.isChristmasWindow(),
      stats: store.stats(),
      keysPerCrowbar: store.KEYS_PER_CROWBAR,
      presentEveryMs: Items.isChristmasWindow() ? store.XMAS_PRESENT_EVERY_MS : store.PRESENT_EVERY_MS,
      keyStatus: keyCounter ? keyCounter.status() : { ok: false },
      countdown: countdownText(),
      daysToChristmas: daysToChristmas(),
      pass: store.passInfo(),
      quests: store.quests(settings),
      unseen: hide(store.get().unseen || []),
      letters: letterList(),
      snowDayUntil,
      events: (store.get().events || []).slice(-50),
      eventsReadAt: store.get().eventsReadAt || 0,
      net: net ? netState() : null,
      loginOpen: (() => { try { return app.getLoginItemSettings().openAtLogin; } catch (e) { return false; } })(),
    };
  }
  let hubPushTimer = null;
  function pushHub() {
    if (net && net.status() === 'online') net.syncInventory();
    if (!hub || hub.isDestroyed() || hubPushTimer) return;
    hubPushTimer = setTimeout(() => {
      hubPushTimer = null;
      if (hub && !hub.isDestroyed()) hub.webContents.send('hub:update', hubState());
    }, 250);
  }

  // ---------- letters: update notes and news, brought by your own mail truck (no plane) ----------
  let letterOut = null, letterTimer = null;
  function unreadLetters() { return store.letters().inbox.filter((x) => !x.read && Letters.BY_ID[x.id]).length; }
  function letterList() {
    return store.letters().inbox.filter((x) => Letters.BY_ID[x.id]).map((x) => { const l = Letters.BY_ID[x.id]; return { id: x.id, at: x.at, read: !!x.read, title: l.title, from: l.from, body: l.body }; });
  }
  function myCompany() { const eq = store.get().equipped || {}; return (eq.mail || 'mail-polar-post').replace(/^mail-/, ''); }
  function sendLetterCount() { toPrimary('mp', { k: 'letters', n: unreadLetters() }); }
  function letterDropped(id) {
    clearTimeout(letterTimer); letterTimer = null; letterOut = null;
    store.letterDropped(id);
    const l = Letters.BY_ID[id];
    store.logEvent('mail', `Your mail truck dropped off a letter: ${l ? l.title : 'news'}`);
    sendLetterCount(); buildMenu(); pushHub();
    setTimeout(checkLetters, 90 * 1000);   // one at a time, with a breather in between
  }
  function checkLetters() {
    const s = store.get(), L = store.letters();
    if (!L.started) {   // first run of this version: new players skip old update notes, old players skip the welcome
      L.started = true;
      if (!s.welcomed) for (const id of Letters.skippedForNew(app.getVersion())) { if (!L.got.includes(id)) L.got.push(id); }
      else if (!L.got.includes('welcome')) L.got.push('welcome');
      store.save(true);
    }
    if (letterOut || !s.welcomed) return;
    const next = Letters.due(L.got, app.getVersion())[0];
    if (!next) return;
    // focus mode or hidden snow: no truck, the letter just appears in the mailbox
    if (settings.focus || !canShowPresents()) { letterDropped(next.id); return; }
    letterOut = next.id;
    store.letterGot(next.id);
    letterTimer = setTimeout(() => { if (letterOut === next.id) letterDropped(next.id); }, 5 * 60 * 1000);
    toPrimary('mp', { k: 'letter', id: next.id, company: myCompany() });
  }
  ipcMain.handle('hub:letter-read', (_e, id) => { if (typeof id === 'string' && store.letterRead(id)) { sendLetterCount(); buildMenu(); pushHub(); } return hubState(); });

  // ---------- multiplayer (3.0) ----------
  // what each net event does on screen
  const mailArriving = new Map();   // mail id -> fallback timer: on its way by plane and truck, not in the mailbox yet
  function netState() {
    const st = net.state();
    if (!st || !mailArriving.size || !Array.isArray(st.mailbox)) return st;
    return { ...st, mailbox: st.mailbox.filter((m) => !mailArriving.has(m.id)) };
  }
  function mailShown(id) {
    if (!mailArriving.has(id)) return;
    clearTimeout(mailArriving.get(id)); mailArriving.delete(id);
    const st = netState();
    if (st) toPrimary('mp', { k: 'state', online: st.online, status: st.status, me: st.me, lobby: st.lobby, mail: st.mailbox.length });
    buildMenu(); pushHub();
  }
  function itemName(id) { const it = Items.BY_ID[id]; return it ? it.name : id; }
  function onNet(kind, a, b) {
    switch (kind) {
      case 'state': pushHub(); if (a) toPrimary('mp', { k: 'state', online: a.online, status: a.status, me: a.me, lobby: a.lobby, mail: a.mailbox.filter((m) => !mailArriving.has(m.id)).length }); break;
      case 'toast': notify(a, 'friends'); break;
      case 'chat': if (settings.showLobby !== false && !settings.focus) toPrimary('mp', { k: 'chat', from: a.from, name: a.name, avatar: a.avatar, text: a.text }); break;
      case 'poke': if (!settings.hidden && !settings.focus) toPrimary('mp', { k: 'poke', kind: a.kind, from: a.from }); store.logEvent('friends', a.kind === 'wave' ? `${a.from.name} waved at you` : `${a.from.name} threw a snowball at you`); break;
      case 'news': {
        const what = a.kind === 'item' ? `unlocked ${itemName(a.id)}` : a.kind === 'ach' ? `earned an achievement` : `reached Winter Pass level ${a.level}`;
        if (settings.friendNews !== false && !settings.focus) toPrimary('mp', { k: 'news', from: a.from, kind: a.kind, id: a.id, rarity: a.rarity || null, level: a.level || null, text: what });
        store.logEvent('friends', `${a.from.name} ${what}`);
        break;
      }
      case 'mail-out': toPrimary('mp', { k: 'mail-out', mail: a, company: (net.state().me || {}).company }); store.logEvent('mail', `Mail sent to ${a.to.name}`); break;
      case 'mail-landed': {
        const waiting = a.status === 'waiting';
        if (!settings.focus) toPrimary('mp', { k: 'plane-home', company: (net.state().me || {}).company, title: waiting ? `Waiting in ${a.toName}'s mailbox` : `Delivered to ${a.toName}'s mailbox \u2713`, sub: waiting ? "They'll get it when they're back online" : 'Your plane is home', avatar: a.toAvatar });
        store.logEvent('mail', waiting ? `Your mail is waiting in ${a.toName}'s mailbox` : `Your mail was delivered to ${a.toName}`);
        break;
      }
      case 'mail-in':
        // focus mode: no plane or truck, the mail just appears in the mailbox. Otherwise it shows up (window,
        // menu, mailbox flag) once the truck drops it off ('mp-dropped')
        if (!b && !settings.focus && canShowPresents() && a && a.id) mailArriving.set(a.id, setTimeout(() => mailShown(a.id), 5 * 60 * 1000));
        toPrimary('mp', { k: 'mail-in', mail: a, late: !!b || !!settings.focus, myCompany: (net.state().me || {}).company });
        store.logEvent('mail', `Mail from ${a.from ? a.from.name : 'a friend'}`);
        buildMenu();
        break;
      case 'trade-done': {
        const got = a.gain.map((g) => g.item.name).join(', ') || 'nothing';
        notify(`Trade with ${a.with.name} done! You got ${got}`, 'trade');
        rotateShuffle(false); broadcast('loadout', loadoutNow());
        for (const g of a.gain) if (!g.duplicate && ['rare', 'epic', 'legendary', 'spirit'].includes(g.item.rarity)) net.brag('item', g.item.id);
        break;
      }
      case 'lobby': break;
      case 'presence': break;
    }
  }
  // the hub can only call these
  const NET_ACTIONS = new Set(['addFriend', 'addFriendFromLobby', 'accept', 'decline', 'unfriend', 'block', 'unblock', 'report', 'lobbyCreate', 'lobbyJoin', 'lobbyLeave', 'chat', 'poke', 'sendMail', 'openMail', 'tradeStart', 'tradeSet', 'tradeReady', 'tradeCancel', 'board', 'teamClaim', 'reconnect', 'forget']);
  ipcMain.handle('hub:net', async (_e, act, args) => {
    if (!net || !NET_ACTIONS.has(act) || !Array.isArray(args || [])) return { t: 'err', code: 'bad-action' };
    try {
      const r = await net[act](...(args || []).slice(0, 4));
      if (act === 'openMail' && r && r.got) {
        const it = r.got.item;
        notify(r.got.duplicate ? `Opened mail: ${it.name} (a spare)` : `Opened mail: ${it.name}!`, 'mail');
        if (!r.got.duplicate && ['rare', 'epic', 'legendary', 'spirit'].includes(it.rarity)) net.brag('item', it.id);
        checkAch();
      }
      if (act === 'teamClaim' && r && r.t === 'team-reward') { store.addPresent(); broadcast('presents', presentCounts()); notify('Team goal reached! A bonus present is on the sign', 'friends'); }
      pushHub();
      return r || { t: 'ok' };
    } catch (e) { return { t: 'err', code: e.message === 'offline' ? 'offline' : 'failed' }; }
  });
  ipcMain.on('mp-done', (_e, id) => { if (net && typeof id === 'string' && id.length <= 32) net.mailDone(id); });
  ipcMain.on('mp-dropped', (_e, id) => { if (typeof id === 'string' && id.length <= 32) mailShown(id); });
  ipcMain.on('present-released', (_e, d) => presentShown(!!(d && d.golden)));
  ipcMain.on('letter-dropped', (_e, id) => { if (typeof id === 'string' && id === letterOut) letterDropped(id); });
  ipcMain.on('mp-click', (_e, what) => {
    if (what === 'mailbox') { const friendsOn = net && net.status() !== 'off'; openHub(unreadLetters() > 0 || !friendsOn ? 'letters' : 'friends'); return; }
    if (what === 'lobby' || what === 'online') openHub('friends');
  });

  ipcMain.handle('hub:get', () => hubState());
  ipcMain.handle('hub:open-present', (_e, golden) => {
    const vis = presentCounts();
    if ((golden ? vis.g : vis.n) < 1) return { error: 'no-present' };
    const r = store.openPresent(!!golden);
    if (r.error) return r;
    quest('presents');
    broadcast('presents', presentCounts());
    sendProgress(true);
    // nothing about the new item shows anywhere (inventory, achievements, friends, the screen) until the
    // reveal is done: the player clicks Equip or Close (hub:revealed)
    revealing.set(r.item.id, { duplicate: r.duplicate, after: () => {
      if (net && !r.duplicate && ['rare', 'epic', 'legendary', 'spirit'].includes(r.item.rarity)) net.brag('item', r.item.id);
      if (r.item.cat === 'lights' || r.item.cat === 'flakes' || r.item.cat === 'sky') rotateShuffle(false);
      checkAch();
    } });
    buildMenu();
    return { item: r.item, duplicate: r.duplicate, bonus: r.bonus, crowbarsFromBonus: r.crowbarsFromBonus, golden: r.golden };
  });
  ipcMain.handle('hub:pass-claim', (_e, which) => {
    const info = store.passInfo();
    const levels = which === 'all' ? info.ready.slice() : [Number(which)];
    const got = [];
    for (const l of levels) { const r = store.claimPass(l); if (!r.error) got.push(r); }
    if (!got.length) return { error: 'nothing', state: hubState() };
    if (got.length >= 5) flag('claimFive');
    if (got.some((g) => g.item && ['lights', 'sky', 'radio'].includes(g.item.cat))) rotateShuffle(false);
    store.logEvent('pass', got.length === 1 ? `Claimed level ${got[0].level}: ${Pass.describe(got[0].reward, Items)}` : `Claimed ${got.length} Winter Pass rewards`);
    broadcast('presents', presentCounts());
    sendProgress(true);
    quest('claim', got.length);
    checkAch(); buildMenu(); pushHub();
    return { got: got.map((g) => ({ level: g.level, reward: g.reward, rarity: g.rarity, item: g.item })), best: Pass.bestRarity(got.map((g) => g.rarity)), state: hubState() };
  });
  ipcMain.handle('hub:revealed', (_e, id) => { finishReveal(typeof id === 'string' ? id : null); return hubState(); });
  ipcMain.handle('hub:celebrate', (_e, rarity) => { broadcast('celebrate', rarity); });
  ipcMain.handle('hub:equip', (_e, id) => {
    const item = Items.BY_ID[id];
    if (!item || item.cat === 'wallpaper') return false;
    if (revealing.has(id)) finishReveal(id);
    const ok = store.equip(id);
    if (ok) { if (shufflePicks[item.cat]) delete shufflePicks[item.cat]; broadcast('loadout', loadoutNow()); pushHub(); if (net && (item.cat === 'avatar' || item.cat === 'mail')) net.syncProfile(); }
    return ok;
  });
  // Every connected screen's pixel size, main screen first, duplicates removed (#54)
  ipcMain.handle('hub:display-sizes', () => {
    const prim = screen.getPrimaryDisplay();
    const all = [prim, ...screen.getAllDisplays().filter((d) => d.id !== prim.id)];
    const seen = new Set(), out = [];
    for (const d of all) {
      const sf = d.scaleFactor || 1;
      let w = Math.round(d.size.width * sf), h = Math.round(d.size.height * sf);
      const k = Math.min(1, 5120 / Math.max(w, h));
      w = Math.round(w * k); h = Math.round(h * k);
      const key = w + 'x' + h;
      if (!seen.has(key)) { seen.add(key); out.push({ width: w, height: h, nativeW: Math.round(d.size.width * sf), nativeH: Math.round(d.size.height * sf) }); }
    }
    return isWin ? out.slice(0, 1) : out.slice(0, 4);
  });
  ipcMain.handle('hub:set-wallpaper', async (_e, { id, images }) => {
    const item = Items.BY_ID[id];
    const s = store.get();
    if (!item || item.cat !== 'wallpaper' || !s.owned.includes(id)) return { ok: false, error: 'You don\u2019t own that wallpaper yet.' };
    try {
      const dir = path.join(app.getPath('userData'), 'wallpapers');
      if (!item.data.scene) {
        if (!s.originalWallpaper) { store.equip(id); pushHub(); return { ok: true }; }
        await setWallpaper(s.originalWallpaper);
      } else {
        if (!Array.isArray(images) || !images.length || images.length > 4) return { ok: false, error: 'Bad image' };
        const IMG = /^data:image\/(png|jpeg);base64,/;
        for (const im of images) if (!im || typeof im.png !== 'string' || !IMG.test(im.png)) return { ok: false, error: 'Bad image' };
        fs.mkdirSync(dir, { recursive: true });
        if (!s.originalWallpaper) {
          try { const cur = await getWallpaper(); if (cur && !cur.startsWith(dir)) s.originalWallpaper = cur; } catch (e) {}
        }
        const stamp = Date.now();
        const files = images.map((im, i) => {
          const m = IMG.exec(im.png);
          const file = path.join(dir, `${id}-${stamp}-${i}.${m[1] === 'jpeg' ? 'jpg' : 'png'}`);
          fs.writeFileSync(file, Buffer.from(im.png.slice(m[0].length), 'base64'));
          return { w: im.nativeW || im.width, h: im.nativeH || im.height, file };
        });
        await setWallpaper(files);
        const keep = new Set(files.map((f) => f.file));
        for (const f of fs.readdirSync(dir)) {
          const full = path.join(dir, f);
          if (!keep.has(full) && /\.(png|jpg)$/.test(f)) { try { fs.unlinkSync(full); } catch (e) {} }
        }
        s.wallpaperFile = files[0].file;
      }
      store.equip(id);
      store.save(true);
      pushHub();
      diag.wallpaper = { ok: true, at: Date.now(), id };
      return { ok: true };
    } catch (e) {
      diag.wallpaper = { ok: false, at: Date.now(), id, error: e.message };
      log(`wallpaper ${id} failed: ${e.message}`);
      return { ok: false, error: e.message };
    }
  });
  ipcMain.handle('hub:settings', (_e, patch) => {
    if (!patch || typeof patch !== 'object') return settings;
    const clean = {};
    for (const k of Object.keys(DEFAULTS)) if (k in patch) clean[k] = patch[k];
    if ('plowTimes' in clean) clean.plowTimes = (Array.isArray(clean.plowTimes) ? clean.plowTimes : []).filter((x) => /^\d\d:\d\d$/.test(x)).slice(0, 12);
    if ('skyIntensity' in clean) clean.skyIntensity = Math.max(0.3, Math.min(2, Number(clean.skyIntensity) || 1));
    if ('volume' in clean) clean.volume = Math.max(0, Math.min(1, Number(clean.volume) || 0));
    if ('cocoaMinutes' in clean) clean.cocoaMinutes = Math.max(10, Math.min(240, Math.round(Number(clean.cocoaMinutes) || 50)));
    if ('globeMinutes' in clean) clean.globeMinutes = Math.max(1, Math.min(60, Math.round(Number(clean.globeMinutes) || 5)));
    if ('radioPos' in clean) clean.radioPos = cleanRadioPos(clean.radioPos);
    if ('server' in clean) clean.server = String(clean.server || '').trim().slice(0, 200);
    if ('playerName' in clean) clean.playerName = String(clean.playerName || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    const netChanged = ['online', 'server'].some((k) => k in clean && clean[k] !== settings[k]);
    if ('shuffle' in clean) {
      const sh = {};
      for (const c of ['plow', 'salt', 'blower', 'mini', 'kid', 'hat', 'lights', 'flakes', 'sky', 'radio', 'train', 'sign']) if (clean.shuffle && clean.shuffle[c]) sh[c] = true;
      clean.shuffle = sh;
    }
    updateSettings(clean);
    if ('shuffle' in clean) { rotateShuffle(true); broadcast('loadout', loadoutNow()); }
    if ('focus' in clean) broadcast('sign', signLines());
    if (net && netChanged) net.reconnect();
    if (net && 'playerName' in clean) net.syncProfile();
    return settings;
  });
  ipcMain.handle('hub:login', (_e, on) => { try { app.setLoginItemSettings({ openAtLogin: !!on }); } catch (e) {} buildMenu(); return hubState(); });
  ipcMain.handle('hub:command', (_e, cmd) => { if (cmd === 'plow' || cmd === 'melt') broadcast('command', cmd); });
  ipcMain.handle('hub:request-keys', () => { if (keyCounter) keyCounter.requestPermission(); return keyCounter ? keyCounter.status() : { ok: false }; });
  ipcMain.handle('hub:open-privacy', () => { if (isMac) shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent'); });
  ipcMain.handle('hub:relaunch', () => { app.relaunch(); app.exit(0); });
  ipcMain.handle('hub:quit', () => { setTimeout(() => app.quit(), 150); return true; });
  ipcMain.handle('hub:refresh-snow', () => {
    healOverlays('refresh');
    for (const o of overlays.values()) { o.reloadedAt = 0; reloadOverlay(o, 'refresh button'); }
    return true;
  });
  ipcMain.handle('hub:train', () => { if (settings.hidden) return false; startTrain(); return true; });
  ipcMain.handle('hub:parade', () => { if (settings.hidden) return false; bulletin('parade-now', () => {}); startParade(); return true; });
  ipcMain.on('diag', (_e, d) => { if (d && typeof d === 'object') diag.renderer = String(d.renderer || '').slice(0, 20); });
  ipcMain.handle('hub:seen', (_e, ids) => { store.markSeen(Array.isArray(ids) ? ids.slice(0, 300) : []); pushHub(); return true; });
  ipcMain.handle('hub:events-read', () => { store.markEventsRead(); return true; });
  ipcMain.on('tip-seen', (_e, id) => store.tipSeen(id));
  function diagnostics() {
    const os = require('os');
    const rows = [];
    const add = (id, name, level, detail, fix) => rows.push({ id, name, level, detail, fix: fix || null });
    const ago = (at) => { if (!at) return 'never'; const s = Math.round((Date.now() - at) / 1000); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
    const ovs = [...overlays.values()];
    add('overlay', 'Snow on screen', ovs.length ? (settings.hidden ? 'warn' : 'ok') : 'bad',
      ovs.length ? `${ovs.length} screen${ovs.length > 1 ? 's' : ''}${diag.renderer ? `, drawing with ${diag.renderer === 'webgl2' ? 'the graphics card' : 'the processor'}` : ''}${settings.hidden ? ' • hidden right now' : ''}${settings.paused ? ' • paused' : ''}` : 'No snow window is open', settings.hidden ? 'show' : null);
    // the tracker only reports when windows change, so a quiet desktop is still fine
    add('windows', 'Snow on windows', diag.windows.at ? 'ok' : 'warn', diag.windows.at ? `Tracking ${diag.windows.count} window${diag.windows.count === 1 ? '' : 's'} \u2022 last change ${ago(diag.windows.at)}` : 'No windows seen yet');
    const ks = keyCounter ? keyCounter.status() : { ok: false, unavailable: true };
    add('keys', 'Key counting (for crowbars)', ks.ok ? 'ok' : 'bad',
      ks.ok ? `Working • ${diag.sessionKeys.toLocaleString()} key presses since Snow Day started` : ks.unavailable ? 'Not available on this computer' : (isMac ? 'Needs Input Monitoring permission (System Settings › Privacy & Security › Input Monitoring › Snow Day)' : 'Not counting'),
      ks.ok ? null : 'keys');
    const rs = radioState || {};
    const radioText = { playing: 'Connected • playing', paused: 'Connected • paused', closed: 'Spotify is closed', missing: 'Spotify isn’t installed', 'needs-permission': 'Needs your OK to control Spotify', denied: 'Spotify access is turned off for Snow Day', unsupported: 'Not available on this computer', error: `Error: ${rs.error || 'unknown'}` }[rs.state] || 'Checking…';
    add('spotify', 'Spotify radio', !settings.radio ? 'off' : ['playing', 'paused'].includes(rs.state) ? 'ok' : ['closed', 'missing'].includes(rs.state) ? 'warn' : 'bad', settings.radio ? radioText : 'Radio turned off', settings.radio && ['needs-permission', 'denied', 'error', 'closed'].includes(rs.state) ? 'spotify' : null);
    const wp = diag.wallpaper;
    add('wallpaper', 'Wallpaper', !wp ? 'off' : wp.ok ? 'ok' : 'bad', !wp ? 'Not changed since Snow Day started' : wp.ok ? `Last change worked (${ago(wp.at)})` : `Last change failed (${ago(wp.at)}): ${wp.error}`);
    add('sounds', 'Sounds', settings.sounds ? 'ok' : 'off', settings.sounds ? `On • volume ${Math.round((settings.volume == null ? 0.6 : settings.volume) * 100)}%` : 'Off (Settings › Sounds)');
    let login = false; try { login = app.getLoginItemSettings().openAtLogin; } catch (e) {}
    add('login', 'Start with your computer', login ? 'ok' : 'off', login ? 'On' : 'Off');
    let logTail = '';
    try { const L = fs.readFileSync(path.join(app.getPath('userData'), 'snowday.log'), 'utf8').trim().split('\n'); logTail = L.slice(-30).join('\n'); } catch (e) { logTail = '(no log yet)'; }
    const info = { version: app.getVersion(), os: `${isMac ? 'macOS' : isWin ? 'Windows' : process.platform} ${os.release()} (${process.arch})`, electron: process.versions.electron, displays: screen.getAllDisplays().map((d) => `${d.size.width}×${d.size.height}@${d.scaleFactor}x`).join(', '), uptime: ago(diag.startedAt).replace(' ago', '') };
    const sym = { ok: 'OK  ', warn: 'WARN', bad: 'FAIL', off: 'OFF ' };
    const report = [`Snow Day ${info.version} • ${info.os} • Electron ${info.electron}`, `Displays: ${info.displays} • running for ${info.uptime}`, '', ...rows.map((r) => `[${sym[r.level]}] ${r.name}: ${r.detail}`), '', 'Last log lines:', logTail].join('\n');
    return { rows, info, log: logTail, report };
  }
  ipcMain.handle('hub:diag', () => diagnostics());
  // Report a bug: opens a new GitHub issue with the description (and, if they agree, the diagnostics) filled in
  const BUG_URL = 'https://github.com/MagicalWizardDev/Snow-Day/issues/new';
  ipcMain.handle('hub:report-bug', (_e, d) => {
    d = d && typeof d === 'object' ? d : {};
    const what = String(d.text || '').slice(0, 2500).trim();
    const title = String(d.title || '').slice(0, 120).trim() || (what.split('\n')[0].slice(0, 80) || 'Bug report');
    const dg = diagnostics();
    const sys = `Snow Day ${dg.info.version} \u2022 ${dg.info.os} \u2022 Electron ${dg.info.electron}\nDisplays: ${dg.info.displays}`;
    let body = `**What happened**\n${what || '(describe the bug here)'}\n\n**My computer**\n${sys}\n`;
    if (d.diag) {
      const rows = dg.rows.map((r) => `[${r.level}] ${r.name}: ${r.detail}`).join('\n');
      body += `\n<details><summary>Diagnostics</summary>\n\n\`\`\`\n${rows}\n\nLast log lines:\n${dg.log.slice(-2500)}\n\`\`\`\n</details>\n`;
    }
    const url = `${BUG_URL}?labels=bug&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`.slice(0, 7900);
    shell.openExternal(url);
    store.logEvent('info', 'Opened a bug report');
    return true;
  });
  ipcMain.handle('hub:copy-bug', (_e, d) => { const { clipboard } = require('electron'); clipboard.writeText(`${String((d && d.text) || '').slice(0, 2500)}\n\n${diagnostics().report}`); return true; });
  ipcMain.handle('hub:copy-report', () => { const { clipboard } = require('electron'); clipboard.writeText(diagnostics().report); return true; });
  ipcMain.handle('hub:fix', async (_e, id) => {
    if (id === 'keys') { if (keyCounter) keyCounter.requestPermission(); if (isMac) shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent'); }
    else if (id === 'spotify') return radioConnect();
    else if (id === 'show') updateSettings({ hidden: false });
    return true;
  });
  ipcMain.handle('hub:welcomed', () => { store.get().welcomed = true; store.save(true); setTimeout(checkLetters, 25 * 1000); return true; });

  // ---------- tray ----------
  function trayIcon() {
    if (isMac) {
      const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'trayTemplate.png'));
      img.setTemplateImage(true);
      return img;
    }
    return nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.ico'));
  }
  const MOD = isMac ? 'Cmd+Alt' : 'Ctrl+Alt';
  function buildMenu() {
    if (!tray) return;
    const s = store.get();
    const st = store.stats();
    const radio = (label, value) => ({ label, type: 'radio', checked: settings.intensity === value, click: () => updateSettings({ intensity: value }) });
    const menu = Menu.buildFromTemplate([
      { label: `Snow Day ${app.getVersion()} \u2014 ${countdownText()}`, enabled: false },
      { label: `Presents: ${presentCounts().n}${presentCounts().g ? ` (+${presentCounts().g} golden)` : ''}   Crowbars: ${s.crowbars}   Typing: ${s.keyProgress}/${store.KEYS_PER_CROWBAR}`, enabled: false },
      ...(s.streak > 1 ? [{ label: `Snow streak: ${s.streak} days`, enabled: false }] : []),
      { label: `${st.flakesToday.toLocaleString()} flakes today \u00b7 ${st.plowsTotal} plows sent`, enabled: false },
      { type: 'separator' },
      { label: `Open Snow Day\u2026  (${MOD}+O)`, click: () => openHub('home') },
      { label: 'Open presents', click: () => openHub('presents') },
      { label: 'Inventory', click: () => openHub('inventory') },
      ...(store.passInfo().ready.length ? [{ label: `Claim Winter Pass rewards (${store.passInfo().ready.length})`, click: () => openHub('pass') }] : []),
      { type: 'separator' },
      { label: 'Snowfall', submenu: [radio('Light flurries', 'light'), radio('Steady snow', 'normal'), radio('Blizzard', 'blizzard')] },
      { label: 'Focus mode', type: 'checkbox', checked: !!settings.focus, click: (i) => updateSettings({ focus: i.checked }) },
      { label: 'Pause snowfall', type: 'checkbox', checked: settings.paused, click: (i) => updateSettings({ paused: i.checked }) },
      { label: `Send the snow plow  (${MOD}+P)`, click: () => broadcast('command', 'plow') },
      { label: 'Melt all the snow', click: () => broadcast('command', 'melt') },
      { label: `Hide snow  (${MOD}+S)`, type: 'checkbox', checked: settings.hidden, click: (i) => updateSettings({ hidden: i.checked }) },
      { type: 'separator' },
      { label: 'Quit Snow Day', click: () => app.quit() },
    ]);
    tray.setContextMenu(menu);
    tray.setToolTip(`Snow Day \u2014 ${countdownText()}`);
  }

  app.on('second-instance', (_e, _argv, _cwd, data) => {
    if (data && data.version && data.exec && isNewer(data.version, app.getVersion())) {
      // a newer Snow Day was just started: step aside and let it take over
      try { if (store) store.save(true); } catch (e) {}
      app.relaunch({ execPath: data.exec, args: [] });
      app.exit(0);
      return;
    }
    updateSettings({ hidden: false });
    openHub('home');
  });

  // nothing in Snow Day ever needs to leave its own pages: no navigating away, no pop-up windows
  app.on('web-contents-created', (_e, wc) => {
    wc.on('will-navigate', (ev, url) => { if (!url.startsWith('file://')) ev.preventDefault(); });
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
  app.whenReady().then(() => {
    if (isMac && app.dock) app.dock.hide();
    if (isWin) app.setAppUserModelId('com.snowday.app');
    loadSettings();
    store = createStore(app.getPath('userData'));
    net = createNet({ dir: app.getPath('userData'), store, getSettings: () => settings, log, emit: onNet });
    setTimeout(() => net.connect(), 1500);

    syncDisplays();
    screen.on('display-added', syncDisplays);
    screen.on('display-removed', syncDisplays);
    screen.on('display-metrics-changed', syncDisplays);
    powerMonitor.on('resume', () => onResume('resume'));
    powerMonitor.on('unlock-screen', () => onResume('unlock'));
    app.on('child-process-gone', (_e, det) => {
      if (det && det.type === 'GPU') { log(`graphics process restarted (${det.reason})`); onResume('gpu'); setTimeout(() => { for (const o of overlays.values()) reloadOverlay(o, 'graphics restart'); }, 1500); }
    });
    setInterval(watchOverlays, 3000);
    scheduleFlake(12 * 60 * 1000 + Math.random() * 20 * 60 * 1000);

    tray = new Tray(trayIcon());
    buildMenu();
    if (isWin) tray.on('click', () => openHub('home'));

    globalShortcut.register('CommandOrControl+Alt+S', () => updateSettings({ hidden: !settings.hidden }));
    globalShortcut.register('CommandOrControl+Alt+P', () => broadcast('command', 'plow'));
    globalShortcut.register('CommandOrControl+Alt+O', () => openHub('home'));

    stopTracker = startTracker(onWindows);

    if (isWin) {
      helper = new BrowserWindow({ width: 1, height: 1, show: false, skipTaskbar: true, focusable: false, frame: false, webPreferences: { contextIsolation: true } });
      helper.loadURL('about:blank');
    }
    keyCounter = startKeyCounter(onKeys, { helperWindow: helper });

    setInterval(pollCursor, 16);
    setInterval(pollRadio, 1500);
    setTimeout(pollRadio, 1500);
    setInterval(tickPresents, 10000);
    setTimeout(checkLetters, 40 * 1000);
    setInterval(checkLetters, 5 * 60 * 1000);
    setInterval(checkSleigh, 60000);
    setTimeout(checkSleigh, 20000);
    setInterval(checkIdle, 2000);
    setInterval(checkStreak, 10 * 60 * 1000);
    setTimeout(checkStreak, 5000);
    setInterval(() => rotateShuffle(true), 30 * 60 * 1000);
    rotateShuffle(true);
    checkAch();
    setInterval(maybeStorm, 60000);
    setInterval(maybeSnowDay, 60000);
    setInterval(maybeIceStorm, 60000);
    setInterval(checkParade, 60000);
    setInterval(checkTrain, 15000);
    setTimeout(checkParade, 15000);
    setInterval(checkSchedule, 15000);
    setInterval(() => { broadcast('sign', signLines()); buildMenu(); }, 10 * 60 * 1000);
    setInterval(() => {
      if (settings.hidden) return;
      for (const { win } of overlays.values()) {
        if (!win.isDestroyed()) { win.setAlwaysOnTop(true, 'screen-saver'); if (isWin) win.moveTop(); }
      }
    }, 5000);

    if (!store.get().welcomed) setTimeout(() => openHub('welcome'), 1200);
  });

  app.on('window-all-closed', (e) => e.preventDefault());
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    stopTracker();
    if (keyCounter) keyCounter.stop();
    if (store) store.save(true);
  });
}
