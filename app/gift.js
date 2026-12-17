// Snow Day presents: a 3D-ish gift box (front, side and top faces) with wrapping paper,
// ribbon and a bow; a parachute for drops; and the cocoa mug for breaks. Original art.
(function (root) {
  'use strict';
  const A = root.SnowArt;
  const TAU = Math.PI * 2;

  function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function shade(h, k) {
    const c = hex(h);
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return `rgb(${f(c[0])},${f(c[1])},${f(c[2])})`;
  }
  function rgba(h, a) { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

  // Wrapping papers. paper = base color, ink = print color, rib = ribbon, print = pattern.
  const GIFT_STYLES = [
    { paper: '#d4202f', ink: '#ffffff', rib: '#ffd23f', print: 'snowflakes' },
    { paper: '#1e8a45', ink: '#e6f7ea', rib: '#ff4b57', print: 'dots' },
    { paper: '#2c62c9', ink: '#dce8ff', rib: '#f4f4f4', print: 'stars' },
    { paper: '#f2c230', ink: '#d4202f', rib: '#d4202f', print: 'stripes' },
    { paper: '#8e3fa0', ink: '#f2d6ff', rib: '#7fe3c8', print: 'dots' },
    { paper: '#f4f1ea', ink: '#d4202f', rib: '#1e8a45', print: 'checks' },
  ];
  const GOLD = { paper: '#e0a92a', ink: '#fff2c4', rib: '#ffffff', print: 'stars', gold: true };
  function styleOf(style) { return style === 'gold' ? GOLD : GIFT_STYLES[((style | 0) % GIFT_STYLES.length + GIFT_STYLES.length) % GIFT_STYLES.length]; }

  // Draw inside a face given by its origin O and edge vectors U (width) and V (height).
  function face(ctx, O, U, V, w, h, fill) {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(O[0] + U[0], O[1] + U[1]); ctx.lineTo(O[0] + U[0] + V[0], O[1] + U[1] + V[1]); ctx.lineTo(O[0] + V[0], O[1] + V[1]); ctx.closePath();
    ctx.clip();
    ctx.transform(U[0] / w, U[1] / w, V[0] / h, V[1] / h, O[0], O[1]);
    fill(w, h);
    ctx.restore();
  }
  function outlineFace(ctx, O, U, V, color, lw) {
    ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(O[0] + U[0], O[1] + U[1]); ctx.lineTo(O[0] + U[0] + V[0], O[1] + U[1] + V[1]); ctx.lineTo(O[0] + V[0], O[1] + V[1]); ctx.closePath();
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke();
  }
  function printPattern(ctx, st, w, h, scale, t) {
    const s = scale;
    ctx.fillStyle = st.ink; ctx.strokeStyle = st.ink;
    switch (st.print) {
      case 'dots':
        for (let y = s * 0.5, r = 0; y < h + s; y += s, r++) for (let x = (r % 2) * s * 0.5; x < w + s; x += s) { ctx.beginPath(); ctx.arc(x, y, s * 0.13, 0, TAU); ctx.fill(); }
        break;
      case 'stripes':
        ctx.globalAlpha = 0.9;
        for (let k = -h; k < w + h; k += s * 0.9) { ctx.beginPath(); ctx.moveTo(k, h); ctx.lineTo(k + s * 0.3, h); ctx.lineTo(k + s * 0.3 + h, 0); ctx.lineTo(k + h, 0); ctx.closePath(); ctx.fill(); }
        ctx.globalAlpha = 1;
        break;
      case 'checks':
        ctx.globalAlpha = 0.35;
        for (let x = 0; x < w; x += s * 0.7) ctx.fillRect(x, 0, s * 0.3, h);
        for (let y = 0; y < h; y += s * 0.7) ctx.fillRect(0, y, w, s * 0.3);
        ctx.globalAlpha = 1;
        break;
      case 'stars':
        for (let y = s * 0.55, r = 0; y < h + s; y += s * 0.95, r++) for (let x = (r % 2) * s * 0.5 + s * 0.3; x < w + s; x += s) {
          const tw = st.gold ? 0.55 + 0.45 * Math.sin(t * 3 + x * 0.3 + y) : 1;
          ctx.globalAlpha = tw; A.star(ctx, x, y, s * 0.2, s * 0.085, 5); ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      case 'snowflakes':
      default:
        ctx.lineWidth = Math.max(0.6, s * 0.05); ctx.lineCap = 'round';
        for (let y = s * 0.55, r = 0; y < h + s; y += s, r++) for (let x = (r % 2) * s * 0.5 + s * 0.25; x < w + s; x += s) {
          const R = s * 0.2;
          ctx.beginPath();
          for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; ctx.moveTo(x - Math.cos(a) * R, y - Math.sin(a) * R); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
    }
  }
  function ribbonBand(ctx, st, w, h, along, frac) {
    // a ribbon band across the face; along 'v' = vertical band, 'u' = horizontal band
    const g = along === 'v' ? ctx.createLinearGradient(w / 2 - w * frac / 2, 0, w / 2 + w * frac / 2, 0) : ctx.createLinearGradient(0, h / 2 - h * frac / 2, 0, h / 2 + h * frac / 2);
    g.addColorStop(0, shade(st.rib, -0.22)); g.addColorStop(0.45, shade(st.rib, 0.25)); g.addColorStop(1, shade(st.rib, -0.18));
    ctx.fillStyle = g;
    if (along === 'v') ctx.fillRect(w / 2 - (w * frac) / 2, 0, w * frac, h);
    else ctx.fillRect(0, h / 2 - (h * frac) / 2, w, h * frac);
  }
  function shine(ctx, w, h, k, t, gold) {
    // light from the upper left, plus a sweeping glint for golden paper
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, `rgba(255,255,255,${0.18 * k})`); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(0,0,0,${0.12 * k})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (gold) {
      const p = ((t * 0.5) % 1.8 - 0.4) * (w + h);
      const gg = ctx.createLinearGradient(p - 20, 0, p + 20, h);
      gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gg; ctx.fillRect(0, 0, w, h);
    }
  }

  /**
   * Gift box. (x, y) is the bottom-centre of the box on the ground, size = box width.
   * opts: style (index | 'gold'), t (seconds), lift (lid raised, px), lidRot (radians), lidOff (hide lid),
   *       glow (0..1 light from inside), squash (landing squash 0..1), noBow, tag, ribbonSnapped
   */
  function drawGift3D(ctx, x, y, size, opts) {
    opts = opts || {};
    const st = styleOf(opts.style);
    const t = opts.t || 0;
    const w = size, h = size * 0.78, dx = size * 0.34, dy = size * 0.2;
    const sq = opts.squash || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + sq * 0.12, 1 - sq * 0.14);
    const x0 = -(w + dx) / 2;
    const top = -h;
    const lw = Math.max(0.6, size * 0.012);
    const edge = 'rgba(30,15,10,0.45)';
    const ps = size * 0.24; // print scale

    // soft shadow
    ctx.fillStyle = 'rgba(10,20,40,0.22)';
    ctx.beginPath(); ctx.ellipse(dx * 0.15, 0, (w + dx) * 0.58, size * 0.07, 0, 0, TAU); ctx.fill();

    // ---- box body: side, front, (top when lid is off)
    const F = { O: [x0, top], U: [w, 0], V: [0, h] };
    const S = { O: [x0 + w, top], U: [dx, -dy], V: [0, h] };
    const T = { O: [x0, top], U: [w, 0], V: [dx, -dy] };
    face(ctx, S.O, S.U, S.V, dx * 2, h, (fw, fh) => {
      ctx.fillStyle = shade(st.paper, -0.3); ctx.fillRect(0, 0, fw, fh);
      ctx.globalAlpha = 0.75; printPattern(ctx, st, fw, fh, ps, t); ctx.globalAlpha = 1;
      ribbonBand(ctx, st, fw, fh, 'v', 0.26);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0, 0, fw, fh);
    });
    face(ctx, F.O, F.U, F.V, w, h, (fw, fh) => {
      ctx.fillStyle = st.paper; ctx.fillRect(0, 0, fw, fh);
      printPattern(ctx, st, fw, fh, ps, t);
      ribbonBand(ctx, st, fw, fh, 'v', 0.15);
      shine(ctx, fw, fh, 1, t, st.gold);
    });
    outlineFace(ctx, S.O, S.U, S.V, edge, lw);
    outlineFace(ctx, F.O, F.U, F.V, edge, lw);

    const lift = opts.lift || 0;
    if (lift > 0.5 || opts.lidOff) {
      // the open top, glowing from inside
      face(ctx, T.O, T.U, T.V, w, dy * 2, (fw, fh) => {
        ctx.fillStyle = shade(st.paper, -0.55); ctx.fillRect(0, 0, fw, fh);
        const g = ctx.createRadialGradient(fw / 2, fh / 2, 1, fw / 2, fh / 2, fw * 0.6);
        g.addColorStop(0, `rgba(255,245,200,${0.95 * (opts.glow || 0)})`); g.addColorStop(1, `rgba(255,220,120,${0.2 * (opts.glow || 0)})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, fw, fh);
      });
    }

    // ---- lid
    if (!opts.lidOff) {
      const o = size * 0.05, lh = h * 0.24;
      ctx.save();
      const pivot = [x0 + w + dx, top - dy];
      ctx.translate(0, -lift);
      if (opts.lidRot) { ctx.translate(pivot[0], pivot[1]); ctx.rotate(opts.lidRot); ctx.translate(-pivot[0], -pivot[1]); }
      const L0 = [x0 - o, top - lh + lh * 0.55];
      const LF = { O: L0, U: [w + 2 * o, 0], V: [0, lh] };
      const LS = { O: [L0[0] + w + 2 * o, L0[1]], U: [dx, -dy], V: [0, lh] };
      const LT = { O: L0, U: [w + 2 * o, 0], V: [dx, -dy] };
      // glow leaking out under the lid
      if (opts.glow && lift > 0.2) {
        const gy = top + lh * 0.55 + lift * 0.5;
        const g = ctx.createRadialGradient(x0 + w / 2, gy, 1, x0 + w / 2, gy, size);
        g.addColorStop(0, `rgba(255,240,180,${0.6 * opts.glow})`); g.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = g; ctx.fillRect(x0 - size, gy - size, size * 3, size * 2);
      }
      face(ctx, LS.O, LS.U, LS.V, dx * 2, lh, (fw, fh) => {
        ctx.fillStyle = shade(st.paper, -0.25); ctx.fillRect(0, 0, fw, fh);
        ribbonBand(ctx, st, fw, fh, 'v', 0.28);
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, fw, fh);
      });
      face(ctx, LF.O, LF.U, LF.V, w + 2 * o, lh, (fw, fh) => {
        ctx.fillStyle = shade(st.paper, 0.06); ctx.fillRect(0, 0, fw, fh);
        printPattern(ctx, st, fw, fh * 3, ps, t);
        if (!opts.ribbonSnapped) ribbonBand(ctx, st, fw, fh, 'v', 0.15);
        shine(ctx, fw, fh, 1.2, t, st.gold);
        ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, fh - Math.max(1, fh * 0.12), fw, Math.max(1, fh * 0.12));
      });
      face(ctx, LT.O, LT.U, LT.V, w + 2 * o, dy * 2, (fw, fh) => {
        ctx.fillStyle = shade(st.paper, 0.14); ctx.fillRect(0, 0, fw, fh);
        ctx.globalAlpha = 0.8; printPattern(ctx, st, fw, fh, ps, t); ctx.globalAlpha = 1;
        if (!opts.ribbonSnapped) { ribbonBand(ctx, st, fw, fh, 'v', 0.15); ribbonBand(ctx, st, fw, fh, 'u', 0.3); }
        shine(ctx, fw, fh, 1.4, t, st.gold);
      });
      outlineFace(ctx, LS.O, LS.U, LS.V, edge, lw);
      outlineFace(ctx, LF.O, LF.U, LF.V, edge, lw);
      outlineFace(ctx, LT.O, LT.U, LT.V, edge, lw);
      // bow on the centre of the lid's top
      if (!opts.noBow && !opts.ribbonSnapped) {
        const bx = L0[0] + (w + 2 * o) / 2 + dx / 2, by = L0[1] - dy / 2;
        drawBow(ctx, bx, by - size * 0.02, size * 0.62, st, t);
      }
      // gift tag on the front-right corner of the lid
      if (opts.tag) {
        const tx = L0[0] + (w + 2 * o) * 0.86, ty = L0[1] + lh;
        ctx.strokeStyle = shade(st.rib, -0.2); ctx.lineWidth = Math.max(0.6, size * 0.01);
        ctx.beginPath(); ctx.moveTo(tx, ty - lh * 0.4); ctx.quadraticCurveTo(tx + size * 0.04, ty + size * 0.05, tx + size * 0.02, ty + size * 0.1); ctx.stroke();
        ctx.save(); ctx.translate(tx + size * 0.02, ty + size * 0.1); ctx.rotate(0.18 + Math.sin(t * 2) * 0.06);
        ctx.fillStyle = '#fbf3df'; ctx.beginPath(); ctx.moveTo(-size * 0.06, 0); ctx.lineTo(size * 0.06, 0); ctx.lineTo(size * 0.07, size * 0.14); ctx.lineTo(-size * 0.07, size * 0.14); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = Math.max(0.5, size * 0.006); ctx.stroke();
        ctx.fillStyle = '#d4202f'; ctx.font = `700 ${Math.max(6, size * 0.045)}px -apple-system, "Segoe UI", sans-serif`; ctx.textAlign = 'center';
        ctx.fillText(opts.tag, 0, size * 0.09); ctx.textAlign = 'left';
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // A big satin bow: two loops, two tails and a knot. (x, y) = knot centre, s = overall width.
  function drawBow(ctx, x, y, s, st, t) {
    const c = st.rib, dark = shade(c, -0.3), light = shade(c, 0.35);
    const flutter = Math.sin(t * 3.1) * 0.04;
    ctx.save(); ctx.translate(x, y);
    // tails
    for (const d of [-1, 1]) {
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(d * s * 0.18, s * 0.18, d * s * 0.28, s * 0.36 + Math.sin(t * 2.3 + d) * s * 0.02);
      ctx.lineTo(d * s * 0.2, s * 0.33); ctx.lineTo(d * s * 0.16, s * 0.4);
      ctx.quadraticCurveTo(d * s * 0.08, s * 0.16, 0, s * 0.04); ctx.closePath(); ctx.fill();
    }
    // loops
    for (const d of [-1, 1]) {
      ctx.save(); ctx.rotate(d * flutter);
      const g = ctx.createLinearGradient(0, -s * 0.3, d * s * 0.5, 0);
      g.addColorStop(0, light); g.addColorStop(0.55, c); g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(d * s * 0.06, -s * 0.5, d * s * 0.5, -s * 0.48, d * s * 0.45, -s * 0.12);
      ctx.bezierCurveTo(d * s * 0.42, s * 0.04, d * s * 0.2, s * 0.06, 0, 0);
      ctx.fill();
      ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = Math.max(0.5, s * 0.012); ctx.stroke();
      // inner fold
      ctx.fillStyle = dark; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.moveTo(d * s * 0.05, -s * 0.04); ctx.quadraticCurveTo(d * s * 0.18, -s * 0.3, d * s * 0.33, -s * 0.16); ctx.quadraticCurveTo(d * s * 0.2, -s * 0.09, d * s * 0.05, -s * 0.04); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    // knot
    const kg = ctx.createRadialGradient(-s * 0.02, -s * 0.03, 1, 0, 0, s * 0.09);
    kg.addColorStop(0, light); kg.addColorStop(1, dark);
    ctx.fillStyle = kg; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.085, s * 0.07, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Parachute: a domed canopy with striped gores, a vent, and lines down to the box.
  // (x, y) = top of the box it carries; angle = sway in radians; s = canopy width.
  function drawParachute3D(ctx, x, y, s, angle, t, golden) {
    const L = s * 0.95; // line length
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    const cy = -L - s * 0.1;
    const cols = golden ? ['#ffd86a', '#fff4cc'] : ['#d4202f', '#ffffff'];
    const breathe = 1 + Math.sin(t * 2.4) * 0.03;
    // lines
    ctx.strokeStyle = 'rgba(70,70,80,0.75)'; ctx.lineWidth = Math.max(0.5, s * 0.012);
    for (const k of [-0.48, -0.24, 0, 0.24, 0.48]) { ctx.beginPath(); ctx.moveTo(k * s * breathe, cy + s * 0.02); ctx.lineTo(k * s * 0.3, 0); ctx.stroke(); }
    // canopy: identical alternating panels all the way across, with a scalloped hem
    const n = 8, R = (s / 2) * breathe, H = s * 0.42;
    const hem = s * 0.06;
    const dome = () => {
      ctx.beginPath();
      ctx.moveTo(-R, cy);
      ctx.ellipse(0, cy, R, H, 0, Math.PI, TAU);
      for (let i = n - 1; i >= 0; i--) {
        const xa = -R + ((i + 1) / n) * 2 * R, xb = -R + (i / n) * 2 * R;
        ctx.quadraticCurveTo((xa + xb) / 2, cy + hem, xb, cy);
      }
      ctx.closePath();
    };
    ctx.save();
    dome(); ctx.clip();
    // each panel runs from the crown down to the hem along the dome's curve (meridians)
    const meridian = (u, rev) => {
      const pts = [];
      for (let k = 0; k <= 12; k++) { const ph = (k / 12) * (Math.PI / 2); pts.push([u * R * Math.sin(ph), cy - H * Math.cos(ph)]); }
      pts.push([u * R * 1.02, cy + hem * 2]);
      return rev ? pts.reverse() : pts;
    };
    for (let i = 0; i < n; i++) {
      const ua = -1 + (2 * i) / n, ub = -1 + (2 * (i + 1)) / n;
      ctx.fillStyle = cols[i % 2];
      ctx.beginPath();
      const a = meridian(ua * 1.06, false), b = meridian(ub * 1.06, true);
      ctx.moveTo(a[0][0], a[0][1] - 1);
      for (const pt of a) ctx.lineTo(pt[0], pt[1]);
      for (const pt of b) ctx.lineTo(pt[0], pt[1]);
      ctx.closePath(); ctx.fill();
    }
    // even, symmetric lighting: brighter crown, softer hem
    const sh = ctx.createLinearGradient(0, cy - H, 0, cy + hem);
    sh.addColorStop(0, 'rgba(255,255,255,0.28)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = sh; ctx.fillRect(-R - 2, cy - H - 4, 2 * R + 4, H + hem + 8);
    ctx.restore();
    dome(); ctx.strokeStyle = 'rgba(40,20,20,0.45)'; ctx.lineWidth = Math.max(0.6, s * 0.015); ctx.stroke();
    ctx.fillStyle = 'rgba(40,20,20,0.5)'; ctx.beginPath(); ctx.ellipse(0, cy - H + s * 0.02, s * 0.05, s * 0.015, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Steaming cocoa mug with a candy cane, for the "time for a break" reminder (#75).
  function drawCocoa(ctx, x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // steam
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.6 + i / 3) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * Math.sin(ph * Math.PI)})`; ctx.lineWidth = 2.2;
      ctx.beginPath();
      const bx = -6 + i * 6, by = -22 - ph * 16;
      ctx.moveTo(bx, by + 10); ctx.bezierCurveTo(bx - 4, by + 6, bx + 4, by + 3, bx, by);
      ctx.stroke();
    }
    // handle
    ctx.strokeStyle = '#b8172a'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(11, -9, 5.5, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    // mug body
    const g = ctx.createLinearGradient(-11, 0, 11, 0); g.addColorStop(0, '#9c1420'); g.addColorStop(0.35, '#e33343'); g.addColorStop(1, '#8a1019');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(11, -20); ctx.lineTo(10, -1); ctx.quadraticCurveTo(10, 1, 8, 1); ctx.lineTo(-8, 1); ctx.quadraticCurveTo(-10, 1, -10, -1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; for (const [sx, sy] of [[-5, -12], [3, -7], [5, -15]]) { ctx.beginPath(); ctx.arc(sx, sy, 1.3, 0, TAU); ctx.fill(); }
    // cocoa + marshmallows
    ctx.fillStyle = '#5a3018'; ctx.beginPath(); ctx.ellipse(0, -20, 11, 3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff8ee'; for (const [mx, my] of [[-5, -21], [0, -22], [4, -20.5]]) { ctx.fillRect(mx - 2, my - 1.6, 4, 3.2); }
    // candy cane
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-7, -18); ctx.lineTo(-10, -31); ctx.arc(-7.5, -31, 2.5, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#e8323c'; ctx.setLineDash([2, 2]); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(-7, -18); ctx.lineTo(-10, -31); ctx.arc(-7.5, -31, 2.5, Math.PI, 0); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }

  Object.assign(A, { drawGift3D, drawBow, drawParachute3D, drawCocoa, GIFT_STYLES });
})(window);
