// Extra scenery: the parade banner (#117).
(function (root) {
  'use strict';
  const A = root.SnowArt || (root.SnowArt = {});

  // banner carried at the front of the parade
  function drawParadeBanner(ctx, x, y, t) {
    ctx.save();
    const w = 168, h = 26, sway = Math.sin(t * 2.2) * 2;
    ctx.strokeStyle = '#5a3a20'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y + h); ctx.lineTo(x - w / 2, y + h + 26); ctx.moveTo(x + w / 2, y + h); ctx.lineTo(x + w / 2, y + h + 26); ctx.stroke();
    ctx.fillStyle = '#c8202c';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y + sway * 0.3);
    ctx.quadraticCurveTo(x, y + 6 + sway, x + w / 2, y - sway * 0.3);
    ctx.lineTo(x + w / 2, y + h - sway * 0.3);
    ctx.quadraticCurveTo(x, y + h + 6 + sway, x - w / 2, y + h + sway * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#fff8e6'; ctx.font = '800 12px -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Christmas Eve Parade', x, y + h / 2 + 3 + sway * 0.6);
    ctx.restore();
  }


  // ---------------- holiday train (#125) ----------------
  // Moves to the right. `lead` is the x of the cowcatcher's tip, gy the ground line.
  const TRAIN_DEFAULT = { body: '#1d2026', trim: '#c8202c', cab: '#c8202c', roof: '#26282e', caboose: '#c8202c', brass: '#e0b04a', wheel: '#c8202c' };
  const T2 = Math.PI * 2;
  const LEN = { engine: 150, tender: 70, gifts: 84, tree: 84, caboose: 66 };
  function hexA(c, k) { const n = parseInt(c.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`; }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function wheel(ctx, cx, cy, r, ang, k, big) {
    ctx.fillStyle = '#18191d'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, T2); ctx.fill();          // tire
    ctx.fillStyle = k.wheel; ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, T2); ctx.fill();        // rim
    ctx.strokeStyle = hexA(k.wheel, -0.35); ctx.lineWidth = big ? 1.8 : 1.2;
    const n = big ? 10 : 6;
    for (let i = 0; i < n; i++) { const a = ang + (i / n) * T2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 2.5, cy + Math.sin(a) * 2.5); ctx.lineTo(cx + Math.cos(a) * (r - 2.5), cy + Math.sin(a) * (r - 2.5)); ctx.stroke(); }
    ctx.fillStyle = k.brass; ctx.beginPath(); ctx.arc(cx, cy, big ? 3.2 : 2.2, 0, T2); ctx.fill();
    if (big) { ctx.fillStyle = hexA(k.wheel, -0.3); ctx.beginPath(); ctx.arc(cx + Math.cos(ang + 2.4) * r * 0.45, cy + Math.sin(ang + 2.4) * r * 0.45, r * 0.32, 0, T2); ctx.fill(); }  // counterweight
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(cx, cy, r - 1, Math.PI * 1.1, Math.PI * 1.6); ctx.lineTo(cx, cy); ctx.fill();
  }
  // a soft snow cap that rounds over both edges and hangs a little past them, like the snow on the sign
  function snowCap(ctx, x0, x1, y) {
    const w = x1 - x0, o = Math.min(3, w * 0.1), sh = Math.min(5, w * 0.18);
    const n = Math.max(1, Math.round((w - sh * 2) / 13));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x0 - o, y + 2.6);
    ctx.quadraticCurveTo(x0 - o - 0.6, y - 2.8, x0 + sh, y - 3.6);                       // rounded left shoulder
    for (let i = 0; i < n; i++) {
      const a = x0 + sh + ((w - sh * 2) * i) / n, b = x0 + sh + ((w - sh * 2) * (i + 1)) / n;
      ctx.quadraticCurveTo((a + b) / 2, y - 5 - (i % 2) * 1.1, b, y - 3.6);
    }
    ctx.quadraticCurveTo(x1 + o + 0.6, y - 2.8, x1 + o, y + 2.6);                         // rounded right shoulder
    ctx.quadraticCurveTo((x0 + x1) / 2, y + 4.2, x0 - o, y + 2.6);                        // soft underside
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(170,200,235,0.55)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x0 - o + 1, y + 2.4); ctx.quadraticCurveTo((x0 + x1) / 2, y + 3.9, x1 + o - 1, y + 2.4); ctx.stroke();
  }
  function patternOn(ctx, k, x, y, w, h, t) {
    if (!k.pattern) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (k.pattern === 'candy') {
      ctx.fillStyle = k.trim;
      for (let i = -h; i < w + h; i += 12) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 5, y + h); ctx.lineTo(x + i + 5 + h, y); ctx.lineTo(x + i + h, y); ctx.closePath(); ctx.fill(); }
    } else if (k.pattern === 'frost') {
      ctx.strokeStyle = 'rgba(120,190,240,0.7)'; ctx.lineWidth = 0.8;
      for (let i = 0; i < 6; i++) { const cx = x + 10 + ((i * 29) % (w - 16)), cy = y + 6 + ((i * 13) % Math.max(4, h - 10)); for (let q = 0; q < 3; q++) { const a = (q / 3) * Math.PI; ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * 4, cy - Math.sin(a) * 4); ctx.lineTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4); ctx.stroke(); } }
    } else if (k.pattern === 'gold') {
      const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(255,255,230,0)'); g.addColorStop(0.5, 'rgba(255,255,230,0.35)'); g.addColorStop(1, 'rgba(255,255,230,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      for (let i = 0; i < 3; i++) { const a = 0.5 + 0.5 * Math.sin(t * 3 + i * 2); ctx.fillStyle = `rgba(255,255,235,${a})`; ctx.beginPath(); ctx.arc(x + ((i * 47 + t * 25) % w), y + 4 + ((i * 11) % Math.max(2, h - 6)), 1.4 * a + 0.3, 0, T2); ctx.fill(); }
    } else if (k.pattern === 'stars') {
      ctx.fillStyle = k.brass;
      for (let i = 0; i < 8; i++) { const a = 0.5 + 0.5 * Math.sin(t * 2.5 + i); ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x + ((i * 31) % w), y + 3 + ((i * 17) % Math.max(2, h - 5)), 1.3, 0, T2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawEngine(ctx, x0, gy, k, dist, t) {
    // x0 = back of the cab; the engine runs to x0 + 150
    const X = (v) => x0 + v, Y = (v) => gy + v;
    const ang = dist / 14;
    // frame
    ctx.fillStyle = hexA(k.trim, -0.25); ctx.fillRect(X(2), Y(-27), 132, 8);
    // drive wheels + rods
    const drivers = [42, 74, 106];
    for (const cx of drivers) wheel(ctx, X(cx), Y(-14), 14, ang, k, true);
    wheel(ctx, X(130), Y(-8), 8, dist / 8, k, false);
    wheel(ctx, X(14), Y(-8), 8, dist / 8, k, false);
    const pin = (cx) => [X(cx) + Math.cos(ang) * 7, Y(-14) + Math.sin(ang) * 7];
    const p0 = pin(drivers[0]), p2 = pin(drivers[2]);
    ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();      // side rod
    ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(p2[0], p2[1]); ctx.lineTo(X(122), Y(-24)); ctx.stroke();   // main rod to the cylinder
    // cylinder
    const cg = ctx.createLinearGradient(0, Y(-34), 0, Y(-18)); cg.addColorStop(0, hexA(k.body, 0.25)); cg.addColorStop(1, hexA(k.body, -0.2));
    ctx.fillStyle = cg; rrect(ctx, X(112), Y(-34), 24, 14, 4); ctx.fill();
    ctx.fillStyle = k.brass; ctx.fillRect(X(114), Y(-34), 2, 14); ctx.fillRect(X(132), Y(-34), 2, 14);
    // cowcatcher
    ctx.fillStyle = k.trim;
    ctx.beginPath(); ctx.moveTo(X(132), Y(-26)); ctx.lineTo(X(150), Y(-2)); ctx.lineTo(X(130), Y(-2)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = hexA(k.trim, -0.35); ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(X(132 + i * 3.5), Y(-26 + i * 4.6)); ctx.lineTo(X(131 + i * 3.5), Y(-2)); ctx.stroke(); }
    // boiler
    const bg = ctx.createLinearGradient(0, Y(-64), 0, Y(-28));
    bg.addColorStop(0, hexA(k.body, 0.35)); bg.addColorStop(0.35, k.body); bg.addColorStop(1, hexA(k.body, -0.35));
    ctx.fillStyle = bg; rrect(ctx, X(44), Y(-64), 92, 36, [4, 16, 16, 4]); ctx.fill();
    patternOn(ctx, k, X(44), Y(-64), 78, 36, t);
    ctx.fillStyle = k.brass;
    for (const bx of [58, 80, 102]) ctx.fillRect(X(bx), Y(-64), 2.4, 36);
    // smokebox + door
    ctx.fillStyle = hexA(k.body, -0.45); rrect(ctx, X(122), Y(-64), 14, 36, [0, 16, 16, 0]); ctx.fill();
    ctx.fillStyle = hexA(k.body, -0.2); ctx.beginPath(); ctx.ellipse(X(136), Y(-46), 4, 15, 0, 0, T2); ctx.fill();
    ctx.fillStyle = k.brass; ctx.beginPath(); ctx.arc(X(138), Y(-46), 2, 0, T2); ctx.fill();
    // handrail
    ctx.strokeStyle = k.brass; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(48), Y(-50)); ctx.lineTo(X(124), Y(-50)); ctx.stroke();
    // domes, bell, stack
    const dome = (cx, w, h) => { const g = ctx.createLinearGradient(X(cx - w / 2), 0, X(cx + w / 2), 0); g.addColorStop(0, hexA(k.brass, 0.3)); g.addColorStop(1, hexA(k.brass, -0.3)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X(cx - w / 2 - 2), Y(-63)); ctx.quadraticCurveTo(X(cx - w / 2), Y(-63 - h), X(cx), Y(-63 - h)); ctx.quadraticCurveTo(X(cx + w / 2), Y(-63 - h), X(cx + w / 2 + 2), Y(-63)); ctx.closePath(); ctx.fill(); };
    dome(70, 12, 9); dome(96, 14, 12);
    ctx.fillStyle = k.brass; ctx.beginPath(); ctx.moveTo(X(108), Y(-64)); ctx.lineTo(X(110), Y(-70)); ctx.quadraticCurveTo(X(113), Y(-76), X(116), Y(-70)); ctx.lineTo(X(118), Y(-64)); ctx.closePath(); ctx.fill();
    const sg = ctx.createLinearGradient(X(116), 0, X(134), 0); sg.addColorStop(0, hexA(k.body, 0.2)); sg.addColorStop(1, hexA(k.body, -0.4));
    ctx.fillStyle = sg;
    ctx.beginPath();   // balloon stack
    ctx.moveTo(X(121), Y(-63)); ctx.lineTo(X(122), Y(-76)); ctx.quadraticCurveTo(X(114), Y(-84), X(115), Y(-93));
    ctx.lineTo(X(135), Y(-93)); ctx.quadraticCurveTo(X(136), Y(-84), X(128), Y(-76)); ctx.lineTo(X(129), Y(-63)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = k.brass; ctx.fillRect(X(114), Y(-95), 22, 3);
    snowCap(ctx, X(115), X(135), Y(-95));
    // headlamp with a beam
    ctx.fillStyle = hexA(k.body, -0.2); rrect(ctx, X(126), Y(-78), 12, 12, 2); ctx.fill();
    ctx.fillStyle = k.brass; ctx.fillRect(X(125), Y(-80), 14, 2.5);
    const lg = ctx.createRadialGradient(X(138), Y(-72), 1, X(138), Y(-72), 8); lg.addColorStop(0, '#fffbe0'); lg.addColorStop(1, '#ffc24a');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(X(138), Y(-72), 4.5, 0, T2); ctx.fill();
    const beam = ctx.createLinearGradient(X(140), 0, X(230), 0); beam.addColorStop(0, 'rgba(255,240,190,0.35)'); beam.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(X(140), Y(-75)); ctx.lineTo(X(230), Y(-92)); ctx.lineTo(X(230), Y(-50)); ctx.lineTo(X(140), Y(-69)); ctx.closePath(); ctx.fill();
    // cab
    const cbg = ctx.createLinearGradient(X(0), 0, X(46), 0); cbg.addColorStop(0, hexA(k.cab, -0.15)); cbg.addColorStop(0.5, k.cab); cbg.addColorStop(1, hexA(k.cab, -0.25));
    ctx.fillStyle = cbg; ctx.fillRect(X(2), Y(-80), 44, 54);
    patternOn(ctx, k, X(2), Y(-80), 44, 54, t);
    ctx.fillStyle = k.roof; ctx.beginPath(); ctx.moveTo(X(-4), Y(-80)); ctx.quadraticCurveTo(X(24), Y(-90), X(52), Y(-80)); ctx.lineTo(X(52), Y(-78)); ctx.lineTo(X(-4), Y(-78)); ctx.closePath(); ctx.fill();
    snowCap(ctx, X(-3), X(51), Y(-85));
    const wg = ctx.createLinearGradient(0, Y(-72), 0, Y(-52)); wg.addColorStop(0, '#ffe39a'); wg.addColorStop(1, '#ffb347');
    ctx.fillStyle = wg; rrect(ctx, X(12), Y(-72), 24, 20, 3); ctx.fill();
    ctx.strokeStyle = k.brass; ctx.lineWidth = 1.5; rrect(ctx, X(12), Y(-72), 24, 20, 3); ctx.stroke();
    // the engineer, in a cap
    ctx.fillStyle = '#2a2f3a'; ctx.beginPath(); ctx.arc(X(26), Y(-60), 4.5, 0, T2); ctx.fill(); ctx.fillRect(X(21), Y(-57), 10, 6);
    ctx.fillStyle = '#3b5c9a'; ctx.fillRect(X(21.5), Y(-66), 9, 3); ctx.fillRect(X(29), Y(-64.5), 3.5, 1.5);
    ctx.fillStyle = k.brass; ctx.fillRect(X(2), Y(-30), 44, 3);
    // a wreath on the smokebox
    ctx.strokeStyle = '#2e7d4f'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(X(130), Y(-46), 6.5, 0, T2); ctx.stroke();
    ctx.fillStyle = '#d4202f'; for (let i = 0; i < 4; i++) { const a = i * 1.6; ctx.beginPath(); ctx.arc(X(130) + Math.cos(a) * 6.5, Y(-46) + Math.sin(a) * 6.5, 1.3, 0, T2); ctx.fill(); }
  }

  function flatcar(ctx, x0, w, gy, k, dist) {
    ctx.fillStyle = hexA(k.trim, -0.3); ctx.fillRect(x0 + 2, gy - 24, w - 4, 8);
    ctx.fillStyle = k.trim; ctx.fillRect(x0 + 2, gy - 26, w - 4, 3);
    for (const cx of [14, 30, w - 30, w - 14]) wheel(ctx, x0 + cx, gy - 8, 8, dist / 8, k, false);
  }
  function drawGiftsCar(ctx, x0, gy, k, dist, t, seed) {
    const w = LEN.gifts;
    flatcar(ctx, x0, w, gy, k, dist);
    const A2 = root.SnowArt;
    // a little stack of wrapped presents
    const boxes = [[16, 26, 0], [42, 30, 2], [68, 22, 4], [30, 18, 3], [56, 16, 1]];
    for (let i = 0; i < boxes.length; i++) {
      const [cx, size, st] = boxes[i];
      const base = i >= 3 ? gy - 26 - (i === 3 ? 26 : 30) + 2 : gy - 26;
      if (A2 && A2.drawPresent) A2.drawPresent(ctx, x0 + cx - size / 2, base - size, size, (st + seed) % 6, false, t);
    }
  }
  function drawTreeCar(ctx, x0, gy, k, dist, t) {
    const w = LEN.tree;
    flatcar(ctx, x0, w, gy, k, dist);
    const cx = x0 + w / 2, base = gy - 26;
    const tg = ctx.createLinearGradient(cx - 3, 0, cx + 3, 0); tg.addColorStop(0, '#3c220f'); tg.addColorStop(0.45, '#7a4a24'); tg.addColorStop(1, '#3a200e');
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(cx - 2.2, base - 26); ctx.lineTo(cx + 2.2, base - 26); ctx.lineTo(cx + 3, base - 10); ctx.lineTo(cx - 3, base - 10); ctx.closePath(); ctx.fill();
    // a red stand with a gold band
    const sg = ctx.createLinearGradient(cx - 10, 0, cx + 10, 0); sg.addColorStop(0, '#8e1620'); sg.addColorStop(0.45, '#e0313d'); sg.addColorStop(1, '#7a121b');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(cx - 9, base - 11); ctx.lineTo(cx + 9, base - 11); ctx.lineTo(cx + 7, base); ctx.lineTo(cx - 7, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c25a'; ctx.fillRect(cx - 8.6, base - 8, 17.2, 2);
    // four fluffy tiers, widest at the bottom, each with a scalloped hem and snow on top
    const tiers = [];
    for (let i = 0; i < 4; i++) tiers.push({ yt: base - 80 + i * 15.5, yb: base - 52 + i * 11, hw: 10 + i * 8.5 });
    for (let i = tiers.length - 1; i >= 0; i--) {
      const { yt, yb, hw } = tiers[i], n = 3 + i;
      const g = ctx.createLinearGradient(cx - hw, yt, cx + hw, yb);
      g.addColorStop(0, '#3fa066'); g.addColorStop(0.5, '#23764a'); g.addColorStop(1, '#14502f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(cx, yt);
      ctx.quadraticCurveTo(cx + hw * 0.45, yt + (yb - yt) * 0.45, cx + hw, yb - 1);
      for (let j = 0; j < n; j++) {                                           // scalloped hem
        const a = cx + hw - (2 * hw * j) / n, b = cx + hw - (2 * hw * (j + 1)) / n;
        ctx.quadraticCurveTo((a + b) / 2, yb + 4.5, b, yb - 1);
      }
      ctx.quadraticCurveTo(cx - hw * 0.45, yt + (yb - yt) * 0.45, cx, yt);
      ctx.closePath(); ctx.fill();
      // shadow under the hem onto the tier below
      ctx.strokeStyle = 'rgba(8,40,22,0.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); for (let j = 0; j < n; j++) { const a = cx + hw - (2 * hw * j) / n, b = cx + hw - (2 * hw * (j + 1)) / n; if (j === 0) ctx.moveTo(a, yb - 1); ctx.quadraticCurveTo((a + b) / 2, yb + 4.5, b, yb - 1); } ctx.stroke();
      // snow resting on the left (lit) side of the tier and on the hem tips
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(cx - 0.5, yt + 1.5);
      ctx.quadraticCurveTo(cx - hw * 0.35, yt + (yb - yt) * 0.38, cx - hw * 0.72, yb - 4);
      ctx.quadraticCurveTo(cx - hw * 0.6, yb - 1, cx - hw * 0.45, yb - 3.2);
      ctx.quadraticCurveTo(cx - hw * 0.15, yt + (yb - yt) * 0.5, cx + hw * 0.12, yt + (yb - yt) * 0.32);
      ctx.quadraticCurveTo(cx + 1.5, yt + 4, cx - 0.5, yt + 1.5); ctx.closePath(); ctx.fill();
      for (let j = 0; j < n; j += 2) { const a = cx + hw - (2 * hw * j) / n, b = cx + hw - (2 * hw * (j + 1)) / n; ctx.beginPath(); ctx.ellipse((a + b) / 2, yb + 1.6, Math.abs(a - b) * 0.22, 1.4, 0, 0, T2); ctx.fill(); }
    }
    // gold tinsel swags
    ctx.strokeStyle = '#f2cf63'; ctx.lineWidth = 1.3; ctx.setLineDash([1.6, 1.4]);
    for (let i = 1; i < 4; i++) {
      const { yt, yb, hw } = tiers[i], y = yt + (yb - yt) * 0.55, half = hw * 0.62;
      ctx.beginPath(); ctx.moveTo(cx - half, y - 3); ctx.quadraticCurveTo(cx, y + 5, cx + half, y - 1); ctx.stroke();
    }
    ctx.setLineDash([]);
    // ornaments with a shine
    const orn = [[-14, -27, '#e0313d'], [12, -30, '#3f8cff'], [-4, -40, '#f2cf63'], [19, -23, '#f2cf63'], [-21, -23, '#a45cff'], [6, -50, '#e0313d'], [3, -25, '#e0313d']];
    for (const [ox, oy, c] of orn) {
      const x = cx + ox, y = base + oy;
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, T2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x - 0.9, y - 0.9, 0.9, 0, T2); ctx.fill();
    }
    // a string of little bulbs along each tinsel swag, twinkling
    const cols = ['#ff4a4a', '#ffd23f', '#4fa8ff', '#ff7fdc', '#6dff94'];
    let bi = 0;
    for (let i = 1; i < 4; i++) {
      const { yt, yb, hw } = tiers[i], y = yt + (yb - yt) * 0.55, half = hw * 0.62;
      const nb = 3 + i;
      for (let j = 0; j < nb; j++, bi++) {
        const u = (j + 0.5) / nb, x = cx - half + u * half * 2;
        const by2 = (1 - u) * (1 - u) * (y - 3) + 2 * u * (1 - u) * (y + 5) + u * u * (y - 1) + 1.6;   // on the swag
        const on = 0.55 + 0.45 * Math.sin(t * 2.6 + bi * 2.1), c = cols[bi % cols.length];
        ctx.globalAlpha = 0.28 * on; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, by2, 2.8, 0, T2); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, by2, 1.25, 1.6, 0, 0, T2); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * on})`; ctx.beginPath(); ctx.arc(x - 0.35, by2 - 0.45, 0.55, 0, T2); ctx.fill();
      }
    }
    // a glowing star on top
    const sy = base - 83, pulse = 0.85 + 0.15 * Math.sin(t * 2.5);
    const glow = ctx.createRadialGradient(cx, sy, 1, cx, sy, 14); glow.addColorStop(0, `rgba(255,230,120,${0.55 * pulse})`); glow.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, sy, 14, 0, T2); ctx.fill();
    const stg = ctx.createLinearGradient(cx - 6, sy - 6, cx + 6, sy + 6); stg.addColorStop(0, '#fff6c2'); stg.addColorStop(0.5, '#ffd23f'); stg.addColorStop(1, '#e09a12');
    ctx.fillStyle = stg; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const rr2 = i % 2 ? 2.7 : 6.4, a = -Math.PI / 2 + (i / 10) * T2; ctx.lineTo(cx + Math.cos(a) * rr2, sy + Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fill();
  }
  function drawTender(ctx, x0, gy, k, dist, t) {
    const w = LEN.tender;
    for (const cx of [12, 26, w - 26, w - 12]) wheel(ctx, x0 + cx, gy - 8, 8, dist / 8, k, false);
    const g = ctx.createLinearGradient(0, gy - 50, 0, gy - 16); g.addColorStop(0, hexA(k.body, 0.25)); g.addColorStop(1, hexA(k.body, -0.3));
    ctx.fillStyle = g; rrect(ctx, x0 + 2, gy - 50, w - 4, 34, 3); ctx.fill();
    patternOn(ctx, k, x0 + 2, gy - 50, w - 4, 34, t);
    ctx.fillStyle = k.brass; ctx.fillRect(x0 + 2, gy - 50, w - 4, 2.5); ctx.fillRect(x0 + 2, gy - 22, w - 4, 2);
    // coal heap with snow
    ctx.fillStyle = '#16171a';
    ctx.beginPath(); ctx.moveTo(x0 + 6, gy - 50);
    for (let i = 0; i <= 8; i++) ctx.lineTo(x0 + 6 + i * ((w - 12) / 8), gy - 54 - Math.sin(i * 1.3) * 3 - (i > 2 && i < 6 ? 4 : 0));
    ctx.lineTo(x0 + w - 6, gy - 50); ctx.closePath(); ctx.fill();
    snowCap(ctx, x0 + 14, x0 + w - 16, gy - 57);
    if (k.name) { ctx.fillStyle = k.brass; ctx.font = '800 8px -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(k.name, x0 + w / 2, gy - 32); ctx.textAlign = 'left'; }
  }
  function drawCaboose(ctx, x0, gy, k, dist, t) {
    const w = LEN.caboose, col = k.caboose || k.trim;
    for (const cx of [12, 24, w - 24, w - 12]) wheel(ctx, x0 + cx, gy - 8, 8, dist / 8, k, false);
    ctx.fillStyle = hexA(col, -0.35); ctx.fillRect(x0, gy - 20, w, 4);
    const g = ctx.createLinearGradient(0, gy - 56, 0, gy - 18); g.addColorStop(0, hexA(col, 0.15)); g.addColorStop(1, hexA(col, -0.25));
    ctx.fillStyle = g; ctx.fillRect(x0 + 6, gy - 56, w - 12, 38);
    ctx.fillStyle = hexA(col, 0.05); ctx.fillRect(x0 + 20, gy - 70, 26, 14);                                    // cupola
    ctx.fillStyle = k.roof; ctx.fillRect(x0 + 3, gy - 58, w - 6, 3); ctx.fillRect(x0 + 18, gy - 72, 30, 3);
    snowCap(ctx, x0 + 3, x0 + w - 3, gy - 58); snowCap(ctx, x0 + 18, x0 + 48, gy - 72);
    const wg = ctx.createLinearGradient(0, gy - 50, 0, gy - 36); wg.addColorStop(0, '#ffe39a'); wg.addColorStop(1, '#ffb347');
    ctx.fillStyle = wg;
    for (const wx of [12, 38]) { rrect(ctx, x0 + wx, gy - 50, 14, 12, 2); ctx.fill(); }
    rrect(ctx, x0 + 26, gy - 68, 14, 9, 2); ctx.fill();
    // railings + a red lantern at the back
    ctx.strokeStyle = k.brass; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0, gy - 38); ctx.lineTo(x0 + 6, gy - 38); ctx.moveTo(x0, gy - 38); ctx.lineTo(x0, gy - 20); ctx.stroke();
    const a = 0.6 + 0.4 * Math.sin(t * 4);
    ctx.fillStyle = `rgba(255,60,50,${a})`; ctx.beginPath(); ctx.arc(x0 + 2, gy - 44, 3, 0, T2); ctx.fill();
    const rg = ctx.createRadialGradient(x0 + 2, gy - 44, 1, x0 + 2, gy - 44, 14); rg.addColorStop(0, `rgba(255,60,50,${0.35 * a})`); rg.addColorStop(1, 'rgba(255,60,50,0)');
    ctx.fillStyle = rg; ctx.fillRect(x0 - 12, gy - 58, 28, 28);
  }
  function lightString(ctx, x0, x1, y, t) {
    const cols = ['#ff4040', '#ffd23f', '#3fd16b', '#4aa3ff'];
    ctx.strokeStyle = '#1f4d2a'; ctx.lineWidth = 1;
    ctx.beginPath(); for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, y + Math.sin((x - x0) * 0.15) * 2 + 2); ctx.stroke();
    for (let x = x0 + 6, i = 0; x < x1; x += 14, i++) { const on = 0.5 + 0.5 * Math.sin(t * 3 + i); ctx.globalAlpha = 0.5 + 0.5 * on; ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.ellipse(x, y + Math.sin((x - x0) * 0.15) * 2 + 5, 1.7, 2.5, 0, 0, T2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // o: { t, skin, cars: ['gifts'|'tree', ...], dist }. Returns the cars' spans (left to right).
  const TRAIN_SCALE = 1.25;   // the train runs a bit bigger than it's drawn
  function trainLength(cars) { return (LEN.engine + LEN.tender + cars.reduce((s, c) => s + LEN[c] + 8, 0) + LEN.caboose + 24) * TRAIN_SCALE; }
  function drawTrain(ctx, lead, gy, o) {
    const k = Object.assign({}, TRAIN_DEFAULT, o.skin || {});
    const t = o.t || 0, dist = o.dist || 0;
    const cars = o.preview ? ['gifts'] : (o.cars || ['gifts', 'gifts', 'tree']);
    const spans = [];
    const sc = o.preview ? 1 : TRAIN_SCALE, lead0 = lead, gy0 = gy;
    ctx.save();
    ctx.translate(lead0, gy0); ctx.scale(sc, sc);
    lead = 0; gy = 0;
    let x = lead - LEN.engine;
    // shadow
    const len0 = trainLength(o.preview ? [] : cars) / TRAIN_SCALE;
    ctx.fillStyle = 'rgba(20,30,60,0.18)'; ctx.beginPath(); ctx.ellipse(lead - len0 / 2, gy - 1, len0 / 2, 4, 0, 0, T2); ctx.fill();
    drawEngine(ctx, x, gy, k, dist, t); spans.push({ kind: 'engine', x0: x, x1: x + LEN.engine });
    const coupler = (xr) => { ctx.fillStyle = '#2a2b30'; ctx.fillRect(xr - 8, gy - 21, 10, 3); };
    coupler(x);
    x -= 8 + LEN.tender; drawTender(ctx, x, gy, k, dist, t); spans.push({ kind: 'tender', x0: x, x1: x + LEN.tender });
    if (!o.preview) {
      cars.forEach((c, i) => {
        coupler(x);
        x -= 8 + LEN[c];
        if (c === 'tree') drawTreeCar(ctx, x, gy, k, dist, t); else drawGiftsCar(ctx, x, gy, k, dist, t, i * 2);
        spans.push({ kind: c, x0: x, x1: x + LEN[c] });
        if (k.decor === 'lights') lightString(ctx, x, x + LEN[c], gy - 28, t);
      });
      coupler(x);
      x -= 8 + LEN.caboose; drawCaboose(ctx, x, gy, k, dist, t); spans.push({ kind: 'caboose', x0: x, x1: x + LEN.caboose });
    }
    ctx.restore();
    return spans.map((sp) => ({ kind: sp.kind, x0: lead0 + sp.x0 * sc, x1: lead0 + sp.x1 * sc }));
  }
  const TRAIN_STACK = { x: (125 - 150) * TRAIN_SCALE, y: -95 * TRAIN_SCALE };   // smokestack top, relative to the lead (tip) and ground

  Object.assign(A, { drawParadeBanner, drawTrain, trainLength, TRAIN_STACK });
})(typeof window !== 'undefined' ? window : globalThis);
