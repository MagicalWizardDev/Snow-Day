// Snow Day multiplayer art (2.9): mail companies, mailbox, mail truck, airplane, avatars,
// speech bubbles, friend toasts, snowballs, waves and the "friends online" tag on the sign.
// Everything is drawn with canvas paths; no image files.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

  // ---------- helpers ----------
  function hex(c) { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map((x) => x + x).join(''); const n = parseInt(c, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function shade(c, k) {   // k > 0 lighter, k < 0 darker
    const [r, g, b] = hex(c);
    const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
    return `rgb(${f(r)},${f(g)},${f(b)})`;
  }
  function rgba(c, a) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; }
  function rr(ctx, x, y, w, h, r) {
    const R = Array.isArray(r) ? r : [r, r, r, r];
    ctx.beginPath();
    ctx.moveTo(x + R[0], y); ctx.lineTo(x + w - R[1], y); ctx.quadraticCurveTo(x + w, y, x + w, y + R[1]);
    ctx.lineTo(x + w, y + h - R[2]); ctx.quadraticCurveTo(x + w, y + h, x + w - R[2], y + h);
    ctx.lineTo(x + R[3], y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - R[3]);
    ctx.lineTo(x, y + R[0]); ctx.quadraticCurveTo(x, y, x + R[0], y); ctx.closePath();
  }
  function snowCap(ctx, x0, x1, y, h) {
    ctx.fillStyle = '#fbfdff';
    ctx.beginPath(); ctx.moveTo(x0 - 1, y + 1);
    const n = Math.max(3, Math.round((x1 - x0) / 9));
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; ctx.lineTo(x, y - h * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7 + x0)))); }
    ctx.lineTo(x1 + 1, y + 1);
    ctx.quadraticCurveTo(x1 + 2, y + 3, x1 - 1, y + 3); ctx.lineTo(x0 + 1, y + 3); ctx.quadraticCurveTo(x0 - 2, y + 3, x0 - 1, y + 1);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(150,180,210,0.5)'; ctx.lineWidth = 0.7; ctx.stroke();
  }
  const FONT = '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

  // ---------- mail companies: the plane, truck and mailbox share colors and a name ----------
  // unlockable from presents like other items
  const COMPANIES = [
    { id: 'polar-post', name: 'Polar Post', short: 'POLAR POST', rarity: 'common', body: '#c8202f', trim: '#f6efe2', stripe: '#f2b630', text: '#ffffff', logo: 'envelope' },
    { id: 'snowflake-express', name: 'Snowflake Express', short: 'SNOWFLAKE EXPRESS', rarity: 'uncommon', body: '#1f5fae', trim: '#ffffff', stripe: '#8fd0ff', text: '#ffffff', logo: 'snowflake' },
    { id: 'evergreen-air', name: 'Evergreen Air Mail', short: 'EVERGREEN AIR MAIL', rarity: 'uncommon', body: '#1f7a45', trim: '#f4ecd8', stripe: '#d6343b', text: '#fff8e6', logo: 'tree' },
    { id: 'holly-berry-mail', name: 'Holly Berry Mail', short: 'HOLLY BERRY MAIL', rarity: 'uncommon', body: '#7d1530', trim: '#fbf3e4', stripe: '#2e8b4a', text: '#fbf3e4', logo: 'holly' },
    { id: 'frostbite-freight', name: 'Frostbite Freight', short: 'FROSTBITE FREIGHT', rarity: 'rare', body: '#8fcaf0', body2: '#e3f5ff', trim: '#ffffff', stripe: '#2f6fb3', text: '#173a66', logo: 'icicle' },
    { id: 'aurora-courier', name: 'Aurora Courier', short: 'AURORA COURIER', rarity: 'rare', body: '#17818c', body2: '#6a3fa3', trim: '#eafcff', stripe: '#7dffc8', text: '#ffffff', logo: 'aurora' },
    { id: 'gingerbread-parcel', name: 'Gingerbread Parcel Co.', short: 'GINGERBREAD PARCEL', rarity: 'rare', body: '#9a6333', trim: '#fff7ec', stripe: '#e23a4c', text: '#fff7ec', logo: 'ginger', icing: true },
    { id: 'candy-cane-couriers', name: 'Candy Cane Couriers', short: 'CANDY CANE COURIERS', rarity: 'epic', body: '#f8f4f0', trim: '#ffffff', stripe: '#d4202f', text: '#c41a28', logo: 'cane', stripes: true, plate: true },
    { id: 'sugarplum-skyways', name: 'Sugarplum Skyways', short: 'SUGARPLUM SKYWAYS', rarity: 'epic', body: '#6b2f8f', body2: '#d14f9e', trim: '#fff0fa', stripe: '#ffd23f', text: '#fff0fa', logo: 'plum', sparkle: true },
    { id: 'midnight-sleigh', name: 'Midnight Sleigh Freight', short: 'MIDNIGHT SLEIGH FREIGHT', rarity: 'epic', body: '#172350', body2: '#0b1130', trim: '#c9d3ea', stripe: '#ffd76a', text: '#f1f4ff', logo: 'moon', stars: true },
    { id: 'cocoa-express', name: 'Cocoa Express', short: 'COCOA EXPRESS', rarity: 'uncommon', body: '#5b3320', body2: '#3b1f12', trim: '#fff3e2', stripe: '#e8b36a', text: '#fff3e2', logo: 'mug' },
    { id: 'northern-star', name: 'Northern Star Air', short: 'NORTHERN STAR AIR', rarity: 'rare', body: '#123f63', body2: '#1f6d94', trim: '#f2f7ff', stripe: '#ffd23f', text: '#ffffff', logo: 'star', stars: true },
    { id: 'peppermint-post', name: 'Peppermint Post', short: 'PEPPERMINT POST', rarity: 'epic', body: '#2f9b6e', body2: '#1d6e4c', trim: '#ffffff', stripe: '#e2243a', text: '#ffffff', logo: 'swirl' },
    { id: 'north-pole-post', name: 'North Pole Post', short: 'NORTH POLE POST', rarity: 'spirit', body: '#b3141f', body2: '#14633a', trim: '#fff6dc', stripe: '#ffd23f', text: '#fff6dc', logo: 'star', stars: true, shine: true },
    { id: 'golden-bell', name: 'Golden Bell Delivery', short: 'GOLDEN BELL DELIVERY', rarity: 'legendary', body: '#d6a52b', body2: '#a8761a', trim: '#fff6dc', stripe: '#8e1420', text: '#5a1a12', logo: 'bell', shine: true },
  ];
  const COMPANY = Object.fromEntries(COMPANIES.map((c) => [c.id, c]));

  function logo(ctx, C, x, y, r) {
    ctx.save();
    ctx.fillStyle = C.trim; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = C.stripe; ctx.lineWidth = Math.max(1, r * 0.16); ctx.stroke();
    const k = r * 0.62, col = shade(C.body, -0.1);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, r * 0.13); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (C.logo) {
      case 'envelope':
        rr(ctx, x - k, y - k * 0.62, k * 2, k * 1.3, k * 0.15); ctx.fill();
        ctx.strokeStyle = C.trim; ctx.beginPath(); ctx.moveTo(x - k, y - k * 0.6); ctx.lineTo(x, y + k * 0.12); ctx.lineTo(x + k, y - k * 0.6); ctx.stroke();
        break;
      case 'snowflake':
        for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); ctx.stroke();
          const bx = x + Math.cos(a) * k * 0.55, by = y + Math.sin(a) * k * 0.55;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.8) * k * 0.3, by + Math.sin(a + 0.8) * k * 0.3); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.8) * k * 0.3, by + Math.sin(a - 0.8) * k * 0.3); ctx.stroke(); }
        break;
      case 'tree':
        ctx.beginPath(); ctx.moveTo(x, y - k); ctx.lineTo(x + k * 0.75, y + k * 0.55); ctx.lineTo(x - k * 0.75, y + k * 0.55); ctx.closePath(); ctx.fill();
        ctx.fillRect(x - k * 0.14, y + k * 0.55, k * 0.28, k * 0.35);
        ctx.fillStyle = C.stripe; ctx.beginPath(); ctx.arc(x, y - k, k * 0.18, 0, TAU); ctx.fill();
        break;
      case 'aurora': {
        const g = ctx.createLinearGradient(x - k, 0, x + k, 0); g.addColorStop(0, '#7dffc8'); g.addColorStop(0.5, '#4fc3ff'); g.addColorStop(1, '#b77dff');
        ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.2, r * 0.2);
        for (let j = 0; j < 3; j++) { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const px = x - k + (2 * k * i) / 12, py = y - k * 0.45 + j * k * 0.42 + Math.sin(i * 0.9 + j) * k * 0.16; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
        break;
      }
      case 'ginger':
        ctx.beginPath(); ctx.arc(x, y - k * 0.5, k * 0.36, 0, TAU); ctx.fill();
        rr(ctx, x - k * 0.42, y - k * 0.2, k * 0.84, k * 0.85, k * 0.2); ctx.fill();
        ctx.lineWidth = Math.max(1.4, r * 0.2); ctx.beginPath(); ctx.moveTo(x - k * 0.3, y); ctx.lineTo(x - k * 0.85, y + k * 0.15); ctx.moveTo(x + k * 0.3, y); ctx.lineTo(x + k * 0.85, y + k * 0.15); ctx.stroke();
        ctx.fillStyle = C.trim; ctx.beginPath(); ctx.arc(x, y + k * 0.05, k * 0.08, 0, TAU); ctx.arc(x, y + k * 0.32, k * 0.08, 0, TAU); ctx.fill();
        break;
      case 'cane': {
        // a white cane with red stripes: hook at the top, staff down to the bottom
        const cane = () => { ctx.beginPath(); ctx.moveTo(x + k * 0.28, y + k * 0.95); ctx.lineTo(x + k * 0.28, y - k * 0.22); ctx.arc(x - k * 0.12, y - k * 0.22, k * 0.4, 0, Math.PI, true); ctx.lineTo(x - k * 0.52, y + k * 0.05); };
        const lw = Math.max(2.2, r * 0.3);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(120,20,30,0.45)'; ctx.lineWidth = lw + 1.2; cane(); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = lw; cane(); ctx.stroke();
        ctx.save(); cane(); ctx.lineWidth = lw; ctx.lineCap = 'butt'; ctx.strokeStyle = '#d4202f';
        ctx.setLineDash([Math.max(1.2, r * 0.13), Math.max(1.2, r * 0.13)]); ctx.stroke(); ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(x - k * 0.25, y - k * 0.55, lw * 0.18, 0, TAU); ctx.fill();
        break;
      }
      case 'moon':
        ctx.fillStyle = C.stripe; ctx.beginPath(); ctx.arc(x, y, k * 0.75, 0, TAU); ctx.fill();
        ctx.fillStyle = C.trim; ctx.beginPath(); ctx.arc(x + k * 0.32, y - k * 0.2, k * 0.62, 0, TAU); ctx.fill();
        ctx.fillStyle = C.stripe; for (const [sx, sy] of [[0.55, 0.45], [0.2, 0.7]]) { ctx.beginPath(); ctx.arc(x + sx * k, y + sy * k * 0.6, k * 0.09, 0, TAU); ctx.fill(); }
        break;
      case 'holly':
        ctx.fillStyle = '#2e8b4a';
        for (const s2 of [-1, 1]) { ctx.save(); ctx.translate(x + s2 * k * 0.35, y - k * 0.05); ctx.rotate(s2 * 0.6); ctx.beginPath(); ctx.moveTo(0, -k * 0.75);
          for (let i = 0; i <= 4; i++) { const yy = -k * 0.75 + (i * k * 1.5) / 4; ctx.quadraticCurveTo(k * 0.45, yy - k * 0.1, (i % 2 ? k * 0.25 : k * 0.38), yy + k * 0.18); }
          ctx.lineTo(0, k * 0.75); for (let i = 4; i >= 0; i--) { const yy = -k * 0.75 + (i * k * 1.5) / 4; ctx.quadraticCurveTo(-k * 0.45, yy + k * 0.1, -(i % 2 ? k * 0.25 : k * 0.38), yy - k * 0.18); }
          ctx.closePath(); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = '#d4202f'; for (const [bx2, by2] of [[-0.18, 0.42], [0.18, 0.42], [0, 0.25]]) { ctx.beginPath(); ctx.arc(x + bx2 * k, y + by2 * k, k * 0.2, 0, TAU); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - k * 0.05, y + k * 0.2, k * 0.06, 0, TAU); ctx.fill();
        break;
      case 'icicle':
        ctx.fillStyle = '#2f6fb3'; rr(ctx, x - k * 0.9, y - k * 0.75, k * 1.8, k * 0.32, k * 0.12); ctx.fill();
        ctx.fillStyle = '#7fc2f0';
        for (const [ix, len] of [[-0.55, 0.9], [-0.15, 1.35], [0.25, 1.0], [0.6, 0.7]]) { ctx.beginPath(); ctx.moveTo(x + (ix - 0.17) * k, y - k * 0.45); ctx.lineTo(x + (ix + 0.17) * k, y - k * 0.45); ctx.lineTo(x + ix * k, y - k * 0.45 + len * k); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(x - k * 0.2, y - k * 0.4, k * 0.06, k * 0.6);
        break;
      case 'plum': {
        const pg = ctx.createRadialGradient(x - k * 0.25, y - k * 0.2, k * 0.1, x, y + k * 0.1, k * 0.8);
        pg.addColorStop(0, '#c77de0'); pg.addColorStop(1, '#5a1f7a');
        ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(x, y + k * 0.12, k * 0.66, k * 0.72, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2e8b4a'; ctx.beginPath(); ctx.ellipse(x + k * 0.28, y - k * 0.62, k * 0.3, k * 0.13, -0.5, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#6b4320'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.beginPath(); ctx.moveTo(x, y - k * 0.5); ctx.lineTo(x + k * 0.05, y - k * 0.78); ctx.stroke();
        ctx.fillStyle = '#ffffff'; for (const [sx, sy] of [[-0.3, 0], [0.2, 0.3], [-0.1, 0.5], [0.35, -0.1], [0, -0.2]]) { ctx.beginPath(); ctx.arc(x + sx * k, y + sy * k, k * 0.06, 0, TAU); ctx.fill(); }
        break;
      }
      case 'mug': {
        // a mug of cocoa with steam
        ctx.fillStyle = '#c0392b'; rr(ctx, x - k * 0.62, y - k * 0.3, k * 1.0, k * 0.95, k * 0.16); ctx.fill();
        ctx.strokeStyle = '#c0392b'; ctx.lineWidth = Math.max(1.2, r * 0.14); ctx.beginPath(); ctx.arc(x + k * 0.42, y + k * 0.15, k * 0.26, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        ctx.fillStyle = '#6b3a1e'; ctx.beginPath(); ctx.ellipse(x - k * 0.12, y - k * 0.28, k * 0.46, k * 0.1, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; for (const [mx, my] of [[-0.3, -0.36], [0, -0.38], [-0.12, -0.46]]) { ctx.beginPath(); ctx.arc(x + mx * k, y + my * k, k * 0.1, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = shade(C.body, 0.1); ctx.lineWidth = Math.max(1, r * 0.1);
        for (const sx of [-0.3, 0.05]) { ctx.beginPath(); ctx.moveTo(x + sx * k, y - k * 0.5); ctx.quadraticCurveTo(x + (sx - 0.15) * k, y - k * 0.7, x + sx * k, y - k * 0.86); ctx.stroke(); }
        break;
      }
      case 'star': {
        ctx.fillStyle = C.stripe; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const rr2 = i % 2 ? k * 0.4 : k * 0.95, a = -Math.PI / 2 + (i / 10) * TAU; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - k * 0.15, y - k * 0.2, k * 0.12, 0, TAU); ctx.fill();
        break;
      }
      case 'swirl': {
        // a peppermint candy: white disc with red pinwheel swirls
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, k * 0.92, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e2243a';
        for (let i = 0; i < 6; i++) {
          const a0 = (i / 6) * TAU;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + Math.cos(a0 + 0.5) * k * 0.6, y + Math.sin(a0 + 0.5) * k * 0.6, x + Math.cos(a0 + 0.35) * k * 0.92, y + Math.sin(a0 + 0.35) * k * 0.92);
          ctx.arc(x, y, k * 0.92, a0 + 0.35, a0 + 0.8);
          ctx.quadraticCurveTo(x + Math.cos(a0 + 0.95) * k * 0.5, y + Math.sin(a0 + 0.95) * k * 0.5, x, y);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(160,20,30,0.5)'; ctx.lineWidth = Math.max(0.8, r * 0.06); ctx.beginPath(); ctx.arc(x, y, k * 0.92, 0, TAU); ctx.stroke();
        break;
      }
      case 'bell':
        ctx.beginPath(); ctx.moveTo(x - k * 0.75, y + k * 0.5); ctx.quadraticCurveTo(x - k * 0.6, y - k * 0.95, x, y - k * 0.85); ctx.quadraticCurveTo(x + k * 0.6, y - k * 0.95, x + k * 0.75, y + k * 0.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y + k * 0.62, k * 0.18, 0, TAU); ctx.fill();
        break;
    }
    ctx.restore();
  }
  // body paint with the company's pattern
  function paintBody(ctx, C, x, y, w, h, pathFn) {
    ctx.save();
    pathFn(); ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, shade(C.body, 0.22)); g.addColorStop(0.45, C.body); g.addColorStop(1, shade(C.body2 || C.body, -0.25));
    ctx.fillStyle = g; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    if (C.body2) { const g2 = ctx.createLinearGradient(x, 0, x + w, 0); g2.addColorStop(0, rgba(C.body2, 0)); g2.addColorStop(1, rgba(C.body2, 0.75)); ctx.fillStyle = g2; ctx.fillRect(x - 2, y - 2, w + 4, h + 4); }
    if (C.stripes) { ctx.fillStyle = rgba('#d4202f', 0.9); for (let sx = x - h; sx < x + w + h; sx += 14) { ctx.beginPath(); ctx.moveTo(sx, y + h); ctx.lineTo(sx + 6, y + h); ctx.lineTo(sx + 6 + h * 0.7, y); ctx.lineTo(sx + h * 0.7, y); ctx.closePath(); ctx.fill(); } }
    if (C.sparkle) { ctx.fillStyle = 'rgba(255,235,250,0.8)'; for (let i = 0; i < Math.round(w * h / 200); i++) { const sx = x + ((i * 37.9) % w), sy = y + ((i * 23.1) % h), l = 0.8 + (i % 3) * 0.6; ctx.beginPath(); ctx.moveTo(sx - l, sy); ctx.lineTo(sx, sy - l * 0.3); ctx.lineTo(sx + l, sy); ctx.lineTo(sx, sy + l * 0.3); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx, sy - l); ctx.lineTo(sx + l * 0.3, sy); ctx.lineTo(sx, sy + l); ctx.lineTo(sx - l * 0.3, sy); ctx.closePath(); ctx.fill(); } }
    if (C.stars) { ctx.fillStyle = 'rgba(255,240,190,0.85)'; for (let i = 0; i < Math.round(w * h / 260); i++) { const sx = x + ((i * 53.7) % w), sy = y + ((i * 31.3) % h); ctx.beginPath(); ctx.arc(sx, sy, 0.5 + (i % 3) * 0.35, 0, TAU); ctx.fill(); } }
    if (C.shine) { const s = ctx.createLinearGradient(x, y, x + w, y + h); s.addColorStop(0.3, 'rgba(255,255,255,0)'); s.addColorStop(0.45, 'rgba(255,255,240,0.45)'); s.addColorStop(0.55, 'rgba(255,255,255,0)'); ctx.fillStyle = s; ctx.fillRect(x, y, w, h); }
    if (C.icing) { ctx.strokeStyle = C.trim; ctx.lineWidth = 2; ctx.beginPath(); for (let sx = x; sx <= x + w; sx += 6) { const py = y + 3 + (Math.floor((sx - x) / 6) % 2 ? 3 : 0); if (sx === x) ctx.moveTo(sx, py); else ctx.lineTo(sx, py); } ctx.stroke(); }
    ctx.restore();
    pathFn(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9; ctx.stroke();
  }
  function fitText(ctx, text, maxW, size, weight) {
    let s = size;
    do { ctx.font = `${weight || 800} ${s}px ${FONT}`; if (ctx.measureText(text).width <= maxW) break; s -= 0.5; } while (s > 5);
    return s;
  }
  function wheel(ctx, x, y, r, ang) {
    ctx.fillStyle = '#1a1b1f'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r - 1.8, 0, TAU); ctx.stroke();
    const hg = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 1, x, y, r * 0.55); hg.addColorStop(0, '#f2f4f8'); hg.addColorStop(1, '#8c929c');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x, y, r * 0.52, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5b616b';
    for (let i = 0; i < 5; i++) { const a = ang + (i * TAU) / 5; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32, r * 0.07, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#3a3f47'; ctx.beginPath(); ctx.arc(x, y, r * 0.13, 0, TAU); ctx.fill();
  }

  // ---------- mailbox (right of the sign) ----------
  // o: { flag: 0..1 (1 = raised, mail waiting to go), mail: true if something arrived, door: 0..1, t, glow }
  function drawMailbox(ctx, x, gy, C, o) {
    o = o || {};
    C = C || COMPANIES[0];
    ctx.save();
    ctx.translate(x, gy); ctx.scale(1.3, 1.3);
    // post
    const pg = ctx.createLinearGradient(-4, 0, 4, 0); pg.addColorStop(0, '#6b4320'); pg.addColorStop(0.5, '#8a5a2e'); pg.addColorStop(1, '#5a371a');
    const below = Math.max(0, (o.postDown || 0) / 1.3);   // the post can reach further down, to the bottom of the screen
    ctx.fillStyle = pg; ctx.fillRect(-3.5, -58, 7, 58 + below);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-3.5, -58, 7, 2);
    // little bracket
    ctx.fillStyle = '#5a371a'; ctx.fillRect(-12, -60, 24, 4);
    // the box: rounded top, door on the right end
    const L = -17, R = 19, B = -60, T = -84;
    const path = () => { ctx.beginPath(); ctx.moveTo(L, B); ctx.lineTo(L, T + 8); ctx.quadraticCurveTo(L, T, L + 8, T); ctx.lineTo(R - 8, T); ctx.quadraticCurveTo(R, T, R, T + 8); ctx.lineTo(R, B); ctx.closePath(); };
    paintBody(ctx, C, L, T, R - L, B - T, path);
    // ribs
    ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1;
    for (const rx of [-9, -1, 7]) { ctx.beginPath(); ctx.moveTo(rx, T + 1); ctx.lineTo(rx, B); ctx.stroke(); }
    // stripe + tiny name plate
    ctx.fillStyle = C.stripe; ctx.fillRect(L + 1, B - 7, R - L - 2, 2.2);
    // door (front) — opens downward when mail is delivered
    const door = Math.max(0, Math.min(1, o.door || 0));
    ctx.save(); ctx.translate(R, B);
    ctx.scale(1, 1);
    ctx.fillStyle = shade(C.body, -0.15);
    const dh = (B - T) * Math.cos(door * 1.35);
    rr(ctx, -2, -dh, 5, dh, 2); ctx.fill();
    ctx.fillStyle = C.stripe; ctx.fillRect(1.5, -dh * 0.6, 2.4, 3);
    ctx.restore();
    if (door > 0.2) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, R - 3, T + 3, 3, B - T - 6, 2); ctx.fill(); }
    // envelope peeking out when mail has arrived
    if (o.mail) {
      ctx.save(); ctx.translate(R + 1, T + 9); ctx.rotate(-0.25);
      ctx.fillStyle = '#fffaf0'; rr(ctx, -2, -6, 14, 9, 1.5); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(150,40,40,0.6)'; ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(5, -1); ctx.lineTo(12, -6); ctx.stroke();
      ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.arc(5, -1, 1.6, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // flag on the near side: up = outgoing mail waiting for the truck
    const fl = Math.max(0, Math.min(1, o.flag || 0));
    ctx.save(); ctx.translate(-10, T + 14); ctx.rotate(-Math.PI / 2 * fl);
    ctx.fillStyle = '#c9ced6'; ctx.fillRect(-1, -1, 22, 2.4);
    ctx.fillStyle = fl > 0.5 ? '#ff3b30' : '#d4202f'; rr(ctx, 15, -1, 9, 7, 1.5); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#8c929c'; ctx.beginPath(); ctx.arc(-10, T + 14, 1.8, 0, TAU); ctx.fill();
    snowCap(ctx, L, R, T + 1, 6);
    // a glow when there is mail to open
    if (o.glow) {
      const pulse = 0.5 + 0.5 * Math.sin((o.t || 0) * 4);
      ctx.globalAlpha = 0.25 + 0.3 * pulse;
      const gl = ctx.createRadialGradient(1, (T + B) / 2, 4, 1, (T + B) / 2, 40);
      gl.addColorStop(0, 'rgba(255,220,120,0.9)'); gl.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = gl; ctx.fillRect(-40, T - 30, 80, 80);
    }
    ctx.restore();
    return { x: x + (L - 4) * 1.3, y: gy + (T - 8) * 1.3, w: (R - L + 12) * 1.3, h: (-T + 8) * 1.3 };
  }

  // ---------- mail truck ----------
  // x = centre, gy = ground. o: { dir: 1 right / -1 left, dist (for wheel spin), door 0..1, parcel: bool, letter: bool (an envelope, not a box), t, lights }
  function drawMailTruck(ctx, x, gy, C, o) {
    o = o || {};
    C = C || COMPANIES[0];
    const dir = o.dir || 1, sc = o.scale || 1;
    ctx.save();
    ctx.translate(x, gy); ctx.scale(dir * sc, sc);
    // shadow
    ctx.fillStyle = 'rgba(20,30,50,0.22)'; ctx.beginPath(); ctx.ellipse(0, -1, 64, 4, 0, 0, TAU); ctx.fill();
    // chassis
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-58, -20, 116, 7);
    // cargo box
    const bx = -62, by = -76, bw = 84, bh = 58;
    const box = () => rr(ctx, bx, by, bw, bh, [7, 4, 2, 3]);
    paintBody(ctx, C, bx, by, bw, bh, box);
    // roll-up door at the back
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 0.8;
    for (let yy = by + 8; yy < by + bh - 3; yy += 5) { ctx.beginPath(); ctx.moveTo(bx + 2, yy); ctx.lineTo(bx + 9, yy); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(bx + 9, by + 4, 1, bh - 8);
    // stripe, name and logo
    ctx.fillStyle = C.stripe; ctx.fillRect(bx + 11, by + bh - 15, bw - 13, 4);
    ctx.fillStyle = shade(C.stripe, -0.25); ctx.fillRect(bx + 11, by + bh - 11, bw - 13, 1);
    logo(ctx, C, bx + 30, by + 20, 11);
    ctx.save(); ctx.scale(dir, 1);       // keep lettering readable whichever way it drives
    const words = C.short.split(' ');
    const l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
    const tx = dir * (bx + 63);
    if (C.plate) { ctx.fillStyle = 'rgba(255,255,255,0.95)'; rr(ctx, tx - 21, by + 8, 42, 25, 4); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.text;
    const fs = Math.min(fitText(ctx, l1, 41, 9.5), fitText(ctx, l2 || l1, 41, 9.5));
    ctx.font = `800 ${fs}px ${FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 1.5;
    if (l2) { ctx.fillText(l1, tx, by + 15); ctx.fillText(l2, tx, by + 26); } else ctx.fillText(l1, tx, by + 20);
    ctx.restore();
    // cab
    const cab = () => { ctx.beginPath(); ctx.moveTo(22, -18); ctx.lineTo(22, -70); ctx.quadraticCurveTo(22, -74, 26, -74); ctx.lineTo(40, -74); ctx.quadraticCurveTo(45, -74, 47, -69); ctx.lineTo(55, -46); ctx.lineTo(62, -43); ctx.quadraticCurveTo(66, -42, 66, -37); ctx.lineTo(66, -18); ctx.closePath(); };
    paintBody(ctx, Object.assign({}, C, { stars: false, stripes: false, icing: false }), 22, -74, 44, 56, cab);
    // windshield + side window
    const wg = ctx.createLinearGradient(30, -72, 50, -48); wg.addColorStop(0, '#d9efff'); wg.addColorStop(0.5, '#7fb0d8'); wg.addColorStop(1, '#3d5f86');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(27, -69); ctx.lineTo(41, -69); ctx.quadraticCurveTo(43.5, -69, 44.5, -66.5); ctx.lineTo(51, -48); ctx.lineTo(27, -48); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.8; ctx.stroke();
    // driver silhouette with a winter hat
    ctx.fillStyle = 'rgba(30,40,60,0.75)'; ctx.beginPath(); ctx.arc(36, -56, 4.6, 0, TAU); ctx.fill(); ctx.fillRect(31, -52, 10, 5);
    ctx.fillStyle = C.stripe; ctx.beginPath(); ctx.arc(36, -59, 4.4, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(36, -64.5, 1.6, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(29, -68); ctx.lineTo(33, -68); ctx.lineTo(29, -60); ctx.closePath(); ctx.fill();
    // sliding side door (opens to hand over a parcel)
    const door = Math.max(0, Math.min(1, o.door || 0));
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(24, -46, 14, 26);
    ctx.save(); ctx.translate(-door * 15, 0);
    ctx.fillStyle = shade(C.body, -0.08); rr(ctx, 24, -46, 14, 26, 1.5); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = '#c9ced6'; ctx.fillRect(34.5, -34, 2, 4);
    ctx.restore();
    if (door > 0.6 && o.parcel && o.letter) {     // a letter: cream envelope with a red wax seal
      ctx.save(); ctx.translate(31, -31);
      ctx.fillStyle = '#fbf3df'; rr(ctx, -6, -4, 12, 8, 1); ctx.fill(); ctx.strokeStyle = 'rgba(120,90,50,0.6)'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(0, 1); ctx.lineTo(6, -4); ctx.stroke();
      ctx.fillStyle = '#c8202f'; ctx.beginPath(); ctx.arc(0, 0.6, 1.7, 0, TAU); ctx.fill();
      ctx.restore();
    } else if (door > 0.6 && o.parcel) {
      ctx.save(); ctx.translate(31, -30);
      ctx.fillStyle = '#d4202f'; rr(ctx, -5, -6, 10, 8, 1.2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(-1, -6, 2, 8); ctx.fillRect(-5, -3, 10, 1.6);
      ctx.restore();
    }
    // grille, bumper, lights
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(58, -36, 8, 12);
    ctx.fillStyle = '#4a4e57'; for (let i = 0; i < 4; i++) ctx.fillRect(59, -35 + i * 3, 6, 1.2);
    ctx.fillStyle = '#c9ced6'; rr(ctx, 54, -22, 15, 4.5, 2); ctx.fill();
    ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.ellipse(64, -40, 2.2, 3, 0, 0, TAU); ctx.fill();
    if (o.lights !== false) { const bg = ctx.createRadialGradient(68, -40, 1, 68, -40, 40); bg.addColorStop(0, 'rgba(255,245,200,0.5)'); bg.addColorStop(1, 'rgba(255,245,200,0)'); ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(66, -42); ctx.lineTo(110, -58); ctx.lineTo(110, -18); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#ff9a2a'; ctx.fillRect(bx + 1, by + bh - 9, 2.5, 5);
    ctx.fillStyle = '#d4202f'; ctx.fillRect(bx + 1, by + bh - 16, 2.5, 5);
    // roof beacon, blinking amber while delivering
    const blink = o.t != null && Math.sin(o.t * 9) > 0;
    ctx.fillStyle = blink ? '#ffb11f' : '#b87414'; rr(ctx, 28, -78, 8, 4, 1.5); ctx.fill();
    if (blink) { const gl = ctx.createRadialGradient(32, -77, 1, 32, -77, 14); gl.addColorStop(0, 'rgba(255,190,60,0.6)'); gl.addColorStop(1, 'rgba(255,190,60,0)'); ctx.fillStyle = gl; ctx.fillRect(16, -92, 32, 30); }
    // snow on the roof
    snowCap(ctx, bx + 2, bx + bw - 2, by + 1, 6);
    snowCap(ctx, 24, 40, -74, 4);
    // wheels
    const ang = (o.dist || 0) / 10;
    ctx.fillStyle = '#1d1e22'; ctx.beginPath(); ctx.arc(-38, -15, 14, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.arc(46, -15, 14, Math.PI, 0); ctx.fill();
    wheel(ctx, -38, -11, 11, ang); wheel(ctx, 46, -11, 11, ang);
    ctx.restore();
    const sc2 = o.scale || 1;
    return { x: x - 64 * sc2, y: gy - 80 * sc2, w: 134 * sc2, h: 80 * sc2 };
  }

  // ---------- airplane ----------
  // A twin-prop mail plane, side view with a little 3/4 so the near wing shows.
  // s = scale (0.3 far away .. 1.2 close), dir 1 = flying right. o: { t, gear 0..1, pitch (radians), lights, bank }
  function drawPlane(ctx, x, y, s, C, o) {
    o = o || {};
    C = C || COMPANIES[0];
    const dir = o.dir || 1, t = o.t || 0;
    ctx.save();
    ctx.translate(x, y); ctx.scale(s * dir, s); ctx.rotate(-(o.pitch || 0));
    // fuselage
    const fus = () => {
      ctx.beginPath();
      ctx.moveTo(-112, -27);                                     // tail top
      ctx.quadraticCurveTo(-70, -30, -20, -30);
      ctx.lineTo(70, -30);
      ctx.bezierCurveTo(96, -30, 112, -22, 116, -12);           // nose
      ctx.bezierCurveTo(118, -4, 110, 4, 92, 6);
      ctx.lineTo(-40, 6);
      ctx.quadraticCurveTo(-85, 4, -114, -16);                   // belly sweeps up to the tail
      ctx.closePath();
    };
    // two-tone: company colour on top, pale belly
    ctx.save(); fus(); ctx.clip();
    const top = ctx.createLinearGradient(0, -30, 0, 6);
    top.addColorStop(0, shade(C.body, 0.25)); top.addColorStop(0.55, C.body); top.addColorStop(0.56, C.trim); top.addColorStop(1, shade(C.trim, -0.18));
    ctx.fillStyle = top; ctx.fillRect(-120, -34, 240, 44);
    if (C.body2) { const g2 = ctx.createLinearGradient(-110, 0, 110, 0); g2.addColorStop(0, rgba(C.body2, 0.85)); g2.addColorStop(1, rgba(C.body2, 0)); ctx.fillStyle = g2; ctx.fillRect(-120, -34, 240, 19); }
    if (C.stripes) { ctx.fillStyle = rgba(C.trim === '#ffffff' ? '#d4202f' : C.stripe, 0.85); for (let sx = -130; sx < 130; sx += 18) { ctx.beginPath(); ctx.moveTo(sx, -15); ctx.lineTo(sx + 7, -15); ctx.lineTo(sx + 17, -34); ctx.lineTo(sx + 10, -34); ctx.closePath(); ctx.fill(); } }
    if (C.stars) { ctx.fillStyle = 'rgba(255,240,190,0.85)'; for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc(-110 + ((i * 47.3) % 220), -30 + ((i * 13.7) % 15), 0.6 + (i % 3) * 0.4, 0, TAU); ctx.fill(); } }
    // cheatline
    ctx.fillStyle = C.stripe; ctx.fillRect(-120, -15, 240, 3.2);
    if (C.shine) { const sh = ctx.createLinearGradient(-60, -30, 40, 6); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(0.5, 'rgba(255,255,240,0.45)'); sh.addColorStop(0.65, 'rgba(255,255,255,0)'); ctx.fillStyle = sh; ctx.fillRect(-120, -34, 240, 44); }
    // soft shading under the belly
    const bel = ctx.createLinearGradient(0, -6, 0, 6); bel.addColorStop(0, 'rgba(0,0,0,0)'); bel.addColorStop(1, 'rgba(0,0,0,0.2)'); ctx.fillStyle = bel; ctx.fillRect(-120, -6, 240, 14);
    ctx.restore();
    fus(); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.1 / s; ctx.stroke();
    // cockpit windows
    ctx.fillStyle = '#1d2a44';
    ctx.beginPath(); ctx.moveTo(84, -26); ctx.lineTo(97, -26); ctx.quadraticCurveTo(105, -24, 108, -17); ctx.lineTo(86, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(160,210,255,0.55)'; ctx.beginPath(); ctx.moveTo(87, -25); ctx.lineTo(93, -25); ctx.lineTo(89, -18); ctx.lineTo(86, -18); ctx.closePath(); ctx.fill();
    // windows, and a cargo door just behind the cockpit
    ctx.fillStyle = '#25344f';
    for (let wx = -92; wx <= 50; wx += 11) { rr(ctx, wx, -25, 6, 7, 2.5); ctx.fill(); }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9 / s; rr(ctx, 62, -27, 16, 27, 2.5); ctx.stroke();
    ctx.fillStyle = '#c9ced6'; ctx.fillRect(64, -14, 2.5, 2);
    // company name along the body
    ctx.save(); ctx.scale(dir, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const NAME_X = -54, NAME_W = 58;                  // the body is this wide at the lettering's height
    const fs = fitText(ctx, C.short, NAME_W, 9, 900);
    ctx.font = `900 ${fs}px ${FONT}`;
    const squeeze = Math.min(1, NAME_W / Math.max(1, ctx.measureText(C.short).width));   // still too long at the smallest size: squeeze it
    ctx.save(); ctx.translate(dir * NAME_X, -6.2); ctx.scale(squeeze, 1);
    if (C.plate) { const tw = ctx.measureText(C.short).width + 8; ctx.fillStyle = 'rgba(255,255,255,0.95)'; rr(ctx, -tw / 2, -5.3, tw, 10.5, 3); ctx.fill(); }
    ctx.fillStyle = C.plate ? C.text : shade(C.body, -0.12);
    ctx.fillText(C.short, 0, 0);
    ctx.restore();
    ctx.restore();
    // tail fin with the logo
    const fin = () => { ctx.beginPath(); ctx.moveTo(-112, -27); ctx.lineTo(-124, -66); ctx.quadraticCurveTo(-123, -70, -118, -70); ctx.lineTo(-104, -70); ctx.quadraticCurveTo(-98, -58, -80, -29); ctx.closePath(); };
    paintBody(ctx, C, -126, -71, 48, 44, fin);
    logo(ctx, C, -108, -52, 8.5);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-117, -70, 1.6, 0, TAU); ctx.fill();
    // tailplane: seen edge-on from the side, a slim level airfoil
    const tp = () => { ctx.beginPath(); ctx.moveTo(-122, -21); ctx.quadraticCurveTo(-112, -24.5, -96, -23.5); ctx.quadraticCurveTo(-90, -22, -96, -19.5); ctx.lineTo(-121, -18.5); ctx.quadraticCurveTo(-124, -19.5, -122, -21); ctx.closePath(); };
    tp(); ctx.fillStyle = shade(C.trim, -0.1); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8 / s; ctx.stroke();
    // landing gear (lowered when arriving)
    const gear = Math.max(0, Math.min(1, o.gear || 0));
    if (gear > 0.02) {
      ctx.save(); ctx.globalAlpha = Math.min(1, gear * 1.5);
      // short struts: the wheels tuck right up under the belly
      const gl = 3 * gear;
      ctx.fillStyle = '#5b616b';
      ctx.fillRect(-6, 4, 4, 2 + gl); ctx.fillRect(86.5, 4, 3, 1.5 + gl);
      wheel(ctx, -4, 9.5 + gl, 5.5, (o.roll || 0)); wheel(ctx, 88, 8.8 + gl, 4.4, (o.roll || 0));
      ctx.restore();
    }
    // wing: seen from the side it's a slim, level airfoil along the lower body
    // sits just under the stripe that splits the colour top from the pale belly
    const wing = () => { ctx.beginPath(); ctx.moveTo(-20, -8.5); ctx.quadraticCurveTo(6, -12, 36, -11.5); ctx.quadraticCurveTo(48, -10.5, 48, -5.5); ctx.quadraticCurveTo(47, -1, 34, -0.5); ctx.lineTo(-18, -2.5); ctx.quadraticCurveTo(-22, -4.5, -20, -8.5); ctx.closePath(); };
    ctx.save(); wing(); ctx.clip();
    const wg = ctx.createLinearGradient(0, -12, 0, 0); wg.addColorStop(0, shade(C.trim, 0.15)); wg.addColorStop(1, shade(C.trim, -0.25));
    ctx.fillStyle = wg; ctx.fillRect(-24, -14, 76, 16);
    ctx.fillStyle = C.stripe; ctx.fillRect(-22, -6.5, 72, 1.2);
    ctx.restore();
    wing(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.9 / s; ctx.stroke();
    // nav light at the wingtip (red, blinking)
    if (o.lights !== false) {
      const on = Math.sin(t * 6) > 0.3;
      ctx.fillStyle = on ? '#ff3b30' : '#7a1d18'; ctx.beginPath(); ctx.arc(45, -5.5, 2, 0, TAU); ctx.fill();
      if (on) { const gl = ctx.createRadialGradient(45, -5.5, 0, 45, -5.5, 14); gl.addColorStop(0, 'rgba(255,70,60,0.6)'); gl.addColorStop(1, 'rgba(255,70,60,0)'); ctx.fillStyle = gl; ctx.fillRect(31, -19.5, 28, 28); }
      const bcn = Math.sin(t * 3.1) > 0.85;
      ctx.fillStyle = bcn ? '#ffffff' : '#9aa3ae'; ctx.beginPath(); ctx.arc(-30, -31, 1.8, 0, TAU); ctx.fill();
      if (bcn) { const gl = ctx.createRadialGradient(-30, -31, 0, -30, -31, 12); gl.addColorStop(0, 'rgba(255,255,255,0.8)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gl; ctx.fillRect(-42, -43, 24, 24); }
      if (o.landingLight) { const ll = ctx.createRadialGradient(118, -4, 0, 150, 10, 60); ll.addColorStop(0, 'rgba(255,250,220,0.7)'); ll.addColorStop(1, 'rgba(255,250,220,0)'); ctx.fillStyle = ll; ctx.beginPath(); ctx.moveTo(116, -8); ctx.lineTo(200, -30); ctx.lineTo(200, 40); ctx.closePath(); ctx.fill(); }
    }
    // engine hanging under the wing on a short pylon
    ctx.fillStyle = shade(C.trim, -0.3); ctx.fillRect(20, -2, 10, 3);
    const ng = ctx.createLinearGradient(0, 1, 0, 13); ng.addColorStop(0, shade(C.body, 0.22)); ng.addColorStop(1, shade(C.body2 || C.body, -0.3));
    ctx.fillStyle = ng; rr(ctx, 10, 1, 36, 12, [3, 6, 6, 3]); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8 / s; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(39, 2.5, 1, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(13, 2.5, 24, 1.2);
    ctx.fillStyle = C.stripe; ctx.beginPath(); ctx.moveTo(46, 1.5); ctx.quadraticCurveTo(54, 7, 46, 12.5); ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.28; ctx.fillStyle = '#d8dde6'; ctx.beginPath(); ctx.ellipse(50, 7, 2.6, 15, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.55; ctx.strokeStyle = '#3a3f47'; ctx.lineWidth = 2;
    const pa = t * 40; ctx.beginPath(); ctx.moveTo(50, 7 + Math.cos(pa) * 14); ctx.lineTo(50, 7 - Math.cos(pa) * 14); ctx.stroke();
    ctx.restore();
    // snow dusting on top of the body
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.moveTo(-60, -29.5); ctx.quadraticCurveTo(0, -33, 60, -30); ctx.quadraticCurveTo(0, -30.5, -60, -29.5); ctx.fill();
    ctx.restore();
    // what you'd click: the body
    return { x: x - 125 * s, y: y - 72 * s, w: 245 * s, h: 110 * s };
  }
  // small puffs behind a plane in the cold air
  function drawTrail(ctx, pts, s) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = (1 - i / pts.length) * 0.5;
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(p[0], p[1], (3 + i * 0.4) * s, 0, TAU); ctx.fill();
    }
  }

  // ---------- avatars ----------
  const AVATARS = [
    { id: 'snowman', name: 'Snowman', rarity: 'common', bg: '#bfe3ff' },
    { id: 'penguin', name: 'Penguin', rarity: 'common', bg: '#9fd4ff' },
    { id: 'reindeer', name: 'Reindeer', rarity: 'uncommon', bg: '#ffd9a8' },
    { id: 'polar-bear', name: 'Polar Bear', rarity: 'uncommon', bg: '#a9d8ef' },
    { id: 'gingerbread', name: 'Gingerbread', rarity: 'uncommon', bg: '#ffe1c2' },
    { id: 'fox', name: 'Arctic Fox', rarity: 'rare', bg: '#cfe6ff' },
    { id: 'owl', name: 'Snowy Owl', rarity: 'rare', bg: '#d8d0ff' },
    { id: 'husky', name: 'Husky', rarity: 'rare', bg: '#b5ecd6' },
    { id: 'cardinal', name: 'Cardinal', rarity: 'epic', bg: '#e3f4e1' },
    { id: 'bunny', name: 'Snow Bunny', rarity: 'epic', bg: '#ffd3e6' },
    { id: 'seal', name: 'Seal Pup', rarity: 'epic', bg: '#c7e9f7' },
    { id: 'yeti', name: 'Yeti', rarity: 'legendary', bg: '#8ec5ff' },
    // Christmas characters and things
    { id: 'tree', name: 'Christmas Tree', rarity: 'common', bg: '#fff1c9' },
    { id: 'present', name: 'Present', rarity: 'common', bg: '#d7ecff' },
    { id: 'ornament', name: 'Ornament', rarity: 'uncommon', bg: '#1f3a6b' },
    { id: 'cocoa', name: 'Hot Cocoa', rarity: 'uncommon', bg: '#ffe2c4' },
    { id: 'wreath', name: 'Wreath', rarity: 'uncommon', bg: '#fff3e0' },
    { id: 'elf', name: 'Elf', rarity: 'rare', bg: '#ffe7ef' },
    { id: 'snow-globe', name: 'Snow Globe', rarity: 'rare', bg: '#cfe1ff' },
    { id: 'nutcracker', name: 'Nutcracker', rarity: 'epic', bg: '#dff3ff' },
    { id: 'angel', name: 'Angel', rarity: 'epic', bg: '#2a3f78' },
    { id: 'santa', name: 'Santa', rarity: 'legendary', bg: '#d6ecff' },
    { id: 'kid', name: 'Snow Day Kid', rarity: 'common', bg: '#cfe8ff' },
    { id: 'candy-cane', name: 'Candy Cane', rarity: 'common', bg: '#e8f6ff' },
    { id: 'snowflake', name: 'Snowflake', rarity: 'uncommon', bg: '#3d6fb8' },
    { id: 'stocking', name: 'Stocking', rarity: 'uncommon', bg: '#fff1dc' },
    { id: 'jingle-bell', name: 'Jingle Bell', rarity: 'rare', bg: '#2a6b45' },
    { id: 'cookies', name: 'Cookies & Milk', rarity: 'rare', bg: '#ffe9d6' },
    { id: 'star', name: 'Christmas Star', rarity: 'epic', bg: '#22305e' },
    { id: 'mrs-claus', name: 'Mrs. Claus', rarity: 'legendary', bg: '#ffe0ea' },
    { id: 'spirit', name: 'Christmas Spirit', rarity: 'spirit', bg: '#5a1020' },
  ];
  const AVATAR = Object.fromEntries(AVATARS.map((a) => [a.id, a]));
  const RARITY_RING = { common: '#c3cad6', uncommon: '#3fd16b', rare: '#3d8bff', epic: '#a65cff', legendary: '#ffb020', spirit: '#ff5470' };

  function eye(ctx, x, y, r, col) {
    ctx.fillStyle = col || '#1b1d22'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, TAU); ctx.fill();
  }
  function blush(ctx, x, y, r) { ctx.fillStyle = 'rgba(255,120,140,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.fill(); }
  function face(ctx, id, r) {
    const k = r / 20;    // drawn on a 20-radius grid
    ctx.save(); ctx.scale(k, k);
    switch (id) {
      case 'snowman':
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 4, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = '#202328'; rr(ctx, -10, -15, 20, 5, 1.5); ctx.fill(); rr(ctx, -7, -26, 14, 13, 2); ctx.fill();
        ctx.fillStyle = '#d4202f'; ctx.fillRect(-7, -15.5, 14, 2.6);
        eye(ctx, -5, 1, 1.7); eye(ctx, 5, 1, 1.7);
        ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(11, 6.5); ctx.lineTo(0, 7.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#202328'; for (const [mx, my] of [[-5, 11], [-2, 12.5], [2, 12.5], [5, 11]]) { ctx.beginPath(); ctx.arc(mx, my, 0.9, 0, TAU); ctx.fill(); }
        blush(ctx, -8.5, 6.5, 2.2); blush(ctx, 8.5, 6.5, 2.2);
        break;
      case 'penguin':
        ctx.fillStyle = '#1f2430'; ctx.beginPath(); ctx.arc(0, 4, 17, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-5, 4, 7, 9, 0.2, 0, TAU); ctx.ellipse(5, 4, 7, 9, -0.2, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 11, 9, 8, 0, 0, TAU); ctx.fill();
        eye(ctx, -5, 2, 2); eye(ctx, 5, 2, 2);
        ctx.fillStyle = '#ffa21f'; ctx.beginPath(); ctx.moveTo(-3.5, 7); ctx.lineTo(3.5, 7); ctx.lineTo(0, 11); ctx.closePath(); ctx.fill();
        blush(ctx, -9, 8, 2.2); blush(ctx, 9, 8, 2.2);
        break;
      case 'reindeer':
        ctx.strokeStyle = '#7a4a1f'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-11, -19); ctx.moveTo(-9, -14); ctx.lineTo(-15, -14); ctx.moveTo(-10, -17); ctx.lineTo(-7, -22);
        ctx.moveTo(6, -8); ctx.lineTo(11, -19); ctx.moveTo(9, -14); ctx.lineTo(15, -14); ctx.moveTo(10, -17); ctx.lineTo(7, -22); ctx.stroke();
        ctx.fillStyle = '#a8703c'; ctx.beginPath(); ctx.ellipse(-12, -3, 4, 2.4, -0.5, 0, TAU); ctx.ellipse(12, -3, 4, 2.4, 0.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, 3, 11, 13, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e9c79e'; ctx.beginPath(); ctx.ellipse(0, 10, 7, 5.5, 0, 0, TAU); ctx.fill();
        eye(ctx, -4.5, 0, 1.8); eye(ctx, 4.5, 0, 1.8);
        ctx.fillStyle = '#e0202c'; ctx.beginPath(); ctx.arc(0, 7, 3.2, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-1, 6, 1, 0, TAU); ctx.fill();
        break;
      case 'polar-bear':
        ctx.fillStyle = '#f7f4ee'; ctx.beginPath(); ctx.arc(-10, -9, 4.5, 0, TAU); ctx.arc(10, -9, 4.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e6dfd2'; ctx.beginPath(); ctx.arc(-10, -9, 2.2, 0, TAU); ctx.arc(10, -9, 2.2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f7f4ee'; ctx.beginPath(); ctx.arc(0, 3, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ece5d8'; ctx.beginPath(); ctx.ellipse(0, 8, 7, 5.5, 0, 0, TAU); ctx.fill();
        eye(ctx, -5, 0, 1.7); eye(ctx, 5, 0, 1.7);
        ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.ellipse(0, 6, 2.8, 2, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#1b1d22'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, 10); ctx.arc(-1.6, 10, 1.6, 0, Math.PI); ctx.moveTo(0, 10); ctx.arc(1.6, 10, 1.6, Math.PI, 0, true); ctx.stroke();
        break;
      case 'gingerbread':
        ctx.fillStyle = '#b9773d'; ctx.beginPath(); ctx.arc(0, 3, 15, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.setLineDash([2, 1.6]); ctx.beginPath(); ctx.arc(0, 3, 12.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5, 0, 1.9, 0, TAU); ctx.arc(5, 0, 1.9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#3a2210'; ctx.beginPath(); ctx.arc(-5, 0.3, 1, 0, TAU); ctx.arc(5, 0.3, 1, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 4, 5.5, 0.3, Math.PI - 0.3); ctx.stroke();
        ctx.fillStyle = '#e23a4c'; ctx.beginPath(); ctx.arc(-8.5, 6, 1.8, 0, TAU); ctx.arc(8.5, 6, 1.8, 0, TAU); ctx.fill();
        break;
      case 'fox':
        ctx.fillStyle = '#eef3f8'; ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(-12, -19); ctx.lineTo(-3, -8); ctx.closePath(); ctx.moveTo(15, -2); ctx.lineTo(12, -19); ctx.lineTo(3, -8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c8d4e2'; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-11, -14); ctx.lineTo(-6, -8); ctx.closePath(); ctx.moveTo(12, -4); ctx.lineTo(11, -14); ctx.lineTo(6, -8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f6f9fc'; ctx.beginPath(); ctx.moveTo(-15, -4); ctx.quadraticCurveTo(-16, 10, 0, 16); ctx.quadraticCurveTo(16, 10, 15, -4); ctx.quadraticCurveTo(0, -12, -15, -4); ctx.fill();
        ctx.strokeStyle = 'rgba(120,140,170,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
        eye(ctx, -5.5, 1, 1.8, '#2b3a55'); eye(ctx, 5.5, 1, 1.8, '#2b3a55');
        ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.ellipse(0, 10, 2.4, 1.7, 0, 0, TAU); ctx.fill();
        blush(ctx, -8, 6, 2); blush(ctx, 8, 6, 2);
        break;
      case 'owl':
        ctx.fillStyle = '#f5f5f2'; ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(-10, -17); ctx.lineTo(-5, -10); ctx.closePath(); ctx.moveTo(14, -8); ctx.lineTo(10, -17); ctx.lineTo(5, -10); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 3, 15, 0, TAU); ctx.fill();
        ctx.fillStyle = '#3b3f48'; for (const [sx, sy] of [[-9, 11], [-4, 14], [4, 14], [9, 11], [0, 12]]) { ctx.beginPath(); ctx.moveTo(sx - 1.5, sy); ctx.lineTo(sx, sy - 1.5); ctx.lineTo(sx + 1.5, sy); ctx.fill(); }
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(-5.5, 0, 4.4, 0, TAU); ctx.arc(5.5, 0, 4.4, 0, TAU); ctx.fill();
        eye(ctx, -5.5, 0, 2.4); eye(ctx, 5.5, 0, 2.4);
        ctx.fillStyle = '#3b3f48'; ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(2, 4); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill();
        break;
      case 'husky':
        ctx.fillStyle = '#6f7a8a'; ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-12, -18); ctx.lineTo(-3, -9); ctx.closePath(); ctx.moveTo(14, -2); ctx.lineTo(12, -18); ctx.lineTo(3, -9); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 3, 14.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(-4, -2, -11, 0); ctx.quadraticCurveTo(-12, 12, 0, 16); ctx.quadraticCurveTo(12, 12, 11, 0); ctx.quadraticCurveTo(4, -2, 0, -9); ctx.fill();
        eye(ctx, -5, 1, 2, '#2f8fe8'); eye(ctx, 5, 1, 2, '#2f8fe8');
        ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.ellipse(0, 7.5, 2.6, 1.9, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.ellipse(0, 12.5, 2, 2.6, 0, 0, TAU); ctx.fill();
        break;
      case 'cardinal':
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(-2, -12); ctx.lineTo(4, -21); ctx.lineTo(6, -11); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 3, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.moveTo(-9, -2); ctx.quadraticCurveTo(0, -5, 9, -2); ctx.lineTo(6, 9); ctx.quadraticCurveTo(0, 12, -6, 9); ctx.closePath(); ctx.fill();
        eye(ctx, -5, 0, 1.8, '#000'); eye(ctx, 5, 0, 1.8, '#000');
        ctx.fillStyle = '#ffa21f'; ctx.beginPath(); ctx.moveTo(-4, 3); ctx.lineTo(4, 3); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
        break;
      case 'bunny':
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-6, -14, 3.8, 10, -0.15, 0, TAU); ctx.ellipse(6, -14, 3.8, 10, 0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffc2d6'; ctx.beginPath(); ctx.ellipse(-6, -14, 1.9, 7, -0.15, 0, TAU); ctx.ellipse(6, -14, 1.9, 7, 0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 5, 13, 0, TAU); ctx.fill();
        eye(ctx, -5, 3, 1.9); eye(ctx, 5, 3, 1.9);
        ctx.fillStyle = '#ff8fb0'; ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(2, 8); ctx.lineTo(0, 10.5); ctx.closePath(); ctx.fill();
        blush(ctx, -8.5, 9, 2.2); blush(ctx, 8.5, 9, 2.2);
        break;
      case 'seal':
        ctx.fillStyle = '#9aa8b8'; ctx.beginPath(); ctx.arc(0, 4, 15, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(-4, -2, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#dfe6ee'; ctx.beginPath(); ctx.ellipse(-3, 9, 4.5, 3.6, 0, 0, TAU); ctx.ellipse(3, 9, 4.5, 3.6, 0, 0, TAU); ctx.fill();
        eye(ctx, -6, 1, 2.6); eye(ctx, 6, 1, 2.6);
        ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.ellipse(0, 6.5, 2.2, 1.5, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(40,50,60,0.55)'; ctx.lineWidth = 0.6;
        for (const s of [-1, 1]) for (const dy of [-1, 1.2]) { ctx.beginPath(); ctx.moveTo(s * 6, 9); ctx.lineTo(s * 12, 9 + dy * 1.4); ctx.stroke(); }
        break;
      case 'santa':
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(-13, -6); ctx.quadraticCurveTo(-4, -24, 12, -20); ctx.quadraticCurveTo(16, -12, 13, -6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(14, -18, 3.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffd7b8'; ctx.beginPath(); ctx.arc(0, 1, 10, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; rr(ctx, -14, -9, 28, 6, 3); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-11, 3); ctx.quadraticCurveTo(-13, 18, 0, 20); ctx.quadraticCurveTo(13, 18, 11, 3); ctx.quadraticCurveTo(6, 8, 0, 7); ctx.quadraticCurveTo(-6, 8, -11, 3); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-3.5, 6, 4.2, 2.2, 0.25, 0, TAU); ctx.ellipse(3.5, 6, 4.2, 2.2, -0.25, 0, TAU); ctx.fill();
        eye(ctx, -4, -0.5, 1.5); eye(ctx, 4, -0.5, 1.5);
        ctx.fillStyle = '#ff9c8a'; ctx.beginPath(); ctx.arc(0, 3, 2.2, 0, TAU); ctx.fill();
        blush(ctx, -7, 3, 2); blush(ctx, 7, 3, 2);
        break;
      case 'elf':
        ctx.fillStyle = '#2e9e4f'; ctx.beginPath(); ctx.moveTo(-12, -6); ctx.quadraticCurveTo(2, -30, 14, -16); ctx.lineTo(11, -6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(14, -16, 2.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffd7b8'; ctx.beginPath(); ctx.moveTo(-11, -1); ctx.lineTo(-18, -6); ctx.lineTo(-11, 4); ctx.closePath(); ctx.moveTo(11, -1); ctx.lineTo(18, -6); ctx.lineTo(11, 4); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 3, 11, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d4202f'; rr(ctx, -13, -8, 26, 5, 2.5); ctx.fill();
        ctx.fillStyle = '#7a4a1f'; ctx.beginPath(); ctx.arc(-8, -2, 3, 0, TAU); ctx.arc(8, -2, 3, 0, TAU); ctx.fill();
        eye(ctx, -4, 2, 1.6); eye(ctx, 4, 2, 1.6);
        ctx.strokeStyle = '#7a3a2a'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 6, 3.5, 0.2, Math.PI - 0.2); ctx.stroke();
        blush(ctx, -7, 6.5, 2); blush(ctx, 7, 6.5, 2);
        break;
      case 'nutcracker':
        ctx.fillStyle = '#d4202f'; rr(ctx, -9, -22, 18, 14, 3); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(-9, -11, 18, 2.5); ctx.beginPath(); ctx.arc(0, -16, 2.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1b1d22'; rr(ctx, -10.5, -9, 21, 3, 1.5); ctx.fill();
        ctx.fillStyle = '#ffe0c4'; rr(ctx, -9, -6, 18, 20, 4); ctx.fill();
        ctx.fillStyle = '#f2f2f2'; rr(ctx, -9, 6, 18, 9, [0, 0, 4, 4]); ctx.fill();
        ctx.fillStyle = '#1b1d22'; ctx.fillRect(-6, 7, 12, 2.2);
        for (const sx of [-4, -1.3, 1.3, 4]) { ctx.fillStyle = '#fff'; ctx.fillRect(sx - 1, 7.4, 1.8, 1.6); }
        eye(ctx, -4, -1, 1.5); eye(ctx, 4, -1, 1.5);
        ctx.fillStyle = '#e8a0a0'; ctx.beginPath(); ctx.arc(-6.5, 3, 1.6, 0, TAU); ctx.arc(6.5, 3, 1.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1b1d22'; ctx.beginPath(); ctx.moveTo(-6, 4.5); ctx.quadraticCurveTo(0, 2, 6, 4.5); ctx.quadraticCurveTo(0, 3.8, -6, 4.5); ctx.fill();
        ctx.fillStyle = '#ffcfa8'; ctx.beginPath(); ctx.arc(0, 1.5, 1.6, 0, TAU); ctx.fill();
        break;
      case 'angel':
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -15, 7, 2.2, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath(); ctx.moveTo(-6, 4); ctx.quadraticCurveTo(-22, -6, -18, 10); ctx.quadraticCurveTo(-12, 12, -6, 8); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(6, 4); ctx.quadraticCurveTo(22, -6, 18, 10); ctx.quadraticCurveTo(12, 12, 6, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -2, 10.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe0c4'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-8, 18); ctx.lineTo(-5, 8); ctx.lineTo(5, 8); ctx.lineTo(8, 18); ctx.closePath(); ctx.fill();
        eye(ctx, -3, 0, 1.3); eye(ctx, 3, 0, 1.3);
        ctx.strokeStyle = '#b5574a'; ctx.lineWidth = 0.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 3, 2.5, 0.3, Math.PI - 0.3); ctx.stroke();
        blush(ctx, -5, 3, 1.6); blush(ctx, 5, 3, 1.6);
        break;
      case 'tree':
        ctx.fillStyle = '#7a4a1f'; ctx.fillRect(-2.5, 12, 5, 6);
        ctx.fillStyle = '#2e8b4a';
        for (const [w, y0, y1] of [[15, 13, 1], [12, 5, -8], [9, -3, -15]]) { ctx.beginPath(); ctx.moveTo(-w, y0); ctx.lineTo(0, y1 - 4); ctx.lineTo(w, y0); ctx.closePath(); ctx.fill(); }
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-9, 2); ctx.quadraticCurveTo(0, 6, 8, -1); ctx.moveTo(-12, 10); ctx.quadraticCurveTo(0, 14, 12, 7); ctx.stroke();
        for (const [bx, by, c] of [[-5, 8, '#e23a4c'], [6, 3, '#3d8bff'], [-2, -4, '#ffd23f'], [9, 11, '#ff7ad9'], [-9, 12, '#ffd23f']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bx, by, 1.7, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? 2 : 4.6; ctx.lineTo(Math.cos(a) * rr2, -19 + Math.sin(a) * rr2); } ctx.closePath(); ctx.fill();
        break;
      case 'present':
        ctx.fillStyle = '#d4202f'; rr(ctx, -12, -4, 24, 19, 2); ctx.fill();
        ctx.fillStyle = '#e8343f'; rr(ctx, -14, -9, 28, 7, 2); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(-2, -9, 4, 24);
        ctx.beginPath(); ctx.ellipse(-5, -12, 5, 3, -0.5, 0, TAU); ctx.ellipse(5, -12, 5, 3, 0.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e0b32a'; ctx.beginPath(); ctx.arc(0, -10.5, 2.2, 0, TAU); ctx.fill();
        eye(ctx, -5, 5, 1.6); eye(ctx, 5, 5, 1.6);
        ctx.strokeStyle = '#5a0c14'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, 8, 2.6, 0.2, Math.PI - 0.2); ctx.stroke();
        break;
      case 'ornament': {
        ctx.fillStyle = '#c9ced6'; rr(ctx, -3.5, -17, 7, 5, 1); ctx.fill();
        ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -19, 2, 0, TAU); ctx.stroke();
        const og = ctx.createRadialGradient(-4, -4, 1, 0, 2, 15); og.addColorStop(0, '#ff8f9a'); og.addColorStop(0.5, '#d4202f'); og.addColorStop(1, '#7a0f18');
        ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, 2, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(-14, 0, 28, 2.4);
        ctx.fillStyle = '#ffffff'; for (const sx of [-8, 0, 8]) { ctx.beginPath(); ctx.arc(sx, 7, 1.3, 0, TAU); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(-6, -4, 3.5, 2, -0.6, 0, TAU); ctx.fill();
        break;
      }
      case 'cocoa':
        ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(12, 3, 5, -1.2, 1.2); ctx.stroke();
        ctx.fillStyle = '#d4202f'; rr(ctx, -12, -6, 24, 21, [2, 2, 6, 6]); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-12, 2, 24, 3);
        ctx.fillStyle = '#6b3a1a'; ctx.beginPath(); ctx.ellipse(0, -6, 12, 3, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffffff'; for (const [mx, my] of [[-5, -8], [1, -9], [6, -7.5], [-1, -6]]) { rr(ctx, mx - 2.4, my - 2, 4.8, 4, 1); ctx.fill(); }
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; for (const sx of [-4, 3]) { ctx.beginPath(); ctx.moveTo(sx, -12); ctx.bezierCurveTo(sx - 3, -15, sx + 3, -17, sx, -20); ctx.stroke(); }
        eye(ctx, -4, 9, 1.4); eye(ctx, 4, 9, 1.4);
        break;
      case 'snow-globe': {
        ctx.fillStyle = '#7a4a1f'; rr(ctx, -12, 10, 24, 7, 2); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(-12, 10, 24, 1.6);
        const gg = ctx.createRadialGradient(-4, -6, 1, 0, -1, 14); gg.addColorStop(0, 'rgba(255,255,255,0.9)'); gg.addColorStop(1, 'rgba(160,200,255,0.55)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, -1, 13, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 8, 10, 3.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2e8b4a'; ctx.beginPath(); ctx.moveTo(-5, 7); ctx.lineTo(0, -7); ctx.lineTo(5, 7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; for (const [fx, fy] of [[-8, -6], [6, -9], [8, 0], [-6, 2], [2, -12], [-2, -3]]) { ctx.beginPath(); ctx.arc(fx, fy, 0.9, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -1, 10, -2.6, -1.8); ctx.stroke();
        break;
      }
      case 'wreath':
        for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; ctx.fillStyle = i % 2 ? '#2e8b4a' : '#1f6e3a'; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 11, 1 + Math.sin(a) * 11, 4.4, 2.4, a + 0.9, 0, TAU); ctx.fill(); }
        for (const a of [0.4, 1.6, 2.6, 3.7, 4.9, 5.8]) { ctx.fillStyle = '#e23a4c'; ctx.beginPath(); ctx.arc(Math.cos(a) * 11, 1 + Math.sin(a) * 11, 1.8, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(-6, 7); ctx.lineTo(-6, 15); ctx.closePath(); ctx.moveTo(0, 11); ctx.lineTo(6, 7); ctx.lineTo(6, 15); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-1, 12); ctx.lineTo(-4, 20); ctx.lineTo(-1.5, 19); ctx.closePath(); ctx.moveTo(1, 12); ctx.lineTo(4, 20); ctx.lineTo(1.5, 19); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 11, 2, 0, TAU); ctx.fill();
        break;
      case 'kid':
        ctx.fillStyle = '#ffd7b8'; ctx.beginPath(); ctx.arc(0, 3, 11, 0, TAU); ctx.fill();
        ctx.fillStyle = '#3d8bff'; ctx.beginPath(); ctx.arc(0, -3, 12, Math.PI, 0); ctx.fill(); rr(ctx, -13, -5, 26, 5, 2.5); ctx.fill();
        ctx.fillStyle = '#ffffff'; for (let i = -12; i <= 10; i += 5) ctx.fillRect(i, -4.5, 2.5, 4);
        ctx.beginPath(); ctx.arc(0, -16, 3.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d4202f'; rr(ctx, -12, 11, 24, 6, 3); ctx.fill(); ctx.fillRect(4, 13, 5, 9);
        eye(ctx, -4, 3, 1.6); eye(ctx, 4, 3, 1.6);
        ctx.strokeStyle = '#7a3a2a'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 6, 3, 0.25, Math.PI - 0.25); ctx.stroke();
        blush(ctx, -7, 6.5, 2.2); blush(ctx, 7, 6.5, 2.2);
        break;
      case 'candy-cane': {
        const cane = () => { ctx.beginPath(); ctx.moveTo(4, 18); ctx.lineTo(4, -6); ctx.arc(-3, -6, 7, 0, Math.PI, true); ctx.lineTo(-10, -1); };
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(120,20,30,0.35)'; ctx.lineWidth = 9; cane(); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7.5; cane(); ctx.stroke();
        ctx.save(); ctx.lineCap = 'butt'; ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 7.5; ctx.setLineDash([3.2, 3.2]); cane(); ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#2e8b4a'; ctx.beginPath(); ctx.ellipse(-1, 6, 5, 2.2, -0.5, 0, TAU); ctx.ellipse(9, 6, 5, 2.2, 0.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e23a4c'; ctx.beginPath(); ctx.arc(4, 6, 2.2, 0, TAU); ctx.fill();
        break;
      }
      case 'snowflake':
        ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round'; ctx.lineWidth = 2.4;
        for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 - Math.PI / 2; const ex = Math.cos(a) * 15, ey = Math.sin(a) * 15;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
          for (const f of [0.5, 0.75]) { const bx = ex * f, by = ey * f, l = 5 * (1.1 - f); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.8) * l, by + Math.sin(a + 0.8) * l); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.8) * l, by + Math.sin(a - 0.8) * l); ctx.stroke(); } }
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
        eye(ctx, -1.8, -0.5, 0.9); eye(ctx, 1.8, -0.5, 0.9);
        break;
      case 'stocking':
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(6, -10); ctx.lineTo(6, 6); ctx.quadraticCurveTo(14, 6, 14, 12); ctx.quadraticCurveTo(14, 18, 4, 18); ctx.lineTo(-2, 18); ctx.quadraticCurveTo(-7, 18, -7, 12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; rr(ctx, -9, -17, 17, 8, 3); ctx.fill();
        ctx.fillStyle = '#2e8b4a'; for (let i = 0; i < 3; i++) ctx.fillRect(-7, -4 + i * 6, 13, 2);
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(10, 12, 2, 0, TAU); ctx.fill();
        // a candy cane peeking out
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, -15); ctx.lineTo(4, -21); ctx.arc(1.5, -21, 2.5, 0, Math.PI, true); ctx.stroke();
        break;
      case 'jingle-bell': {
        const bg2 = ctx.createRadialGradient(-5, -4, 1, 0, 2, 15); bg2.addColorStop(0, '#fff2b0'); bg2.addColorStop(0.5, '#ffc92e'); bg2.addColorStop(1, '#b8860b');
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-10, -18); ctx.lineTo(-9, -10); ctx.closePath(); ctx.moveTo(0, -12); ctx.lineTo(10, -18); ctx.lineTo(9, -10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(0, 3, 13, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8a6208'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-12, 2); ctx.quadraticCurveTo(0, 6, 12, 2); ctx.stroke();
        ctx.fillStyle = '#5a3f05'; ctx.beginPath(); ctx.arc(0, 9, 2.2, 0, TAU); ctx.fill(); ctx.fillRect(-0.8, 9, 1.6, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(-5, -4, 3.5, 2, -0.6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.arc(0, -12, 2.4, 0, TAU); ctx.fill();
        break;
      }
      case 'cookies':
        ctx.fillStyle = '#ffffff'; rr(ctx, 3, -12, 12, 26, [3, 3, 2, 2]); ctx.fill();
        ctx.fillStyle = '#e8eef5'; ctx.fillRect(3, -6, 12, 1.4);
        ctx.fillStyle = 'rgba(180,210,240,0.6)'; ctx.fillRect(13, -10, 1.6, 22);
        ctx.fillStyle = '#c98a4a'; ctx.beginPath(); ctx.arc(-6, 4, 10, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e3aa6a'; ctx.beginPath(); ctx.arc(-6, 4, 8, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4a2a10'; for (const [cx2, cy2] of [[-10, 0], [-4, -1], [-8, 7], [-2, 6], [-6, 3]]) { ctx.beginPath(); ctx.arc(cx2, cy2, 1.3, 0, TAU); ctx.fill(); }
        eye(ctx, -9, 2, 1.1); eye(ctx, -3, 2, 1.1);
        ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(-6, 5, 2.2, 0.2, Math.PI - 0.2); ctx.stroke();
        break;
      case 'star': {
        ctx.fillStyle = 'rgba(255,220,120,0.35)'; ctx.beginPath(); ctx.arc(0, 1, 17, 0, TAU); ctx.fill();
        const sg = ctx.createRadialGradient(-3, -3, 1, 0, 1, 16); sg.addColorStop(0, '#fff6c2'); sg.addColorStop(1, '#ffb81f');
        ctx.fillStyle = sg; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r2 = i % 2 ? 6.5 : 15.5; ctx.lineTo(Math.cos(a) * r2, 2 + Math.sin(a) * r2); }
        ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#d6900f'; ctx.lineWidth = 1; ctx.stroke();
        eye(ctx, -3, 1, 1.4); eye(ctx, 3, 1, 1.4);
        ctx.strokeStyle = '#8a5208'; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 4, 2.4, 0.25, Math.PI - 0.25); ctx.stroke();
        ctx.fillStyle = '#fff'; for (const [px2, py2] of [[-13, -12], [13, -10], [12, 14]]) { ctx.beginPath(); ctx.arc(px2, py2, 1, 0, TAU); ctx.fill(); }
        break;
      }
      case 'spirit': {
        // a glowing little Christmas spirit with a holly crown, surrounded by sparkles
        const glow = ctx.createRadialGradient(0, 2, 2, 0, 2, 20); glow.addColorStop(0, 'rgba(255,235,160,0.9)'); glow.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 2, 20, 0, TAU); ctx.fill();
        const body = ctx.createRadialGradient(-3, -2, 1, 0, 3, 14); body.addColorStop(0, '#ffffff'); body.addColorStop(0.7, '#fff3d0'); body.addColorStop(1, '#ffd98a');
        ctx.fillStyle = body; ctx.beginPath();
        ctx.moveTo(0, -11); ctx.bezierCurveTo(10, -11, 12, 0, 11, 8); ctx.quadraticCurveTo(9, 14, 5, 12); ctx.quadraticCurveTo(2, 17, -1, 13); ctx.quadraticCurveTo(-5, 17, -7, 12); ctx.quadraticCurveTo(-12, 12, -11, 6); ctx.bezierCurveTo(-12, -2, -9, -11, 0, -11);
        ctx.fill();
        eye(ctx, -3.6, 0.5, 1.5, '#3a2410'); eye(ctx, 3.6, 0.5, 1.5, '#3a2410');
        ctx.strokeStyle = '#a5541c'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 3.5, 2.8, 0.2, Math.PI - 0.2); ctx.stroke();
        blush(ctx, -6.5, 4.5, 2); blush(ctx, 6.5, 4.5, 2);
        // holly crown
        ctx.fillStyle = '#1e9a48';
        for (const [lx, rot] of [[-5, -0.5], [5, 0.5], [0, 0]]) { ctx.save(); ctx.translate(lx, -11); ctx.rotate(rot); ctx.beginPath(); ctx.ellipse(0, -2.5, 2.4, 4.6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = '#e0202f'; for (const bx of [-2.2, 2.2, 0]) { ctx.beginPath(); ctx.arc(bx, bx ? -11.5 : -13.5, 1.8, 0, TAU); ctx.fill(); }
        // sparkles
        ctx.fillStyle = '#fff6c2';
        for (const [sx, sy, sr] of [[-14, -10, 2.4], [14, -6, 2], [12, 12, 1.6], [-13, 11, 1.8]]) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = i % 2 ? sr * 0.35 : sr; ctx.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
        break;
      }
      case 'mrs-claus':
        ctx.fillStyle = '#eef0f4'; ctx.beginPath(); ctx.arc(0, -10, 6, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 2, 14, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
        ctx.fillStyle = '#ffd7b8'; ctx.beginPath(); ctx.arc(0, 3, 10.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#eef0f4'; ctx.beginPath(); ctx.ellipse(-10, 4, 3.5, 7, 0.2, 0, TAU); ctx.ellipse(10, 4, 3.5, 7, -0.2, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#b08a3a'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(-4, 1.5, 2.8, 0, TAU); ctx.arc(4, 1.5, 2.8, 0, TAU); ctx.moveTo(-1.2, 1.5); ctx.lineTo(1.2, 1.5); ctx.stroke();
        eye(ctx, -4, 1.5, 1.2); eye(ctx, 4, 1.5, 1.2);
        ctx.strokeStyle = '#b5574a'; ctx.lineWidth = 1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 6, 3, 0.25, Math.PI - 0.25); ctx.stroke();
        blush(ctx, -6.5, 6.5, 2); blush(ctx, 6.5, 6.5, 2);
        ctx.fillStyle = '#d4202f'; rr(ctx, -12, 13, 24, 6, 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-12, 13, 24, 1.8);
        break;
      case 'yeti':
        ctx.fillStyle = '#e8f2fb';
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU, rr2 = i % 2 ? 15.5 : 17.5; const px = Math.cos(a) * rr2, py = 3 + Math.sin(a) * rr2; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        ctx.fill();
        ctx.fillStyle = '#6f94c4'; ctx.beginPath(); ctx.ellipse(0, 4, 10, 9, 0, 0, TAU); ctx.fill();
        eye(ctx, -4, 1, 1.9, '#0e1a2b'); eye(ctx, 4, 1, 1.9, '#0e1a2b');
        ctx.fillStyle = '#1d2f4a'; ctx.beginPath(); ctx.arc(0, 7, 4.5, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(-3, 7, 2, 2.2); ctx.fillRect(1, 7, 2, 2.2);
        ctx.fillStyle = '#1d2f4a'; ctx.fillRect(-6.5, -3.5, 4.5, 1.4); ctx.fillRect(2, -3.5, 4.5, 1.4);
        break;
    }
    ctx.restore();
  }
  // o: { online, ring (rarity colour by default), name, wave 0..1, t, hover, size }
  function drawAvatar(ctx, x, y, r, id, o) {
    o = o || {};
    const A = AVATAR[id] || AVATARS[0];
    ctx.save();
    // soft shadow
    ctx.fillStyle = 'rgba(15,25,45,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + r * 1.02, r * 0.85, r * 0.2, 0, 0, TAU); ctx.fill();
    // circle with the character, clipped
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    const bg = ctx.createLinearGradient(0, y - r, 0, y + r); bg.addColorStop(0, shade(A.bg, 0.35)); bg.addColorStop(1, A.bg);
    ctx.fillStyle = bg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.translate(x, y + r * 0.08);
    face(ctx, A.id, r * 0.95);
    ctx.restore();
    // ring: rarity colour, thicker on hover
    let ring = o.ring || RARITY_RING[A.rarity];
    if (!o.ring && A.rarity === 'spirit' && ctx.createConicGradient) {
      const cg = ctx.createConicGradient((o.t || 0) * 1.5, x, y);
      ['#ff3d5a', '#ffd23f', '#2ecc71', '#ff3d5a', '#ffd23f', '#2ecc71', '#ff3d5a'].forEach((c, i, a) => cg.addColorStop(i / (a.length - 1), c));
      ring = cg;
    }
    ctx.strokeStyle = ring; ctx.lineWidth = Math.max(2, r * 0.13) * (o.hover ? 1.4 : 1);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    // online dot
    if (o.online != null) {
      const dx = x + r * 0.72, dy = y + r * 0.72, dr = Math.max(3, r * 0.24);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(dx, dy, dr + 1.6, 0, TAU); ctx.fill();
      ctx.fillStyle = o.online ? '#2ecc5b' : '#9aa3ae'; ctx.beginPath(); ctx.arc(dx, dy, dr, 0, TAU); ctx.fill();
    }
    // a waving mitten
    if (o.wave) {
      const a = Math.sin((o.t || 0) * 12) * 0.55 * o.wave;
      ctx.save(); ctx.translate(x - r * 1.05, y - r * 0.2); ctx.rotate(-0.5 + a);
      ctx.fillStyle = '#d4202f'; rr(ctx, -r * 0.28, -r * 0.62, r * 0.56, r * 0.62, r * 0.22); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.3, r * 0.14, r * 0.22, -0.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; rr(ctx, -r * 0.3, -r * 0.05, r * 0.6, r * 0.2, r * 0.08); ctx.fill();
      ctx.restore();
    }
    // name tag
    if (o.name) {
      ctx.font = `700 ${Math.max(9, r * 0.5)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(o.name).width + 10, ty = y + r + 9;
      ctx.fillStyle = 'rgba(16,24,40,0.72)'; rr(ctx, x - tw / 2, ty - 7, tw, 14, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillText(o.name, x, ty + 0.5);
    }
    ctx.restore();
    return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
  }

  // ---------- speech bubble ----------
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/), lines = [];
    let cur = '';
    for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
    if (cur) lines.push(cur);
    return lines.slice(0, 4);
  }
  // tail points at (x, y). o: { a (alpha), pop 0..1 }
  function drawBubble(ctx, x, y, text, o) {
    o = o || {};
    ctx.save();
    ctx.globalAlpha = o.a == null ? 1 : o.a;
    ctx.font = `600 13px ${FONT}`;
    const lines = wrap(ctx, text, 180);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 22, lh = 17, h = lines.length * lh + 12;
    const pop = o.pop == null ? 1 : o.pop, sc = 0.6 + 0.4 * pop;
    ctx.translate(x, y); ctx.scale(sc, sc);
    const bx = Math.max(-w + 24, Math.min(-18, -w / 2)), by = -h - 11;
    ctx.shadowColor = 'rgba(10,20,40,0.28)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#ffffff';
    rr(ctx, bx, by, w, h, 10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-7, by + h - 1); ctx.lineTo(0, -1); ctx.lineTo(5, by + h - 1); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#1d2433'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, bx + 11, by + 6 + lh / 2 + i * lh + 0.5));
    ctx.restore();
    return { x: x + bx, y: y + by, w, h: h + 11 };
  }

  // ---------- "a friend unlocked something" toast ----------
  // o: { a, avatar, rarity }
  function drawFriendToast(ctx, x, y, title, sub, o) {
    o = o || {};
    ctx.save(); ctx.globalAlpha = o.a == null ? 1 : o.a;
    ctx.font = `800 13px ${FONT}`; const w1 = ctx.measureText(title).width;
    ctx.font = `600 12px ${FONT}`; const w2 = ctx.measureText(sub || '').width;
    const w = Math.max(w1, w2) + 64, h = 46;
    ctx.shadowColor = 'rgba(10,20,40,0.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
    const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(26,38,64,0.96)'); g.addColorStop(1, 'rgba(16,24,44,0.96)');
    ctx.fillStyle = g; rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = RARITY_RING[o.rarity] || 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5; rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, 11.5); ctx.stroke();
    drawAvatar(ctx, x + 24, y + h / 2, 15, o.avatar || 'snowman');
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.font = `800 13px ${FONT}`; ctx.fillText(title, x + 48, y + 16);
    ctx.fillStyle = RARITY_RING[o.rarity] ? shade(RARITY_RING[o.rarity], 0.35) : '#b7c3d6'; ctx.font = `600 12px ${FONT}`; ctx.fillText(sub || '', x + 48, y + 32);
    ctx.restore();
    return { x, y, w, h };
  }

  // ---------- snowball + splat ----------
  function drawSnowball(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#eef5fc'); g.addColorStop(1, '#b9cde2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(150,180,210,0.5)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + Math.cos(i * 2.1) * r * 0.5, y + Math.sin(i * 2.1) * r * 0.5, r * 0.12, 0, TAU); ctx.fill(); }
  }
  // k: 0 at impact .. 1 fully faded
  function drawSplat(ctx, x, y, r, k, seed) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.fillStyle = '#f7fbff'; ctx.strokeStyle = 'rgba(140,170,205,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath();
    const n = 14, sd = seed || 1;
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, rad = r * (0.75 + 0.45 * Math.abs(Math.sin(i * 2.3 + sd))) * (1 + k * 0.15); const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * 0.8; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + sd, d = r * (1.3 + (i % 3) * 0.3); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r * 0.14, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  // ---------- "friends online" tag that hangs off the sign ----------
  function drawOnlineTag(ctx, x, y, n, o) {
    o = o || {};
    ctx.save();
    ctx.font = `800 11px ${FONT}`;
    const label = n > 0 ? `${n} online` : 'offline', w = ctx.measureText(label).width + 26, h = 18;
    ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
    ctx.fillStyle = o.hover ? 'rgba(30,44,72,0.98)' : 'rgba(22,32,54,0.92)'; rr(ctx, x, y, w, h, 9); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    const on = n > 0, pulse = on ? 0.5 + 0.5 * Math.sin((o.t || 0) * 3) : 0;
    if (on) { ctx.fillStyle = `rgba(46,204,91,${0.25 + 0.25 * pulse})`; ctx.beginPath(); ctx.arc(x + 10, y + h / 2, 6, 0, TAU); ctx.fill(); }
    ctx.fillStyle = on ? '#2ecc5b' : '#8b95a3'; ctx.beginPath(); ctx.arc(x + 10, y + h / 2, 3.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 18, y + h / 2 + 0.5);
    ctx.restore();
    return { x, y, w, h };
  }

  root.SnowMP = { COMPANIES, COMPANY, AVATARS, AVATAR, RARITY_RING, drawMailbox, drawMailTruck, drawPlane, drawTrail, drawAvatar, drawBubble, drawFriendToast, drawSnowball, drawSplat, drawOnlineTag, logo };
})(typeof window !== 'undefined' ? window : globalThis);
