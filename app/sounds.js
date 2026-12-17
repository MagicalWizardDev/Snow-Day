// Snow Day present-opening sounds (#52, remade in 2.8). All synthesized with Web Audio; no audio files.
// A small "orchestra": glockenspiel, sleigh bells, strings, brass, timpani, a church bell and a choir,
// played through a warm room reverb. Rarer items bring in more of it.
(function (root) {
  'use strict';
  let ctx = null, master = null, comp = null, dry = null, verbIn = null, enabled = false, volume = 0.6;
  const buf = {};

  function setup(c) {
    ctx = c;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.3;
    master = ctx.createGain(); master.gain.value = volume;
    master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.gain.value = 1; dry.connect(master);
    const verb = ctx.createConvolver(); verb.buffer = impulse(2.4);
    verbIn = ctx.createGain(); verbIn.gain.value = 1;
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    verbIn.connect(verb); verb.connect(wet); wet.connect(master);
    buf.white = noiseBuf('white'); buf.pink = noiseBuf('pink');
  }
  function ac() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      setup(new AC({ latencyHint: 'interactive' }));
    }
    if (ctx.state === 'suspended' && ctx.resume && !(root.OfflineAudioContext && ctx instanceof root.OfflineAudioContext)) ctx.resume();
    return ctx;
  }
  function on() { return enabled && ac(); }

  // a warm hall: early reflections, then a smooth tail that darkens as it fades
  function impulse(sec) {
    const rate = ctx.sampleRate, len = Math.floor(rate * sec), b = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / rate, cut = 0.12 + 0.6 * Math.exp(-t / 0.35);
        lp += (Math.random() * 2 - 1 - lp) * cut;
        d[i] = lp * Math.exp(-t / 0.55) * (t < 0.012 ? t / 0.012 : 1);
      }
      for (const [ms, g] of [[11, 0.5], [19, 0.38], [29, 0.3], [41, 0.22]]) { const i = Math.floor(rate * (ms + ch * 3) / 1000); if (i < len) d[i] += g * (ch ? -1 : 1); }
    }
    return b;
  }
  function noiseBuf(kind) {
    const len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
      else d[i] = w;
    }
    return b;
  }

  // ---------- building blocks ----------
  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);
  function out(node, pan, send) {
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = pan || 0; node.connect(p); node = p; }
    node.connect(dry);
    if (send) { const s = ctx.createGain(); s.gain.value = send; node.connect(s); s.connect(verbIn); }
  }
  function env(t, a, peak, decay, hold) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (hold) g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.setTargetAtTime(0, t + a + (hold || 0), decay / 4);
    return g;
  }
  function osc(type, f, t, stop) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(stop); return o; }
  function noise(kind, t, dur) { const s = ctx.createBufferSource(); s.buffer = buf[kind]; s.start(t, Math.random() * 1.5); s.stop(t + dur); return s; }
  function filt(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q == null ? 0.7 : q; return b; }

  // glockenspiel: a struck metal bar, its overtones fading faster than the note
  function glock(n, t, vel, pan) {
    const f = NOTE(n), parts = [[1, 1, 1.5], [2.76, 0.32, 0.45], [5.4, 0.14, 0.2], [8.93, 0.06, 0.09]];
    const sum = ctx.createGain(); sum.gain.value = vel;
    for (const [m, a, d] of parts) { const o = osc('sine', f * m, t, t + d * 3 + 0.1), g = env(t, 0.002, a, d); o.connect(g); g.connect(sum); }
    const h = noise('white', t, 0.02), hf = filt('highpass', 5500), hg = env(t, 0.001, 0.25, 0.012);
    h.connect(hf); hf.connect(hg); hg.connect(sum);
    out(sum, pan, 0.45);
  }
  // sleigh bells: lots of tiny jingles, shaken in a rhythm
  function sleigh(t, dur, rate, level, pan) {
    const shakes = Math.floor(dur * rate);
    for (let s = 0; s < shakes; s++) {
      const st = t + s / rate + rnd(-0.008, 0.008), accent = s % 2 === 0 ? 1 : 0.6;
      const lv = level * accent * (s === shakes - 1 ? 1.2 : 1) * Math.min(1, (s + 1) / 3);
      for (let j = 0; j < 7; j++) {
        const jt = st + rnd(0, 0.05), sum = ctx.createGain(); sum.gain.value = lv * rnd(0.4, 1);
        for (const f of [rnd(2600, 3400), rnd(4100, 5200), rnd(6200, 7800)]) { const o = osc('sine', f, jt, jt + 0.2), g = env(jt, 0.001, 0.33, rnd(0.06, 0.13)); o.connect(g); g.connect(sum); }
        const nz = noise('white', jt, 0.03), nf = filt('highpass', 6000), ng = env(jt, 0.001, 0.4, 0.02);
        nz.connect(nf); nf.connect(ng); ng.connect(sum);
        out(sum, (pan || 0) + rnd(-0.25, 0.25), 0.25);
      }
    }
  }
  // strings: detuned saws, soft attack, a gentle vibrato
  function strings(notes, t, dur, level) {
    const lp = filt('lowpass', 1700, 0.5), g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.35); g.gain.setValueAtTime(level, t + dur); g.gain.setTargetAtTime(0, t + dur, 0.35);
    lp.connect(g);
    const vib = osc('sine', 5.2, t, t + dur + 2), vg = ctx.createGain(); vg.gain.value = 2.2; vib.connect(vg);
    notes.forEach((n, i) => {
      for (const c of [-8, 0, 7]) {
        const o = osc('sawtooth', NOTE(n), t, t + dur + 2); o.detune.value = c; vg.connect(o.detune);
        const og = ctx.createGain(); og.gain.value = 0.11 / notes.length; o.connect(og); og.connect(lp);
      }
    });
    out(g, 0, 0.6);
  }
  // brass: the filter opens with the attack, like a horn section's "blat"
  function brass(notes, t, dur, level) {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(2600, t + 0.07); lp.frequency.setTargetAtTime(1300, t + 0.1, 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.035); g.gain.setTargetAtTime(level * 0.7, t + 0.06, 0.15);
    g.gain.setValueAtTime(level * 0.7, t + dur); g.gain.setTargetAtTime(0, t + dur, 0.12);
    lp.connect(g);
    for (const n of notes) for (const c of [-5, 5]) {
      const o = osc('sawtooth', NOTE(n), t, t + dur + 1); o.detune.value = c;
      o.frequency.setValueAtTime(NOTE(n) * 0.985, t); o.frequency.linearRampToValueAtTime(NOTE(n), t + 0.05);   // a little scoop up into the note
      const og = ctx.createGain(); og.gain.value = 0.16 / notes.length; o.connect(og); og.connect(lp);
    }
    out(g, 0, 0.4);
  }
  // timpani: a pitched drum with a soft mallet; roll = quick repeated strokes
  function timpani(n, t, level, roll) {
    const hits = roll ? Math.floor(roll / 0.055) : 1;
    for (let i = 0; i < hits; i++) {
      const ht = t + i * 0.055, lv = level * (roll ? 0.35 + 0.65 * (i / hits) : 1);
      const f = NOTE(n), o = osc('sine', f * 1.5, ht, ht + 1.6);
      o.frequency.exponentialRampToValueAtTime(f, ht + 0.06);
      const g = env(ht, 0.004, lv, roll ? 0.5 : 1.3); o.connect(g);
      const o2 = osc('sine', f * 1.5, ht, ht + 1); const g2 = env(ht, 0.004, lv * 0.35, 0.5); o2.connect(g2);
      const nz = noise('pink', ht, 0.08), nf = filt('lowpass', 900), ng = env(ht, 0.002, lv * 0.6, 0.05); nz.connect(nf); nf.connect(ng);
      const sum = ctx.createGain(); g.connect(sum); g2.connect(sum); ng.connect(sum);
      out(sum, -0.15, 0.35);
    }
  }
  // a church bell: the hum note under the strike, and the minor third that makes bells sound like bells
  function bell(n, t, level) {
    const f = NOTE(n), sum = ctx.createGain(); sum.gain.value = level;
    for (const [m, a, d] of [[0.5, 0.5, 4], [1, 1, 3], [1.19, 0.45, 2.4], [1.5, 0.35, 2], [2, 0.3, 1.6], [2.52, 0.18, 1.1], [3.0, 0.12, 0.8], [4.07, 0.07, 0.5]]) {
      const o = osc('sine', f * m * rnd(0.998, 1.002), t, t + d * 3); const g = env(t, 0.003, a, d); o.connect(g); g.connect(sum);
    }
    out(sum, 0.2, 0.7);
  }
  // a choir "aah": saws through vowel formants
  function choir(notes, t, dur, level) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.5); g.gain.setValueAtTime(level, t + dur); g.gain.setTargetAtTime(0, t + dur, 0.5);
    const forms = [[800, 6, 1], [1150, 8, 0.5], [2900, 10, 0.25]];
    const pre = ctx.createGain(); pre.gain.value = 1;
    for (const [f, q, a] of forms) { const b = filt('bandpass', f, q), bg = ctx.createGain(); bg.gain.value = a * 2.4; pre.connect(b); b.connect(bg); bg.connect(g); }
    const vib = osc('sine', 4.6, t, t + dur + 2), vg = ctx.createGain(); vg.gain.value = 9; vib.connect(vg);
    for (const n of notes) for (const c of [-10, 0, 9]) {
      const o = osc('sawtooth', NOTE(n), t, t + dur + 2); o.detune.value = c + rnd(-3, 3); vg.connect(o.detune);
      const og = ctx.createGain(); og.gain.value = 0.09 / notes.length; o.connect(og); og.connect(pre);
    }
    out(g, 0, 0.8);
  }
  // sparkly shimmer: a high glock cascade
  function cascade(t, from, steps, gap, vel) {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    for (let i = 0; i < steps; i++) glock(from + scale[i % scale.length] + 12 * Math.floor(i / scale.length), t + i * gap, vel * (1 - i / (steps * 1.6)), rnd(-0.6, 0.6));
  }

  const api = {
    setEnabled(v) { enabled = !!v; if (enabled) ac(); },
    setVolume(v) { volume = Math.max(0, Math.min(1, Number(v) || 0)); if (master) master.gain.value = volume; },
    _useContext(c) { setup(c); enabled = true; },    // tests render into an offline context

    // the crowbar prying the lid: a wooden creak, a crack, then the wrapping paper tears
    creak() {
      if (!on()) return;
      const t = ctx.currentTime + 0.01;
      // stick-slip creak: a train of tiny clicks that speeds up as the wood strains
      const dur = 0.42, rate = ctx.sampleRate, len = Math.floor(rate * dur), b = ctx.createBuffer(1, len, rate), d = b.getChannelData(0);
      let next = 0;
      for (let i = 0; i < len; i++) {
        if (i >= next) {
          const k = i / len, hz = 38 + 70 * k * k + rnd(-8, 8);
          next = i + Math.floor(rate / hz);
          for (let j = 0; j < 90 && i + j < len; j++) d[i + j] += Math.exp(-j / 14) * Math.sin(j * 0.9) * (0.6 + 0.4 * Math.random());
        }
      }
      const cs = ctx.createBufferSource(); cs.buffer = b; cs.start(t);
      const b1 = filt('bandpass', 560, 5), b2 = filt('bandpass', 1350, 7), mix = ctx.createGain();
      mix.gain.setValueAtTime(0, t); mix.gain.linearRampToValueAtTime(0.5, t + 0.12); mix.gain.linearRampToValueAtTime(0.75, t + dur - 0.02); mix.gain.linearRampToValueAtTime(0, t + dur);
      cs.connect(b1); cs.connect(b2); b1.connect(mix); b2.connect(mix);
      out(mix, -0.1, 0.25);
      // crack!
      const ct = t + dur;
      const cn = noise('white', ct, 0.06), cf = filt('highpass', 900), cg = env(ct, 0.001, 0.9, 0.03); cn.connect(cf); cf.connect(cg); out(cg, 0, 0.35);
      const th = osc('sine', 120, ct, ct + 0.3); th.frequency.exponentialRampToValueAtTime(50, ct + 0.14);
      const tg = env(ct, 0.002, 0.7, 0.12); th.connect(tg); out(tg, 0, 0.2);
      for (let i = 0; i < 5; i++) { const st = ct + 0.02 + i * rnd(0.015, 0.035), sn = noise('white', st, 0.01), sf = filt('bandpass', rnd(2500, 4500), 3), sg = env(st, 0.0005, 0.35, 0.008); sn.connect(sf); sf.connect(sg); out(sg, rnd(-0.4, 0.4), 0.2); }
      // paper tearing: crackly, bright noise
      const pt = ct + 0.08, pd = 0.38;
      const pn = noise('pink', pt, pd), pf = filt('bandpass', 3200, 0.8), pg = ctx.createGain();
      pg.gain.setValueAtTime(0, pt);
      for (let i = 0; i < 26; i++) pg.gain.setValueAtTime(rnd(0.05, 0.6) * (1 - i / 30), pt + (i / 26) * pd);
      pg.gain.setTargetAtTime(0, pt + pd, 0.03);
      pn.connect(pf); pf.connect(pg); out(pg, 0.15, 0.2);
    },
    // one reel tick: a plastic flapper snapping off a peg
    tick(speed) {
      if (!on()) return;
      const t = ctx.currentTime, sp = Math.min(1, speed || 0), lv = 0.22 + 0.18 * sp;
      const n = noise('white', t, 0.012), nf = filt('bandpass', rnd(2900, 3500), 1.4), ng = env(t, 0.0005, lv, 0.006);
      n.connect(nf); nf.connect(ng);
      const o = osc('sine', rnd(1650, 1900), t, t + 0.06), og = env(t, 0.0008, lv * 0.35, 0.022); o.connect(og);
      const o2 = osc('triangle', rnd(380, 440), t, t + 0.05), o2g = env(t, 0.001, lv * 0.4, 0.016); o2.connect(o2g);
      const sum = ctx.createGain(); ng.connect(sum); og.connect(sum); o2g.connect(sum);
      out(sum, rnd(-0.12, 0.12), 0.06);
    },
    // the reveal: grows with rarity
    fanfare(rarity) {
      if (!on()) return;
      const t = ctx.currentTime + 0.03, C = 72;   // C5
      const rank = Math.max(0, ['common', 'uncommon', 'rare', 'epic', 'legendary', 'spirit'].indexOf(rarity));
      if (rank === 0) {
        glock(C + 7, t, 0.35, -0.2); glock(C + 12, t + 0.13, 0.4, 0.2);
        return;
      }
      if (rank === 1) {
        [C, C + 4, C + 7].forEach((n, i) => glock(n + 12, t + i * 0.1, 0.38, -0.3 + i * 0.3));
        glock(C + 24, t + 0.34, 0.3, 0);
        sleigh(t + 0.05, 0.6, 8, 0.07, 0.3);
        return;
      }
      if (rank === 2) {
        [C, C + 4, C + 7, C + 12].forEach((n, i) => glock(n + 12, t + i * 0.09, 0.4, -0.4 + i * 0.27));
        glock(C + 28, t + 0.42, 0.3, 0.1);
        strings([C - 12, C - 5, C, C + 4], t + 0.25, 1.1, 0.32);
        sleigh(t, 1.2, 8, 0.08, 0.3);
        return;
      }
      if (rank === 3) {   // epic
        timpani(C - 31, t, 0.5, 0.5);                 // a short roll on F2 into the reveal
        const s = t + 0.5;
        timpani(C - 36, s, 0.85);
        [C, C + 4, C + 7, C + 11, C + 12, C + 16].forEach((n, i) => glock(n + 12, s + i * 0.075, 0.42, -0.5 + i * 0.2));
        strings([C - 24, C - 12, C - 5, C + 4, C + 11], s, 1.6, 0.4);
        sleigh(t + 0.1, 1.8, 8, 0.09, 0.35);
        bell(C - 12, s + 0.55, 0.22);
        return;
      }
      if (rank === 4) {   // legendary
        timpani(C - 31, t, 0.55, 0.7);
        const s = t + 0.7;
        brass([C - 24, C - 12, C - 8, C - 5], s, 0.35, 0.55);
        brass([C - 19, C - 12, C - 7, C - 3], s + 0.42, 0.25, 0.5);
        brass([C - 24, C - 12, C - 5, C], s + 0.72, 1.2, 0.6);
        timpani(C - 36, s, 0.9); timpani(C - 36, s + 0.72, 1);
        cascade(s + 0.72, C + 12, 9, 0.06, 0.4);
        strings([C - 24, C - 12, C - 5, C + 4, C + 7], s + 0.72, 1.8, 0.4);
        sleigh(t + 0.2, 2.4, 8, 0.1, 0.35);
        bell(C - 12, s + 0.72, 0.3);
        return;
      }
      // Christmas Spirit: the whole orchestra, a choir and the bells
      timpani(C - 31, t, 0.6, 1.0);
      const s = t + 1.0;
      brass([C - 19, C - 12, C - 7, C - 3], s, 0.38, 0.55);       // F
      brass([C - 17, C - 10, C - 5, C - 1], s + 0.42, 0.3, 0.5);  // G
      brass([C - 24, C - 12, C - 5, C, C + 4], s + 0.8, 1.8, 0.65); // C
      timpani(C - 31, s, 0.9); timpani(C - 29, s + 0.42, 0.9); timpani(C - 36, s + 0.8, 1.1);
      choir([C - 12, C - 5, C, C + 4], s + 0.8, 2.2, 0.5);
      strings([C - 24, C - 12, C - 5, C + 4, C + 7, C + 11], s + 0.8, 2.4, 0.42);
      cascade(s + 0.8, C + 12, 14, 0.055, 0.42);
      cascade(s + 1.8, C + 19, 8, 0.07, 0.3);
      sleigh(t + 0.2, 3.4, 8, 0.11, 0.4);
      bell(C - 12, s + 0.8, 0.34); bell(C - 5, s + 1.6, 0.24); bell(C - 12, s + 2.4, 0.26);
    },
  };
  root.SnowSound = api;
})(window);
