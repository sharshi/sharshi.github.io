/* Sound: everything is synthesised with Web Audio, no files. */
(function () {
  let ac, master, musicBus, sfx, noiseBuf, timer, step = 0, next = 0, tempo = 1, layers = 1, lastFlip = 0, unlock;
  const LOUD = 2.3;
  const S = {
    muted: false,
    /** Call from a tap or key press. Safe to call as often as you like. */
    init(ctx) {
      if (!ac) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C && !ctx) return;
        try { ac = ctx || new C(); } catch { return; }
        const lim = ac.createDynamicsCompressor();
        lim.threshold.value = -14; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .12; 
        const soft = ac.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 1.6) * .96; soft.curve = cv;   // never clips
        lim.connect(soft).connect(ac.destination);
        master = ac.createGain(); master.gain.value = S.muted ? 0 : LOUD; master.connect(lim);
        musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
        sfx = ac.createGain(); sfx.gain.value = 1; sfx.connect(master);
        const echo = ac.createDelay(.5), fb = ac.createGain(), wet = ac.createGain();       // a little room
        echo.delayTime.value = .13; fb.gain.value = .28; wet.gain.value = .16; sfx.connect(echo); musicBus.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(master);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx) return;
      // iPhones mute Web Audio with the ringer switch unless the page counts as media playback.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older browser */ }
      if (!unlock) {
        const n = 2205, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
        w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 22050, true); v.setUint32(28, 22050, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
        unlock = new Audio('data:audio/wav;base64,' + btoa(String.fromCharCode(...b))); unlock.loop = true; unlock.setAttribute('playsinline', '');
      }
      if (!S.muted && !S.held && unlock.paused) unlock.play().catch(() => {});
      if (ac.state !== 'running' && !S.held) ac.resume().catch(() => {});
    },
    state: () => ac ? ac.state : 'none',
    mute(m) { S.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : LOUD, ac.currentTime, .02); if (unlock) m ? unlock.pause() : unlock.play().catch(() => {}); },
    suspend(on) { S.held = on; if (!ac) return; if (on) { ac.suspend(); unlock?.pause(); } else S.init(); }
  };
  // Phones suspend audio on calls, tab switches and locks: any touch wakes it.
  for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, () => S.init(), { capture: true, passive: true });

  function tone(f, t, dur, vol, type = 'triangle', to, bus, atk = .005) {
    if (!ac) return; const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(bus || sfx); o.start(t); o.stop(t + dur + .02);
  }
  function noise(t, dur, vol, freq, q = 1, type = 'bandpass', bus, to) {
    if (!ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(bus || sfx); s.start(t, Math.random() * .4); s.stop(t + dur + .02);
  }
  const now = () => ac ? ac.currentTime : 0, r = (a, b) => a + Math.random() * (b - a);
  S.flip = () => { if (!ac || now() - lastFlip < .03) return; lastFlip = now(); noise(now(), .035, .5, r(2200, 3000), 1.5); tone(r(900, 1200), now(), .02, .08, 'square'); };
  S.step = () => { noise(now(), .06, .3, r(300, 520), 1.2); tone(r(130, 170), now(), .06, .16, 'sine', 80); };
  S.toss = () => noise(now(), .2, .5, 1800, .8, 'bandpass', 0, 5200);
  S.clink = () => { const t = now(); [2100, 3170, 4480, 2640].forEach((f, i) => tone(f, t + i * .035, .35, .2, 'sine')); };
  S.no = () => { const t = now(); tone(196, t, .1, .16, 'square', 150); tone(150, t + .11, .16, .16, 'square', 110); };
  S.check = () => { const t = now(); [659, 831, 988, 1319].forEach((f, i) => { tone(f, t + i * .065, .5, .22, 'sine'); tone(f * 2, t + i * .065, .25, .08, 'sine'); }); };
  S.wave = () => { const t = now(); [330, 415, 494, 659, 831, 988, 1319].forEach((f, i) => { tone(f, t + i * .07, .5, .2); tone(f * 2, t + i * .07, .3, .08, 'sine'); }); };
  S.dash = () => { noise(now(), .4, .6, 500, .7, 'bandpass', 0, 3000); tone(220, now(), .3, .16, 'sawtooth', 720); };
  S.hush = () => { const t = now(); noise(t, .5, .25, 5200, .8); [196, 247, 294, 392].forEach(f => tone(f, t, 2.8, .13, 'sine', 0, 0, .3)); };
  S.door = () => { noise(now(), .3, .7, 260, .8); tone(95, now(), .25, .5, 'sine', 50); };
  S.leap = () => { noise(now(), .5, .35, 400, .9, 'bandpass', 0, 2600); tone(240, now(), .42, .14, 'sine', 760); };
  S.boing = () => { const t = now(); tone(180, t, .16, .4, 'sine', 620); tone(620, t + .14, .22, .3, 'sine', 340); };
  S.land = () => { const t = now(); tone(150, t, .2, .6, 'sine', 45); noise(t, .16, .6, 700, .6, 'lowpass'); noise(t + .02, .22, .35, 1500, 2.5, 'bandpass', 0, 420); };
  S.klop = big => { const t = now(); tone(big ? 190 : 240, t, .16, .9, 'triangle', 70); noise(t, .07, .9, 1200, 1); if (big) { tone(82, t, .6, .8, 'sine', 36); noise(t, .35, .5, 420, .6, 'lowpass'); } };
  S.caught = () => { const t = now(); [659, 622, 587, 554, 494, 415].forEach((f, i) => tone(f, t + i * .075, .22, .24, 'sawtooth')); noise(t, .5, .4, 3000, .7, 'bandpass', 0, 300); };
  S.slam = () => { const t = now(); tone(110, t, .6, 1, 'sine', 34); noise(t, .28, .9, 340, .6, 'lowpass'); [880, 1320, 2217].forEach(f => tone(f, t, 1.6, .12, 'sine')); };
  S.scrape = () => { const t = now(); noise(t, .12, .22, r(2600, 4200), 3, 'bandpass', 0, 1800); };
  S.flash = () => { const t = now(); noise(t, .9, .35, 900, .5, 'bandpass', 0, 7000); [659, 831, 988, 1319, 1661].forEach(f => tone(f, t + .05, 1.5, .1, 'sine')); };
  S.ooh = () => { const t = now(); for (let i = 0; i < 6; i++) { const f = r(150, 260); vowel(f, t + r(0, .09), r(.3, .5), .16, 480, f * 1.2); } };
  function vowel(f, t, dur, vol, formant, to) {
    if (!ac) return; const o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(to || f, t + dur);
    b.type = 'bandpass'; b.frequency.value = formant; b.Q.value = 3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 2, t + .02); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(b).connect(g).connect(sfx); o.start(t); o.stop(t + dur + .02);
  }
  /** Toy mumbling, a few syllables per bubble, pitched per speaker. */
  S.talk = (pitch, len) => { let t = now(); const n = Math.min(7, Math.max(2, Math.round(len / 4))); for (let i = 0; i < n; i++) { const d = r(.055, .1); vowel(pitch * r(.88, 1.2), t, d, .3, r(500, 1500), pitch * r(.85, 1.2)); t += d + .015; } };

  // Chase music: a pumping bass pulse under a freygish tune (E F G# A B C D).
  const E2 = 82.41, sc = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16];
  const tune = [4, -1, 5, 4, 2, -1, 1, 2, 3, -1, 2, 1, 0, -1, -1, -1, 4, -1, 5, 6, 7, -1, 6, 5, 4, 5, 4, 2, 1, -1, 0, -1,
    7, -1, 7, 8, 7, 6, 5, -1, 6, -1, 5, 4, 5, -1, -1, -1, 4, 5, 4, 3, 2, 3, 2, 1, 2, 1, 0, 1, 0, -1, 0, -1];
  const root = [0, 0, 5, 0, 0, 5, 1, 0, 5, 5, 0, 0, 5, 0, 1, 0];
  function sched(until) {
    if (!ac || (!until && ac.state !== 'running')) return;
    if (next < now()) next = now() + .05;
    while (next < (until || now() + .18)) {
      const e = .155 / tempo, i = step % 64, n = tune[i], t = next, b = E2 * 2 ** (root[i >> 2] / 12), M = musicBus;
      tone(b * (i % 4 === 2 ? 1.5 : 1), t, e * .95, i % 2 ? .26 : .42, 'triangle', 0, M); tone(b * 2, t, .07, .12, 'square', 0, M);
      if (i % 4 === 0) { tone(150, t, .14, .5, 'sine', 42, M); }
      if (i % 4 === 2) for (const k of [4, 5.04, 6]) tone(b * k, t, .1, .085, 'square', 0, M);
      noise(t, .03, i % 2 ? .12 : .22, 8000, 1, 'highpass', M); if (layers > 1 && i % 8 === 4) noise(t, .12, .4, 1900, .7, 'bandpass', M);
      if (n >= 0) { const f = E2 * 4 * 2 ** (sc[n] / 12); tone(f * .97, t, e * 1.5, .17, 'sawtooth', f, lead()); if (layers > 2) tone(f * 2, t, e, .05, 'square', 0, M); }
      next += e; step++;
    }
  }
  let leadBus; function lead() { if (!leadBus) { leadBus = ac.createBiquadFilter(); leadBus.type = 'lowpass'; leadBus.frequency.value = 1900; leadBus.Q.value = 2; leadBus.connect(musicBus); } return leadBus; }
  let mv = -1;
  S.music = (vol, k = 1, l = 1) => {
    tempo = k; layers = l; if (!ac) return; if (Math.abs(vol - mv) > .004) { mv = vol; musicBus.gain.setTargetAtTime(vol, now(), .1); }
    if (!timer) timer = setInterval(sched, 40);
  };
  S.rewind = () => { step = 0; };
  /** Test hook: draw n seconds of music offline and return its loudness. */
  S.measure = async n => { const c = new OfflineAudioContext(1, 44100 * n, 44100); S.init(c); musicBus.gain.value = .6; sched(n); const d = (await c.startRendering()).getChannelData(0); let p = 0, q = 0; for (const v of d) { p = Math.max(p, Math.abs(v)); q += v * v; } return { peak: 20 * Math.log10(p), rms: 10 * Math.log10(q / d.length) }; };
  window.Sound = S;
})();
