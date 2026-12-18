// Snow Day overlay: falling snow that piles up on the bottom of the screen and on window
// tops, icicles, a snowman, snow vehicles, the settings sign and presents.
(() => {
  'use strict';
  const A = window.SnowArt, I = window.SnowItems, G = window.SnowGL;
  let SS = null;   // realistic sounds (sounds.js in the overlay), set up once settings arrive

  // ---------------- tuning ----------------
  const BIN = 3;
  const TOP_MIN = 22;
  // a window whose top is at (or nearly at) the top of the screen, e.g. full screen or maximized:
  // there's no room above it, so its snow packs against the top edge and hangs down a little
  const FLUSH_ROOM = 14, FLUSH_CAP = 12;
  const GROUND_CAP = 75;
  const LEDGE_CAP = 26;
  const GROUND_PLOW_AT = 24;
  const LEDGE_PLOW_AT = 11;
  const RESIDUE = 0.8;
  const MOUND_MAX = 40;
  const SNOWMAN_AT = 30;          // drift depth that builds a snowman
  const SNOWMAN_LIFE = 90 * 60;   // seconds before he melts
  const CURSOR_R = 85;
  const RATES = {
    light: { density: 80, acc: 0.6 },
    normal: { density: 170, acc: 1.0 },
    blizzard: { density: 460, acc: 2.3 },
    focus: { density: 32, acc: 0.25 },      // focus mode: quieter than light flurries
  };
  const snowRate = () => (settings.focus ? RATES.focus : RATES[settings.intensity] || RATES.normal);
  const FOCUS_PLOW_GAP = 25 * 60;           // focus mode: at most one automatic plow every 25 minutes
  let lastAutoPlowAt = -1e9, simT = 0;   // simT: seconds of snow time (stops while the window sleeps)
  // during a blizzard (a storm, or the Blizzard snowfall setting) plows let the snow pile up higher and wait longer
  const STORM_GROUND_AT = 1.8, STORM_LEDGE_AT = 1.6, STORM_PLOW_GAP = 45, STORM_SETTLE = 30;
  let stormEndedAt = -1e9;
  const blizzardNow = (nowS) => !!storm || nowS - stormEndedAt < STORM_SETTLE || (settings.intensity === 'blizzard' && !settings.focus);
  const SPECS = A.VEHICLE_SPECS;
  const VEH = {
    plow: { len: SPECS.plow.len, speed: 230, stack: SPECS.plow.exhaust },
    salt: { len: SPECS.salt.len, speed: 175, stack: SPECS.salt.exhaust },
    blower: { len: SPECS.blower.len, speed: 150, stack: SPECS.blower.exhaust },
  };
  const SPARKLY = { gold: [255, 214, 90], spirit: null, aurora: null, ice: [200, 235, 255], starry: [255, 240, 180] };

  // ---------------- canvases ----------------
  const canvas = document.getElementById('c');
  const glCanvas = document.getElementById('gl');
  const ctx = canvas.getContext('2d');
  const ATLAS_CELL = 64;
  const atlas = A.makeFlakeAtlas(ATLAS_CELL);
  let P = null;
  try { P = G.createGL(glCanvas, atlas); } catch (e) { P = null; }
  if (!P) P = G.create2D(glCanvas, atlas, ATLAS_CELL);

  let W = window.innerWidth, H = window.innerHeight, dpr = window.devicePixelRatio || 1;
  let origin = { x: 0, y: 0 };
  let primary = true;
  let settings = { intensity: 'normal', paused: false, lights: true, autoPlow: true, vehicles: 'mix', icicles: true, garland: true, cursorPush: true, skyIntensity: 1, radio: true, radioPos: null, parade: true, train: true, tips: true, shakeFlurry: true };
  let loadout = defaultLoadout();
  let signLines = ['Snow Day', ''];

  let ground = new Float32Array(Math.ceil(W / BIN) + 1);
  let ledges = new Map();
  let ledgeArr = [];
  let winRects = [];
  let winRectsGlobal = [];
  let activeId = null;
  const flakes = [];
  const clumps = [];
  const fx = [];
  let groundVeh = null, ledgeVeh = null, forcePlow = false, pendingReturn = null;
  let snowman = null;
  let storm = null;
  // 3.1 events: a Snow Day announcement (big fluffy flakes, typing counts double) and an ice storm
  let snowDay = null;                 // { until: epoch ms }
  let ice = null;                     // { elapsed, duration }: freezing rain falling
  let glazeGround = 0, glazeLedge = 0, glazeClearX = -1, iceAfter = 0;   // the icy shine left behind
  let rain = [], groundThaw = false;     // groundThaw: no salt trucks came (other screens, or a parade in the way), so it melts
  const snowDayOn = () => !!(snowDay && Date.now() < snowDay.until);
  function iceLevel() { if (!ice) return 0; const e = ice.elapsed, d = ice.duration; return clamp(Math.min(e / 10, (d - e) / 15), 0, 1); }
  let wind = 0, windTarget = 0, windTimer = 0, checkTimer = 0, snowmanTimer = 3, t = 0;
  let sparkles = [];
  let cursor = null, cursorPrev = null;
  const cvel = { x: 0, y: 0 };
  const stats = { landed: 0, plows: 0, snowmen: 0, deepest: 0, knocked: 0 };

  // presents + sign (primary display only)
  let presentCount = 0, shownPresents = 0, goldenCount = 0;
  let cocoa = false;
  const landBounce = [];   // per sign slot: seconds since a present landed there
  let progress = null;
  let sleigh = null;
  let globeTarget = 0, globeA = 0;
  const drops = [];
  const toasts = [];
  let signRect = null, presentRects = [];
  let hover = null, clickable = false;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function defaultLoadout() {
    const eq = I.defaults(), out = {};
    for (const [cat, id] of Object.entries(eq)) out[cat] = { id, ...I.BY_ID[id].data };
    return out;
  }

  // ---------------- sizing ----------------
  function resize() {
    W = window.innerWidth; H = window.innerHeight; dpr = window.devicePixelRatio || 1;
    for (const c of [canvas, glCanvas]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const g = new Float32Array(Math.ceil(W / BIN) + 1);
    g.set(ground.subarray(0, Math.min(g.length, ground.length)));
    ground = g;
    sparkles = [];
    for (let i = 0; i < Math.round(W / 40); i++) sparkles.push({ c: Math.floor(Math.random() * ground.length), off: rand(0.15, 0.85), ph: rand(0, 6.28), sp: rand(1.5, 4) });
    rebuildLedges(winRectsGlobal);
  }

  // ---------------- flakes ----------------
  function newFlake(anywhere) {
    const fluff = snowDayOn() && Math.random() < 0.5;      // a Snow Day: big, slow, fluffy flakes
    const r = fluff ? rand(3.2, 5.6) : 0.7 + Math.pow(Math.random(), 2.2) * 2.8;
    return {
      x: rand(-60, W + 60), y: anywhere ? rand(-20, H) : rand(-40, -6), r,
      vy: fluff ? 14 + r * 5 + rand(0, 6) : 20 + r * 14 + rand(0, 10), vx: 0,
      ph: rand(0, Math.PI * 2), sw: fluff ? rand(18, 40) : rand(6, 26), fr: fluff ? rand(0.3, 0.8) : rand(0.5, 1.6),
      rot: rand(0, 6.28), spin: rand(-1, 1),
      front: Math.random() < 0.6,
      look: A.flakeLook((loadout.flakes || {}).style, r),
    };
  }
  function stormLevel() {
    if (!storm) return 0;
    const e = storm.elapsed, d = storm.duration;
    return clamp(Math.min(e / 12, (d - e) / 20), 0, 1);   // builds up over ~12 s, eases off over ~20 s
  }
  function targetFlakes() {
    const rate = snowRate();
    return Math.round(((rate.density * W * H) / 1e6) * (1 + stormLevel() * 2.4) * (1 - 0.65 * iceLevel()) * (snowDayOn() ? 1.25 : 1));
  }

  // ---------------- snow surfaces ----------------
  // on a Mac, window corners are rounded: at each end the snow wraps partway round the curve, hugging the edge
  const IS_MAC = !!window.__forceMacCorners || /Mac/.test(navigator.platform || navigator.userAgent || '');
  const WIN_CORNER = 9;
  function makeLedge(r) {
    const flush = r.y < FLUSH_ROOM;
    const base = flush ? Math.max(r.y, 0) : r.y;
    const x0 = Math.floor(r.x / BIN) * BIN;
    const n = Math.max(1, Math.ceil((r.x + r.w - x0) / BIN));
    const cap = flush ? FLUSH_CAP : Math.min(LEDGE_CAP, base - 2);
    const capc = new Float32Array(n).fill(cap);
    return { id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, base, x0, n, d: new Float32Array(n), vis: new Uint8Array(n), cap, capc, flush, lost: 0, k: 0, icicles: [], iceTimer: rand(1, 3) };
  }

  function rebuildLedges(list) {
    winRectsGlobal = list || [];
    const rects = winRectsGlobal.map((w, k) => ({ id: String(w.id), x: w.x - origin.x, y: w.y - origin.y, w: w.w, h: w.h, k }));
    const keep = new Map();
    for (const r of rects) {
      if (!(r.x < W && r.x + r.w > 0 && r.y < H - 40 && r.y + r.h > 0)) continue;
      if (Math.max(r.y, 0) > H - 40) continue;
      let L = ledges.get(r.id);
      if (L && (Math.abs(L.x - r.x) > 1 || Math.abs(L.y - r.y) > 1 || Math.abs(L.w - r.w) > 1)) { spill(L); L = null; }
      if (!L) L = makeLedge(r);
      L.k = r.k;
      keep.set(r.id, L);
    }
    for (const [id, L] of ledges) if (!keep.has(id)) spill(L);
    ledges = keep;
    ledgeArr = [...ledges.values()];
    winRects = rects;
    computeVisibility();
    if (ledgeVeh && ledges.get(ledgeVeh.L.id) !== ledgeVeh.L) ledgeVeh = null;
  }

  function computeVisibility() {
    for (const L of ledgeArr) {
      const lo = Math.max(0, L.x), hi = Math.min(W, L.x + L.w);
      for (let c = 0; c < L.n; c++) {
        const px = L.x0 + c * BIN + BIN / 2;
        let v = px >= lo && px < hi;
        if (v) {
          for (let j = 0; j < L.k; j++) {
            const o = winRects[j];
            if (px >= o.x && px < o.x + o.w && (L.flush ? o.y < L.base + FLUSH_CAP + 2 && o.y + o.h > L.base : o.y < L.base + 1 && o.y + o.h > L.base - LEDGE_CAP - 4)) { v = false; break; }
          }
        }
        L.vis[c] = v ? 1 : 0;
      }
    }
  }

  function spill(L) {
    let total = 0;
    for (let c = 0; c < L.n; c++) if (L.vis[c]) total += L.d[c];
    const count = Math.min(160, Math.round((total * BIN) / 9));
    for (let i = 0; i < count; i++) {
      let c = -1;
      for (let tries = 0; tries < 8; tries++) { const cc = Math.floor(Math.random() * L.n); if (L.vis[cc] && L.d[cc] > 0.5) { c = cc; break; } }
      if (c < 0) continue;
      clumps.push({ x: L.x0 + c * BIN + rand(0, BIN), y: L.base - rand(0, L.d[c]), vx: rand(-25, 25), vy: rand(-30, 15), r: rand(1.5, 3.4) });
    }
    for (const ic of L.icicles) {
      if (!L.vis[ic.c] || ic.len < 2) continue;
      clumps.push({ x: L.x0 + ic.c * BIN, y: L.base + ic.len / 2, vx: rand(-10, 10), vy: rand(0, 30), r: clamp(ic.len / 6, 1.2, 3), ice: true });
    }
  }

  function addSnow(arr, c, a, cap) { if (c < 0 || c >= arr.length) return; arr[c] = Math.min(cap, arr[c] + a); }
  function deposit(hit, amount) {
    addSnow(hit.arr, hit.c, amount * 0.5, hit.cap);
    addSnow(hit.arr, hit.c - 1, amount * 0.25, hit.cap);
    addSnow(hit.arr, hit.c + 1, amount * 0.25, hit.cap);
  }
  function findLanding(x, y0, y1, groundOnly) {
    let best = null, bestY = Infinity;
    if (x >= 0 && x < W) {
      const c = (x / BIN) | 0;
      const sy = H - ground[c];
      if (y0 < sy && y1 >= sy) { best = { arr: ground, c, cap: GROUND_CAP }; bestY = sy; }
    }
    if (groundOnly) return best;
    for (let i = 0; i < ledgeArr.length; i++) {
      const L = ledgeArr[i];
      if (x < L.x0 || x >= L.x0 + L.n * BIN) continue;
      const c = ((x - L.x0) / BIN) | 0;
      if (!L.vis[c]) continue;
      const sy = L.flush ? L.base + L.d[c] : L.base - L.d[c];
      if (y0 < sy && y1 >= sy && sy < bestY) { best = { arr: L.d, c, cap: L.capc[c], L }; bestY = sy; }
    }
    return best;
  }

  let relaxFlip = false;
  function relax(arr, ms, from, to) {
    relaxFlip = !relaxFlip;
    if (relaxFlip) { for (let i = from; i < to; i++) slump(arr, i, ms); }
    else { for (let i = to - 1; i >= from; i--) slump(arr, i, ms); }
  }
  function slump(arr, i, ms) {
    const d = arr[i] - arr[i + 1];
    if (d > ms) { const m = (d - ms) * 0.3; arr[i] -= m; arr[i + 1] += m; }
    else if (d < -ms) { const m = (-d - ms) * 0.3; arr[i] += m; arr[i + 1] -= m; }
  }
  function edgeDrip(L) {
    for (const c of [0, L.n - 1]) {
      if (!L.vis[c]) continue;
      const nb = c === 0 ? 1 : L.n - 2;
      const limit = 1.5 + (L.d[nb] || 0) * 0.55;
      if (L.d[c] > limit) {
        L.lost += L.d[c] - limit;
        L.d[c] = limit;
        if (L.lost > 5) { L.lost = 0; clumps.push({ x: L.x0 + c * BIN + (c === 0 ? -2 : BIN + 2), y: L.base - 2, vx: c === 0 ? -15 : 15, vy: 10, r: rand(1.6, 2.6) }); }
      }
    }
  }

  // ---------------- ice storm (3.1): freezing rain, a glaze on the snow, then the salt trucks ----------------
  function updateIce(dt) {
    const lv = iceLevel();
    if (ice) {
      ice.elapsed += dt;
      glazeGround = Math.min(1, glazeGround + dt * lv / 25);
      glazeLedge = Math.min(1, glazeLedge + dt * lv / 25);
      if (ice.elapsed >= ice.duration) { ice = null; iceAfter = 0; startConvoy(); }
    } else if (glazeLedge > 0 || glazeGround > 0) {
      iceAfter += dt;
      if (iceAfter > 45) glazeLedge = Math.max(0, glazeLedge - dt / 60);     // the windows thaw slowly on their own
      if (groundThaw && iceAfter > 20) glazeGround = Math.max(0, glazeGround - dt / 40);
    }
    // the salt trucks clear the ground glaze as they pass
    if (parade && parade.convoy) glazeClearX = Math.max(glazeClearX, parade.lead - 20);
    if (glazeClearX >= 0 && !(parade && parade.convoy)) { glazeGround = 0; glazeClearX = -1; }
    // freezing rain: fast, thin streaks that slant with the wind
    const want = settings.paused ? 0 : Math.round(W * H / 1e6 * 260 * lv);
    for (let i = 0; i < Math.min(want - rain.length, Math.ceil(want / 20)); i++) rain.push({ x: rand(-80, W + 80), y: rand(-H * 0.2, -10), vy: rand(780, 980), len: rand(10, 18) });
    for (let i = rain.length - 1; i >= 0; i--) {
      const r = rain[i];
      r.y += r.vy * dt; r.x += (wind * 2 + 60) * dt;
      const gy = H - (ground[clamp(Math.floor(r.x / BIN), 0, ground.length - 1)] || 0);
      if (r.y > gy) {
        if (Math.random() < 0.18) fx.push({ k: 'spark', x: r.x, y: gy - 1, vx: rand(-40, 40), vy: -rand(30, 90), g: 600, life: 0, max: rand(0.15, 0.3), s: rand(1.2, 2), c: [210, 235, 255] });
        if (rain.length > want) rain.splice(i, 1); else { r.x = rand(-80, W + 80); r.y = rand(-60, -10); }
      }
    }
  }
  function drawRain() {
    if (!rain.length) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(205,228,255,0.55)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    const sx = (wind * 2 + 60) / 900;
    ctx.beginPath();
    for (const r of rain) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - sx * r.len, r.y - r.len); }
    ctx.stroke();
    ctx.restore();
  }
  // an icy glaze over the snow just drawn (its path is still current): glassy blue shine and a bright rim
  function glazeCurrent(base, depth, g, down) {
    if (g <= 0.01) return;
    const gr = down ? ctx.createLinearGradient(0, base, 0, base + depth) : ctx.createLinearGradient(0, base - depth, 0, base);
    gr.addColorStop(0, `rgba(190,225,255,${0.5 * g})`); gr.addColorStop(0.5, `rgba(160,205,250,${0.28 * g})`); gr.addColorStop(1, `rgba(140,190,240,${0.12 * g})`);
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = `rgba(240,250,255,${0.85 * g})`; ctx.lineWidth = 1.4; ctx.stroke();
  }
  function startConvoy() {
    if (!primary || parade) { groundThaw = true; return; }
    const pal = { ...(loadout.salt || {}), decor: ['lights'] };
    const list = [0, 1, 2].map(() => ({ type: 'salt', pal }));
    let off = 0;
    for (const v of list) { v.off = off; off += (VEH.salt ? VEH.salt.len : 120) + 60; }
    parade = { list, lead: -40, speed: 150, step: 0, spin: 0, end: off, convoy: true };
    groundVeh = null;
    glazeClearX = 0;
  }
  // crack an icicle off (ice storm only): it falls and shatters, and you get a little crowbar progress
  function icicleAt(p) {
    if (!p || !(ice || glazeLedge > 0.05)) return null;
    for (const L of ledgeArr) for (const ic of L.icicles) {
      if (!L.vis[ic.c] || ic.len < 5) continue;
      const x = L.x0 + ic.c * BIN + BIN / 2, y = iceTop(L, ic.c);
      if (Math.abs(p.x - x) <= Math.max(6, ic.w * 0.8) && p.y >= y - 3 && p.y <= y + ic.len + 3) return { L, ic, x, y };
    }
    return null;
  }
  function crackIcicle(h) {
    const { L, ic, x, y } = h;
    const keep = Math.min(ic.len * 0.2, 3);
    if (SS) SS.iceSnap(clamp(x / W, 0, 1), ic.len);
    fallingIce.push({ x, y: y + keep, len: ic.len - keep, w: ic.w * 0.8, vy: 40, vx: rand(-20, 20), rot: 0, vr: rand(-2, 2), L, sh: ic.sh });
    for (let k = 0; k < 10; k++) fx.push({ k: 'spark', x: x + rand(-3, 3), y: y + keep, vx: rand(-90, 90), vy: -rand(30, 140), g: 600, life: 0, max: rand(0.3, 0.6), s: rand(2, 3.5), c: [215, 240, 255] });
    Object.assign(ic, newIcicle(ic.c), { len: keep, sh: ic.sh, sprite: null });
    bridge.send('icicle-crack');
  }

  // ---------------- icicles (#16) ----------------
  // lengths range from little nubs to big daggers (most are small); past SNAP_LEN they eventually break off
  const SNAP_LEN = 34;
  let fallingIce = [];
  function newIcicle(c) {
    const max = ice ? 10 + Math.pow(Math.random(), 1.3) * 46 : 4 + Math.pow(Math.random(), 1.7) * 52;
    return { c, len: 0.6, max, w: clamp(2.2 + max * 0.15, 2.5, 10), rate: max / rand(70, 160), drip: rand(3, 9), hold: rand(3, 12), sh: A.icicleShape(Math.floor(Math.random() * 1e9)) };
  }
  function updateFallingIce(dt) {
    for (let i = fallingIce.length - 1; i >= 0; i--) {
      const f = fallingIce[i];
      const tip0 = f.y + f.len;
      f.vy += 900 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.rot += f.vr * dt;
      const tip1 = f.y + f.len;
      let hit = f.y > 0 ? findLanding(f.x, tip0, tip1) : null;
      if (hit && hit.L === f.L) hit = null;
      if (hit || f.y > H + 60) {
        const sy = hit ? tip1 : H;
        // shatter into glittering shards and a little puff of snow
        for (let k = 0; k < Math.min(18, 6 + f.len / 3); k++) fx.push({ k: 'spark', x: f.x + rand(-4, 4), y: sy - rand(0, 4), vx: rand(-120, 120), vy: -rand(40, 200), g: 700, life: 0, max: rand(0.4, 0.8), s: rand(2.5, 5), c: [200, 235, 255] });
        for (let k = 0; k < 6; k++) fx.push({ k: 'snow', x: f.x + rand(-6, 6), y: sy - 2, vx: rand(-50, 50), vy: -rand(20, 80), g: 450, life: 0, max: rand(0.4, 0.7), s: rand(2, 4) });
        if (hit) deposit(hit, f.len * f.w * 0.04);
        if (SS) SS.iceShatter(clamp(f.x / W, 0, 1), f.len / 40);
        fallingIce.splice(i, 1);
      }
    }
  }
  // uneven, slightly blue ice so it shows on white windows too (look "C", chosen in 2.9)
  const ICE_LOOK = { tint: 0.6, body: 1, edge: 0.72, edgeW: 0.9, shadow: 0.25 };
  // each icicle is drawn once into a small image and only redrawn after it grows about half a pixel
  function drawIcicle(x, y, len, w, sh, holder) {
    if (!sh) sh = A.icicleShape(1);
    if (!holder) { A.drawIcicleShape(ctx, x, y, len, w, sh, ICE_LOOK); return; }
    const m = ctx.getTransform ? ctx.getTransform() : null;
    const q = m ? Math.round(Math.hypot(m.a, m.b) * 4) / 4 || 1 : 1;     // scale only, not rotation (falling ice spins)
    let sp = holder.sprite;
    if (!sp || Math.abs(sp.len - len) > 0.6 || sp.w !== w || sp.q !== q) {
      const SW = Math.ceil(w * 2.6 + len * 0.16 + 12), SH = Math.ceil(len + 14), ox = SW / 2, oy = 4;
      const c = (sp && sp.c) || document.createElement('canvas');
      c.width = Math.ceil(SW * q); c.height = Math.ceil(SH * q);
      const g = c.getContext('2d');
      g.setTransform(q, 0, 0, q, 0, 0);
      A.drawIcicleShape(g, ox, oy, len, w, sh, ICE_LOOK);
      sp = holder.sprite = { c, len, w, q, SW, SH, ox, oy };
    }
    ctx.drawImage(sp.c, x - sp.ox, y - sp.oy, sp.SW, sp.SH);
  }
  function drawFallingIce() {
    for (const f of fallingIce) {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); drawIcicle(0, 0, f.len, f.w, f.sh, f); ctx.restore();
    }
  }
  function updateIcicles(L, dt) {
    if (!settings.icicles) { L.icicles.length = 0; return; }
    const iceK = 1 + 4 * iceLevel();      // freezing rain: icicles sprout and grow fast
    L.iceTimer -= dt * iceK;
    if (L.iceTimer <= 0) {
      L.iceTimer = rand(2, 4);
      const maxIce = Math.floor((L.w) / (ice ? 28 : 45));
      if (L.icicles.length < maxIce && Math.random() < 0.5) {
        const c = Math.floor(Math.random() * L.n);
        if (L.vis[c] && L.d[c] > (ice ? 2 : 6) && !L.icicles.some((ic) => Math.abs(ic.c - c) < 5)) {
          L.icicles.push(newIcicle(c));
        }
      }
    }
    for (let i = L.icicles.length - 1; i >= 0; i--) {
      const ic = L.icicles[i];
      if (L.d[ic.c] > 3 || (ice && L.d[ic.c] > 1)) ic.len = Math.min(ic.max, ic.len + ic.rate * dt * iceK);
      else ic.len -= 0.25 * dt;
      if (ic.len <= 0.2) { L.icicles.splice(i, 1); continue; }
      // the really long ones get too heavy: they hang for a bit, then snap off and fall
      if (ic.max >= SNAP_LEN && ic.len >= ic.max - 0.05) {
        ic.hold -= dt;
        if (ic.hold <= 0 && L.vis[ic.c]) {
          const x = L.x0 + ic.c * BIN + BIN / 2;
          const keep = Math.min(ic.len * 0.25, 5);
          if (SS) SS.iceSnap(clamp(x / W, 0, 1), ic.len);
          fallingIce.push({ x, y: iceTop(L, ic.c) + keep, len: ic.len - keep, w: ic.w * 0.8, vy: 0, vx: rand(-6, 6), rot: 0, vr: rand(-0.5, 0.5), L, sh: ic.sh });
          for (let k = 0; k < 5; k++) fx.push({ k: 'snow', x: x + rand(-3, 3), y: L.base + keep, vx: rand(-30, 30), vy: -rand(10, 50), g: 400, life: 0, max: rand(0.3, 0.6), s: rand(1.5, 3) });
          Object.assign(ic, newIcicle(ic.c), { len: keep, sh: ic.sh, sprite: null });
        }
      }
      ic.drip -= dt;
      if (ic.drip <= 0 && ic.len > 5 && L.vis[ic.c]) {
        ic.drip = rand(4, 12);
        fx.push({ k: 'drop', x: L.x0 + ic.c * BIN + BIN / 2, y: L.base + ic.len, vx: 0, vy: 10, g: 600, life: 0, max: 1.6, s: 2.2 });
      }
    }
  }

  // ---------------- snowman (#22) ----------------
  // He stands at the very bottom of the screen and never moves. A truck that reaches
  // him knocks him over and he melts into the drift.
  function groundAt(x) { const c = clamp((x / BIN) | 0, 0, ground.length - 1); return ground[c]; }
  function maybeBuildSnowman() {
    if (snowman || groundVeh || settings.paused) return;
    const win = 16;
    let best = -1, bestAvg = SNOWMAN_AT;
    const minC = primary ? Math.ceil(230 / BIN) : win;
    let sum = 0;
    for (let c = 0; c < ground.length; c++) {
      sum += ground[c];
      if (c >= win) sum -= ground[c - win];
      if (c >= minC + win && c < ground.length - win && sum / win > bestAvg) { bestAvg = sum / win; best = c - win / 2; }
    }
    if (best < 0) return;
    snowman = { x: best * BIN, build: 0, age: 0, tilt: 0, fallDir: 1, falling: false, melting: false, melt: 0 };
    stats.snowmen += 1;
  }
  function knockOver(v) {
    v.knocked = true;
    if (SS) SS.snowmanFall(clamp(snowman.x / W, 0, 1));
    snowman.falling = true;
    snowman.fallDir = v.dir;
    snowman.fallT = 0;
    stats.knocked += 1;
    for (let i = 0; i < 18; i++) fx.push({ k: 'snow', x: snowman.x + rand(-12, 12), y: H - rand(10, 60), vx: v.dir * rand(40, 160), vy: -rand(60, 180), g: 500, life: 0, max: rand(0.6, 1), s: rand(3, 7) });
  }
  // the snow he's made of goes back into the drift as he melts
  const SNOWMAN_SNOW = 2400;
  function meltInto(amount) {
    const cx = snowman.x + snowman.fallDir * (snowman.falling ? 40 : 0);
    const spread = snowman.falling ? 45 : 25;
    const n = 30;
    for (let i = 0; i < n; i++) {
      const x = cx + rand(-spread, spread);
      const c = clamp((x / BIN) | 0, 0, ground.length - 1);
      ground[c] = Math.min(GROUND_CAP, ground[c] + amount / n / BIN);
    }
  }
  function updateSnowman(dt) {
    const s = snowman;
    s.age += dt;
    if (!s.falling && !s.melting) {
      s.build = Math.min(1, s.build + dt / 3);
      if (s.age > SNOWMAN_LIFE) s.melting = true;
    }
    if (s.falling && !s.melting) {
      s.fallT += dt;
      const k = Math.min(1, s.fallT / 0.5);
      s.tilt = s.fallDir * 1.5 * k * k;
      if (k >= 1) {
        s.melting = true; s.tilt = s.fallDir * 1.5;
        for (let i = 0; i < 14; i++) fx.push({ k: 'snow', x: s.x + s.fallDir * rand(20, 70), y: H - rand(0, 12), vx: rand(-40, 40), vy: -rand(30, 110), g: 500, life: 0, max: rand(0.5, 0.9), s: rand(3, 6) });
      }
    }
    if (s.melting) {
      const prev = s.melt;
      s.melt = Math.min(1, s.melt + dt / (s.falling ? 2.2 : 6));
      meltInto((s.melt - prev) * SNOWMAN_SNOW);
      if (s.melt >= 1) snowman = null;
    }
  }

  // ---------------- vehicles (#23) ----------------
  function palFor(cat) {
    const pool = loadout.pools && loadout.pools[cat];
    if (pool && pool.length) return pool[Math.floor(Math.random() * pool.length)];
    return loadout[cat];
  }
  function pickGroundVehicle() {
    const v = settings.vehicles;
    if (v === 'plow' || v === 'salt' || v === 'blower') return v;
    return ['plow', 'plow', 'salt', 'blower'][Math.floor(Math.random() * 4)];
  }
  function startGroundVehicle() {
    if (groundVeh || parade || train || mpTruckBusy()) return;
    const type = pickGroundVehicle();
    const dir = Math.random() < 0.5 ? 1 : -1;
    groundVeh = { type, dir, x: dir > 0 ? -40 : W + 40, speed: VEH[type].speed, pushed: 0, s: 1, alpha: 1, exhaust: 0, spin: 0, pal: palFor(type), sparkle: 0 };
    stats.plows += 1;
  }

  function longestRun(L) {
    let best = null, s = -1;
    for (let c = 0; c <= L.n; c++) {
      if (c < L.n && L.vis[c]) { if (s < 0) s = c; }
      else if (s >= 0) { if (!best || c - s > best.e - best.s + 1) best = { s, e: c - 1 }; s = -1; }
    }
    return best;
  }
  let ledgePlowScale = 1;
  function maybeStartLedgeVehicle() {
    if (ledgeVeh) return;
    const threshold = forcePlow ? 0.8 : LEDGE_PLOW_AT * ledgePlowScale;
    let best = null, bestAvg = threshold;
    for (const L of ledgeArr) {
      if (L.flush) continue;
      const run = longestRun(L);
      if (!run || run.e - run.s < 25) continue;
      let sum = 0;
      for (let c = run.s; c <= run.e; c++) sum += L.d[c];
      const avg = sum / (run.e - run.s + 1);
      if (avg > bestAvg) { bestAvg = avg; best = { L, run }; }
    }
    if (!best) { forcePlow = false; return; }
    const { L, run } = best;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const a = L.x0 + run.s * BIN, b = L.x0 + (run.e + 1) * BIN;
    const type = settings.vehicles === 'mix' || !settings.vehicles ? (Math.random() < 0.5 ? 'mini' : 'kid') : 'mini';
    ledgeVeh = {
      type, L, run, dir, x: dir > 0 ? a + 4 : b - 4, end: dir > 0 ? b : a,
      speed: type === 'kid' ? 55 : 120, pushed: 0, s: type === 'kid' ? 0.85 : 0.56,
      alpha: 0, phase: 'drive', exhaust: 0, spin: 0, step: 0, scoop: 0, scoopT: 0, pal: palFor(type), sparkle: 0,
    };
  }

  function plowColumns(arr, x0, from, to, p, lo, hi, protect) {
    const a = Math.min(from, to), b = Math.max(from, to);
    const c0 = Math.max(lo, Math.floor((a - x0) / BIN)), c1 = Math.min(hi, Math.floor((b - x0) / BIN));
    for (let c = c0; c <= c1; c++) {
      if (protect && c >= protect[0] && c <= protect[1]) continue;
      const take = arr[c] - RESIDUE;
      if (take > 0) { p.pushed += take; arr[c] = RESIDUE; }
    }
  }
  function moundHeight(p, max) { return Math.min((max || MOUND_MAX) * p.s, Math.sqrt((p.pushed * BIN) / 2.6)); }

  function sprayFrom(p, gy, dt, max) {
    const capArea = 2.6 * Math.pow((max || MOUND_MAX) * p.s, 2);
    const area = p.pushed * BIN;
    const mh = moundHeight(p, max);
    const n = area > capArea ? Math.min(14, Math.ceil((area - capArea) / 22)) : (mh > 4 && Math.random() < dt * 25 ? 1 : 0);
    if (area > capArea) p.pushed -= ((area - capArea) * 0.7) / BIN;
    for (let i = 0; i < n; i++) {
      fx.push({ k: 'snow', x: p.x + p.dir * rand(2, 14) * p.s, y: gy - mh * rand(0.6, 1.1), vx: p.dir * (p.speed + rand(20, 170) * (0.5 + p.s * 0.5)), vy: -rand(90, 230) * (0.5 + p.s * 0.5), g: 520, life: 0, max: rand(0.6, 1.1), s: rand(1.2, 3.4) * (0.6 + p.s * 0.4) * 3.2 });
    }
  }
  function exhaust(p, gy, dt, stack) {
    p.exhaust += dt;
    if (p.exhaust > 0.12) {
      p.exhaust = 0;
      fx.push({ k: 'smoke', x: p.x + p.dir * stack[0] * p.s, y: gy + stack[1] * p.s, vx: -p.dir * rand(5, 25), vy: -rand(18, 35), g: -4, life: 0, max: rand(0.9, 1.5), s: rand(5, 9) * p.s });
    }
  }

  function sparkleTrail(v, gy, dt) {
    const pat = v.pal && v.pal.pattern;
    if (!pat || !(pat in SPARKLY)) return;
    v.sparkle += dt;
    if (v.sparkle < 0.05) return;
    v.sparkle = 0;
    const len = (v.type === 'mini' ? SPECS.mini.len : VEH[v.type] ? VEH[v.type].len : 40) * v.s;
    const c = SPARKLY[pat] || [[255, 70, 80], [60, 220, 110], [255, 215, 0]][Math.floor(Math.random() * 3)];
    fx.push({ k: 'spark', x: v.x - v.dir * rand(0.3, 1) * len, y: gy - rand(10, 60) * v.s, vx: -v.dir * rand(10, 40), vy: -rand(5, 30), g: 30, drag: 1, life: 0, max: rand(0.6, 1.2), s: rand(3, 6), c });
  }
  // Santa's sleigh (#53): flies across, and on Christmas drops the new present onto the sign
  function startSleigh(d) {
    sleigh = { x: -260, y: rand(H * 0.1, H * 0.2), t: 0, drop: !!(d && d.drop) && primary, golden: !!(d && d.golden), dropped: false, counts: d && d.counts };
  }
  function slotFor(golden) { return golden ? Math.min(4, goldenCount) : Math.min(4, shownPresents); }
  function updateSleigh(dt) {
    const sl = sleigh;
    sl.t += dt;
    sl.x += 300 * dt;
    sl.y += Math.sin(sl.t * 1.3) * 12 * dt;
    if (Math.random() < dt * 40) fx.push({ k: 'spark', x: sl.x - 50 + rand(-6, 6), y: sl.y + rand(-4, 4), vx: rand(-30, 0), vy: rand(10, 50), g: 40, drag: 0.6, life: 0, max: rand(0.8, 1.6), s: rand(3, 6), c: [[255, 220, 120], [255, 255, 255], [255, 120, 120]][Math.floor(Math.random() * 3)] });
    if (sl.drop && !sl.dropped && signRect && sl.x >= signRect.x + 40) {
      sl.dropped = true;
      const slot = slotFor(sl.golden);
      drops.push({ x0: signRect.x + 8 + slot * 29, x: 0, y: sl.y + 10, t: 0, golden: sl.golden, counts: sl.counts, slot });
      bridge.send('present-released', { golden: sl.golden });     // it counts from the moment it starts falling
    }
    if (sl.x > W + 300) sleigh = null;
  }

  function updateGroundVehicle(dt) {
    const v = groundVeh;
    const spec = VEH[v.type];
    exhaust(v, H, dt, spec.stack);
    sparkleTrail(v, H, dt);
    // the truck reaches the snowman: he tips over and melts into the drift (#22)
    if (snowman && !snowman.falling && !snowman.melting) {
      const front = v.x + v.dir * 18;
      const d = (snowman.x - front) * v.dir;
      if (d < 6 && d > -40) knockOver(v);
    }
    const nx = v.x + v.dir * v.speed * dt;
    plowColumns(ground, 0, v.x, nx, v, 0, ground.length - 1, null);
    v.x = nx;
    v.spin += (v.speed * dt) / 12;
    if (v.type === 'plow') sprayFrom(v, H, dt);
    else if (v.type === 'blower') {
      const area = v.pushed * BIN;
      const n = Math.min(10, Math.floor(area / 14));
      if (n > 0) v.pushed -= (n * 14) / BIN;
      const tipX = v.x + v.dir * A.BLOWER_TIP.x * v.s, tipY = H + A.BLOWER_TIP.y * v.s;
      for (let i = 0; i < n + (Math.random() < dt * 20 ? 1 : 0); i++) {
        fx.push({ k: 'snow', x: tipX, y: tipY, vx: -v.dir * rand(60, 200) + v.dir * v.speed, vy: -rand(240, 400), g: 430, life: 0, max: rand(1.1, 1.7), s: rand(3, 9) });
      }
      v.pushed = Math.min(v.pushed, 40);
    } else {
      // salt truck: snow under it turns to slush, salt sprays out the back
      const area = v.pushed * BIN;
      const n = Math.min(6, Math.floor(area / 25));
      if (n > 0) v.pushed -= (n * 25) / BIN;
      for (let i = 0; i < n; i++) fx.push({ k: 'slush', x: v.x - v.dir * rand(0, 130), y: H - rand(0, 6), vx: rand(-15, 15), vy: -rand(5, 30), g: 80, life: 0, max: rand(0.8, 1.4), s: rand(4, 9) });
      for (let i = 0; i < 3; i++) {
        fx.push({ k: 'salt', x: v.x + v.dir * SPECS.salt.spinner[0] * v.s, y: H + SPECS.salt.spinner[1] * v.s, vx: -v.dir * rand(40, 170) + rand(-30, 30), vy: -rand(10, 90), g: 420, life: 0, max: rand(0.4, 0.8), s: rand(1.5, 2.6), white: Math.random() < 0.6 });
      }
      v.pushed = Math.min(v.pushed, 10);
    }
    const len = spec.len * v.s + 90;
    if ((v.dir > 0 && v.x - len > W) || (v.dir < 0 && v.x + len < 0)) {
      groundVeh = null;
      // it knocked the snowman over: swing back from the side it left to scoop up the leftover pile
      if (v.knocked && !v.returning) pendingReturn = { type: v.type, pal: v.pal, dir: -v.dir, wait: 1.4 };
    }
  }

  function updateLedgeVehicle(dt) {
    const p = ledgeVeh, L = p.L;
    if (p.phase === 'drive') {
      p.alpha = Math.min(1, p.alpha + dt * 4);
      let speed = p.speed;
      if (p.type === 'kid') {
        p.step += dt * 9;
        if (p.scoopT > 0) { p.scoopT -= dt; p.scoop = Math.sin((1 - p.scoopT / 0.4) * Math.PI); speed *= 0.2; if (p.scoopT <= 0) p.scoop = 0; }
        else if (p.pushed * BIN > 45) {
          p.scoopT = 0.4;
          const tossN = Math.min(10, Math.round((p.pushed * BIN) / 7));
          const sx = p.x + p.dir * 26 * p.s, sy = L.base - 26 * p.s;
          for (let i = 0; i < tossN; i++) fx.push({ k: 'snow', x: sx, y: sy, vx: -p.dir * rand(30, 110), vy: -rand(140, 230), g: 480, life: 0, max: rand(0.8, 1.2), s: rand(3, 8) });
          p.pushed = 0;
        }
      }
      const front = p.type === 'kid' ? 26 * p.s : 0;
      let nx = p.x + p.dir * speed * dt;
      const done = p.dir > 0 ? nx + front >= p.end : nx - front <= p.end;
      if (done) nx = p.end - p.dir * front;
      plowColumns(L.d, L.x0, p.x + p.dir * front, nx + p.dir * front, p, p.run.s, p.run.e);
      p.x = nx;
      p.spin += (speed * dt) / 6;
      if (p.type === 'mini') { sprayFrom(p, L.base, dt, 22); exhaust(p, L.base, dt, SPECS.mini.exhaust); sparkleTrail(p, L.base, dt); }
      if (done) {
        const n = Math.min(90, Math.round((p.pushed * BIN) / 7));
        for (let i = 0; i < n; i++) clumps.push({ x: p.end + p.dir * rand(2, 14), y: L.base - rand(0, moundHeight(p)), vx: p.dir * rand(20, 110), vy: rand(-50, 10), r: rand(1.4, 3.2) });
        p.pushed = 0;
        p.phase = 'leave';
      }
    } else {
      p.alpha -= dt * 2.5;
      p.x += p.dir * p.speed * 0.4 * dt;
      if (p.type === 'kid') p.step += dt * 9;
      if (p.alpha <= 0) ledgeVeh = null;
    }
  }

  // ---------------- confetti (bigger for rarer items) ----------------
  const RARITY_FX = {
    common: { n: 0 }, uncommon: { n: 0 }, rare: { n: 120, fw: 0 },
    epic: { n: 420, fw: 0, cols: [[176, 92, 255], [230, 180, 255], [255, 255, 255], [120, 60, 220]] },
    legendary: { n: 900, fw: 6, cols: [[255, 179, 0], [255, 230, 120], [255, 255, 255], [255, 140, 0]] },
    spirit: { n: 2000, fw: 16, cols: [[212, 32, 47], [30, 170, 80], [255, 215, 0], [255, 255, 255], [255, 90, 120]] },
  };
  function celebrate(rarity) {
    const R = RARITY_FX[rarity];
    if (!R || !R.n) return;
    const cols = R.cols || [[74, 144, 255], [255, 255, 255], [150, 200, 255]];
    const conf = (x, y, vx, vy) => {
      const c = cols[(Math.random() * cols.length) | 0];
      fx.push({ k: 'confetti', x, y, vx, vy, g: 520, drag: 1.1, life: 0, max: rand(5, 8), w: rand(6, 11), h: rand(3, 5), rot: rand(0, 6.28), vr: rand(-8, 8), flip: rand(0, 6.28), vf: rand(4, 10), c });
    };
    const per = Math.round(R.n * 0.35);
    for (let i = 0; i < per; i++) { conf(0, H, rand(250, 800), -rand(700, 1350)); conf(W, H, -rand(250, 800), -rand(700, 1350)); }
    for (let i = 0; i < R.n - per * 2; i++) conf(rand(0, W), rand(-200, -10), rand(-60, 60), rand(20, 200));
    for (let f = 0; f < (R.fw || 0); f++) {
      setTimeout(() => {
        const cx = rand(W * 0.15, W * 0.85), cy = rand(H * 0.12, H * 0.45);
        const c = cols[(Math.random() * cols.length) | 0];
        for (let i = 0; i < 90; i++) {
          const a = (i / 90) * Math.PI * 2, sp = rand(180, 420);
          fx.push({ k: 'spark', x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 160, drag: 1.6, life: 0, max: rand(1.2, 2), s: rand(4, 8), c });
        }
      }, f * 380 + rand(0, 200));
    }
  }

  // ---------------- update ----------------
  function update(dt) {
    simT += dt;
    t += dt;
    const rate = snowRate();
    const sl = stormLevel();
    if (storm) { storm.elapsed += dt; if (storm.elapsed >= storm.duration) { storm = null; stormEndedAt = simT; } }
    updateIce(dt);
    if (snowDay && !snowDayOn()) snowDay = null;

    windTimer -= dt;
    if (windTimer <= 0) {
      windTimer = rand(4, 10) * (sl > 0 ? 0.4 : 1);
      windTarget = rand(-18, 18) * (settings.intensity === 'blizzard' && !settings.focus ? 2.5 : 1) + (sl > 0 ? (Math.random() < 0.5 ? -1 : 1) * rand(30, 70) * sl : 0);
    }
    wind += (windTarget - wind) * Math.min(1, dt * (sl > 0 ? 1.2 : 0.4));

    const want = settings.paused ? 0 : targetFlakes();
    if (flakes.length < want) {
      const add = Math.min(want - flakes.length, Math.ceil(want / 60));
      for (let i = 0; i < add; i++) flakes.push(newFlake(false));
    }

    // cursor (#19)
    // cursor positions arrive in steps, so smooth the velocity; a still mouse leaves the snow alone
    let ivx = 0, ivy = 0;
    if (cursor && cursorPrev && dt > 0) { ivx = (cursor.x - cursorPrev.x) / dt; ivy = (cursor.y - cursorPrev.y) / dt; }
    cursorPrev = cursor ? { ...cursor } : null;
    const ck = Math.min(1, dt * 10);
    cvel.x += (ivx - cvel.x) * ck; cvel.y += (ivy - cvel.y) * ck;
    if (!cursor) { cvel.x = 0; cvel.y = 0; }
    const cvx = cvel.x, cvy = cvel.y;
    const cspeed = Math.hypot(cvx, cvy);
    const moving = clamp((cspeed - 25) / 350, 0, 1);
    const push = settings.cursorPush && cursor && moving > 0;
    if (push && moving > 0.6) showTip('flurry');
    detectShake(ivx);
    const decay = Math.exp(-2.5 * dt);

    const fall = 1 + sl * 0.6;
    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      const y0 = f.y;
      if (push) {
        const dx = f.x - cursor.x, dy = f.y - cursor.y, d2 = dx * dx + dy * dy;
        if (d2 < CURSOR_R * CURSOR_R && d2 > 1) {
          const d = Math.sqrt(d2), k = (1 - d / CURSOR_R) * moving;
          f.vx += ((dx / d) * 900 * k + cvx * 2.2 * k) * dt;
          f.y += (dy / d) * 300 * k * dt + cvy * 0.6 * k * dt;
        }
      }
      f.vx *= decay;
      f.y += f.vy * dt * fall;
      if (f.up) { f.y += f.up * dt; f.up *= Math.pow(0.05, dt); if (Math.abs(f.up) < 3) f.up = 0; }
      f.x += (wind * (0.4 + f.r / 3) + Math.cos(t * f.fr + f.ph) * f.sw + f.vx) * dt;
      f.rot += f.spin * dt;
      const hit = findLanding(f.x, y0, f.y, f.front);
      if (hit) { deposit(hit, f.r * 1.8 * rate.acc); stats.landed += 1; }
      if (hit || f.y > H + 10 || f.x < -140 || f.x > W + 140) {
        if (flakes.length > want) flakes.splice(i, 1);
        else flakes[i] = newFlake(false);
      }
    }

    for (let i = clumps.length - 1; i >= 0; i--) {
      const c = clumps[i];
      const y0 = c.y;
      c.vy += 520 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      const hit = findLanding(c.x, y0, c.y);
      if (hit) { deposit(hit, c.r * c.r * 0.6); clumps.splice(i, 1); continue; }
      if (c.y > H + 20) clumps.splice(i, 1);
    }

    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.life += dt;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; if (p.k !== 'confetti') p.vy *= k; }
      p.vy += p.g * dt;
      if (p.k === 'confetti') { p.vy = Math.min(p.vy, 150); p.vx += Math.sin(p.life * 3 + p.flip) * 30 * dt; p.rot += p.vr * dt; p.flip += p.vf * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'smoke') p.s += dt * 12;
      if (p.life >= p.max || p.y > H + 40) fx.splice(i, 1);
    }

    relax(ground, 1.4, 0, ground.length - 1);
    for (const L of ledgeArr) { relax(L.d, 1.3, 0, L.n - 1); edgeDrip(L); updateIcicles(L, dt); }
    updateFallingIce(dt);

    if (pendingReturn && !groundVeh) {
      pendingReturn.wait -= dt;
      if (pendingReturn.wait <= 0 && !(snowman && snowman.melting && snowman.melt < 1)) {
        const r = pendingReturn; pendingReturn = null;
        groundVeh = { type: r.type, dir: r.dir, x: r.dir > 0 ? -40 : W + 40, speed: VEH[r.type].speed, pushed: 0, s: 1, alpha: 1, exhaust: 0, spin: 0, pal: r.pal, sparkle: 0, returning: true };
      }
    }
    if (groundVeh) updateGroundVehicle(dt);
    if (parade) updateParade(dt);
    if (train) updateTrain(dt);
    else if (pendingTrain && !groundVeh && !parade && !(mp.show && mp.show.truck)) { const d = pendingTrain; pendingTrain = null; startTrain(d); }
    if (trainHop) updateTrainHop(dt);
    if (ledgeVeh) updateLedgeVehicle(dt);
    if (snowman) updateSnowman(dt);
    updateRadio(dt);
    updateSounds();
    updateTips(dt);
    updateMp(dt);
    updateFrost(dt);
    updateRareFlake(dt);
    if (primary && signRect) showTip('sign');
    if (radioRects && settings.radio) showTip('radio');
    if (presentCount + goldenCount > 0 && signRect) showTip('present');
    if (cocoa) showTip('cocoa');
    if (train && train.lead > 300) showTip('train');
    if (bulletinNow) showTip('bulletin');
    if (sleigh) updateSleigh(dt);
    globeA += (globeTarget - globeA) * Math.min(1, dt * (globeTarget ? 0.6 : 3));

    // presents falling in
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.t += dt;
      d.y += 42 * dt;
      // swings under the canopy like a pendulum, nudged by the wind
      d.angle = Math.sin(d.t * 1.55) * 0.17 + clamp(wind * 0.004, -0.12, 0.12);
      d.x = d.x0 + Math.sin(d.t * 0.8) * 8;
      if (signRect && d.y + 24 >= signRect.y - 4) {
        drops.splice(i, 1);
        if (d.counts) { presentCount = d.counts.n; goldenCount = d.counts.g; }
        const slot = d.slot != null ? d.slot : Math.min(4, shownPresents);
        shownPresents = Math.min(presentCount + goldenCount, shownPresents + 1);
        landBounce[slot] = 0;
        const px = signRect.x + 8 + slot * 29 + 12, py = signRect.y - 6;
        for (let k = 0; k < 16; k++) fx.push({ k: 'snow', x: px + rand(-10, 10), y: py, vx: rand(-70, 70), vy: -rand(30, 110), g: 420, life: 0, max: rand(0.5, 0.9), s: rand(2.5, 5.5) });
        if (d.golden) for (let k = 0; k < 14; k++) fx.push({ k: 'spark', x: px, y: py - 10, vx: rand(-90, 90), vy: -rand(40, 140), g: 120, drag: 1.2, life: 0, max: rand(0.6, 1.1), s: rand(4, 7), c: [255, 214, 90] });
      }
    }
    for (let i = 0; i < landBounce.length; i++) if (landBounce[i] != null) { landBounce[i] += dt; if (landBounce[i] > 0.9) landBounce[i] = null; }
    for (let i = toasts.length - 1; i >= 0; i--) { toasts[i].t += dt; if (toasts[i].t > 4.5) toasts.splice(i, 1); }

    checkTimer -= dt;
    if (checkTimer <= 0) {
      checkTimer = 1;
      let sum = 0, max = 0;
      for (let c = 0; c < ground.length; c++) { sum += ground[c]; if (ground[c] > max) max = ground[c]; }
      if (max > stats.deepest) stats.deepest = max;
      const nowS = simT;
      const bliz = blizzardNow(nowS);
      const plowOk = (!settings.focus || nowS - lastAutoPlowAt > FOCUS_PLOW_GAP) && (!bliz || nowS - lastAutoPlowAt > STORM_PLOW_GAP);
      const plowDepth = GROUND_PLOW_AT * Math.max(settings.focus ? 1.6 : 1, bliz ? STORM_GROUND_AT : 1);
      ledgePlowScale = bliz ? STORM_LEDGE_AT : 1;
      if (settings.autoPlow && plowOk && (sum / ground.length > plowDepth || max > GROUND_CAP - 8) && !groundVeh) { startGroundVehicle(); if (groundVeh) lastAutoPlowAt = nowS; }
      if (forcePlow) maybeStartLedgeVehicle();
      else if (settings.autoPlow && plowOk) { const had = ledgeVeh; maybeStartLedgeVehicle(); if (ledgeVeh && !had) lastAutoPlowAt = nowS; }
    }
    snowmanTimer -= dt;
    if (snowmanTimer <= 0) { snowmanTimer = 5; maybeBuildSnowman(); }
  }

  // ---------------- drawing ----------------
  // wrapL / wrapR: x of the window's left / right edge when this run reaches it (the snow then wraps the corner)
  function snowPath(arr, x0, s, e, base, wrapL, wrapR) {
    const R = WIN_CORNER;   // the window's corner radius
    const smooth = (c) => (arr[Math.max(s, c - 1)] + arr[c] * 2 + arr[Math.min(e, c + 1)]) / 4;
    ctx.beginPath();
    // the depth where the corner piece joins the rest of the pile: the corner grows and gets plowed with it
    const joinD = (x) => smooth(Math.max(s, Math.min(e, Math.round((x - x0) / BIN - 0.5))));
    if (wrapL != null) {
      const d = joinD(wrapL + R * 1.1), k = Math.min(1, d / 4);     // k: how far round the corner the snow reaches
      const a = k * Math.PI / 4, ex = wrapL + R - R * Math.sin(a), ey = base + R - R * Math.cos(a);
      ctx.moveTo(wrapL + R, base);
      ctx.quadraticCurveTo(wrapL + R - R * Math.tan(a / 2), base, ex, ey);                       // up to halfway round the corner
      ctx.lineTo(ex - k, ey + 0.4 * k);
      ctx.bezierCurveTo(ex - k - R * 0.3 * k, base - d * 0.4, wrapL + R * 0.5, base - d, wrapL + R * 1.1, base - d);
    } else ctx.moveTo(x0 + s * BIN, base);
    for (let c = s; c <= e; c++) {
      let d = smooth(c);
      if ((c === s && wrapL == null) || (c === e && wrapR == null)) d *= 0.65;
      const x = x0 + c * BIN + BIN / 2;
      if ((wrapL != null && x < wrapL + R * 1.1) || (wrapR != null && x > wrapR - R * 1.1)) continue;
      ctx.lineTo(x, base - d);
    }
    if (wrapR != null) {
      const d = joinD(wrapR - R * 1.1), k = Math.min(1, d / 4);
      const a = k * Math.PI / 4, ex = wrapR - R + R * Math.sin(a), ey = base + R - R * Math.cos(a);
      ctx.lineTo(wrapR - R * 1.1, base - d);
      ctx.bezierCurveTo(wrapR - R * 0.5, base - d, ex + k + R * 0.3 * k, base - d * 0.4, ex + k, ey + 0.4 * k);
      ctx.lineTo(ex, ey);
      ctx.quadraticCurveTo(wrapR - R + R * Math.tan(a / 2), base, wrapR - R, base);
    } else ctx.lineTo(x0 + (e + 1) * BIN, base);
    ctx.closePath();
  }
  // flush ledges: the snow hangs down from the top edge of the screen, lumpy along its bottom
  function snowPathDown(arr, x0, s, e, base) {
    ctx.beginPath();
    ctx.moveTo(x0 + s * BIN, base - 2);
    for (let c = s; c <= e; c++) {
      const prev = arr[Math.max(s, c - 1)], next = arr[Math.min(e, c + 1)];
      let d = (prev + arr[c] * 2 + next) / 4;
      if (c === s || c === e) d *= 0.65;
      ctx.lineTo(x0 + c * BIN + BIN / 2, base + d);
    }
    ctx.lineTo(x0 + (e + 1) * BIN, base - 2);
    ctx.closePath();
  }
  function fillSnowDown(base, depth) {
    const g = ctx.createLinearGradient(0, base, 0, base + depth);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f3f8fd'); g.addColorStop(1, '#d6e4f2');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(30,60,100,0.38)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.shadowColor = 'transparent';
  }
  function iceTop(L, c) { return L.flush ? L.base + Math.max(0, L.d[c] - 1) : L.base; }
  function fillSnow(base, depth) {
    const g = ctx.createLinearGradient(0, base - depth, 0, base);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f3f8fd'); g.addColorStop(1, '#d6e4f2');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(30,60,100,0.38)'; ctx.shadowBlur = 3;
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }
  function visibleRuns(L) {
    const runs = [];
    let s = -1;
    for (let c = 0; c <= L.n; c++) {
      if (c < L.n && L.vis[c]) { if (s < 0) s = c; }
      else if (s >= 0) { runs.push([s, c - 1]); s = -1; }
    }
    return runs;
  }
  function drawGarlandOn(L) {
    const runs = visibleRuns(L);
    if (!runs.length) return;
    ctx.save();
    ctx.beginPath();
    const gy = L.flush ? L.base + 7 : L.base + 1;   // on a full-screen window, hang just under the packed snow
    for (const [s, e] of runs) ctx.rect(L.x0 + s * BIN, gy - 5, (e - s + 1) * BIN, 32);
    ctx.clip();
    A.drawGarland(ctx, Math.max(L.x, 0) + 6, Math.min(L.x + L.w, W) - 6, gy, t);
    ctx.restore();
  }
  // which windows get lights: the active one plus any big window whose top edge is mostly showing
  function garlandSet() {
    const out = new Set();
    if (!settings.garland) return out;
    const cand = [];
    for (const L of ledgeArr) {
      let vis = 0;
      for (let c = 0; c < L.n; c++) vis += L.vis[c];
      const frac = vis / L.n;
      if (L.id === activeId && frac > 0.15) out.add(L.id);
      else if (frac >= 0.6 && L.w >= 300) cand.push({ id: L.id, score: frac * L.w });
    }
    cand.sort((a, b) => b.score - a.score);
    for (const c of cand) { if (out.size >= 4) break; out.add(c.id); }
    return out;
  }
  function drawLedges() {
    const lit = garlandSet();
    for (const L of ledgeArr) {
      if (lit.has(L.id)) drawGarlandOn(L);
      for (const [s, e] of visibleRuns(L)) {
        let maxD = 0;
        for (let c = s; c <= e; c++) if (L.d[c] > maxD) maxD = L.d[c];
        if (maxD > 0.6) {
          if (L.flush) { snowPathDown(L.d, L.x0, s, e, L.base); fillSnowDown(L.base, maxD); glazeCurrent(L.base, maxD, glazeLedge, true); }
          else {
            const xs = L.x0 + s * BIN, xe = L.x0 + (e + 1) * BIN;
            const wl = IS_MAC && xs <= L.x + BIN && L.x >= 0 ? L.x : null, wr = IS_MAC && xe >= L.x + L.w - BIN && L.x + L.w <= W ? L.x + L.w : null;
            snowPath(L.d, L.x0, s, e, L.base, wl, wr); fillSnow(L.base, maxD); glazeCurrent(L.base, maxD, glazeLedge, false);
          }
        }
      }
      for (const ic of L.icicles) {
        if (!L.vis[ic.c] || ic.len < 1) continue;
        // a straining icicle trembles just before it snaps
        const shake = ic.max >= SNAP_LEN && ic.len >= ic.max - 0.05 && ic.hold < 1.2 ? Math.sin(t * 60) * 0.6 : 0;
        drawIcicle(L.x0 + ic.c * BIN + BIN / 2 + shake, iceTop(L, ic.c), ic.len, ic.w, ic.sh, ic);
      }
    }
    drawFallingIce();
  }
  function drawGround() {
    let maxD = 0;
    for (let c = 0; c < ground.length; c++) if (ground[c] > maxD) maxD = ground[c];
    if (maxD < 0.6) return;
    snowPath(ground, 0, 0, ground.length - 1, H + 1);
    fillSnow(H, maxD);
    if (glazeGround > 0.01) {      // icy glaze, except where the salt trucks have already been
      ctx.save();
      if (glazeClearX > 0) { ctx.beginPath(); ctx.rect(glazeClearX, 0, W - glazeClearX, H); ctx.clip(); }
      snowPath(ground, 0, 0, ground.length - 1, H + 1);
      glazeCurrent(H, maxD, glazeGround, false);
      ctx.restore();
    }
    for (const sp of sparkles) {
      const d = ground[sp.c];
      if (d < 6) continue;
      const glz = glazeGround > 0 && sp.c * BIN > glazeClearX ? glazeGround : 0;
      const a = Math.min(1, Math.max(0, Math.sin(t * sp.sp * (1 + glz) + sp.ph)) * (1 + glz));
      if (a < 0.2) continue;
      const x = sp.c * BIN + 1, y = H - d * sp.off, r = 1.5 + a * 2.5;
      ctx.strokeStyle = `rgba(150,200,255,${a})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    }
  }
  function drawBubble(x, y, text) {
    ctx.font = '800 12px -apple-system, "Segoe UI", sans-serif';
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 22, w, 20, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 4, y - 2); ctx.lineTo(x, y + 5); ctx.lineTo(x + 4, y - 2); ctx.fill();
    ctx.fillStyle = '#d4202f'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText(text, x, y - 12); ctx.textAlign = 'left';
  }
  function drawVehicles() {
    if (ledgeVeh) {
      const p = ledgeVeh;
      if (p.type === 'kid') A.drawKid(ctx, { x: p.x, gy: p.L.base, dir: p.dir, s: p.s, alpha: p.alpha, pal: p.pal, step: p.step, scoop: p.scoop, load: p.pushed * BIN / 10 }, t);
      else A.drawMini(ctx, { x: p.x, gy: p.L.base, dir: p.dir, s: p.s, alpha: p.alpha, pal: p.pal, mound: moundHeight(p, 22), spin: p.spin }, t);
    }
    if (groundVeh) {
      const v = groundVeh;
      const args = { x: v.x, gy: H, dir: v.dir, s: v.s, alpha: v.alpha, pal: v.pal, mound: v.type === 'salt' ? 0 : moundHeight(v, v.type === 'blower' ? 10 : MOUND_MAX), spin: v.spin };
      if (v.type === 'salt') A.drawSalt(ctx, args, t);
      else if (v.type === 'blower') A.drawBlower(ctx, args, t);
      else A.drawPlow(ctx, args, t);
    }
  }
  function drawSnowman() {
    if (!snowman) return;
    if (snowman.hat === undefined) { const hp = palFor('hat'); snowman.hat = (hp && hp.hat) || null; }
    A.drawSnowman(ctx, snowman.x, H, 1, snowman.build, snowman.hat, t, { tilt: snowman.tilt, melt: snowman.melt });
  }
  // ---------------- Christmas Eve plow parade (#117) ----------------
  let parade = null;
  const PARADE_LEN = { mini: 110, kid: 54 };
  function startParade(d) {
    if (!primary) return;
    const ids = (d && d.skins) || [];
    const list = ids.map((id) => I && I.BY_ID[id]).filter(Boolean).map((it) => {
      const decor = Array.isArray(it.data.decor) ? it.data.decor.slice() : it.data.decor ? [it.data.decor] : [];
      if (!decor.includes('lights')) decor.push('lights');
      return { type: it.cat, pal: { ...it.data, decor } };
    });
    if (!list.length) list.push({ type: 'plow', pal: { ...(loadout.plow || {}), decor: ['lights'] } });
    let off = 0;
    for (const v of list) { v.off = off; off += (VEH[v.type] ? VEH[v.type].len : PARADE_LEN[v.type] || 120) + 70; }
    parade = { list, lead: -40, speed: 120, step: 0, spin: 0, end: off };
    groundVeh = null;
    celebrate('rare');
  }
  function updateParade(dt) {
    const p = parade;
    p.lead += p.speed * dt; p.step += dt * 9; p.spin += (p.speed * dt) / 12;
    if (p.convoy) {   // salt trucks scatter salt as they go
      if (Math.random() < dt * 30) { const v = p.list[(Math.random() * p.list.length) | 0], x = p.lead - v.off - 30; if (x > 0 && x < W) fx.push({ k: 'spark', x, y: H - rand(8, 22), vx: rand(-160, -40), vy: -rand(20, 90), g: 500, life: 0, max: rand(0.3, 0.6), s: rand(1.4, 2.4), c: [235, 225, 210] }); }
    } else if (Math.random() < dt * 3) {
      const v = p.list[(Math.random() * p.list.length) | 0], x = p.lead - v.off;
      if (x > 0 && x < W) for (let k = 0; k < 6; k++) fx.push({ k: 'confetti', x: x + rand(-40, 20), y: H - rand(60, 120), vx: rand(-60, 60), vy: -rand(80, 220), g: 380, drag: 1.1, life: 0, max: rand(2, 3.5), w: rand(5, 9), h: rand(3, 4), rot: rand(0, 6.28), vr: rand(-8, 8), flip: rand(0, 6.28), vf: rand(4, 10), c: [[212, 32, 47], [30, 170, 80], [255, 215, 0], [255, 255, 255]][k % 4] });
    }
    if (p.lead - p.end > W + 60) parade = null;
  }
  function drawParade() {
    const p = parade;
    for (const v of p.list) {
      const x = p.lead - v.off;
      if (x < -260 || x > W + 260) continue;
      const args = { x, gy: H, dir: 1, s: 1, alpha: 1, pal: v.pal, mound: 0, spin: p.spin };
      if (v.type === 'salt') A.drawSalt(ctx, args, t);
      else if (v.type === 'blower') A.drawBlower(ctx, args, t);
      else if (v.type === 'mini') A.drawMini(ctx, args, t);
      else if (v.type === 'kid') A.drawKid(ctx, { x, gy: H, dir: 1, s: 1, alpha: 1, pal: v.pal, step: p.step, scoop: 0, load: 0 }, t);
      else A.drawPlow(ctx, args, t);
    }
    if (A.drawParadeBanner && !p.convoy) A.drawParadeBanner(ctx, p.lead + 30, H - 168, t);
  }

  // ---------------- shake the mouse for a flurry (#156) ----------------
  const shake = { sign: 0, flips: [], until: 0, recent: [] };
  function detectShake(vx) {
    if (!cursor || !primary || settings.shakeFlurry === false || settings.paused || settings.focus) return;
    if (Math.abs(vx) < 900) return;           // only fast, deliberate swipes count
    const sg = Math.sign(vx);
    if (shake.sign && sg !== shake.sign) shake.flips.push(t);
    shake.sign = sg;
    shake.flips = shake.flips.filter((ft) => t - ft < 0.8);
    if (shake.flips.length >= 4 && t > shake.until) {
      shake.recent = shake.recent.filter((rt) => t - rt < 10);
      if (shake.recent.length >= 3) return;    // at most 3 flurries every 10 seconds
      shake.until = t + 1.8; shake.flips = []; shake.recent.push(t);
      flurry(cursor.x, cursor.y);
    }
  }
  function flurry(x, y) {
    const want = targetFlakes();
    const n = flakes.length > want * 2 ? 0 : 70;
    for (let i = 0; i < n; i++) {
      const f = newFlake(false);
      const a = rand(0, Math.PI * 2), sp = rand(40, 260);
      f.x = x + rand(-8, 8); f.y = y + rand(-8, 8);
      f.vx = Math.cos(a) * sp; f.up = Math.sin(a) * sp - rand(40, 120);
      f.front = true;
      flakes.push(f);
    }
    for (let k = 0; k < 14; k++) fx.push({ k: 'snow', x: x + rand(-6, 6), y: y + rand(-6, 6), vx: rand(-140, 140), vy: rand(-180, 20), g: 260, life: 0, max: rand(0.5, 1), s: rand(2, 4) });
    stats.flurries = (stats.flurries || 0) + 1;
    bridge.send('snow-event', { kind: 'flurry', storm: !!storm, music: !!radio && radio.state === 'playing' });
  }

  // ---------------- corner frost creeps in while you're away (#164) ----------------
  let idleSec = 0;
  const frost = { grow: 1, close: 0, prepped: '' };
  const FROST_CLOSE_SEC = 75;     // after the globe appears, the frost keeps closing in for this long, until it rings the globe
  const FROST_CLOSE_MAX = 0.85;   // where it stops: clear of the globe's base and the "move your mouse" line
  const frostFullSec = () => clamp(Number(settings.globeMinutes) || 5, 1, 60) * 60;
  function updateFrost(dt) {
    // the frost closing in on the snow globe: only while the globe is fully up, and it melts away with the globe
    if (globeTarget && globeA > 0.95 && settings.cornerFrost !== false && !settings.paused) frost.close = Math.min(FROST_CLOSE_MAX, frost.close + dt * FROST_CLOSE_MAX / FROST_CLOSE_SEC);
    else frost.close = Math.max(0, frost.close - dt * 1.2);
    // build the full-window frost texture ahead of time, while you're away and before the globe shows
    if (frost.grow > 1.45 && frost.prepped !== `${W}x${H}@${dpr}`) { frost.prepped = `${W}x${H}@${dpr}`; try { A.prepFrostFull(W, H, dpr); } catch (e) {} }
    if (settings.cornerFrost === false || settings.paused) { frost.grow += (1 - frost.grow) * Math.min(1, dt * 3); return; }
    // timed to the snow globe: starts at 15% of its delay and is fully grown the moment the globe appears
    const full = frostFullSec(), start = Math.max(20, full * 0.15);
    const target = 1 + 0.6 * clamp((idleSec - start) / (full - start), 0, 1);
    if (target >= frost.grow) { frost.grow += (target - frost.grow) * Math.min(1, dt * 0.4); return; }
    // melting back over about 30 s from fully grown: steady at first, easing off at the end, with drips
    const before = frost.grow, extra = frost.grow - target;
    frost.grow = Math.max(target, frost.grow - Math.min(0.024, 0.006 + extra * 0.07) * dt);
    if (before > 1.03 && Math.random() < dt * 4) {
      const S = Math.min(W, H) * 0.3 * frost.grow, a = rand(0.15, 1.4), r = S * rand(0.5, 0.75);
      const side = Math.random() < 0.5, x = Math.cos(a) * r, y = Math.sin(a) * r;
      fx.push({ k: 'drop', x: side ? W - x : x, y, vx: 0, vy: 20, g: 600, life: 0, max: 1.6, s: rand(1.8, 2.6) });
    }
  }

  // ---------------- Winter Pass reward badge on the sign ----------------
  let passTag = null;
  // a Snow Day: a candy-striped ribbon hangs under the sign with the time left
  function drawSnowDayRibbon() {
    if (!snowDayOn() || !signRect) return;
    const left = Math.max(0, Math.ceil((snowDay.until - Date.now()) / 1000));
    const label = `SNOW DAY!  \u00D72  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    ctx.save();
    ctx.font = '900 11px -apple-system, "Segoe UI", Roboto, sans-serif';
    const w = Math.max(signRect.w - 16, ctx.measureText(label).width + 26), h = 18;
    const x = signRect.x + (signRect.w - w) / 2, y = signRect.y + signRect.h - 4 + Math.sin(t * 2.2) * 1.2;
    // swallow-tail ends
    ctx.fillStyle = '#9c1420';
    for (const sx of [x - 9, x + w + 9]) { const d = sx < x ? 1 : -1; ctx.beginPath(); ctx.moveTo(sx, y + 3); ctx.lineTo(sx + d * 12, y + 3); ctx.lineTo(sx + d * 12, y + h + 3); ctx.lineTo(sx, y + h + 3); ctx.lineTo(sx + d * 5, y + h / 2 + 3); ctx.closePath(); ctx.fill(); }
    ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let sx = x - h; sx < x + w + h; sx += 12) { ctx.beginPath(); ctx.moveTo(sx, y + h); ctx.lineTo(sx + 6, y + h); ctx.lineTo(sx + 6 + h, y); ctx.lineTo(sx + h, y); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]); ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5); ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }
  function drawPassTag() {
    const n = progress && progress.passReady;
    if (!n || !signRect) { passTag = null; return; }
    const r = 12, x = signRect.x + signRect.w - 4, y = signRect.y + 2;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const hot = hover === 'passtag';
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.35 * pulse;      // soft halo so it catches the eye
    const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    gl.addColorStop(0, 'rgba(255,214,90,0.9)'); gl.addColorStop(1, 'rgba(255,214,90,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    ctx.globalAlpha = 1;
    const rr = r * (hot ? 1.12 : 1) * (1 + 0.05 * pulse);
    const g = ctx.createLinearGradient(x, y - rr, x, y + rr);
    g.addColorStop(0, '#fff1b0'); g.addColorStop(0.5, '#ffc93a'); g.addColorStop(1, '#c8901c');
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#fff6d6'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#5a3a00'; ctx.font = '800 12px -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(n > 9 ? '9+' : String(n), x, y + 0.5);
    // a little "CLAIM" ribbon under it
    ctx.font = '800 8.5px -apple-system, "Segoe UI", Roboto, sans-serif';
    const lw = ctx.measureText('CLAIM').width + 10;
    ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.roundRect(x - lw / 2, y + rr - 2, lw, 12, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText('CLAIM', x, y + rr + 4.5);
    ctx.restore();
    passTag = { x: x - r - 4, y: y - r - 4, w: r * 2 + 8, h: r * 2 + 18 };
  }

  // ---------------- rare snowflakes to catch (#170) ----------------
  let rareFlake = null, flakeLabel = null;
  function spawnRareFlake() {
    if (!primary || rareFlake || settings.paused) return;
    rareFlake = { x0: rand(W * 0.15, W * 0.85), x: 0, y: -40, ph: rand(0, 6.28), rot: 0, melt: 0, born: t };
    rareFlake.x = rareFlake.x0;
    showTip('flake');
  }
  function updateRareFlake(dt) {
    if (flakeLabel) { flakeLabel.t += dt; if (flakeLabel.t > 1.8) flakeLabel = null; }
    const f = rareFlake;
    if (!f) return;
    f.rot += dt * 0.6;
    if (f.melt > 0) { f.melt += dt; if (f.melt > 2.2) rareFlake = null; return; }
    f.y += 24 * dt;
    f.x = f.x0 + Math.sin((t - f.born) * 0.7 + f.ph) * 46;
    if (Math.random() < dt * 10) fx.push({ k: 'spark', x: f.x + rand(-10, 10), y: f.y + rand(-10, 10), vx: rand(-12, 12), vy: rand(4, 20), g: 10, drag: 1, life: 0, max: rand(0.5, 1), s: rand(2.5, 4.5), c: Math.random() < 0.5 ? [200, 240, 255] : [255, 255, 255] });
    // caught: the pointer just has to touch it
    if (cursor && Math.hypot(cursor.x - f.x, cursor.y - f.y) < 36) {
      for (let k = 0; k < 46; k++) {
        const a = (k / 46) * Math.PI * 2, sp = rand(90, 260);
        fx.push({ k: 'spark', x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 90, drag: 1.4, life: 0, max: rand(0.7, 1.3), s: rand(3, 6), c: [[190, 235, 255], [255, 255, 255], [255, 222, 120]][k % 3] });
      }
      flakeLabel = { x: f.x, y: f.y, t: 0 };
      if (SS && SS.twinkle) SS.twinkle(clamp(f.x / W, 0, 1));
      if (tipNow && tipNow.id === 'flake') tipDone('flake');
      rareFlake = null;
      bridge.send('flake-caught');
      return;
    }
    if (f.y > H - groundAt(f.x) - 14) f.melt = 0.001;      // landed: it melts away
  }
  function drawRareFlake() {
    if (flakeLabel) {
      const a = 1 - Math.max(0, flakeLabel.t - 1.1) / 0.7;
      ctx.save(); ctx.globalAlpha = Math.max(0, a);
      ctx.font = '800 15px -apple-system, "Segoe UI", Roboto, sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,40,80,0.6)'; ctx.fillStyle = '#fff2b8';
      const y = flakeLabel.y - 20 - flakeLabel.t * 26;
      ctx.strokeText('Caught! +200', flakeLabel.x, y); ctx.fillText('Caught! +200', flakeLabel.x, y);
      ctx.restore();
    }
    const f = rareFlake;
    if (!f) return;
    const fade = f.melt > 0 ? Math.max(0, 1 - f.melt / 2.2) : Math.min(1, (t - f.born) * 1.5);
    const size = 23 * (f.melt > 0 ? 1 - 0.4 * f.melt / 2.2 : 1);
    const tw = 0.5 + 0.5 * Math.sin(t * 5 + f.ph);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.globalAlpha = fade * (0.55 + 0.3 * tw);
    const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 2.4);
    gl.addColorStop(0, 'rgba(210,240,255,0.85)'); gl.addColorStop(0.45, 'rgba(150,210,255,0.3)'); gl.addColorStop(1, 'rgba(150,210,255,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, size * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = fade;
    ctx.rotate(f.rot);
    ctx.lineCap = 'round';
    for (const [lw, col] of [[4.5, 'rgba(120,190,255,0.55)'], [2, '#ffffff']]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      for (let i = 0; i < 6; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -size);
        for (const [p, b] of [[0.38, 0.3], [0.66, 0.24]]) { ctx.moveTo(0, -size * p); ctx.lineTo(-size * b, -size * (p + b * 0.8)); ctx.moveTo(0, -size * p); ctx.lineTo(size * b, -size * (p + b * 0.8)); }
        ctx.stroke(); ctx.restore();
      }
    }
    ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(0, 0, 2.6 + tw, 0, Math.PI * 2); ctx.fill();
    // a glint that sweeps across now and then
    ctx.rotate(-f.rot);
    ctx.globalAlpha = fade * Math.max(0, Math.sin(t * 1.7 + f.ph)) ** 6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-size * 1.3, 0); ctx.lineTo(0, -2); ctx.lineTo(size * 1.3, 0); ctx.lineTo(0, 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -size * 1.3); ctx.lineTo(-2, 0); ctx.lineTo(0, size * 1.3); ctx.lineTo(2, 0); ctx.fill();
    ctx.restore();
  }

  // ---------------- multiplayer on screen (3.0) ----------------
  // mailbox by the sign, the mail truck + plane round trip, lobby avatars with chat bubbles,
  // friend news, waves and snowballs, and the "friends online" tag on the sign.
  const MPC = () => window.SnowMP;
  const mp = { state: null, mail: 0, letters: 0, out: 0, queue: [], show: null, bubbles: new Map(), waves: new Map(), toasts: [], balls: [], splats: [], rects: { mailbox: null, online: null, avatars: [] }, mbDoor: 0, mbGlow: 0, flag: 0 };
  const mpOn = () => !!(mp.state && mp.state.status && mp.state.status !== 'off' && MPC() && primary);
  // the mailbox also stands by the sign without Friends while a letter is on its way or waiting to be read
  const mbOn = () => mpOn() || !!(MPC() && primary && (mp.letters > 0 || (mp.show && mp.show.type === 'letter') || mp.queue.some((j) => j.type === 'letter')));
  const hasMail = () => mp.mail > 0 || mp.letters > 0;
  const company = (id) => (MPC().COMPANY[id] || MPC().COMPANIES[0]);
  // Draws `paint` (into the area x, y, w, h) with the sign's hover look: a soft gold glow and a 2px gold rim
  // that follow the drawing's exact outline. Returns whatever `paint` returns.
  let olA = null, olB = null;
  function drawOutlined(paint, x, y, w, h) {
    const pw = Math.ceil(w * dpr), ph = Math.ceil(h * dpr);
    if (!olA) { olA = document.createElement('canvas'); olB = document.createElement('canvas'); }
    for (const c of [olA, olB]) if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const a = olA.getContext('2d'), b = olB.getContext('2d');
    a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, pw, ph);
    a.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
    const out = paint(a);
    // the silhouette, in the sign's hover gold
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, pw, ph);
    b.globalCompositeOperation = 'source-over'; b.drawImage(olA, 0, 0);
    b.globalCompositeOperation = 'source-in'; b.fillStyle = '#ffd75a'; b.fillRect(0, 0, pw, ph);
    b.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.shadowColor = 'rgba(255,215,90,0.95)'; ctx.shadowBlur = 16;          // glow
    ctx.drawImage(olB, x, y, w, h);
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    for (let i = 0; i < 12; i++) { const k = (i / 12) * Math.PI * 2; ctx.drawImage(olB, x + Math.cos(k) * 2, y + Math.sin(k) * 2, w, h); }   // 2px rim
    ctx.drawImage(olA, x, y, w, h);
    ctx.restore();
    return out;
  }
  const mailboxX = () => (signRect ? signRect.x + signRect.w + 58 : 252);
  let mpShowId = 0;
  const TRUCK_SCALE = 1.25, PLANE_SCALE = 1.25;   // mail truck and plane, a bit bigger than the original models
  const TRUCK_SPEED = 170, LOBBY_SHOWN = 5;
  // plows wait for the mail truck; the mail truck waits for the train (and for any plow already out)
  const mpTruckBusy = () => !!(mp.show && mp.show.truck) || mp.queue.some((j) => j.type !== 'home');
  function mpEnqueue(job) { if (mp.queue.length < 12) mp.queue.push(job); }
  function mpStartNext() {
    if (mp.show || !mp.queue.length) return;
    const j = mp.queue[0];
    const needsRoad = j.type === 'send' || j.type === 'deliver' || j.type === 'letter';
    if (needsRoad && (groundVeh || train || pendingTrain || parade)) return;      // wait for the road to clear
    mp.queue.shift();
    mp.show = { ...j, id: ++mpShowId, step: 0, t: 0, truck: null, plane: null, trail: [] };
    if (j.type === 'send') mpStep('truckIn');
    else if (j.type === 'home') mpStep('planeIn');
    else if (j.type === 'deliver') mpStep('planeIn');
    else if (j.type === 'letter') mpStep('truckDeliver');      // just your own van: no plane
  }
  function mpStep(name) {
    const sh = mp.show;
    sh.step = name; sh.t = 0;
    const mb = mailboxX();
    if (name === 'truckIn') sh.truck = { x: -110 * TRUCK_SCALE, dir: 1, target: mb - 40 * TRUCK_SCALE, door: 0, parcel: true, dist: 0, C: company(sh.company) };
    if (name === 'truckBack') { sh.truck.dir = 1; sh.truck.target = W + 160 * TRUCK_SCALE; if (SS && SS.honk) SS.honk(clamp(sh.truck.x / W, 0, 1)); }
    if (name === 'planeOut') sh.plane = { x0: W + 200, x1: -260, y0: H * 0.42, y1: H * 0.16, s0: 0.62 * PLANE_SCALE, s1: 0.55 * PLANE_SCALE, dir: -1, pitch: 0.1, dur: 7.5, gear: 0, C: company(sh.planeCompany || sh.company) };
    if (name === 'planeIn') sh.plane = { x0: -260, x1: W + 200, y0: H * 0.16, y1: H * 0.44, s0: 0.55 * PLANE_SCALE, s1: 0.62 * PLANE_SCALE, dir: 1, pitch: -0.07, dur: 7.5, gear: 1, landing: true, C: company(sh.planeCompany || sh.company) };
    if (name === 'truckDeliver') sh.truck = { x: W + 110 * TRUCK_SCALE, dir: -1, target: mb + 36 * TRUCK_SCALE, door: 0, parcel: true, dist: 0, C: company(sh.planeCompany || sh.mine) };   // the sender's own truck, matching their plane
  }
  function updateMp(dt) {
    if (!mbOn()) { mp.show = null; return; }
    if (!mpOn()) {      // Friends is off: only letters run
      if (mp.show && mp.show.type !== 'letter') mp.show = null;
      if (mp.queue.some((j) => j.type !== 'letter')) mp.queue = mp.queue.filter((j) => j.type === 'letter');
    }
    mpStartNext();
    const sh = mp.show;
    mp.flag += ((mp.out > 0 ? 1 : 0) - mp.flag) * Math.min(1, dt * 4);
    mp.mbGlow += ((hasMail() ? 1 : 0) - mp.mbGlow) * Math.min(1, dt * 3);
    mp.mbDoor = Math.max(0, mp.mbDoor - dt * 0.6);
    if (sh) {
      sh.t += dt;
      const tr = sh.truck;
      if (tr && (sh.step === 'truckIn' || sh.step === 'truckDeliver' || sh.step === 'truckBack' || sh.step === 'truckOut')) {
        const d = tr.target - tr.x, sp = Math.min(TRUCK_SPEED, Math.max(28, Math.abs(d) * 1.4));     // slows down to stop at the mailbox
        const mv = Math.sign(d) * Math.min(Math.abs(d), sp * dt);
        tr.x += mv; tr.dist += Math.abs(mv);
        if (Math.abs(d) < 1.5) {
          if ((sh.step === 'truckIn' || sh.step === 'truckDeliver') && SS && SS.brakes) SS.brakes(clamp(tr.x / W, 0, 1));
          if (sh.step === 'truckIn') mpStep('pickup');
          else if (sh.step === 'truckDeliver') mpStep('dropoff');
          else if (sh.step === 'truckOut') { sh.truck = null; mpStep(sh.type === 'send' ? 'planeOut' : 'done'); }
          else if (sh.step === 'truckBack') { sh.truck = null; mpStep(sh.type === 'letter' ? 'done' : 'planeOut'); }
        }
      }
      if (sh.step === 'pickup') {
        tr.door = clamp(sh.t / 0.5, 0, 1) * (sh.t < 1.6 ? 1 : clamp(1 - (sh.t - 1.6) / 0.4, 0, 1));
        if (sh.t > 0.8 && !sh.took) { sh.took = true; mp.out = Math.max(0, mp.out - 1); tr.parcel = true; if (SS && SS.thump) SS.thump(clamp(mailboxX() / W, 0, 1), 0.3); }
        if (sh.t > 2.1) { tr.door = 0; tr.target = W + 160 * TRUCK_SCALE; mpStep('truckOut'); if (SS && SS.honk) SS.honk(clamp(tr.x / W, 0, 1)); }
      }
      if (sh.step === 'dropoff') {
        tr.door = clamp(sh.t / 0.5, 0, 1) * (sh.t < 1.7 ? 1 : clamp(1 - (sh.t - 1.7) / 0.4, 0, 1));
        if (sh.t > 0.9 && !sh.gave) {
          sh.gave = true; tr.parcel = false; mp.mbDoor = 1.4; sh.dropped = true; showTip('mailbox');
          if (sh.type === 'letter') { mp.letters += 1; bridge.send('letter-dropped', sh.letterId); }
          else { mp.mail = Math.max(mp.mail, 1); if (sh.mailId) bridge.send('mp-dropped', sh.mailId); }   // now it shows in Snow Day too
          if (SS && SS.thump) SS.thump(clamp(mailboxX() / W, 0, 1), 0.3);
        }
        if (sh.t > 2.2) { tr.door = 0; tr.dir = 1; mpStep('truckBack'); }   // turns round and heads back to the plane (or home, after a letter)
      }
      const pl = sh.plane;
      if (pl && (sh.step === 'planeOut' || sh.step === 'planeIn')) {
        const k = clamp(sh.t / pl.dur, 0, 1), e = k * k * (3 - 2 * k);
        pl.x = pl.x0 + (pl.x1 - pl.x0) * k;
        pl.y = pl.y0 + (pl.y1 - pl.y0) * e;
        pl.s = pl.s0 + (pl.s1 - pl.s0) * k;
        if (Math.random() < dt * 14) sh.trail.unshift([pl.x - pl.dir * 120 * pl.s, pl.y + 4 * pl.s]);
        if (sh.trail.length > 14) sh.trail.pop();
        if (k >= 1) {
          sh.plane = null; sh.trail = [];
          if (sh.type === 'deliver' && sh.step === 'planeIn') mpStep('truckDeliver');
          else mpStep('done');
        }
      }
      if (sh.step === 'done') {
        if (sh.type === 'deliver' && sh.mailId) bridge.send('mp-done', sh.mailId);      // the plane has left our screen
        if (sh.type === 'home' && sh.card) mpToast(sh.card.title, sh.card.sub, sh.card.avatar, null);
        mp.show = null;
      }
    }
    // chat bubbles, waves, news cards, snowballs
    for (const [id, b] of mp.bubbles) { b.t += dt; if (b.t > 7) mp.bubbles.delete(id); }
    for (const [id, w] of mp.waves) { w.t += dt; if (w.t > 3) mp.waves.delete(id); }
    for (let i = mp.toasts.length - 1; i >= 0; i--) { const n = mp.toasts[i]; n.t += dt; if (n.t > 6.5) mp.toasts.splice(i, 1); }
    for (let i = mp.balls.length - 1; i >= 0; i--) {
      const b = mp.balls[i]; b.t += dt;
      const k = clamp(b.t / b.dur, 0, 1);
      b.x = b.x0 + (b.x1 - b.x0) * k; b.y = b.y0 + (b.y1 - b.y0) * k - Math.sin(k * Math.PI) * b.arc;
      if (k >= 1) {
        mp.balls.splice(i, 1);
        mp.splats.push({ x: b.x1, y: b.y1, t: 0, from: b.from, seed: Math.random() * 6 });
        for (let q = 0; q < 16; q++) fx.push({ k: 'snow', x: b.x1, y: b.y1, vx: rand(-140, 140), vy: rand(-160, 40), g: 520, life: 0, max: rand(0.4, 0.8), s: rand(2, 4) });
        if (SS && SS.thump) SS.thump(clamp(b.x1 / W, 0, 1), 0.5);
      }
    }
    for (let i = mp.splats.length - 1; i >= 0; i--) { const s2 = mp.splats[i]; s2.t += dt; if (s2.t > 4.5) mp.splats.splice(i, 1); }
  }
  function lobbySpots() {
    const L = mp.state && mp.state.lobby;
    if (!L || !L.code || settings.showLobby === false || settings.focus) return [];
    // one row of up to five beside the mailbox (near the sign, clear of the Dock / taskbar icons in the middle);
    // anyone past five shows as a "+N" circle and their messages arrive as cards
    const x0 = mailboxX() + 74, me = mp.state.me && mp.state.me.id;
    const list = [...L.members].sort((a, b) => (b.id === me) - (a.id === me)).slice(0, LOBBY_SHOWN);
    return list.map((m, i) => { const x = x0 + i * 60; return { m, x, y: H - Math.min(22, groundAt(x)) - 38 }; });
  }
  function drawMp() {
    mp.rects = { mailbox: null, online: null, avatars: [] };
    if (!mbOn()) return;
    const M = MPC(), me = (mp.state && mp.state.me) || { company: mp.myCompany };
    // the mailbox, in your company's colours
    const mb = mailboxX();
    const mbGy = H - Math.min(12, groundAt(mb) * 0.5);
    const mbOpts = { postDown: H - mbGy + 2, flag: mp.flag, mail: hasMail(), door: mp.mbDoor > 0 ? Math.min(1, mp.mbDoor) : 0, glow: hasMail() && hover !== 'mp:mailbox', t };
    if (hover === 'mp:mailbox') mp.rects.mailbox = drawOutlined((g) => M.drawMailbox(g, mb, mbGy, company(me.company), mbOpts), mb - 70, mbGy - 150, 140, H - (mbGy - 150));
    else mp.rects.mailbox = M.drawMailbox(ctx, mb, mbGy, company(me.company), mbOpts);
    if (!mpOn()) return;       // just the mailbox (for letters) when Friends is off
    // lobby avatars sitting in the snow
    for (const sp of lobbySpots()) {
      const w = mp.waves.get(sp.m.id);
      const r = M.drawAvatar(ctx, sp.x, sp.y, 19, sp.m.avatar, { online: true, name: sp.m.id === me.id ? 'You' : sp.m.name, wave: w ? 1 : 0, t, hover: hover === 'mp:avatar' && cursor && Math.hypot(cursor.x - sp.x, cursor.y - sp.y) < 24 });
      mp.rects.avatars.push({ ...r, id: sp.m.id });
    }
    const L = mp.state.lobby, extra = L && L.code && settings.showLobby !== false && !settings.focus ? L.members.length - LOBBY_SHOWN : 0;
    if (extra > 0) {
      const x = mailboxX() + 74 + LOBBY_SHOWN * 60, y = H - Math.min(22, groundAt(x)) - 38;
      ctx.save(); ctx.fillStyle = 'rgba(22,32,54,0.85)'; ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '800 12px -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+' + extra, x, y + 0.5); ctx.restore();
      mp.rects.avatars.push({ x: x - 16, y: y - 16, w: 32, h: 32, id: 'more' });
    }
    // the "friends online" tag above the sign
    if (signRect && mp.state.status === 'online') {
      const y = signRect.y - (shownPresents > 0 ? 58 : 26);
      mp.rects.online = M.drawOnlineTag(ctx, signRect.x + 4, y, mp.state.online || 0, { t, hover: hover === 'mp:online' });
    }
  }
  function drawMpFront() {
    if (!mbOn()) return;
    const M = MPC(), sh = mp.show;
    // the truck drives on the ground
    if (sh && sh.truck) { const tr = sh.truck; M.drawMailTruck(ctx, tr.x, H - Math.min(10, groundAt(clamp(tr.x, 0, W - 1)) * 0.5), tr.C, { dir: tr.dir, dist: tr.dist, door: tr.door, parcel: tr.parcel, letter: sh.type === 'letter', t, scale: TRUCK_SCALE }); }
    if (!mpOn()) return;
    // the plane flies over everything on the ground
    if (sh && sh.plane && sh.plane.x != null) { const pl = sh.plane; M.drawTrail(ctx, sh.trail, pl.s); M.drawPlane(ctx, pl.x, pl.y, pl.s, pl.C, { t, dir: pl.dir, pitch: pl.pitch, gear: pl.gear, landingLight: pl.landing }); }
    // chat bubbles over lobby avatars (stepped up when two would touch)
    let lastRight = -1e9, lift = 0;
    for (const sp of lobbySpots()) {
      const b = mp.bubbles.get(sp.m.id);
      if (!b) continue;
      const a = b.t < 0.2 ? b.t / 0.2 : b.t > 6 ? Math.max(0, 1 - (b.t - 6)) : 1;
      lift = sp.x - 100 < lastRight ? lift + 34 : 0;
      const r = M.drawBubble(ctx, sp.x + 4, sp.y - 24 - lift, b.text, { a, pop: Math.min(1, b.t / 0.18) });
      lastRight = r.x + r.w;
    }
    // snowballs + splats
    for (const s2 of mp.splats) {
      const k = Math.max(0, (s2.t - 2.8) / 1.7);
      M.drawSplat(ctx, s2.x, s2.y, 15, k, s2.seed);
      if (s2.t < 3.5) { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k * 2); ctx.font = '700 11px -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.strokeText(`from ${s2.from}`, s2.x, s2.y + 30); ctx.fillStyle = '#1d2433'; ctx.fillText(`from ${s2.from}`, s2.x, s2.y + 30); ctx.restore(); }
    }
    for (const b of mp.balls) M.drawSnowball(ctx, b.x, b.y, 7);
    // friend news cards, stacked above the lobby
    // stacked above the sign, out of the way of chat bubbles
    const x0 = signRect ? signRect.x : 24, top0 = signRect ? signRect.y - (shownPresents > 0 ? 58 : 26) - 56 : H - 300;
    mp.toasts.forEach((n, i) => {
      const a = n.t < 0.3 ? n.t / 0.3 : n.t > 5.8 ? Math.max(0, 1 - (n.t - 5.8) / 0.7) : 1;
      const y = top0 - i * 54 + (1 - Math.min(1, n.t / 0.3)) * 16;
      M.drawFriendToast(ctx, x0, y, n.title, n.sub, { a, avatar: n.avatar, rarity: n.rarity });
    });
  }
  function avatarSpot(id) { const sp = lobbySpots().find((s2) => s2.m.id === id); return sp ? { x: sp.x, y: sp.y - 10 } : null; }
  function mpToast(title, sub, avatar, rarity) { mp.toasts.unshift({ title, sub, avatar, rarity, t: 0 }); if (mp.toasts.length > 3) mp.toasts.pop(); }
  function onMp(d) {
    if (!d || !primary) return;
    switch (d.k) {
      case 'state': mp.state = { status: d.status, online: d.online, me: d.me, lobby: d.lobby || { code: null, members: [] } }; if (typeof d.mail === 'number') mp.mail = d.mail; break;
      case 'chat': mp.bubbles.set(d.from, { text: d.text, t: 0 }); if (!avatarSpot(d.from)) mpToast(`${d.name} says`, d.text.length > 40 ? d.text.slice(0, 39) + '\u2026' : d.text, d.avatar); break;
      case 'poke': {
        const from = d.from || {};
        if (d.kind === 'wave') { if (avatarSpot(from.id)) mp.waves.set(from.id, { t: 0 }); mpToast(`${from.name} waved at you!`, '\uD83D\uDC4B Wave back from the Friends tab', from.avatar); }
        else {
          const src = avatarSpot(from.id) || { x: Math.random() < 0.5 ? -20 : W + 20, y: H - 60 };
          const x1 = rand(W * 0.25, W * 0.8), y1 = rand(H * 0.2, H * 0.6);
          mp.balls.push({ x0: src.x, y0: src.y, x1, y1, x: src.x, y: src.y, t: 0, dur: 0.95, arc: rand(120, 220), from: from.name || 'a friend' });
        }
        break;
      }
      case 'news': mpToast(`${d.from.name} ${d.text}`, d.kind === 'item' && d.rarity ? `${d.rarity[0].toUpperCase()}${d.rarity.slice(1)}` : d.kind === 'ach' ? 'Achievement' : 'Winter Pass', d.from.avatar, d.rarity); break;
      case 'mail-out': mp.out += 1; mpEnqueue({ type: 'send', company: d.company || (mp.state && mp.state.me && mp.state.me.company) }); break;
      case 'plane-home': mpEnqueue({ type: 'home', company: d.company || (mp.state && mp.state.me && mp.state.me.company), card: d.title ? { title: d.title, sub: d.sub, avatar: d.avatar } : null }); break;
      case 'letters': mp.letters = Math.max(0, Number(d.n) || 0); break;
      case 'letter':     // update notes and news: your own van brings them, no plane
        if (d.company) mp.myCompany = d.company;
        if (!mp.queue.some((j) => j.letterId === d.id) && !(mp.show && mp.show.letterId === d.id)) mpEnqueue({ type: 'letter', letterId: d.id, mine: d.company || (mp.state && mp.state.me && mp.state.me.company) });
        break;
      case 'mail-in':
        if (d.late) { mp.mail = Math.max(mp.mail, 1); break; }
        mpEnqueue({ type: 'deliver', mailId: d.mail.id, planeCompany: d.mail.company, mine: d.myCompany || (mp.state && mp.state.me && mp.state.me.company) });
        break;
    }
  }

  // ---------------- one-time tips (#152) ----------------
  const TIPS = {
    sign: 'This is your sign. Click it to open Snow Day: presents, inventory and settings.',
    radio: 'Drag the radio’s wooden case to move it anywhere. Its keys control Spotify.',
    present: 'A present landed on the sign! Click it to open it with a Candy Cane Crowbar.',
    cocoa: 'Cocoa break! Click the mug to drink it for a boost toward your next crowbar.',
    train: 'The holiday train comes by at the top of every hour, and sometimes drops off a present.',
    bulletin: 'Snow Day FM: the radio flashes a minute before storms, trains and sleighs.',
    flurry: 'Tip: shake your mouse quickly from side to side for a flurry of snow!',
    flake: 'A rare snowflake! Move your pointer onto it to catch it before it lands.',
    pass: 'You have a Winter Pass reward waiting! Click the gold badge to claim it.',
    mailbox: 'You got mail! Click your mailbox to open it.',
  };
  let tipsSeen = {}, tipNow = null, tipQueue = [], tipRects = null;
  function showTip(id) {
    if (!primary || !settings.tips || settings.focus || !TIPS[id] || tipsSeen[id]) return;
    if ((tipNow && tipNow.id === id) || tipQueue.includes(id)) return;
    tipQueue.push(id);
  }
  function tipDone(id) {
    tipsSeen[id] = Date.now();
    bridge.send('tip-seen', id);
    if (tipNow && tipNow.id === id) tipNow = null;
  }
  function tipAnchor(id) {
    if (id === 'sign' && signRect) return { x: signRect.x + signRect.w + 8, y: signRect.y + 20, side: 'right' };
    if (id === 'present' && signRect) return { x: signRect.x + 40, y: signRect.y - 34, side: 'up' };
    if (id === 'cocoa' && cocoaRect) return { x: cocoaRect.x + 15, y: cocoaRect.y - 4, side: 'up' };
    if ((id === 'radio' || id === 'bulletin') && radioRects) return { x: radioRects.body.x + radioRects.body.w / 2, y: radioRects.body.y - 6, side: 'up' };
    if (id === 'train' && train) return { x: clamp(train.lead - 80, 140, W - 140), y: H - 110, side: 'up' };
    if (id === 'flurry' && cursor) return { x: cursor.x, y: cursor.y - 24, side: 'up' };
    if (id === 'flake' && rareFlake) return { x: clamp(rareFlake.x, 140, W - 140), y: rareFlake.y + 34, side: 'down' };
    if (id === 'pass' && passTag) return { x: passTag.x + passTag.w / 2, y: passTag.y - 6, side: 'up' };
    if (id === 'mailbox' && mp.rects.mailbox) return { x: mp.rects.mailbox.x + mp.rects.mailbox.w / 2, y: mp.rects.mailbox.y - 6, side: 'up' };
    return null;
  }
  function updateTips(dt) {
    if (!settings.tips) { tipNow = null; tipQueue = []; return; }
    if (!tipNow && tipQueue.length && t > 4) {
      const id = tipQueue.shift();
      if (!tipsSeen[id]) tipNow = { id, t: 0 };
    }
    if (tipNow) {
      tipNow.t += dt;
      if (tipNow.t > 14) tipDone(tipNow.id);   // shown long enough: never again
    }
  }
  function drawTip() {
    tipRects = null;
    if (!tipNow) return;
    const an = tipAnchor(tipNow.id);
    if (!an) return;
    const text = TIPS[tipNow.id], maxW = 240, pad = 12;
    ctx.save();
    ctx.font = '600 12px -apple-system, "Segoe UI", Roboto, sans-serif';
    const words = text.split(' '), lines = [];
    let line = '';
    for (const w of words) { const tst = line ? line + ' ' + w : w; if (ctx.measureText(tst).width > maxW - pad * 2 && line) { lines.push(line); line = w; } else line = tst; }
    if (line) lines.push(line);
    const bw = maxW, bh = pad * 2 + lines.length * 16 + 26;
    let bx, by;
    if (an.side === 'right') { bx = an.x + 10; by = an.y - bh / 2; } else if (an.side === 'down') { bx = an.x - bw / 2; by = an.y + 10; } else { bx = an.x - bw / 2; by = an.y - bh - 10; }
    bx = clamp(bx, 8, W - bw - 8); by = clamp(by, 8, H - bh - 8);
    const a = Math.min(1, tipNow.t * 4) * Math.min(1, (14 - tipNow.t) * 2);
    ctx.globalAlpha = a;
    ctx.shadowColor = 'rgba(10,20,40,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    // the little tail pointing at the thing
    ctx.beginPath();
    if (an.side === 'right') { const ty = clamp(an.y, by + 12, by + bh - 12); ctx.moveTo(bx, ty - 7); ctx.lineTo(an.x + 2, an.y); ctx.lineTo(bx, ty + 7); }
    else if (an.side === 'down') { const tx = clamp(an.x, bx + 14, bx + bw - 14); ctx.moveTo(tx - 8, by); ctx.lineTo(an.x, an.y + 2); ctx.lineTo(tx + 8, by); }
    else { const tx = clamp(an.x, bx + 14, bx + bw - 14); ctx.moveTo(tx - 8, by + bh); ctx.lineTo(an.x, an.y - 2); ctx.lineTo(tx + 8, by + bh); }
    ctx.fill();
    ctx.fillStyle = '#1d2a3c'; ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, bx + pad, by + pad + i * 16));
    const btn = { x: bx + bw - pad - 64, y: by + bh - pad - 22, w: 64, h: 22 };
    ctx.fillStyle = hover === 'tip' ? '#c21d2a' : '#d4202f';
    ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 11); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 11.5px -apple-system, "Segoe UI", Roboto, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Got it', btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5);
    ctx.fillStyle = '#7a8799'; ctx.textAlign = 'left'; ctx.font = '600 10px -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Snow Day tip', bx + pad, btn.y + btn.h / 2 + 0.5);
    ctx.restore();
    tipRects = { box: { x: bx, y: by, w: bw, h: bh }, btn };
  }

  // ---------------- realistic sounds (#134) ----------------
  let sid = 0;
  function soundPrefs() {
    if (!SS) return;
    SS.setPrefs({
      enabled: !!settings.sounds && !settings.paused, volume: settings.volume == null ? 0.6 : settings.volume,
      wind: settings.soundWind !== false, engines: settings.soundEngines !== false, crunch: settings.soundCrunch !== false, train: settings.soundTrain !== false,
      duck: radio.state === 'playing',
    });
  }
  function updateSounds() {
    if (!primary || !window.SnowAmbience) return;
    if (!SS) { if (!settings.sounds) return; SS = window.SnowAmbience.create(); soundPrefs(); }
    if (!settings.sounds) return;
    const duck = radio.state === 'playing';
    if (duck !== SS._duck) { SS._duck = duck; soundPrefs(); }
    SS.setWind(Math.max(stormLevel(), settings.intensity === 'blizzard' && !settings.focus ? 0.22 : 0));
    const list = [];
    if (groundVeh) { const v = groundVeh; if (!v.sid) v.sid = ++sid; list.push({ id: 'g' + v.sid, type: v.type, x: v.x / W, speed: v.speed, dir: v.dir, load: clamp(v.pushed / 25, 0, 1), screenW: W }); }
    if (ledgeVeh) { const p = ledgeVeh; if (!p.sid) p.sid = ++sid; list.push({ id: 'l' + p.sid, type: p.type === 'kid' ? 'kid' : 'mini', x: p.x / W, speed: p.speed || 60, dir: p.dir, load: 0, screenW: W }); }
    if (parade) parade.list.forEach((v, i) => { const x = (parade.lead - v.off) / W; if (x > -0.4 && x < 1.4) list.push({ id: 'p' + i, type: v.type, x, speed: parade.speed, dir: 1, load: 0, screenW: W }); });
    // mail: the truck's engine, and the plane's propellers
    const msh = mp.show;
    if (msh && msh.truck) { const tr = msh.truck; list.push({ id: 'mt' + msh.id, type: 'truck', x: tr.x / W, speed: TRUCK_SPEED, dir: tr.dir, load: 0, screenW: W }); }
    if (msh && msh.plane && msh.plane.x != null) { const pl = msh.plane; list.push({ id: 'mpl' + msh.id, type: 'plane', x: pl.x / W, speed: Math.abs(pl.x1 - pl.x0) / pl.dur, dir: pl.dir, load: pl.gear ? 0.3 : 0, screenW: W }); }
    SS.vehicles(list);
  }

  // ---------------- holiday train (#125) ----------------
  let train = null, pendingTrain = null, trainHop = null;
  function startTrain(d) {
    if (!primary || !A.drawTrain) return;
    if (groundVeh || parade || (mp.show && mp.show.truck)) { pendingTrain = d; return; }
    const cars = (d && Array.isArray(d.cars) && d.cars.length ? d.cars : ['gifts', 'tree', 'gifts']).filter((c) => c === 'gifts' || c === 'tree').slice(0, 6);
    train = { lead: -10, speed: 92, cars, dist: 0, drop: !!(d && d.drop), counts: d && d.counts, hopped: false, nextChuff: 0, beat: 0, len: A.trainLength(cars), spans: [], skin: palFor('train') };
    if (SS) SS.whistle(0.1, 'long');
  }
  function updateTrain(dt) {
    const tr = train;
    const step = tr.speed * dt;
    tr.lead += step; tr.dist += step;
    // four chuffs per turn of the drive wheels (88 px around)
    if (tr.dist >= tr.nextChuff) {
      tr.nextChuff = tr.dist + 22; tr.beat = (tr.beat + 1) % 4;
      const sx = tr.lead + A.TRAIN_STACK.x, sy = H + A.TRAIN_STACK.y;
      for (let k = 0; k < 2; k++) fx.push({ k: 'smoke', x: sx + rand(-3, 3), y: sy, vx: -rand(20, 45), vy: -rand(40, 70), g: -6, life: 0, max: rand(1.6, 2.4), s: rand(8, 13), steam: true });
      fx.push({ k: 'smoke', x: tr.lead - 28, y: H - 32, vx: rand(10, 40), vy: -rand(5, 20), g: -4, life: 0, max: rand(0.5, 0.8), s: rand(4, 7), steam: true });
      if (SS) SS.chuff(clamp(tr.lead / W, 0, 1), tr.beat === 0);
    }
    if (SS) SS.trainRoll(clamp((tr.lead - tr.len / 2) / W, -0.2, 1.2), tr.dist);
    if (tr.whistle2 == null && tr.lead > W * 0.55) { tr.whistle2 = true; if (SS) SS.whistle(clamp(tr.lead / W, 0, 1), 'short'); }
    // drop a present off a gift car as it passes the sign
    if (tr.drop && !tr.hopped && signRect) {
      const car = tr.spans.find((sp) => sp.kind === 'gifts');
      if (car && (car.x0 + car.x1) / 2 > signRect.x + signRect.w * 0.7) {
        tr.hopped = true;
        bridge.send('present-released', { golden: false });
        const slot = slotFor(false);
        const x0 = (car.x0 + car.x1) / 2, y0 = H - 72, tx = 24 + 8 + slot * 29 + 11, ty = signRect.y - 12, T = 0.95, g = 900;
        trainHop = { x: x0, y: y0, vx: (tx - x0) / T, vy: (ty - y0) / T - 0.5 * g * T, g, t: 0, T, slot, counts: tr.counts };
      }
    }
    if (tr.lead - tr.len > W + 60) { train = null; if (SS) SS.trainRoll(null); }
  }
  function updateTrainHop(dt) {
    const h = trainHop;
    h.t += dt; h.x += h.vx * dt; h.vy += h.g * dt; h.y += h.vy * dt;
    if (h.t >= h.T) {
      trainHop = null;
      if (h.counts) { presentCount = h.counts.n; goldenCount = h.counts.g || 0; }
      shownPresents = presentCount + goldenCount;
      for (let k = 0; k < 24; k++) fx.push({ k: 'spark', x: h.x, y: h.y, vx: rand(-90, 90), vy: -rand(40, 160), g: 260, drag: 1, life: 0, max: rand(0.5, 1), s: rand(3, 6), c: [255, 220, 120] });
      toasts.push({ text: 'The holiday train dropped off a present!', t: 0 });
      if (SS) SS.thump(clamp(h.x / W, 0, 1), 0.5);
    }
  }
  function drawTrain() {
    if (train) train.spans = A.drawTrain(ctx, train.lead, H, { t, skin: train.skin, cars: train.cars, dist: train.dist });
    if (trainHop) A.drawPresent(ctx, trainHop.x - 11, trainHop.y - 11, 22, trainHop.slot % 6, false, t);
  }

  // ---------------- Snow Day FM bulletins (#122) ----------------
  let bulletinNow = null;
  const BULLETINS = {
    storm: 'SNOW DAY FM  \u2022  Blizzard warning! Heavy snow rolling in within the minute  \u2022  Stay cozy!',
    sleigh: 'SNOW DAY FM  \u2022  Sleigh spotted on the radar! Look up in about a minute  \u2022  Ho ho ho!',
    parade: 'SNOW DAY FM  \u2022  The Christmas Eve plow parade starts in one minute!  \u2022  Grab some cocoa!',
    'parade-now': 'SNOW DAY FM  \u2022  Live from the street: the plow parade is rolling by!',
    train: 'SNOW DAY FM  \u2022  All aboard! The holiday train is pulling in on the hour  \u2022  Choo choo!',
    snowday: 'SNOW DAY FM  \u2022  Breaking news: schools are CLOSED! It\u2019s a SNOW DAY!  \u2022  Typing counts double for 10 minutes!',
    ice: 'SNOW DAY FM  \u2022  Ice storm warning! Freezing rain in about a minute  \u2022  The salt trucks are on standby',
  };
  function startBulletin(b) {
    if (!b || !BULLETINS[b.kind]) return;
    bulletinNow = { kind: b.kind, text: BULLETINS[b.kind], until: t + Math.min(120, (b.ms || 60000) / 1000) };
  }

  // ---------------- the radio (Spotify remote) ----------------
  let radio = { state: 'unknown' };
  const radioFx = { needle: 0.3, glow: 0, pressed: null, notes: [], noteT: 0, localVol: 50 };
  let radioRects = null;
  function hashTrack(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 1000) / 1000; }
  function radioText() {
    if (bulletinNow) return bulletinNow.text;
    switch (radio.state) {
      case 'playing': case 'paused': {
        const tr = [radio.track, radio.artist].filter(Boolean).join('  \u2022  ');
        return tr || (radio.state === 'playing' ? 'Spotify' : 'Paused');
      }
      case 'closed': return 'Spotify is closed \u2022 click to open';
      case 'missing': return 'Spotify isn\u2019t installed';
      case 'denied': return 'Spotify access is off \u2022 click to fix';
      case 'needs-permission': return 'Click to connect Spotify';
      case 'unsupported': return 'Radio not available here';
      case 'error': return 'Can\u2019t reach Spotify';
      default: return 'Tuning in\u2026';
    }
  }
  function updateRadio(dt) {
    const f = radioFx;
    const playing = radio.state === 'playing';
    f.glow += ((playing ? 1 : radio.state === 'paused' ? 0.25 : 0) - f.glow) * Math.min(1, dt * 3);
    const target = radio.state === 'unknown' ? 0.5 + Math.sin(t * 1.7) * 0.35 : radio.track ? 0.06 + hashTrack(radio.track + radio.artist) * 0.88 : 0.12;
    f.needle += (target - f.needle) * Math.min(1, dt * 2.5);
    if (f.pressed) { f.pressed.t += dt; if (f.pressed.t > 0.4) f.pressed = null; }
    if (bulletinNow && t > bulletinNow.until) bulletinNow = null;
    if (playing && settings.radio && primary) {
      f.noteT -= dt;
      if (f.noteT <= 0) { f.noteT = rand(0.5, 1.1); f.notes.push({ x: rand(0, 36), y: 0, t: 0, ph: rand(0, 6), kind: Math.random() < 0.4, s: rand(0.7, 1.1) }); }
    }
    for (let i = f.notes.length - 1; i >= 0; i--) { const n = f.notes[i]; n.t += dt; if (n.t > 2.6) f.notes.splice(i, 1); }
  }
  let radioDrag = null;   // { dx, dy, x, gy } while the person drags the radio
  function radioHome() { return { x: Math.max(6, Math.round(signRect.x + signRect.w / 2 - A.RADIO.w / 2)), gy: H }; }
  function radioSpot() {
    if (radioDrag) return { x: radioDrag.x, gy: radioDrag.gy };
    const p = settings.radioPos;
    if (!p) return radioHome();
    return { x: clamp(Math.round(p.x * W), 0, W - A.RADIO.w), gy: clamp(Math.round(p.y * H), A.RADIO.h + 4, H) };
  }
  function endRadioDrag() {
    const d = radioDrag; radioDrag = null;
    if (!d) return;
    const home = radioHome();
    // dropped close to its spot under the sign: snap back there
    if (Math.abs(d.x - home.x) < 40 && Math.abs(d.gy - home.gy) < 40) { settings.radioPos = null; bridge.send('radio-pos', null); return; }
    const gy = d.gy > H - 24 ? H : d.gy;   // close to the bottom: sit on the ground
    settings.radioPos = { x: d.x / W, y: gy / H };
    bridge.send('radio-pos', settings.radioPos);
  }
  function drawRadio() {
    radioRects = null;
    if (!primary || !settings.radio || !signRect || !A.drawRadio) return;
    const spot = radioSpot(), x = spot.x, gy = spot.gy;
    if (radioDrag) { ctx.save(); ctx.globalAlpha = 0.92; }
    const vol = radio.volumeKind === 'spotify' && radio.volume != null ? radio.volume : radioFx.localVol;
    radioRects = A.drawRadio(ctx, x, gy, { t, alert: !!bulletinNow, skin: loadout.radio, state: radio.state, text: radioText(), needle: radioFx.needle, volume: vol, hover: hover && hover.startsWith('radio:') ? hover.slice(6) : null, pressed: radioFx.pressed, glow: radioFx.glow });
    for (const n of radioFx.notes) {
      const a = Math.min(1, n.t * 3) * Math.max(0, 1 - n.t / 2.6);
      A.drawNote(ctx, x + 18 + n.x * 1.2 + Math.sin(n.t * 2.4 + n.ph) * 6, gy - 70 - n.t * 22, n.s, a * 0.9, n.kind);
    }
    if (radioDrag) ctx.restore();
  }
  function radioClick(id) {
    radioFx.pressed = { key: id, t: 0 };
    const st = radio.state;
    if (st === 'denied' || st === 'needs-permission' || st === 'error') return bridge.send('radio-cmd', { cmd: 'connect' });
    if (st === 'closed' || st === 'missing') return bridge.send('radio-cmd', { cmd: 'open' });
    if (id === 'play') { bridge.send('radio-cmd', { cmd: 'playpause' }); radio = { ...radio, state: st === 'playing' ? 'paused' : 'playing' }; }
    else if (id === 'next' || id === 'prev') bridge.send('radio-cmd', { cmd: id });
    else if (id === 'dial' && st !== 'playing' && st !== 'paused') bridge.send('radio-cmd', { cmd: 'open' });
  }
  function radioVolume(dir) {
    if (radio.volumeKind === 'spotify') {
      const v = clamp((radio.volume == null ? 50 : radio.volume) + dir * 10, 0, 100);
      radio = { ...radio, volume: v };
      bridge.send('radio-cmd', { cmd: 'volume', arg: v });
    } else {
      radioFx.localVol = clamp(radioFx.localVol + dir * 4, 0, 100);
      bridge.send('radio-cmd', { cmd: dir > 0 ? 'volup' : 'voldown' });
    }
  }

  function drawSignAndPresents() {
    if (!primary) { signRect = null; presentRects = []; return; }
    const lift = settings.radio && !settings.radioPos && !radioDrag && A.RADIO ? A.SIGN.h + A.RADIO.h + A.RADIO.gap : A.SIGN.lift;   // leave room for the radio under it
    // hovered: the same gold glow and rim, following the whole sign: board, snow and pole
    if (hover === 'sign') signRect = drawOutlined((g) => A.drawSign(g, 24, H, signLines, false, t, progress, lift, loadout.sign), 6, H - lift - 26, A.SIGN.w + 40, lift + 26);
    else signRect = A.drawSign(ctx, 24, H, signLines, false, t, progress, lift, loadout.sign);
    drawPassTag();
    drawSnowDayRibbon();
    presentRects = [];
    const n = Math.min(5, shownPresents);
    const gShown = Math.min(goldenCount, n);
    for (let i = 0; i < n; i++) {
      const x = signRect.x + 8 + i * 29, y = signRect.y - 30;
      const lb = landBounce[i];
      const squash = lb != null ? Math.sin(Math.min(1, lb / 0.9) * Math.PI * 3) * Math.exp(-lb * 4) : 0;
      const hop = hover === 'present' ? Math.abs(Math.sin(t * 8 + i)) * 3 : 0;
      A.drawGift3D(ctx, x + 12, signRect.y - 5 - hop, 23, { style: i < gShown ? 'gold' : i, t, squash: Math.max(0, squash) });
      presentRects.push({ x: x - 3, y: y - 3, w: 30, h: 30 });
    }
    cocoaRect = null;
    if (cocoa) {
      const mx = signRect.x + signRect.w - 20, my = signRect.y - 4;
      const big = hover === 'cocoa' ? 1.0 : 0.85;
      A.drawCocoa(ctx, mx, my, big, t);
      cocoaRect = { x: mx - 14, y: my - 32, w: 30, h: 34 };
    }
    if (shownPresents > 5) {
      ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.arc(signRect.x + signRect.w - 4, signRect.y - 26, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '800 10px -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('+' + (shownPresents - 5), signRect.x + signRect.w - 4, signRect.y - 26); ctx.textAlign = 'left';
    }
    for (const d of drops) {
      // canopy and gift swing together around the canopy
      const cx = d.x + 12, top = d.y + 2, pivotY = top - 56;
      ctx.save(); ctx.translate(cx, pivotY); ctx.rotate(d.angle || 0); ctx.translate(-cx, -pivotY);
      A.drawParachute3D(ctx, cx, top, 54, 0, d.t, d.golden);
      A.drawGift3D(ctx, cx, d.y + 24, 23, { style: d.golden ? 'gold' : (d.slot != null ? d.slot : Math.min(4, shownPresents)), t });
      ctx.restore();
      presentRects.push({ x: d.x - 4, y: d.y - 4, w: 32, h: 32 });
    }
    let ty = signRect.y - (shownPresents ? 44 : 14);
    for (const tst of toasts) {
      const a = clamp(Math.min(tst.t * 3, (4.5 - tst.t) * 2), 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '700 12px -apple-system, "Segoe UI", sans-serif';
      const w = ctx.measureText(tst.text).width + 18;
      const y = ty - tst.t * 6;
      ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(signRect.x, y - 24, w, 22, 11); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a1520'; ctx.textBaseline = 'middle'; ctx.fillText(tst.text, signRect.x + 9, y - 13);
      ctx.globalAlpha = 1;
      ty -= 28;
    }
  }

  // particles -> GPU
  const SPRITE = { soft: 0, crystal: 1, star: 2, rect: 3 };
  function emitParticles() {
    P.begin();
    for (const f of flakes) {
      const L = f.look;
      const sz = f.r * (L.cell ? 4.2 : 3.2) * L.size;
      const a = L.twinkle ? 0.55 + 0.45 * Math.sin(t * 5 + f.ph * 3) : 1;
      P.push(f.x, f.y, sz, sz, L.cell ? f.rot : 0, L.c[0] / 255, L.c[1] / 255, L.c[2] / 255, a, L.cell);
    }
    for (const c of clumps) {
      const sz = c.r * 3.2;
      if (c.ice) P.push(c.x, c.y, sz * 0.6, sz * 1.4, 0, 0.8, 0.92, 1, 0.9, SPRITE.soft);
      else P.push(c.x, c.y, sz, sz, 0, 1, 1, 1, 1, SPRITE.soft);
    }
    for (const p of fx) {
      const life = 1 - p.life / p.max;
      switch (p.k) {
        case 'snow': P.push(p.x, p.y, p.s, p.s, 0, 1, 1, 1, life, SPRITE.soft); break;
        case 'smoke': if (p.steam) P.push(p.x, p.y, p.s, p.s, 0, 0.93, 0.94, 0.97, life * 0.55, SPRITE.soft); else P.push(p.x, p.y, p.s, p.s, 0, 0.45, 0.45, 0.5, life * 0.35, SPRITE.soft); break;
        case 'slush': P.push(p.x, p.y, p.s, p.s, 0, 0.78, 0.8, 0.84, life * 0.8, SPRITE.soft); break;
        case 'salt': if (p.white) P.push(p.x, p.y, p.s, p.s, 0, 0.95, 0.93, 0.88, life, SPRITE.rect); else P.push(p.x, p.y, p.s, p.s, 0, 0.62, 0.5, 0.38, life, SPRITE.rect); break;
        case 'drop': P.push(p.x, p.y, p.s, p.s * 1.5, 0, 0.75, 0.9, 1, 0.9, SPRITE.soft); break;
        case 'spark': P.push(p.x, p.y, p.s * life + 1, p.s * life + 1, 0, p.c[0] / 255, p.c[1] / 255, p.c[2] / 255, life, SPRITE.soft); break;
        case 'confetti': {
          const fade = Math.min(1, (p.max - p.life) * 1.5);
          P.push(p.x, p.y, p.w * Math.abs(Math.cos(p.flip)) + 1, p.h, p.rot, p.c[0] / 255, p.c[1] / 255, p.c[2] / 255, fade, SPRITE.rect);
          break;
        }
        default: break;
      }
    }
    P.flush(W, H);
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    A.drawSky(ctx, W, H, loadout.sky, t, settings.skyIntensity == null ? 1 : settings.skyIntensity, frost.grow);
    if (!(loadout.sky && loadout.sky.corners)) A.drawIdleFrost(ctx, W, H, frost.grow);
    drawLedges();
    drawGround();
    drawSnowman();
    drawSignAndPresents();
    drawRadio();
    drawMp();
    drawVehicles();
    if (parade) drawParade();
    drawTrain();
    drawRain();
    if (settings.lights) A.drawLights(ctx, W, loadout.lights, t);
    if (sleigh) A.drawSleigh(ctx, sleigh.x, sleigh.y, 1, t, 1);
    drawRareFlake();
    drawMpFront();
    if (globeA > 0.01) {
      if (primary) A.drawSnowGlobe(ctx, W, H, t, globeA);
      else { ctx.fillStyle = `rgba(4,8,20,${0.8 * globeA})`; ctx.fillRect(0, 0, W, H); }
      // the frosted corners frame the snow globe instead of hiding under its dimmed background
      ctx.save(); ctx.globalAlpha = globeA; A.drawCornerFrame(ctx, W, H, loadout.sky || {}, t, settings.skyIntensity == null ? 1 : settings.skyIntensity, frost.grow, frost.close); ctx.restore();
    }
    emitParticles();
    drawTip();
  }

  // ---------------- interaction ----------------
  const bridge = window.snowBridge || { on() {}, send() {} };
  function inRect(p, r) { return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  function updateHover() {
    let h = null;
    if (cursor && primary) {
      if (tipRects && inRect(cursor, tipRects.box)) h = 'tip';
      else if (cocoaRect && inRect(cursor, cocoaRect)) h = 'cocoa';
      else if (radioDrag) h = 'radio:drag';
      else if (radioRects && inRect(cursor, radioRects.body)) {
        h = 'radio:body';   // the case itself: press and drag to move the radio
        for (const id of ['prev', 'play', 'next', 'vol', 'dial']) if (inRect(cursor, radioRects[id])) { h = 'radio:' + id; break; }
      }
      else if (mp.rects.online && inRect(cursor, mp.rects.online)) h = 'mp:online';
      else if (mp.rects.mailbox && inRect(cursor, mp.rects.mailbox)) h = 'mp:mailbox';
      else if (mp.rects.avatars.some((r) => inRect(cursor, r))) h = 'mp:avatar';
      else if (passTag && inRect(cursor, passTag)) h = 'passtag';
      else if (icicleAt(cursor)) h = 'icicle';
      else if (presentRects.some((r) => inRect(cursor, r))) h = 'present';
      else if (signRect && inRect(cursor, { x: signRect.x - 4, y: signRect.y - 6, w: signRect.w + 8, h: signRect.h + 10 })) h = 'sign';
    }
    hover = h;
    const want = !!h;
    if (want !== clickable) { clickable = want; bridge.send('set-clickable', want); }
    canvas.style.cursor = h === 'radio:drag' ? 'grabbing' : h === 'radio:body' ? 'grab' : h ? 'pointer' : 'default';
  }
  let cocoaRect = null;
  function drinkCocoa() {
    const x = cocoaRect.x + 15, y = cocoaRect.y + 8;
    cocoa = false; cocoaRect = null;
    for (let k = 0; k < 22; k++) fx.push({ k: 'spark', x, y, vx: rand(-110, 110), vy: -rand(60, 200), g: 160, drag: 1.1, life: 0, max: rand(0.6, 1.2), s: rand(4, 8), c: k % 2 ? [255, 230, 190] : [255, 120, 120] });
    bridge.send('cocoa-drink');
  }
  window.addEventListener('mousedown', (e) => {
    cursor = { x: e.clientX, y: e.clientY };
    updateHover();
    if (hover === 'tip') { if (tipNow) tipDone(tipNow.id); updateHover(); }
    else if (hover && hover.startsWith('mp:')) { bridge.send('mp-click', hover === 'mp:mailbox' ? 'mailbox' : hover === 'mp:online' ? 'online' : 'lobby'); if (hover === 'mp:mailbox' && tipNow && tipNow.id === 'mailbox') tipDone('mailbox'); }
    else if (hover === 'cocoa') drinkCocoa();
    else if (hover === 'radio:body') {
      const sp = radioSpot();
      radioDrag = { dx: cursor.x - sp.x, dy: cursor.y - sp.gy, x: sp.x, gy: sp.gy };
      updateHover();
    }
    else if (hover && hover.startsWith('radio:') && hover !== 'radio:drag') {
      const id = hover.slice(6);
      if (id === 'vol') {
        if (!(radio.state === 'playing' || radio.state === 'paused')) radioClick('vol');
        else radioVolume(cursor.x < radioRects.vol.cx ? -1 : 1);
      } else radioClick(id);
    }
    else if (hover === 'icicle') { const ic = icicleAt(cursor); if (ic) crackIcicle(ic); updateHover(); }
    else if (hover === 'passtag') bridge.send('open-hub', 'pass');
    else if (hover === 'present') bridge.send('open-hub', 'presents');
    else if (hover === 'sign') bridge.send('open-hub', 'home');
  });
  window.addEventListener('mousemove', (e) => {
    cursor = { x: e.clientX, y: e.clientY };
    if (radioDrag) {
      radioDrag.x = clamp(cursor.x - radioDrag.dx, 0, W - A.RADIO.w);
      radioDrag.gy = clamp(cursor.y - radioDrag.dy, A.RADIO.h + 4, H);
    }
  });
  window.addEventListener('mouseup', () => { if (radioDrag) { endRadioDrag(); updateHover(); } });
  window.addEventListener('blur', () => { if (radioDrag) endRadioDrag(); });
  let wheelAcc = 0;
  window.addEventListener('wheel', (e) => {
    if (hover !== 'radio:vol') return;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) >= 40) { radioVolume(wheelAcc < 0 ? 1 : -1); wheelAcc = 0; }
  }, { passive: true });

  // ---------------- loop ----------------
  let last = performance.now();
  const MIN_FRAME = 1 / 62;
  let beatAt = 0, lostAt = 0, lostSent = false;
  function heartbeat(now) {
    if (now - beatAt > 2000) { beatAt = now; bridge.send('alive'); if (clickable) bridge.send('set-clickable', true); }
    if (P.isLost && P.isLost()) {
      if (!lostAt) lostAt = now;
      if (!lostSent && now - lostAt > 1500) { lostSent = true; bridge.send('gl-lost'); }
    } else lostAt = 0;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    heartbeat(now);
    const dt = (now - last) / 1000;
    if (dt < MIN_FRAME) return;
    last = now;
    update(Math.min(dt, 0.1));
    updateHover();
    draw();
  }

  function command(cmd) {
    if (cmd === 'plow') { startGroundVehicle(); forcePlow = true; checkTimer = 0; }
    if (cmd === 'melt') {
      ground.fill(0);
      for (const L of ledgeArr) { L.d.fill(0); L.icicles.length = 0; }
      clumps.length = 0;
      snowman = null;
    }
  }
  function applyLoadout(lo) {
    const prevFlakes = (loadout.flakes || {}).style;
    loadout = { ...defaultLoadout(), ...(lo || {}) };
    if ((loadout.flakes || {}).style !== prevFlakes) for (const f of flakes) f.look = A.flakeLook(loadout.flakes.style, f.r);
  }

  bridge.on('init', (d) => {
    origin = { x: d.bounds.x, y: d.bounds.y };
    primary = !!d.primary;
    if (d.settings) settings = { ...settings, ...d.settings };
    if (d.loadout) applyLoadout(d.loadout);
    if (d.sign) signLines = d.sign;
    if (d.presents != null) { const c = typeof d.presents === 'object' ? d.presents : { n: d.presents, g: 0 }; presentCount = c.n; goldenCount = c.g || 0; shownPresents = presentCount + goldenCount; }
    if (d.progress) progress = d.progress;
    if (d.globe != null) globeTarget = d.globe ? 1 : 0;
    if (d.cocoa != null) cocoa = !!d.cocoa;
    if (d.radio) radio = d.radio;
    if (typeof d.letters === 'number') mp.letters = d.letters;
    if (d.snowDay) beginSnowDay(d.snowDay);
    if (d.tipsSeen) tipsSeen = { ...d.tipsSeen };
    setTimeout(() => bridge.send('diag', { renderer: P.kind }), 500);
    resize();
    rebuildLedges((d.windows && d.windows.list) || []);
    activeId = d.windows ? d.windows.active : null;
  });
  bridge.on('wake', (d) => {
    // after sleep: forget any half-finished press or drag and start clean
    cursor = null; hover = null; clickable = false; radioDrag = null;
    bridge.send('set-clickable', false);
    last = performance.now();
    if (d && d.bounds) { origin = { x: d.bounds.x, y: d.bounds.y }; setTimeout(resize, 50); }
  });
  bridge.on('bounds', (b) => { origin = { x: b.x, y: b.y }; setTimeout(resize, 50); });
  bridge.on('windows', (w) => { activeId = w.active; rebuildLedges(w.list); });
  bridge.on('settings', (s) => { settings = { ...settings, ...s }; soundPrefs(); if (settings.focus) { storm = null; ice = null; rain = []; tipNow = null; tipQueue = []; } });
  bridge.on('radio', (r) => { if (r) radio = r; });
  bridge.on('bulletin', startBulletin);
  bridge.on('parade', startParade);
  bridge.on('train', startTrain);
  bridge.on('loadout', applyLoadout);
  bridge.on('command', command);
  bridge.on('cursor', (c) => { cursor = c; });
  bridge.on('storm', (s) => { storm = { elapsed: 0, duration: s.duration || 180 }; windTimer = 0; });
  function beginSnowDay(until) {
    const was = snowDayOn();
    snowDay = until > Date.now() ? { until } : null;
    if (snowDay && !was) for (let i = 0; i < 40; i++) { const f = newFlake(true); flakes.push(f); }    // a flurry of fat flakes to kick it off
  }
  bridge.on('snowday', (d) => beginSnowDay((d && d.until) || 0));
  function beginIce(duration) {
    ice = { elapsed: 0, duration: duration || 150 }; glazeClearX = -1; groundThaw = false;
    // freezing rain makes every icicle longer (the big ones get heavy and snap off)
    for (const L of ledgeArr) for (const ic of L.icicles) { ic.max = Math.min(58, Math.max(ic.max * rand(1.5, 2.3), ic.max + 10)); ic.w = clamp(2.2 + ic.max * 0.15, 2.5, 10); ic.hold = rand(6, 20); }
  }
  bridge.on('icestorm', (d) => beginIce((d && d.duration) || 150));
  bridge.on('celebrate', celebrate);
  bridge.on('sign', (lines) => { signLines = lines; });
  bridge.on('presents', (c) => {
    c = typeof c === 'object' ? c : { n: c, g: 0 };
    presentCount = c.n; goldenCount = c.g || 0;
    const total = presentCount + goldenCount;
    shownPresents = drops.length ? Math.min(shownPresents, total) : total;
  });
  bridge.on('present-drop', (d) => {
    if (!primary) return;
    const slot = slotFor(!!d.golden);
    drops.push({ x0: 24 + 8 + slot * 29, x: 0, y: -60, t: 0, golden: !!d.golden, counts: d.counts, slot });
    bridge.send('present-released', { golden: !!d.golden });
  });
  bridge.on('sleigh', startSleigh);
  bridge.on('progress', (p) => { progress = p; if (p && p.passReady > 0) showTip('pass'); });
  bridge.on('idle', (s) => { idleSec = Number(s) || 0; });
  bridge.on('rareflake', () => spawnRareFlake());
  bridge.on('mp', (d) => onMp(d));
  bridge.on('globe', (on) => { globeTarget = on ? 1 : 0; });
  bridge.on('cocoa', (on) => { cocoa = !!on; });
  bridge.on('toast', (text) => { if (primary) toasts.push({ text, t: 0 }); });
  window.addEventListener('resize', resize);

  setInterval(() => {
    if (stats.landed || stats.plows || stats.snowmen || stats.deepest || stats.knocked) {
      bridge.send('stats', { ...stats });
      stats.landed = 0; stats.plows = 0; stats.snowmen = 0; stats.deepest = 0; stats.knocked = 0;
    }
  }, 15000);

  // test hooks for previews
  window.__snow = {
    rebuildLedges, command, celebrate, update, draw, emitParticles,
    setSettings: (s) => Object.assign(settings, s), setActive: (id) => { activeId = id; },
    mp: (d) => onMp(d), mpState: () => ({ show: mp.show && { type: mp.show.type, step: mp.show.step, truck: mp.show.truck && { x: mp.show.truck.x, dir: mp.show.truck.dir }, plane: mp.show.plane && mp.show.plane.x != null ? { x: mp.show.plane.x, y: mp.show.plane.y, s: mp.show.plane.s, dir: mp.show.plane.dir } : null }, queue: mp.queue.length, mail: mp.mail, letters: mp.letters, out: mp.out, flag: mp.flag, balls: mp.balls.length, splats: mp.splats.length, toasts: mp.toasts.length, rects: mp.rects }), startGround: () => startGroundVehicle(), groundVeh: () => groundVeh, startTrainNow: (d) => startTrain(d), trainNow: () => !!train, pendingTrain: () => !!pendingTrain,
    rareFlake: () => { spawnRareFlake(); return rareFlake; }, rareFlakeState: () => rareFlake, setIdle: (n) => { idleSec = n; }, frost: () => frost.grow, frostClose: (v) => { if (v != null) frost.close = v; return frost.close; }, passTag: () => passTag, setProgress: (p) => { progress = p; },
    snowDay: (ms) => beginSnowDay(Date.now() + (ms || 600000)), iceStorm: (d) => beginIce(d || 150), iceState: () => ({ ice: !!ice, level: iceLevel(), glazeGround, glazeLedge, glazeClearX, rain: rain.length, convoy: !!(parade && parade.convoy), icicles: ledgeArr.reduce((n, L) => n + L.icicles.length, 0) }), crackAt: (p) => { const h = icicleAt(p); if (h) crackIcicle(h); return !!h; }, icicleSpot: () => { for (const L of ledgeArr) for (const ic of L.icicles) if (L.vis[ic.c] && ic.len >= 6) return { x: L.x0 + ic.c * BIN + BIN / 2, y: iceTop(L, ic.c) + ic.len / 2 }; return null; },
    fillLedges: (v) => { for (const L of ledgeArr) for (let c = 0; c < L.n; c++) if (L.vis[c]) L.d[c] = v * (0.8 + 0.4 * Math.random()); },
    setCursor: (c) => { cursor = c; }, storm: (d) => { storm = { elapsed: 0, duration: d }; }, targetFlakes: () => targetFlakes(), plowCount: () => stats.plows, fillGround: (v) => { for (let c = 0; c < ground.length; c++) ground[c] = v; }, groundVehNow: () => !!groundVeh,
    setPrimary: (p) => { primary = p; }, setPresents: (n) => { presentCount = n; shownPresents = n; },
    drop: (golden) => { drops.push({ slot: slotFor(golden), x0: 24 + 8 + slotFor(golden) * 29, x: 0, y: -60, t: 0, golden, counts: { n: presentCount + (golden ? 0 : 1), g: goldenCount + (golden ? 1 : 0) } }); },
    sleigh: (drop) => startSleigh({ drop, counts: { n: presentCount + 1, g: goldenCount } }), globe: (on) => { globeTarget = on ? 1 : 0; globeA = on ? 1 : 0; },
    setProgress: (p) => { progress = p; }, setCocoa: (on) => { cocoa = on; }, setGolden: (g) => { goldenCount = g; shownPresents = presentCount + g; },
    toast: (s) => toasts.push({ text: s, t: 0 }), setLoadout: applyLoadout, setSign: (l) => { signLines = l; },
    state: () => ({ ground, ledges, groundVeh, ledgeVeh, flakes, snowman, fx, fallingIce, pendingReturn, renderer: P.kind }),
    buildSnowman: () => { snowmanTimer = 0; },
    icicles: (len) => { for (const L of ledgeArr) { L.icicles.length = 0; for (let c = 3; c < L.n - 3; c += 9) if (L.vis[c]) { const ic = newIcicle(c); if (len) { ic.max = len; ic.w = clamp(2.2 + len * 0.15, 2.5, 10); } ic.len = ic.max; ic.hold = rand(0.3, 2); L.d[c] = Math.max(L.d[c], 8); L.icicles.push(ic); } } },
    parade: (d) => startParade(d), train: (d) => startTrain(d), trainState: () => train, paradeState: () => parade, bulletin: startBulletin, radioSpot: () => radioSpot(),
    tips: () => ({ now: tipNow, queue: tipQueue.slice(), seen: tipsSeen }), tipRects: () => tipRects, flurry: (x, y) => flurry(x, y), shakeState: () => shake,
    hover: () => hover, setRadio: (r) => { radio = r; }, radioRects: () => radioRects, cocoaRect: () => cocoaRect, cvel: () => ({ ...cvel }), lit: () => [...garlandSet()],
    forceSnowman: (x) => { snowman = { x, build: 1, age: 0, tilt: 0, fallDir: 1, falling: false, melting: false, melt: 0 }; }, startVehicle: (type, dir) => { settings.vehicles = type; startGroundVehicle(); if (dir) { groundVeh.dir = dir; groundVeh.x = dir > 0 ? -40 : W + 40; } },
  };

  resize();
  for (let i = 0; i < targetFlakes(); i++) flakes.push(newFlake(true));
  requestAnimationFrame(frame);
})();
