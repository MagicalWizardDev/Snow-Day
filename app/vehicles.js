// Snow Day vehicles: snow plow, salt truck, snowblower, ATV mini plow and the shovel kid.
// All drawn facing +x with the front at x = 0 and the ground at y = 0, in "vehicle units"
// (1 unit = 1 px at scale 1). Original designs.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const A = root.SnowArt;

  // ---------------------------------------------------------------- color helpers
  function hexToRgb(h) {
    const n = parseInt(h.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(c) { return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
  function shade(hex, k) { // k < 0 darker, k > 0 lighter
    if (!hex || hex[0] !== '#') return hex;
    const c = hexToRgb(hex);
    return rgbToHex(c.map((v) => (k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  }
  function alpha(hex, a) { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  const OUTLINE = 'rgba(18,20,28,0.55)';

  // ---------------------------------------------------------------- paint jobs
  // A paint job: { body, dark?, light?, trim, accent?, pattern?, decor? }
  function paint(p) {
    p = p || {};
    const body = p.body || '#d94333';
    return {
      body, dark: p.dark || shade(body, -0.32), light: p.light || shade(body, 0.3),
      trim: p.trim || '#f5b700', accent: p.accent || '#ffffff', accent2: p.accent2 || null,
      pattern: p.pattern || null, decor: p.decor || null,
    };
  }
  function baseFill(ctx, P, t, b) {
    const [x, y, w, h] = b;
    switch (P.pattern) {
      case 'gold': {
        const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
        g.addColorStop(0, '#fff0b0'); g.addColorStop(0.25, '#f2c44a'); g.addColorStop(0.55, '#c8901c'); g.addColorStop(0.8, '#f0c048'); g.addColorStop(1, '#9c6a0c');
        return g;
      }
      case 'chrome': {
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#f4f7fb'); g.addColorStop(0.3, '#9aa4b2'); g.addColorStop(0.48, '#e8edf3'); g.addColorStop(0.62, '#6c7685'); g.addColorStop(1, '#c9d0da');
        return g;
      }
      case 'ice': {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#e6f7ff'); g.addColorStop(0.5, '#9fd8ff'); g.addColorStop(1, '#c4ebff');
        return g;
      }
      case 'aurora': {
        const g = ctx.createLinearGradient(x, y, x + w, y);
        for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, `hsl(${(t * 50 + i * 55) % 360},72%,56%)`);
        return g;
      }
      case 'spirit': {
        const g = ctx.createLinearGradient(x, y, x + w, y + h * 0.3);
        const cols = ['#d4202f', '#1e9a48', '#e9b800'];
        const k = Math.floor(t * 2.5);
        for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, cols[(i + k) % 3]);
        return g;
      }
      case 'starry': {
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#16205a'); g.addColorStop(1, '#0b0f30');
        return g;
      }
      default: return P.body;
    }
  }
  // Pattern drawn on top of the base color, already clipped to the part.
  function overlay(ctx, P, t, b) {
    const [x, y, w, h] = b;
    const r = rng(Math.round(x * 7 + y * 13 + w));
    const A2 = P.accent;
    switch (P.pattern) {
      case 'stripes': {
        ctx.fillStyle = A2;
        for (let k = -h; k < w + h; k += 13) { ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + 6, y + h); ctx.lineTo(x + k + 6 + h, y); ctx.lineTo(x + k + h, y); ctx.closePath(); ctx.fill(); }
        break;
      }
      case 'dots': { // gingerbread icing
        ctx.strokeStyle = A2; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (const yy of [y + 3.5, y + h - 3.5]) {
          ctx.beginPath();
          for (let xx = x; xx <= x + w; xx += 6) ctx.quadraticCurveTo(xx + 1.5, yy + (yy < y + h / 2 ? 3 : -3), xx + 3, yy);
          ctx.stroke();
        }
        ctx.fillStyle = A2;
        for (let xx = x + 6; xx < x + w - 3; xx += 10) for (let yy = y + 10; yy < y + h - 7; yy += 9) { circle(ctx, xx + ((yy / 9) % 2) * 5, yy, 1.3); ctx.fill(); }
        const gum = ['#ff4b6b', '#3fd06b', '#ffd23f', '#4ab0ff'];
        for (let i = 0; i < Math.max(1, w / 26); i++) { ctx.fillStyle = gum[i % 4]; circle(ctx, x + 10 + i * 26, y + h / 2, 2.4); ctx.fill(); }
        ctx.lineCap = 'butt';
        break;
      }
      case 'ice': {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.9;
        for (let i = 0; i < w / 14; i++) {
          const sx = x + r() * w, sy = y + r() * h;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 4 + r() * 5, sy + 3 + r() * 4); ctx.lineTo(sx + 2 + r() * 8, sy + 8 + r() * 4); ctx.stroke();
        }
        for (let i = 0; i < w / 8; i++) {
          const a = 0.4 + 0.6 * Math.max(0, Math.sin(t * 3 + i * 1.7));
          ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(x + r() * w, y + r() * h, 1.4, 1.4);
        }
        break;
      }
      case 'gold': case 'chrome': {
        const k = ((t * 0.35) % 1.6) - 0.3;
        const gx = x + k * (w + h);
        const g = ctx.createLinearGradient(gx - 14, y, gx + 14, y + h * 0.6);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(gx - 12, y + h); ctx.lineTo(gx + 2, y + h); ctx.lineTo(gx + 2 + h, y); ctx.lineTo(gx - 12 + h, y); ctx.closePath(); ctx.fill();
        break;
      }
      case 'racing': {
        ctx.fillStyle = A2;
        const m = y + h * 0.52;
        ctx.fillRect(x, m - 4.5, w, 3); ctx.fillRect(x, m + 1.5, w, 3);
        break;
      }
      case 'twotone': {
        ctx.fillStyle = A2; ctx.fillRect(x, y + h * 0.56, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillRect(x, y + h * 0.56 - 0.8, w, 1.6);
        break;
      }
      case 'checker': {
        const s = 6;
        ctx.fillStyle = A2;
        for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) if ((i + j) % 2 === 0) ctx.fillRect(x + i * s, y + j * s, s, s);
        break;
      }
      case 'flames': {
        const base = y + h;
        const cols = [['#ffd23f', 0.95], ['#ff8a1f', 0.95], ['#e8321f', 0.95]];
        cols.forEach(([c, a], li) => {
          ctx.fillStyle = alpha(c, a);
          ctx.beginPath(); ctx.moveTo(x + w, base);
          const reach = w * (0.95 - li * 0.18);
          for (let k = 0; k <= 7; k++) {
            const fx = x + w - (k / 7) * reach;
            const fh = h * (0.65 - li * 0.14) * (1 - k / 9) * (0.75 + 0.25 * Math.sin(t * 9 + k * 1.3 + li));
            ctx.quadraticCurveTo(fx + 4, base - fh * 1.2, fx - reach / 14, base - fh * 0.25);
          }
          ctx.lineTo(x + w - reach, base); ctx.closePath(); ctx.fill();
        });
        break;
      }
      case 'plaid': {
        ctx.fillStyle = alpha(A2, 0.38);
        for (let xx = x - 2; xx < x + w; xx += 14) ctx.fillRect(xx, y, 5, h);
        for (let yy = y - 2; yy < y + h; yy += 14) ctx.fillRect(x, yy, w, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let xx = x + 8; xx < x + w; xx += 14) ctx.fillRect(xx, y, 1, h);
        for (let yy = y + 8; yy < y + h; yy += 14) ctx.fillRect(x, yy, w, 1);
        break;
      }
      case 'camo': {
        const cols = [A2, P.dark, P.accent2 || shade(P.body, 0.45)];
        for (let i = 0; i < (w * h) / 70; i++) {
          ctx.fillStyle = cols[i % 3];
          const cx = x + r() * w, cy = y + r() * h, rx = 3 + r() * 6, ry = 2 + r() * 4;
          ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, r() * 3, 0, TAU); ctx.fill();
        }
        break;
      }
      case 'polka': {
        ctx.fillStyle = A2;
        for (let yy = y + 4, row = 0; yy < y + h; yy += 8, row++) for (let xx = x + 4 + (row % 2) * 4; xx < x + w; xx += 8) { circle(ctx, xx, yy, 2.2); ctx.fill(); }
        break;
      }
      case 'snowflakes': {
        ctx.strokeStyle = A2; ctx.lineWidth = 1; ctx.lineCap = 'round';
        for (let i = 0; i < Math.max(2, (w * h) / 260); i++) {
          const cx = x + 4 + r() * (w - 8), cy = y + 4 + r() * (h - 8), s = 2.5 + r() * 2.5;
          ctx.beginPath();
          for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; ctx.moveTo(cx - Math.cos(a) * s, cy - Math.sin(a) * s); ctx.lineTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s); }
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
        break;
      }
      case 'starry': {
        for (let i = 0; i < (w * h) / 40; i++) {
          const tw = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2.5 + i * 2.3));
          ctx.fillStyle = i % 5 === 0 ? `rgba(255,214,90,${tw})` : `rgba(255,255,255,${tw})`;
          const sx = x + r() * w, sy = y + r() * h;
          if (i % 7 === 0) { A.star(ctx, sx, sy, 2.6, 1.1, 5); ctx.fill(); } else ctx.fillRect(sx, sy, 1.2, 1.2);
        }
        break;
      }
      case 'wood': {
        ctx.strokeStyle = 'rgba(60,30,10,0.35)'; ctx.lineWidth = 0.9;
        for (let yy = y + 2; yy < y + h; yy += 3.2) {
          ctx.beginPath(); ctx.moveTo(x, yy);
          for (let xx = x; xx <= x + w; xx += 8) ctx.lineTo(xx, yy + Math.sin(xx * 0.2 + yy) * 0.8);
          ctx.stroke();
        }
        break;
      }
      case 'aurora': {
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.moveTo(x, y + h);
          for (let xx = x; xx <= x + w; xx += 6) ctx.lineTo(xx, y + h * (0.3 + i * 0.2) + Math.sin(xx * 0.08 + t * 2 + i) * 4);
          ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'spirit': {
        for (let i = 0; i < (w * h) / 60; i++) {
          const tw = Math.max(0, Math.sin(t * 4 + i * 1.9));
          if (tw < 0.3) continue;
          ctx.fillStyle = `rgba(255,248,200,${tw})`;
          A.star(ctx, x + r() * w, y + r() * h, 2.4 * tw + 0.6, 0.9, 4); ctx.fill();
        }
        break;
      }
      default: break;
    }
  }
  function volume(ctx, b) {
    const [x, y, w, h] = b;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.18, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.26)');
    ctx.fillStyle = g; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  }
  // Paint one body panel: base color, pattern, light & shadow, outline.
  function panel(ctx, P, t, b, path, opts) {
    opts = opts || {};
    ctx.save();
    path();
    if (P.pattern === 'gold' || P.pattern === 'spirit' || P.pattern === 'aurora') {
      ctx.shadowColor = P.pattern === 'gold' ? 'rgba(255,200,60,0.75)' : P.pattern === 'spirit' ? 'rgba(255,215,0,0.85)' : `hsla(${(t * 50) % 360},90%,60%,0.7)`;
      ctx.shadowBlur = 9;
    }
    ctx.fillStyle = opts.fill || baseFill(ctx, P, t, b);
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.clip();
    if (!opts.plain) overlay(ctx, P, t, b);
    volume(ctx, b);
    ctx.restore();
    path();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.1; ctx.stroke();
  }

  // ---------------------------------------------------------------- shared parts
  function tire(ctx, x, y, R, spin, opts) {
    opts = opts || {};
    // tire with tread blocks
    ctx.fillStyle = '#17171b'; circle(ctx, x, y, R); ctx.fill();
    ctx.fillStyle = '#2b2b31';
    const n = Math.round(R * 1.4);
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * TAU;
      ctx.save(); ctx.translate(x + Math.cos(a) * (R - 1.2), y + Math.sin(a) * (R - 1.2)); ctx.rotate(a);
      ctx.fillRect(-1.3, -1.6, 2.6, 3.2); ctx.restore();
    }
    ctx.strokeStyle = '#0c0c0f'; ctx.lineWidth = 1; circle(ctx, x, y, R); ctx.stroke();
    // sidewall + rim
    ctx.fillStyle = '#222228'; circle(ctx, x, y, R * 0.72); ctx.fill();
    const rim = ctx.createRadialGradient(x - R * 0.2, y - R * 0.25, 1, x, y, R * 0.56);
    rim.addColorStop(0, opts.rimLight || '#f2f4f7'); rim.addColorStop(1, opts.rim || '#8d96a3');
    ctx.fillStyle = rim; circle(ctx, x, y, R * 0.55); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.stroke();
    // lug nuts / spokes, turning
    ctx.fillStyle = '#5b636e';
    for (let i = 0; i < 5; i++) { const a = spin + (i / 5) * TAU; circle(ctx, x + Math.cos(a) * R * 0.33, y + Math.sin(a) * R * 0.33, R * 0.06 + 0.4); ctx.fill(); }
    ctx.fillStyle = '#c9ced6'; circle(ctx, x, y, R * 0.14); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
  }
  function shadowUnder(ctx, x0, x1) {
    const cx = (x0 + x1) / 2, rx = (x1 - x0) / 2;
    ctx.save(); ctx.translate(cx, -0.5); ctx.scale(1, 0.05);
    const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    g.addColorStop(0, 'rgba(10,20,40,0.38)'); g.addColorStop(1, 'rgba(10,20,40,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, Math.PI, TAU); ctx.fill();
    ctx.restore();
  }
  function headBeam(ctx, x, y, len) {
    const g = ctx.createLinearGradient(x, 0, x + len, 0);
    g.addColorStop(0, 'rgba(255,243,190,0.36)'); g.addColorStop(1, 'rgba(255,243,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, y - 2.5); ctx.lineTo(x + len, y - len * 0.2); ctx.lineTo(x + len, y + len * 0.28); ctx.lineTo(x, y + 2.5); ctx.closePath(); ctx.fill();
  }
  function amber(ctx, x, y, on, r) {
    r = r || 4.5;
    if (on) {
      const g = ctx.createRadialGradient(x, y - r * 0.5, 0, x, y - r * 0.5, r * 5);
      g.addColorStop(0, 'rgba(255,176,0,0.75)'); g.addColorStop(1, 'rgba(255,176,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r * 5, y - r * 5.5, r * 10, r * 10);
    }
    const g2 = ctx.createLinearGradient(0, y - r, 0, y);
    g2.addColorStop(0, on ? '#ffe28a' : '#c9862a'); g2.addColorStop(1, on ? '#ff9f00' : '#8a5410');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x - r * 0.45, y - r * 0.75, r * 0.3, r * 0.45);
  }
  function chromeFill(ctx, y0, y1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#f4f6f9'); g.addColorStop(0.45, '#9ba4b0'); g.addColorStop(0.55, '#d8dde4'); g.addColorStop(1, '#6f7884');
    return g;
  }
  function glass(ctx, path, b, t) {
    const [x, y, w, h] = b;
    path();
    const g = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
    g.addColorStop(0, '#d9f1ff'); g.addColorStop(0.55, '#8fc6ea'); g.addColorStop(1, '#5c8fb8');
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); path(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.moveTo(x + w * 0.15, y + h); ctx.lineTo(x + w * 0.32, y + h); ctx.lineTo(x + w * 0.62, y); ctx.lineTo(x + w * 0.45, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.moveTo(x + w * 0.38, y + h); ctx.lineTo(x + w * 0.43, y + h); ctx.lineTo(x + w * 0.73, y); ctx.lineTo(x + w * 0.68, y); ctx.closePath(); ctx.fill();
    ctx.restore();
    path(); ctx.strokeStyle = 'rgba(15,20,30,0.7)'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  // A small driver seen through a side window (or sitting on a seat).
  function driver(ctx, x, y, s, hat, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(40,40,60,0.85)';
    ctx.beginPath(); ctx.moveTo(-8, 10); ctx.quadraticCurveTo(-8, 1, 0, 1); ctx.quadraticCurveTo(8, 1, 8, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f1c9a5'; circle(ctx, 0, -4, 5); ctx.fill();
    ctx.fillStyle = '#d9a989'; circle(ctx, 3.4, -3.5, 1.2); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; circle(ctx, 2.2, -5, 0.8); ctx.fill();
    if (hat === 'elf') {
      ctx.fillStyle = '#2e9e4a'; ctx.beginPath(); ctx.moveTo(-5.5, -6); ctx.lineTo(5.5, -6); ctx.quadraticCurveTo(0, -15, -9, -16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd700'; circle(ctx, -9, -16, 1.5); ctx.fill();
    } else {
      ctx.fillStyle = '#d4202f'; ctx.beginPath(); ctx.moveTo(-5.5, -6); ctx.lineTo(5.5, -6); ctx.quadraticCurveTo(1, -14, -7.5, -11.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, -6, -7.5, 12, 2.6, 1.3); ctx.fill(); circle(ctx, -7.5, -11.5, 1.8); ctx.fill();
    }
    ctx.restore();
  }
  function stringLights(ctx, x0, x1, y, t, n) {
    ctx.strokeStyle = '#1d3b22'; ctx.lineWidth = 0.8;
    ctx.beginPath();
    const seg = (x1 - x0) / n;
    ctx.moveTo(x0, y);
    for (let i = 0; i < n; i++) ctx.quadraticCurveTo(x0 + seg * (i + 0.5), y + 3, x0 + seg * (i + 1), y);
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const bx = x0 + seg * (i + 0.5), by = y + 2.6;
      const col = A.LIGHT_COLORS[i % A.LIGHT_COLORS.length];
      const on = Math.sin(t * 5 + i * 1.9) > -0.35;
      if (on) { const g = ctx.createRadialGradient(bx, by, 0, bx, by, 6); g.addColorStop(0, alpha(col, 0.7)); g.addColorStop(1, alpha(col, 0)); ctx.fillStyle = g; ctx.fillRect(bx - 6, by - 6, 12, 12); }
      ctx.fillStyle = on ? col : shade(col, -0.55);
      ctx.beginPath(); ctx.ellipse(bx, by + 1, 1.4, 2.1, 0, 0, TAU); ctx.fill();
    }
  }
  function wreath(ctx, x, y, r) {
    r = r || 5;
    ctx.strokeStyle = '#1b7a35'; ctx.lineWidth = r * 0.62; circle(ctx, x, y, r); ctx.stroke();
    ctx.strokeStyle = '#2fa451'; ctx.lineWidth = r * 0.22; ctx.setLineDash([1.4, 1.6]); circle(ctx, x, y, r); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ff2d2d';
    for (const a of [0.5, 2.1, 3.7, 5.2]) { circle(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.2); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.9); ctx.lineTo(x - r * 0.7, y + r * 1.6); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x + r * 0.7, y + r * 1.6); ctx.closePath(); ctx.fill();
  }
  function snowCap(ctx, x0, x1, y, h, seed) {
    const r = rng(seed || 3);
    ctx.fillStyle = '#ffffff';
    // rounded over both edges like the snow on the sign
    const w = x1 - x0, o = Math.min(2.5, w * 0.08), sh = Math.min(h * 0.8, w * 0.2);
    ctx.beginPath(); ctx.moveTo(x0 - o, y + 1.8);
    ctx.quadraticCurveTo(x0 - o - 0.5, y - h * 0.55, x0 + sh, y - h * 0.6);
    const n = Math.max(1, Math.round((w - sh * 2) / 9));
    for (let i = 0; i < n; i++) {
      const a = x0 + sh + ((w - sh * 2) * i) / n, b = x0 + sh + ((w - sh * 2) * (i + 1)) / n;
      ctx.quadraticCurveTo((a + b) / 2, y - h * (0.75 + r() * 0.5), b, y - h * 0.6);
    }
    ctx.quadraticCurveTo(x1 + o + 0.5, y - h * 0.55, x1 + o, y + 1.8);
    ctx.quadraticCurveTo((x0 + x1) / 2, y + 2.8, x0 - o, y + 1.8); ctx.closePath();
    ctx.shadowColor = 'rgba(30,60,100,0.3)'; ctx.shadowBlur = 2; ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(190,215,240,0.6)'; ctx.fillRect(x0, y - 0.5, x1 - x0, 1.2);
  }
  function icicleRow(ctx, x0, x1, y, seed) {
    const r = rng(seed || 9);
    for (let x = x0 + 2; x < x1 - 2; x += 4 + r() * 4) {
      const L = 2 + r() * 6;
      ctx.fillStyle = 'rgba(215,240,255,0.95)';
      ctx.beginPath(); ctx.moveTo(x - 1.3, y); ctx.lineTo(x + 1.3, y); ctx.lineTo(x, y + L); ctx.closePath(); ctx.fill();
    }
  }
  function bow(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#d4202f'; ctx.strokeStyle = '#8f1019'; ctx.lineWidth = 0.8;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(d * 4, -9, d * 13, -7, d * 10, 0); ctx.bezierCurveTo(d * 8, 4, d * 3, 2, 0, 0); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-1, 1); ctx.lineTo(-6, 10); ctx.lineTo(-3, 9); ctx.lineTo(0, 2); ctx.lineTo(3, 9); ctx.lineTo(6, 10); ctx.lineTo(1, 1); ctx.fill();
    ctx.fillStyle = '#ff4b57'; circle(ctx, 0, 0, 2.4); ctx.fill();
    ctx.restore();
  }
  function mound(ctx, mh, x0) {
    if (mh <= 1) return;
    const a = mh * 1.7;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.bezierCurveTo(x0, -mh * 1.3, x0 + 2 + a * 1.1, -mh * 1.15, x0 + 2 + a * 2, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -mh, 0, 0);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d4e2f1');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(30,60,100,0.35)'; ctx.shadowBlur = 3;
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 5; i++) { circle(ctx, x0 + 4 + i * a * 0.35, -mh * (0.6 + (i % 2) * 0.35), 1.4 + (i % 3)); ctx.fill(); }
  }
  function begin(ctx, p) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha == null ? 1 : p.alpha));
    ctx.translate(p.x, p.gy);
    ctx.scale(p.dir * p.s, p.s);
  }
  function decor(P, name, dflt) {
    if (!P.decor) return dflt;
    return P.decor.includes(name);
  }
  function lightsOn(t, phase) { return Math.sin(t * 9 + (phase || 0)) > 0; }

  // ================================================================ SNOW PLOW
  // Length ~165 (x -152 .. +18), height ~95 incl. light bar and blade markers.
  const PLOW = { len: 186, exhaust: [-81, -96] };
  function drawPlow(ctx, p, t) {
    const P = paint(p.pal);
    const spin = p.spin || 0;
    begin(ctx, p);
    headBeam(ctx, -6, -43, 120);
    shadowUnder(ctx, -158, 22);

    // ---- frame, tank, mudflaps
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-150, -31, 146, 8);
    ctx.fillStyle = '#3a3b42'; ctx.fillRect(-150, -31, 146, 2);
    ctx.fillStyle = chromeFill(ctx, -37, -25); rr(ctx, -101, -37, 26, 12, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-95, -37, 2, 12); ctx.fillRect(-83, -37, 2, 12);
    ctx.fillStyle = '#121214'; ctx.beginPath(); ctx.moveTo(-136, -25); ctx.lineTo(-133.5, -25); ctx.lineTo(-135.5, -6); ctx.lineTo(-138, -6); ctx.closePath(); ctx.fill();

    // ---- dump body (bed)
    const bedPath = () => { ctx.beginPath(); ctx.moveTo(-151, -34); ctx.lineTo(-151, -70); ctx.lineTo(-80, -70); ctx.lineTo(-80, -34); ctx.closePath(); };
    panel(ctx, P, t, [-151, -70, 71, 36], bedPath);
    // ribs + top rail + tailgate
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const x of [-136, -120, -104, -90]) ctx.fillRect(x, -67, 2.2, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (const x of [-134, -118, -102, -88]) ctx.fillRect(x, -67, 0.8, 32);
    ctx.fillStyle = P.dark; ctx.fillRect(-152, -73, 73, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-152, -73, 73, 1);
    ctx.fillStyle = P.dark; ctx.fillRect(-154, -70, 4, 36);
    ctx.fillStyle = '#d61f2c'; ctx.fillRect(-155, -46, 2.5, 6);
    ctx.fillStyle = '#ffae2a'; ctx.fillRect(-155, -52, 2.5, 4);
    // load of snow
    snowCap(ctx, -152, -79, -73, 9, 11);
    if (decor(P, 'lights', true)) stringLights(ctx, -148, -84, -66, t, 6);
    if (decor(P, 'wreath', true)) wreath(ctx, -115, -50, 5.5);
    if (decor(P, 'icicles', false)) icicleRow(ctx, -151, -80, -34, 5);

    // ---- exhaust stack
    ctx.fillStyle = chromeFill(ctx, -96, -30);
    ctx.fillRect(-84, -94, 5, 64);
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-85, -97, 7, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-84, -70, 5, 1); ctx.fillRect(-84, -60, 5, 1);

    // ---- cab
    const cabPath = () => {
      ctx.beginPath();
      ctx.moveTo(-76, -31); ctx.lineTo(-76, -75);
      ctx.quadraticCurveTo(-76, -83, -68, -83);
      ctx.lineTo(-38, -83); ctx.quadraticCurveTo(-33, -83, -31.5, -79);
      ctx.lineTo(-22, -55);
      ctx.lineTo(-9, -53); ctx.quadraticCurveTo(-4, -52, -4, -47);
      ctx.lineTo(-4, -31); ctx.closePath();
    };
    panel(ctx, P, t, [-76, -83, 72, 52], cabPath);
    // window + driver
    const winPath = () => { ctx.beginPath(); ctx.moveTo(-70, -77); ctx.lineTo(-38.5, -77); ctx.quadraticCurveTo(-36, -77, -35, -74.5); ctx.lineTo(-28, -57); ctx.lineTo(-70, -57); ctx.closePath(); };
    ctx.save(); winPath(); ctx.clip();
    const wg = ctx.createLinearGradient(0, -77, 0, -57); wg.addColorStop(0, '#cfeaff'); wg.addColorStop(1, '#6d9cc4');
    ctx.fillStyle = wg; ctx.fillRect(-71, -78, 44, 22);
    driver(ctx, -50, -64, 1, p.driverHat || 'santa', t);
    ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.beginPath(); ctx.moveTo(-62, -57); ctx.lineTo(-56, -57); ctx.lineTo(-46, -77); ctx.lineTo(-52, -77); ctx.closePath(); ctx.fill();
    ctx.restore();
    winPath(); ctx.strokeStyle = 'rgba(15,20,30,0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#1d1f25'; ctx.fillRect(-55, -77, 2, 20);
    // door
    ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-72, -57); ctx.lineTo(-72, -33); ctx.lineTo(-33, -33); ctx.lineTo(-27, -55); ctx.stroke();
    ctx.fillStyle = '#c9ced6'; rr(ctx, -39, -51, 6, 2, 1); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-39, -49.5, 6, 0.6);
    // emblem on door: snowflake
    ctx.strokeStyle = P.accent === '#ffffff' && !P.pattern ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(-54 - Math.cos(a) * 5, -43 - Math.sin(a) * 5); ctx.lineTo(-54 + Math.cos(a) * 5, -43 + Math.sin(a) * 5); ctx.stroke(); }
    // step
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-68, -31, 22, 3);
    ctx.fillStyle = '#8d96a3'; ctx.fillRect(-68, -31, 22, 0.8);
    // mirror
    ctx.strokeStyle = '#2a2b30'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-30, -70); ctx.lineTo(-23, -75); ctx.stroke();
    ctx.fillStyle = '#1d1f25'; rr(ctx, -24, -82, 4, 11, 1.5); ctx.fill();
    ctx.fillStyle = 'rgba(160,200,230,0.8)'; ctx.fillRect(-23.2, -81, 1.4, 9);
    // roof: snow + light bar
    snowCap(ctx, -74, -36, -83, 5, 4);
    ctx.fillStyle = '#26272c'; rr(ctx, -68, -89, 32, 4, 1.5); ctx.fill();
    const fl = lightsOn(t);
    amber(ctx, -62, -89, fl, 4.2);
    amber(ctx, -52, -89, !fl, 4.2);
    amber(ctx, -42, -89, fl, 4.2);
    // hood: grille, headlight, marker
    ctx.fillStyle = chromeFill(ctx, -50, -33); rr(ctx, -8, -50, 4.5, 17, 1); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; for (let y = -48; y < -34; y += 2.6) ctx.fillRect(-7.5, y, 3.5, 1);
    ctx.fillStyle = '#fff7cf'; rr(ctx, -6, -49, 3, 5, 1); ctx.fill();
    ctx.fillStyle = '#ffb21f'; ctx.fillRect(-14, -50, 3, 2);
    ctx.fillStyle = '#ff9f00'; ctx.fillRect(-75, -78, 2.2, 3);

    // ---- bumper, push frame and lift arm
    ctx.fillStyle = '#2a2b30'; rr(ctx, -9, -34, 12, 7, 1.5); ctx.fill();
    ctx.fillStyle = '#45474f'; ctx.fillRect(-9, -34, 12, 1.4);
    ctx.fillStyle = '#30323a';
    ctx.beginPath(); ctx.moveTo(-3, -30); ctx.lineTo(11, -25); ctx.lineTo(11, -13); ctx.lineTo(-3, -19); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#1e1f24'; circle(ctx, 2, -24, 1.6); ctx.fill();
    // lift arm + hydraulic ram
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#26272c'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(-5, -47); ctx.lineTo(11, -40); ctx.stroke();
    ctx.strokeStyle = '#3d3f47'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-1, -37); ctx.lineTo(5, -31); ctx.stroke();
    ctx.strokeStyle = chromeFill(ctx, -44, -36); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(4, -32); ctx.lineTo(10, -38); ctx.stroke();
    ctx.lineCap = 'butt';

    // ---- wheels
    tire(ctx, -118, -14, 14, spin);
    tire(ctx, -38, -14, 14, spin);
    ctx.strokeStyle = '#1e1f24'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-38, -14, 16.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();

    // ---- blade: curved moldboard on a ribbed backplate
    const T = P.trim, TD = shade(T, -0.45);
    ctx.fillStyle = TD; rr(ctx, 9, -53, 5, 52, 1.5); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = -48; y < -4; y += 9) ctx.fillRect(9, y, 5, 1.6);
    const face = () => {
      ctx.beginPath();
      ctx.moveTo(13, -1); ctx.lineTo(30, -1);
      ctx.quadraticCurveTo(15, -24, 28, -55);
      ctx.quadraticCurveTo(20, -59, 13, -53);
      ctx.closePath();
    };
    const fg = ctx.createLinearGradient(0, -57, 0, 0);
    fg.addColorStop(0, shade(T, 0.35)); fg.addColorStop(0.18, T); fg.addColorStop(0.5, shade(T, -0.28)); fg.addColorStop(0.85, T); fg.addColorStop(1, shade(T, 0.15));
    ctx.save(); face(); ctx.fillStyle = fg; ctx.fill(); ctx.clip();
    if (P.pattern === 'stripes') { ctx.fillStyle = 'rgba(232,50,60,0.95)'; for (let y = -70; y < 10; y += 11) { ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(34, y - 10); ctx.lineTo(34, y - 4.5); ctx.lineTo(8, y + 5.5); ctx.fill(); } }
    else if (P.pattern && P.pattern !== 'twotone' && P.pattern !== 'racing') overlay(ctx, P, t, [12, -58, 20, 58]);
    ctx.fillStyle = '#16161a';
    for (let x = 4; x < 34; x += 6) { ctx.beginPath(); ctx.moveTo(x, -45); ctx.lineTo(x + 3, -45); ctx.lineTo(x + 7, -53); ctx.lineTo(x + 4, -53); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.moveTo(17, -6); ctx.quadraticCurveTo(14, -26, 22, -50); ctx.lineTo(23.5, -50); ctx.quadraticCurveTo(16, -26, 19, -6); ctx.closePath(); ctx.fill();
    ctx.restore();
    face(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.2; ctx.stroke();
    // steel cutting edge
    ctx.fillStyle = chromeFill(ctx, -6, 0); ctx.beginPath(); ctx.moveTo(13, -5.5); ctx.lineTo(28, -5.5); ctx.lineTo(30.5, -1); ctx.lineTo(13, -1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.6; ctx.stroke();
    // snow riding on the lip
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(13, -53); ctx.quadraticCurveTo(20, -63, 29, -55); ctx.quadraticCurveTo(21, -58, 13, -53); ctx.fill();
    // blade marker
    ctx.strokeStyle = '#1b1b1f'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(26, -55); ctx.lineTo(29, -86); ctx.stroke();
    ctx.strokeStyle = '#ff7a00'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(28.4, -80); ctx.lineTo(29, -87); ctx.stroke();
    if (decor(P, 'bow', false)) bow(ctx, -116, -78, 0.95);

    mound(ctx, (p.mound || 0) / p.s, 30);
    ctx.restore();
  }

  // ================================================================ SALT TRUCK
  // Cab-forward truck with a V-box spreader. Front bumper at x=0. Length ~170.
  const SALT = { len: 182, exhaust: [-45, -95], spinner: [-170, -22] };
  function drawSalt(ctx, p, t) {
    const P = paint(p.pal);
    const spin = p.spin || 0;
    begin(ctx, p);
    headBeam(ctx, 1, -40, 110);
    shadowUnder(ctx, -175, 6);

    // frame
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-158, -32, 156, 8);
    ctx.fillStyle = '#3a3b42'; ctx.fillRect(-158, -32, 156, 2);
    // fuel tank under cab-ish
    ctx.fillStyle = chromeFill(ctx, -38, -26); rr(ctx, -74, -38, 22, 12, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#121214'; ctx.fillRect(-145, -25, 4, 16); ctx.fillRect(-85, -25, 4, 16);

    // ---- spreader hopper (V-box)
    const hopper = () => { ctx.beginPath(); ctx.moveTo(-156, -84); ctx.lineTo(-54, -84); ctx.lineTo(-60, -38); ctx.lineTo(-150, -38); ctx.closePath(); };
    panel(ctx, P, t, [-156, -84, 102, 46], hopper);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    for (const x of [-138, -118, -98, -78]) { ctx.beginPath(); ctx.moveTo(x, -82); ctx.lineTo(x + 2.4, -82); ctx.lineTo(x + 1.6, -40); ctx.lineTo(x - 0.8, -40); ctx.fill(); }
    ctx.fillStyle = P.dark; ctx.fillRect(-158, -88, 106, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-158, -88, 106, 1);
    // salt heap with grains
    ctx.fillStyle = '#efe7da';
    ctx.beginPath(); ctx.moveTo(-157, -88); ctx.bezierCurveTo(-140, -104, -80, -108, -53, -88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c4b49a';
    const r = rng(17);
    for (let i = 0; i < 40; i++) { const x = -150 + r() * 92; const y = -90 - r() * 12 * Math.sin(((x + 150) / 92) * Math.PI); ctx.fillRect(x, y, 1.3, 1.3); }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 10; i++) { const x = -145 + r() * 85; ctx.fillRect(x, -92 - r() * 8, 1.4, 1.4); }
    if (decor(P, 'lights', true)) stringLights(ctx, -152, -58, -80, t, 8);
    if (decor(P, 'icicles', false)) icicleRow(ctx, -150, -60, -38, 7);
    // side ladder
    ctx.strokeStyle = '#8d96a3'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-66, -84); ctx.lineTo(-68, -38); ctx.moveTo(-60, -84); ctx.lineTo(-62, -38); ctx.stroke();
    ctx.lineWidth = 1.1; for (let y = -80; y < -40; y += 6) { ctx.beginPath(); ctx.moveTo(-67.5, y); ctx.lineTo(-61.5, y); ctx.stroke(); }
    // hopper badge
    ctx.fillStyle = 'rgba(255,255,255,0.88)'; rr(ctx, -126, -66, 34, 13, 3); ctx.fill();
    ctx.fillStyle = P.dark; ctx.font = '800 9px -apple-system, "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SALT', -109, -59.3); ctx.textAlign = 'left';
    // rear strobe
    amber(ctx, -150, -88, lightsOn(t, 1.5), 3.6);

    // ---- conveyor chute + spinner
    // conveyor along the hopper floor, dropping into the chute
    ctx.fillStyle = '#33353c'; ctx.fillRect(-156, -39, 98, 5);
    ctx.fillStyle = '#5b5f69'; for (let x = -154 + ((t * 30) % 6); x < -60; x += 6) ctx.fillRect(x, -38, 2.5, 1.5);
    ctx.fillStyle = '#44464f';
    ctx.beginPath(); ctx.moveTo(-160, -40); ctx.lineTo(-150, -40); ctx.lineTo(-163, -26); ctx.lineTo(-173, -26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(-158, -40); ctx.lineTo(-155, -40); ctx.lineTo(-168, -26); ctx.lineTo(-171, -26); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(SALT.spinner[0], SALT.spinner[1]);
    ctx.fillStyle = '#6b707a'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) { const a = t * 20 + (i * Math.PI) / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 3); ctx.stroke(); }
    ctx.fillStyle = '#c9ced6'; circle(ctx, 0, 0, 1.6); ctx.fill();
    ctx.restore();

    // ---- exhaust behind cab
    ctx.fillStyle = chromeFill(ctx, -95, -40); ctx.fillRect(-48, -93, 4.5, 55);
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-49, -96, 6.5, 3);

    // ---- cab (cab-over)
    const cab = () => {
      ctx.beginPath();
      ctx.moveTo(-42, -31); ctx.lineTo(-42, -80); ctx.quadraticCurveTo(-42, -88, -34, -88);
      ctx.lineTo(-8, -88); ctx.quadraticCurveTo(-2, -88, -2, -82);
      ctx.lineTo(0, -46); ctx.lineTo(0, -31); ctx.closePath();
    };
    panel(ctx, P, t, [-42, -88, 42, 57], cab);
    // windows: side + front sliver
    const sideWin = () => { ctx.beginPath(); ctx.moveTo(-38, -82); ctx.lineTo(-10, -82); ctx.lineTo(-8, -60); ctx.lineTo(-38, -60); ctx.closePath(); };
    ctx.save(); sideWin(); ctx.clip();
    const wg = ctx.createLinearGradient(0, -82, 0, -60); wg.addColorStop(0, '#cfeaff'); wg.addColorStop(1, '#6d9cc4');
    ctx.fillStyle = wg; ctx.fillRect(-40, -84, 34, 26);
    driver(ctx, -20, -67, 1, 'santa', t);
    ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.beginPath(); ctx.moveTo(-34, -60); ctx.lineTo(-28, -60); ctx.lineTo(-20, -82); ctx.lineTo(-26, -82); ctx.closePath(); ctx.fill();
    ctx.restore();
    sideWin(); ctx.strokeStyle = 'rgba(15,20,30,0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#9fd0f0'; ctx.beginPath(); ctx.moveTo(-3.4, -84); ctx.lineTo(-1, -84); ctx.lineTo(0.4, -60); ctx.lineTo(-2, -60); ctx.closePath(); ctx.fill();
    // door line, handle, emblem
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-39, -60); ctx.lineTo(-39, -34); ctx.lineTo(-6, -34); ctx.lineTo(-6, -60); ctx.stroke();
    ctx.fillStyle = '#c9ced6'; rr(ctx, -13, -55, 5, 1.8, 0.9); ctx.fill();
    if (decor(P, 'wreath', true)) wreath(ctx, -23, -46, 4.6);
    // grille + bumper + lights
    ctx.fillStyle = chromeFill(ctx, -46, -33); rr(ctx, -2, -50, 3.5, 16, 1); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; for (let y = -48; y < -35; y += 2.5) ctx.fillRect(-1.6, y, 2.6, 0.9);
    ctx.fillStyle = '#fff7cf'; rr(ctx, -1, -43, 3, 4.5, 1); ctx.fill();
    ctx.fillStyle = P.trim; rr(ctx, -4, -33, 9, 7, 1.5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.8; ctx.stroke();
    snowCap(ctx, -4, 5, -33, 3, 2);
    // roof: snow + light bar
    snowCap(ctx, -40, -4, -88, 5, 6);
    ctx.fillStyle = '#26272c'; rr(ctx, -36, -94, 28, 4, 1.5); ctx.fill();
    const fl = lightsOn(t, 0.7);
    amber(ctx, -31, -94, fl, 4); amber(ctx, -22, -94, !fl, 4); amber(ctx, -13, -94, fl, 4);
    // mirror
    ctx.strokeStyle = '#2a2b30'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-2, -72); ctx.lineTo(4, -76); ctx.stroke();
    ctx.fillStyle = '#1d1f25'; rr(ctx, 3, -84, 3.5, 11, 1.5); ctx.fill();
    // step
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-36, -31, 20, 3);
    if (decor(P, 'bow', false)) bow(ctx, -78, -74, 0.85);

    // wheels (tandem rear)
    tire(ctx, -132, -14, 14, spin); tire(ctx, -102, -14, 14, spin + 0.7); tire(ctx, -20, -14, 14, spin + 0.3);
    ctx.strokeStyle = '#1e1f24'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-20, -14, 16.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.restore();
  }

  // ================================================================ SNOWBLOWER
  // Tracked ride-on blower. Front of auger housing at x=0. Length ~122.
  const BLOWER = { len: 126, exhaust: [-96, -66], tip: { x: -46, y: -104 } };
  function drawBlower(ctx, p, t) {
    const P = paint(p.pal);
    const travel = p.spin || 0;
    begin(ctx, p);
    headBeam(ctx, -36, -56, 80);
    shadowUnder(ctx, -110, 4);

    // ---- tracks
    const trk = () => rr(ctx, -106, -24, 84, 24, 12);
    trk(); ctx.fillStyle = '#16161a'; ctx.fill();
    // moving lugs
    ctx.save(); trk(); ctx.clip();
    ctx.fillStyle = '#2d2d33';
    const off = ((travel * 12) % 7 + 7) % 7;
    for (let x = -110 + off; x < -20; x += 7) { ctx.fillRect(x, -24, 3.2, 3); ctx.fillRect(x, -3, 3.2, 3); }
    ctx.restore();
    ctx.fillStyle = '#26262b'; rr(ctx, -102, -20, 76, 16, 8); ctx.fill();
    for (const [x, rad] of [[-94, 8], [-64, 6], [-36, 8]]) {
      ctx.fillStyle = '#3a3b42'; circle(ctx, x, -12, rad); ctx.fill();
      ctx.fillStyle = '#7d8590'; circle(ctx, x, -12, rad * 0.55); ctx.fill();
      ctx.strokeStyle = '#2a2b30'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) { const a = travel + (i * Math.PI) / 2; ctx.beginPath(); ctx.moveTo(x, -12); ctx.lineTo(x + Math.cos(a) * rad * 0.55, -12 + Math.sin(a) * rad * 0.55); ctx.stroke(); }
    }
    ctx.fillStyle = '#3a3b42'; circle(ctx, -79, -12, 4); ctx.fill(); circle(ctx, -50, -12, 4); ctx.fill();

    // ---- engine body
    const body = () => { ctx.beginPath(); ctx.moveTo(-104, -24); ctx.lineTo(-104, -50); ctx.quadraticCurveTo(-104, -58, -96, -58); ctx.lineTo(-44, -58); ctx.quadraticCurveTo(-36, -58, -36, -50); ctx.lineTo(-36, -24); ctx.closePath(); };
    panel(ctx, P, t, [-104, -58, 68, 34], body);
    // vents + panel lines
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    for (let i = 0; i < 4; i++) rr(ctx, -98, -50 + i * 5, 20, 2, 1), ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-74, -56); ctx.lineTo(-74, -26); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '800 6.5px -apple-system, "Segoe UI", sans-serif'; ctx.fillText('SNOW', -68, -38); ctx.fillText('KING', -68, -31);
    // exhaust
    ctx.fillStyle = chromeFill(ctx, -66, -56); ctx.fillRect(-98, -66, 3.5, 9);
    // headlight
    ctx.fillStyle = '#2a2b30'; rr(ctx, -42, -60, 7, 6, 2); ctx.fill();
    ctx.fillStyle = '#fff7cf'; circle(ctx, -36, -57, 2.4); ctx.fill();
    if (decor(P, 'lights', true)) stringLights(ctx, -102, -40, -57, t, 5);

    // ---- seat + driver (elf), sitting right on the engine cover
    ctx.save(); ctx.translate(0, 5);
    ctx.fillStyle = '#1e1f24'; rr(ctx, -92, -66, 20, 6, 2); ctx.fill();
    ctx.fillStyle = '#1e1f24'; rr(ctx, -94, -80, 5, 16, 2); ctx.fill();
    // elf
    ctx.fillStyle = '#1f6f35'; rr(ctx, -86, -66, 14, 6, 2.5); ctx.fill(); // legs
    ctx.fillStyle = '#2a2b30'; rr(ctx, -74, -64, 7, 4, 1.5); ctx.fill();   // boot
    ctx.fillStyle = '#d4202f'; rr(ctx, -89, -84, 14, 19, 5); ctx.fill();   // coat
    ctx.fillStyle = '#1b1b1f'; ctx.fillRect(-89, -71, 14, 2.4);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-83.5, -71.5, 3, 3.2);
    ctx.fillStyle = '#fff'; ctx.fillRect(-89, -66.5, 14, 2);
    ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-79, -78); ctx.lineTo(-66, -70); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#2e9e4a'; circle(ctx, -65, -70, 2.2); ctx.fill(); // mitten
    // steering column
    ctx.strokeStyle = '#3a3b42'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-58, -58); ctx.lineTo(-64, -72); ctx.stroke();
    ctx.strokeStyle = '#1b1b1f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-67, -73); ctx.lineTo(-61, -71); ctx.stroke();
    ctx.fillStyle = '#f1c9a5'; circle(ctx, -82, -90, 6.5); ctx.fill();
    ctx.fillStyle = '#e0b090'; ctx.beginPath(); ctx.moveTo(-77, -93); ctx.lineTo(-71, -97); ctx.lineTo(-76, -89); ctx.closePath(); ctx.fill(); // ear
    ctx.fillStyle = '#2a2a2a'; circle(ctx, -78.5, -91, 0.9); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,120,0.6)'; circle(ctx, -78, -87.5, 1.4); ctx.fill();
    ctx.fillStyle = '#2e9e4a'; ctx.beginPath(); ctx.moveTo(-89, -93); ctx.lineTo(-75, -93); ctx.quadraticCurveTo(-80, -104, -95, -108); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d4202f'; ctx.fillRect(-89.5, -95, 15, 2.6);
    ctx.fillStyle = '#ffd700'; circle(ctx, -95, -108, 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; rr(ctx, -88, -84, 12, 3, 1.5); ctx.fill(); // scarf
    const flap = Math.sin(t * 8) * 2;
    ctx.beginPath(); ctx.moveTo(-88, -83); ctx.lineTo(-97, -80 + flap); ctx.lineTo(-96, -77 + flap); ctx.lineTo(-87, -81); ctx.fill();
    ctx.restore();

    // ---- auger housing
    const hous = () => { ctx.beginPath(); ctx.moveTo(-36, -2); ctx.lineTo(-36, -52); ctx.quadraticCurveTo(-36, -58, -30, -58); ctx.lineTo(-14, -58); ctx.quadraticCurveTo(0, -56, 0, -38); ctx.lineTo(0, -2); ctx.closePath(); };
    panel(ctx, P, t, [-36, -58, 36, 56], hous);
    // round side window with spinning auger
    ctx.fillStyle = '#111215'; circle(ctx, -17, -27, 13); ctx.fill();
    ctx.save(); circle(ctx, -17, -27, 12.5); ctx.clip();
    ctx.strokeStyle = '#d0d5dc'; ctx.lineWidth = 2.4;
    const ph = t * 14;
    for (let i = 0; i < 3; i++) { const a = ph + (i * TAU) / 3; ctx.beginPath(); ctx.moveTo(-17, -27); ctx.quadraticCurveTo(-17 + Math.cos(a + 0.9) * 9, -27 + Math.sin(a + 0.9) * 9, -17 + Math.cos(a) * 13, -27 + Math.sin(a) * 13); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = chromeFill(ctx, -31, -23); circle(ctx, -17, -27, 3); ctx.fill();
    ctx.strokeStyle = shade(P.trim, -0.2); ctx.lineWidth = 2; circle(ctx, -17, -27, 13.5); ctx.stroke();
    // scraper bar + skid
    ctx.fillStyle = chromeFill(ctx, -5, 0); ctx.fillRect(-36, -4, 37, 4);
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-30, -1, 10, 1.5);

    // ---- chute (rises then bends back)
    const tip = BLOWER.tip;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e1f24'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(-20, -56); ctx.quadraticCurveTo(-22, -96, tip.x + 4, tip.y + 2); ctx.stroke();
    ctx.strokeStyle = P.trim; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(-20, -56); ctx.quadraticCurveTo(-22, -96, tip.x + 4, tip.y + 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-17, -58); ctx.quadraticCurveTo(-19, -94, tip.x + 5, tip.y - 1); ctx.stroke();
    ctx.lineCap = 'butt';
    // deflector hood
    ctx.fillStyle = shade(P.trim, -0.25); ctx.beginPath(); ctx.moveTo(tip.x + 10, tip.y - 6); ctx.quadraticCurveTo(tip.x - 2, tip.y - 9, tip.x - 6, tip.y + 2); ctx.lineTo(tip.x, tip.y + 3); ctx.quadraticCurveTo(tip.x + 3, tip.y - 3, tip.x + 10, tip.y - 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = '#2a2b30'; rr(ctx, -27, -62, 14, 5, 1.5); ctx.fill(); // chute collar
    if (decor(P, 'bow', false)) bow(ctx, -70, -60, 0.8);
    if (decor(P, 'icicles', false)) icicleRow(ctx, -104, -36, -24, 4);
    mound(ctx, (p.mound || 0) / p.s, 1);
    ctx.restore();
  }

  // ================================================================ ATV MINI PLOW
  // Small quad bike with a blade, for window tops. Blade front x=0. Length ~100.
  const MINI = { len: 104, exhaust: [-90, -30] };
  function drawMini(ctx, p, t) {
    const P = paint(p.pal);
    const spin = p.spin || 0;
    begin(ctx, p);
    headBeam(ctx, -20, -38, 70);
    shadowUnder(ctx, -96, 8);
    // frame + footrest
    ctx.fillStyle = '#26272c'; ctx.fillRect(-82, -26, 66, 6);
    ctx.fillStyle = '#3a3b42'; ctx.fillRect(-64, -24, 22, 3);
    tire(ctx, -78, -12, 12, spin, { rim: '#59606b' });
    tire(ctx, -26, -12, 12, spin, { rim: '#59606b' });
    // rear fender arched over the rear wheel
    const rearF = () => { ctx.beginPath(); ctx.moveTo(-97, -24); ctx.quadraticCurveTo(-97, -45, -78, -45); ctx.quadraticCurveTo(-60, -45, -57, -27); ctx.lineTo(-63, -27); ctx.quadraticCurveTo(-65, -38, -78, -38); ctx.quadraticCurveTo(-91, -38, -91, -24); ctx.closePath(); };
    panel(ctx, P, t, [-97, -45, 40, 21], rearF);
    // engine + side panel under the seat
    ctx.fillStyle = '#26272c'; rr(ctx, -64, -40, 22, 13, 3); ctx.fill();
    ctx.fillStyle = '#4a4c55'; for (let i = 0; i < 3; i++) ctx.fillRect(-61 + i * 6, -37, 4, 7);
    ctx.fillStyle = chromeFill(ctx, -32, -27); rr(ctx, -95, -33, 12, 4, 2); ctx.fill(); // muffler
    const side = () => { ctx.beginPath(); ctx.moveTo(-70, -42); ctx.lineTo(-44, -42); ctx.lineTo(-40, -50); ctx.lineTo(-72, -50); ctx.closePath(); };
    panel(ctx, P, t, [-72, -50, 32, 8], side);
    // rack + strapped gift
    ctx.strokeStyle = '#2a2b30'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-96, -49); ctx.lineTo(-72, -49); ctx.moveTo(-92, -49); ctx.lineTo(-90, -45); ctx.moveTo(-76, -49); ctx.lineTo(-76, -45); ctx.stroke();
    ctx.fillStyle = '#d4202f'; ctx.fillRect(-92, -59, 13, 10); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-86.5, -59, 2.2, 10); ctx.fillRect(-92, -55, 13, 2);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(-88, -60, 2.6, 1.5, -0.5, 0, TAU); ctx.ellipse(-83, -60, 2.6, 1.5, 0.5, 0, TAU); ctx.fill();
    // seat
    ctx.fillStyle = '#18181c'; rr(ctx, -76, -56, 30, 6.5, 3); ctx.fill();
    ctx.fillStyle = '#2c2c33'; ctx.fillRect(-73, -56, 25, 1.4);
    // front fender arched over the front wheel, with a nose cowl
    const frontF = () => { ctx.beginPath(); ctx.moveTo(-45, -25); ctx.quadraticCurveTo(-45, -45, -26, -45); ctx.quadraticCurveTo(-8, -45, -5, -27); ctx.lineTo(-11, -27); ctx.quadraticCurveTo(-13, -38, -26, -38); ctx.quadraticCurveTo(-39, -38, -39, -25); ctx.closePath(); };
    panel(ctx, P, t, [-45, -45, 40, 20], frontF);
    const nose = () => { ctx.beginPath(); ctx.moveTo(-46, -44); ctx.lineTo(-42, -53); ctx.lineTo(-20, -53); ctx.quadraticCurveTo(-10, -52, -7, -45); ctx.lineTo(-12, -42); ctx.lineTo(-44, -42); ctx.closePath(); };
    panel(ctx, P, t, [-46, -53, 39, 11], nose);
    ctx.fillStyle = '#2a2b30'; ctx.fillRect(-36, -56, 18, 2.2); // front rack
    ctx.fillStyle = '#fff7cf'; rr(ctx, -11, -50, 4.5, 3.5, 1.5); ctx.fill();
    ctx.fillStyle = '#ff9f00'; ctx.fillRect(-16, -46, 3, 1.6);
    // handlebars
    ctx.strokeStyle = '#2a2b30'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-40, -52); ctx.lineTo(-44, -63); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-48, -64); ctx.lineTo(-39, -62); ctx.stroke();
    // rider
    ctx.fillStyle = '#2b3a5e'; rr(ctx, -66, -66, 14, 13, 4); ctx.fill(); // legs
    ctx.fillStyle = '#18181c'; rr(ctx, -54, -58, 7, 5, 2); ctx.fill(); // boot
    ctx.fillStyle = P.accent2 || '#2f6fd1'; rr(ctx, -68, -84, 15, 20, 6); ctx.fill(); // jacket
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-68, -77, 15, 2);
    ctx.strokeStyle = P.accent2 || '#2f6fd1'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-58, -78); ctx.lineTo(-46, -66); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#1b1b1f'; circle(ctx, -45, -64.5, 2.4); ctx.fill();
    ctx.fillStyle = '#f1c9a5'; circle(ctx, -60, -91, 6); ctx.fill();
    ctx.fillStyle = '#1b1b1f'; ctx.beginPath(); ctx.arc(-60, -92, 7, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); // helmet
    ctx.fillStyle = 'rgba(140,200,255,0.85)'; rr(ctx, -58, -94, 6.5, 3.6, 1.5); ctx.fill(); // goggles
    ctx.fillStyle = '#d4202f'; rr(ctx, -66, -86, 12, 3, 1.5); ctx.fill(); // scarf
    const flap = Math.sin(t * 9) * 2;
    ctx.beginPath(); ctx.moveTo(-66, -85); ctx.lineTo(-76, -83 + flap); ctx.lineTo(-75, -80 + flap); ctx.lineTo(-65, -83); ctx.fill();
    if (decor(P, 'antlers', false)) {
      ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-63, -98); ctx.lineTo(-66, -106); ctx.lineTo(-70, -108); ctx.moveTo(-66, -103); ctx.lineTo(-62, -107); ctx.moveTo(-57, -98); ctx.lineTo(-55, -106); ctx.lineTo(-51, -108); ctx.stroke(); ctx.lineCap = 'butt';
    }
    if (decor(P, 'bells', false)) {
      ctx.strokeStyle = '#d4202f'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-46, -61); ctx.quadraticCurveTo(-38, -55, -30, -53); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const bx = -44 + i * 6.5, by = -57 + i * 1.6 + Math.sin(t * 14 + i) * 0.8;
        const g = ctx.createRadialGradient(bx - 0.8, by - 0.8, 0.3, bx, by, 2.8); g.addColorStop(0, '#fff6c0'); g.addColorStop(1, '#d9a400');
        ctx.fillStyle = g; circle(ctx, bx, by, 2.6); ctx.fill();
        ctx.fillStyle = '#6a4a00'; ctx.fillRect(bx - 1.4, by + 0.4, 2.8, 0.8);
      }
    }
    // knobby wheels
    // blade mount + blade
    ctx.strokeStyle = '#26272c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-16, -24); ctx.lineTo(-2, -18); ctx.stroke();
    const T = P.trim;
    ctx.fillStyle = shade(T, -0.45); rr(ctx, -4, -34, 3.5, 33, 1); ctx.fill();
    const bf = () => { ctx.beginPath(); ctx.moveTo(-1.5, -1); ctx.lineTo(10, -1); ctx.quadraticCurveTo(0, -16, 9, -36); ctx.quadraticCurveTo(3, -39, -1.5, -34); ctx.closePath(); };
    const bg = ctx.createLinearGradient(0, -38, 0, 0);
    bg.addColorStop(0, shade(T, 0.35)); bg.addColorStop(0.2, T); bg.addColorStop(0.5, shade(T, -0.28)); bg.addColorStop(0.85, T); bg.addColorStop(1, shade(T, 0.15));
    ctx.save(); bf(); ctx.fillStyle = bg; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#16161a';
    for (let x = -8; x < 14; x += 5) { ctx.beginPath(); ctx.moveTo(x, -29); ctx.lineTo(x + 2.5, -29); ctx.lineTo(x + 6, -35); ctx.lineTo(x + 3.5, -35); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    bf(); ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = chromeFill(ctx, -4, 0); ctx.beginPath(); ctx.moveTo(-1.5, -4); ctx.lineTo(9, -4); ctx.lineTo(10.5, -1); ctx.lineTo(-1.5, -1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-1.5, -34); ctx.quadraticCurveTo(3, -42, 9.5, -36); ctx.quadraticCurveTo(3, -38, -1.5, -34); ctx.fill();
    if (decor(P, 'icicles', false)) icicleRow(ctx, -96, -56, -30, 2);
    mound(ctx, (p.mound || 0) / p.s, 10);
    ctx.restore();
  }

  // ================================================================ SHOVEL KID
  function kidHat(ctx, k, t) {
    switch (k.pattern) {
      case 'elf':
        ctx.fillStyle = '#f1c9a5';
        ctx.beginPath(); ctx.moveTo(-5, -38); ctx.lineTo(-12, -44); ctx.lineTo(-4, -35); ctx.fill();
        ctx.fillStyle = k.hat; ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(8, -42); ctx.quadraticCurveTo(3, -55, -13, -60); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd700'; circle(ctx, -13, -60, 2.2); ctx.fill();
        ctx.fillStyle = k.scarf; ctx.fillRect(-8.5, -44, 17, 3);
        break;
      case 'reindeer':
        ctx.fillStyle = k.hat; ctx.beginPath(); ctx.arc(0, -38, 9, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
        ctx.fillStyle = '#f2e2c8'; ctx.beginPath(); ctx.ellipse(-7, -45, 2, 3.5, -0.6, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#6b4320'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-3, -46); ctx.lineTo(-6, -56); ctx.lineTo(-10, -58); ctx.moveTo(-6, -52); ctx.lineTo(-2, -56);
        ctx.moveTo(3, -46); ctx.lineTo(5, -56); ctx.lineTo(9, -59); ctx.moveTo(5, -52); ctx.lineTo(1, -56); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = '#4a2c14'; circle(ctx, 7.5, -36.5, 1.8); ctx.fill();
        break;
      case 'spirit': {
        // a green elf-style hat with a gold band and a glowing star on the tip
        ctx.fillStyle = k.hat; ctx.beginPath(); ctx.moveTo(-8.5, -42); ctx.lineTo(8.5, -42); ctx.quadraticCurveTo(4, -56, -12, -61); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd23f'; rr(ctx, -9, -44.5, 18, 3.6, 1.8); ctx.fill();
        const tw = 0.6 + 0.4 * Math.sin((t || 0) * 5);
        ctx.shadowColor = '#ffe680'; ctx.shadowBlur = 6 * tw; ctx.fillStyle = '#fff3a0';
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, q = i % 2 ? 1.5 : 3.6; ctx.lineTo(-12 + Math.cos(a) * q, -61 + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
        break;
      }
      case 'santa':
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-4, -34); ctx.quadraticCurveTo(3, -22, 8.5, -34); ctx.closePath(); ctx.fill();
        ctx.fillStyle = k.hat; ctx.beginPath(); ctx.moveTo(-8, -42); ctx.lineTo(8, -42); ctx.quadraticCurveTo(0, -55, -13, -51); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; rr(ctx, -9, -44, 18, 4, 2); ctx.fill(); circle(ctx, -13, -51, 2.6); ctx.fill();
        break;
      case 'ginger':
        ctx.fillStyle = '#a8642e'; ctx.beginPath(); ctx.arc(0, -38, 8.8, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -38, 7.6, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = '#ff4b6b'; circle(ctx, -3, -46, 1.5); ctx.fill(); ctx.fillStyle = '#3fd06b'; circle(ctx, 2.5, -46.5, 1.5); ctx.fill();
        break;
      case 'snowman':
        ctx.fillStyle = '#1b1b1f'; rr(ctx, -9, -44, 18, 3, 1.5); ctx.fill(); ctx.fillRect(-6, -54, 12, 11);
        ctx.fillStyle = '#d4202f'; ctx.fillRect(-6, -46.5, 12, 2.4);
        break;
      case 'plaid':
        ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(0, -40, 8, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#1b1b1f'; ctx.fillRect(-8, -43, 16, 1.4); ctx.fillRect(-1, -48, 1.4, 8);
        ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(-8.5, -37, 2.2, 5, 0.2, 0, TAU); ctx.fill(); // ear flap
        break;
      default:
        ctx.fillStyle = k.hat; ctx.beginPath(); ctx.arc(0, -41, 8, Math.PI, 0); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; for (let i = -6; i <= 6; i += 3) ctx.fillRect(i, -47, 0.8, 5);
        ctx.fillStyle = '#fff'; rr(ctx, -8.5, -42.5, 17, 3.6, 1.8); ctx.fill(); circle(ctx, 0, -50, 3); ctx.fill();
    }
  }
  function drawKid(ctx, p, t) {
    const k = p.pal || { coat: '#d94333', hat: '#2c4a9a', scarf: '#f5b700' };
    begin(ctx, p);
    shadowUnder(ctx, -12, 14);
    const step = p.step || 0;
    const sw = Math.sin(step) * 5;
    const bob = Math.abs(Math.cos(step)) * 1.2;
    ctx.translate(0, -bob);
    const pants = k.pattern === 'snowman' ? '#f4f6fa' : k.pattern === 'reindeer' ? k.coat : k.pattern === 'ginger' ? '#a8642e' : '#2a3550';
    // legs + boots
    ctx.strokeStyle = pants; ctx.lineWidth = 4.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -15); ctx.lineTo(-2 + sw, -4); ctx.moveTo(2, -15); ctx.lineTo(2 - sw, -4); ctx.stroke();
    ctx.lineCap = 'butt';
    for (const bx of [-2 + sw, 2 - sw]) {
      ctx.fillStyle = '#3b2a1e'; rr(ctx, bx - 3, -6, 8, 6, [2, 3, 1, 1]); ctx.fill();
      ctx.fillStyle = '#f2ece2'; ctx.fillRect(bx - 3, -6, 6.5, 1.6);
    }
    // back arm
    ctx.strokeStyle = shade(k.coat, -0.25); ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -28); ctx.lineTo(4, -23 - (p.scoop || 0) * 4); ctx.stroke(); ctx.lineCap = 'butt';
    // coat
    const coat = () => { ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-8.5, -27); ctx.quadraticCurveTo(-8, -33, 0, -33); ctx.quadraticCurveTo(8, -33, 8.5, -27); ctx.lineTo(9, -14); ctx.closePath(); };
    coat();
    let cf = k.coat;
    if (k.pattern === 'snowman') cf = '#f4f6fa';
    if (k.pattern === 'ginger') cf = '#a8642e';
    ctx.fillStyle = cf; ctx.fill();
    ctx.save(); coat(); ctx.clip();
    if (k.pattern === 'plaid') { ctx.fillStyle = 'rgba(20,20,20,0.35)'; for (let x = -9; x < 9; x += 5) ctx.fillRect(x, -34, 1.6, 21); for (let y = -33; y < -13; y += 5) ctx.fillRect(-9, y, 18, 1.6); }
    if (k.pattern === 'ginger') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = -8; x < 9; x += 3) { ctx.moveTo(x, -16); ctx.lineTo(x + 1.5, -14.5); } ctx.stroke(); ctx.fillStyle = '#ff4b6b'; circle(ctx, 0, -27, 1.4); ctx.fill(); ctx.fillStyle = '#3fd06b'; circle(ctx, 0, -22, 1.4); ctx.fill(); }
    if (k.pattern === 'snowman') { ctx.fillStyle = '#1b1b1f'; for (const y of [-28, -23, -18]) { circle(ctx, 1, y, 1.3); ctx.fill(); } }
    if (k.pattern === 'reindeer') { ctx.fillStyle = '#f2e2c8'; ctx.beginPath(); ctx.ellipse(1, -21, 5, 6, 0, 0, TAU); ctx.fill(); }
    if (k.pattern === 'spirit') {
      // a knitted Christmas sweater: a white zigzag band, a little tree, and gold dots
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-9, -27);
      for (let x = -9; x <= 9; x += 3) ctx.lineTo(x + 1.5, (x / 3) % 2 ? -25 : -28.5);
      ctx.lineTo(9, -24); ctx.lineTo(-9, -24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1e9a48'; ctx.beginPath(); ctx.moveTo(1, -23); ctx.lineTo(5, -16.5); ctx.lineTo(-3, -16.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23f'; for (const [dx, dy] of [[-5, -19], [7, -21], [-6, -15.5], [7, -15.5], [1, -24]]) { circle(ctx, dx, dy, 0.9); ctx.fill(); }
    }
    const vg = ctx.createLinearGradient(0, -33, 0, -14); vg.addColorStop(0, 'rgba(255,255,255,0.25)'); vg.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = vg; ctx.fillRect(-10, -34, 20, 21);
    ctx.restore();
    coat(); ctx.strokeStyle = 'rgba(20,20,30,0.5)'; ctx.lineWidth = 0.9; ctx.stroke();
    if (k.pattern === 'santa') { ctx.fillStyle = '#fff'; ctx.fillRect(-8.5, -17, 17.5, 3); ctx.fillStyle = '#1b1b1f'; ctx.fillRect(-8.5, -22, 17.5, 2.6); ctx.fillStyle = '#ffd700'; ctx.fillRect(-1.5, -22.5, 3.2, 3.6); }
    else if (k.pattern === 'elf') { ctx.fillStyle = '#d4202f'; ctx.fillRect(-8.5, -19, 17.5, 2.6); ctx.fillStyle = '#ffd700'; circle(ctx, 1, -25, 1.2); ctx.fill(); circle(ctx, 1, -29, 1.2); ctx.fill(); }
    else if (k.pattern === 'spirit') { ctx.fillStyle = '#ffffff'; ctx.fillRect(-8.5, -15.5, 17.5, 1.8); }
    else if (!['snowman', 'ginger', 'reindeer'].includes(k.pattern)) {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(3, -32); ctx.lineTo(3, -14); ctx.stroke(); // zipper
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; rr(ctx, -6, -20, 5, 3, 1); ctx.fill(); // pocket
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-8.5, -15.5, 17.5, 1.5); // hem trim
    }
    // scarf
    ctx.fillStyle = k.scarf; rr(ctx, -7, -34, 14, 4.2, 2); ctx.fill();
    const flap = Math.sin(t * 7) * 2;
    ctx.beginPath(); ctx.moveTo(-6, -32); ctx.lineTo(-15, -28 + flap); ctx.lineTo(-14, -24 + flap); ctx.lineTo(-5, -29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-12, -26.5 + flap, 1.2, 2.5);
    // head
    ctx.fillStyle = '#f1c9a5'; circle(ctx, 0, -38, 6.6); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; circle(ctx, 3.2, -39, 0.9); ctx.fill();
    ctx.fillStyle = 'rgba(255,110,110,0.55)'; circle(ctx, 3.6, -35.8, 1.7); ctx.fill();
    ctx.strokeStyle = '#7a4a30'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(4.5, -36.5, 1.2, 0.3, 1.6); ctx.stroke();
    ctx.fillStyle = '#6b4320'; ctx.beginPath(); ctx.arc(-1, -40, 6.2, Math.PI * 0.95, Math.PI * 1.45); ctx.lineTo(-1, -40); ctx.fill();
    kidHat(ctx, k, t);
    // breath puffs
    const bp = (t * 0.8) % 1;
    ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - bp)})`; circle(ctx, 9 + bp * 6, -37 - bp * 3, 1.5 + bp * 2); ctx.fill();
    // shovel + front arm
    const sc = p.scoop || 0;
    const ang = -0.35 - sc * 1.4;
    ctx.save(); ctx.translate(4, -25); ctx.rotate(ang);
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2.3;
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(22, 0); ctx.stroke();
    ctx.strokeStyle = '#1b1b1f'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-9, -2.5); ctx.lineTo(-9, 2.5); ctx.stroke(); // grip
    // snow-shovel scoop: a wide flat blade in line with the handle, lip curled up
    const sg = ctx.createLinearGradient(0, -3, 0, 4); sg.addColorStop(0, '#e3e8ee'); sg.addColorStop(1, '#8792a0');
    ctx.fillStyle = '#5d6672'; ctx.fillRect(19, -1.6, 3, 3.2);
    ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(21, -2.2); ctx.lineTo(35, -3.8); ctx.quadraticCurveTo(37.5, -3.6, 37, -1); ctx.lineTo(36, 3.4); ctx.lineTo(21, 2.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.strokeStyle = '#b9c2cd'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(22, -2.2); ctx.lineTo(22, -5); ctx.stroke();
    if (p.load > 0.5) { const L = Math.min(6, 2 + p.load * 0.5); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(23, -2.4); ctx.quadraticCurveTo(29, -2.4 - L * 1.6, 35.5, -3.8); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = k.pattern === 'snowman' ? '#f4f6fa' : k.coat; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(4, -29); ctx.lineTo(11, -25 - sc * 6); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = k.scarf; circle(ctx, 11.5, -25 - sc * 6, 2.3); ctx.fill(); // mitten
    ctx.restore();
  }

  // ================================================================ exports
  Object.assign(A, {
    drawPlow, drawSalt, drawBlower, drawMini, drawKid, paint, shade,
    BLOWER_TIP: BLOWER.tip,
    VEHICLE_SPECS: { plow: PLOW, salt: SALT, blower: BLOWER, mini: MINI },
  });
})(window);
