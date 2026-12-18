// Snow Day shared drawing code (overlay + menu window).
// Everything is drawn with the 2D canvas API; all designs are original.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

  // ---------- helpers ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  function rgba(c, a) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

  // ---------- paint jobs ----------
  const tileCache = new WeakMap();
  function tile(ctx, key, make) {
    let m = tileCache.get(ctx);
    if (!m) { m = new Map(); tileCache.set(ctx, m); }
    if (!m.has(key)) m.set(key, ctx.createPattern(make(), 'repeat'));
    return m.get(key);
  }
  function mk(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; }
  const stripeTile = (a, b) => mk(16, 16, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 16, 16);
    g.strokeStyle = b; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-4, 4); g.lineTo(4, -4); g.moveTo(-4, 20); g.lineTo(20, -4); g.moveTo(12, 20); g.lineTo(20, 12); g.stroke();
  });
  const dotTile = (a, b) => mk(14, 14, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 14, 14);
    g.fillStyle = b; g.beginPath(); g.arc(3.5, 3.5, 1.4, 0, TAU); g.arc(10.5, 10.5, 1.4, 0, TAU); g.fill();
    g.strokeStyle = b; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 7); g.quadraticCurveTo(3.5, 5, 7, 7); g.stroke();
  });
  const iceTile = () => mk(24, 24, (g) => {
    const gr = g.createLinearGradient(0, 0, 24, 24);
    gr.addColorStop(0, '#d8f1ff'); gr.addColorStop(0.5, '#9fd8ff'); gr.addColorStop(1, '#c6ebff');
    g.fillStyle = gr; g.fillRect(0, 0, 24, 24);
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(3, 20); g.lineTo(10, 12); g.lineTo(9, 6); g.moveTo(14, 22); g.lineTo(20, 15); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(17, 4, 2, 2); g.fillRect(5, 9, 1.5, 1.5);
  });

  function fills(ctx, pal, t) {
    const f = { body: pal.body, dark: pal.dark, light: pal.light, trim: pal.trim, glow: null };
    switch (pal.pattern) {
      case 'stripes': f.body = tile(ctx, 'st' + pal.body, () => stripeTile(pal.body, '#ffffff')); break;
      case 'dots': f.body = tile(ctx, 'dt' + pal.body, () => dotTile(pal.body, '#fff6e8')); break;
      case 'ice': f.body = tile(ctx, 'ice', iceTile); f.glow = 'rgba(170,225,255,0.9)'; break;
      case 'gold': {
        const g = ctx.createLinearGradient(-150, -90, 10, 0);
        const k = (t * 0.22) % 1.4 - 0.2;
        g.addColorStop(0, '#a87410');
        g.addColorStop(Math.max(0, Math.min(1, k - 0.12)), '#e0a92a');
        g.addColorStop(Math.max(0, Math.min(1, k)), '#fff4c2');
        g.addColorStop(Math.max(0, Math.min(1, k + 0.12)), '#e0a92a');
        g.addColorStop(1, '#a87410');
        f.body = g; f.glow = 'rgba(255,205,70,0.75)';
        break;
      }
      case 'aurora': {
        const h = (t * 45) % 360;
        f.body = `hsl(${h},70%,55%)`; f.dark = `hsl(${(h + 40) % 360},60%,34%)`; f.light = `hsl(${(h + 90) % 360},85%,72%)`;
        f.glow = `hsla(${h},90%,60%,0.8)`;
        break;
      }
      case 'spirit': {
        const g = ctx.createLinearGradient(-150, 0, 10, 0);
        const cols = ['#d4202f', '#1e9a48', '#ffd700', '#d4202f', '#1e9a48', '#ffd700'];
        const k = Math.floor(t * 3);
        for (let i = 0; i < 6; i++) g.addColorStop(i / 5, cols[(i + k) % 3]);
        f.body = g; f.dark = '#0f5a28'; f.light = '#ffe866';
        f.glow = `rgba(255,${200 + Math.round(Math.sin(t * 6) * 40)},60,0.95)`;
        break;
      }
      default: break;
    }
    return f;
  }
  function withGlow(ctx, f, fn) {
    if (f.glow) { ctx.shadowColor = f.glow; ctx.shadowBlur = 10; }
    fn();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }

  // ---------- common vehicle bits ----------
  function wheel(ctx, x, y, r, spin) {
    ctx.fillStyle = '#1c1c1f'; circle(ctx, x, y, r); ctx.fill();
    ctx.fillStyle = '#9aa0a6'; circle(ctx, x, y, r * 0.42); ctx.fill();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(spin) * r * 0.42, y + Math.sin(spin) * r * 0.42); ctx.stroke();
  }
  function beacon(ctx, x, y, t, color) {
    const on = Math.sin(t * 11) > 0;
    if (on) {
      const g = ctx.createRadialGradient(x, y - 3, 0, x, y - 3, 22);
      g.addColorStop(0, color || 'rgba(255,170,0,0.7)'); g.addColorStop(1, 'rgba(255,170,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 22, y - 25, 44, 44);
    }
    ctx.fillStyle = on ? '#ffb300' : '#b36b00';
    ctx.beginPath(); ctx.arc(x, y, 5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#333'; ctx.fillRect(x - 6, y - 1, 12, 2);
  }
  function wreath(ctx, x, y) {
    ctx.strokeStyle = '#1f8a3a'; ctx.lineWidth = 3.2;
    circle(ctx, x, y, 5.5); ctx.stroke();
    ctx.fillStyle = '#ff2d2d';
    for (const a of [0.6, 2.2, 3.9, 5.3]) { circle(ctx, x + Math.cos(a) * 5.5, y + Math.sin(a) * 5.5, 1.1); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(x, y + 5); ctx.lineTo(x - 4, y + 9); ctx.lineTo(x, y + 7); ctx.lineTo(x + 4, y + 9); ctx.closePath(); ctx.fill();
  }
  function headBeam(ctx, x, y) {
    const beam = ctx.createLinearGradient(x, 0, x + 130, 0);
    beam.addColorStop(0, 'rgba(255,240,170,0.32)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x + 130, y - 24); ctx.lineTo(x + 130, y + 32); ctx.lineTo(x, y + 2); ctx.fill();
  }
  function groundShadow(ctx, cx, w) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(cx, -1, w, 4, 0, 0, TAU); ctx.fill();
  }
  const LIGHT_COLORS = ['#ff3b3b', '#2ee66b', '#ffd23f', '#3fa9ff', '#ff7be0'];
  function bedLights(ctx, x0, y, n, step, t) {
    for (let i = 0; i < n; i++) {
      const on = Math.sin(t * 5 + i * 1.7) > -0.3;
      ctx.fillStyle = on ? LIGHT_COLORS[i % 5] : '#555';
      if (on) { ctx.shadowColor = LIGHT_COLORS[i % 5]; ctx.shadowBlur = 6; }
      circle(ctx, x0 + i * step, y, 2.2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // The pile of snow being pushed in front of a blade (local units)
  function mound(ctx, mh, x0) {
    if (mh <= 1) return;
    const a = mh * 1.7;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0, -mh * 1.3, x0 + 2 + a * 1.1, -mh * 1.15, x0 + 2 + a * 2, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -mh, 0, 0);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d9e6f3');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(30,60,100,0.35)'; ctx.shadowBlur = 3;
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }

  function begin(ctx, p) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha == null ? 1 : p.alpha));
    ctx.translate(p.x, p.gy);
    ctx.scale(p.dir * p.s, p.s);
  }

  // ---------- snow plow (front of blade at x=0, ground y=0, facing +x) ----------
  function drawPlow(ctx, p, t) {
    const f = fills(ctx, p.pal, t);
    begin(ctx, p);
    headBeam(ctx, -10, -35);
    groundShadow(ctx, -64, 68);
    ctx.fillStyle = '#2b2b2f'; ctx.fillRect(-130, -26, 122, 9);
    withGlow(ctx, f, () => {
      rr(ctx, -130, -60, 68, 36, 4); ctx.fillStyle = f.body; ctx.fill();
      rr(ctx, -62, -66, 46, 44, [9, 9, 2, 2]); ctx.fillStyle = f.body; ctx.fill();
      rr(ctx, -19, -44, 12, 22, 2); ctx.fill();
    });
    ctx.fillStyle = f.dark; ctx.fillRect(-130, -34, 68, 5);
    ctx.fillStyle = f.light; ctx.fillRect(-127, -57, 62, 3);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(-131, -60); ctx.quadraticCurveTo(-112, -70, -96, -62); ctx.quadraticCurveTo(-80, -68, -61, -60); ctx.closePath(); ctx.fill();
    bedLights(ctx, -125, -50, 6, 11.5, t);
    ctx.fillStyle = '#4a4a4f'; ctx.fillRect(-66, -80, 5, 22);
    ctx.fillStyle = '#333'; ctx.fillRect(-67, -82, 7, 3);
    rr(ctx, -55, -60, 31, 18, 3); ctx.fillStyle = '#bfe4ff'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-50, -45); ctx.lineTo(-40, -57); ctx.stroke();
    wreath(ctx, -40, -32);
    ctx.fillStyle = '#fff6c8'; circle(ctx, -9, -36, 3); ctx.fill();
    beacon(ctx, -39, -66, t);
    const spin = p.spin || 0;
    wheel(ctx, -108, -12, 12, spin); wheel(ctx, -36, -12, 12, spin);
    ctx.strokeStyle = '#3b3b40'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(-2, -20); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -48); ctx.quadraticCurveTo(10, -42, 6, -1); ctx.lineTo(-4, -1); ctx.quadraticCurveTo(0, -30, -12, -44); ctx.closePath();
    ctx.fillStyle = f.trim; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    for (let y = -40; y < -4; y += 9) ctx.fillRect(1, y, 4, 4);
    mound(ctx, (p.mound || 0) / p.s, 2);
    ctx.restore();
  }

  // ---------- salt truck (front bumper at x=0) ----------
  function drawSalt(ctx, p, t) {
    const f = fills(ctx, p.pal, t);
    begin(ctx, p);
    headBeam(ctx, -4, -34);
    groundShadow(ctx, -72, 76);
    ctx.fillStyle = '#2b2b2f'; ctx.fillRect(-146, -26, 142, 9);
    withGlow(ctx, f, () => {
      ctx.fillStyle = f.body;
      ctx.beginPath(); ctx.moveTo(-142, -64); ctx.lineTo(-50, -64); ctx.lineTo(-54, -24); ctx.lineTo(-138, -24); ctx.closePath(); ctx.fill();
      rr(ctx, -48, -66, 44, 44, [10, 10, 2, 2]); ctx.fill();
    });
    ctx.fillStyle = f.dark; ctx.fillRect(-140, -36, 86, 5);
    ctx.fillStyle = f.light; ctx.fillRect(-138, -61, 84, 3);
    // salt heap
    ctx.fillStyle = '#ece4d6';
    ctx.beginPath(); ctx.moveTo(-140, -64); ctx.quadraticCurveTo(-96, -86, -52, -64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b9a98f';
    const r = rng(7);
    for (let i = 0; i < 18; i++) ctx.fillRect(-130 + r() * 70, -76 + r() * 11, 1.5, 1.5);
    // spinner at the back
    ctx.fillStyle = '#555'; ctx.fillRect(-152, -30, 10, 6);
    ctx.save(); ctx.translate(-154, -20);
    ctx.fillStyle = '#777'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
    const sp = t * 18;
    for (let i = 0; i < 4; i++) { const a = sp + (i * Math.PI) / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 3); ctx.stroke(); }
    ctx.restore();
    rr(ctx, -42, -60, 30, 17, 3); ctx.fillStyle = '#bfe4ff'; ctx.fill();
    wreath(ctx, -26, -33);
    ctx.fillStyle = f.trim; ctx.fillRect(-6, -32, 7, 14);
    ctx.fillStyle = '#fff6c8'; circle(ctx, -5, -38, 3); ctx.fill();
    beacon(ctx, -34, -68, t); beacon(ctx, -18, -68, t + 0.15);
    const spin = p.spin || 0;
    wheel(ctx, -124, -12, 12, spin); wheel(ctx, -98, -12, 12, spin); wheel(ctx, -24, -12, 12, spin);
    ctx.restore();
  }

  // ---------- snowblower (auger front at x=0). Returns chute tip in local units ----------
  const BLOWER_TIP = { x: -44, y: -92 };
  function drawBlower(ctx, p, t) {
    const f = fills(ctx, p.pal, t);
    begin(ctx, p);
    groundShadow(ctx, -52, 56);
    // tracks
    rr(ctx, -100, -20, 84, 20, 10); ctx.fillStyle = '#2b2b2f'; ctx.fill();
    const spin = p.spin || 0;
    for (const x of [-90, -58, -26]) { ctx.fillStyle = '#555'; circle(ctx, x, -10, 6); ctx.fill(); ctx.strokeStyle = '#999'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + Math.cos(spin) * 5, -10 + Math.sin(spin) * 5); ctx.stroke(); }
    // body
    withGlow(ctx, f, () => { rr(ctx, -96, -50, 70, 31, 6); ctx.fillStyle = f.body; ctx.fill(); });
    ctx.fillStyle = f.light; ctx.fillRect(-92, -47, 62, 3);
    ctx.fillStyle = f.dark; ctx.fillRect(-96, -26, 70, 5);
    // driver (elf)
    ctx.fillStyle = '#3a3a3f'; ctx.fillRect(-78, -60, 14, 10);
    ctx.fillStyle = '#d4202f'; rr(ctx, -76, -74, 12, 16, 3); ctx.fill();
    ctx.fillStyle = '#f1c9a5'; circle(ctx, -70, -80, 6); ctx.fill();
    ctx.fillStyle = '#2e9e4a'; ctx.beginPath(); ctx.moveTo(-77, -83); ctx.lineTo(-63, -83); ctx.quadraticCurveTo(-66, -96, -80, -97); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd700'; circle(ctx, -80, -97, 2); ctx.fill();
    ctx.fillStyle = '#222'; circle(ctx, -67, -81, 0.9); ctx.fill();
    ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-66, -68); ctx.lineTo(-52, -60); ctx.stroke();
    // auger housing
    withGlow(ctx, f, () => { rr(ctx, -30, -44, 30, 43, [12, 4, 2, 2]); ctx.fillStyle = f.body; ctx.fill(); });
    ctx.fillStyle = '#1e1e22'; rr(ctx, -24, -38, 22, 34, 6); ctx.fill();
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 2;
    const ph = (t * 20) % 8;
    for (let y = -36 + ph; y < -6; y += 8) { ctx.beginPath(); ctx.moveTo(-22, y); ctx.lineTo(-4, y + 5); ctx.stroke(); }
    // chute
    ctx.strokeStyle = f.dark; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, -44); ctx.quadraticCurveTo(-18, -84, BLOWER_TIP.x, BLOWER_TIP.y); ctx.stroke();
    ctx.strokeStyle = typeof f.body === 'string' ? f.body : f.light; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-16, -44); ctx.quadraticCurveTo(-18, -84, BLOWER_TIP.x, BLOWER_TIP.y); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = f.trim; circle(ctx, -6, -40, 3); ctx.fill();
    ctx.fillStyle = '#fff6c8'; circle(ctx, -4, -30, 2.5); ctx.fill();
    mound(ctx, (p.mound || 0) / p.s, 1);
    ctx.restore();
  }

  // ---------- shovel kid (feet at y=0, facing +x) ----------
  function kidHat(ctx, k, t) {
    if (k.pattern === 'elf') {
      ctx.fillStyle = '#f1c9a5';
      ctx.beginPath(); ctx.moveTo(-6, -37); ctx.lineTo(-12, -42); ctx.lineTo(-5, -34); ctx.fill();
      ctx.fillStyle = k.hat; ctx.beginPath(); ctx.moveTo(-8, -41); ctx.lineTo(8, -41); ctx.quadraticCurveTo(2, -54, -14, -58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd700'; circle(ctx, -14, -58, 2.2); ctx.fill();
      ctx.fillStyle = k.scarf; ctx.fillRect(-8, -43, 16, 3);
    } else if (k.pattern === 'reindeer') {
      ctx.fillStyle = k.hat; ctx.beginPath(); ctx.arc(0, -37, 8.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.strokeStyle = '#6b4320'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -44); ctx.lineTo(-7, -54); ctx.lineTo(-11, -56); ctx.moveTo(-7, -50); ctx.lineTo(-3, -54);
      ctx.moveTo(3, -44); ctx.lineTo(5, -54); ctx.lineTo(9, -57); ctx.moveTo(5, -50); ctx.lineTo(1, -54); ctx.stroke();
      ctx.fillStyle = '#ff2d2d'; ctx.shadowColor = '#ff2d2d'; ctx.shadowBlur = 5 + Math.sin(t * 4) * 3; circle(ctx, 7.5, -35, 2); ctx.fill(); ctx.shadowBlur = 0;
    } else if (k.pattern === 'spirit') {
      ctx.fillStyle = k.hat; ctx.beginPath(); ctx.moveTo(-8, -41); ctx.lineTo(8, -41); ctx.quadraticCurveTo(3, -55, -12, -59); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(-8.5, -43, 17, 3.2);
      ctx.fillStyle = '#fff3a0'; ctx.shadowColor = '#ffe680'; ctx.shadowBlur = 4 + Math.sin(t * 5) * 2;
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, q = i % 2 ? 1.4 : 3.4; ctx.lineTo(-12 + Math.cos(a) * q, -59 + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    } else if (k.pattern === 'santa') {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-4, -33); ctx.quadraticCurveTo(3, -22, 8, -33); ctx.closePath(); ctx.fill();
      ctx.fillStyle = k.hat; ctx.beginPath(); ctx.moveTo(-8, -41); ctx.lineTo(8, -41); ctx.quadraticCurveTo(0, -54, -12, -50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-9, -43, 18, 4); circle(ctx, -12, -50, 2.6); ctx.fill();
    } else {
      ctx.fillStyle = k.hat; ctx.beginPath(); ctx.arc(0, -40, 7.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-8, -41, 16, 3); circle(ctx, 0, -48.5, 2.6); ctx.fill();
    }
  }
  function drawKid(ctx, p, t) {
    const k = p.pal;
    begin(ctx, p);
    groundShadow(ctx, 0, 12);
    const step = p.step || 0;
    const sw = Math.sin(step) * 5;
    ctx.strokeStyle = '#2a3550'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -14); ctx.lineTo(-2 + sw, -3); ctx.moveTo(2, -14); ctx.lineTo(2 - sw, -3); ctx.stroke();
    ctx.fillStyle = '#222'; rr(ctx, -5 + sw, -4, 8, 4, 2); ctx.fill(); rr(ctx, -1 - sw, -4, 8, 4, 2); ctx.fill();
    if (k.pattern === 'reindeer') { ctx.fillStyle = '#f2e2c8'; circle(ctx, -9, -20, 3); ctx.fill(); }
    rr(ctx, -8, -31, 16, 19, 6); ctx.fillStyle = k.coat; ctx.fill();
    if (k.pattern === 'santa') { ctx.fillStyle = '#fff'; ctx.fillRect(-8, -16, 16, 3); ctx.fillStyle = '#222'; ctx.fillRect(-8, -21, 16, 2.5); ctx.fillStyle = '#ffd700'; ctx.fillRect(-1.5, -21.5, 3, 3.5); }
    if (k.pattern === 'elf') { ctx.fillStyle = '#d4202f'; ctx.fillRect(-8, -18, 16, 2.5); ctx.fillStyle = '#ffd700'; circle(ctx, 0, -25, 1.3); ctx.fill(); }
    if (k.pattern === 'spirit') {
      ctx.save(); rr(ctx, -8, -31, 16, 19, 6); ctx.clip();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-8, -26); for (let x = -8; x <= 8; x += 3) ctx.lineTo(x + 1.5, (x / 2) % 2 ? -24 : -27.5); ctx.lineTo(8, -23); ctx.lineTo(-8, -23); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1e9a48'; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(4, -15.5); ctx.lineTo(-4, -15.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23f'; for (const [dx, dy] of [[-5, -18], [6, -20], [-5, -14.5], [6, -14.5]]) { circle(ctx, dx, dy, 0.9); ctx.fill(); }
      ctx.restore();
    }
    // scarf
    ctx.fillStyle = k.scarf; rr(ctx, -7, -32, 14, 4, 2); ctx.fill();
    const flap = Math.sin(t * 7) * 2;
    ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(-15, -26 + flap); ctx.lineTo(-14, -22 + flap); ctx.lineTo(-5, -27); ctx.fill();
    ctx.fillStyle = '#f1c9a5'; circle(ctx, 0, -37, 6.5); ctx.fill();
    ctx.fillStyle = '#222'; circle(ctx, 3, -38, 0.9); ctx.fill();
    ctx.fillStyle = 'rgba(255,110,110,0.55)'; circle(ctx, 3.5, -35, 1.6); ctx.fill();
    kidHat(ctx, k, t);
    // arms + shovel
    const sc = p.scoop || 0;
    const ang = -0.35 - sc * 1.4;
    ctx.save(); ctx.translate(4, -24); ctx.rotate(ang);
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(22, 0); ctx.stroke();
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.moveTo(20, -5); ctx.lineTo(29, -6); ctx.lineTo(29, 6); ctx.lineTo(20, 5); ctx.closePath(); ctx.fill();
    if (p.load > 0.5) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(26, -4, Math.min(6, 2 + p.load * 0.5), Math.PI, 0); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = k.coat; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-1, -27); ctx.lineTo(4, -24); ctx.moveTo(5, -27); ctx.lineTo(12, -24 - sc * 6); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();
  }

  // ---------- snowman ----------
  function snowBall(ctx, x, y, r) {
    if (r <= 0.3) return;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d3e2f1');
    ctx.fillStyle = g;
    circle(ctx, x, y, r); ctx.fill();
    ctx.strokeStyle = 'rgba(70,100,140,0.55)'; ctx.lineWidth = 1.1; ctx.stroke();
  }
  function drawHat(ctx, hat, x, y, s, rot, t) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s, s);
    switch (hat) {
      case 'beanie':
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.arc(0, 0, 9.5, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(-10, -2, 20, 4); circle(ctx, 0, -11, 3.5); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 1;
        for (let i = -6; i <= 6; i += 3) { ctx.beginPath(); ctx.moveTo(i, -2); ctx.lineTo(i * 0.7, -8); ctx.stroke(); }
        break;
      case 'earmuffs':
        ctx.strokeStyle = '#8a8f99'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 8, 11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = '#ff8fb5'; circle(ctx, -10.5, 9, 4.8); ctx.fill(); circle(ctx, 10.5, 9, 4.8); ctx.fill();
        ctx.fillStyle = '#ffd3e3'; circle(ctx, -11.5, 8, 1.8); ctx.fill(); circle(ctx, 9.5, 8, 1.8); ctx.fill();
        break;
      case 'santa':
        ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.quadraticCurveTo(6, -14, 15, -12); ctx.quadraticCurveTo(2, -22, -10, 0); ctx.fill();
        ctx.fillStyle = '#fff'; rr(ctx, -11, -3, 22, 5, 2.5); ctx.fill(); circle(ctx, 15, -12, 3.2); ctx.fill();
        break;
      case 'elf':
        ctx.fillStyle = '#2e9e4a'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.quadraticCurveTo(4, -18, 12, -26); ctx.quadraticCurveTo(-6, -20, -10, 0); ctx.fill();
        ctx.fillStyle = '#d4202f'; ctx.fillRect(-10, -3, 20, 4);
        ctx.fillStyle = '#ffd700'; circle(ctx, 12, -26, 2.6); ctx.fill();
        break;
      case 'antlers':
        ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-5, 0); ctx.lineTo(-8, -10); ctx.lineTo(-14, -16); ctx.moveTo(-8, -10); ctx.lineTo(-6, -18); ctx.moveTo(-11, -13); ctx.lineTo(-16, -11);
        ctx.moveTo(5, 0); ctx.lineTo(8, -10); ctx.lineTo(14, -16); ctx.moveTo(8, -10); ctx.lineTo(6, -18); ctx.moveTo(11, -13); ctx.lineTo(16, -11);
        ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = '#d4202f'; ctx.fillRect(-9, -1.5, 18, 3);
        break;
      case 'halo': {
        const bob = Math.sin((t || 0) * 2.5) * 1.5;
        const g = ctx.createRadialGradient(0, -9 + bob, 2, 0, -9 + bob, 18);
        g.addColorStop(0, 'rgba(255,220,90,0.55)'); g.addColorStop(1, 'rgba(255,220,90,0)');
        ctx.fillStyle = g; ctx.fillRect(-18, -27 + bob, 36, 36);
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(0, -9 + bob, 9, 3, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, -9.5 + bob, 8, 2.4, 0, Math.PI, TAU); ctx.stroke();
        break;
      }
      case 'topper': {
        const tt = t || 0;
        ctx.save(); ctx.translate(0, -12);
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
        g.addColorStop(0, 'rgba(255,230,120,0.75)'); g.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = g; ctx.fillRect(-26, -26, 52, 52);
        ctx.rotate(tt * 0.6);
        ctx.strokeStyle = 'rgba(255,240,160,0.6)'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.stroke(); }
        ctx.rotate(-tt * 0.6);
        star(ctx, 0, 0, 10, 4.2, 5);
        const sg = ctx.createLinearGradient(-10, -10, 10, 10); sg.addColorStop(0, '#fff3a6'); sg.addColorStop(1, '#e0a92a');
        ctx.fillStyle = sg; ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#c99a2e'; ctx.fillRect(-2, -3, 4, 4);
        break;
      }
      case 'bobble': {
        ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 9.8, Math.PI, 0); ctx.closePath(); ctx.clip();
        for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#2e9e4a'; ctx.fillRect(-11, -10 + i * 2.6, 22, 2.6); }
        ctx.restore();
        ctx.fillStyle = '#d4202f'; rr(ctx, -10.5, -2.5, 21, 4, 2); ctx.fill();
        ctx.fillStyle = '#d4202f'; circle(ctx, 0, -11.5, 3.6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.4)'; circle(ctx, -1, -12.5, 1.2); ctx.fill();
        break;
      }
      case 'trapper':
        ctx.fillStyle = '#7b4a2e'; ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#f2e6d0'; rr(ctx, -11, -3, 22, 4.5, 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-10, 5, 3.2, 6, 0.15, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(10, 5, 3.2, 6, -0.15, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5e3820'; ctx.fillRect(-1, -9.5, 2, 7);
        break;
      case 'flatcap':
        ctx.fillStyle = '#6d6a5e'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-9, -9, 2, -8); ctx.quadraticCurveTo(12, -6, 15, -1); ctx.lineTo(15, 1); ctx.lineTo(-10, 1); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.7;
        for (let i = -8; i < 12; i += 3) { ctx.beginPath(); ctx.moveTo(i, -7); ctx.lineTo(i + 1, 0); ctx.stroke(); }
        ctx.fillStyle = '#4e4b42'; ctx.fillRect(4, -1, 11, 2);
        break;
      case 'headband':
        ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 8, 10.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        for (const [x, a] of [[-5, -0.6], [4, 0.5]]) { ctx.save(); ctx.translate(x, -1.5); ctx.rotate(a); ctx.fillStyle = '#1f8a3a'; ctx.beginPath(); ctx.ellipse(0, -3, 2.4, 4.6, 0, 0, TAU); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = '#e8202f'; circle(ctx, -0.5, -2, 1.7); ctx.fill(); circle(ctx, 1.8, -1, 1.5); ctx.fill(); circle(ctx, -2, -0.2, 1.4); ctx.fill();
        break;
      case 'bow':
        ctx.fillStyle = '#d4202f'; ctx.strokeStyle = '#8f1019'; ctx.lineWidth = 0.8;
        for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -3); ctx.bezierCurveTo(d * 4, -13, d * 14, -11, d * 11, -3); ctx.bezierCurveTo(d * 8, 1, d * 3, -1, 0, -3); ctx.fill(); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(-7, 6); ctx.lineTo(-4, 5); ctx.lineTo(0, -1); ctx.lineTo(4, 5); ctx.lineTo(7, 6); ctx.lineTo(1, -2); ctx.fill();
        ctx.fillStyle = '#ff4b57'; circle(ctx, 0, -3, 2.6); ctx.fill();
        break;
      case 'party': {
        ctx.save(); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.lineTo(0, -22); ctx.closePath(); ctx.clip();
        ctx.fillStyle = '#3fa9ff'; ctx.fillRect(-9, -23, 18, 24);
        ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-10, -i * 6); ctx.lineTo(10, -i * 6 - 8); ctx.lineTo(10, -i * 6 - 5); ctx.lineTo(-10, -i * 6 + 3); ctx.fill(); }
        ctx.restore();
        ctx.fillStyle = '#ff4b6b'; circle(ctx, 0, -22.5, 2.6); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(0, -22); ctx.lineTo(8, 0); ctx.stroke();
        break;
      }
      case 'crown': {
        const g = ctx.createLinearGradient(0, -14, 0, 0); g.addColorStop(0, '#e9f7ff'); g.addColorStop(1, '#8fc6ea');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, -5); ctx.lineTo(0, -14); ctx.lineTo(5, -5); ctx.lineTo(10, -10); ctx.lineTo(9, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#5a9cc8'; ctx.lineWidth = 0.8; ctx.stroke();
        const tw = 0.5 + 0.5 * Math.sin((t || 0) * 4);
        ctx.fillStyle = `rgba(255,255,255,${0.6 + 0.4 * tw})`; for (const [x, y] of [[-10, -10], [0, -14], [10, -10]]) { circle(ctx, x, y, 1.6); ctx.fill(); }
        ctx.fillStyle = '#4ab0ff'; circle(ctx, 0, -4, 1.8); ctx.fill();
        break;
      }
      case 'santagold':
        ctx.fillStyle = '#c8101f'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.quadraticCurveTo(6, -14, 15, -12); ctx.quadraticCurveTo(2, -22, -10, 0); ctx.fill();
        ctx.fillStyle = '#ffd23f'; rr(ctx, -11, -3, 22, 5, 2.5); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)'; for (let x = -9; x < 10; x += 4) { circle(ctx, x, -0.5, 0.8); ctx.fill(); }
        { const g = ctx.createRadialGradient(15, -12, 0, 15, -12, 7); g.addColorStop(0, 'rgba(255,230,120,0.9)'); g.addColorStop(1, 'rgba(255,230,120,0)'); ctx.fillStyle = g; ctx.fillRect(8, -19, 14, 14); }
        ctx.fillStyle = '#ffd23f'; circle(ctx, 15, -12, 3.2); ctx.fill();
        break;
      case 'tophat':
      default:
        ctx.fillStyle = '#1b1b1f'; rr(ctx, -12, -3, 24, 4, 2); ctx.fill();
        ctx.fillRect(-7.5, -18, 15, 16);
        ctx.fillStyle = '#d4202f'; ctx.fillRect(-7.5, -7, 15, 3);
        ctx.fillStyle = '#2e9e4a'; circle(ctx, 5, -6, 1.8); ctx.fill();
        break;
    }
    ctx.restore();
  }
  function star(ctx, x, y, R, r, n) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU - Math.PI / 2;
      const rad = i % 2 ? r : R;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
  }
  // build: 0..1 (balls appear in turn). hat: hat id or null.
  // opts.tilt: radians he has tipped over (pivots on his base); opts.melt: 0..1 slump into snow.
  function drawSnowman(ctx, x, gy, s, build, hat, t, opts) {
    opts = opts || {};
    const tilt = opts.tilt || 0, melt = opts.melt || 0;
    ctx.save(); ctx.translate(x, gy); ctx.scale(s, s);
    ctx.globalAlpha *= 1 - Math.max(0, melt - 0.6) / 0.4;
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, -1, 22, 3.5, 0, 0, TAU); ctx.fill();
    const pivot = tilt >= 0 ? 16 : -16;
    ctx.translate(pivot, 0); ctx.rotate(tilt); ctx.translate(-pivot, 0);
    ctx.scale(1 + melt * 0.6, 1 - melt * 0.75);
    const b1 = Math.min(1, build * 3), b2 = Math.max(0, Math.min(1, build * 3 - 1)), b3 = Math.max(0, Math.min(1, build * 3 - 2));
    snowBall(ctx, 0, -18 * b1, 18 * b1);
    if (b2 > 0) {
      snowBall(ctx, 0, -46, 13 * b2);
      if (b2 >= 1) {
        ctx.strokeStyle = '#6b4320'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        const wave = Math.sin(t * 2) * 2 * (1 - melt);
        ctx.beginPath(); ctx.moveTo(-11, -48); ctx.lineTo(-26, -58 + wave); ctx.moveTo(-21, -55 + wave); ctx.lineTo(-25, -63 + wave);
        ctx.moveTo(11, -48); ctx.lineTo(26, -56); ctx.moveTo(22, -54); ctx.lineTo(27, -61); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = '#222'; for (const y of [-51, -45, -39]) { circle(ctx, 0, y, 1.6); ctx.fill(); }
      }
    }
    if (b3 > 0) {
      snowBall(ctx, 0, -68, 10 * b3);
      if (b3 >= 1) {
        ctx.fillStyle = '#d4202f'; rr(ctx, -10, -60, 20, 5, 2.5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(5, -57); ctx.lineTo(9, -44); ctx.lineTo(13, -45); ctx.lineTo(9, -57); ctx.fill();
        ctx.fillStyle = '#222';
        if (tilt > 0.3 || tilt < -0.3) { ctx.lineWidth = 1; ctx.strokeStyle = '#222'; for (const ex of [-3.5, 3.5]) { ctx.beginPath(); ctx.moveTo(ex - 1.2, -72.2); ctx.lineTo(ex + 1.2, -69.8); ctx.moveTo(ex + 1.2, -72.2); ctx.lineTo(ex - 1.2, -69.8); ctx.stroke(); } }
        else { circle(ctx, -3.5, -71, 1.3); ctx.fill(); circle(ctx, 3.5, -71, 1.3); ctx.fill(); }
        if (tilt > 0.3 || tilt < -0.3) { circle(ctx, 0, -64, 1.6); ctx.fill(); }
        else for (let i = -2; i <= 2; i++) { circle(ctx, i * 2.2, -64 + Math.abs(i) * -0.7, 0.8); ctx.fill(); }
        ctx.fillStyle = '#ff8c1a'; ctx.beginPath(); ctx.moveTo(0, -69); ctx.lineTo(10, -67.5); ctx.lineTo(0, -66.5); ctx.fill();
        if (hat) drawHat(ctx, hat, 0, -77, 1, 0, t);
      }
    }
    ctx.restore();
  }

  // ---------- sign + presents ----------
  const SIGN = { w: 160, h: 62, lift: 132 }; // board top sits `lift` px above the ground line
  // progress: { frac: 0..1, crowbars: n } shows typing progress toward the next crowbar
  // ---------- the sign, with unlockable skins (#126) ----------
  const SIGN_WOOD = { style: 'wood', b1: '#a46a37', b2: '#7c4d24', line: 'rgba(60,30,10,0.45)', border: '#5a371a', post: '#6b4320', post2: '#5a371a', text1: '#fff4dc', text2: '#ffe9b8', gear: '#fff4dc', hole: '#8c5a2c' };
  function signPost(ctx, k, x, top, h, t) {
    const w = 10;
    if (k.style === 'candy' || k.style === 'northpole') {
      ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, top, w, h); ctx.clip();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - w / 2, top, w, h);
      ctx.fillStyle = k.style === 'northpole' ? '#d4202f' : '#e8323c';
      for (let yy = top - 12; yy < top + h; yy += 12) { ctx.beginPath(); ctx.moveTo(x - w / 2, yy + 8); ctx.lineTo(x + w / 2, yy); ctx.lineTo(x + w / 2, yy + 5); ctx.lineTo(x - w / 2, yy + 13); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + 1, top, w / 2 - 1, h);
      ctx.restore();
      return;
    }
    if (k.style === 'ice') {
      const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      g.addColorStop(0, 'rgba(230,248,255,0.9)'); g.addColorStop(1, 'rgba(140,200,240,0.8)');
      ctx.fillStyle = g; ctx.fillRect(x - w / 2, top, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x - 3, top, 1.5, h);
      return;
    }
    ctx.fillStyle = k.post; ctx.fillRect(x - w / 2, top, w, h);
    ctx.fillStyle = k.post2; ctx.fillRect(x + 2, top, 3, h);
    if (k.style === 'birch') {
      ctx.fillStyle = 'rgba(40,30,25,0.75)';
      for (let yy = top + 6; yy < top + h; yy += 11) ctx.fillRect(x - 4 + ((yy * 7) % 4), yy, 5, 1.6);
    }
  }
  function drawSign(ctx, x, gy, lines, hover, t, progress, liftOverride, skin) {
    const k = Object.assign({}, SIGN_WOOD, skin || {});
    const lift = liftOverride || SIGN.lift;
    const bx = x, by = gy - lift, bw = SIGN.w, bh = SIGN.h;
    signPost(ctx, k, bx + bw / 2, by + bh - 2, lift - bh + 2, t);
    if (hover) { ctx.shadowColor = 'rgba(255,215,90,0.95)'; ctx.shadowBlur = 16; }
    if (k.style === 'neon') { ctx.shadowColor = 'rgba(255,80,200,0.7)'; ctx.shadowBlur = hover ? 22 : 12; }
    rr(ctx, bx, by, bw, bh, k.style === 'log' ? 10 : 7);
    const g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, k.b1); g.addColorStop(1, k.b2);
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';

    // ---- surface ----
    ctx.save(); rr(ctx, bx, by, bw, bh, 7); ctx.clip();
    if (k.style === 'wood' || k.style === 'paint') {
      ctx.strokeStyle = k.line; ctx.lineWidth = 1;
      for (const yy of [by + bh / 3, by + (bh * 2) / 3]) { ctx.beginPath(); ctx.moveTo(bx + 4, yy); ctx.lineTo(bx + bw - 4, yy); ctx.stroke(); }
      if (k.style === 'paint') { ctx.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 6; i++) ctx.fillRect(bx + 10 + i * 27, by + 4 + (i % 3) * 17, 14, 1.2); }
    } else if (k.style === 'birch') {
      ctx.fillStyle = 'rgba(50,40,35,0.7)';
      // bark marks along the edges, clear of the writing
      for (let i = 0; i < 12; i++) { const xx = bx + 6 + ((i * 37) % (bw - 20)), yy = i % 2 ? by + 3 + (i % 3) : by + bh - 4 - (i % 3); ctx.fillRect(xx, yy, 6 + (i % 3) * 4, 1.5); }
      for (let i = 0; i < 3; i++) ctx.fillRect(bx + bw - 6 - (i % 2) * 2, by + 12 + i * 14, 4, 1.4);
      ctx.fillStyle = 'rgba(120,110,100,0.18)'; for (let i = 0; i < 4; i++) ctx.fillRect(bx, by + 10 + i * 14, bw, 1);
    } else if (k.style === 'chalk') {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(bx + 20 + i * 32, by + 20 + (i % 2) * 18, 22, 6, -0.2, 0, Math.PI * 2); ctx.fill(); }
    } else if (k.style === 'log') {
      for (let i = 0; i < 3; i++) {
        const yy = by + i * (bh / 3);
        const lg = ctx.createLinearGradient(0, yy, 0, yy + bh / 3); lg.addColorStop(0, '#8a5a32'); lg.addColorStop(0.5, '#6b4224'); lg.addColorStop(1, '#4a2c16');
        ctx.fillStyle = lg; ctx.fillRect(bx, yy + 0.5, bw, bh / 3 - 1);
        ctx.fillStyle = '#c99a62'; ctx.beginPath(); ctx.ellipse(bx + 4, yy + bh / 6, 4, bh / 6 - 1.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(90,55,25,0.7)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(bx + 4, yy + bh / 6, 2, bh / 12, 0, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (k.style === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 60, by); ctx.lineTo(bx + 20, by + bh); ctx.lineTo(bx, by + bh); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.7;
      for (const [a1, b1, c1, d1] of [[0.55, 0.1, 0.7, 0.5], [0.7, 0.5, 0.66, 0.9], [0.7, 0.5, 0.85, 0.62]]) { ctx.beginPath(); ctx.moveTo(bx + a1 * bw, by + b1 * bh); ctx.lineTo(bx + c1 * bw, by + d1 * bh); ctx.stroke(); }
    } else if (k.style === 'gold') {
      const sg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      sg.addColorStop(0, 'rgba(255,255,230,0.0)'); sg.addColorStop(0.45, 'rgba(255,255,230,0.35)'); sg.addColorStop(0.55, 'rgba(255,255,230,0.0)');
      ctx.fillStyle = sg; ctx.fillRect(bx, by, bw, bh);
    } else if (k.style === 'ginger') {
      ctx.fillStyle = 'rgba(80,40,10,0.25)';
      for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(bx + 8 + ((i * 41) % (bw - 16)), by + 6 + ((i * 17) % (bh - 12)), 0.9, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();

    // ---- border ----
    if (k.style === 'candy') {
      ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; rr(ctx, bx + 1, by + 1, bw - 2, bh - 2, 7); ctx.stroke();
      ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 6; ctx.strokeStyle = '#e8323c'; rr(ctx, bx + 1, by + 1, bw - 2, bh - 2, 7); ctx.stroke(); ctx.setLineDash([]);
    } else if (k.style === 'ginger') {
      ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const xx = bx + 3 + (i / 40) * (bw - 6); ctx.lineTo(xx, by + 4 + Math.sin(i * 1.4) * 1.6); }
      ctx.stroke(); ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const xx = bx + 3 + (i / 40) * (bw - 6); ctx.lineTo(xx, by + bh - 4 + Math.sin(i * 1.4) * 1.6); }
      ctx.stroke();
      const gum = ['#e8323c', '#3fd16b', '#ffd23f', '#4aa3ff'];
      [[bx + 4, by + bh - 4], [bx + bw - 4, by + bh - 4]].forEach(([gx0, gy0], i) => { ctx.fillStyle = gum[i * 2]; ctx.beginPath(); ctx.arc(gx0, gy0, 4, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(gx0 - 1.5, gy0 - 3, 1.5, 1.5); });
    } else if (k.style === 'neon') {
      const flick = Math.sin(t * 37) > 0.985 ? 0.35 : 1;
      ctx.save(); ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = 10 * flick; ctx.strokeStyle = `rgba(255,120,230,${flick})`; ctx.lineWidth = 2.2; rr(ctx, bx + 3, by + 3, bw - 6, bh - 6, 6); ctx.stroke(); ctx.restore();
    } else if (k.style === 'chalk') {
      ctx.strokeStyle = '#8a5a2c'; ctx.lineWidth = 5; rr(ctx, bx + 1.5, by + 1.5, bw - 3, bh - 3, 6); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; rr(ctx, bx + 4, by + 4, bw - 8, bh - 8, 4); ctx.stroke();
    } else if (k.style === 'gold') {
      ctx.strokeStyle = '#fff2c4'; ctx.lineWidth = 1.5; rr(ctx, bx + 3, by + 3, bw - 6, bh - 6, 5); ctx.stroke();
      ctx.strokeStyle = '#8a6418'; ctx.lineWidth = 1; rr(ctx, bx + 5, by + 5, bw - 10, bh - 10, 4); ctx.stroke();
    } else if (k.style === 'northpole') {
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; rr(ctx, bx + 2, by + 2, bw - 4, bh - 4, 6); ctx.stroke();
    }
    if (k.style !== 'neon') { ctx.strokeStyle = hover ? '#ffd75a' : k.border; ctx.lineWidth = hover ? 2 : 1.5; rr(ctx, bx, by, bw, bh, 7); ctx.stroke(); }

    // snow on top
    ctx.fillStyle = '#fbfdff';
    // the ends wrap down over the sign's rounded corners in a thin layer that follows the edge
    ctx.beginPath(); ctx.moveTo(bx + 7, by);
    ctx.quadraticCurveTo(bx + 3.5, by, bx + 2.05, by + 2.05);          // halfway round the corner
    ctx.lineTo(bx + 1.1, by + 2.4);
    ctx.bezierCurveTo(bx - 0.4, by - 3, bx + 4, by - 6.5, bx + 12, by - 6.5);
    ctx.quadraticCurveTo(bx + 22, by - 7.5, bx + 35, by - 4); ctx.quadraticCurveTo(bx + 70, by - 9, bx + 100, by - 4);
    ctx.quadraticCurveTo(bx + 125, by - 8.5, bx + bw - 12, by - 6.5);
    ctx.bezierCurveTo(bx + bw - 4, by - 6.5, bx + bw + 0.4, by - 3, bx + bw - 1.1, by + 2.4);
    ctx.lineTo(bx + bw - 2.05, by + 2.05);
    ctx.quadraticCurveTo(bx + bw - 3.5, by, bx + bw - 7, by);
    ctx.closePath(); ctx.fill();

    // twinkling bulbs for the North Pole sign
    if (k.style === 'northpole') {
      const cols = ['#ff4040', '#ffd23f', '#3fd16b', '#4aa3ff'];
      for (let i = 0; i < 12; i++) {
        const xx = bx + 8 + i * ((bw - 16) / 11), on = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.3);
        ctx.globalAlpha = 0.45 + 0.55 * on; ctx.fillStyle = cols[i % 4];
        ctx.beginPath(); ctx.ellipse(xx, by + bh + 2.5, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (k.style === 'gold') {
      for (let i = 0; i < 3; i++) { const sx = bx + 20 + ((i * 53 + t * 30) % (bw - 30)), sy = by + 10 + i * 16, a = 0.5 + 0.5 * Math.sin(t * 3 + i * 2); ctx.fillStyle = `rgba(255,255,235,${a})`; ctx.beginPath(); ctx.moveTo(sx, sy - 4 * a); ctx.lineTo(sx + 1, sy - 1); ctx.lineTo(sx + 4 * a, sy); ctx.lineTo(sx + 1, sy + 1); ctx.lineTo(sx, sy + 4 * a); ctx.lineTo(sx - 1, sy + 1); ctx.lineTo(sx - 4 * a, sy); ctx.lineTo(sx - 1, sy - 1); ctx.closePath(); ctx.fill(); }
    }

    // ---- text ----
    ctx.textBaseline = 'middle';
    const glow = (col) => { if (k.style === 'neon') { ctx.shadowColor = col; ctx.shadowBlur = 8; } };
    if (k.style === 'gold') { ctx.fillStyle = 'rgba(255,250,220,0.6)'; ctx.font = '700 13px -apple-system, "Segoe UI", Roboto, sans-serif'; ctx.fillText(lines[0] || '', bx + 10.6, by + 15.8); }
    glow(k.text1);
    ctx.fillStyle = k.text1; ctx.font = (k.style === 'chalk' ? '700 13px "Comic Sans MS", "Chalkboard SE", cursive' : '700 13px -apple-system, "Segoe UI", Roboto, sans-serif');
    ctx.fillText(lines[0] || '', bx + 10, by + 15);
    ctx.fillStyle = k.text2; ctx.font = (k.style === 'chalk' ? '600 11px "Comic Sans MS", "Chalkboard SE", cursive' : '600 11px -apple-system, "Segoe UI", Roboto, sans-serif');
    ctx.fillText(lines[1] || '', bx + 10, by + 31);
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    if (progress) {
      // little crowbar + candy-cane progress bar
      const px = bx + 10, py = by + 45, pw = bw - 58, ph = 7;
      ctx.save(); ctx.translate(px + 4, py + 3.5); ctx.rotate(-0.8);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -4); ctx.arc(2.5, -4, 2.5, Math.PI, Math.PI * 1.9); ctx.stroke();
      ctx.strokeStyle = '#e8323c'; ctx.lineWidth = 2.4; ctx.lineCap = 'butt'; ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -4); ctx.arc(2.5, -4, 2.5, Math.PI, Math.PI * 1.9); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      const bx2 = px + 13;
      rr(ctx, bx2, py, pw, ph, 3.5); ctx.fillStyle = k.style === 'ice' || k.style === 'birch' || k.style === 'candy' ? 'rgba(20,40,70,0.3)' : 'rgba(0,0,0,0.35)'; ctx.fill();
      const fw = Math.max(0, Math.min(1, progress.frac)) * pw;
      if (fw > 1) {
        ctx.save(); rr(ctx, bx2, py, fw, ph, 3.5); ctx.clip();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx2, py, fw, ph);
        ctx.fillStyle = '#e8323c';
        const off = (t * 6) % 8;
        for (let q = -ph - 8 + off; q < fw + ph; q += 8) { ctx.beginPath(); ctx.moveTo(bx2 + q, py + ph); ctx.lineTo(bx2 + q + 4, py + ph); ctx.lineTo(bx2 + q + 4 + ph, py); ctx.lineTo(bx2 + q + ph, py); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
      glow(k.text1);
      ctx.fillStyle = k.text1; ctx.font = '800 10px -apple-system, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('x' + (progress.crowbars || 0), bx2 + pw + 5, py + 4);
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    }
    const gx = bx + bw - 16, gy2 = by + 22;
    ctx.save(); ctx.translate(gx, gy2); ctx.rotate(hover ? t * 2 : 0);
    glow(k.gear);
    ctx.fillStyle = k.gear;
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate((i / 8) * TAU); ctx.fillRect(-1.8, -9, 3.6, 4); ctx.restore(); }
    circle(ctx, 0, 0, 6.5); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = k.hole; circle(ctx, 0, 0, 2.6); ctx.fill();
    ctx.restore();
    return { x: bx, y: by, w: bw, h: bh };
  }

  const PRESENT_STYLES = [
    { box: '#d4202f', rib: '#ffd700' }, { box: '#1e8a45', rib: '#ff4b4b' }, { box: '#2c62c9', rib: '#eef3ff' },
    { box: '#f2c230', rib: '#d4202f' }, { box: '#8e3fa0', rib: '#7fe3c8' }, { box: '#ffffff', rib: '#d4202f' },
  ];
  function drawPresent(ctx, x, y, size, style, hover, t) {
    const golden = style === 'gold';
    const st = golden ? { box: '#e0a92a', rib: '#fff2c4' } : PRESENT_STYLES[style % PRESENT_STYLES.length];
    if (golden) {
      const gl = ctx.createRadialGradient(x + size / 2, y + size / 2, 1, x + size / 2, y + size / 2, size * 1.2);
      gl.addColorStop(0, `rgba(255,220,100,${0.45 + 0.25 * Math.sin(t * 4)})`); gl.addColorStop(1, 'rgba(255,220,100,0)');
      ctx.fillStyle = gl; ctx.fillRect(x - size * 0.7, y - size * 0.7, size * 2.4, size * 2.4);
    }
    const bounce = hover ? Math.abs(Math.sin(t * 8)) * 3 : 0;
    ctx.save(); ctx.translate(x, y - bounce);
    if (hover) { ctx.shadowColor = 'rgba(255,230,120,0.95)'; ctx.shadowBlur = 12; }
    ctx.fillStyle = st.box; rr(ctx, 0, size * 0.25, size, size * 0.75, 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(size * 0.55, size * 0.25, size * 0.45, size * 0.75);
    ctx.fillStyle = st.box; rr(ctx, -size * 0.06, size * 0.12, size * 1.12, size * 0.2, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(-size * 0.06, size * 0.12, size * 1.12, size * 0.06);
    ctx.fillStyle = st.rib; ctx.fillRect(size * 0.43, size * 0.12, size * 0.14, size * 0.88);
    ctx.fillRect(-size * 0.06, size * 0.17, size * 1.12, size * 0.08);
    ctx.beginPath(); ctx.ellipse(size * 0.33, size * 0.06, size * 0.17, size * 0.1, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(size * 0.67, size * 0.06, size * 0.17, size * 0.1, 0.5, 0, TAU); ctx.fill();
    circle(ctx, size * 0.5, size * 0.11, size * 0.07); ctx.fill();
    if (golden) {
      const k = (t * 0.6) % 1.6 - 0.3;
      ctx.save(); ctx.beginPath(); ctx.rect(0, size * 0.12, size, size * 0.88); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.moveTo(k * size, size); ctx.lineTo(k * size + 4, size); ctx.lineTo(k * size + 4 + size * 0.6, size * 0.1); ctx.lineTo(k * size + size * 0.6, size * 0.1); ctx.closePath(); ctx.fill();
      ctx.restore();
      for (let i = 0; i < 3; i++) { const a = Math.max(0, Math.sin(t * 3 + i * 2.1)); ctx.fillStyle = `rgba(255,255,220,${a})`; star(ctx, size * (0.1 + i * 0.4), size * (0.2 + (i % 2) * 0.5), 2.2 * a + 0.5, 0.8, 4); ctx.fill(); }
    }
    ctx.restore();
  }

  // ---------- Santa's sleigh (Christmas specials) ----------
  function reindeer(ctx, x, y, s, t, ph) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const gal = Math.sin(t * 10 + ph);
    ctx.strokeStyle = '#6b4320'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, 2); ctx.lineTo(-13 - gal * 4, 12); ctx.moveTo(-6, 2); ctx.lineTo(-4 + gal * 3, 12);
    ctx.moveTo(7, 2); ctx.lineTo(11 + gal * 4, 11); ctx.moveTo(9, 2); ctx.lineTo(6 - gal * 3, 12); ctx.stroke();
    const bg = ctx.createLinearGradient(0, -6, 0, 6); bg.addColorStop(0, '#9a6a3c'); bg.addColorStop(1, '#6b4320');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 0, 13, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2e2c8'; ctx.beginPath(); ctx.ellipse(-12, -1, 3, 3.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a5a2e'; ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(15, -12); ctx.lineTo(19, -10); ctx.lineTo(13, -1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19, -12, 5, 3.4, 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1a10'; circle(ctx, 23.5, -11, 1.2); ctx.fill();
    ctx.fillStyle = '#1b1b1b'; circle(ctx, 19.5, -13, 0.8); ctx.fill();
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(17, -14); ctx.lineTo(14, -21); ctx.lineTo(11, -23); ctx.moveTo(15, -18); ctx.lineTo(18, -22); ctx.moveTo(19, -15); ctx.lineTo(19, -22); ctx.lineTo(22, -24); ctx.stroke();
    ctx.fillStyle = '#d4202f'; ctx.fillRect(-2, -6.5, 4, 12);
    ctx.fillStyle = '#ffd23f'; circle(ctx, 0, 4, 1.5); ctx.fill();
    ctx.lineCap = 'butt';
    ctx.restore();
  }
  function drawSleigh(ctx, x, y, s, t, dir) {
    ctx.save(); ctx.translate(x, y); ctx.scale((dir || 1) * s, s);
    ctx.strokeStyle = 'rgba(120,80,40,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(8, -18); ctx.lineTo(118, -14); ctx.moveTo(8, -14); ctx.lineTo(118, -10); ctx.stroke();
    for (let i = 0; i < 4; i++) reindeer(ctx, 40 + i * 28, -12 + Math.sin(t * 5 + i) * 2, 0.9, t, i * 1.3);
    // sack of presents
    ctx.fillStyle = '#8a6a3a'; ctx.beginPath(); ctx.moveTo(-44, -20); ctx.quadraticCurveTo(-50, -44, -32, -48); ctx.quadraticCurveTo(-18, -46, -20, -20); ctx.closePath(); ctx.fill();
    drawPresentFlat(ctx, -42, -44, 9, 0); drawPresentFlat(ctx, -32, -46, 8, 1);
    // Santa
    ctx.fillStyle = '#d4202f'; rr(ctx, -20, -40, 18, 22, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-20, -22, 18, 3);
    ctx.fillStyle = '#f1c9a5'; circle(ctx, -9, -45, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-14, -45); ctx.quadraticCurveTo(-10, -30, -3, -44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(-15, -49); ctx.lineTo(-3, -49); ctx.quadraticCurveTo(-8, -60, -18, -56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; rr(ctx, -16, -51, 14, 3, 1.5); ctx.fill(); circle(ctx, -18, -56, 2.2); ctx.fill();
    ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(6, -24); ctx.stroke(); ctx.lineCap = 'butt';
    // sleigh body
    const sg = ctx.createLinearGradient(0, -30, 0, 0); sg.addColorStop(0, '#e33343'); sg.addColorStop(1, '#a5121f');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.moveTo(-52, -30); ctx.quadraticCurveTo(-56, -6, -36, -6); ctx.lineTo(4, -6); ctx.quadraticCurveTo(14, -6, 14, -18); ctx.quadraticCurveTo(14, -28, 6, -26); ctx.lineTo(-24, -22); ctx.lineTo(-40, -30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(-30, -15, 5, 0, TAU); ctx.stroke();
    // runners
    ctx.strokeStyle = '#d9b44a'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-50, 2); ctx.lineTo(10, 2); ctx.quadraticCurveTo(24, 2, 22, -8); ctx.quadraticCurveTo(20, -14, 15, -10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-40, -6); ctx.lineTo(-40, 2); ctx.moveTo(-6, -6); ctx.lineTo(-6, 2); ctx.stroke();
    ctx.restore();
  }

  // ---------- snow globe (shown while you're away) ----------
  let globeFlakes = null;
  function drawSnowGlobe(ctx, W, H, t, a) {
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.2, W / 2, H * 0.5, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(8,18,40,0.55)'); vg.addColorStop(1, 'rgba(4,8,20,0.88)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    const R = Math.min(W, H) * 0.27, cx = W / 2, cy = H * 0.46;
    // base: a turned-wood pedestal seen slightly from above (drawn behind the glass; its brass collar goes over it)
    const y0 = cy + R * 0.8, y1 = y0 + R * 0.4, y2 = y1 + R * 0.075;   // top surface, bottom of body, bottom of foot
    const w0 = R * 0.7, w1 = R * 0.9, w2 = R * 0.98;                   // half-widths
    const e0 = R * 0.13, e1 = R * 0.16, e2 = R * 0.17;                   // ellipse heights (perspective)
    const by = y2;
    // soft shadow on the "table"
    const sh = ctx.createRadialGradient(cx, y2 + e2 * 0.6, R * 0.1, cx, y2 + e2 * 0.6, R * 1.25);
    sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(cx, y2 + e2 * 0.6); ctx.scale(1, 0.22); ctx.translate(-cx, -(y2 + e2 * 0.6));
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(cx, y2 + e2 * 0.6, R * 1.25, 0, TAU); ctx.fill(); ctx.restore();
    // cylinder shading across a width: dark edges, warm highlight left of centre
    const woodX = (w) => {
      const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
      g.addColorStop(0, '#2a150a'); g.addColorStop(0.14, '#5e3217'); g.addColorStop(0.36, '#a7652f'); g.addColorStop(0.46, '#b9773a');
      g.addColorStop(0.62, '#7a4220'); g.addColorStop(0.88, '#41210f'); g.addColorStop(1, '#22110a');
      return g;
    };
    // foot lip
    ctx.fillStyle = woodX(w2);
    ctx.beginPath(); ctx.moveTo(cx - w2, y1); ctx.lineTo(cx - w2, y2); ctx.ellipse(cx, y2, w2, e2, 0, Math.PI, 0, true);
    ctx.lineTo(cx + w2, y1); ctx.ellipse(cx, y1, w2, e1 * 1.06, 0, 0, Math.PI, false); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,170,0.18)'; ctx.beginPath(); ctx.ellipse(cx, y1, w2, e1 * 1.06, 0, 0, TAU); ctx.fill();
    // body: flares out from the top surface to the foot
    const body = new Path2D();
    body.moveTo(cx - w0, y0);
    body.bezierCurveTo(cx - w0 * 0.99, y0 + (y1 - y0) * 0.55, cx - w1 * 0.93, y1 - (y1 - y0) * 0.12, cx - w1, y1);
    body.ellipse(cx, y1, w1, e1, 0, Math.PI, 0, true);
    body.bezierCurveTo(cx + w1 * 0.93, y1 - (y1 - y0) * 0.12, cx + w0 * 0.99, y0 + (y1 - y0) * 0.55, cx + w0, y0);
    body.ellipse(cx, y0, w0, e0, 0, 0, Math.PI, false);
    body.closePath();
    ctx.fillStyle = woodX(w1); ctx.fill(body);
    ctx.save(); ctx.clip(body);
    // light from above, and a little wood grain
    const vg2 = ctx.createLinearGradient(0, y0, 0, y1 + e1);
    vg2.addColorStop(0, 'rgba(255,210,160,0.16)'); vg2.addColorStop(0.5, 'rgba(0,0,0,0)'); vg2.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vg2; ctx.fillRect(cx - w1, y0 - e0, w1 * 2, y1 - y0 + e0 + e1);
    ctx.strokeStyle = 'rgba(40,18,6,0.22)'; ctx.lineWidth = Math.max(1, R * 0.006);
    for (let i = 0; i < 9; i++) {
      const yy = y0 + (y1 - y0) * (0.12 + i * 0.105), k = 0.5 + 0.5 * Math.sin(i * 2.3);
      ctx.beginPath(); ctx.ellipse(cx, yy, w1 * 1.02, e0 * (0.9 + k * 0.25), 0, Math.PI * 0.04, Math.PI * 0.96); ctx.stroke();
    }
    // gold band near the bottom, following the curve
    const bandY = y1 - (y1 - y0) * 0.2, bandW = w1 * 0.965;
    const gold = ctx.createLinearGradient(cx - bandW, 0, cx + bandW, 0);
    gold.addColorStop(0, '#6e5214'); gold.addColorStop(0.3, '#e8c25a'); gold.addColorStop(0.42, '#fff0b0'); gold.addColorStop(0.6, '#c99a2e'); gold.addColorStop(1, '#5a420f');
    ctx.strokeStyle = gold; ctx.lineWidth = R * 0.035;
    ctx.beginPath(); ctx.ellipse(cx, bandY, bandW, e1 * 0.95, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
    // top surface (mostly hidden by the glass), lit from above
    const topG = ctx.createLinearGradient(cx - w0, y0 - e0, cx + w0, y0 + e0);
    topG.addColorStop(0, '#9a5b29'); topG.addColorStop(0.45, '#c98546'); topG.addColorStop(1, '#6a3a1a');
    ctx.fillStyle = topG; ctx.beginPath(); ctx.ellipse(cx, y0, w0, e0, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,225,180,0.35)'; ctx.lineWidth = Math.max(1, R * 0.008);
    ctx.beginPath(); ctx.ellipse(cx, y0, w0, e0, 0, Math.PI, TAU); ctx.stroke();
    // engraved brass plaque on the front
    const pw = R * 0.62, ph = R * 0.15, px = cx - pw / 2, py = y0 + (y1 - y0) * 0.36;
    const plq = ctx.createLinearGradient(px, py, px, py + ph);
    plq.addColorStop(0, '#fff1b8'); plq.addColorStop(0.45, '#e2b84f'); plq.addColorStop(1, '#a37a22');
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = R * 0.03; ctx.shadowOffsetY = R * 0.01;
    ctx.fillStyle = plq; rr(ctx, px, py, pw, ph, ph * 0.28); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(90,62,12,0.8)'; ctx.lineWidth = Math.max(1, R * 0.006); rr(ctx, px + R * 0.012, py + R * 0.012, pw - R * 0.024, ph - R * 0.024, ph * 0.22); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(R * 0.085)}px -apple-system, "Segoe UI", sans-serif`;
    ctx.fillStyle = 'rgba(255,248,215,0.7)'; ctx.fillText('Snow Day', cx, py + ph / 2 + R * 0.006);
    ctx.fillStyle = '#4a3208'; ctx.fillText('Snow Day', cx, py + ph / 2 - R * 0.002);
    // the glass sits down inside the brass collar: nothing of it shows below the collar
    const glassCut = (y0 - R * 0.01) - R * 0.085 + e0 * 0.8 + R * 0.03;   // just below the collar's front top edge, so no gap shows
    ctx.save(); ctx.beginPath(); ctx.rect(cx - R * 1.2, cy - R * 1.2, R * 2.4, glassCut - (cy - R * 1.2)); ctx.clip();
    // inside the glass
    ctx.save(); circle(ctx, cx, cy, R); ctx.clip();
    ctx.translate(cx - R, cy - R);
    paintWallpaperCached(ctx, R * 2, R * 2, 'cabin');
    ctx.translate(-(cx - R), -(cy - R));
    if (!globeFlakes) { const r = rng(5); globeFlakes = Array.from({ length: 160 }, () => ({ a: r() * TAU, d: Math.sqrt(r()), s: 0.6 + r() * 1.8, sp: 0.15 + r() * 0.35, ph: r() * 6 })); }
    ctx.fillStyle = '#fff';
    for (const f of globeFlakes) {
      const ang = f.a + t * f.sp * 0.4;
      const yy = ((f.d + t * f.sp * 0.08) % 1);
      const x = cx + Math.cos(ang) * R * f.d * 0.95 + Math.sin(t * 0.7 + f.ph) * 6;
      const y = cy - R + yy * R * 2;
      circle(ctx, x, y, f.s * (R / 260)); ctx.fill();
    }
    ctx.restore();
    // glass
    const gl = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
    gl.addColorStop(0, 'rgba(255,255,255,0.28)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.04)'); gl.addColorStop(0.92, 'rgba(180,220,255,0.12)'); gl.addColorStop(1, 'rgba(220,240,255,0.5)');
    ctx.fillStyle = gl; circle(ctx, cx, cy, R); ctx.fill();
    ctx.strokeStyle = 'rgba(230,245,255,0.7)'; ctx.lineWidth = 2; circle(ctx, cx, cy, R); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = R * 0.04; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, Math.PI * 1.1, Math.PI * 1.35); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.restore();   // end of the collar clip
    // brass collar that holds the glass, wrapping round its bottom
    {
      // a flared collar: wider at the top so it follows the sphere's curve
      const cyc = y0 - R * 0.01, ch = R * 0.085, ce = e0 * 0.8;
      const sphereW = (y) => Math.sqrt(Math.max(0, 1 - ((y - cy) / R) ** 2)) * R;
      const cwB = sphereW(cyc) + R * 0.045, cwT = cwB + (sphereW(cyc - ch) + R * 0.03 - cwB) * 0.5;   // flares about halfway to the glass's curve
      const br = ctx.createLinearGradient(cx - cwT, 0, cx + cwT, 0);
      br.addColorStop(0, '#5c4310'); br.addColorStop(0.28, '#d9ae45'); br.addColorStop(0.4, '#fff1b3'); br.addColorStop(0.55, '#c8982c'); br.addColorStop(1, '#4e380c');
      ctx.fillStyle = br;
      // sides bow outward a little, like the glass they hold
      const midW = (cwT + cwB) / 2 + R * 0.008;
      ctx.beginPath(); ctx.moveTo(cx - cwT, cyc - ch); ctx.ellipse(cx, cyc - ch, cwT, ce, 0, Math.PI, 0, true);
      ctx.quadraticCurveTo(cx + midW + (midW - (cwT + cwB) / 2), cyc - ch / 2, cx + cwB, cyc);
      ctx.ellipse(cx, cyc, cwB, ce, 0, 0, Math.PI, false);
      ctx.quadraticCurveTo(cx - midW - (midW - (cwT + cwB) / 2), cyc - ch / 2, cx - cwT, cyc - ch);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,200,0.65)'; ctx.lineWidth = Math.max(1, R * 0.007);
      ctx.beginPath(); ctx.ellipse(cx, cyc - ch, cwT, ce, 0, Math.PI * 0.03, Math.PI * 0.97); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,26,4,0.55)';
      ctx.beginPath(); ctx.ellipse(cx, cyc, cwB, ce, 0, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `600 ${Math.max(12, Math.round(R * 0.06))}px -apple-system, "Segoe UI", sans-serif`;
    ctx.fillText('Move your mouse or press a key to come back', cx, by + R * 0.3);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  const wpCache = new Map();
  function paintWallpaperCached(ctx, w, h, scene) {
    const key = scene + Math.round(w);
    if (!wpCache.has(key)) { const c = mk(Math.round(w), Math.round(h), (g) => paintWallpaper(g, Math.round(w), Math.round(h), scene)); wpCache.set(key, c); }
    ctx.drawImage(wpCache.get(key), 0, 0, w, h);
  }
  function drawParachute(ctx, cx, topY, w, t) {
    const sway = Math.sin(t * 1.6) * 0.12;
    ctx.save(); ctx.translate(cx, topY); ctx.rotate(sway);
    ctx.strokeStyle = 'rgba(80,80,80,0.7)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-6, w * 0.95); ctx.moveTo(w / 2, 0); ctx.lineTo(6, w * 0.95); ctx.moveTo(0, -2); ctx.lineTo(0, w * 0.95); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#d4202f';
      const a0 = Math.PI + (i / 4) * Math.PI, a1 = Math.PI + ((i + 1) / 4) * Math.PI;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, w / 2, a0, a1); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- christmas lights ----------
  const glowCache = new Map();
  function glowSprite(color) {
    if (glowCache.has(color)) return glowCache.get(color);
    const c = mk(40, 40, (g) => {
      const rg = g.createRadialGradient(20, 20, 0, 20, 20, 20);
      rg.addColorStop(0, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.75; g.fillStyle = rg; g.fillRect(0, 0, 40, 40);
    });
    glowCache.set(color, c);
    return c;
  }
  function drawLights(ctx, W, d, t) {
    d = d || { colors: LIGHT_COLORS, mode: 'twinkle', bulb: 'round' };
    const span = 150, sag = 9, y0 = 0, spacing = 30;
    ctx.strokeStyle = '#1e3d25'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x < W; x += span) { ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + span / 2, y0 + sag * 2, x + span, y0); }
    ctx.stroke();
    const n = Math.ceil(W / spacing);
    const glowK = d.glow || 1;
    let i = 0;
    for (let x = 15; x < W; x += spacing, i++) {
      const f = (x % span) / span;
      const y = y0 + sag * 4 * f * (1 - f) * 0.98 + 1;
      const col = d.colors[i % d.colors.length];
      let b;
      switch (d.mode) {
        case 'chase': b = ((Math.floor(t * 6) - i) % 3 + 3) % 3 === 0 ? 1 : 0.25; break;
        case 'wave': b = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.4 - i * 0.45)); break;
        case 'steady': b = 1; break;
        case 'sparkle': b = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 - i * 0.6)); if (Math.sin(t * 13 + i * 7.3) > 0.97) b = 1.6; break;
        default: b = 0.55 + 0.45 * Math.sin(t * (1.3 + (i % 3) * 0.4) + i * 2.1);
      }
      const gs = 18 * glowK * Math.min(1.4, b);
      ctx.globalAlpha = Math.min(1, b);
      ctx.drawImage(glowSprite(b > 1.2 ? '#ffffff' : col), x - gs / 2, y + 5 - gs / 2, gs, gs);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#2c3a2c'; ctx.fillRect(x - 1.5, y - 1, 3, 3);
      ctx.fillStyle = col; ctx.globalAlpha = 0.55 + Math.min(1, b) * 0.45;
      if (d.bulb === 'big') {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#3a3f3a'; ctx.fillRect(x - 2, y - 1, 4, 4);
        const bg = ctx.createRadialGradient(x - 1.5, y + 6, 0.5, x, y + 8, 6.5);
        bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, col); bg.addColorStop(1, shadeCol(col));
        ctx.fillStyle = bg; ctx.globalAlpha = 0.55 + Math.min(1, b) * 0.45;
        ctx.beginPath(); ctx.moveTo(x - 3, y + 3); ctx.bezierCurveTo(x - 6, y + 8, x - 4, y + 14, x, y + 15); ctx.bezierCurveTo(x + 4, y + 14, x + 6, y + 8, x + 3, y + 3); ctx.closePath(); ctx.fill();
      } else if (d.bulb === 'icicle') {
        ctx.beginPath(); ctx.moveTo(x - 2, y + 2); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x, y + 13 + (i % 3) * 3); ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(x, y + 5, 2.6, 4, 0, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    return n;
  }

  function shadeCol(hex) { if (!hex || hex[0] !== '#') return hex; const n = parseInt(hex.slice(1), 16); return `rgb(${((n >> 16) & 255) * 0.55 | 0},${((n >> 8) & 255) * 0.55 | 0},${(n & 255) * 0.55 | 0})`; }

  // ---------- garland along the active window's top ----------
  const ORN = ['#d4202f', '#ffd23f', '#2f7bff', '#d9dde3', '#2e9e4a'];
  function drawGarland(ctx, x0, x1, y, t) {
    const span = 64, sag = 7;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1f5f33'; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = x0; x < x1; x += span) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + span / 2, y + sag * 2, Math.min(x1, x + span), y); }
    ctx.stroke();
    ctx.strokeStyle = '#3c9a5a'; ctx.lineWidth = 2; ctx.setLineDash([2, 3]);
    ctx.stroke(); ctx.setLineDash([]);
    let i = 0;
    for (let x = x0; x + span / 2 < x1; x += span, i++) {
      const ox = x + span / 2, oy = y + sag + 2;
      const swing = Math.sin(t * 1.5 + i) * 1.2;
      ctx.strokeStyle = 'rgba(120,120,120,0.7)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(ox, oy - 2); ctx.lineTo(ox + swing, oy + 4); ctx.stroke();
      ctx.fillStyle = '#c9a227'; ctx.fillRect(ox + swing - 1.5, oy + 3, 3, 2.5);
      ctx.fillStyle = ORN[i % ORN.length]; circle(ctx, ox + swing, oy + 9.5, 4.6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; circle(ctx, ox + swing - 1.5, oy + 8, 1.2); ctx.fill();
    }
    ctx.lineCap = 'butt';
  }

  // ---------- corner frames for sky tints: the top two corners decorated ----------
  const cornerCache = new Map();
  function cornerSize(W, H) { return Math.round(Math.min(W, H) * 0.3); }
  function cornerPiece(style, S, q) {
    q = Math.max(1, Math.min(2, q || 1));
    const key = style + S + '@' + q;
    if (cornerCache.has(key)) return cornerCache.get(key);
    const c = mk(Math.round(S * q), Math.round(S * q), (g) => { g.scale(q, q); paintCorner(g, style, S); });
    cornerCache.set(key, c);
    if (cornerCache.size > 12) cornerCache.delete(cornerCache.keys().next().value);
    return c;
  }

  // ---------- realistic window frost (Frosted Window, and frost creeping in while idle) ----------
  // A frost layer is a fixed texture (milky haze + feathery fern crystals) plus an "arrival"
  // field that says how soon frost reaches each spot. Growing or melting just moves the
  // threshold, so the frost spreads along a soft, ragged edge instead of zooming in.
  function valueNoise(seed) {
    const P = new Uint8Array(512), r = rng(seed);
    for (let i = 0; i < 256; i++) P[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = P[i]; P[i] = P[j]; P[j] = t; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const V = new Float32Array(256); for (let i = 0; i < 256; i++) V[i] = r();
    const fade = (t) => t * t * (3 - 2 * t);
    const n2 = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const a = V[P[P[X] + Y]], b = V[P[P[X + 1] + Y]], c = V[P[P[X] + Y + 1]], d = V[P[P[X + 1] + Y + 1]];
      const u = fade(xf), v = fade(yf);
      return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
    };
    return (x, y, oct) => { let s = 0, amp = 0.5, f = 1, tot = 0; for (let o = 0; o < (oct || 4); o++) { s += n2(x * f, y * f) * amp; tot += amp; amp *= 0.5; f *= 2.03; } return s / tot; };
  }
  // the frost texture: milky haze + feathery fern crystals. full = a whole window (all four edges), not one corner
  function paintFrostTexture(g, ew, eh, S, q, nz, r, full) {
    // milky haze with a fine grain, thickest right at the window edges
    const hw = Math.ceil(ew / 2), hh = Math.ceil(eh / 2);
    const hz = document.createElement('canvas'); hz.width = hw; hz.height = hh;
    const hg = hz.getContext('2d'), img = hg.createImageData(hw, hh), d = img.data;
    for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
      const X = x * 2, Y = y * 2, edge = Math.exp(-(full ? Math.min(X, Y, ew - X, eh - Y) : Math.min(X, Y)) / (S * 0.06));
      let a = 0.26 + 0.24 * nz(X / 24, Y / 24, 4) + 0.1 * nz(X / 5 + 90, Y / 5, 2) + 0.14 * edge;
      a = Math.max(0, Math.min(0.85, a));
      const o = (y * hw + x) * 4;
      const cool = 0.55 + 0.45 * nz(X / 60 + 7, Y / 60, 2);      // blue-gray in the thicker parts, so it shows on white windows too
      d[o] = 236 - 44 * cool; d[o + 1] = 245 - 28 * cool; d[o + 2] = 255 - 8 * cool; d[o + 3] = a * 255;
    }
    hg.putImageData(img, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(hz, 0, 0, ew * q, eh * q);
    g.scale(q, q);
    // fern frost: a stem that wanders a little, lined with short barbs at about 60 degrees that
    // shrink toward the tip (a feather), sometimes forking into a second stem
    const segs = [[], [], [], []];
    const CAP = [S * 0.012, S * 0.05, S * 0.05, S * 1];
    const fern = (x, y, ang, len, depth) => {
      let px = x, py = y, a = ang, gone = 0;
      const step = depth >= 2 ? 2.4 : 1.6, gap = depth >= 2 ? 3.2 : 2.1;
      let nextBarb = gap * (0.5 + r()), nextFork = depth === 3 ? len * (0.25 + r() * 0.35) : Infinity, side = r() < 0.5 ? 1 : -1;
      while (gone < len) {
        a += (r() - 0.5) * (depth >= 2 ? 0.07 : 0.03);
        const nx = px + Math.cos(a) * step, ny = py + Math.sin(a) * step;
        segs[depth].push(px, py, nx, ny);
        px = nx; py = ny; gone += step;
        if (depth > 0 && gone >= nextBarb) {
          const left = len - gone;
          const bl = Math.min(CAP[depth - 1 < 1 ? 0 : 1], left * 0.5) * (0.65 + r() * 0.45);
          const sub = depth >= 2 ? 1 : 0;
          if (bl > 1.5) { fern(px, py, a + 1.05 + (r() - 0.5) * 0.12, bl, sub); fern(px, py, a - 1.05 + (r() - 0.5) * 0.12, bl * (0.8 + r() * 0.35), sub); }
          nextBarb = gone + gap * (0.8 + r() * 0.5);
        }
        if (gone >= nextFork) { fern(px, py, a + side * (0.45 + r() * 0.3), (len - gone) * (0.55 + r() * 0.3), 2); side = -side; nextFork = gone + len * (0.3 + r() * 0.3); }
      }
    };
    if (!full) {
      for (let x = 6; x < ew; x += 14 + r() * 18) fern(x, r() * 3, Math.PI / 2 + (r() - 0.5) * 0.9, S * (0.18 + 0.38 * r()) * (1.15 - 0.45 * x / ew), 3);
      for (let y = 6; y < eh; y += 14 + r() * 18) fern(r() * 3, y, (r() - 0.5) * 0.9, S * (0.18 + 0.38 * r()) * (1.15 - 0.45 * y / eh), 3);
      for (let i = 0; i < 3; i++) fern(r() * 5, r() * 5, 0.45 + i * 0.33 + (r() - 0.5) * 0.15, S * (0.22 + 0.12 * r()), 3);
    } else {
      // the whole window: feathers in from all four edges, and more scattered over the glass
      const fl = () => S * (0.18 + 0.38 * r());
      for (let x = 6; x < ew; x += 14 + r() * 18) { fern(x, r() * 3, Math.PI / 2 + (r() - 0.5) * 0.9, fl(), 3); fern(x, eh - r() * 3, -Math.PI / 2 + (r() - 0.5) * 0.9, fl(), 3); }
      for (let y = 6; y < eh; y += 14 + r() * 18) { fern(r() * 3, y, (r() - 0.5) * 0.9, fl(), 3); fern(ew - r() * 3, y, Math.PI + (r() - 0.5) * 0.9, fl(), 3); }
      const n = Math.round(ew * eh / (S * S) * 9);
      for (let i = 0; i < n; i++) fern(r() * ew, r() * eh, r() * TAU, S * (0.12 + 0.3 * r()), 3);
    }
    const stroke = (list, w, a, col) => {
      g.lineWidth = w; g.strokeStyle = `rgba(${col || '255,255,255'},${a})`;
      g.beginPath();
      for (let i = 0; i < list.length; i += 4) { g.moveTo(list[i], list[i + 1]); g.lineTo(list[i + 2], list[i + 3]); }
      g.stroke();
    };
    g.lineCap = 'round';
    // a faint blue edge under every crystal, so the frost reads like etched ice on white windows
    g.save(); g.filter = 'blur(0.9px)'; g.translate(0.5, 0.7);
    stroke(segs[3], 2.6, 0.42, '62,104,156'); stroke(segs[2], 2.2, 0.36, '62,104,156'); stroke(segs[1], 1.6, 0.3, '62,104,156'); stroke(segs[0], 1.2, 0.22, '62,104,156');
    g.restore();
    // a soft glow, then the crisp crystal lines
    g.save(); g.filter = 'blur(1.6px)';
    stroke(segs[3], 3.2, 0.2); stroke(segs[2], 2.6, 0.16); stroke(segs[1], 2, 0.1);
    g.restore();
    stroke(segs[3], 1.2, 0.7); stroke(segs[2], 1, 0.6); stroke(segs[1], 0.7, 0.5); stroke(segs[0], 0.5, 0.38);
    // glints
    for (let i = 0, gn = full ? Math.round(160 * ew * eh / (S * S * 3.6)) : 160; i < gn; i++) {
      const x = full ? r() * ew : Math.pow(r(), 1.3) * ew * 0.85, y = full ? r() * eh : Math.pow(r(), 1.3) * eh * 0.8;
      g.fillStyle = `rgba(255,255,255,${0.45 + r() * 0.5})`; g.beginPath(); g.arc(x, y, 0.4 + r() * 0.8, 0, TAU); g.fill();
    }
  }
  const FROST_EXT = { w: 1.7, h: 2.1 };     // in corner sizes
  const frostLayers = new Map();
  function frostLayer(S, q, side) {
    const key = S + '@' + q + ':' + side;
    if (frostLayers.has(key)) return frostLayers.get(key);
    if (frostLayers.size >= 4) frostLayers.delete(frostLayers.keys().next().value);
    const ew = Math.round(S * FROST_EXT.w), eh = Math.round(S * FROST_EXT.h);
    const seed = 9001 + side * 7717;
    const nz = valueNoise(seed), r = rng(seed + 3);
    // arrival field at 1/4 size: frost starts along the top and side edges, earliest in the corner
    const cell = 4, fw = Math.ceil(ew / cell) + 1, fh = Math.ceil(eh / cell) + 1;
    const field = new Float32Array(fw * fh);
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const x = i * cell, y = j * cell, u = x / S, v = y / S;
      const at = v * 1.25 + u * 0.28, as = u * 1.25 + v * 0.24, k = 0.12;
      let A = -Math.log(Math.exp(-at / k) + Math.exp(-as / k)) * k;
      A -= 0.18 * Math.exp(-(u * u + v * v) / 0.25);
      A += 0.26 * (nz(x / 75, y / 75, 4) - 0.5) + 0.12 * (nz(x / 32 + 17, y / 32, 3) - 0.5) + 0.1 * (nz(x / 11 + 40, y / 11, 2) - 0.5);
      A += 2.5 * ss(FROST_EXT.w - 0.55, FROST_EXT.w - 0.05, u) + 2.5 * ss(FROST_EXT.h - 0.55, FROST_EXT.h - 0.05, v);   // fade out before the edge of the layer
      field[j * fw + i] = A;
    }
    // the texture
    const tex = mk(Math.round(ew * q), Math.round(eh * q), (g) => paintFrostTexture(g, ew, eh, S, q, nz, r, false));
    const comp = document.createElement('canvas'); comp.width = tex.width; comp.height = tex.height;
    const mask = document.createElement('canvas'); mask.width = fw; mask.height = fh;
    const L = { ew, eh, fw, fh, cell, field, tex, comp, mask, maskImg: mask.getContext('2d').createImageData(fw, fh), T: null };
    frostLayers.set(key, L);
    return L;
  }
  function frostAt(L, T) {
    if (L.T != null && Math.abs(L.T - T) < 0.003) return L.comp;
    const now = performance.now();
    if (L.T != null && now - (L.at || 0) < 70) return L.comp;
    L.T = T; L.at = now;
    const d = L.maskImg.data, f = L.field;
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < f.length; i++) {
      const A = f[i];
      // soft growing edge, and the frost gets denser further behind it
      const m = ss(T, T - 0.08, A) * (0.6 + 0.4 * ss(T - 0.1, T - 0.6, A));
      d[i * 4 + 3] = m * 255;
    }
    L.mask.getContext('2d').putImageData(L.maskImg, 0, 0);
    const g = L.comp.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, L.comp.width, L.comp.height);
    g.drawImage(L.tex, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(L.mask, 0, 0, L.fw * L.cell * L.comp.width / L.ew, L.fh * L.cell * L.comp.height / L.eh);
    g.globalCompositeOperation = 'source-over';
    return L.comp;
  }
  // grow: 1 = normal, up to 1.6 when idle a long time
  // close (0..1): once the snow globe is up, the frost keeps creeping in from every edge until it
  // rings the globe. Its density never goes past the corner frost's, so the tint stays the same.
  function globeRing(W, H) {
    const R = Math.min(W, H) * 0.27, gx = W / 2, gy = H * 0.46 + R * 0.14;     // centre of the globe and its base
    const rc = R * 1.32, far = Math.max(Math.hypot(gx, gy), Math.hypot(W - gx, gy), Math.hypot(gx, H - gy), Math.hypot(W - gx, H - gy));
    return { gx, gy, rc, far };
  }
  let fullFrost = null;
  function frostFull(W, H, q) {
    const key = W + 'x' + H + '@' + q;
    if (fullFrost && fullFrost.key === key) return fullFrost;
    const S = cornerSize(W, H), seed = 4242;
    const nz = valueNoise(seed), r = rng(seed + 5);
    const cell = 6, fw = Math.ceil(W / cell) + 1, fh = Math.ceil(H / cell) + 1;
    const ring = new Float32Array(fw * fh), G = globeRing(W, H);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const x = i * cell, y = j * cell;
      const u = (Math.hypot(x - G.gx, y - G.gy) - G.rc) / (G.far - G.rc);     // 1 at the far corners, 0 on the ring
      // ragged, like the corner frost's edge (but always clear of the globe itself)
      const wob = 0.09 * (nz(x / 75, y / 75, 4) - 0.5) + 0.05 * (nz(x / 30 + 17, y / 30, 3) - 0.5) + 0.035 * (nz(x / 11 + 40, y / 11, 2) - 0.5);
      ring[j * fw + i] = u < 0 ? 9 : 1 - u + wob;
    }
    const q2 = Math.max(1, Math.min(2, q || 1));
    const tex = mk(Math.round(W * q2), Math.round(H * q2), (g) => paintFrostTexture(g, W, H, S, q2, nz, r, true));
    const comp = document.createElement('canvas'); comp.width = tex.width; comp.height = tex.height;
    const mask = document.createElement('canvas'); mask.width = fw; mask.height = fh;
    fullFrost = { key, W, H, fw, fh, cell, ring, tex, comp, mask, maskImg: mask.getContext('2d').createImageData(fw, fh), T: null, C: null };
    return fullFrost;
  }
  function frostFullAt(F, T, C, Lc, S) {
    if (F.T != null && Math.abs(F.T - T) < 0.003 && Math.abs(F.C - C) < 0.003) return F.comp;
    const now = performance.now();
    if (F.T != null && now - (F.at || 0) < 70) return F.comp;
    F.T = T; F.C = C; F.at = now;
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const d = F.maskImg.data, cell = F.cell, Cc = C * 1.02;
    for (let j = 0; j < F.fh; j++) for (let i = 0; i < F.fw; i++) {
      const x = i * cell, y = j * cell;
      // the corner frost, exactly as it is drawn on its own
      let m = 0;
      for (const L of Lc) {
        const lx = L.side ? F.W - x : x;
        if (lx < 0 || lx >= L.ew || y >= L.eh) continue;
        const A = L.field[Math.min(L.fh - 1, Math.round(y / L.cell)) * L.fw + Math.min(L.fw - 1, Math.round(lx / L.cell))];
        m = Math.max(m, ss(T, T - 0.08, A) * (0.6 + 0.4 * ss(T - 0.1, T - 0.6, A)));
      }
      // the new frost closing in on the globe: same density rule, so it looks the same
      const A2 = F.ring[j * F.fw + i];
      if (A2 < 9) m = Math.max(m, ss(Cc, Cc - 0.06, A2) * (0.6 + 0.4 * ss(Cc - 0.08, Cc - 0.4, A2)));
      d[(j * F.fw + i) * 4 + 3] = m * 255;
    }
    F.mask.getContext('2d').putImageData(F.maskImg, 0, 0);
    const g = F.comp.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, F.comp.width, F.comp.height);
    g.drawImage(F.tex, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(F.mask, 0, 0, F.fw * cell * F.comp.width / F.W, F.fh * cell * F.comp.height / F.H);
    g.globalCompositeOperation = 'source-over';
    return F.comp;
  }
  function drawFrost(ctx, W, H, style, grow, a, q, close) {
    const S = cornerSize(W, H);
    const g01 = Math.max(0, Math.min(1, ((grow || 1) - 1) / 0.6));
    const base = style === 'frost' ? 0.62 : -0.15, top = style === 'frost' ? 1.25 : 0.85;
    const T = base + (top - base) * g01;
    if (close > 0.002) {
      const Lc = [0, 1].map((side) => { const L = frostLayer(S, q, side); L.side = side; return L; });
      const F = frostFull(W, H, q), img = frostFullAt(F, T, close, Lc, S);
      ctx.save(); ctx.globalAlpha = a; ctx.drawImage(img, 0, 0, W, H); ctx.restore();
      return;
    }
    if (T <= 0.03) return;
    for (const side of [0, 1]) {
      const L = frostLayer(S, q, side), img = frostAt(L, T);
      ctx.save(); ctx.globalAlpha = a;
      if (side) { ctx.translate(W, 0); ctx.scale(-1, 1); }
      ctx.drawImage(img, 0, 0, L.ew, L.eh);
      ctx.restore();
    }
  }

  // ---------- Icicle Eaves: an ice crust along the top, glaze down the side ----------
  // ---------- uneven icicles (2.9): shared by Icicle Eaves and the icicles on window ledges ----------
  function iceRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  }

  // the fixed character of one icicle; drawn at any length as it grows
  function icicleShape(seed) {
    const r = iceRng(seed * 2654435761 + 7);
    const ripples = [];
    const nr = 1 + Math.floor(r() * 5);
    for (let i = 0; i < nr; i++) ripples.push({ s: 0.08 + r() * 0.75, a: (0.04 + r() * 0.1) * (r() < 0.25 ? -0.6 : 1), w: 0.04 + r() * 0.07 });
    const wob = [];
    for (let i = 0; i < 2; i++) wob.push({ a: (0.012 + r() * 0.025) * (r() < 0.5 ? -1 : 1), f: 1.2 + r() * 2.3, p: r() * TAU });
    return {
      p: 0.7 + r() * 0.65,                 // how quickly it tapers
      flare: 0.12 + r() * 0.35,            // fat root where it freezes onto the ledge
      bend: (r() - 0.5) * 0.07,
      wob, ripples,
      asym: (r() - 0.5) * 0.14,             // one side a little fuller than the other
      tip: r() < 0.3 ? 0.18 + r() * 0.12 : 0.03 + r() * 0.06,   // some tips are blunt
      drop: r() < 0.45,
      core: 0.22 + r() * 0.25,
      lump: r() * 1000,
      twin: r() < 0.16 ? { side: r() < 0.5 ? -1 : 1, len: 0.35 + r() * 0.35, at: 0.05 + r() * 0.2, seed: Math.floor(r() * 1e9) } : null,
    };
  }

  function radius(sh, s, w) {
    let k = Math.pow(1 - s, sh.p) * (1 - sh.tip) + sh.tip * (1 - s * 0.85);
    k += sh.flare * Math.exp(-s / 0.07);
    for (const rp of sh.ripples) k *= 1 + rp.a * Math.exp(-Math.pow((s - rp.s) / rp.w, 2));
    k *= 1 + 0.03 * Math.sin(s * 37 + sh.lump) * (1 - s);      // small lumps in the ice
    return Math.max(0.15, (w / 2) * k);
  }
  function center(sh, s, len, w) {
    let x = sh.bend * len * Math.pow(s, 1.6);
    for (const o of sh.wob) x += o.a * w * Math.sin(o.f * s * Math.PI + o.p) * s;
    return x;
  }

  // x, y: the root (top centre). len: current length. w: width at the root.
  function drawIcicleShape(ctx, x, y, len, w, sh, opt) {
    if (len < 0.8) return;
    opt = opt || {};
    const B = opt.body == null ? 1 : opt.body, E = opt.edge == null ? 0.42 : opt.edge;
    const al = (a) => Math.min(1, a * B).toFixed(3);
    if (sh.twin && len > 10) {
      const t = sh.twin, ts = icicleShape(t.seed);
      ts.twin = null;
      drawIcicleShape(ctx, x + t.side * w * 0.42, y + len * t.at * 0.3, len * t.len, w * 0.62, ts, opt);
    }
    const N = Math.max(8, Math.min(30, Math.round(len / 2.2)));
    const L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, cx = x + center(sh, s, len, w), rr = radius(sh, s, w), yy = y + s * len;
      L.push([cx - rr * (1 + sh.asym), yy]);
      R.push([cx + rr * (1 - sh.asym), yy]);
    }
    const tip = [x + center(sh, 1, len, w), y + len + Math.min(2.5, w * 0.15)];
    // outline: smooth curve through the edge points
    ctx.beginPath();
    ctx.moveTo(L[0][0], y - 1.5);
    for (let i = 0; i < N; i++) { const a = L[i], b = L[i + 1]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    ctx.quadraticCurveTo(L[N][0], L[N][1], tip[0], tip[1]);
    ctx.quadraticCurveTo(R[N][0], R[N][1], (R[N][0] + R[N - 1][0]) / 2, (R[N][1] + R[N - 1][1]) / 2);
    for (let i = N - 1; i > 0; i--) { const a = R[i], b = R[i - 1]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    ctx.lineTo(R[0][0], y - 1.5);
    ctx.closePath();
    const wMax = w * (1 + sh.flare) * 0.6;
    const gr = ctx.createLinearGradient(x - wMax, 0, x + wMax, 0);     // round shading across it
    // tint: 0 = clear ice, 1 = deep blue-white ice that stands out on white windows
    const T = opt.tint || 0, mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * T)).join(',');
    gr.addColorStop(0, `rgba(${mix([255, 255, 255], [214, 234, 250])},${al(0.92 + 0.06 * T)})`);
    gr.addColorStop(0.3, `rgba(${mix([222, 242, 255], [172, 210, 242])},${al(0.66 + 0.2 * T)})`);
    gr.addColorStop(0.62, `rgba(${mix([182, 220, 248], [128, 178, 224])},${al(0.55 + 0.25 * T)})`);
    gr.addColorStop(1, `rgba(${mix([128, 182, 230], [78, 132, 192])},${al(0.85 + 0.1 * T)})`);
    ctx.fillStyle = gr;
    if (opt.shadow) { ctx.save(); ctx.shadowColor = `rgba(25,55,95,${opt.shadow})`; ctx.shadowBlur = 2.5; ctx.shadowOffsetY = 1; ctx.fill(); ctx.restore(); }
    else ctx.fill();
    ctx.save();
    ctx.clip();
    // clearer toward the tip
    const fade = ctx.createLinearGradient(0, y, 0, y + len);
    fade.addColorStop(0, 'rgba(240,250,255,0.35)'); fade.addColorStop(0.55, 'rgba(240,250,255,0.05)'); fade.addColorStop(1, 'rgba(150,200,240,0.18)');
    ctx.fillStyle = fade; ctx.fillRect(x - wMax * 2 - len * 0.2, y - 2, wMax * 4 + len * 0.4, len + 6);
    // milky core that wanders with the icicle
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const core = (lw, a, to) => {
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = lw;
      ctx.beginPath();
      for (let i = 0; i <= N * to; i++) { const s = i / N, px = x + center(sh, s, len, w) - radius(sh, s, w) * 0.12, py = y + s * len; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
    };
    core(Math.max(1, w * sh.core * 1.6), 0.16, 0.85);
    core(Math.max(0.6, w * sh.core * 0.6), 0.28, 0.7);
    // growth ripples: a bright band on top of each bulge, a blue shadow under it
    for (const rp of sh.ripples) {
      if (rp.a < 0 || len < 9) continue;
      const s = rp.s, cy = y + s * len, cx = x + center(sh, s, len, w), rr = radius(sh, s, w);
      ctx.lineWidth = Math.max(0.6, len * rp.w * 0.35);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.moveTo(cx - rr, cy - len * rp.w * 0.3); ctx.quadraticCurveTo(cx, cy + rr * 0.35 - len * rp.w * 0.3, cx + rr, cy - len * rp.w * 0.3); ctx.stroke();
      ctx.lineWidth = Math.max(0.5, len * rp.w * 0.2);
      ctx.strokeStyle = 'rgba(90,145,200,0.12)';
      ctx.beginPath(); ctx.moveTo(cx - rr, cy + len * rp.w * 0.55); ctx.quadraticCurveTo(cx, cy + rr * 0.35 + len * rp.w * 0.55, cx + rr, cy + len * rp.w * 0.55); ctx.stroke();
    }
    ctx.restore();
    // edge line and a long highlight down the lit side
    ctx.strokeStyle = `rgba(80,130,185,${E})`; ctx.lineWidth = opt.edgeW || 0.7; ctx.stroke();
    const hl = ctx.createLinearGradient(0, y, 0, y + len * 0.8);
    hl.addColorStop(0, 'rgba(255,255,255,0.95)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = hl; ctx.lineWidth = Math.max(0.7, w * 0.1);
    ctx.beginPath();
    for (let i = 0; i <= N * 0.8; i++) { const s = i / N, px = L[i][0] + radius(sh, s, w) * 0.45, py = L[i][1]; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py + 1); }
    ctx.stroke();
    // a water drop hanging from some tips
    if (sh.drop && len > 8 && opt.drop !== false) {
      const br = Math.max(0.9, w * 0.12), dy = tip[1] + br * 0.7;
      ctx.fillStyle = 'rgba(205,234,255,0.9)'; ctx.beginPath(); ctx.arc(tip[0], dy, br, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(tip[0] - br * 0.35, dy - br * 0.35, br * 0.35, 0, TAU); ctx.fill();
    }
  }

  // ---------- Icicle Eaves with uneven icicles ----------
  function paintEaves(g, S, seed) {
    const r = iceRng(seed || 4242);
    const ice = [];
    let x = S * 0.03;
    while (x < S * 0.84) {
      const t = x / S, near = Math.pow(1 - t, 1.2);
      // lengths jump around: daggers next to stubs, with the odd cluster
      let len = S * (0.05 + 0.6 * near * Math.pow(r(), 0.8));
      if (r() < 0.3) len *= 0.35;
      const w = Math.max(S * 0.022, len * (0.1 + r() * 0.08) + S * 0.01);
      ice.push({ x: x + (r() - 0.5) * S * 0.01, len, w, sh: icicleShape(Math.floor(r() * 1e9)) });
      x += r() < 0.3 ? w * 0.7 : S * (0.025 + 0.06 * r()) + w * 0.5;
    }
    const lumps = Array.from({ length: 7 }, () => ({ x: r() * S * 0.8, a: S * (0.004 + r() * 0.01), w: S * (0.02 + r() * 0.04) }));
    const crust = (x) => {
      let y = S * (0.03 + 0.075 * Math.pow(Math.max(0, 1 - x / S), 1.5)) + S * 0.006 * Math.sin((x / S) * 17 + 1.3) + S * 0.004 * Math.sin((x / S) * 47 + 2);
      for (const l of lumps) y += l.a * Math.exp(-Math.pow((x - l.x) / l.w, 2));
      for (const c of ice) y += c.w * 0.5 * Math.exp(-Math.pow((x - c.x) / (c.w * 0.95), 2));
      const e = Math.max(0, Math.min(1, (x - S * 0.82) / (S * 0.18)));
      return y * (1 - e * e * (3 - 2 * e));
    };
    const sideEnd = S * 0.85;
    const drips = [0.22, 0.36, 0.5, 0.63, 0.74].map((k) => ({ y: S * k + (r() - 0.5) * S * 0.05, b: S * (0.01 + 0.02 * r()) }));
    const glaze = (y) => {
      let w = S * 0.12 * Math.pow(Math.max(0, 1 - y / sideEnd), 0.8) + S * 0.008 * Math.sin((y / S) * 21) + S * 0.004 * Math.sin((y / S) * 53);
      for (const d of drips) w += d.b * 1.3 * Math.exp(-Math.pow((y - d.y) / (S * 0.028), 2)) * Math.max(0, 1 - y / sideEnd + 0.3);
      return Math.max(0, w);
    };
    for (const c of ice) drawIcicleShape(g, c.x, crust(c.x) - c.w * 0.45, c.len, c.w, c.sh);
    // a few short icicles hang from the glaze bulges down the side
    for (const d of drips.slice(1)) if (r() < 0.75) { const gx = glaze(d.y + S * 0.02); drawIcicleShape(g, gx * 0.72, d.y + S * 0.018, S * (0.03 + 0.07 * r()), Math.max(3, d.b * 1.2), icicleShape(Math.floor(r() * 1e9))); }
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(S, 0);
    for (let x = S; x >= S * 0.12; x -= S / 160) g.lineTo(x, crust(x));
    g.quadraticCurveTo(S * 0.05, crust(S * 0.05) * 1.02, glaze(S * 0.16), S * 0.16);
    for (let y = S * 0.16; y <= sideEnd; y += S / 160) g.lineTo(glaze(y), y);
    g.lineTo(0, sideEnd); g.closePath();
    const fill = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.75);
    fill.addColorStop(0, 'rgba(246,252,255,0.96)'); fill.addColorStop(0.5, 'rgba(222,241,255,0.9)'); fill.addColorStop(1, 'rgba(200,230,252,0.86)');
    g.save(); g.shadowColor = 'rgba(20,45,80,0.28)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    g.fillStyle = fill; g.fill(); g.restore();
    g.save(); g.clip();
    g.lineJoin = 'round';
    g.beginPath();
    for (let x = S; x >= S * 0.12; x -= S / 160) { if (x === S) g.moveTo(x, crust(x)); else g.lineTo(x, crust(x)); }
    g.quadraticCurveTo(S * 0.05, crust(S * 0.05) * 1.02, glaze(S * 0.16), S * 0.16);
    for (let y = S * 0.16; y <= sideEnd; y += S / 160) g.lineTo(glaze(y), y);
    g.strokeStyle = 'rgba(105,160,210,0.55)'; g.lineWidth = 2.2; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1;
    g.beginPath();
    for (let x = S; x >= S * 0.14; x -= S / 160) { const y = crust(x) - 3; if (x === S) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    for (let i = 0; i < 140; i++) { const x = r() * S, y = r() * S * 0.12; g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; g.beginPath(); g.arc(x, y, 0.4 + r() * 0.9, 0, TAU); g.fill(); }
    g.restore();
  }


  function leaf(g, x, y, len, ang, col) {
    // a holly leaf: spiky edges, a vein, a soft highlight
    g.save(); g.translate(x, y); g.rotate(ang);
    const w = len * 0.34, n = 4;
    g.beginPath(); g.moveTo(0, 0);
    for (let i = 1; i <= n; i++) { const xx = (i / n) * len; g.quadraticCurveTo(xx - len / n * 0.6, -w * (i === n ? 0.2 : 0.55), xx - len / n * 0.15, -w * (i === n ? 0 : 0.95)); g.lineTo(xx, i === n ? 0 : -w * 0.6); }
    for (let i = n; i >= 1; i--) { const xx = ((i - 1) / n) * len; g.quadraticCurveTo(xx + len / n * 0.4, w * 0.55, xx + len / n * 0.85, w * (i === 1 ? 0.3 : 0.95)); g.lineTo(xx, i === 1 ? 0 : w * 0.6); }
    g.closePath();
    const lg = g.createLinearGradient(0, -w, 0, w); lg.addColorStop(0, shade(col, 0.25)); lg.addColorStop(1, shade(col, -0.25));
    g.fillStyle = lg; g.fill();
    g.strokeStyle = 'rgba(10,40,20,0.5)'; g.lineWidth = Math.max(0.8, len * 0.02); g.stroke();
    g.strokeStyle = 'rgba(200,240,200,0.45)'; g.lineWidth = Math.max(0.8, len * 0.025); g.beginPath(); g.moveTo(len * 0.05, 0); g.lineTo(len * 0.92, 0); g.stroke();
    g.restore();
  }
  function shade(c, k) { const n = parseInt(c.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`; }
  function paintCorner(g, style, S) {
    const r = rng(style.length * 131 + 7);
    if (style === 'frost') {
      // the frost itself is drawn by drawFrost
    } else if (style === 'icicles') {
      paintEaves(g, S, 777);
    } else if (style === 'holly') {
      // a holly sprig tucked into each corner, berries and a red bow, dusted with snow
      const leaves = [[S * 0.02, S * 0.05, S * 0.42, 0.18], [S * 0.03, S * 0.04, S * 0.38, 0.75], [S * 0.06, S * 0.03, S * 0.4, 1.25], [S * 0.18, S * 0.06, S * 0.3, 0.45], [S * 0.06, S * 0.2, S * 0.28, 1.05], [S * 0.3, S * 0.02, S * 0.26, 0.05], [S * 0.02, S * 0.3, S * 0.24, 1.45]];
      leaves.forEach(([x, y, l, a], i) => leaf(g, x, y, l, a, i % 2 ? '#2e7d4f' : '#246b42'));
      const berries = [[0.15, 0.15], [0.2, 0.12], [0.18, 0.2], [0.24, 0.17], [0.13, 0.22]];
      for (const [bx, by] of berries) {
        const x = S * bx, y = S * by, br = S * 0.035;
        const bg = g.createRadialGradient(x - br * 0.35, y - br * 0.35, br * 0.1, x, y, br);
        bg.addColorStop(0, '#ff6b6b'); bg.addColorStop(0.6, '#d4202f'); bg.addColorStop(1, '#8c1018');
        g.fillStyle = bg; g.beginPath(); g.arc(x, y, br, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(x - br * 0.35, y - br * 0.35, br * 0.25, 0, TAU); g.fill();
      }
      // bow
      const bx = S * 0.08, by = S * 0.08, bs = S * 0.09;
      g.fillStyle = '#c8202c';
      g.beginPath(); g.ellipse(bx - bs * 0.55, by, bs * 0.6, bs * 0.35, -0.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(bx + bs * 0.55, by, bs * 0.6, bs * 0.35, 0.5, 0, TAU); g.fill();
      g.fillStyle = '#8c1219'; g.beginPath(); g.arc(bx, by, bs * 0.22, 0, TAU); g.fill();
      g.strokeStyle = '#c8202c'; g.lineWidth = bs * 0.22; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx - bs * 0.2, by + bs * 0.7, bx - bs * 0.5, by + bs * 1.1); g.stroke();
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + bs * 0.3, by + bs * 0.6, bx + bs * 0.5, by + bs * 1.15); g.stroke();
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`; g.beginPath(); g.arc(r() * S * 0.45, r() * S * 0.45, 0.6 + r() * 1.6, 0, TAU); g.fill(); }
    } else if (style === 'drift') {
      // snow banked up into the corner, like the corner of a frosty window pane
      const sg = g.createLinearGradient(0, 0, S * 0.5, S * 0.5);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.7, '#eef5fc'); sg.addColorStop(1, '#cfdeee');
      g.fillStyle = sg;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(S * 0.98, 0);
      g.bezierCurveTo(S * 0.82, S * 0.1, S * 0.68, S * 0.08, S * 0.55, S * 0.22);
      g.bezierCurveTo(S * 0.45, S * 0.34, S * 0.36, S * 0.28, S * 0.28, S * 0.42);
      g.bezierCurveTo(S * 0.18, S * 0.58, S * 0.1, S * 0.7, 0, S * 0.98);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(110,150,200,0.45)'; g.lineWidth = 1.2; g.stroke();
      // soft blue shadow along the drift's edge
      g.save(); g.clip();
      g.strokeStyle = 'rgba(150,185,225,0.35)'; g.lineWidth = S * 0.04;
      g.beginPath(); g.moveTo(S * 0.98, S * 0.01); g.bezierCurveTo(S * 0.82, S * 0.11, S * 0.68, S * 0.09, S * 0.55, S * 0.23); g.bezierCurveTo(S * 0.45, S * 0.35, S * 0.36, S * 0.29, S * 0.28, S * 0.43); g.bezierCurveTo(S * 0.18, S * 0.59, S * 0.1, S * 0.71, 0, S * 0.99); g.stroke();
      g.restore();
      for (let i = 0; i < 40; i++) { const a = r() * Math.PI / 2, d = r() * S * 0.5; g.fillStyle = `rgba(200,230,255,${0.6 + r() * 0.4})`; g.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1.6, 1.6); }
    } else if (style === 'pine') {
      // pine boughs swagged across the corner, with pinecones (bulbs are drawn live so they twinkle)
      const bough = (x0, y0, x1, y1, cx, cy, wid) => {
        g.strokeStyle = '#4a3020'; g.lineWidth = wid * 0.12; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke();
        for (let i = 0; i <= 60; i++) {
          const k = i / 60, mx = (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * cx + k * k * x1, my = (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * cy + k * k * y1;
          for (let j = 0; j < 4; j++) {
            const a = r() * TAU, l = wid * (0.4 + r() * 0.6) * (1 - k * 0.4);
            g.strokeStyle = ['#1f5a3a', '#2e7d4f', '#24693f', '#3a8f5c'][(r() * 4) | 0]; g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a) * l, my + Math.sin(a) * l); g.stroke();
          }
        }
      };
      bough(0, S * 0.05, S * 0.98, S * 0.03, S * 0.48, S * 0.3, S * 0.12);
      bough(S * 0.04, 0, S * 0.03, S * 0.95, S * 0.3, S * 0.46, S * 0.12);
      for (const [px, py] of [[S * 0.2, S * 0.2], [S * 0.28, S * 0.14], [S * 0.13, S * 0.3]]) {
        g.fillStyle = '#6b4320';
        for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(px, py + k * S * 0.012, S * (0.025 - k * 0.003), S * 0.01, 0, 0, TAU); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(px, py - S * 0.006, S * 0.02, S * 0.006, 0, 0, TAU); g.fill();
      }
      for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`; g.beginPath(); g.arc(r() * S * 0.5, r() * S * 0.5, 0.6 + r() * 1.4, 0, TAU); g.fill(); }
    }
  }
  function drawCorners(ctx, W, H, style, t, k, grow, close) {
    const q = (ctx.getTransform ? ctx.getTransform().a : 1) || 1;
    const a = Math.max(0.35, Math.min(1, k == null ? 1 : k));
    drawFrost(ctx, W, H, style, grow, a, q, close);        // frost spreads in from the edges while you're away
    const S = cornerSize(W, H);
    if (style !== 'frost') {
      const piece = cornerPiece(style, S, q);
      ctx.save(); ctx.globalAlpha = a;
      ctx.drawImage(piece, 0, 0, S, S);
      ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(piece, 0, 0, S, S);
      ctx.restore();
    }
    if (style === 'pine') {   // twinkling bulbs on the boughs
      const cols = ['#ff4040', '#ffd23f', '#4aa3ff', '#3fd16b', '#ff7be0'];
      const spots = [[0.14, 0.12], [0.32, 0.17], [0.52, 0.16], [0.74, 0.1], [0.12, 0.3], [0.14, 0.5], [0.1, 0.72]];
      for (const side of [0, 1]) spots.forEach(([fx, fy], i) => {
        const x = side ? W - fx * S : fx * S, y = fy * S, on = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 1.7 + side * 2);
        const col = cols[(i + side * 2) % cols.length];
        const gl = ctx.createRadialGradient(x, y, 0, x, y, S * 0.05);
        gl.addColorStop(0, col); gl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a * (0.25 + 0.5 * on); ctx.fillStyle = gl; ctx.fillRect(x - S * 0.05, y - S * 0.05, S * 0.1, S * 0.1);
        ctx.globalAlpha = a * (0.6 + 0.4 * on); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, S * 0.011, S * 0.016, 0, 0, TAU); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
  }

  // ---------- sky tint ----------
  let skyStars = null, skyKey = '';
  function drawCornerFrame(ctx, W, H, d, t, k, grow, close) { if (d && d.corners) drawCorners(ctx, W, H, d.corners, t, k == null ? 1 : k, grow, close); else drawIdleFrost(ctx, W, H, grow, close); }
  // frost creeping in while you're away: a normal feature, whatever sky tint you have (corner tints draw it themselves)
  function drawIdleFrost(ctx, W, H, grow, close) {
    if ((!grow || grow <= 1.001) && !(close > 0.002)) return;
    drawFrost(ctx, W, H, 'none', grow, 1, (ctx.getTransform ? ctx.getTransform().a : 1) || 1, close);
  }
  function drawSky(ctx, W, H, d, t, k, grow) {
    if (!d || d.kind === 'none') return;
    k = k == null ? 1 : k;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(d.top, d.top[3] * k)); g.addColorStop(1, rgba(d.bottom, d.bottom[3] * k));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (d.kind === 'aurora') {
      const cols = [[60, 255, 170], [80, 200, 255], [190, 110, 255]];
      for (let b = 0; b < 3; b++) {
        ctx.beginPath();
        const base = H * (0.1 + b * 0.07);
        ctx.moveTo(0, 0);
        for (let x = 0; x <= W; x += 40) ctx.lineTo(x, base + Math.sin(x * 0.004 + t * 0.35 + b * 1.7) * H * 0.05 + Math.sin(x * 0.011 - t * 0.5) * 12);
        ctx.lineTo(W, 0); ctx.closePath();
        const ag = ctx.createLinearGradient(0, 0, 0, base + 60);
        ag.addColorStop(0, rgba(cols[b], 0)); ag.addColorStop(0.75, rgba(cols[b], 0.07 * k)); ag.addColorStop(1, rgba(cols[b], 0));
        ctx.fillStyle = ag; ctx.fill();
      }
    }
    if (d.kind === 'stars' || d.kind === 'starlight') {
      const key = W + 'x' + H;
      if (skyKey !== key) {
        const r = rng(42); skyKey = key; skyStars = [];
        for (let i = 0; i < Math.round((W * H) / 9000); i++) skyStars.push({ x: r() * W, y: r() * H * 0.45, s: 0.6 + r() * 1.4, p: r() * TAU, f: 0.8 + r() * 2.5 });
      }
      for (const s of skyStars) {
        const a = (0.25 + 0.35 * Math.sin(t * s.f + s.p)) * k * (d.kind === 'starlight' ? 1.4 : 1);
        if (a <= 0.02) continue;
        ctx.fillStyle = `rgba(255,255,240,${Math.min(0.8, a)})`;
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
      if (d.kind === 'starlight') {
        const sx = ((t * 120) % (W + 600)) - 300, sy = H * 0.12 + Math.sin(t * 0.1) * 40;
        const sg = ctx.createLinearGradient(sx - 120, sy - 30, sx, sy);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, `rgba(255,250,220,${0.35 * k})`);
        ctx.strokeStyle = sg; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(sx - 120, sy - 30); ctx.lineTo(sx, sy); ctx.stroke();
      }
    }
    if (d.corners) drawCorners(ctx, W, H, d.corners, t, k, grow);
    if (d.kind === 'shimmer') {
      const cols = [[212, 32, 47], [30, 154, 72], [255, 215, 0]];
      for (let b = 0; b < 3; b++) {
        const off = ((t * 60 + b * W / 3) % (W * 1.5)) - W * 0.25;
        const sg = ctx.createLinearGradient(off - 300, 0, off + 300, H);
        sg.addColorStop(0, rgba(cols[b], 0)); sg.addColorStop(0.5, rgba(cols[b], 0.06 * k)); sg.addColorStop(1, rgba(cols[b], 0));
        ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
      }
    }
  }

  // ---------- wallpapers ----------
  // WU = one "wallpaper unit", so details scale with the screen (set by paintWallpaper)
  let WU = 1;
  function hexRgb(c) {
    if (typeof c !== 'string' || c[0] !== '#') return null;
    const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mixCol(a, b, t) {
    const A1 = hexRgb(a), B1 = hexRgb(b);
    if (!A1 || !B1) return a;
    return '#' + A1.map((v, i) => Math.round(v + (B1[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function lighten(c, k) { return mixCol(c, '#ffffff', k); }
  function darken(c, k) { return mixCol(c, '#000000', k); }
  function vgrad(ctx, w, h, stops) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  function stars(ctx, w, h, n, r, maxY) {
    const tints = ['255,255,240', '215,230,255', '255,232,210'];
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = Math.pow(r(), 1.3) * h * (maxY || 0.6);
      const s = (0.35 + Math.pow(r(), 3) * 1.6) * WU;
      const a = 0.35 + r() * 0.65;
      const tint = tints[(r() * 3) | 0];
      if (s > 1.1 * WU && r() < 0.5) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, s * 6);
        g.addColorStop(0, `rgba(${tint},${a * 0.5})`); g.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = g; ctx.fillRect(x - s * 6, y - s * 6, s * 12, s * 12);
      }
      ctx.fillStyle = `rgba(${tint},${a})`;
      circle(ctx, x, y, s); ctx.fill();
    }
  }
  function moon(ctx, x, y, R) {
    for (const [k, a] of [[7, 0.06], [3.5, 0.1], [1.8, 0.18]]) {
      const g = ctx.createRadialGradient(x, y, R * 0.9, x, y, R * k);
      g.addColorStop(0, `rgba(255,248,225,${a})`); g.addColorStop(1, 'rgba(255,248,225,0)');
      ctx.fillStyle = g; ctx.fillRect(x - R * k, y - R * k, R * k * 2, R * k * 2);
    }
    const body = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
    body.addColorStop(0, '#fffef6'); body.addColorStop(0.7, '#f3ecd3'); body.addColorStop(1, '#ddd3b2');
    ctx.fillStyle = body; circle(ctx, x, y, R); ctx.fill();
    const rr2 = rng(77);
    ctx.save(); circle(ctx, x, y, R); ctx.clip();
    for (let i = 0; i < 9; i++) {
      const cx = x + (rr2() - 0.5) * R * 1.4, cy = y + (rr2() - 0.5) * R * 1.4, cr = R * (0.06 + rr2() * 0.16);
      const cg = ctx.createRadialGradient(cx + cr * 0.25, cy + cr * 0.25, 0, cx, cy, cr);
      cg.addColorStop(0, 'rgba(180,170,140,0.35)'); cg.addColorStop(0.8, 'rgba(190,180,150,0.2)'); cg.addColorStop(1, 'rgba(255,255,240,0.25)');
      ctx.fillStyle = cg; circle(ctx, cx, cy, cr); ctx.fill();
    }
    ctx.restore();
  }
  function hillPath(ctx, w, h, base, amp, r, freq) {
    const ph = r() * 10, ph2 = r() * 10;
    const pts = [];
    for (let x = 0; x <= w + w / 120; x += w / 120) pts.push([x, base + Math.sin((x / w) * TAU * (freq || 1.3) + ph) * amp + Math.sin((x / w) * TAU * 3.1 + ph2) * amp * 0.3]);
    return pts;
  }
  function hill(ctx, w, h, base, amp, color, r, freq) {
    const pts = hillPath(ctx, w, h, base, amp, r, freq);
    ctx.beginPath(); ctx.moveTo(0, h);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(w, h); ctx.closePath();
    if (hexRgb(color)) {
      const g = ctx.createLinearGradient(0, base - amp * 1.3, 0, Math.min(h, base + amp * 4 + h * 0.1));
      g.addColorStop(0, lighten(color, 0.3)); g.addColorStop(0.35, color); g.addColorStop(1, darken(color, 0.1));
      ctx.fillStyle = g;
    } else ctx.fillStyle = color;
    ctx.fill();
    // sunlit ridge line
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6 * WU; ctx.stroke();
  }
  function pine(ctx, x, base, hgt, col, snow) {
    const tiers = 5;
    const light = lighten(col, 0.14), dark = darken(col, 0.3);
    ctx.fillStyle = darken('#5a3a22', 0.1);
    ctx.fillRect(x - hgt * 0.025, base - hgt * 0.12, hgt * 0.05, hgt * 0.13);
    for (let i = 0; i < tiers; i++) {
      const yt = base - hgt + i * hgt * 0.165;
      const yb = yt + hgt * 0.3;
      const ww = hgt * (0.07 + i * 0.075);
      const g = ctx.createLinearGradient(x - ww, 0, x + ww, 0);
      g.addColorStop(0, light); g.addColorStop(0.55, col); g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, yt);
      ctx.quadraticCurveTo(x + ww * 0.3, yb - hgt * 0.1, x + ww, yb);
      const teeth = 5 + i;
      for (let k = 1; k <= teeth; k++) {
        const px = x + ww - (2 * ww * k) / teeth;
        ctx.quadraticCurveTo(px + ww / teeth, yb - hgt * (0.025 + (k % 2) * 0.012), px, yb + (k % 2 ? -1 : 1) * hgt * 0.008);
      }
      ctx.quadraticCurveTo(x - ww * 0.3, yb - hgt * 0.1, x, yt);
      ctx.fill();
      if (snow) {
        // a cap of snow resting on the upper slope of each tier, with a few drips
        const H2 = yb - yt;
        const capY = yt + H2 * 0.42;
        const sg = ctx.createLinearGradient(0, yt, 0, capY + H2 * 0.15);
        sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#dbe6f2');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(x, yt - hgt * 0.008);
        ctx.quadraticCurveTo(x + ww * 0.22, yt + H2 * 0.28, x + ww * 0.62, capY + H2 * 0.08);
        ctx.quadraticCurveTo(x + ww * 0.5, capY + H2 * 0.22, x + ww * 0.36, capY + H2 * 0.06);
        ctx.quadraticCurveTo(x + ww * 0.18, capY + H2 * 0.2, x, capY - H2 * 0.02);
        ctx.quadraticCurveTo(x - ww * 0.2, capY + H2 * 0.18, x - ww * 0.38, capY + H2 * 0.04);
        ctx.quadraticCurveTo(x - ww * 0.52, capY + H2 * 0.2, x - ww * 0.62, capY + H2 * 0.08);
        ctx.quadraticCurveTo(x - ww * 0.22, yt + H2 * 0.28, x, yt - hgt * 0.008);
        ctx.fill();
      }
    }
  }
  // trees further back (smaller) fade toward the fog color for depth
  function forest(ctx, w, base, n, minH, maxH, col, r, snow, fogCol) {
    const arr = [];
    for (let i = 0; i < n; i++) arr.push({ x: r() * w, h: minH + r() * (maxH - minH), j: r() * 6 });
    arr.sort((a, b) => a.h - b.h).forEach((tr) => {
      const depth = maxH > minH ? 1 - (tr.h - minH) / (maxH - minH) : 0;
      const c = fogCol ? mixCol(col, fogCol, depth * 0.55) : col;
      pine(ctx, tr.x, base + tr.j * WU, tr.h, c, snow);
    });
  }
  function ground(ctx, w, h, y, c1, c2) {
    const g = ctx.createLinearGradient(0, y, 0, h); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(0, y, w, h - y);
    // soft drifts and their shadows
    const r = rng(Math.round(y) + 3);
    for (let i = 0; i < 7; i++) {
      const cx = r() * w, cy = y + (0.15 + r() * 0.75) * (h - y), rx = w * (0.08 + r() * 0.18), ry = (h - y) * (0.06 + r() * 0.08);
      const dg = ctx.createRadialGradient(cx, cy - ry * 0.4, 0, cx, cy, rx);
      dg.addColorStop(0, 'rgba(255,255,255,0.35)'); dg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(80,110,160,0.08)'; ctx.beginPath(); ctx.ellipse(cx + rx * 0.1, cy + ry * 0.7, rx * 0.8, ry * 0.35, 0, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < (w * (h - y)) / (900 * WU * WU); i++) {
      const a = r();
      if (a < 0.6) continue;
      ctx.fillStyle = `rgba(255,255,255,${a * 0.9})`;
      ctx.fillRect(r() * w, y + r() * (h - y), 1.1 * WU, 1.1 * WU);
    }
  }
  function snowfall(ctx, w, h, n, r) {
    for (let i = 0; i < n; i++) {
      const d = r();
      const x = r() * w, y = r() * h;
      if (d < 0.6) { ctx.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.35})`; circle(ctx, x, y, (0.5 + r() * 0.8) * WU); ctx.fill(); }
      else if (d < 0.92) { ctx.fillStyle = `rgba(255,255,255,${0.7 + r() * 0.3})`; circle(ctx, x, y, (1.2 + r() * 1.4) * WU); ctx.fill(); }
      else {
        const s = (5 + r() * 10) * WU;
        const g = ctx.createRadialGradient(x, y, 0, x, y, s);
        g.addColorStop(0, `rgba(255,255,255,${0.35 + r() * 0.25})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(x - s, y - s, s * 2, s * 2);
      }
    }
  }
  function fog(ctx, w, y, band, col, a) {
    const c = hexRgb(col) || [255, 255, 255];
    const g = ctx.createLinearGradient(0, y - band, 0, y + band);
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.5, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, y - band, w, band * 2);
  }
  let grainTile = null;
  function finish(ctx, w, h) {
    const v = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,15,30,0.28)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    if (!grainTile) {
      grainTile = mk(160, 160, (g) => {
        const id = g.createImageData(160, 160), r = rng(11);
        for (let i = 0; i < id.data.length; i += 4) { const n = (r() * 255) | 0; id.data[i] = id.data[i + 1] = id.data[i + 2] = n; id.data[i + 3] = 10; }
        g.putImageData(id, 0, 0);
      });
    }
    ctx.save(); ctx.fillStyle = ctx.createPattern(grainTile, 'repeat'); ctx.fillRect(0, 0, w, h); ctx.restore();
  }
  function house(ctx, x, base, w, h, wall, roof, lit) {
    ctx.fillStyle = wall; ctx.fillRect(x, base - h, w, h);
    ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - w * 0.12, base - h); ctx.lineTo(x + w / 2, base - h - w * 0.55); ctx.lineTo(x + w * 1.12, base - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - w * 0.12, base - h); ctx.lineTo(x + w / 2, base - h - w * 0.55); ctx.lineTo(x + w * 1.12, base - h); ctx.lineTo(x + w * 0.95, base - h + w * 0.05); ctx.lineTo(x + w / 2, base - h - w * 0.42); ctx.lineTo(x + w * 0.05, base - h + w * 0.05); ctx.closePath(); ctx.fill();
    const ww = w * 0.2;
    for (const wx of [x + w * 0.15, x + w * 0.65]) {
      if (lit) { const g = ctx.createRadialGradient(wx + ww / 2, base - h * 0.55, 1, wx + ww / 2, base - h * 0.55, ww * 2.5); g.addColorStop(0, 'rgba(255,200,100,0.5)'); g.addColorStop(1, 'rgba(255,200,100,0)'); ctx.fillStyle = g; ctx.fillRect(wx - ww * 2, base - h * 0.55 - ww * 2.5, ww * 5, ww * 5); }
      ctx.fillStyle = lit ? '#ffd27a' : '#3a4a6a'; ctx.fillRect(wx, base - h * 0.7, ww, ww * 1.1);
    }
    ctx.fillStyle = '#4a2f1a'; ctx.fillRect(x + w * 0.42, base - h * 0.45, w * 0.16, h * 0.45);
  }
  function auroraBands(ctx, w, h, r, alpha) {
    const cols = [[60, 255, 170], [70, 210, 255], [180, 110, 255]];
    for (let b = 0; b < 3; b++) {
      const ph = r() * 10;
      for (let x = 0; x < w; x += 3) {
        const top = h * (0.08 + b * 0.05) + Math.sin(x / w * 6 + ph) * h * 0.06;
        const len = h * (0.18 + 0.12 * Math.sin(x / w * 13 + ph * 2) ** 2);
        const g = ctx.createLinearGradient(0, top, 0, top + len);
        g.addColorStop(0, rgba(cols[b], 0)); g.addColorStop(0.7, rgba(cols[b], alpha)); g.addColorStop(1, rgba(cols[b], 0));
        ctx.fillStyle = g; ctx.fillRect(x, top, 3, len);
      }
    }
  }
  function candyCane(ctx, x, base, hgt, thick) {
    ctx.lineCap = 'round';
    const path = () => { ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base - hgt); ctx.arc(x + hgt * 0.15, base - hgt, hgt * 0.15, Math.PI, 0); };
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = thick; path(); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#e8323c'; ctx.lineWidth = thick * 0.98; ctx.setLineDash([thick * 0.9, thick * 0.9]); path(); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = thick * 0.25; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - thick * 0.2, base); ctx.lineTo(x - thick * 0.2, base - hgt); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  function gingerHouse(ctx, x, base, w, r) {
    const h = w * 0.7;
    ctx.fillStyle = '#a8642e'; ctx.fillRect(x, base - h, w, h);
    ctx.fillStyle = '#7b4520'; ctx.beginPath(); ctx.moveTo(x - w * 0.15, base - h); ctx.lineTo(x + w / 2, base - h - w * 0.6); ctx.lineTo(x + w * 1.15, base - h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.04;
    ctx.beginPath(); ctx.moveTo(x - w * 0.15, base - h); ctx.lineTo(x + w / 2, base - h - w * 0.6); ctx.lineTo(x + w * 1.15, base - h); ctx.stroke();
    ctx.setLineDash([w * 0.05, w * 0.05]); ctx.beginPath(); ctx.moveTo(x, base - h + w * 0.04); ctx.lineTo(x + w, base - h + w * 0.04); ctx.stroke(); ctx.setLineDash([]);
    const gum = ['#ff4b6b', '#3fd06b', '#ffd23f', '#4ab0ff'];
    for (let i = 0; i < 5; i++) { ctx.fillStyle = gum[i % 4]; circle(ctx, x + w * (0.1 + i * 0.2), base - h - w * 0.02, w * 0.045); ctx.fill(); }
    ctx.fillStyle = '#ffd27a'; ctx.fillRect(x + w * 0.12, base - h * 0.75, w * 0.22, w * 0.2); ctx.fillRect(x + w * 0.66, base - h * 0.75, w * 0.22, w * 0.2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.02; ctx.strokeRect(x + w * 0.12, base - h * 0.75, w * 0.22, w * 0.2); ctx.strokeRect(x + w * 0.66, base - h * 0.75, w * 0.22, w * 0.2);
    ctx.fillStyle = '#5a2f12'; rr(ctx, x + w * 0.4, base - h * 0.5, w * 0.2, h * 0.5, [w * 0.1, w * 0.1, 0, 0]); ctx.fill();
    candyCane(ctx, x - w * 0.1, base, h * 0.5, w * 0.05);
    candyCane(ctx, x + w * 1.1, base, h * 0.5, w * 0.05);
  }
  function xmasTree(ctx, x, base, hgt, r, t) {
    ctx.fillStyle = '#4a2f1a'; ctx.fillRect(x - hgt * 0.04, base - hgt * 0.08, hgt * 0.08, hgt * 0.1);
    for (let i = 0; i < 5; i++) {
      const top = base - hgt + i * hgt * 0.17, bot = base - hgt * 0.06 - (4 - i) * hgt * 0.13;
      const ww = hgt * (0.12 + i * 0.075);
      const g = ctx.createLinearGradient(x - ww, 0, x + ww, 0); g.addColorStop(0, '#0f4d26'); g.addColorStop(0.5, '#1d7a3d'); g.addColorStop(1, '#0f4d26');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + ww, bot); ctx.lineTo(x - ww, bot); ctx.closePath(); ctx.fill();
    }
    const cols = ['#ff3b3b', '#ffd23f', '#3fa9ff', '#ff7be0', '#ffffff', '#2ee66b'];
    for (let i = 0; i < 90; i++) {
      const fy = r(); const yy = base - hgt * 0.92 + fy * hgt * 0.82; const half = hgt * (0.04 + fy * 0.4);
      const xx = x + (r() * 2 - 1) * half * 0.85;
      const c = cols[i % cols.length];
      const gg = ctx.createRadialGradient(xx, yy, 0, xx, yy, hgt * 0.025);
      gg.addColorStop(0, c); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gg; ctx.fillRect(xx - hgt * 0.025, yy - hgt * 0.025, hgt * 0.05, hgt * 0.05);
    }
    for (let i = 0; i < 28; i++) {
      const fy = r(); const yy = base - hgt * 0.85 + fy * hgt * 0.75; const half = hgt * (0.05 + fy * 0.38);
      ctx.fillStyle = cols[(i * 3) % cols.length]; circle(ctx, x + (r() * 2 - 1) * half * 0.8, yy, hgt * 0.014); ctx.fill();
    }
    ctx.save(); ctx.translate(x, base - hgt);
    const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, hgt * 0.15); sg.addColorStop(0, 'rgba(255,230,120,0.8)'); sg.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = sg; ctx.fillRect(-hgt * 0.15, -hgt * 0.15, hgt * 0.3, hgt * 0.3);
    star(ctx, 0, 0, hgt * 0.05, hgt * 0.022, 5); ctx.fillStyle = '#ffe066'; ctx.fill();
    ctx.restore();
  }

  function paintWallpaper(ctx, w, h, scene) {
    const r = rng(1234 + (scene || '').length * 97);
    const u = Math.min(w, h);
    WU = u / 900;
    ctx.save();
    switch (scene) {
      case 'pines':
        vgrad(ctx, w, h, [[0, '#2b4c7e'], [0.55, '#8fb5dd'], [1, '#dfeaf5']]);
        hill(ctx, w, h, h * 0.62, h * 0.04, '#c9d9ec', r); hill(ctx, w, h, h * 0.7, h * 0.05, '#e3edf7', r);
        forest(ctx, w, h * 0.72, 46, u * 0.06, u * 0.18, '#2c5a4a', r, true, '#a9c2dc');
        fog(ctx, w, h * 0.75, h * 0.05, '#e6eef7', 0.6);
        hill(ctx, w, h, h * 0.82, h * 0.03, '#f4f8fc', r);
        forest(ctx, w, h * 0.86, 14, u * 0.18, u * 0.3, '#1f4a3a', r, true);
        ground(ctx, w, h, h * 0.9, '#ffffff', '#dfe9f4');
        snowfall(ctx, w, h, Math.round(w * h / 9000), r);
        break;
      case 'hills': {
        vgrad(ctx, w, h, [[0, '#9cc7ef'], [0.6, '#f7d9c4'], [1, '#fff3e6']]);
        const sg = ctx.createRadialGradient(w * 0.75, h * 0.45, 0, w * 0.75, h * 0.45, u * 0.35);
        sg.addColorStop(0, 'rgba(255,240,200,0.9)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
        hill(ctx, w, h, h * 0.6, h * 0.05, '#dce8f5', r, 1); hill(ctx, w, h, h * 0.68, h * 0.06, '#eaf1f9', r, 0.8);
        hill(ctx, w, h, h * 0.78, h * 0.05, '#f6f9fd', r, 1.1);
        for (let i = 0; i < 9; i++) pine(ctx, r() * w, h * (0.7 + r() * 0.15), u * (0.05 + r() * 0.06), '#3f6b5a', true);
        ground(ctx, w, h, h * 0.92, '#ffffff', '#eef4fa');
        break;
      }
      case 'lake':
        vgrad(ctx, w, h, [[0, '#1d1840'], [0.5, '#6b4c8f'], [0.62, '#d9a6c4'], [1, '#2a2350']]);
        stars(ctx, w, h, 160, r, 0.4);
        moon(ctx, w * 0.7, h * 0.2, u * 0.045);
        hill(ctx, w, h, h * 0.55, h * 0.04, '#3b2f5e', r);
        forest(ctx, w, h * 0.58, 50, u * 0.05, u * 0.12, '#1d1a38', r, true, '#6b4c8f');
        fog(ctx, w, h * 0.6, h * 0.04, '#d9a6c4', 0.35);
        { const g = ctx.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, '#8ea6cf'); g.addColorStop(1, '#c9d8ee'); ctx.fillStyle = g; ctx.fillRect(0, h * 0.6, w, h * 0.4); }
        // the moon's reflection, broken into shimmering streaks on the ice
        for (let i = 0; i < 46; i++) {
          const k = i / 46, y = h * (0.615 + k * 0.3);
          const half = u * (0.012 + k * 0.05) * (0.5 + r());
          const g2 = ctx.createLinearGradient(w * 0.7 - half, 0, w * 0.7 + half, 0);
          g2.addColorStop(0, 'rgba(255,250,220,0)'); g2.addColorStop(0.5, `rgba(255,250,225,${0.45 * (1 - k) + 0.08})`); g2.addColorStop(1, 'rgba(255,250,220,0)');
          ctx.fillStyle = g2; ctx.fillRect(w * 0.7 - half + (r() - 0.5) * u * 0.01, y, half * 2, Math.max(1, u * 0.003 * (1 + k)));
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = WU;
        for (let i = 0; i < 40; i++) { const x0 = r() * w, y = h * (0.62 + r() * 0.33), L = u * (0.03 + r() * 0.12); ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo(x0 + L / 2, y + (r() - 0.5) * u * 0.01, x0 + L, y + (r() - 0.5) * u * 0.008); ctx.stroke(); }
        ground(ctx, w, h, h * 0.93, '#f4f8fc', '#dde7f2');
        break;
      case 'village':
        vgrad(ctx, w, h, [[0, '#070d24'], [0.6, '#1c2b5a'], [1, '#33477d']]);
        stars(ctx, w, h, 300, r, 0.6);
        moon(ctx, w * 0.18, h * 0.16, u * 0.05);
        hill(ctx, w, h, h * 0.6, h * 0.05, '#c8d6ea', r);
        for (let i = 0; i < 9; i++) { const hw = u * (0.06 + r() * 0.04); house(ctx, w * (0.05 + i * 0.105) + r() * 20, h * (0.66 + r() * 0.06), hw, hw * 0.8, ['#7a3b3b', '#3b5a7a', '#6b5a3b', '#3b6b4a'][i % 4], '#2a2a3a', r() > 0.2); }
        fog(ctx, w, h * 0.72, h * 0.06, '#9fb3d6', 0.25);
        forest(ctx, w, h * 0.82, 18, u * 0.1, u * 0.2, '#16334a', r, true, '#3a5280');
        ground(ctx, w, h, h * 0.86, '#e8f0fa', '#c2d2e8');
        snowfall(ctx, w, h, Math.round(w * h / 12000), r);
        break;
      case 'cabin': {
        vgrad(ctx, w, h, [[0, '#0b1730'], [0.7, '#24406b'], [1, '#3a5a8a']]);
        stars(ctx, w, h, 220, r, 0.5);
        hill(ctx, w, h, h * 0.58, h * 0.06, '#28456e', r);
        forest(ctx, w, h * 0.66, 56, u * 0.06, u * 0.18, '#0f2a3d', r, true, '#3a5a8a');
        fog(ctx, w, h * 0.7, h * 0.05, '#9fb6d6', 0.3);
        ground(ctx, w, h, h * 0.72, '#dde8f5', '#b8cbe2');
        const cx = w * 0.42, cb = h * 0.8, cw = u * 0.32, ch = cw * 0.55;
        ctx.fillStyle = '#6b3f1f'; ctx.fillRect(cx, cb - ch, cw, ch);
        ctx.strokeStyle = '#4e2c13'; ctx.lineWidth = 2;
        for (let y = cb - ch + 8; y < cb; y += 10) { ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + cw, y); ctx.stroke(); }
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(cx - cw * 0.1, cb - ch); ctx.lineTo(cx + cw / 2, cb - ch - cw * 0.35); ctx.lineTo(cx + cw * 1.1, cb - ch); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5a5a5a'; ctx.fillRect(cx + cw * 0.72, cb - ch - cw * 0.3, cw * 0.08, cw * 0.2);
        for (let i = 0; i < 14; i++) {
          const k = i / 14, sx = cx + cw * 0.76 + Math.sin(k * 5) * u * 0.02 + k * u * 0.06, sy = cb - ch - cw * 0.34 - k * u * 0.22, sr = u * (0.012 + k * 0.03);
          const sg2 = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
          sg2.addColorStop(0, `rgba(215,220,235,${0.22 * (1 - k)})`); sg2.addColorStop(1, 'rgba(215,220,235,0)');
          ctx.fillStyle = sg2; ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
        }
        { const lg = ctx.createRadialGradient(cx + cw / 2, cb + u * 0.03, 0, cx + cw / 2, cb + u * 0.03, cw * 0.9); lg.addColorStop(0, 'rgba(255,190,100,0.35)'); lg.addColorStop(1, 'rgba(255,190,100,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(cx + cw / 2, cb + u * 0.03, cw * 0.9, u * 0.07, 0, 0, TAU); ctx.fill(); }
        for (const wx of [cx + cw * 0.12, cx + cw * 0.68]) {
          const g = ctx.createRadialGradient(wx + cw * 0.1, cb - ch * 0.55, 2, wx + cw * 0.1, cb - ch * 0.55, cw * 0.4);
          g.addColorStop(0, 'rgba(255,190,90,0.55)'); g.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = g; ctx.fillRect(wx - cw * 0.3, cb - ch, cw * 0.8, ch);
          ctx.fillStyle = '#ffcf6e'; ctx.fillRect(wx, cb - ch * 0.75, cw * 0.2, ch * 0.35);
          ctx.strokeStyle = '#4e2c13'; ctx.lineWidth = 2; ctx.strokeRect(wx, cb - ch * 0.75, cw * 0.2, ch * 0.35);
        }
        ctx.fillStyle = '#3e2410'; ctx.fillRect(cx + cw * 0.42, cb - ch * 0.62, cw * 0.16, ch * 0.62);
        for (let i = 0; i < 8; i++) { const fx = i < 4 ? r() * (cx - cw * 0.35) : cx + cw * 1.35 + r() * (w - cx - cw * 1.35); pine(ctx, fx, h * 0.95 + r() * 6, u * (0.2 + r() * 0.12), '#12324a', true); }
        snowfall(ctx, w, h, Math.round(w * h / 10000), r);
        break;
      }
      case 'candy':
        vgrad(ctx, w, h, [[0, '#ff9ab8'], [0.6, '#ffd6e2'], [1, '#fff4f7']]);
        hill(ctx, w, h, h * 0.62, h * 0.05, '#ffe9f0', r);
        for (let i = 0; i < 9; i++) { const lx = r() * w, lb = h * (0.66 + r() * 0.06), lh = u * (0.1 + r() * 0.08), lr = u * 0.04; ctx.fillStyle = '#f5f5f5'; ctx.fillRect(lx - u * 0.003, lb - lh, u * 0.006, lh); const lg = ctx.createRadialGradient(lx, lb - lh, 1, lx, lb - lh, lr); lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.4, ['#ff7eb6', '#7fd8ff', '#b6ff8a'][i % 3]); lg.addColorStop(1, ['#e8326c', '#2f8fd8', '#4cc04a'][i % 3]); ctx.fillStyle = lg; circle(ctx, lx, lb - lh, lr); ctx.fill(); }
        for (let i = 0; i < 16; i++) candyCane(ctx, r() * w, h * (0.7 + r() * 0.18), u * (0.14 + r() * 0.16), u * (0.02 + r() * 0.012));
        ground(ctx, w, h, h * 0.86, '#ffffff', '#ffe9f0');
        for (let i = 0; i < 12; i++) { const x = r() * w, y = h * (0.88 + r() * 0.1), s = u * 0.02; ctx.fillStyle = ['#ff4b6b', '#3fd06b', '#ffd23f', '#4ab0ff'][i % 4]; ctx.beginPath(); ctx.arc(x, y, s, Math.PI, 0); ctx.fill(); }
        snowfall(ctx, w, h, Math.round(w * h / 14000), r);
        break;
      case 'aurora':
        vgrad(ctx, w, h, [[0, '#020814'], [0.6, '#0a1f35'], [1, '#12324a']]);
        stars(ctx, w, h, 350, r, 0.7);
        auroraBands(ctx, w, h, r, 0.55);
        ctx.fillStyle = '#0b1a2a';
        ctx.beginPath(); ctx.moveTo(0, h * 0.68);
        for (let x = 0; x <= w; x += w / 12) ctx.lineTo(x, h * (0.5 + r() * 0.15));
        ctx.lineTo(w, h * 0.7); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(230,240,255,0.85)';
        fog(ctx, w, h * 0.74, h * 0.06, '#5fd3b0', 0.12);
        forest(ctx, w, h * 0.8, 40, u * 0.06, u * 0.14, '#06121f', r, true, '#1d3d55');
        ground(ctx, w, h, h * 0.82, '#a9c4dc', '#6d8db0');
        break;
      case 'ginger':
        vgrad(ctx, w, h, [[0, '#3b1d4a'], [0.5, '#c0603a'], [1, '#ffd29a']]);
        stars(ctx, w, h, 80, r, 0.3);
        hill(ctx, w, h, h * 0.66, h * 0.04, '#fff3e2', r);
        for (let i = 0; i < 6; i++) gingerHouse(ctx, w * (0.04 + i * 0.165), h * (0.82 + r() * 0.05), u * (0.12 + r() * 0.05), r);
        ground(ctx, w, h, h * 0.86, '#fffaf2', '#f2e2cc');
        snowfall(ctx, w, h, Math.round(w * h / 12000), r);
        break;
      case 'workshop': {
        vgrad(ctx, w, h, [[0, '#050a1f'], [0.65, '#1c2a5c'], [1, '#2e3f78']]);
        stars(ctx, w, h, 300, r, 0.6);
        moon(ctx, w * 0.78, h * 0.18, u * 0.07);
        // sleigh silhouette across the moon
        ctx.fillStyle = '#0a0f25';
        const mx = w * 0.72, my = h * 0.17, ms = u * 0.012;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(mx - i * ms * 6, my + i * ms * 0.8, ms * 2.2, ms * 1, 0, 0, TAU); ctx.fill(); ctx.fillRect(mx - i * ms * 6 + ms * 1.4, my + i * ms * 0.8 - ms * 2.5, ms * 0.5, ms * 2); }
        ctx.beginPath(); ctx.moveTo(mx + ms * 4, my - ms); ctx.lineTo(mx + ms * 9, my - ms); ctx.lineTo(mx + ms * 10, my + ms * 2); ctx.lineTo(mx + ms * 3, my + ms * 2); ctx.closePath(); ctx.fill();
        hill(ctx, w, h, h * 0.64, h * 0.04, '#d5e1f0', r);
        const bx = w * 0.3, bb = h * 0.82, bw = u * 0.6, bh = bw * 0.42;
        ctx.fillStyle = '#9b2a2a'; ctx.fillRect(bx, bb - bh, bw, bh);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(bx - bw * 0.06, bb - bh); ctx.lineTo(bx + bw / 2, bb - bh - bw * 0.28); ctx.lineTo(bx + bw * 1.06, bb - bh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7a1f1f'; ctx.beginPath(); ctx.moveTo(bx, bb - bh); ctx.lineTo(bx + bw / 2, bb - bh - bw * 0.24); ctx.lineTo(bx + bw, bb - bh); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 6; i++) {
          const wx = bx + bw * (0.06 + i * 0.155);
          const g = ctx.createRadialGradient(wx + bw * 0.04, bb - bh * 0.62, 2, wx + bw * 0.04, bb - bh * 0.62, bw * 0.1); g.addColorStop(0, 'rgba(255,200,100,0.6)'); g.addColorStop(1, 'rgba(255,200,100,0)');
          ctx.fillStyle = g; ctx.fillRect(wx - bw * 0.06, bb - bh * 0.85, bw * 0.2, bh * 0.5);
          ctx.fillStyle = '#ffd27a'; ctx.fillRect(wx, bb - bh * 0.78, bw * 0.08, bh * 0.28);
        }
        ctx.fillStyle = '#3e2410'; rr(ctx, bx + bw * 0.44, bb - bh * 0.42, bw * 0.12, bh * 0.42, [bw * 0.06, bw * 0.06, 0, 0]); ctx.fill();
        wreath(ctx, bx + bw * 0.5, bb - bh * 0.55);
        for (let i = 0; i < 22; i++) { ctx.fillStyle = LIGHT_COLORS[i % 5]; circle(ctx, bx + (i / 21) * bw, bb - bh + 4 + Math.sin(i) * 2, u * 0.005); ctx.fill(); }
        forest(ctx, w, h * 0.86, 16, u * 0.1, u * 0.22, '#122a44', r, true);
        ground(ctx, w, h, h * 0.86, '#f0f5fb', '#cfdcec');
        for (let i = 0; i < 5; i++) drawPresentFlat(ctx, w * (0.2 + i * 0.13), h * 0.9, u * 0.04, i);
        snowfall(ctx, w, h, Math.round(w * h / 9000), r);
        break;
      }
      case 'spirit': {
        vgrad(ctx, w, h, [[0, '#030616'], [0.55, '#14224f'], [1, '#2a1838']]);
        stars(ctx, w, h, 400, r, 0.7);
        auroraBands(ctx, w, h, r, 0.4);
        const rays = ctx.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.3, u * 0.7);
        rays.addColorStop(0, 'rgba(255,220,120,0.35)'); rays.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = rays; ctx.fillRect(0, 0, w, h);
        hill(ctx, w, h, h * 0.78, h * 0.03, '#e8eef8', r);
        forest(ctx, w, h * 0.82, 26, u * 0.08, u * 0.16, '#0f2a3d', r, true);
        xmasTree(ctx, w / 2, h * 0.9, u * 0.72, r, 0);
        ground(ctx, w, h, h * 0.88, '#ffffff', '#dfe7f2');
        for (let i = 0; i < 7; i++) drawPresentFlat(ctx, w / 2 - u * 0.22 + i * u * 0.065, h * 0.86, u * (0.035 + (i % 2) * 0.012), i);
        snowfall(ctx, w, h, Math.round(w * h / 7000), r);
        break;
      }
      case 'road': {
        vgrad(ctx, w, h, [[0, '#8fb3d9'], [0.55, '#dfe8f2'], [1, '#f6f9fc']]);
        hill(ctx, w, h, h * 0.55, h * 0.03, '#d3dfec', r);
        forest(ctx, w, h * 0.58, 60, u * 0.05, u * 0.1, '#5d7d78', r, true, '#c9d8ea');
        fog(ctx, w, h * 0.6, h * 0.04, '#eef3f8', 0.55);
        ground(ctx, w, h, h * 0.6, '#f4f8fc', '#e6eef6');
        // the road winds toward the horizon
        ctx.fillStyle = '#c2ccd8';
        ctx.beginPath(); ctx.moveTo(w * 0.47, h * 0.6); ctx.bezierCurveTo(w * 0.42, h * 0.7, w * 0.62, h * 0.78, w * 0.32, h); ctx.lineTo(w * 0.72, h); ctx.bezierCurveTo(w * 0.86, h * 0.78, w * 0.5, h * 0.7, w * 0.52, h * 0.6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = u * 0.004; ctx.setLineDash([u * 0.02, u * 0.02]);
        ctx.beginPath(); ctx.moveTo(w * 0.495, h * 0.6); ctx.bezierCurveTo(w * 0.47, h * 0.7, w * 0.72, h * 0.78, w * 0.52, h); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 8; i++) { const k = i / 8, y = h * (0.62 + k * 0.38), x = w * (0.36 - k * 0.12); ctx.fillStyle = '#5a3b22'; ctx.fillRect(x, y - u * (0.02 + k * 0.06), u * 0.004 * (1 + k), u * (0.02 + k * 0.06)); ctx.fillStyle = '#ff7a00'; ctx.fillRect(x, y - u * (0.02 + k * 0.06), u * 0.004 * (1 + k), u * 0.008 * (1 + k)); }
        forest(ctx, w * 0.25, h * 0.95, 5, u * 0.15, u * 0.25, '#2c4a44', r, true);
        ctx.save(); ctx.translate(w * 0.75, 0); forest(ctx, w * 0.25, h * 0.95, 5, u * 0.15, u * 0.25, '#2c4a44', r, true); ctx.restore();
        snowfall(ctx, w, h, Math.round(w * h / 12000), r);
        break;
      }
      case 'meadow':
        vgrad(ctx, w, h, [[0, '#a9c9ea'], [0.6, '#eef3f9'], [1, '#ffffff']]);
        { const sg = ctx.createRadialGradient(w * 0.2, h * 0.3, 0, w * 0.2, h * 0.3, u * 0.3); sg.addColorStop(0, 'rgba(255,250,230,0.8)'); sg.addColorStop(1, 'rgba(255,250,230,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h); }
        hill(ctx, w, h, h * 0.66, h * 0.025, '#e9f0f8', r, 0.7);
        for (let i = 0; i < 4; i++) { const x = w * (0.55 + i * 0.1); pine(ctx, x, h * 0.67, u * (0.08 + i * 0.01), '#4d6e68', true); }
        ground(ctx, w, h, h * 0.72, '#ffffff', '#eaf1f8');
        ctx.strokeStyle = '#6b5a45'; ctx.lineWidth = u * 0.004;
        for (let i = 0; i < 60; i++) { const x = r() * w, y = h * (0.74 + r() * 0.24), L = u * (0.01 + r() * 0.03); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + L * 0.3, y - L * 0.6, x + L * 0.1, y - L); ctx.stroke(); }
        ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = u * 0.006;
        for (let i = 0; i < 9; i++) { const x = w * (0.05 + i * 0.05), y = h * 0.86 - i * h * 0.012; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - u * 0.05); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(w * 0.05, h * 0.86 - u * 0.035); ctx.lineTo(w * 0.45, h * 0.86 - h * 0.096 - u * 0.035); ctx.stroke();
        snowfall(ctx, w, h, Math.round(w * h / 18000), r);
        break;
      case 'mountain': {
        vgrad(ctx, w, h, [[0, '#2f3f7a'], [0.45, '#e9a4a8'], [0.7, '#ffd9b0'], [1, '#fff3e4']]);
        const peak = (base, amp, col, snowy) => {
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
          const pts = []; for (let x = 0; x <= w; x += w / 9) pts.push([x, base - r() * amp]);
          pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
          if (snowy) { ctx.fillStyle = 'rgba(255,255,255,0.92)'; for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i]; if (y > pts[i - 1][1] || y > pts[i + 1][1]) continue; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.035, y + amp * 0.22); ctx.lineTo(x + w * 0.012, y + amp * 0.17); ctx.lineTo(x - w * 0.012, y + amp * 0.25); ctx.lineTo(x - w * 0.035, y + amp * 0.2); ctx.closePath(); ctx.fill(); } }
        };
        peak(h * 0.62, h * 0.32, '#8e7fae', true);
        peak(h * 0.72, h * 0.22, '#6b6496', true);
        hill(ctx, w, h, h * 0.8, h * 0.02, '#e9eef7', r);
        fog(ctx, w, h * 0.79, h * 0.06, '#f2c7c0', 0.35);
        forest(ctx, w, h * 0.84, 40, u * 0.05, u * 0.12, '#3b4a6b', r, true, '#b9a3bf');
        ground(ctx, w, h, h * 0.86, '#ffffff', '#f2e9e6');
        break;
      }
      case 'starfield':
        vgrad(ctx, w, h, [[0, '#040818'], [0.7, '#15275a'], [1, '#2a3c74']]);
        stars(ctx, w, h, 700, r, 0.8);
        // the Milky Way: soft clouds of light along a band, dusted with extra stars
        for (let i = 0; i < 140; i++) {
          const k = r(), bx = k * w, by = h * (0.45 - k * 0.38) + (r() - 0.5) * h * 0.12;
          const br = u * (0.03 + r() * 0.09);
          const cols = ['190,200,255', '230,210,255', '255,225,215'];
          const mg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
          mg.addColorStop(0, `rgba(${cols[i % 3]},${0.05 + r() * 0.05})`); mg.addColorStop(1, `rgba(${cols[i % 3]},0)`);
          ctx.fillStyle = mg; ctx.fillRect(bx - br, by - br, br * 2, br * 2);
        }
        for (let i = 0; i < 900; i++) {
          const k = r(), bx = k * w, by = h * (0.45 - k * 0.38) + (r() + r() + r() - 1.5) * h * 0.07;
          ctx.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; ctx.fillRect(bx, by, (0.4 + r() * 0.8) * WU, (0.4 + r() * 0.8) * WU);
        }
        hill(ctx, w, h, h * 0.8, h * 0.04, '#c6d3e8', r, 0.8);
        ground(ctx, w, h, h * 0.88, '#d8e2f0', '#a9bbd6');
        pine(ctx, w * 0.8, h * 0.82, u * 0.22, '#0f1d33', true);
        pine(ctx, w * 0.86, h * 0.84, u * 0.15, '#0f1d33', true);
        break;
      case 'bridge': {
        vgrad(ctx, w, h, [[0, '#53708f'], [0.6, '#b8cadd'], [1, '#e8eef5']]);
        forest(ctx, w, h * 0.55, 50, u * 0.07, u * 0.16, '#3c5a5a', r, true, '#a9bfd3');
        fog(ctx, w, h * 0.57, h * 0.05, '#e8eef5', 0.5);
        ground(ctx, w, h, h * 0.55, '#eef3f8', '#dfe8f1');
        const g = ctx.createLinearGradient(0, h * 0.62, 0, h); g.addColorStop(0, '#5f7f96'); g.addColorStop(1, '#8aa6bb');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, h * 0.68); ctx.quadraticCurveTo(w / 2, h * 0.6, w, h * 0.68); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.ellipse(r() * w, h * (0.75 + r() * 0.2), u * (0.03 + r() * 0.05), u * 0.008, 0, 0, TAU); ctx.fill(); }
        const bx = w * 0.28, bw = w * 0.44, by = h * 0.58, bh = u * 0.16;
        ctx.fillStyle = '#9b2a2a'; ctx.fillRect(bx, by - bh, bw, bh);
        ctx.fillStyle = '#7a1f1f'; for (let x = bx + bw * 0.04; x < bx + bw * 0.96; x += bw * 0.09) ctx.fillRect(x, by - bh * 0.75, bw * 0.05, bh * 0.4);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(bx - bw * 0.03, by - bh); ctx.lineTo(bx + bw * 0.08, by - bh - bh * 0.55); ctx.lineTo(bx + bw * 0.92, by - bh - bh * 0.55); ctx.lineTo(bx + bw * 1.03, by - bh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4e2c13'; ctx.fillRect(bx - bw * 0.02, by, bw * 1.04, u * 0.015);
        ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.ellipse(bx, by - bh * 0.4, bw * 0.05, bh * 0.6, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
        wreath(ctx, bx + bw / 2, by - bh - bh * 0.2);
        forest(ctx, w, h * 0.98, 6, u * 0.18, u * 0.3, '#24423f', r, true);
        snowfall(ctx, w, h, Math.round(w * h / 11000), r);
        break;
      }
      case 'skating': {
        vgrad(ctx, w, h, [[0, '#0e1a3c'], [0.6, '#2c3f78'], [1, '#4a5f99']]);
        stars(ctx, w, h, 200, r, 0.45);
        moon(ctx, w * 0.82, h * 0.16, u * 0.04);
        forest(ctx, w, h * 0.56, 60, u * 0.06, u * 0.14, '#16264a', r, true, '#34477f');
        fog(ctx, w, h * 0.58, h * 0.04, '#8fa6d6', 0.3);
        ground(ctx, w, h, h * 0.56, '#dbe5f3', '#c3d2e8');
        const g = ctx.createRadialGradient(w / 2, h * 0.78, u * 0.05, w / 2, h * 0.78, w * 0.4);
        g.addColorStop(0, '#c9e3ff'); g.addColorStop(1, '#88aedb');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.78, w * 0.38, h * 0.15, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 14; i++) { ctx.beginPath(); const a = r() * TAU; ctx.ellipse(w / 2 + (r() - 0.5) * w * 0.4, h * 0.78 + (r() - 0.5) * h * 0.12, u * (0.04 + r() * 0.08), u * 0.015, a * 0.1, 0, Math.PI * (0.6 + r())); ctx.stroke(); }
        // string lights around the pond
        for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; const x = w / 2 + Math.cos(a) * w * 0.41, y = h * 0.78 + Math.sin(a) * h * 0.17; const c = LIGHT_COLORS[i % 5]; const lg = ctx.createRadialGradient(x, y, 0, x, y, u * 0.015); lg.addColorStop(0, c); lg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = lg; ctx.fillRect(x - u * 0.015, y - u * 0.015, u * 0.03, u * 0.03); }
        // two skaters
        for (const [x, d] of [[0.42, 1], [0.6, -1]]) {
          ctx.save(); ctx.translate(w * x, h * 0.79); ctx.scale(d * u * 0.0011, u * 0.0011);
          ctx.fillStyle = '#1b1b1f'; ctx.fillRect(-14, -2, 20, 3); ctx.fillRect(4, -16, 18, 3);
          ctx.strokeStyle = '#2a3550'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(-4, -4); ctx.moveTo(0, -50); ctx.lineTo(12, -18); ctx.stroke();
          ctx.fillStyle = d > 0 ? '#d4202f' : '#2e9e4a'; rr(ctx, -10, -82, 22, 36, 8); ctx.fill();
          ctx.strokeStyle = ctx.fillStyle; ctx.beginPath(); ctx.moveTo(8, -74); ctx.lineTo(30, -66); ctx.moveTo(-8, -74); ctx.lineTo(-28, -82); ctx.stroke(); ctx.lineCap = 'butt';
          ctx.fillStyle = '#f1c9a5'; circle(ctx, 2, -92, 10); ctx.fill();
          ctx.fillStyle = d > 0 ? '#ffffff' : '#ffd23f'; ctx.beginPath(); ctx.arc(2, -96, 10, Math.PI, 0); ctx.fill();
          ctx.restore();
        }
        snowfall(ctx, w, h, Math.round(w * h / 14000), r);
        break;
      }
      case 'morning': {
        // indoors: fireplace, tree and presents on Christmas morning
        vgrad(ctx, w, h, [[0, '#5a2a24'], [1, '#3a1a16']]);
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = u * 0.004;
        for (let x = 0; x < w; x += u * 0.06) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h * 0.72); ctx.stroke(); }
        ctx.fillStyle = '#7a4a2a'; ctx.fillRect(0, h * 0.72, w, h * 0.28);
        ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let y = h * 0.74; y < h; y += u * 0.03) ctx.fillRect(0, y, w, 1.5);
        // window with snow outside
        const wx = w * 0.62, wy = h * 0.12, ww = w * 0.22, wh = h * 0.36;
        const sky = ctx.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, '#9cc0e8'); sky.addColorStop(1, '#e6f0fa');
        ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
        ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip(); forest(ctx, w, wy + wh * 0.9, 30, u * 0.04, u * 0.09, '#5d7d78', r, true); snowfall(ctx, w, h * 0.5, 120, r); ctx.restore();
        ctx.strokeStyle = '#f2e6d0'; ctx.lineWidth = u * 0.012; ctx.strokeRect(wx, wy, ww, wh);
        ctx.lineWidth = u * 0.006; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
        wreath(ctx, wx + ww / 2, wy + wh * 0.12);
        // fireplace with stockings
        const fx = w * 0.08, fw = w * 0.3, fy = h * 0.34;
        ctx.fillStyle = '#9a4a32'; ctx.fillRect(fx, fy, fw, h * 0.72 - fy);
        ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1;
        for (let y = fy; y < h * 0.72; y += u * 0.025) for (let x = fx + ((y / (u * 0.025)) % 2) * u * 0.025; x < fx + fw; x += u * 0.05) ctx.strokeRect(x, y, u * 0.05, u * 0.025);
        ctx.fillStyle = '#e8dcc4'; ctx.fillRect(fx - fw * 0.06, fy - u * 0.02, fw * 1.12, u * 0.03);
        ctx.fillStyle = '#1b0f0a'; ctx.beginPath(); ctx.moveTo(fx + fw * 0.2, h * 0.72); ctx.lineTo(fx + fw * 0.2, fy + (h * 0.72 - fy) * 0.35); ctx.quadraticCurveTo(fx + fw / 2, fy + (h * 0.72 - fy) * 0.15, fx + fw * 0.8, fy + (h * 0.72 - fy) * 0.35); ctx.lineTo(fx + fw * 0.8, h * 0.72); ctx.closePath(); ctx.fill();
        const fireG = ctx.createRadialGradient(fx + fw / 2, h * 0.7, 0, fx + fw / 2, h * 0.7, fw * 0.4); fireG.addColorStop(0, '#fff2a8'); fireG.addColorStop(0.4, '#ff9a2a'); fireG.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = fireG; ctx.beginPath(); ctx.moveTo(fx + fw * 0.3, h * 0.71); ctx.quadraticCurveTo(fx + fw * 0.35, h * 0.58, fx + fw * 0.45, h * 0.62); ctx.quadraticCurveTo(fx + fw * 0.5, h * 0.52, fx + fw * 0.56, h * 0.62); ctx.quadraticCurveTo(fx + fw * 0.66, h * 0.58, fx + fw * 0.7, h * 0.71); ctx.closePath(); ctx.fill();
        const glowR = ctx.createRadialGradient(fx + fw / 2, h * 0.68, 0, fx + fw / 2, h * 0.68, w * 0.4); glowR.addColorStop(0, 'rgba(255,170,80,0.25)'); glowR.addColorStop(1, 'rgba(255,170,80,0)'); ctx.fillStyle = glowR; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 3; i++) { const sx = fx + fw * (0.15 + i * 0.32), sy = fy + u * 0.01; ctx.fillStyle = ['#d4202f', '#2e9e4a', '#d4202f'][i]; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + u * 0.03, sy); ctx.lineTo(sx + u * 0.03, sy + u * 0.07); ctx.quadraticCurveTo(sx + u * 0.05, sy + u * 0.09, sx + u * 0.01, sy + u * 0.095); ctx.lineTo(sx, sy + u * 0.09); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(sx - u * 0.003, sy, u * 0.036, u * 0.015); }
        xmasTree(ctx, w * 0.5, h * 0.84, u * 0.62, r, 0);
        for (let i = 0; i < 8; i++) drawPresentFlat(ctx, w * 0.36 + i * u * 0.05, h * 0.86, u * (0.04 + (i % 3) * 0.012), i);
        ctx.fillStyle = '#b83228'; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.92, w * 0.3, h * 0.05, 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 8; i++) drawPresentFlat(ctx, w * 0.33 + i * u * 0.065, h * 0.93, u * (0.045 + (i % 2) * 0.015), i + 3);
        break;
      }
      default:
        vgrad(ctx, w, h, [[0, '#334'], [1, '#556']]);
    }
    if (scene) finish(ctx, w, h);
    ctx.restore();
  }
  function drawPresentFlat(ctx, x, base, s, i) {
    const st = PRESENT_STYLES[i % PRESENT_STYLES.length];
    ctx.fillStyle = st.box; ctx.fillRect(x, base - s, s, s);
    ctx.fillStyle = st.rib; ctx.fillRect(x + s * 0.42, base - s, s * 0.16, s); ctx.fillRect(x, base - s * 0.6, s, s * 0.14);
    ctx.beginPath(); ctx.ellipse(x + s * 0.35, base - s * 1.05, s * 0.16, s * 0.09, -0.5, 0, TAU); ctx.ellipse(x + s * 0.65, base - s * 1.05, s * 0.16, s * 0.09, 0.5, 0, TAU); ctx.fill();
  }

  // ---------- flake looks + atlas (cells: 0 soft, 1 crystal, 2 star) ----------
  function makeFlakeAtlas(cell) {
    cell = cell || 64;
    return mk(cell * 3, cell, (g) => {
      const c = cell / 2;
      const grd = g.createRadialGradient(c, c, 0, c, c, c);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.95)');
      grd.addColorStop(0.68, 'rgba(150,170,195,0.45)'); grd.addColorStop(1, 'rgba(150,170,195,0)');
      g.fillStyle = grd; g.fillRect(0, 0, cell, cell);
      g.save(); g.translate(cell + c, c); g.lineCap = 'round';
      const k = cell / 64;
      for (const pass of [{ c: 'rgba(90,120,160,0.45)', w: 5 * k }, { c: '#ffffff', w: 2.6 * k }]) {
        g.strokeStyle = pass.c; g.lineWidth = pass.w;
        for (let i = 0; i < 6; i++) {
          g.save(); g.rotate((i * Math.PI) / 3); g.beginPath();
          g.moveTo(0, 0); g.lineTo(0, -26 * k);
          g.moveTo(0, -12 * k); g.lineTo(-7 * k, -19 * k); g.moveTo(0, -12 * k); g.lineTo(7 * k, -19 * k);
          g.moveTo(0, -20 * k); g.lineTo(-4 * k, -24 * k); g.moveTo(0, -20 * k); g.lineTo(4 * k, -24 * k);
          g.stroke(); g.restore();
        }
      }
      g.restore();
      g.save(); g.translate(cell * 2 + c, c);
      const sg = g.createRadialGradient(0, 0, 0, 0, 0, c);
      sg.addColorStop(0, 'rgba(255,255,255,0.7)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg; g.fillRect(-c, -c, cell, cell);
      star(g, 0, 0, 22 * k, 9 * k, 5);
      g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = 'rgba(90,120,160,0.5)'; g.lineWidth = 2 * k; g.stroke();
      g.restore();
    });
  }
  const PASTEL = [[255, 190, 220], [190, 225, 255], [255, 230, 160], [190, 255, 220]];
  const SPIRIT = [[255, 60, 70], [60, 220, 110], [255, 215, 0], [255, 255, 255]];
  function flakeLook(style, r, rand) {
    rand = rand || Math.random;
    const L = { cell: 0, c: [255, 255, 255], a: 1, size: 1, twinkle: 0 };
    switch (style) {
      case 'fluffy': L.size = 1.55; break;
      case 'tiny': L.size = 0.6; break;
      case 'powder': L.size = 0.85; L.a = 0.8; break;
      case 'blue': L.c = [185, 222, 255]; if (r > 2.3 && rand() < 0.5) L.cell = 1; break;
      case 'pink': L.c = rand() < 0.5 ? [255, 196, 222] : [255, 226, 238]; if (r > 2.3 && rand() < 0.4) L.cell = 1; break;
      case 'crystal': L.cell = rand() < 0.7 ? 1 : 0; L.size = 1.25; break;
      case 'glitter': if (rand() < 0.35) { L.c = PASTEL[(rand() * 4) | 0]; L.twinkle = 1; } break;
      case 'stars': L.cell = 2; L.size = 1.35; L.c = rand() < 0.4 ? [255, 245, 190] : [255, 255, 255]; L.twinkle = rand() < 0.3 ? 1 : 0; break;
      case 'gold': L.cell = rand() < 0.4 ? 1 : 0; L.c = [255, 212, 90]; L.twinkle = rand() < 0.5 ? 1 : 0; L.size = 1.1; break;
      case 'spirit': { const k = rand(); L.cell = k < 0.35 ? 2 : k < 0.65 ? 1 : 0; L.c = SPIRIT[(rand() * 4) | 0]; L.twinkle = 1; L.size = 1.25; break; }
      default: if (r > 2.3 && rand() < 0.55) L.cell = 1;
    }
    return L;
  }

  // ---------- item previews for the menu ----------
  function previewBg(ctx, w, h, top, bottom) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top || '#1d3557'); g.addColorStop(1, bottom || '#2d4a7a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  function snowStrip(ctx, w, y, h) {
    ctx.fillStyle = '#f4f8fc';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, y);
    for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y + Math.sin(x * 0.15) * 2);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  }
  let atlasForPreview = null;
  function drawItemPreview(ctx, item, w, h, t) {
    t = t || 0;
    const d = item.data;
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    switch (item.cat) {
      case 'avatar': {
        const M = root.SnowMP;
        previewBg(ctx, w, h);
        if (M) M.drawAvatar(ctx, w / 2, h / 2 - 2, Math.min(w, h) * 0.36, d.avatar, {});
        break;
      }
      case 'mail': {
        const M = root.SnowMP;
        previewBg(ctx, w, h); snowStrip(ctx, w, h * 0.86, h);
        if (M) {
          const C = M.COMPANY[d.company];
          const ps = Math.min(w / 300, h / 140);
          M.drawPlane(ctx, w * 0.5, h * 0.33, ps, C, { t, lights: true });
          const ts = Math.min(w / 260, h / 150);
          ctx.save(); ctx.translate(w * 0.5, h * 0.87); ctx.scale(ts, ts); M.drawMailTruck(ctx, 0, 0, C, { t: 0.2, dist: t * 30, lights: false }); ctx.restore();
        }
        break;
      }
      case 'plow': case 'salt': case 'blower': case 'mini': {
        const SA = root.SnowArt;
        previewBg(ctx, w, h); snowStrip(ctx, w, h * 0.84, h);
        const dims = { plow: [186, -156, 100], salt: [184, -176, 108], blower: [128, -110, 112], mini: [108, -98, 104] }[item.cat];
        const s = Math.min((w * 0.9) / dims[0], (h * 0.76) / dims[2]);
        const front = -dims[1] - dims[0];
        const p = { x: w / 2 + (dims[0] * s) / 2 - (dims[0] + dims[1] + front) * 0 - front * s, gy: h * 0.86, dir: 1, s, pal: d, spin: t * 3, mound: 0 };
        p.x = w / 2 - (dims[1] + dims[0] / 2) * s;
        const fn = { plow: SA.drawPlow, salt: SA.drawSalt, blower: SA.drawBlower, mini: SA.drawMini }[item.cat];
        fn(ctx, p, t);
        break;
      }
      case 'kid': {
        previewBg(ctx, w, h); snowStrip(ctx, w, h * 0.84, h);
        const s = (h * 0.62) / 60;
        root.SnowArt.drawKid(ctx, { x: w / 2 - 10 * s, gy: h * 0.86, dir: 1, s, pal: d, step: t * 6, scoop: 0.3 + 0.3 * Math.sin(t * 3), load: 3 }, t);
        break;
      }
      case 'wallpaper':
        if (d.scene) paintWallpaper(ctx, w, h, d.scene);
        else {
          previewBg(ctx, w, h, '#2a2f3a', '#3a4150');
          ctx.strokeStyle = '#cfd6e2'; ctx.lineWidth = 3; rr(ctx, w * 0.25, h * 0.2, w * 0.5, h * 0.45, 6); ctx.stroke();
          ctx.fillStyle = '#cfd6e2'; ctx.fillRect(w * 0.45, h * 0.65, w * 0.1, h * 0.1); ctx.fillRect(w * 0.37, h * 0.74, w * 0.26, h * 0.04);
          ctx.fillStyle = '#9aa7bb'; ctx.font = `600 ${Math.round(h * 0.09)}px -apple-system, Segoe UI, sans-serif`; ctx.textAlign = 'center';
          ctx.fillText('Yours', w / 2, h * 0.47); ctx.textAlign = 'left';
        }
        break;
      case 'sky': {
        previewBg(ctx, w, h, '#5d6b80', '#7b889b');
        ctx.fillStyle = '#eef1f6'; rr(ctx, w * 0.1, h * 0.25, w * 0.45, h * 0.5, 4); ctx.fill();
        ctx.fillStyle = '#dfe3ea'; rr(ctx, w * 0.45, h * 0.4, w * 0.45, h * 0.45, 4); ctx.fill();
        if (d.kind === 'none') { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = `600 ${Math.round(h * 0.1)}px -apple-system, Segoe UI, sans-serif`; ctx.fillText('No tint', w * 0.06, h * 0.16); }
        else drawSky(ctx, w, h, d, t, 4.5);
        break;
      }
      case 'lights': {
        previewBg(ctx, w, h, '#0e1a2b', '#1b2b44');
        ctx.save(); ctx.translate(0, h * 0.3); ctx.scale(1.5, 1.5); drawLights(ctx, w / 1.5, d, t + 1); ctx.restore();
        break;
      }
      case 'flakes': {
        previewBg(ctx, w, h, '#14243d', '#2a4466');
        if (!atlasForPreview) atlasForPreview = makeFlakeAtlas(64);
        const r = rng(99);
        for (let i = 0; i < 16; i++) {
          const rad = 1 + r() * 2.6;
          const L = flakeLook(d.style, rad, r);
          const sz = rad * (L.cell ? 4.2 : 3.2) * L.size * (w / 140);
          const x = r() * w, y = ((r() * h + t * 20 * (0.5 + r())) % (h + 20)) - 10;
          ctx.globalAlpha = L.twinkle ? 0.6 + 0.4 * Math.sin(t * 4 + i) : 1;
          ctx.drawImage(atlasForPreview, L.cell * 64, 0, 64, 64, x - sz / 2, y - sz / 2, sz, sz);
          if (L.c[0] !== 255 || L.c[1] !== 255 || L.c[2] !== 255) {
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = rgba(L.c, 0.75); circle(ctx, x, y, sz / 2); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
          }
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'sign': {
        previewBg(ctx, w, h, '#1b2b48', '#33507a'); snowStrip(ctx, w, h * 0.86, h);
        const sc = Math.min((w * 0.8) / SIGN.w, (h * 0.8) / (SIGN.h + 30));
        ctx.save(); ctx.translate(w / 2 - (SIGN.w * sc) / 2, h * 0.9); ctx.scale(sc, sc);
        drawSign(ctx, 0, 0, ['Snow Day', '11 days to Christmas'], false, t, { frac: 0.55, crowbars: 3 }, SIGN.h + 26, d);
        ctx.restore();
        break;
      }
      case 'train': {
        previewBg(ctx, w, h, '#1b2b48', '#33507a'); snowStrip(ctx, w, h * 0.86, h);
        if (root.SnowArt && root.SnowArt.drawTrain) {
          const sc = Math.min((w * 0.95) / 300, (h * 0.8) / 100);
          ctx.save(); ctx.translate(w / 2 + (150 * sc), h * 0.88); ctx.scale(sc, sc);
          root.SnowArt.drawTrain(ctx, 0, 0, { t, skin: d, cars: ['gifts'], dist: t * 40, preview: true });
          ctx.restore();
        }
        break;
      }
      case 'radio': {
        previewBg(ctx, w, h, '#1b2b48', '#33507a'); snowStrip(ctx, w, h * 0.86, h);
        if (root.SnowArt && root.SnowArt.drawRadio) {
          const R = root.SnowArt.RADIO, s = Math.min((w * 0.86) / R.w, (h * 0.78) / R.h);
          ctx.save(); ctx.translate(w / 2 - (R.w * s) / 2, h * 0.9); ctx.scale(s, s);
          root.SnowArt.drawRadio(ctx, 0, 0, { t, skin: d, state: 'playing', text: 'Snow Day FM', needle: 0.62, volume: 65, glow: 1 });
          ctx.restore();
        }
        break;
      }
      case 'hat': {
        previewBg(ctx, w, h); snowStrip(ctx, w, h * 0.85, h);
        const s = (h * 0.8) / 100;
        drawSnowman(ctx, w / 2, h * 0.87, s, 1, d.hat, t);
        break;
      }
      default: previewBg(ctx, w, h);
    }
    ctx.restore();
  }

  root.SnowArt = {
    rng, fills, drawPlow, drawSalt, drawBlower, BLOWER_TIP, drawKid, drawSnowman, drawHat,
    SIGN, drawSign, drawPresent, drawParachute, PRESENT_STYLES, drawLights, drawGarland, drawSky, drawCornerFrame, drawIdleFrost, prepFrostFull: (W, H, q) => frostFull(W, H, q), icicleShape, drawIcicleShape, drawSleigh, drawSnowGlobe,
    paintWallpaper, makeFlakeAtlas, flakeLook, drawItemPreview, star, LIGHT_COLORS,
  };
})(typeof window !== 'undefined' ? window : this);
