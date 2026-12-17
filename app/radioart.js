// A boxy little tabletop radio that sits under the sign and works as a Spotify remote.
// Skins come from presents (items.js category 'radio').
(function (root) {
  'use strict';
  const A = root.SnowArt || (root.SnowArt = {});
  const TAU = Math.PI * 2;
  const RW = 200;        // cabinet width
  const BODY = 78;       // cabinet height
  const FEET = 4;
  const HANDLE = 11;     // carry handle above the cabinet
  const RH = BODY + FEET + HANDLE;   // full height, ground to top of handle

  const DEFAULT_SKIN = { cab: '#8a4a22', cab2: '#5a2c12', face: '#6b3818', trim: '#e0b56a', grille: 'slats', grilleCol: '#d8c39a', key: '#f4ead6', knob: '#f2e6cc', handle: '#3a2414', glow: [255, 176, 70], pattern: 'wood' };

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function shade(c, k) { const [r, g, b] = hex(c); const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(r)},${f(g)},${f(b)})`; }

  function icon(ctx, kind, cx, cy, s, col) {
    ctx.fillStyle = col;
    const tri = (x, y, w, h, dir) => { ctx.beginPath(); ctx.moveTo(x, y - h / 2); ctx.lineTo(x + dir * w, y); ctx.lineTo(x, y + h / 2); ctx.closePath(); ctx.fill(); };
    if (kind === 'play') tri(cx - s * 0.32, cy, s * 0.8, s, 1);
    else if (kind === 'pause') { ctx.fillRect(cx - s * 0.36, cy - s / 2, s * 0.26, s); ctx.fillRect(cx + s * 0.1, cy - s / 2, s * 0.26, s); }
    else if (kind === 'next') { tri(cx - s * 0.5, cy, s * 0.62, s * 0.85, 1); ctx.fillRect(cx + s * 0.16, cy - s * 0.42, s * 0.2, s * 0.85); }
    else if (kind === 'prev') { tri(cx + s * 0.5, cy, s * 0.62, s * 0.85, -1); ctx.fillRect(cx - s * 0.36, cy - s * 0.42, s * 0.2, s * 0.85); }
  }
  function star4(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r * 2); ctx.lineTo(x + r * 0.5, y - r * 0.5); ctx.lineTo(x + r * 2, y); ctx.lineTo(x + r * 0.5, y + r * 0.5); ctx.lineTo(x, y + r * 2); ctx.lineTo(x - r * 0.5, y + r * 0.5); ctx.lineTo(x - r * 2, y); ctx.lineTo(x - r * 0.5, y - r * 0.5); ctx.closePath(); ctx.fill(); }

  // surface decoration on the cabinet (already clipped to it)
  function cabinetPattern(ctx, k, x, y, w, h, t) {
    const p = k.pattern;
    if (p === 'wood') {
      ctx.strokeStyle = 'rgba(30,10,0,0.2)'; ctx.lineWidth = 0.8;
      for (let i = 0; i < 12; i++) {
        const yy = y + 3 + i * 6.6;
        ctx.beginPath(); ctx.moveTo(x, yy);
        for (let s = 0; s <= 20; s++) ctx.lineTo(x + (s / 20) * w, yy + Math.sin(s * 0.8 + i * 1.9) * 1.2);
        ctx.stroke();
      }
    } else if (p === 'twotone') {
      ctx.fillStyle = k.accent; ctx.fillRect(x, y + h * 0.58, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x, y + h * 0.58, w, 1.5);
    } else if (p === 'stripes') {
      ctx.fillStyle = k.accent;
      for (let i = -h; i < w + h; i += 14) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 7, y + h); ctx.lineTo(x + i + 7 + h, y); ctx.lineTo(x + i + h, y); ctx.closePath(); ctx.fill(); }
    } else if (p === 'plaid') {
      ctx.fillStyle = k.accent; ctx.globalAlpha = 0.35;
      for (let i = 0; i < w; i += 22) ctx.fillRect(x + i, y, 8, h);
      for (let i = 0; i < h; i += 22) ctx.fillRect(x, y + i, w, 8);
      ctx.globalAlpha = 0.5; ctx.fillStyle = k.accent2 || '#fff';
      for (let i = 4; i < w; i += 22) ctx.fillRect(x + i, y, 1, h);
      for (let i = 4; i < h; i += 22) ctx.fillRect(x, y + i, w, 1);
      ctx.globalAlpha = 1;
    } else if (p === 'dots' || p === 'icing') {
      ctx.fillStyle = k.accent;
      for (let yy = y + 5, r = 0; yy < y + h; yy += 9, r++) for (let xx = x + 5 + (r % 2) * 5; xx < x + w; xx += 10) { ctx.beginPath(); ctx.arc(xx, yy, 1.4, 0, TAU); ctx.fill(); }
      if (p === 'icing') {
        ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); for (let i = 0; i <= w; i += 2) ctx.lineTo(x + i, y + 5 + Math.sin(i * 0.5) * 2); ctx.stroke();
        ctx.beginPath(); for (let i = 0; i <= w; i += 2) ctx.lineTo(x + i, y + h - 5 + Math.sin(i * 0.5) * 2); ctx.stroke();
      }
    } else if (p === 'knit') {
      ctx.strokeStyle = k.accent; ctx.lineWidth = 1.2;
      for (let yy = y + 4; yy < y + h; yy += 5) { ctx.beginPath(); for (let i = 0; i <= w; i += 4) ctx.lineTo(x + i, yy + ((i / 4) % 2 ? 2 : 0)); ctx.stroke(); }
      ctx.fillStyle = k.accent2 || '#fff';
      for (let i = 10; i < w; i += 26) { ctx.beginPath(); ctx.moveTo(x + i, y + h - 16); ctx.lineTo(x + i + 6, y + h - 6); ctx.lineTo(x + i - 6, y + h - 6); ctx.closePath(); ctx.fill(); }
    } else if (p === 'ice') {
      const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.3)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.7;
      for (const [a, b, c, d] of [[0.1, 0.1, 0.3, 0.5], [0.3, 0.5, 0.25, 0.9], [0.3, 0.5, 0.5, 0.6], [0.7, 0.05, 0.85, 0.4], [0.85, 0.4, 0.95, 0.8]]) { ctx.beginPath(); ctx.moveTo(x + a * w, y + b * h); ctx.lineTo(x + c * w, y + d * h); ctx.stroke(); }
    } else if (p === 'chrome' || p === 'gold') {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      const hi = p === 'gold' ? '255,244,200' : '255,255,255';
      g.addColorStop(0, `rgba(${hi},0.55)`); g.addColorStop(0.35, `rgba(${hi},0.05)`); g.addColorStop(0.55, 'rgba(0,0,0,0.12)'); g.addColorStop(0.7, `rgba(${hi},0.35)`); g.addColorStop(1, 'rgba(0,0,0,0.1)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      if (p === 'gold') for (let i = 0; i < 6; i++) { const sx = x + ((i * 37 + t * 20) % w), sy = y + 8 + ((i * 23) % (h - 16)), a = 0.5 + 0.5 * Math.sin(t * 3 + i * 2); ctx.fillStyle = `rgba(255,255,230,${a})`; star4(ctx, sx, sy, 2.6 * a + 0.5); }
    } else if (p === 'starry') {
      ctx.fillStyle = k.accent;
      for (let i = 0; i < 14; i++) { const sx = x + ((i * 53) % w), sy = y + 6 + ((i * 29) % (h - 12)); ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2.5 + i); star4(ctx, sx, sy, 2.2); }
      ctx.globalAlpha = 1;
    }
  }

  function grille(ctx, k, gx, gy, gw, gh, glow, t) {
    rr(ctx, gx, gy, gw, gh, 5);
    ctx.fillStyle = k.grilleCol; ctx.fill();
    ctx.save(); rr(ctx, gx, gy, gw, gh, 5); ctx.clip();
    const dark = 'rgba(0,0,0,0.38)';
    if (k.grille === 'dots') {
      ctx.fillStyle = dark;
      for (let r = 0, yy = gy + 5; yy < gy + gh - 2; yy += 5.5, r++) for (let xx = gx + 5 + (r % 2) * 2.75; xx < gx + gw - 2; xx += 5.5) { ctx.beginPath(); ctx.arc(xx, yy, 1.5, 0, TAU); ctx.fill(); }
    } else if (k.grille === 'mesh') {
      ctx.strokeStyle = dark; ctx.lineWidth = 0.7;
      for (let i = -gh; i < gw; i += 3) { ctx.beginPath(); ctx.moveTo(gx + i, gy); ctx.lineTo(gx + i + gh, gy + gh); ctx.stroke(); ctx.beginPath(); ctx.moveTo(gx + i + gh, gy); ctx.lineTo(gx + i, gy + gh); ctx.stroke(); }
    } else if (k.grille === 'bars') {
      ctx.fillStyle = dark;
      for (let yy = gy + 5; yy < gy + gh - 3; yy += 6) { rr(ctx, gx + 5, yy, gw - 10, 2.6, 1.3); ctx.fill(); }
    } else { // cloth with slats
      ctx.strokeStyle = 'rgba(80,50,20,0.22)'; ctx.lineWidth = 0.6;
      for (let i = -gh; i < gw; i += 2.5) { ctx.beginPath(); ctx.moveTo(gx + i, gy); ctx.lineTo(gx + i + gh, gy + gh); ctx.stroke(); }
      ctx.fillStyle = k.face;
      for (let i = 1; i <= 3; i++) { rr(ctx, gx + (gw / 4) * i - 2, gy + 2, 4, gh - 4, 2); ctx.fill(); }
    }
    // the speaker glows and pulses with the music
    if (glow > 0.05) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 3.3);
      const cg = ctx.createRadialGradient(gx + gw / 2, gy + gh / 2, 1, gx + gw / 2, gy + gh / 2, gw * 0.6);
      const [r, g, b] = k.glow;
      cg.addColorStop(0, `rgba(${r},${g},${b},${0.28 * glow * pulse})`); cg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = cg; ctx.fillRect(gx, gy, gw, gh);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.2; rr(ctx, gx, gy, gw, gh, 5); ctx.stroke();
    ctx.strokeStyle = k.trim; ctx.lineWidth = 1; rr(ctx, gx - 2, gy - 2, gw + 4, gh + 4, 6); ctx.stroke();
  }

  // o: { t, skin, state, text, needle (0..1), volume (0..100), hover, pressed: {key, t}, glow (0..1) }
  function drawRadio(ctx, x, gy, o) {
    const k = Object.assign({}, DEFAULT_SKIN, o.skin || {});
    const t = o.t || 0, alert = !!o.alert, glow = alert ? 1 : (o.glow || 0);
    const by = gy - FEET - BODY;      // cabinet top
    const rects = {};
    ctx.save();

    // shadow + feet
    ctx.fillStyle = 'rgba(20,30,60,0.22)';
    ctx.beginPath(); ctx.ellipse(x + RW / 2, gy - 1, RW * 0.54, 5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1d1410';
    rr(ctx, x + 12, gy - FEET - 1, 18, FEET + 1, 2); ctx.fill();
    rr(ctx, x + RW - 30, gy - FEET - 1, 18, FEET + 1, 2); ctx.fill();

    // carry handle
    ctx.strokeStyle = k.handle; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x + 46, by + 2); ctx.lineTo(x + 54, by - HANDLE + 3); ctx.lineTo(x + RW - 54, by - HANDLE + 3); ctx.lineTo(x + RW - 46, by + 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x + 55, by - HANDLE + 2); ctx.lineTo(x + RW - 55, by - HANDLE + 2); ctx.stroke();
    ctx.fillStyle = k.trim;
    for (const hx of [x + 46, x + RW - 46]) { rr(ctx, hx - 4, by - 2, 8, 6, 2); ctx.fill(); }

    // cabinet
    const cg = ctx.createLinearGradient(0, by, 0, by + BODY);
    cg.addColorStop(0, shade(k.cab, 0.12)); cg.addColorStop(0.5, k.cab); cg.addColorStop(1, k.cab2);
    rr(ctx, x, by, RW, BODY, 7); ctx.fillStyle = cg; ctx.fill();
    ctx.save(); rr(ctx, x, by, RW, BODY, 7); ctx.clip();
    cabinetPattern(ctx, k, x, by, RW, BODY, t);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, by, RW, 2.5);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, by + BODY - 4, RW, 4);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.4; rr(ctx, x + 0.7, by + 0.7, RW - 1.4, BODY - 1.4, 7); ctx.stroke();

    // inset front panel (holds the dial, knob and keys)
    const fx = x + 76, fy = by + 7, fw = RW - 83, fh = BODY - 14;
    rr(ctx, fx, fy, fw, fh, 5); ctx.fillStyle = k.face; ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; rr(ctx, fx, fy, fw, 3, [5, 5, 0, 0]); ctx.fill();
    ctx.strokeStyle = k.trim; ctx.lineWidth = 1; rr(ctx, fx, fy, fw, fh, 5); ctx.stroke();

    // snow resting on the lid
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x + 3, by + 3);
    ctx.quadraticCurveTo(x + 6, by - 3.5, x + 24, by - 3);
    ctx.lineTo(x + 40, by - 2.5);
    ctx.quadraticCurveTo(x + 44, by + 1, x + 50, by - 0.5);
    ctx.lineTo(x + RW - 50, by - 0.5);
    ctx.quadraticCurveTo(x + RW - 44, by + 1, x + RW - 40, by - 2.5);
    ctx.lineTo(x + RW - 24, by - 3);
    ctx.quadraticCurveTo(x + RW - 6, by - 3.5, x + RW - 3, by + 3);
    ctx.quadraticCurveTo(x + RW * 0.7, by + 5, x + RW * 0.5, by + 3);
    ctx.quadraticCurveTo(x + RW * 0.25, by + 5, x + 3, by + 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,180,215,0.55)'; ctx.lineWidth = 0.8; ctx.stroke();

    // speaker
    grille(ctx, k, x + 12, by + 12, 54, BODY - 24, glow, t);
    rects.grille = { x: x + 12, y: by + 12, w: 54, h: BODY - 24 };

    // ---- dial window ----
    const dx = fx + 6, dy = fy + 6, dw = fw - 40, dh = 22;
    const [gr, gg, gb] = alert ? (Math.sin(t * 6) > 0 ? [255, 90, 80] : [255, 190, 80]) : k.glow;   // a news bulletin flashes the dial
    const dg = ctx.createLinearGradient(0, dy, 0, dy + dh);
    if (glow > 0.05) {
      const m = glow * 0.5;
      dg.addColorStop(0, `rgb(${Math.round(240 + (gr - 240) * m * 0.3)},${Math.round(230 + (gg - 230) * m * 0.3)},${Math.round(205 + (gb - 205) * m * 0.3)})`);
      dg.addColorStop(1, `rgb(${Math.round(205 + (gr - 205) * m)},${Math.round(190 + (gg - 190) * m)},${Math.round(160 + (gb - 160) * m)})`);
    } else { dg.addColorStop(0, '#e9dfc8'); dg.addColorStop(1, '#cdbf9f'); }
    rr(ctx, dx, dy, dw, dh, 4); ctx.fillStyle = dg; ctx.fill();
    if (glow > 0.05) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(dx + dw / 2, dy + dh / 2, 2, dx + dw / 2, dy + dh / 2, dw * 0.7);
      hg.addColorStop(0, `rgba(${gr},${gg},${gb},${0.3 * glow})`); hg.addColorStop(1, `rgba(${gr},${gg},${gb},0)`);
      ctx.fillStyle = hg; ctx.fillRect(dx - 14, dy - 14, dw + 28, dh + 28);
      ctx.restore();
    }
    ctx.strokeStyle = k.trim; ctx.lineWidth = 1.6; rr(ctx, dx, dy, dw, dh, 4); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,35,15,0.7)'; ctx.lineWidth = 0.7;
    for (let i = 0; i <= 24; i++) {
      const tx = dx + 5 + (i / 24) * (dw - 10), th = i % 4 === 0 ? 4 : 2;
      ctx.beginPath(); ctx.moveTo(tx, dy + dh - 2.5); ctx.lineTo(tx, dy + dh - 2.5 - th); ctx.stroke();
    }
    ctx.save(); rr(ctx, dx + 2, dy + 1, dw - 4, dh - 8, 3); ctx.clip();
    ctx.font = '700 9px -apple-system, "Segoe UI", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = glow > 0.05 ? '#3e1604' : '#5d4a32';
    const text = o.text || '';
    const tw = ctx.measureText(text).width, room = dw - 10;
    if (tw > room) {
      const span = tw + 30, off = (t * 22) % span;
      ctx.fillText(text, dx + 5 - off, dy + 8.5); ctx.fillText(text, dx + 5 - off + span, dy + 8.5);
    } else ctx.fillText(text, dx + dw / 2 - tw / 2, dy + 8.5);
    ctx.restore();
    const nx = dx + 5 + (o.needle || 0) * (dw - 10);
    ctx.strokeStyle = '#d0202a'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(nx, dy + 2); ctx.lineTo(nx, dy + dh - 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.moveTo(dx + 4, dy + 2); ctx.lineTo(dx + 22, dy + 2); ctx.lineTo(dx + 13, dy + dh - 2); ctx.lineTo(dx + 2, dy + dh - 2); ctx.closePath(); ctx.fill();
    rects.dial = { x: dx, y: dy, w: dw, h: dh };
    if (alert) {   // "ON AIR" light while a bulletin plays
      ctx.fillStyle = Math.sin(t * 8) > 0 ? '#ff3b3b' : '#5a1010';
      ctx.beginPath(); ctx.arc(dx + dw - 5, dy - 2.5, 2.4, 0, TAU); ctx.fill();
    }

    // ---- volume knob, right of the dial ----
    const kx = fx + fw - 17, ky = dy + dh / 2, kr = 11;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(kx + 1, ky + 1.5, kr, 0, TAU); ctx.fill();
    const kgr = ctx.createRadialGradient(kx - 3.5, ky - 3.5, 1, kx, ky, kr);
    kgr.addColorStop(0, o.hover === 'vol' ? '#ffffff' : shade(k.knob, 0.35)); kgr.addColorStop(1, shade(k.knob, -0.3));
    ctx.fillStyle = kgr; ctx.beginPath(); ctx.arc(kx, ky, kr, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; ctx.beginPath(); ctx.moveTo(kx + Math.cos(a) * (kr - 2.4), ky + Math.sin(a) * (kr - 2.4)); ctx.lineTo(kx + Math.cos(a) * kr, ky + Math.sin(a) * kr); ctx.stroke(); }
    const vol = o.volume == null ? 50 : o.volume;
    const ang = Math.PI * 0.75 + (vol / 100) * Math.PI * 1.5;
    ctx.strokeStyle = '#b3202b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(kx + Math.cos(ang) * 2.5, ky + Math.sin(ang) * 2.5); ctx.lineTo(kx + Math.cos(ang) * (kr - 3), ky + Math.sin(ang) * (kr - 3)); ctx.stroke();
    rects.vol = { x: kx - kr - 3, y: ky - kr - 3, w: kr * 2 + 6, h: kr * 2 + 6, cx: kx };

    // ---- three wide piano keys: previous, play/pause, next ----
    const keys = ['prev', o.state === 'playing' ? 'pause' : 'play', 'next'];
    const gap = 7, kw = (fw - 12 - gap * 2) / 3, kh = 22, ky0 = fy + fh - kh - 6;
    keys.forEach((kind, i) => {
      const id = i === 1 ? 'play' : kind;
      const kx0 = fx + 6 + i * (kw + gap);
      const down = o.pressed && o.pressed.key === id && o.pressed.t < 0.18 ? 2 : 0;
      const hov = o.hover === id;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, kx0, ky0 + 2.5, kw, kh, 4); ctx.fill();
      const kg = ctx.createLinearGradient(0, ky0 + down, 0, ky0 + down + kh);
      kg.addColorStop(0, hov ? '#ffffff' : shade(k.key, 0.3)); kg.addColorStop(1, shade(k.key, -0.12));
      rr(ctx, kx0, ky0 + down, kw, kh - 1, 4); ctx.fillStyle = kg; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(kx0 + 3, ky0 + down + 1.5, kw - 6, 1.2);
      icon(ctx, kind, kx0 + kw / 2, ky0 + down + kh / 2 - 0.5, 8, i === 1 && o.state === 'playing' ? '#b3202b' : '#3d2c1c');
      rects[id] = { x: kx0, y: ky0, w: kw, h: kh + 2 };
    });

    // decorations
    if (k.decor === 'lights') {
      const cols = ['#ff4040', '#ffd23f', '#3fd16b', '#4aa3ff'];
      ctx.strokeStyle = '#1f4d2a'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let i = 0; i <= RW - 8; i += 4) ctx.lineTo(x + 4 + i, by + BODY - 2 + Math.sin(i * 0.12) * 1.5); ctx.stroke();
      for (let i = 0; i < 9; i++) {
        const lx = x + 12 + i * 22, ly = by + BODY - 2 + Math.sin((lx - x - 4) * 0.12) * 1.5, on = 0.55 + 0.45 * Math.sin(t * 3 + i);
        ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = on; ctx.beginPath(); ctx.ellipse(lx, ly + 2.5, 1.8, 2.6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      }
    } else if (k.decor === 'icicles') {
      ctx.fillStyle = 'rgba(220,240,255,0.9)';
      for (let i = 0; i < 9; i++) { const ix = x + 14 + i * 21, L = 4 + ((i * 7) % 5) * 1.6; ctx.beginPath(); ctx.moveTo(ix - 2.5, by + BODY - 1); ctx.lineTo(ix + 2.5, by + BODY - 1); ctx.lineTo(ix, by + BODY - 1 + L); ctx.closePath(); ctx.fill(); }
    } else if (k.decor === 'bow') {
      ctx.fillStyle = '#d4202f';
      ctx.beginPath(); ctx.ellipse(x + RW / 2 - 7, by - HANDLE + 3, 7, 4, -0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + RW / 2 + 7, by - HANDLE + 3, 7, 4, 0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a3121e'; ctx.beginPath(); ctx.arc(x + RW / 2, by - HANDLE + 3, 3, 0, TAU); ctx.fill();
    }

    rects.body = { x, y: by - HANDLE, w: RW, h: RH };
    ctx.restore();
    return rects;
  }

  function drawNote(ctx, x, y, s, a, kind) {
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, 3, 2.2, -0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2.6, -0.6); ctx.lineTo(2.6, -10); ctx.stroke();
    if (kind) { ctx.beginPath(); ctx.ellipse(8, -1.5, 3, 2.2, -0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(10.6, -2.1); ctx.lineTo(10.6, -11.5); ctx.stroke(); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(2.6, -10); ctx.lineTo(10.6, -11.5); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(2.6, -10); ctx.quadraticCurveTo(7, -8, 6, -4); ctx.stroke(); }
    ctx.restore();
  }

  Object.assign(A, { drawRadio, drawNote, RADIO: { w: RW, h: RH, gap: 16 } });
})(typeof window !== 'undefined' ? window : globalThis);
