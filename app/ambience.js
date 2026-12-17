// Snow Day ambience (#134): realistic, synthesized sounds for the overlay.
// Everything is built from shaped noise, filters and real-world timing (diesel firing rates,
// steam chuffs at four per wheel turn, rail joints, a three-chime steam whistle), panned to
// where it happens on screen, with a little Doppler shift and a soft outdoor reverb.
// No samples, no chiptune tones. Each group (wind, engines, snow & ice, train) can be switched off.
(function (root) {
  'use strict';

  function create(opts) {
    opts = opts || {};
    let ac = opts.context || null;
    let master, comp, verb, verbIn, buses = {}, noise = {};
    const prefs = { enabled: false, volume: 0.6, wind: true, engines: true, crunch: true, train: true, duck: false };
    const voices = new Map();      // vehicle engines by id
    let windV = null, windLevel = 0, windZeroSince = 0;
    let roll = null;               // the train's rolling rumble
    let lastClackDist = 0;
    const now = () => ac.currentTime;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    // ---------- set-up ----------
    function ensure() {
      if (ac && master) return true;
      if (!ac) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return false;
        try { ac = new AC({ latencyHint: 'playback' }); } catch (e) { return false; }
      }
      comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
      master = ac.createGain(); master.gain.value = 0;
      master.connect(comp); comp.connect(ac.destination);
      // short, damped outdoor reverb: snow soaks up sound, so it's soft and dark
      verb = ac.createConvolver(); verb.buffer = impulse(1.7, 0.32);
      verbIn = ac.createGain(); verbIn.gain.value = 1;
      const verbOut = ac.createGain(); verbOut.gain.value = 0.55;
      verbIn.connect(verb); verb.connect(verbOut); verbOut.connect(master);
      for (const k of ['wind', 'engines', 'crunch', 'train']) {
        const g = ac.createGain(); g.gain.value = prefs[k] ? 1 : 0;
        g.connect(master);
        const send = ac.createGain(); send.gain.value = { wind: 0.12, engines: 0.16, crunch: 0.1, train: 0.3 }[k];
        g.connect(send); send.connect(verbIn);
        buses[k] = g;
      }
      noise.white = makeNoise('white'); noise.pink = makeNoise('pink'); noise.brown = makeNoise('brown');
      applyPrefs();
      if (!opts.context) setInterval(gustTick, 120);
      return true;
    }
    function impulse(seconds, decay) {
      const rate = ac.sampleRate, len = Math.floor(rate * seconds);
      const buf = ac.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const tt = i / rate;
          const w = Math.random() * 2 - 1;
          const cut = 0.08 + 0.5 * Math.exp(-tt / 0.15);      // gets darker as it decays
          lp += cut * (w - lp);
          d[i] = lp * Math.exp(-tt / decay) * (tt < 0.012 ? tt / 0.012 : 1);
        }
      }
      return buf;
    }
    function makeNoise(kind) {
      const len = ac.sampleRate * 4;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w * 0.5;
        else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
        else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      }
      return buf;
    }
    function src(kind) {
      const s = ac.createBufferSource();
      s.buffer = noise[kind]; s.loop = true;
      s.start(now(), Math.random() * 3.5);
      return s;
    }
    function filt(type, f, q, gain) {
      const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f;
      if (q != null) b.Q.value = q;
      if (gain != null) b.gain.value = gain;
      return b;
    }
    function gain(v) { const g = ac.createGain(); g.gain.value = v; return g; }
    function panner(p) { const s = ac.createStereoPanner(); s.pan.value = clamp(p, -1, 1); return s; }
    function chain(...nodes) { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; }
    function set(param, v, tc) { param.setTargetAtTime(v, now(), tc || 0.08); }
    const toPan = (x) => clamp(x * 2 - 1, -0.95, 0.95);   // 0..1 across the screen → stereo

    function applyPrefs() {
      if (!master) return;
      const vol = prefs.enabled ? prefs.volume * (prefs.duck ? 0.4 : 1) : 0;
      set(master.gain, vol * 0.9, 0.25);
      for (const k of Object.keys(buses)) set(buses[k].gain, prefs[k] ? 1 : 0, 0.2);
    }
    function setPrefs(p) {
      Object.assign(prefs, p || {});
      if (prefs.enabled && ensure()) { if (ac.state === 'suspended') ac.resume().catch(() => {}); }
      applyPrefs();
      if (!prefs.enabled) { stopAllEngines(); setWind(0); if (roll) trainRoll(null); }
    }
    const on = (k) => prefs.enabled && prefs[k] && ensure();

    // ---------- wind (storms) ----------
    function buildWind() {
      const out = gain(0), pan = panner(0);
      chain(out, pan, buses.wind);
      const body = filt('bandpass', 420, 0.55), bodyG = gain(0.9);
      chain(src('pink'), body, bodyG, out);
      const low = filt('lowpass', 140, 0.7), lowG = gain(0.3);
      chain(src('brown'), low, lowG, out);
      // whistling through gaps: very narrow bands that drift with the gusts
      const w1 = filt('bandpass', 760, 28), w1g = gain(0), w2 = filt('bandpass', 1240, 36), w2g = gain(0);
      const ws = src('white');
      ws.connect(w1); ws.connect(w2); w1.connect(w1g); w2.connect(w2g); w1g.connect(out); w2g.connect(out);
      const hiss = filt('highpass', 3500, 0.5), hissG = gain(0.05);
      chain(src('white'), hiss, hissG, out);
      return { out, pan, body, bodyG, lowG, w1, w2, w1g, w2g, hissG, t: Math.random() * 100, walk: 0 };
    }
    function setWind(level) {
      windLevel = clamp(level || 0, 0, 1);
      if (windLevel > 0.01 && on('wind') && !windV) windV = buildWind();
    }
    function gustTick() {
      if (!windV) return;
      const w = windV;
      w.t += 0.12; w.walk = clamp(w.walk + rnd(-0.08, 0.08), -0.4, 0.4);
      const g = clamp(0.5 + 0.22 * Math.sin(w.t * 0.37) + 0.16 * Math.sin(w.t * 0.91 + 1.3) + 0.1 * Math.sin(w.t * 2.3) + w.walk * 0.5, 0, 1);
      const L = prefs.wind ? windLevel : 0;
      set(w.out.gain, L * (0.18 + 0.82 * Math.pow(g, 1.6)) * 1.25, 0.35);
      set(w.body.frequency, 260 + 620 * g, 0.4);
      set(w.lowG.gain, 0.22 + 0.2 * g, 0.5);
      const whistle = Math.max(0, g - 0.58) * 1.8;
      set(w.w1g.gain, whistle * 0.9, 0.3); set(w.w2g.gain, whistle * 0.55, 0.3);
      set(w.w1.frequency, 620 + 420 * g + rnd(-20, 20), 0.5); set(w.w2.frequency, (620 + 420 * g) * 1.63, 0.5);
      set(w.hissG.gain, 0.03 + 0.06 * g, 0.3);
      set(w.pan.pan, 0.45 * Math.sin(w.t * 0.11), 1);
      if (windLevel <= 0.01) {
        if (!windZeroSince) windZeroSince = performance.now();
        else if (performance.now() - windZeroSince > 4000) { try { w.out.disconnect(); } catch (e) {} windV = null; windZeroSince = 0; }
      } else windZeroSince = 0;
    }

    // ---------- engines ----------
    // firing frequency = rpm / 60 * cylinders / 2
    const ENGINE = {
      plow: { f0: 38, tone: 720, knock: 240, clatter: 1150, hiss: 0.05, turbo: 0.01, scrape: true, push: 0.5, level: 0.5 },
      salt: { f0: 34, tone: 640, knock: 210, clatter: 980, hiss: 0.045, turbo: 0.007, spinner: true, level: 0.46 },
      blower: { f0: 27, tone: 1500, knock: 520, clatter: 1900, hiss: 0.07, gas: true, impeller: true, push: 0.35, level: 0.42 },
      truck: { f0: 31, tone: 1050, knock: 300, clatter: 1350, hiss: 0.045, gas: true, level: 0.34 },     // the mail van: a light petrol engine
      plane: { plane: true, level: 0.3 },                                                               // the mail plane: twin propellers
      mini: { f0: 46, tone: 1800, knock: 640, clatter: 2300, hiss: 0.06, gas: true, level: 0.22 },
      kid: { steps: true, level: 0.5 },
    };
    function buildEngine(type) {
      const E = ENGINE[type] || ENGINE.plow;
      const out = gain(0), pan = panner(0);
      chain(out, pan, buses.engines);
      const v = { type, E, out, pan, oscs: [], stepT: 0, wander: 0 };
      if (E.steps) return v;
      if (E.plane) {
        // two propellers a few hertz apart beat against each other (the classic twin-prop "wah"), with rushing air
        const props = [86, 89.5].map((f) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f + rnd(-1, 1); return o; });
        const pf = filt('lowpass', 780, 0.9), body = filt('peaking', 260, 1.2, 5), pg = gain(0.32);
        for (const o of props) o.connect(pf);
        chain(pf, body, pg, out);
        const engine = ac.createOscillator(); engine.type = 'triangle'; engine.frequency.value = 43;   // the engines under the props
        const eg = gain(0.18); chain(engine, filt('lowpass', 300, 0.7), eg, out);
        const air = filt('bandpass', 520, 0.6), ag = gain(0.22); chain(src('pink'), air, ag, out);
        v.oscs.push(...props, engine);
        for (const o of v.oscs) o.start();
        return v;
      }
      // the firing pulses: a saw at the firing rate, driven into soft saturation and rolled off
      const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = E.f0;
      const shaper = ac.createWaveShaper(); shaper.curve = satCurve(E.gas ? 4 : 2.4);
      // the exhaust note lives in the harmonics: thin out the sub-bass, keep the bark
      const sub = filt('highpass', E.gas ? 90 : 62, 0.7);
      const tone = filt('lowpass', E.tone, 1.3);
      const body = filt('peaking', E.gas ? 420 : 210, 1.1, 6);
      const toneG = gain(0.5);
      chain(osc, shaper, sub, body, tone, toneG, out);
      // uneven firing: a slow wobble at half the firing rate makes the classic diesel "lope"
      const lope = ac.createOscillator(); lope.type = 'sine'; lope.frequency.value = E.f0 * 0.5;
      const lopeD = gain(E.gas ? 0.12 : 0.22); lope.connect(lopeD); lopeD.connect(toneG.gain);
      // combustion knock: noise gated by the firing pulses
      const knockF = filt('bandpass', E.knock, 1.1), knockG = gain(0.6);
      chain(src('pink'), knockF, knockG, out);
      const pulse = ac.createOscillator(); pulse.type = 'square'; pulse.frequency.value = E.f0;
      const pulseD = gain(0.55); pulse.connect(pulseD); pulseD.connect(knockG.gain);
      // valve-train clatter, ticking with the firing
      const clatF = filt('bandpass', E.clatter, 1.6), clatG = gain(0.16);
      chain(src('white'), clatF, clatG, out);
      const clatD = gain(0.14); pulse.connect(clatD); clatD.connect(clatG.gain);
      // exhaust hiss
      const hissF = filt('highpass', E.gas ? 2600 : 1800, 0.6), hissG = gain(E.hiss);
      chain(src('white'), hissF, hissG, out);
      v.oscs.push(osc, lope, pulse);
      if (E.turbo) { const tb = ac.createOscillator(); tb.type = 'sine'; tb.frequency.value = 2650 + rnd(-80, 80); const tg = gain(E.turbo); chain(tb, tg, out); tb.start(); v.oscs.push(tb); v.turbo = tb; }
      if (E.scrape) {   // the steel blade on the road, with a couple of metallic resonances
        const sF = filt('bandpass', 3100, 1.6), r1 = filt('peaking', 2380, 9, 9), r2 = filt('peaking', 4150, 12, 7);
        v.scrapeG = gain(0);
        chain(src('white'), sF, r1, r2, v.scrapeG, out);
      }
      if (E.push) { const pf = filt('lowpass', 850, 0.6); v.pushG = gain(0); chain(src('pink'), pf, v.pushG, out); }
      if (E.impeller) { const imf = filt('bandpass', 640, 1.3), img = gain(0.28); chain(src('pink'), imf, img, out); }
      if (E.spinner) {   // the salt spinner: a whir, and grains rattling off it
        const sp = ac.createOscillator(); sp.type = 'sawtooth'; sp.frequency.value = 23;
        const spf = filt('bandpass', 260, 2), spg = gain(0.12); chain(sp, spf, spg, out); sp.start(); v.oscs.push(sp);
        const gr = filt('highpass', 4800, 0.7), grg = gain(0.0); chain(src('white'), gr, grg, out);
        const gate = ac.createOscillator(); gate.type = 'square'; gate.frequency.value = 17;
        const gd = gain(0.05); gate.connect(gd); gd.connect(grg.gain); gate.start(); v.oscs.push(gate);
        grg.gain.value = 0.05;
      }
      osc.start(); lope.start(); pulse.start();
      return v;
    }
    function satCurve(k) {
      const n = 1024, c = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
      return c;
    }
    // list: [{ id, type, x (0..1 across the screen), speed (px/s), dir, load (0..1 snow being pushed), screenW }]
    function vehicles(list) {
      if (!on('engines')) { if (voices.size) stopAllEngines(); return; }
      const seen = new Set();
      for (const it of list || []) {
        seen.add(it.id);
        let v = voices.get(it.id);
        if (!v) { v = buildEngine(it.type); voices.set(it.id, v); }
        // loudness by distance past the edge of the screen; a little Doppler as it passes
        const off = it.x < 0 ? -it.x : it.x > 1 ? it.x - 1 : 0;
        let dist = Math.exp(-off * 3.2);
        if (v.E.plane) {   // the plane swells as it flies over the middle of the screen and fades toward the sides
          const c = clamp(1 - Math.abs(it.x - 0.5) * 2, 0, 1), sm = c * c * (3 - 2 * c);
          dist *= 0.22 + 0.78 * sm;
        }
        const rx = it.x - 0.5, r = Math.sqrt(rx * rx + 0.16);
        const radial = (it.dir * it.speed / (it.screenW || 1440)) * (rx / r);
        const doppler = 1 / (1 + radial * 0.11);
        set(v.out.gain, v.E.level * dist, 0.25);
        set(v.pan.pan, toPan(it.x), 0.1);
        if (v.oscs.length) {
          v.wander = clamp(v.wander + rnd(-0.01, 0.01), -0.04, 0.04);
          const cents = 1200 * Math.log2(doppler) + v.wander * 1200 + (it.load || 0) * 60;   // labours a little under load
          for (const o of v.oscs) if (o !== v.turbo) set(o.detune, cents, 0.15);
          if (v.turbo) set(v.turbo.detune, cents, 0.15);
        }
        if (v.scrapeG) set(v.scrapeG.gain, (0.08 + 0.42 * (it.load || 0)) * rnd(0.7, 1.15), 0.05);
        if (v.pushG) set(v.pushG.gain, (it.load || 0) * v.E.push, 0.2);
        if (v.E.steps) {   // the snow kid: crunchy footsteps
          v.stepT -= 1 / 60;
          if (v.stepT <= 0 && dist > 0.05) { v.stepT = rnd(0.32, 0.4); footstep(it.x, 0.35 * dist); }
        }
      }
      for (const [id, v] of voices) if (!seen.has(id)) { stopVoice(v); voices.delete(id); }
    }
    function stopVoice(v) {
      const t = now();
      v.out.gain.cancelScheduledValues(t); v.out.gain.setTargetAtTime(0, t, 0.3);
      setTimeout(() => { for (const o of v.oscs) { try { o.stop(); } catch (e) {} } try { v.out.disconnect(); } catch (e) {} }, 1800);
    }
    function stopAllEngines() { for (const v of voices.values()) stopVoice(v); voices.clear(); }

    // ---------- snow & ice ----------
    // granular crunch: hundreds of tiny noise grains, like ice crystals breaking under weight
    function crunchBuffer(seconds, density, heavy) {
      const rate = ac.sampleRate, len = Math.floor(rate * seconds);
      const buf = ac.createBuffer(1, len, rate), d = buf.getChannelData(0);
      const grains = Math.floor(seconds * density);
      for (let g = 0; g < grains; g++) {
        const at = Math.pow(Math.random(), heavy ? 1.6 : 1.2) * len;
        const gl = Math.floor(rate * rnd(0.0006, heavy ? 0.004 : 0.0025));
        const env = Math.pow(1 - at / len, 1.4);
        const amp = env * Math.pow(Math.random(), 2.2) * 0.9;
        for (let i = 0; i < gl && at + i < len; i++) {
          const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / gl);
          d[Math.floor(at) + i] += (Math.random() * 2 - 1) * amp * w;
        }
      }
      return buf;
    }
    let crunchCache = null;
    function crunches() {
      if (!crunchCache) crunchCache = { step: [0, 1, 2].map(() => crunchBuffer(0.17, 1400, false)), big: crunchBuffer(0.55, 2600, true) };
      return crunchCache;
    }
    function playBuf(buf, x, level, filters, rate, bus) {
      const s = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate || 1;
      const g = gain(level), p = panner(toPan(x));
      let node = s;
      for (const f of filters || []) { node.connect(f); node = f; }
      node.connect(g); g.connect(p); p.connect(bus || buses.crunch);
      s.start();
      s.onended = () => { try { p.disconnect(); } catch (e) {} };
      return s;
    }
    function footstep(x, level) {
      if (!on('crunch') && !on('engines')) return;
      const c = crunches();
      playBuf(c.step[(Math.random() * 3) | 0], x, (level || 0.4) * 1.5 * rnd(0.8, 1.1), [filt('highpass', 380, 0.7), filt('lowpass', 5200, 0.6)], rnd(0.9, 1.1), prefs.crunch ? buses.crunch : buses.engines);
    }
    function thump(x, size) {
      if (!on('crunch')) return;
      const t = now(), s = size || 1;
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
      const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55 * s, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      const p = panner(toPan(x)); chain(o, g, p, buses.crunch); o.start(t); o.stop(t + 0.32);
      const n = ac.createBufferSource(); n.buffer = noise.brown;
      const nf = filt('lowpass', 320, 0.7), ng = gain(0);
      ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.5 * s, t + 0.005); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      chain(n, nf, ng, p); n.start(t, Math.random() * 3); n.stop(t + 0.25);
    }
    // the snowman tipping over: a soft thud, a heavy crunch, and a powdery whoomph
    function snowmanFall(x) {
      if (!on('crunch')) return;
      thump(x, 1);
      const c = crunches();
      setTimeout(() => playBuf(c.big, x, 0.75, [filt('highpass', 220, 0.7), filt('lowpass', 4200, 0.6)], 0.92), 40);
      const t = now() + 0.03;
      const n = ac.createBufferSource(); n.buffer = noise.pink;
      const f = filt('lowpass', 2600, 0.8); f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(350, t + 0.7);
      const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      const p = panner(toPan(x)); chain(n, f, g, p, buses.crunch); n.start(t, Math.random() * 3); n.stop(t + 0.85);
    }
    // ice: a sharp crack with glassy, inharmonic ringing
    function ring(x, freqs, decay, level, at) {
      const t = now() + (at || 0), p = panner(toPan(x)); p.connect(buses.crunch);
      freqs.forEach((f, i) => {
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * rnd(0.985, 1.015);
        const g = gain(0); const a = level * Math.pow(0.7, i);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + decay * rnd(0.6, 1.2) / (1 + i * 0.35));
        o.connect(g); g.connect(p); o.start(t); o.stop(t + decay * 1.3 + 0.05);
      });
    }
    function crack(x, level, at) {
      const t = now() + (at || 0);
      const n = ac.createBufferSource(); n.buffer = noise.white;
      const f = filt('highpass', 1600, 0.7), g = gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.001); g.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
      const p = panner(toPan(x)); chain(n, f, g, p, buses.crunch); n.start(t, Math.random() * 3); n.stop(t + 0.03);
    }
    function iceSnap(x, len) {
      if (!on('crunch')) return;
      const s = clamp((len || 30) / 50, 0.4, 1.2);
      crack(x, 0.65 * s);
      ring(x, [2150, 3420, 5180, 7900, 9650].map((f) => f / s), 0.22, 0.07 * s);
    }
    function iceShatter(x, size) {
      if (!on('crunch')) return;
      const s = clamp(size || 1, 0.3, 1.5);
      crack(x, 0.4 * s);
      const n = Math.round(8 + 10 * s);
      for (let i = 0; i < n; i++) ring(x + rnd(-0.01, 0.01), [rnd(3000, 9000), rnd(5000, 11000)], rnd(0.04, 0.14), 0.035 * s * rnd(0.5, 1), Math.pow(Math.random(), 1.8) * 0.35);
      footstep(x, 0.3 * s);
    }

    // ---------- the steam train ----------
    // one chuff: a burst of steam through the stack, shaped like a real exhaust beat
    function chuff(x, accent) {
      if (!on('train')) return;
      const t = now(), lvl = accent ? 0.62 : 0.42;
      const n = ac.createBufferSource(); n.buffer = Math.random() < 0.5 ? noise.white : noise.pink;
      const bp = filt('bandpass', rnd(380, 520), 0.85), lp = filt('lowpass', 2400, 0.5);
      const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.012); g.gain.setTargetAtTime(0, t + 0.03, 0.07);
      const p = panner(toPan(x));
      chain(n, bp, lp, g, p, buses.train); n.start(t, Math.random() * 3); n.stop(t + 0.45);
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      const og = gain(0); og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(lvl * 0.45, t + 0.01); og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      chain(o, og, p); o.start(t); o.stop(t + 0.2);
    }
    function clack(x, at, level) {
      const t = now() + at, p = panner(toPan(x)); p.connect(buses.train);
      const n = ac.createBufferSource(); n.buffer = noise.white;
      const f = filt('bandpass', rnd(2100, 2700), 3), g = gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.001); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      chain(n, f, g, p); n.start(t, Math.random() * 3); n.stop(t + 0.05);
      const o = ac.createOscillator(); o.frequency.value = 150; const og = gain(0);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(level * 0.8, t + 0.002); og.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      chain(o, og, p); o.start(t); o.stop(t + 0.08);
    }
    // x: the middle of the train (0..1, may run past the edges), or null when it's gone
    function trainRoll(x, dist) {
      if (x == null || !on('train')) {
        if (roll) { const r = roll; roll = null; set(r.out.gain, 0, 0.5); setTimeout(() => { try { r.out.disconnect(); } catch (e) {} }, 3000); }
        return;
      }
      if (!roll) {
        const out = gain(0), pan = panner(0); chain(out, pan, buses.train);
        const rum = filt('lowpass', 110, 0.8), rumG = gain(0.7); chain(src('brown'), rum, rumG, out);
        const steel = filt('bandpass', 950, 4), steelG = gain(0.05); chain(src('white'), steel, steelG, out);   // wheels singing on the rails
        const hiss = filt('highpass', 3200, 0.6), hissG = gain(0.07); chain(src('white'), hiss, hissG, out);   // steam leaking
        roll = { out, pan };
        lastClackDist = dist || 0;
      }
      const off = x < 0 ? -x : x > 1 ? x - 1 : 0;
      set(roll.out.gain, 0.5 * Math.exp(-off * 2.5), 0.3);
      set(roll.pan.pan, toPan(clamp(x, 0, 1)), 0.2);
      // rail joints every 96 px: "clickety-clack" as each truck of wheels rolls over
      if (dist - lastClackDist >= 96) {
        lastClackDist = dist;
        const lv = 0.16 * Math.exp(-off * 2.5);
        clack(x, 0, lv); clack(x, 0.075, lv * 0.85); clack(x, 0.33, lv * 0.7); clack(x, 0.405, lv * 0.6);
      }
    }
    // a three-chime steam whistle: breathy, with the pitch scooping up as the valve opens
    function whistle(x, kind) {
      if (!on('train')) return;
      const blasts = kind === 'short' ? [[0, 0.5]] : [[0, 1.25], [1.55, 0.5]];
      const chord = [311.1, 392.0, 466.2];   // E-flat major
      const p = panner(toPan(x));
      const echo = ac.createDelay(1); echo.delayTime.value = 0.42;
      const fb = gain(0.28), elp = filt('lowpass', 1700, 0.5);
      p.connect(buses.train); p.connect(echo); echo.connect(elp); elp.connect(fb); fb.connect(echo); elp.connect(buses.train);
      for (const [start, len] of blasts) {
        const t = now() + 0.02 + start;
        for (const f of chord) {
          const o = ac.createOscillator(); o.type = 'triangle';
          o.frequency.setValueAtTime(f * 0.965, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.16);
          o.frequency.setValueAtTime(f, t + len); o.frequency.exponentialRampToValueAtTime(f * 0.95, t + len + 0.3);
          const vib = ac.createOscillator(); vib.frequency.value = rnd(4.6, 5.6); const vd = gain(f * 0.0035); vib.connect(vd); vd.connect(o.frequency);
          const body = filt('bandpass', f, 4);
          const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.14); g.gain.setValueAtTime(0.11, t + len); g.gain.exponentialRampToValueAtTime(0.0008, t + len + 0.35);
          chain(o, body, g, p); o.start(t); o.stop(t + len + 0.4); vib.start(t); vib.stop(t + len + 0.4);
          // breath: noise tuned to each chime
          const n = ac.createBufferSource(); n.buffer = noise.white;
          const nb = filt('bandpass', f * 2, 22), ng = gain(0);
          ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(0.22, t + 0.1); ng.gain.setValueAtTime(0.22, t + len); ng.gain.exponentialRampToValueAtTime(0.001, t + len + 0.3);
          chain(n, nb, ng, p); n.start(t, Math.random() * 3); n.stop(t + len + 0.35);
        }
        // the hiss of the steam itself
        const h = ac.createBufferSource(); h.buffer = noise.white;
        const hf = filt('highpass', 2500, 0.6), hg = gain(0);
        hg.gain.setValueAtTime(0, t); hg.gain.linearRampToValueAtTime(0.05, t + 0.08); hg.gain.setValueAtTime(0.05, t + len); hg.gain.exponentialRampToValueAtTime(0.001, t + len + 0.25);
        chain(h, hf, hg, p); h.start(t, Math.random() * 3); h.stop(t + len + 0.3);
      }
    }

    // a rare snowflake caught: a rising run of glassy chimes
    function twinkle(x) {
      if (!on('crunch')) return;
      const notes = [1568, 1976, 2349, 3136, 3951];
      notes.forEach((f, i) => ring(x, [f, f * 2.76, f * 5.4], 0.9 - i * 0.08, 0.05, i * 0.07));
      ring(x, [6272, 8372], 0.5, 0.02, 0.38);
    }
    // the mail van's horn: a friendly double beep
    function honk(x) {
      if (!on('engines')) return;
      const p = panner(toPan(x)); p.connect(buses.engines);
      [[0, 0.11], [0.17, 0.16]].forEach(([start, len]) => {
        const t = now() + 0.02 + start;
        for (const f of [415, 523]) {
          const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f;
          const lp = filt('lowpass', 1800, 0.8), g = gain(0);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.012); g.gain.setValueAtTime(0.07, t + len); g.gain.exponentialRampToValueAtTime(0.0008, t + len + 0.06);
          chain(o, lp, g, p); o.start(t); o.stop(t + len + 0.08);
        }
      });
    }
    // brakes as the van stops at the mailbox: a soft squeal and a puff of air
    function brakes(x) {
      if (!on('engines')) return;
      const t = now() + 0.01, p = panner(toPan(x)); p.connect(buses.engines);
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(1850, t); o.frequency.linearRampToValueAtTime(1650, t + 0.45);
      const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.5);
      chain(o, g, p); o.start(t); o.stop(t + 0.55);
      const n = ac.createBufferSource(); n.buffer = noise.white;
      const nf = filt('highpass', 1500, 0.6), ng = gain(0);
      ng.gain.setValueAtTime(0, t + 0.35); ng.gain.linearRampToValueAtTime(0.06, t + 0.4); ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.75);
      chain(n, nf, ng, p); n.start(t + 0.35, Math.random() * 2); n.stop(t + 0.8);
    }
    return { twinkle, setPrefs, setWind, vehicles, footstep, thump, snowmanFall, iceSnap, iceShatter, chuff, trainRoll, whistle, honk, brakes, context: () => ac, _ensure: ensure, _gust: gustTick };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SnowAmbience = api;
})(typeof window !== 'undefined' ? window : this);
