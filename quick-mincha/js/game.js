/* Just a Quick Mincha: game loop, meshulachim, camera, bubbles and endings. */
(function () {
  const T = THREE, { ROOM, BIMAH, rand, pick } = Models, PI = Math.PI;
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  const touchy = matchMedia('(pointer: coarse)').matches, buzz = p => { try { navigator.vibrate?.(p); } catch { /* unsupported */ } };
  const SAVE = 'quickMincha_save';
  let save = { best: 0, muted: false, runs: 0 };
  try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch { /* private mode */ }
  const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* private mode */ } };

  // ---------- tuning ----------
  const RUN = 3.95, REACH = 3.1, SHUCKLE = 3, RECHARGE = 9;
  const LEAP = { far: 3.7, time: .52, high: 1.35, rest: 1.7, skip: .38 };      // the fling: distance, air time, height, recharge, running start on landing
  const KINDS = {
    pushka: { name: 'PUSHKA GUY!', speed: 2.2, price: 1, color: '#f2ac1d', width: .48, hail: ['Tzedakah!', 'A little something?', 'Even a dollar!'], prop: () => Models.pushka(1), scale: 1.12 },
    letter: { name: 'LETTER GUY!', speed: 2.45, price: 2, color: '#d92f3f', width: .46, gaps: 2, hail: ['Just read the letter!', 'It’s laminated!', 'Signed by everyone!'], prop: Models.letterProp, scale: 1.12 },
    tap: { name: 'TAP TO PAY!', speed: 2.15, price: Infinity, color: '#12b4cc', width: .64, hail: ['Tap here!', 'No cash? No problem!', 'It takes Apple Pay!'], prop: Models.tabletProp, scale: 1.12 },
    committee: { name: 'THE COMMITTEE!', speed: 1.95, price: Infinity, color: '#2c49c8', width: .78, hail: ['About the new wing…', 'We saved you a wall!', 'Naming rights!'], prop: Models.blueprintProp, scale: 1.24 }
  };
  const RIBBONS = { pushka: ['#f2ac1d', '#ef6f2e', '#e8559a', '#8f45c7'], letter: ['#d92f3f', '#c22b86'], tap: ['#12b4cc', '#19b089'], committee: ['#2c49c8', '#5a35b5'] };
  const WAVES = [['pushka', 'pushka'], ['letter'], ['tap'], ['committee', 'committee']];
  const RUMORS = ['He’s a gevir!', 'He owns Brooklyn!', 'I heard diamonds!', 'His uncle is in real estate!', 'He bought the whole kiddush!',
    'He flies private!', 'Nursing homes!', 'That’s a $4,000 hat!', 'He’s dressed down on purpose!', 'He owns the parking lot!', 'Two dishwashers. Each!'];
  const STEPS = [
    { id: 'siddur', label: 'Siddur', call: 'GRAB A SIDDUR', dwell: 0, at: [[-2.1, -2.3], [2.1, -2.3], [-2.1, 1.2], [2.1, 1.2]], hint: 'Grab a siddur' },
    { id: 'ashrei', label: 'Ashrei', call: 'ASHREI!', dwell: .7, at: [[2.1, 0], [-2.1, 0], [2.1, 3.1]], hint: 'Stand in the ring for Ashrei' },
    { id: 'kaddish', label: 'Kaddish', call: 'KADDISH!', dwell: 1.1, at: [[-2.1, 3.2], [0, 4], [-2.2, 1]], hint: 'Answer Kaddish' },
    { id: 'shemoneh', label: 'Shemoneh Esrei', call: 'SHEMONEH ESREI', dwell: SHUCKLE, at: [[0, -1.2], [1.4, -2.2], [-1.4, -2.2]], hint: 'In the ring, hold Shuckle until you finish' },
    { id: 'aleinu', label: 'Aleinu', call: 'ALEINU!', dwell: .9, at: [[2.2, 3.2], [-2.2, -4.2], [2.2, -4.2]], hint: 'Make it to Aleinu' }
  ];
  const DOOR_STEP = { id: 'door', label: 'Run!', call: 'THE DOOR! RUN!', dwell: 0, at: [[0, -5.2]], hint: 'The door is open. Run!' };

  // ---------- scene ----------
  let gl;
  try { gl = new T.WebGLRenderer({ canvas: $('stage'), antialias: true, powerPreference: 'high-performance' }); }
  catch { document.querySelector('#title p').textContent = 'This game needs WebGL, which this browser has turned off.'; $('play').hidden = true; return; }
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.02;
  const scene = new T.Scene(); scene.background = new T.Color('#cfc9c1');
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .3;
  Models.mat.brass.envMap = scene.environment; Models.mat.brass.envMapIntensity = 1.25;
  scene.add(new T.HemisphereLight('#fff8ee', '#a39482', .55));
  const sun = new T.DirectionalLight('#fff6ea', 2.8); sun.position.set(-6.5, 13, 1.5); sun.target.position.set(0, 0, .3);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(touchy ? 1024 : 2048); sun.shadow.radius = touchy ? 3 : 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
  Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 8.5, bottom: -8.5, near: 1, far: 30 }); scene.add(sun, sun.target);
  const cam = new T.PerspectiveCamera(27, 1, .5, 90);

  let room, ring, player, meter, chasers = [], fx = [];
  const G = window.QuickMincha = { state: 'boot', t: 0, over: 0 };

  // ---------- camera ----------
  const PITCH = 52 * PI / 180, dir = new T.Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
  const wide = { p: new T.Vector3(), l: new T.Vector3() }, now = { p: new T.Vector3(), l: new T.Vector3() }, want = { p: new T.Vector3(), l: new T.Vector3() };
  let roll = 0, rollTo = 0, quality = touchy ? 1.75 : 2, slow = 0, shake = 0, camRate = 3, frameKick = 0;
  function resize() {
    const w = innerWidth, h = innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio || 1, quality)); gl.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    // Pull back until the board, the side pews and the bottom benches all fit.
    const top = new T.Vector3(0, 5.75, ROOM.wall + .3), bot = new T.Vector3(0, .5, 7.1), sideF = new T.Vector3(3.95, 1.2, 4), sideB = new T.Vector3(2.9, 4.4, ROOM.wall);
    const v = new T.Vector3(), nd = q => v.copy(q).project(cam), floorY = w / h < .62 ? -.8 : -.93;
    for (let d = 14; d < 70; d += .5) {
      let a = -8, b = 10;
      for (let i = 0; i < 18; i++) {
        const z = (a + b) / 2; wide.l.set(0, 0, z); cam.position.copy(dir).multiplyScalar(d).add(wide.l); cam.lookAt(wide.l); cam.updateMatrixWorld();
        if (nd(top).y > .975) b = z; else a = z;
      }
      if (nd(bot).y > floorY && nd(sideF).x < .97 && nd(sideB).x < .97) break;
    }
    wide.p.copy(cam.position);
  }
  const closeOn = (o, d, up = .95, pitch = 34, yaw = 0) => {
    const a = pitch * PI / 180; want.l.set(o.x, up, o.z);
    want.p.set(o.x + Math.sin(yaw) * Math.cos(a) * d, up + Math.sin(a) * d, o.z + Math.cos(yaw) * Math.cos(a) * d);
  };
  /** Start page only: higher up, and slid toward the bimah so the laps clear the instructions. */
  const lobby = () => {
    if (cam.aspect >= 1.25) { G.boardZ = 0; return goWide(); }                    // wide screens have room beside the pews
    const d = wide.p.distanceTo(wide.l) * .97, a = 1.13; G.boardZ = 1.9; want.l.set(0, 0, wide.l.z + G.boardZ); want.p.set(0, Math.sin(a) * d, want.l.z + Math.cos(a) * d);
  };
  const goWide = () => { want.p.copy(wide.p); want.l.copy(wide.l); };
  const tight = () => clamp(.8 / cam.aspect, 1, 1.75);
  function moveCam(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt * camRate); now.p.lerp(want.p, k); now.l.lerp(want.l, k);
    cam.position.copy(now.p); cam.lookAt(now.l); roll += (rollTo - roll) * (1 - Math.exp(-dt * 5)); if (roll) cam.rotateZ(roll);
    if (shake > 0) { shake -= dt; if (!calm) { cam.position.x += Math.sin(G.t * 71) * shake * .22; cam.position.y += Math.cos(G.t * 83) * shake * .22; } }
    cam.updateMatrixWorld();
  }

  // ---------- speech bubbles ----------
  const layer = $('bubbles'), bubs = [];
  function say(who, text, dur = 1.8, high = 1.95) {
    let b = bubs.find(q => q.who === who);
    if (b) { b.el.remove(); bubs.splice(bubs.indexOf(b), 1); }
    const el = document.createElement('div'), i = document.createElement('div');
    el.className = 'bub'; i.textContent = text; el.append(i); layer.append(el);
    bubs.push(b = { who, el, i, t: dur, high, w: i.offsetWidth, h: i.offsetHeight }); if (G.state !== 'title') Sound.talk(who.voice || 150, text.length); return b;
  }
  const bp = new T.Vector3();
  function placeBubbles(dt) {
    const boxes = [];
    for (let n = bubs.length - 1; n >= 0; n--) {
      const b = bubs[n]; b.t -= dt;
      if (b.t < 0) { b.el.classList.add('out'); if (b.t < -.16) { b.el.remove(); bubs.splice(n, 1); } continue; }
      bp.copy(b.who.root.position); bp.y += b.high * b.who.root.scale.y; bp.project(cam);
      const x = (bp.x + 1) / 2 * innerWidth; let y = Math.max(G.boardTo ? innerHeight * (.36 + .08 * n) : b.h + 14, (1 - bp.y) / 2 * innerHeight);
      const off = clamp(-24, 8 - x, innerWidth - 8 - b.w - x);
      for (const o of boxes) if (x + off < o.r && x + off + b.w > o.l && y - b.h - 9 < o.b && y > o.t) y = o.t - 8 - b.h > 0 ? o.t - 4 : o.b + b.h + 14;      // stack instead of overlapping
      boxes.push({ l: x + off, r: x + off + b.w, t: y - b.h - 9, b: y });
      b.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      if (Math.abs(off - (b.off ?? 1e4)) > 1) { b.off = off; b.i.style.left = off + 'px'; b.i.style.setProperty('--tail', clamp(-off - 5, 12, b.w - 22) + 'px'); }
    }
  }
  const clearBubbles = () => { bubs.forEach(b => b.el.remove()); bubs.length = 0; };

  // ---------- board ----------
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  let call = '', callT = 0;
  function shout(s, t = 1.7) { call = s; callT = t; room.flap.set('low', s); }
  function board(dt) {
    if (callT > 0) { callT -= dt; if (callT <= 0 && G.state === 'play') room.flap.set('low', G.step ? G.step.label.toUpperCase() : ''); }
    room.bulbM.emissiveIntensity = callT > 0 ? .6 + (Math.sin(G.t * 16) > 0 ? 1.5 : 0) : .75;
    room.flap.update(dt);
  }
  function setWorth(v) {
    const old = G.worth; G.worth = Math.min(9999000, Math.max(18000, Math.round(v / 900) * 900)); room.flap.set('top', money(G.worth));
    if (G.state !== 'play') return;
    for (const m of [180000, 720000, 1800000]) if (old < m && G.worth >= m) {
      say(pick(room.people), m < 1e6 ? 'He’s giving a wing!' : 'He IS the wing!', 2.2, 1.55); if (chasers.length < 9) later(.8, () => arrive('pushka'));
    }
  }
  function rumor(k) { setWorth(G.worth * k); const p = pick(room.people); p.hop = 1; p.raise = 2; cheer(3, true); say(p, pick(RUMORS), 2, 1.55); }

  const timers = []; const later = (t, f) => timers.push({ t, f });

  // ---------- little effects ----------
  function pop(mesh, p, o) { mesh.position.copy(p); scene.add(mesh); fx.push(Object.assign({ m: mesh, t: 0, life: 1 }, o)); }
  function hearts(p, n = 5) {
    for (let i = 0; i < n; i++) {
      const h = Models.heart(), s = rand(.13, .24); h.scale.setScalar(.01);
      pop(h, new T.Vector3(p.x + rand(-.45, .45), 1.75 + rand(0, .3), p.z + rand(-.2, .4)), {
        life: rand(1, 1.6), step(e) { const q = e.t / e.life; e.m.position.y += e.dt * .75; e.m.position.x += Math.sin(e.t * 5 + i) * e.dt * .3; e.m.scale.setScalar(s * Math.min(1, e.t * 7) * (q > .75 ? (1 - q) * 4 : 1)); e.m.rotation.y = Math.sin(e.t * 4 + i) * .5; }
      });
    }
  }
  function throwBill(to) {
    const a = player.root.position.clone().setY(1.05), m = Models.bill(); m.scale.setScalar(1.25);
    pop(m, a, {
      life: .42, step(e) {
        const q = Math.min(1, e.t / e.life), b = to.root.position; e.m.position.set(a.x + (b.x - a.x) * q, 1.05 + Math.sin(q * PI) * 1.1 - q * .15, a.z + (b.z - a.z) * q); e.m.rotation.set(e.t * 9, e.t * 13, e.t * 5);
      }, done() { paid(to); }
    });
    for (let i = 0; i < 2; i++) {               // loose singles flutter down and join the carpet
      const f = Models.bill(), vx = rand(-1.3, 1.3), vz = rand(-1.3, 1.3);
      pop(f, a.clone(), {
        life: 1.7, vy: 2.6, step(e) { e.vy -= e.dt * 5.5; e.vy = Math.max(e.vy, -.95); e.m.position.x += vx * e.dt; e.m.position.z += vz * e.dt; e.m.position.y = Math.max(.03, e.m.position.y + e.vy * e.dt); e.m.rotation.set(Math.sin(e.t * 6) * .9 - PI / 2, Math.sin(e.t * 5) * .6, e.t * 3); }
      });
      if (i) fx[fx.length - 1].done = function () { Carpet.bill(this.m.position.x, this.m.position.z, rand(0, 3)); };
    }
  }
  // paint-like drops: one instanced mesh, each lands as a dot on the carpet
  const DROPS = 260, dropM = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ roughness: .3 }), DROPS), drops = Array.from({ length: DROPS }, () => ({ t: 0 })), M4 = new T.Matrix4(), dc = new T.Color(); let dropI = 0;
  dropM.frustumCulled = false; dropM.castShadow = true; for (let i = 0; i < DROPS; i++) { dropM.setMatrixAt(i, M4.makeScale(0, 0, 0)); dropM.setColorAt(i, dc.set('#fff')); } scene.add(dropM);
  function burst(x, y, z, color, n, pow = 1, up = 1) {
    for (let i = 0; i < n; i++) {
      const d = drops[dropI], a = rand(0, 6.283), v = rand(.6, 2.9) * pow; Object.assign(d, { t: 1, x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(2.2, 5) * up, r: rand(.028, .075), color });
      dropM.setColorAt(dropI, dc.set(color)); dropI = (dropI + 1) % DROPS;
    }
    dropM.instanceColor.needsUpdate = true;
  }
  let wet = true;
  function stepDrops(dt) {
    const live = drops.some(d => d.t); if (!live && !wet) return; wet = live;
    drops.forEach((d, i) => {
      if (!d.t) return; d.vy -= 11 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < .02) { d.t = 0; M4.makeScale(0, 0, 0); if (Math.abs(d.x) < 3.5 && Math.abs(d.z) < 6) { Carpet.dot(d.x, d.z, d.color, d.r * 1.25); if (Math.random() < .3) Brass.mark('nick', d.x, d.z, d.r); } } else { const s = 1 + Math.min(1, Math.abs(d.vy) * .12); M4.makeScale(d.r, d.r * s, d.r).setPosition(d.x, d.y, d.z); }
      dropM.setMatrixAt(i, M4);
    }); dropM.instanceMatrix.needsUpdate = true;
  }

  // Leaps: a ballistic arc with somersaults, ending in a squashy, splattering landing.
  function leap(c, x, z, o = {}) { const p = c.root.position; c.air = Object.assign({ t: 0, d: .8, h: 2.1, spin: 1, x0: p.x, z0: p.z, x, z }, o); c.sv += 5; Sound.leap(); }
  function flying(c, dt) {
    const a = c.air; if (!a) return false; a.t += dt; const q = Math.min(1, a.t / a.d), p = c.root.position, e = q < .5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2, ang = a.style === 'dive' ? Math.sin(q * PI) * 1.3 : a.style === 'twirl' ? Math.sin(q * PI) * .45 : a.spin * 2 * PI * (e * .5 + q * .5);
    p.x = a.x0 + (a.x - a.x0) * q; p.z = a.z0 + (a.z - a.z0) * q; p.y = 4 * a.h * q * (1 - q);
    c.t += dt * 16; springs(c, dt); face(c, a.yaw ?? Math.atan2(a.x - a.x0, a.z - a.z0), dt, 16); limbs(c, dt, a.style === 'dive' ? 'dive' : a.style === 'twirl' ? 'greet' : 'fly', 0, 0); c.body.rotation.y = a.style === 'twirl' ? 4 * PI * e : 0; c.body.rotation.z = 0;
    c.body.rotation.x = ang; c.body.position.set(0, .85 - .85 * Math.cos(ang), -.85 * Math.sin(ang)); c.head.rotation.x = -.2;
    if (q >= 1) {
      c.air = null; p.y = 0; c.body.rotation.x = .25; c.body.rotation.y = 0; c.body.position.set(0, 0, 0); c.sv = -9; c.hatV = 3.4; Sound.land(); if (!a.soft) { shake = Math.max(shake, .16); const k = c.ribbonColor || '#f2ac1d'; Carpet.splat(p.x, p.z, k, .42); burst(p.x, .15, p.z, k, 16, 1.1); } if (a.done) a.done();
    }
    return true;
  }
  function stepFx(dt) {
    stepDrops(dt);
    for (let i = fx.length - 1; i >= 0; i--) {
      const e = fx[i]; e.t += dt; e.dt = dt; e.step(e);
      if (e.t >= e.life) { scene.remove(e.m); fx.splice(i, 1); if (e.done) e.done(); }
    }
  }

  // ---------- posing ----------
  /** Squash and stretch, plus a hat that is always half a beat late. */
  function springs(c, dt) {
    c.sv += (-c.sq * 330 - c.sv * 15) * dt; c.sq = clamp(c.sq + c.sv * dt, -.42, .4); c.body.scale.set(1 - c.sq * .6, 1 + c.sq, 1 - c.sq * .6);
    c.hatV = (c.hatV || 0) - (c.hatY || 0) * 210 * dt - 9 * dt; c.hatV *= 1 - 7 * dt; c.hatY = (c.hatY || 0) + c.hatV * dt; if (c.hatY < 0) { c.hatY = 0; if (c.hatV < 0) c.hatV *= -.3; } c.hat.position.y = c.hatY; c.hat.rotation.z = Math.sin(c.t * .5) * c.hatY * 1.4; c.hat.rotation.x = -c.hatY * .9;
  }
  function limbs(c, dt, mode, run, s) {
    const L = (o, k, v, r = 20) => { o[k] += (v - o[k]) * (1 - Math.exp(-dt * r)); }, cs = Math.cos(c.t);
    for (const i of [0, 1]) {
      const side = i ? 1 : -1, g = c.legs[i], sw = side * s;                       // big strides, heel kicking up behind
      let hip = -sw * 1.15 * run - .12 * run, knee = run * (.35 + 1.25 * Math.max(0, side * cs)), spread = 0;
      if (mode === 'fly') { hip = -.9 + side * .5; knee = 1.5; spread = side * .3; } else if (mode === 'dive') { hip = .25 + side * .35; knee = .35 + side * .3; spread = side * .16; } else if (mode === 'greet' || mode === 'cheer') { hip = 0; knee = 0; spread = side * .1; }
      L(g.rotation, 'x', hip, 30); L(g.low.rotation, 'x', knee, 30); L(g.rotation, 'z', spread);
      const a = c.arms[i]; let x = sw * 1.25 * run, z = side * (.25 + run * .35), el = -.25 - run * 1.25;
      if (mode === 'pray') { x = -.75; z = side * -.12; el = -1; }
      else if (mode === 'greet') { x = -.35; z = side * (1.95 + Math.sin(c.t * 2) * .1); el = -.45; }
      else if (mode === 'cheer') { x = -.2; z = side * (2.5 + Math.sin(c.t * 4 + i * 2) * .35); el = 0; }
      else if (mode === 'wave') { x = i ? -.1 : 0; z = i ? 2.5 + Math.sin(c.t * 5) * .42 : -.3; el = 0; }
      else if (mode === 'dive') { x = i ? -2.9 : -.4; z = side * (i ? .12 : 1.5); el = -.1; }
      else if (mode === 'fly') { x = -.3; z = side * (2 + Math.sin(c.t + i) * .5); el = -.3; }
      else if (mode === 'shock' || mode === 'panic') { x = -.25 + s * .2; z = side * (2.25 + Math.sin(G.t * 24 + i * 2) * .3); el = -.35; }
      if (c.holding && mode !== 'cheer' && mode !== 'fly' && !(mode === 'wave' && i)) { x = -.72 + s * .06 * run; z = side * -.06; el = -.62; }
      else if (c.siddurOn && i === 0 && mode !== 'greet' && mode !== 'cheer') { x = -.6; z = -.02; el = -.7; }
      L(a.rotation, 'x', x); L(a.rotation, 'z', z); L(a.low.rotation, 'x', el);
    }
  }
  function pose(c, dt, speed, mode) {
    const o = c.t; c.t += dt * (speed > .1 ? 4 + speed * 3 : 2.2);
    const run = clamp(speed / 2.6, 0, 1.2), s = Math.sin(c.t), L = (q, k, v, r = 14) => { q[k] += (v - q[k]) * (1 - Math.exp(-dt * r)); };
    if (run > .15 && Math.floor(o / PI + .5) !== Math.floor(c.t / PI + .5)) { c.sv -= 1.7 * run; c.hatV = (c.hatV || 0) + .75 * run; if (c.ribbonColor && Math.random() < .55 && c.root.position.z > ROOM.zMin) burst(c.root.position.x, .08, c.root.position.z, c.ribbonColor, 1, .55, .6); }
    springs(c, dt); limbs(c, dt, mode, run, s);
    const bounce = mode === 'cheer' || mode === 'wave' ? Math.abs(Math.sin(c.t * 2.4)) * (mode === 'wave' ? .1 : .26) : Math.abs(Math.cos(c.t)) * .21 * run; c.body.position.set(0, bounce, 0);
    const turn = wrapA((c.yaw || 0) - (c.py ?? c.yaw ?? 0)) / Math.max(dt, .001); c.py = c.yaw || 0; L(c, 'lean', clamp(turn * .07, -.42, .42) * Math.min(1, run * 2), 9);
    L(c.body.rotation, 'x', mode === 'pray' ? .08 + Math.sin(G.t * 7.5) * .34 : mode === 'greet' ? -.12 : run * .34, 18);
    L(c.body.rotation, 'z', -c.lean + (run > .1 ? s * .1 : Math.sin(c.t * .8) * .03), 20);
    c.head.rotation.z = run > .1 ? -s * .09 : Math.sin(c.t * (mode === 'greet' ? 1.6 : .7)) * (mode === 'greet' ? .13 : .04);
  }
  /** Turn the body, and cheat the head toward the camera so faces stay readable. */
  function face(c, yaw, dt, rate = 11) {
    c.yaw = (c.yaw || 0) + wrapA(yaw - (c.yaw || 0)) * (1 - Math.exp(-dt * rate)); c.root.rotation.y = c.yaw;
    const y = wrapA(c.yaw), off = clamp((Math.abs(y) > 2.75 ? 0 : -y * .62) + (c.glance || 0), -1.15, 1.15), k = 1 - Math.exp(-dt * 9);
    c.head.rotation.y += (off - c.head.rotation.y) * k;
    c.head.rotation.x += (-.52 * Math.max(0, Math.cos(y + off)) - clamp(c.body.rotation.x, -.4, .5) * .7 - c.head.rotation.x) * k;
  }

  // ---------- people ----------
  // Everyone is built before the doors ever open; arrivals just borrow one.
  const STOCK = { pushka: 6, letter: 2, tap: 2, committee: 2 }, bench = { pushka: [], letter: [], tap: [], committee: [] };
  function makeMeshulach(kind) {
    const c = bench[kind].pop() || buildMeshulach(kind), K = c.K, p = c.root.position; p.set(0, 0, 0); c.body.rotation.set(0, 0, 0); c.body.position.set(0, 0, 0); c.head.rotation.set(0, 0, 0);
    Object.assign(c, { state: 'enter', st: 0, vx: 0, vz: 0, cash: 0, hail: rand(.5, 2), near: 0, slot: 0, drift: rand(-1, 1), speedK: rand(.94, 1.07), air: null, yaw: 0, py: 0, glance: 0, sq: 0, sv: 0, hatY: 0, hatV: 0, holding: true, sprung: false });
    const n = G.ribbonN = (G.ribbonN || 0) + 1, cols = RIBBONS[kind]; c.ribbonColor = cols[n % cols.length]; c.ribbon = new Carpet.Ribbon(c.ribbonColor, K.width, K.gaps);
    c.setFace('eager'); c.root.visible = true; if (c.root.parent !== scene) scene.add(c.root); chasers.push(c); return c;
  }
  function buildMeshulach(kind) {
    const K = KINDS[kind], grey = kind === 'committee';
    const c = Models.person({ hat: kind !== 'committee', beard: grey || Math.random() < .3, hair: grey ? pick(['#d9d6cf', '#8a8580']) : undefined, suit: grey ? pick(['#26334f', '#3b3f49']) : undefined, tie: grey ? '#b08a2c' : undefined, long: !grey, glasses: Math.random() < .25 });
    const p = K.prop(); p.rotation.x = kind === 'pushka' ? 0 : -.42; if (kind === 'pushka') p.position.y = -.16; c.hold.add(p); c.prop = p; c.holding = true;
    c.root.scale.setScalar(K.scale); c.kind = kind; c.K = K; p.traverse(m => { m.castShadow = false; }); return c;
  }
  /** New arrivals burst through the doors in a somersault. */
  function arrive(kind, x, z) {
    const c = makeMeshulach(kind), n = chasers.length; c.root.position.set(rand(-.4, .4), 0, ROOM.wall - .4); room.open = 1.25; Sound.door();
    x ??= rand(-2.3, 2.3); z ??= rand(-4, -3); if (G.state === 'play') shout(KINDS[kind].name, 1.5);
    leap(c, x, z, { d: .9, h: kind === 'committee' ? 1.5 : rand(2, 2.6), spin: kind === 'committee' ? 1 : n % 3 === 2 ? 2 : 1, yaw: 0, done() { if (c.state === 'enter') { c.state = player.mode === 'pray' ? 'wait' : 'stun'; c.st = .55; c.slot = rand(-1.3, 1.3); } say(c, c.K.hail[0], 1.6); cheer(2); } });
    return c;
  }
  /** Regulars pop up out of their seats, paddles in the air. */
  function cheer(n, ooh) { for (let i = 0; i < n; i++) { const p = pick(room.people); p.hop = 1; p.raise = rand(1.1, 2.1); } if (ooh) Sound.ooh(); }
  function removeAll() { drops.forEach(d => { d.y = -1; d.x = 99; }); chasers.forEach(c => { c.root.visible = false; bench[c.kind].push(c); }); chasers = []; fx.forEach(e => scene.remove(e.m)); fx = []; timers.length = 0; clearBubbles(); }

  function collide(o, r) {
    const p = o.position; p.x = clamp(p.x, -ROOM.x, ROOM.x); p.z = clamp(p.z, ROOM.zMin, ROOM.zMax);
    const dx = p.x - BIMAH.x, dz = p.z - BIMAH.z, ex = BIMAH.hx + r - Math.abs(dx), ez = BIMAH.hz + r - Math.abs(dz);
    if (ex > 0 && ez > 0) { if (ex < ez) p.x += Math.sign(dx || 1) * ex; else p.z += Math.sign(dz || 1) * ez; return true; }
    return false;
  }

  // ---------- input ----------
  const keys = {}, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; let holdBtn = false, lastKey = '', lastAt = 0;
  const mv = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  addEventListener('keydown', e => {
    if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && G.state !== 'play') return;
    if (mv[e.code] || e.code === 'Space') e.preventDefault();
    if (e.repeat) return; keys[e.code] = true;
    if (mv[e.code]) { if (e.code === lastKey && e.timeStamp - lastAt < 260) { wantFling(...mv[e.code]); lastAt = 0; } else { lastKey = e.code; lastAt = e.timeStamp; } }
    if (e.code === 'KeyX' || e.code === 'KeyJ') flingNow();
    if (!G.ready) return; if (e.code === 'Enter' && G.state === 'title') start();
    if ((e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') && G.state === 'play') toss();
    if (e.code === 'Escape' || e.code === 'KeyP') pause(!G.paused);
    if (e.code === 'KeyM') mute();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; holdBtn = false; dropStick(); });
  const stage = $('stage'), sEl = $('stick'), knob = sEl.firstElementChild;
  function dropStick() { stick.id = null; stick.x = stick.y = 0; sEl.classList.remove('on'); }
  stage.addEventListener('pointerdown', e => {
    if (stick.id !== null || (G.state !== 'play' && G.state !== 'intro')) return; stick.id = e.pointerId; stick.log = [[e.timeStamp, e.clientX, e.clientY]]; stick.ox = e.clientX; stick.oy = e.clientY; stage.setPointerCapture(e.pointerId);
    sEl.style.left = e.clientX + 'px'; sEl.style.top = e.clientY + 'px'; knob.style.transform = ''; sEl.classList.add('on');
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return; stick.log.push([e.timeStamp, e.clientX, e.clientY]); if (stick.log.length > 24) stick.log.shift(); let x = e.clientX - stick.ox, y = e.clientY - stick.oy; const d = Math.hypot(x, y), R = 46;
    if (d > R) { stick.ox += x * (1 - R / d); stick.oy += y * (1 - R / d); x *= R / d; y *= R / d; sEl.style.left = stick.ox + 'px'; sEl.style.top = stick.oy + 'px'; }
    knob.style.transform = `translate(${x}px,${y}px)`; stick.x = d < 7 ? 0 : x / R; stick.y = d < 7 ? 0 : y / R;
  });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, e => {
    if (e.pointerId !== stick.id) return;
    if (n === 'pointerup') {                          // a quick swipe at the end of a drag is a flick
      const L = stick.log.filter(q => e.timeStamp - q[0] < 110), a = L[0]; if (a) { const x = e.clientX - a[1], y = e.clientY - a[2], d = Math.hypot(x, y), t = Math.max(16, e.timeStamp - a[0]); if (d > 26 && d / t > .45) wantFling(x / d, y / d); }
    }
    dropStick();
  });
  /** Remember a leap asked for a moment too early. */
  function wantFling(x, y) { if (!fling(x, y) && G.state === 'play') { G.buf = { x, y }; G.bufT = .3; } }
  const flingNow = () => { const w = wish(); wantFling(w.x, w.y); };
  $('leap').addEventListener('pointerdown', e => { e.preventDefault(); flingNow(); });
  const sb = $('shuckle');
  sb.addEventListener('pointerdown', e => { e.preventDefault(); holdBtn = true; sb.classList.add('down'); sb.setPointerCapture(e.pointerId); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) sb.addEventListener(n, () => { holdBtn = false; sb.classList.remove('down'); });
  $('toss').addEventListener('pointerdown', e => { e.preventDefault(); toss(); });
  addEventListener('contextmenu', e => { if (e.target.id !== 'cardimg') e.preventDefault(); });
  function wish() {
    if (G.bot) return G.bot();
    let x = stick.x, y = stick.y; for (const k in mv) if (keys[k]) { x += mv[k][0]; y += mv[k][1]; }
    const d = Math.hypot(x, y); return d > 1 ? { x: x / d, y: y / d } : { x, y };
  }
  const shuckling = () => holdBtn || keys.Space || G.botHold;

  // ---------- tossing ----------
  function target() {
    let best = null, bd = REACH;
    for (const c of chasers) {
      if (c.state !== 'chase' && c.state !== 'dash' && c.state !== 'wind') continue;
      const d = Math.hypot(c.root.position.x - player.root.position.x, c.root.position.z - player.root.position.z) + (c.K.price === Infinity ? 1.2 : 0);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  function toss() {
    if (G.state !== 'play' || G.paused || player.mode) return;
    if (G.cash < 1) { Sound.no(); hint('Your wallet is empty. Run!', 1.6); return; }
    const c = target(); if (!c) { hint('Nobody close enough to toss to', 1.3); Sound.no(); return; }
    G.cash--; G.spent++; Sound.toss(); throwBill(c); cashUI();
  }
  function paid(c) {
    if (G.state !== 'play') return; Sound.clink(); c.cash++;
    if (c.cash >= c.K.price) {
      c.cash = 0; c.state = 'happy'; c.st = 8.5; c.setFace('happy'); say(c, 'Tizku L’Mitzvos!', 1.7); hearts(c.root.position); G.tizku++;
      later(.5, () => G.state === 'play' && rumor(1.16));
    } else if (c.K.price === Infinity) { c.state = 'stun'; c.st = 1.1; say(c, c.kind === 'tap' ? 'No cash, just tap!' : 'A gevir gives $1?', 1.6); rumor(1.1); }
    else { c.state = 'stun'; c.st = .8; say(c, 'That’s a nice start!', 1.4); }
  }

  // ---------- UI ----------
  let hintT = 0;
  function hint(s, t = 3) { $('hint').textContent = s; hintT = t; }
  function cashUI() { $('cash').textContent = G.cash ? `$${G.cash} left` : 'empty'; $('toss').classList.toggle('empty', !G.cash); }
  function mute() { save.muted = !save.muted; store(); Sound.mute(save.muted); $('mute').classList.toggle('muted', save.muted); }
  function pause(on) {
    if (on && G.state !== 'play') return; if (!G.paused && !on) return;
    G.paused = on; $('paused').hidden = !on; Sound.suspend(on); if (on) { dropStick(); holdBtn = false; $('resume').focus(); }
  }

  // ---------- run flow ----------
  function title() {
    homeBoard(); player.root.visible = true;
    G.state = 'title'; $('end').hidden = true; $('paused').hidden = true; $('title').classList.remove('gone'); document.body.classList.remove('playing');
    removeAll(); Carpet.clear(); setStep(null); room.plaque.visible = false; meter.visible = false; G.worth = 18000; stopGallery(); room.flap.set('top', '$18,000'); room.flap.set('low', 'RUMORED WORTH');
    player.setFace('happy'); player.mode = null; player.siddur.visible = true; G.lap = 0;
    ['pushka', 'letter', 'tap'].forEach((k, i) => { const c = makeMeshulach(k); c.state = 'show'; c.lag = .95 + i * .62; });
    camRate = 3; Sound.music(0); $('best').textContent = save.best ? `Best rumor so far: ${money(save.best)}` : '';
  }
  function start() {
    player.root.visible = true;
    Sound.init(); Sound.mute(save.muted); removeAll(); Carpet.clear(); $('title').classList.add('gone'); $('end').hidden = true; document.activeElement?.blur();
    Object.assign(G, { state: 'intro', st: 0, time: 0, wave: 1, cash: 18, spent: 0, worth: 18000, corner: 0, charge: 1, kaddish: 0, waited: 0, dodged: 0, tizku: 0, close: 0, idx: 0, escaped: false, paused: false, rest: 0, flung: 0, frogs: 0, bufT: 0, toldLeap: false, seenBig: 0, rumorT: 5 });
    homeBoard();
    stopGallery(); player.air = null; player.skip = player.boost = player.decoyT = 0; player.body.rotation.set(0, 0, 0); player.root.position.y = 0; player.root.position.set(0, 0, ROOM.wall - .5); player.yaw = 0; player.mode = null; player.setFace('happy'); player.siddur.visible = false; player.siddurOn = false;
    player.ribbon = new Carpet.Ribbon('#2a63e0', .19, 0, 'me'); setStep(null); setWorth(18000); shout('RUMORED WORTH', 9); cashUI(); hint('', 0);
    room.open = 3.1; Sound.door(); closeOn({ x: 0, z: -4.4 }, 6.4 * tight(), 1.35, 24); moveCam(0, true); camRate = 2.6; Sound.rewind(); Sound.music(.6);
    later(.5, () => { player.setFace('laugh'); say(player, 'Just a quick Mincha…', 1.7); });
    later(1.35, () => arrive('pushka', -1.7, -1.9)); later(1.6, goWide); later(1.85, () => { player.setFace('shock'); arrive('pushka', 1.8, -1.2); });
    later(2.5, () => { G.state = 'play'; document.body.classList.add('playing'); beginWave(); });
  }
  function beginWave() {
    G.idx = 0; const add = G.wave === 1 ? [] : WAVES[(G.wave - 1) % 4];
    add.forEach((k, i) => later(.5 + i * 1.1, () => G.state === 'play' && chasers.length < 10 && arrive(k)));
    nextStep(); if (G.wave > 1) { shout('MINYAN NO. ' + G.wave, 1.9); G.cash += 0; }
  }
  function nextStep() { setStep(G.idx < STEPS.length ? STEPS[G.idx] : null); }
  function setStep(s) {
    G.step = s; G.dwell = 0; ring.g.visible = !!s; if (!s) return;
    let best = s.at[0], bd = -1;                       // choose a spot away from where you are standing
    for (const a of s.at) { const d = Math.hypot(a[0] - player.root.position.x, a[1] - player.root.position.z) + rand(0, 2); if (d > bd) { bd = d; best = a; } }
    ring.g.position.set(best[0], 0, best[1]); ring.setLabel(s.label); ring.book.visible = s.id === 'siddur'; ring.age = 0;
    if (G.state === 'play') { shout(s.call, 1.8); if (G.wave < 3 || s.id === 'door') hint(G.wave === 1 && s.id === 'siddur' ? (touchy ? 'Drag anywhere to run to the siddur' : 'Arrow keys to run to the siddur') : s.hint, 4); }
  }
  function stepDone() {
    const s = G.step; G.idx++; Sound.check(); buzz(15); burst(player.root.position.x, .3, player.root.position.z, '#ffc02e', 12, .9); player.sv += 4; cheer(3); setWorth(G.worth * 1.17 + 3600); hearts(player.root.position, 2);
    if (s.id === 'siddur') { player.siddurOn = true; player.siddur.visible = true; }
    if (s.id === 'kaddish') { G.kaddish++; room.people.forEach(p => { p.hop = 1; }); say(player, 'Amen!', 1.2); say(pick(room.people), 'Yehei shmei rabba!', 1.8, 1.55); }
    if (s.id === 'door') return finish(true);
    if (s.id === 'aleinu') {
      Sound.wave(); cheer(9, true); room.people.forEach(p => { p.hop = 1; }); chasers.forEach(c => { if (c.state !== 'enter') { c.air = null; c.root.position.y = 0; c.state = 'happy'; c.st = rand(2.2, 3); c.sv = 5; } }); G.wave++; player.siddurOn = false; player.siddur.visible = false; setStep(null);
      if (G.wave === 5) { room.open = 999; G.idx = 9; setStep(DOOR_STEP); say(player, 'Now! While they’re folding talleisim!', 2); return; }
      say(pick(room.people), 'We need a tenth! One more?', 2.2, 1.55); later(1.5, () => G.state === 'play' && beginWave()); return;
    }
    nextStep();
  }

  function finish(escaped) {
    G.state = 'caught'; G.st = 0; G.escaped = escaped; document.body.classList.remove('playing'); dropStick(); setStep(null); meter.visible = false; timers.length = 0; callT = 0; clearBubbles();
    Sound.music(0); const w = G.worth; G.worth = Math.max(w, escaped ? 1800000 : 72000); G.worth = Math.min(9999000, Math.round(G.worth * 1.25 / 1800) * 1800);
    save.best = Math.max(save.best, G.worth); save.runs++; store();
    G.result = makeResult(); Brass.mark('dent', player.root.position.x, player.root.position.z, escaped ? .3 : .62); G.forge = Brass.forge(G.result); G.brass = null;
    const p = player.root.position, say2 = ['Tizku L’Mitzvos!', 'A real tzaddik!', 'Such a gevir!']; G.klops = [];
    if (!escaped) {
      Sound.caught(); buzz([40, 60, 40]); player.mode = 'shock'; player.setFace('shock'); camRate = 5.5; shake = .3; rollTo = p.x > 0 ? -.07 : .07; p.x = clamp(p.x, -2.5, 2.5);
      while (chasers.length < 4) { const c = makeMeshulach('pushka'), a = chasers.length * 1.6; c.root.position.set(p.x + Math.cos(a) * 3, 0, p.z + Math.sin(a) * 2.4); }
      // everyone dives in; the camera side stays open so you are visible in the middle of the hug
      chasers.sort((a, b) => a.root.position.x - b.root.position.x).forEach((c, i, all) => {
        c.air = null; c.state = 'brace'; c.ha = PI * (1.12 - 1.24 * (i + .5) / all.length); c.hr = 1.08 + (i % 2) * (all.length > 5 ? .62 : 0);
        later(.12 + (i * 5 % all.length) * .13, () => { c.state = 'hug'; leap(c, p.x + Math.cos(c.ha) * c.hr, p.z - Math.sin(c.ha) * c.hr, { d: .48, h: rand(1, 1.6), spin: i % 2, done() { player.sv = -5; hearts(c.root.position, 2); } }); });
      });
      closeOn(p, 8.5 * tight(), 1.5, 40, p.x > 0 ? -.14 : .14); G.push = { p: want.p.clone(), l: want.l.clone() }; hudBoard(); room.flap.set('low', 'OH NO');
      G.klops = [1.25, 1.95, 2.75]; later(.95, () => room.flap.set('low', 'GOING...')); later(1.6, () => room.flap.set('low', 'GOING, GOING...'));
      later(1.1, () => { player.setFace('laugh'); player.mode = 'cheer'; });
      chasers.slice(0, 3).forEach((c, i) => later(1.2 + i * .4, () => { say(c, say2[i], 1.4); hearts(c.root.position, 5); }));
      later(2.5, () => { room.flap.set('low', 'PLEDGED!'); room.flap.set('top', money(G.worth)); });
      later(2.8, () => { Sound.wave(); for (let i = 0; i < 5; i++) later(i * .16, () => hearts(p, 5)); chasers.forEach(c => { c.state = 'hugcheer'; }); });
    } else {
      player.mode = 'cheer'; player.setFace('laugh'); camRate = 5; closeOn({ x: 0, z: -5.6 }, 9 * tight(), 1.7, 24); Sound.wave(); chasers.forEach(c => { c.air = null; c.root.position.y = 0; c.state = 'stun'; c.st = 99; });
      say(player, 'Quick Mincha!', 1.5); room.open = 2.6; room.flap.set('low', 'HE GOT AWAY!'); later(1.1, () => leap(player, 0, ROOM.wall - 1.4, { d: .7, h: 1, spin: 1, yaw: PI, soft: true, done() { player.root.visible = false; room.open = 0; Sound.door(); room.flap.set('low', 'PLEDGED ANYWAY!'); room.flap.set('top', money(G.worth)); } }));
    }
    later(4.1, toGallery);
  }

  // In the close-up the board and the gabbai's shtender hang off the camera itself.
  let klop;
  function hudBoard() {
    const b = room.board, D = 3, half = Math.tan(cam.fov * PI / 360) * D, w = half * cam.aspect, s = Math.min(w * 1.42 / 5.7, half * .72 / 2.4); cam.add(b); b.traverse(o => { o.castShadow = false; });
    b.scale.setScalar(s); b.rotation.set(0, 0, 0); G.boardTo = half * .95 - s * 1.36; b.position.set(0, half * 1.7, -D);
    const k = klop, ks = Math.min(w * .5, half * .42) / 1.1; cam.add(k); k.visible = true; k.scale.setScalar(ks); k.rotation.set(.42, -.3, 0); G.klopTo = -half * .62; k.position.set(w - ks * 1.3, -half * 1.8, -D);
  }
  function homeBoard() { const b = room.board; scene.add(b); G.boardTo = null; b.position.set(0, 4.5, ROOM.wall + .75); b.rotation.set(-.5, 0, 0); b.scale.setScalar(1); klop.visible = false; rollTo = roll = 0; G.push = null; }
  function stepKlop(dt) {
    let a = .85; const last = G.klops.length - 1;
    G.klops.forEach((k, i) => { const d = G.st - k; if (d > -.12 && d < 0) a = .85 * (1 - ((d + .12) / .12) ** 2); else if (d >= 0 && (d < .5 || i === last)) a = i === last ? 0 : .85 * clamp((d - .12) / .28, 0, 1); if (d >= 0 && G.st - dt < k) { Sound.klop(i === last); buzz(i === last ? 60 : 25); shake = i === last ? .4 : .18; klop.pop = 1; player.sv -= 3; chasers.forEach(c => { c.sv -= 2.5; c.hatV = 2.2; }); } });
    klop.arm.rotation.z = -a; klop.pop = Math.max(0, (klop.pop || 0) - dt * 3); klop.ring.material.opacity = klop.pop * .9; klop.ring.scale.setScalar(.35 + (1 - klop.pop) * .9);
  }

  // ---------- the gallery: your carpet on the wall, everyone posing in front ----------
  const GX = 60; let gallery;
  function buildGallery() {
    gallery = new T.Group(); gallery.position.x = GX; const P = Models.part;
    const wall = new T.Mesh(new T.PlaneGeometry(44, 24), new T.MeshStandardMaterial({ color: '#e4dfd7', roughness: .95 })); wall.position.y = 12; wall.receiveShadow = true;
    const floor = new T.Mesh(new T.PlaneGeometry(44, 24), new T.MeshStandardMaterial({ color: '#b4aea6', roughness: .3 })); floor.rotation.x = -PI / 2; floor.position.z = 12; floor.receiveShadow = true; gallery.add(wall, floor);
    const bx = (w, h, d) => new T.RoundedBoxGeometry(w, h, d, 2, .02);
    gallery.add(Models.solid([P(bx(44, .3, .1), '#f3eee6', [0, .15, .05])]));
    const post = x => [P(new T.CylinderGeometry(.035, .035, 1, 12), '#fff', [x, .5, 1.1]), P(new T.CylinderGeometry(.18, .2, .05, 20), '#fff', [x, .03, 1.1]), P(new T.SphereGeometry(.07, 12, 8), '#fff', [x, 1.03, 1.1])];
    gallery.add(Models.solid([3.9, 5.6, -3.9, -5.6].flatMap(post), Models.mat.brass));
    for (const k of [-1, 1]) { const c = new T.QuadraticBezierCurve3(new T.Vector3(k * 3.9, .92, 1.1), new T.Vector3(k * 4.75, .4, 1.1), new T.Vector3(k * 5.6, .92, 1.1)); gallery.add(Models.solid([P(new T.TubeGeometry(c, 16, .045, 8), '#b3152b')])); }
    gallery.add(room.plaque); gallery.visible = false; scene.add(gallery);
  }
  function sunAt(x) { sun.position.set(x - 6.5, 13, x ? 9 : 1.5); sun.target.position.set(x, 0, x ? 1 : .3); }
  function stopGallery() { gallery.visible = false; room.plaque.visible = false; sunAt(0); }
  function toGallery() {
    clearBubbles(); homeBoard(); G.klops = []; const f = $('flash'); f.classList.remove('white'); void f.offsetWidth; f.classList.add('white'); Sound.flash(); Sound.music(.32, .8);
    forge(true); G.state = 'gallery'; G.st = 0; G.slam = -1; G.aged = 0; room.plaque.worn.material.opacity = 0; gallery.visible = true; room.plaque.visible = false; sunAt(GX);
    const all = [...chasers]; if (!G.escaped) all.splice(Math.floor(all.length / 2), 0, player); const n = all.length, sp = Math.min(.92, 5 / n);
    all.forEach((c, i) => { c.air = null; c.root.visible = true; c.root.position.set(GX + (i - (n - 1) / 2) * sp, 0, c === player ? 1.55 : .95 + (i % 2) * .5); c.yaw = 0; c.py = 0; c.glance = 0; c.body.rotation.set(0, 0, 0); c.body.position.set(0, 0, 0); c.state = 'pose'; c.setFace(c === player ? 'laugh' : 'happy'); c.sv = -4 - i % 3 * 2; }); G.lineup = all;
    if (G.escaped) player.root.visible = false;
    const half = Math.tan(cam.fov * PI / 360), d = Math.max(7.5 / 2 / half, 6 / 2 / (half * cam.aspect)); want.l.set(GX, 3.35, 0); want.p.set(GX, 3.9, d + .6); now.p.copy(want.p).add(new T.Vector3(.4, .2, -d * .14)); now.l.copy(want.l); camRate = 2.2;
    later(.75, () => { room.plaque.visible = true; G.slam = 0; }); later(1.2, () => { const c = pick(chasers); say(c, G.escaped ? 'He’ll be back for Maariv.' : 'Mazel tov!', 1.6); }); later(3.9, showCard);
  }
  function stepGallery(dt) {
    G.st += dt; for (const c of G.lineup) { face(c, 0, dt); pose(c, dt, 0, c === player ? 'cheer' : 'wave'); }
    if (G.slam >= 0 && G.slam < 1) { const o = G.slam; G.slam = Math.min(1, G.slam + dt * 4.2); const e = G.slam ** 3, b = room.plaque; b.position.set(0, 4.35 + (1 - e) * .5, .1 + (1 - e) * 5); b.rotation.set((1 - e) * -.7, 0, (1 - e) * .5); if (G.slam >= 1 && o < 1) { Sound.slam(); buzz(50); shake = .45; G.lineup.forEach(c => { c.sv = 6; c.hatV = 4; }); burst(GX, 4.35, .5, '#e5b548', 24, 1.6, 1); } }
    // it arrives brand new, then years of wear catch up with it
    if (G.slam >= 1 && G.aged < 1) { const o = G.aged; G.aged = Math.min(1, G.aged + dt / 1.3); room.plaque.worn.material.opacity = clamp((G.aged - .2) / .8, 0, 1); if (Math.floor(o * 5) !== Math.floor(G.aged * 5)) { Sound.scrape(); burst(GX + rand(-1.2, 1.2), rand(3, 5.8), .4, '#e5b548', 5, .6, .4); } }
  }

  const WINGS = ['Coatroom Wing', 'Paper Towel Dispenser', 'Third Folding Table', 'Left Radiator Knob', 'Overflow Parking Lot', 'Good Coffee Machine', 'Emergency Exit Sign', 'Lost Hat Annex', 'Women’s Balcony Railing', 'Entire East Wall'];
  function makeResult() {
    const s = [];
    if (G.escaped) s.push('Actually made it out the door');
    if (G.waited > 1) s.push(`Held Shemoneh Esrei with ${G.waited} people waiting`);
    if (G.frogs) s.push(G.frogs === 1 ? 'Leapfrogged a meshulach' : `Leapfrogged ${G.frogs} meshulachim`);
    if (G.dodged) s.push(`Dodged the Tap-to-Pay ${G.dodged === 1 ? 'once' : G.dodged === 2 ? 'twice' : G.dodged + ' times'}`);
    if (!G.cash) s.push('Down to the last single'); else if (!G.spent) s.push('Never opened the wallet');
    if (G.close > 2) s.push(`${G.close} very close calls`); if (G.kaddish) s.push(`Answered Kaddish ${G.kaddish === 1 ? 'once' : G.kaddish + ' times'}`);
    if (G.tizku > 1) s.push(`Got ${G.tizku} heartfelt Tizku L’Mitzvos`); if (s.length < 3) s.push('Only came for ten minutes'); if (s.length < 3) s.push('Parked in a fire lane');
    return { wing: G.escaped ? 'Front Door' : WINGS[Math.min(9, Math.floor(Math.random() * 4) + G.wave * 2 - 2)], year: new Date().getFullYear(), worth: money(G.worth), spent: '$' + G.spent, stickers: s, time: G.time.toFixed(1), wave: Math.min(4, G.wave) };
  }
  let card;
  /** Age the plaque a little more; `all` finishes it now. */
  function forge(all) {
    while (G.forge) { const q = G.forge.next(); if (q.done) { G.brass = q.value; G.forge = null; room.plaqueTex.image = q.value; room.plaqueTex.needsUpdate = true; gl.initTexture(room.plaqueTex); } if (!all) return; }
  }
  function showCard() {
    G.state = 'end'; Sound.music(0); card = Carpet.card(G.result, G.brass); $('cardimg').src = card.toDataURL('image/jpeg', .92); $('end').hidden = false; $('again').focus({ preventScroll: true });
    $('cardimg').alt = `Dedication card: the ${G.result.wing}. Rumored net worth ${G.result.worth}, actual cash spent ${G.result.spent}.`;
    const framed = self !== top; $('save').hidden = framed; $('share').textContent = navigator.canShare && !framed ? 'Share' : 'Copy result'; $('endnote').textContent = framed ? 'Press and hold the card to save it' : '';
  }
  const blobOf = () => new Promise(r => card.toBlob(r, 'image/png'));
  $('save').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await blobOf()); a.download = 'quick-mincha-dedication.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('share').onclick = async () => {
    const r = G.result, text = `I went in for a quick Mincha and dedicated the ${r.wing}. Rumored net worth: ${r.worth}. Actual cash spent: ${r.spent}. https://www.sharshi.com/quick-mincha/`;
    if ($('share').textContent === 'Share') {
      const f = new File([await blobOf()], 'quick-mincha-dedication.png', { type: 'image/png' });
      try { await navigator.share(navigator.canShare({ files: [f] }) ? { files: [f], text } : { text }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); $('endnote').textContent = 'Result copied'; } catch { $('endnote').textContent = text; }
  };
  $('play').onclick = start; $('again').onclick = start; $('resume').onclick = () => pause(false); $('quit').onclick = () => { G.paused = false; Sound.suspend(false); title(); };
  $('pause').onclick = () => pause(true); $('mute').onclick = () => { mute(); Sound.init(); }; $('mute').classList.toggle('muted', save.muted);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

  // ---------- the fling ----------
  const STYLES = ['dive', 'flip', 'twirl'], OVER = ['Hey!', 'Was that a yes?', 'Nice form!', 'I felt a breeze!', 'He’s spry for a gevir!'];
  /** Launch across the room toward (x, y), or wherever you are facing. */
  function fling(x = 0, y = 0) {
    if (G.state !== 'play' || G.paused || player.mode || G.rest > 0) return false;
    let m = Math.hypot(x, y); if (!(m >= .1)) { x = Math.sin(player.aim || 0); y = Math.cos(player.aim || 0); m = 1; } const p = player.root.position, a0 = Math.atan2(x, y); let ex, ez, go = -1;
    for (const turn of [0, .5, -.5, 1, -1, 1.5, -1.5, 2.1, -2.1, PI]) {              // against a wall, kick off toward open floor instead
      const a = a0 + turn, end = { position: { x: p.x + Math.sin(a) * LEAP.far, z: p.z + Math.cos(a) * LEAP.far } }; collide(end, .34);
      const d = Math.hypot(end.position.x - p.x, end.position.z - p.z); if (d > go + .3) { go = d; ex = end.position.x; ez = end.position.z; x = (ex - p.x) / (d || 1); y = (ez - p.z) / (d || 1); } if (go > LEAP.far * .6) break;
    }
    player.mode = 'leap'; player.aim = player.yaw = Math.atan2(x, y); player.dir = { x, y }; player.over = new Set(); player.decoy = { x: p.x, z: p.z }; player.decoyT = LEAP.time + .3; player.ribbon.lift(); player.trail = 0;
    player.flair = ((player.flair ?? -1) + 1) % STYLES.length; G.rest = LEAP.rest + LEAP.time; G.flung++; burst(p.x, .1, p.z, '#2a63e0', 12, 1.1); buzz(12); player.setFace('laugh');
    leap(player, ex, ez, { d: LEAP.time * clamp(.55 + go / LEAP.far * .45, .55, 1), h: LEAP.high, spin: 1, style: STYLES[player.flair], yaw: player.aim, soft: true, done() {
      player.mode = null; player.skip = LEAP.skip; player.boost = 1; shake = Math.max(shake, .09); Carpet.splat(ex, ez, '#2a63e0', .22); burst(ex, .1, ez, '#2a63e0', 9, 1);
    } }); return true;
  }
  /** Anyone you sail over is flattened with surprise for a moment. */
  function airborne(dt) {
    const p = player.root.position; flying(player, dt); player.trail -= dt; if (player.trail < 0 && player.air) { player.trail = .045; burst(p.x, p.y + .5, p.z, Math.random() < .3 ? '#ffc02e' : '#2a63e0', 1, .25, .15); }
    if (p.y < .45) return;
    for (const c of chasers) if (['chase', 'dash', 'wind'].includes(c.state) && !player.over.has(c) && Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z) < .85) {
      player.over.add(c); G.frogs++; if (c.state !== 'chase' && c.kind === 'tap') G.dodged++; c.state = 'stun'; c.st = 1.15; c.sv = -9; c.hatV = 5; Sound.boing(); say(c, pick(OVER), 1.2); cheer(4, true); setWorth(G.worth * 1.05); hearts(p, 1);
    }
  }

  // ---------- player ----------
  let stepT = 0;
  function stepPlayer(dt) {
    const p = player.root.position, w = wish(), inRing = G.step && Math.hypot(p.x - ring.g.position.x, p.z - ring.g.position.z) < .95, se = G.step?.id === 'shemoneh';
    let speed = 0; G.rest = Math.max(0, G.rest - dt); player.decoyT = Math.max(0, (player.decoyT || 0) - dt); if (G.bufT > 0) { G.bufT -= dt; if (fling(G.buf.x, G.buf.y)) G.bufT = 0; }
    if (player.mode === 'leap') { G.charge = Math.min(1, G.charge + dt / RECHARGE); return airborne(dt); }
    if (player.mode === 'pray') {
      player.pt += dt; G.dwell = se && inRing ? player.pt : 0; G.charge = Math.max(0, 1 - player.pt / SHUCKLE);
      if (!shuckling() || player.pt >= SHUCKLE) {
        if (player.pt > .4) { Brass.mark('stand', p.x, p.z, clamp(player.pt / SHUCKLE, 0, 1), player.yaw); player.ribbon.log.lift(); }
        const full = player.pt >= SHUCKLE, n = chasers.filter(c => c.state === 'wait' && Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z) < 2.6).length;
        G.waited = Math.max(G.waited, full ? n : 0); player.mode = 'back'; player.pt = 0; player.setFace('happy'); say(player, full ? 'Three steps back…' : 'Oseh shalom…', .9); if (full) setWorth(G.worth * 1.08);
        G.charge = full ? 0 : G.charge * .5; G.lock = true; if (full && se && inRing) stepDone();
      }
    } else if (player.mode === 'back') {
      player.pt += dt; const q = player.pt / .8; speed = 1.7; p.x -= Math.sin(player.yaw) * dt * 1.75; p.z -= Math.cos(player.yaw) * dt * 1.75; collide(player.root, .32);
      if (q >= 1) { player.mode = null; chasers.forEach(c => { if (c.state === 'wait') { c.state = 'stun'; c.st = rand(.25, .5); } }); }
    } else {
      if (!shuckling()) G.lock = false;
      if (shuckling() && !G.lock && (G.charge >= 1 || (se && inRing))) {
        player.mode = 'pray'; player.pt = 0; player.setFace('pray'); Sound.hush(); shout('SHHH...', 2.4); let x = 0, z = 0;
        for (const c of chasers) { const d = c.root.position.clone().sub(p), l = Math.max(.5, d.length()); x += d.x / l ** 2; z += d.z / l ** 2; }
        if (Math.hypot(x, z) > .05) player.aim = Math.atan2(x, z); else player.aim = 0;
        let i = 0; const live = chasers.filter(c => !['enter', 'happy'].includes(c.state)); live.forEach(c => { c.state = 'wait'; c.slot = live.length > 1 ? (i++ / (live.length - 1) - .5) * Math.min(2.7, .72 * (live.length - 1)) : 0; if (Math.random() < .4) later(rand(.5, 1.6), () => c.state === 'wait' && say(c, pick(['Nu…', 'Take your time.', 'I’ll wait.', 'So much kavanah!']), 1.2)); });
        return;
      }
      if (shuckling() && !G.lock && !G.told) { G.told = true; hint('Shuckle is still recharging', 1.4); Sound.no(); setTimeout(() => { G.told = false; }, 1500); }
      if (player.skip > 0) { player.skip -= dt; if (Math.hypot(w.x, w.y) < .1) { w.x = player.dir.x; w.y = player.dir.y; } }          // land running
      player.boost = Math.max(0, (player.boost || 0) - dt / .6);
      const m = Math.hypot(w.x, w.y), v = RUN * (G.touch ? .86 : 1) * (1 + player.boost * .4); speed = m * v;
      if (m > .08) { p.x += w.x * v * dt; p.z += w.y * v * dt; player.aim = Math.atan2(w.x, w.y); stepT -= dt * speed; if (stepT < 0) { stepT = 1.15; Sound.step(); } }
      collide(player.root, .32); G.charge = Math.min(1, G.charge + dt / RECHARGE);
      if (G.step && inRing && !se) { G.dwell += dt; if (G.dwell >= G.step.dwell) return stepDone(); } else if (!se) G.dwell = Math.max(0, G.dwell - dt * 1.5);
    }
    if (p.z > ROOM.zMin + .1) player.ribbon.to(p.x, p.z);
    let nd = 9, na = 0; for (const c of chasers) if (c.state === 'chase' || c.state === 'dash') { const d = Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z); if (d < nd) { nd = d; na = Math.atan2(c.root.position.x - p.x, c.root.position.z - p.z); } }
    const g = nd < 3 && !player.mode ? clamp(wrapA(na - player.yaw) * .4, -.6, .6) : 0; player.glance = (player.glance || 0) + (g - (player.glance || 0)) * (1 - Math.exp(-dt * 6));      // look back at whoever is closest
    const cut = Math.abs(wrapA((player.aim || 0) - player.yaw)); if (cut > 2 && speed > 2 && !player.skid) { player.skid = .3; player.sv -= 5; burst(p.x, .08, p.z, '#2a63e0', 7, .8, .6); } player.skid = Math.max(0, (player.skid || 0) - dt);
    face(player, player.aim || 0, dt, 13); pose(player, dt, player.mode === 'pray' ? 0 : speed, player.mode === 'pray' ? 'pray' : nd < 1.7 ? 'panic' : null);
  }

  // ---------- meshulachim ----------
  function stepChaser(c, dt) {
    if (flying(c, dt)) return;
    const p = c.root.position, q = c.state === 'chase' && player.decoyT > 0 ? player.decoy : player.root.position; let tx = q.x, tz = q.z, v = c.K.speed * c.speedK * (1 + (G.wave - 1) * .05 + Math.min(.12, Math.log10(G.worth / 18000) * .05)), mode = null;
    const dx = q.x - p.x, dz = q.z - p.z, dist = Math.hypot(dx, dz) || .01; c.st -= dt; let yaw = Math.atan2(dx, dz);
    switch (c.state) {
      case 'enter': tx = p.x; tz = p.z + 2; yaw = 0; v = 2.6; if (p.z > ROOM.zMin + .25) { c.state = player.mode === 'pray' ? 'wait' : 'chase'; c.slot = rand(-1.3, 1.3); } break;
      case 'chase': {
        if (c.kind === 'letter') { const l = Math.min(1, dist / 3.5); tx += Math.sin(player.aim || 0) * l * 1.7; tz += Math.cos(player.aim || 0) * l * 1.7; }        // heads you off
        else if (c.kind === 'committee') { tx += -dz / dist * c.drift * 1.4 * Math.min(1, dist / 3); tz += dx / dist * c.drift * 1.4 * Math.min(1, dist / 3); }       // spreads into a wall
        else if (dist > 2) { tx += -dz / dist * c.drift; tz += dx / dist * c.drift; }
        if (c.kind === 'tap' && dist < 3.7 && dist > 1.2 && c.st < 0) { c.state = 'wind'; c.st = .62; say(c, 'Tap here!', 1.3); }
        c.hail -= dt; if (c.hail < 0 && dist < 3.4) { c.hail = rand(4, 8); if (bubs.length < 5) say(c, pick(c.K.hail), 1.6); }
        break;
      }
      case 'wind': v = 0; c.dash = yaw; if (c.st < 0) { c.state = 'dash'; c.st = .5; c.hit = false; Sound.dash(); } break;
      case 'dash': v = 7.2; tx = p.x + Math.sin(c.dash) * 3; tz = p.z + Math.cos(c.dash) * 3; yaw = c.dash; if (dist < .95) c.hit = true;
        if (c.st < 0) { if (!c.hit) { G.dodged++; setWorth(G.worth * 1.05); say(c, 'Card declined?', 1.3); } c.state = 'chase'; c.st = rand(2.6, 4); } break;
      case 'happy': { const s = p.x >= 0 ? 1 : -1; tx = s * (ROOM.x - .1); tz = clamp(p.z, -4.5, 4.8); v = 1.5; mode = c.st > 7 || c.st < 3 && Math.abs(p.x - tx) < .2 ? 'cheer' : null; if (Math.abs(p.x - tx) < .2) { v = 0; yaw = -s * PI / 2; } else yaw = s * PI / 2; if (c.st < 0) { c.state = 'chase'; c.st = 1; c.setFace('eager'); say(c, 'One more thing…', 1.5); } break; }
      case 'stun': v = 0; if (c.st < 0) { c.state = 'chase'; c.st = .8; } break;
      case 'wait': { const a = (player.aim || 0) + c.slot, R = 1.5; tx = q.x + Math.sin(a) * R; tz = q.z + Math.cos(a) * R; if (Math.hypot(tx - p.x, tz - p.z) < .14) v = 0; else v = Math.max(2.8, v); break; }
      case 'brace': v = 0; break;
      case 'hugcheer': v = 0; mode = 'cheer'; break;
      case 'hug': { tx = q.x + Math.cos(c.ha) * c.hr; tz = q.z - Math.sin(c.ha) * c.hr; v = 4.4; if (Math.hypot(tx - p.x, tz - p.z) < .12) { v = 0; } break; }
    }
    const ex = tx - p.x, ez = tz - p.z, ed = Math.hypot(ex, ez); let sx = ed > .02 ? ex / ed : 0, sz = ed > .02 ? ez / ed : 0;
    if (!['hug', 'hugcheer', 'brace', 'dash', 'enter'].includes(c.state)) for (const o of chasers) if (o !== c) {
      const ax = p.x - o.root.position.x, az = p.z - o.root.position.z, d = Math.hypot(ax, az); if (d < .9 && d > .001) { sx += ax / d * (.9 - d) * 1.7; sz += az / d * (.9 - d) * 1.7; }
    }
    const ease = 1 - Math.exp(-dt * (c.state === 'dash' ? 16 : 5.5)); c.vx += (sx * v - c.vx) * ease; c.vz += (sz * v - c.vz) * ease;
    if (v === 0 && c.state !== 'wait') { c.vx *= .8; c.vz *= .8; } p.x += c.vx * dt; p.z += c.vz * dt;
    if (c.state !== 'enter' && !c.state.startsWith('hug') && collide(c.root, .34)) {                    // slide around the bimah toward the player
      const s = Math.abs(p.z - BIMAH.z) > BIMAH.hz + .2 ? 'x' : 'z', k = s === 'x' ? (Math.sign(dx) || 1) : (Math.sign(dz) || 1); p[s] += k * v * dt * .8;
    }
    const sp = Math.hypot(c.vx, c.vz);
    if (c.state !== 'wait' && c.state !== 'hug' && sp > .8 && c.state !== 'dash') yaw = Math.atan2(c.vx, c.vz);
    if (p.z > ROOM.zMin && sp > .3 && G.state !== 'caught') c.ribbon.to(p.x, p.z);
    face(c, yaw, dt, 9); pose(c, dt, sp, mode);
    if (c.state === 'wind') { c.sv -= dt * 34; c.body.rotation.x = -.35; c.body.position.x = Math.sin(G.t * 60) * .03; }      // coils up, then springs
    if (c.state === 'dash' && !c.sprung) { c.sv = 6; c.sprung = true; burst(p.x, .1, p.z, c.ribbonColor, 10, 1); } if (c.state !== 'dash') c.sprung = false;
  }

  function corner(dt) {
    let press = 0; const q = player.root.position; G.touch = 0;
    if (!player.mode) for (const c of chasers) {
      if (c.state !== 'chase' && c.state !== 'dash') { c.near = 0; continue; } const d = Math.hypot(c.root.position.x - q.x, c.root.position.z - q.z), was = c.near; c.near = d < .92 ? 1 : 0;
      if (c.near) { press += c.kind === 'tap' ? .72 : c.kind === 'committee' ? .6 : .42; G.touch++; } else if (was) { G.close++; }
      if (d < 2 && G.wave === 1 && !G.flung && !G.toldLeap && G.idx) { G.toldLeap = true; hint(touchy ? 'Flick your thumb to leap away!' : 'Press X to leap away!', 3.5); }
    }
    G.corner = clamp(G.corner + (press ? press * dt * (1 + (G.touch - 1) * .15) : -dt * .38), 0, 1);
    if (player.mode === 'leap') { meter.visible = false; return; }
    player.setFace(player.mode === 'pray' ? 'pray' : G.corner > .3 || press ? 'shock' : 'happy');
    meter.visible = G.corner > .01; if (meter.visible) { meter.position.set(q.x, .04, q.z); const n = Math.max(1, Math.ceil(G.corner * 60)); if (n !== meter.n) { meter.n = n; meter.arc.geometry.setDrawRange(0, n * 6); } }
    if (G.corner >= 1) finish(false);
  }

  function stepCrowd(dt) {
    const pray = player.mode === 'pray', q = player.root.position;
    for (const s of room.people) {
      s.t += dt; s.hop = Math.max(0, s.hop - dt * 1.6); const up = Math.abs(Math.sin(s.hop * PI * 2)) * .26, idle = pray ? 0 : Math.abs(Math.sin(s.t * 3.1)) * .035; s.body.position.y = up + idle; s.body.scale.set(1 - up * .25, 1 + up * .5 - (s.hop > 0 && up < .05 ? .08 : 0), 1 - up * .25);
      s.raise = Math.max(0, s.raise - dt); s.uv = (s.uv || 0) + ((s.raise > 0 && !pray ? 1 : 0) - s.up) * 190 * dt; s.uv *= 1 - 13 * dt; s.up = clamp(s.up + s.uv * dt, 0, 1.3); s.paddle.visible = s.up > .03; s.paddle.scale.setScalar(.35 + s.up * .65); s.paddle.position.y = .55 + s.up * .72 + up; s.paddle.rotation.z = Math.sin(s.t * 7) * .13; s.body.rotation.x = pray ? Math.sin(G.t * 5 + s.t * .3) * .16 : Math.sin(s.t * 1.4) * .025;
      const want = clamp(wrapA(Math.atan2(q.x - s.root.position.x, q.z - s.root.position.z) - s.yaw) * .6 + (Math.abs(s.yaw) > 3 ? 0 : -s.yaw * .45), -1.1, 1.1), k = 1 - Math.exp(-dt * 5);
      s.head.rotation.y += (want - s.head.rotation.y) * k; s.head.rotation.x = Math.abs(s.yaw) > 3 ? 0 : -.3; s.head.rotation.z = Math.sin(s.t * 1.1) * .05;
    }
  }

  function step(dt) {
    G.t += dt; if (G.forge && G.state === 'caught') forge();
    for (let i = timers.length - 1; i >= 0; i--) { const q = timers[i]; if (q && (q.t -= dt) <= 0) { timers.splice(i, 1); q.f(); if (!timers.length) break; } }
    if (['title', 'intro', 'play'].includes(G.state)) room.board.position.z += (ROOM.wall + .75 + (G.state === 'title' ? G.boardZ || 0 : 0) - room.board.position.z) * (1 - Math.exp(-dt * 3));
    if (G.state === 'title') {
      G.lap += dt * 1.2; const at = a => [BIMAH.x + Math.sin(a) * 2, BIMAH.z - .25 + Math.cos(a) * 1.55];
      const go = (c, a) => { const [x, z] = at(a), [x2, z2] = at(a + .05); c.root.position.set(x, 0, z); face(c, Math.atan2(x2 - x, z2 - z), dt, 14); pose(c, dt, 2.7); if (c.ribbon) c.ribbon.to(x, z); };
      go(player, G.lap); chasers.forEach(c => go(c, G.lap - c.lag)); lobby();
      G.titleT = (G.titleT || 1) - dt; if (G.titleT < 0) { G.titleT = rand(2.2, 3.4); const who = Math.random() < .5 ? pick(chasers) : room.people[Math.floor(rand(0, 16))]; say(who, who.K ? pick(who.K.hail) : pick(RUMORS), 2, who.K ? 1.95 : 1.55); }
    } else if (G.state === 'intro') {
      G.st += dt; const p = player.root.position, moving = p.z < -4.7; if (moving) p.z += dt * 3.2; player.aim = 0; face(player, 0, dt); pose(player, dt, moving ? 2 : 0, moving ? null : G.st > 1.85 ? 'panic' : 'greet'); chasers.forEach(c => stepChaser(c, dt));
    } else if (G.state === 'play') {
      G.time += dt; stepPlayer(dt); if (G.state === 'play') chasers.forEach(c => stepChaser(c, dt)); if (G.state === 'play') corner(dt);
      G.rumorT -= dt; if (G.rumorT < 0 && G.state === 'play') { G.rumorT = rand(4.5, 7.5); rumor(1.09); }
      hintT -= dt; if (hintT < 0 && $('hint').textContent) $('hint').textContent = ''; $('toss').classList.toggle('near', G.cash > 0 && (target()?.K.price || 9) < 9); const lc = Math.round((1 - clamp(G.rest / LEAP.rest, 0, 1)) * 20) / 20; if (lc !== G.leapUI) { G.leapUI = lc; $('leap').style.setProperty('--c', lc); }
      const ch = Math.round(G.charge * 40) / 40; if (ch !== G.chargeUI) { G.chargeUI = ch; $('shuckle').style.setProperty('--c', ch); }
      Sound.music(player.mode === 'pray' ? .1 : .6, 1 + (G.wave - 1) * .05 + G.corner * .12, Math.min(3, G.wave)); if (G.state !== 'play') return tail(dt); goWide();
      // a gentle drift toward the player keeps the fixed view alive
      want.l.x += player.root.position.x * .05; want.p.x += player.root.position.x * .05;
    } else if (G.state === 'caught') {
      G.st += dt; if (!flying(player, dt)) { face(player, 0, dt); pose(player, dt, 0, player.mode); } chasers.forEach(c => stepChaser(c, dt));
      if (G.boardTo) { const k = 1 - Math.exp(-dt * 8); room.board.position.y += (G.boardTo - room.board.position.y) * k; room.board.rotation.z = Math.sin(G.st * 7) * .09 * Math.exp(-G.st * 1.5); klop.position.y += (G.klopTo - klop.position.y) * k; stepKlop(dt); }
      if (G.push) { want.l.copy(G.push.l); want.p.copy(G.push.p).lerp(G.push.l, Math.min(.16, G.st * .045)); }                  // slow push in
    } else if (G.state === 'gallery' || (G.state === 'end' && gallery.visible)) { stepGallery(dt); }
    tail(dt);
  }
  function tail(dt) {
    player.siddur.visible = G.state === 'title' || (!!player.siddurOn && G.state !== 'caught' && G.state !== 'gallery' && G.state !== 'end') || false;
    if (ring.g.visible) { ring.age += dt; const b = Math.min(1, ring.age * 4), u = 1 + Math.sin(G.t * 5) * .035; ring.g.scale.set(b * u, b, b * u); ring.beam.scale.y = 1 + Math.sin(G.t * 3) * .2; ring.beam.position.y = ring.beam.scale.y / 2; ring.book.rotation.y = G.t * 2; ring.book.position.y = .8 + Math.sin(G.t * 3) * .08; const f = G.step?.dwell ? clamp(G.dwell / G.step.dwell, 0, 1) : 0; ring.fill.scale.setScalar(Math.max(.001, f)); }
    room.open = Math.max(0, room.open - dt); room.spill.material.opacity += ((room.open > 0 ? .95 : 0) - room.spill.material.opacity) * (1 - Math.exp(-dt * 9)); for (const d of room.doors) { const a = room.open > 0 ? d.s * 1.75 : 0; d.h.rotation.y += (-a - d.h.rotation.y) * (1 - Math.exp(-dt * (a ? 16 : 7))); }
    stepCrowd(dt); stepFx(dt); board(dt); Carpet.flush(gl); moveCam(dt); placeBubbles(dt);
  }

  // ---------- boot ----------
  /** Draw everything once behind the title, so nothing is prepared mid-game. */
  async function warm() {
    for (const k in STOCK) while (bench[k].length < STOCK[k] - (k === 'committee' ? 0 : 1)) { const c = buildMeshulach(k); scene.add(c.root); bench[k].push(c); await breathe(); }
    const extra = [Models.heart(), Models.bill()]; extra.forEach(m => scene.add(m)); [...STEPS, DOOR_STEP].forEach(q => { ring.setLabel(q.label); gl.initTexture(ring.label()); });
    const seen = []; scene.traverse(o => { seen.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); const f = player.face.material;
    await Promise.race([gl.compileAsync(scene, cam), new Promise(r => setTimeout(r, 4000))]).catch(() => {}); await breathe();
    for (const k in Models.mat.faces) { player.face.material = Models.mat.faces[k]; gl.initTexture(Models.mat.faces[k].map); } gl.render(scene, cam); player.face.material = f;
    for (const [o, v, c] of seen) { o.visible = v; o.frustumCulled = c; } extra.forEach(m => scene.remove(m)); for (const k in bench) bench[k].forEach(c => { c.root.visible = false; });
    for (const ch of '$0123456789,ABCDEFGHIJKLMNOPRSTUVWXY!. ') { if ('$0123456789, '.includes(ch)) room.flap.glyph(room.flap.top[0], ch); room.flap.glyph(room.flap.low[0], ch); }
  }
  /** Let the loading spinner have the screen between steps (the timer covers background tabs). */
  const breathe = () => new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); })); });
  async function boot() {
    await breathe(); Models.buildFaces(); await breathe(); room = Models.shul(scene); room.flap.onflip = Sound.flip; scene.add(Carpet.mesh());
    await breathe(); ring = Models.ring(); scene.add(ring.g);
    player = Models.person({ shirtOnly: true, curly: true, skin: '#f3c19c', hair: '#2a1b15', kippah: '#182039' }); player.root.scale.setScalar(1.14); scene.add(player.root);
    player.siddur = Models.siddurProp(); player.siddur.position.set(-.13, .02, -.02); player.siddur.rotation.set(-.5, .2, 0); player.hold.add(player.siddur);
    meter = new T.Group(); meter.arc = new T.Mesh(new T.RingGeometry(.58, .75, 60, 1, PI / 2, -PI * 2), new T.MeshBasicMaterial({ color: '#e5283a', side: T.DoubleSide }));
    const back = new T.Mesh(new T.RingGeometry(.55, .78, 48), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8 })); back.position.z = -.008; meter.add(back, meter.arc); meter.rotation.x = -PI / 2; scene.add(meter);
    scene.add(cam); klop = Models.klopper(); klop.visible = false; cam.add(klop); buildGallery();
    await breathe(); resize(); addEventListener('resize', resize); title(); moveCam(0, true); lobby(); now.p.copy(want.p); now.l.copy(want.l); room.board.position.z += G.boardZ;
    await warm(); let last = performance.now(), beat = 1 / 60, debt = 0;
    gl.setAnimationLoop(t => {
      const raw = Math.max(0, (t - last) / 1000); last = t; if (G.manual) return;
      // Frame times wobble even when the picture is steady: follow the average, and pay back any drift gently.
      let dt; if (raw > .1) { dt = beat; debt = 0; } else { beat += (raw - beat) * .1; debt = clamp(debt + raw - beat, -.03, .03); const pay = debt * .1; debt -= pay; dt = clamp(beat + pay, 0, .05); }
      // quality eases down in small steps, and only for a sustained slowdown
      if (!G.paused && raw < .2 && quality > 1) { slow = clamp(slow + (raw > .0225 ? 1 : -1.5), 0, 75); if (slow >= 75) { slow = 0; quality = Math.max(1, quality - .25); resize(); } }
      if (!G.paused) step(dt); gl.render(scene, cam);
    });
    Object.assign(G, { step1: step, render: () => gl.render(scene, cam), info: () => gl.info.render, start, title, toss, fling, finish, player, ring, chasers: () => chasers, showCard });
    G.ready = true; $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 450);
  }
  Promise.race([Promise.all(['800 40px Figtree', 'italic 800 40px Figtree', '700 40px Cinzel'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(boot).catch(e => { dispatchEvent(new ErrorEvent('error', { error: e, message: String(e) })); console.error(e); });
})();
