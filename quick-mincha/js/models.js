/* Models: every vinyl toy, prop and piece of the shul, built in code from
   primitives. Parts that never move apart are merged into one vertex-coloured
   mesh so a full room stays cheap to draw on a phone. */
(function () {
  const T = THREE;
  const PI = Math.PI;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // ---------- materials ----------
  const mat = {
    vinyl: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }),
    brass: new T.MeshStandardMaterial({ color: '#d9a63c', roughness: 0.24, metalness: 1 }),
    gloss: new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18, metalness: 0 }),
    wood: null, faces: {}
  };

  // ---------- geometry helpers ----------
  /** Position, rotate, scale and tint a geometry so it can be merged. */
  function part(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (typeof s === 'number') s = [s, s, s];
    g.applyMatrix4(new T.Matrix4().compose(
      V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), V(...s)));
    const c = new T.Color(color), n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    return g;
  }
  let lite = false;                                              // coarser balls for the crowd, who are never seen close up
  function solid(parts, material = mat.vinyl, shadow = true) {
    const m = new T.Mesh(T.mergeGeometries(parts), material);
    m.castShadow = shadow; m.receiveShadow = true;
    return m;
  }
  const ball = (r = 1, w = 20, h = 14) => new T.SphereGeometry(r, lite ? Math.ceil(w * .7) : w, lite ? Math.ceil(h * .7) : h);
  const blob = (r = 1) => new T.SphereGeometry(r, lite ? 6 : 8, lite ? 4 : 6);
  const bead = r => new T.SphereGeometry(r, lite ? 4 : 5, lite ? 2 : 4);
  const given = o => Object.fromEntries(Object.entries(o).filter(e => e[1] !== undefined));
  const cap = (r, l) => new T.CapsuleGeometry(r, l, lite ? 3 : 4, lite ? 8 : 10);
  const box = (x, y, z, r = 0.03) => new T.RoundedBoxGeometry(x, y, z, 2, r);
  const lathe = (pts, n = 28) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n);
  const torus = (R, r, arc = PI * 2) => new T.TorusGeometry(R, r, 8, 32, arc);

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  // ---------- faces ----------
  const HEAD = [1.02, 0.93, 0.95], HR = 0.4;
  function drawFace(x, kind) {
    const W = 512, H = 384, cx = W / 2, ey = 168, dx = 92;
    for (const s of [-1, 1]) {
      const g = x.createRadialGradient(cx + s * 158, 236, 4, cx + s * 158, 236, 56);
      g.addColorStop(0, 'rgba(243,98,84,.78)'); g.addColorStop(.55, 'rgba(243,110,94,.45)');
      g.addColorStop(1, 'rgba(243,120,100,0)');
      x.fillStyle = g; x.fillRect(cx + s * 158 - 60, 176, 120, 120);
    }
    x.lineCap = 'round'; x.strokeStyle = '#2a1812'; x.lineWidth = 13;
    const lift = { shock: -26, eager: -14, happy: -4, pray: 6, laugh: -12 }[kind];
    for (const s of [-1, 1]) {                                   // brows
      x.beginPath(); x.ellipse(cx + s * dx, ey - 38 + lift, 34, 20, 0, PI * 1.18, PI * 1.82); x.stroke();
    }
    for (const s of [-1, 1]) {                                   // eyes
      const ex = cx + s * dx;
      if (kind === 'pray') {
        x.lineWidth = 12; x.beginPath(); x.ellipse(ex, ey + 4, 27, 20, 0, PI * .12, PI * .88); x.stroke(); continue;
      }
      if (kind === 'shock') {
        x.fillStyle = '#fff'; x.beginPath(); x.ellipse(ex, ey, 37, 45, 0, 0, 7); x.fill();
        x.lineWidth = 4; x.stroke();
      }
      if (kind === 'laugh') { x.lineWidth = 13; x.beginPath(); x.ellipse(ex, ey + 14, 29, 24, 0, PI * 1.1, PI * 1.9); x.stroke(); continue; }
      const k = kind === 'shock' ? .62 : kind === 'eager' ? 1.1 : 1;
      x.fillStyle = '#1c100c'; x.beginPath(); x.ellipse(ex, ey, 27 * k, 38 * k, 0, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(ex + 8, ey - 15 * k, 9 * k, 12 * k, 0, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(ex - 9, ey + 17 * k, 5 * k, 0, 7); x.fill();
    }
    if (kind === 'pray') {
      x.lineWidth = 10; x.beginPath(); x.ellipse(cx, 252, 34, 18, 0, PI * .15, PI * .85); x.stroke();
    } else if (kind === 'shock') {
      x.fillStyle = '#6d1f1b'; x.beginPath(); x.ellipse(cx, 280, 30, 38, 0, 0, 7); x.fill();
      x.fillStyle = '#e77468'; x.beginPath(); x.ellipse(cx, 300, 19, 14, 0, 0, 7); x.fill();
    } else {
      const big = kind === 'eager' || kind === 'laugh', w = big ? 66 : 54, h = big ? 66 : 50;
      x.save(); x.beginPath(); x.moveTo(cx - w, 242); x.quadraticCurveTo(cx, 260, cx + w, 242);
      x.bezierCurveTo(cx + w * .85, 242 + h * 1.25, cx - w * .85, 242 + h * 1.25, cx - w, 242); x.closePath();
      x.fillStyle = '#741f1c'; x.fill(); x.clip();
      x.fillStyle = '#ee7d70'; x.beginPath(); x.ellipse(cx, 246 + h, w * .62, h * .5, 0, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(cx, 246, w * .8, 13, 0, 0, 7); x.fill();
      x.restore();
    }
  }
  const faceGeo = new T.SphereGeometry(HR * 1.012, 28, 20, PI / 2 - 0.98, 1.96, 0.92, 1.44);
  function buildFaces() {
    for (const k of ['happy', 'eager', 'shock', 'pray', 'laugh']) {
      mat.faces[k] = new T.MeshStandardMaterial({
        map: canvasTex(512, 384, x => drawFace(x, k)), transparent: true, roughness: .5,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
      });
    }
  }

  // ---------- people ----------
  const SKIN = ['#f3c19c', '#eeb68e', '#e3a57b', '#f5caa8'];
  const HAIR = ['#2a1b15', '#3a241a', '#20140f', '#4b2d1e'];

  function headParts(o) {
    const skin = o.skin, hair = o.hair, L = [];
    L.push(part(ball(HR, 26, 18), skin, [0, 0, 0], [0, 0, 0], HEAD));
    for (const s of [-1, 1]) {
      L.push(part(blob(.085), skin, [s * .405, -.03, -.01], [0, 0, 0], [.6, 1.05, .9]));
      L.push(part(blob(.05), '#e39a7e', [s * .43, -.03, .02], [0, 0, 0], [.5, 1, .8]));
    }
    L.push(part(blob(.038), '#e8a084', [0, -.035, .39]));
    // hair: a cap plus curls round the edge
    const capGeo = new T.SphereGeometry(HR * 1.05, 24, 12, 0, PI * 2, 0, PI * .52);
    L.push(part(capGeo, hair, [0, .03, -.045], [-.32, 0, 0], HEAD));
    const n = o.curly ? 15 : 11;
    for (let i = 0; i < n; i++) {                 // fringe row sweeps ear to ear over the brow
      const a = -1.45 + 2.9 * i / (n - 1), r = o.curly ? .088 : .07;
      L.push(part(blob(r), hair,
        [Math.sin(a) * .385, .2 - Math.abs(a) * .035 + (i % 2) * .018, Math.cos(a) * .325 - .02],
        [0, a, 0], o.curly ? 1 : [1.5, .85, .8]));
    }
    for (let i = 0; i < 26; i++) {                // back and sides
      const a = 1.5 + (PI * 2 - 3) * ((i % 13) / 12), row = i < 13 ? 0 : 1;
      const rr = row ? .39 : .4;
      L.push(part(blob(o.curly ? .1 : .085), hair,
        [Math.sin(a) * rr, row ? -.05 : .1, Math.cos(a) * rr - .02]));
    }
    if (o.curly && !o.hat) for (let i = 0; i < 22; i++) {
      const a = i * 2.4, r = .27 + .1 * (i / 22), y = Math.sqrt(Math.max(0, .16 - r * r * .95));
      L.push(part(blob(.09), hair, [Math.cos(a) * r, y + .02, Math.sin(a) * r - .03]));
    }
    if (o.beard) {
      for (let i = 0; i < 13; i++) {
        const a = -1.35 + 2.7 * i / 12;
        L.push(part(blob(.1), hair, [Math.sin(a) * .35, -.2 - Math.cos(a) * .1, Math.cos(a) * .3]));
        if (i > 2 && i < 10) L.push(part(blob(.1), hair, [Math.sin(a) * .24, -.36, Math.cos(a) * .24]));
      }
    }
    if (!o.hat) {
      const K = o.kippah || '#182039';
      L.push(part(new T.SphereGeometry(.33, 24, 8, 0, PI * 2, 0, PI * .37), K, [0, .185, -.07], [-.16, 0, 0], [1, 1, 1]));
      // knitted trim
      for (let i = 0; i < 30; i++) {
        const a = i / 30 * PI * 2, p = V(Math.cos(a) * .306, .135, Math.sin(a) * .306).applyEuler(new T.Euler(-.16, 0, 0));
        L.push(part(bead(.022), i % 2 ? '#8fa6d6' : '#3a508c', [p.x, p.y + .185, p.z - .07]));
      }
    }
    if (o.glasses) for (const s of [-1, 1]) {
      L.push(part(torus(.088, .011), '#141414', [s * .145, .005, .392], [0, s * .32, 0]));
      if (s > 0) L.push(part(cap(.009, .07), '#141414', [0, .015, .41], [0, 0, PI / 2]));
    }
    return L;
  }

  function hatParts() {
    const L = [];
    const H = '#17171a';
    L.push(part(lathe([[.0, .035], [.3, .04], [.46, .02], [.54, .045], [.565, .07], [.54, .075], [.46, .055], [.31, .07], [0, .07]], 36), H, [0, .2, -.07], [-.3, 0, 0]));
    L.push(part(lathe([[.335, 0], [.335, .12], [.32, .25], [.27, .315], [.17, .325], [.08, .29], [0, .28]], 32), H, [0, .245, -.09], [-.3, 0, 0], [1, 1, 1.08]));
    L.push(part(lathe([[.334, 0], [.346, .01], [.345, .085], [.333, .095]], 32), '#050506', [0, .25, -.09], [-.3, 0, 0], [1, 1, 1.08]));
    L.push(part(box(.05, .1, .12, .02), '#050506', [.345, .29, -.08]));
    return L;
  }

  function limb(color, len, r, endColor, foot) {
    const L = [part(cap(r, len), color, [0, -len / 2, 0])];
    if (foot) {
      L.push(part(ball(.115, 14, 10), endColor, [0, -len - .065, .055], [0, 0, 0], [.92, .68, 1.4]));
    } else {
      L.push(part(ball(.084, 12, 10), endColor, [0, -len - .075, 0]));
      L.push(part(blob(.034), endColor, [.02, -len - .05, .075]));
      if (color !== '#f6f4ef') L.push(part(cap(.076, .02), '#f6f4ef', [0, -len - .015, 0]));
    }
    return solid(L);
  }

  /** A two-part limb, so knees and elbows can bend. */
  function jointed(color, r, endColor, foot) {
    const g = new T.Group(), low = new T.Group(), up = foot ? .15 : .15;
    g.add(solid([part(cap(r, up - .03), color, [0, -up / 2, 0])])); low.position.y = -up; low.add(limb(color, .13, r * .97, endColor, foot)); if (!foot) low.children[0].castShadow = false; g.add(low); g.low = low; return g;
  }

  /** A standing toy. o: hat, curly, glasses, beard, coat, shirt, trousers, tie. */
  function person(o) {
    o = Object.assign({ skin: pick(SKIN), hair: pick(HAIR), suit: '#1d1d21', tie: '#17171a' }, given(o));
    const root = new T.Group(), body = new T.Group();
    root.add(body);
    const L = [], sleeve = o.shirtOnly ? '#f6f4ef' : o.suit;
    if (o.shirtOnly) {
      L.push(part(lathe([[0, .38], [.2, .39], [.245, .46], [.25, .58], [.245, .72], [.215, .88], [.13, .97], [0, .99]]), '#f6f4ef', [0, 0, 0], [0, 0, 0], [1.05, 1, .85]));
      L.push(part(lathe([[0, .33], [.215, .36], [.255, .44], [.255, .5], [0, .52]]), '#22222a', [0, 0, 0], [0, 0, 0], [1.05, 1, .86]));
      L.push(part(torus(.252, .02), '#0c0c0e', [0, .5, 0], [PI / 2, 0, 0], [1.06, .87, 1.2]));
      for (let i = 0; i < 3; i++) L.push(part(blob(.014), '#d9d5cb', [0, .6 + i * .1, .215 - i * .012]));
    } else {
      const hem = o.long === false ? .4 : .29;
      L.push(part(lathe([[0, hem + .04], [.26, hem + .02], [.325, hem], [.33, hem + .04], [.285, .5], [.262, .7], [.232, .87], [.14, .97], [0, .99]]), o.suit, [0, 0, 0], [0, 0, 0], [1.05, 1, .88]));
      L.push(part(ball(.13, 16, 12), '#f6f4ef', [0, .82, .13], [-.25, 0, 0], [.62, 1.25, .72]));
      L.push(part(box(.055, .26, .03, .013), o.tie, [0, .79, .222], [-.2, 0, 0]));
      for (const s of [-1, 1]) L.push(part(box(.07, .3, .03, .012), '#2b2b31', [s * .082, .78, .2], [-.2, s * .3, -s * .3]));
      for (let i = 0; i < 2; i++) L.push(part(blob(.018), '#3b3b42', [.03, .58 - i * .12, .245 + i * .015]));
    }
    for (const s of [-1, 1]) L.push(part(box(.12, .05, .06, .02), '#f6f4ef', [s * .055, .955, .1], [.2, s * .35, s * .35]));
    L.push(part(cap(.09, .06), o.skin, [0, .98, 0]));
    body.add(solid(L));

    const arms = [-1, 1].map(s => {
      const a = new T.Group(); a.position.set(s * .245, .87, 0);
      const j = jointed(sleeve, .078, o.skin); a.add(j); a.low = j.low; a.rotation.z = s * .22; body.add(a); return a;
    });
    const legs = [-1, 1].map(s => {
      const g = new T.Group(); g.position.set(s * .125, .44, 0);
      const j = jointed(o.trousers || '#17171b', .098, '#0b0b0d', true); g.add(j); g.low = j.low; body.add(g); return g;
    });
    const head = new T.Group(); head.position.y = 1.36;
    head.add(solid(headParts(o)));
    const face = new T.Mesh(faceGeo, mat.faces.happy); face.scale.set(...HEAD); face.renderOrder = 2;
    head.add(face); body.add(head);
    const hat = new T.Group(); if (o.hat) hat.add(solid(hatParts())); head.add(hat);
    const hold = new T.Group(); hold.position.set(0, .7, .4); body.add(hold);
    return {
      root, body, head, face, arms, legs, hold, hat, sq: 0, sv: 0, lean: 0, voice: rand(105, 190), t: rand(0, 9), holding: false,
      setFace(k) { if (this.mood !== k) { this.mood = k; face.material = mat.faces[k]; } }
    };
  }

  /** A seated regular: one body mesh, one head, a brass pushka or a siddur. */
  function sitter(o) {
    o = Object.assign({ skin: pick(SKIN), hair: pick(HAIR), tie: pick(['#17171a', '#8d1f2a', '#23335c']) }, o);
    lite = true; const root = new T.Group(), body = new T.Group(); root.add(body);
    const S = '#1d1d21', L = [];
    L.push(part(lathe([[0, -.03], [.27, 0], [.29, .1], [.262, .3], [.23, .47], [.14, .57], [0, .59]]), S, [0, 0, 0], [0, 0, 0], [1.05, 1, .88]));
    L.push(part(ball(.13, 14, 10), '#f6f4ef', [0, .42, .13], [-.25, 0, 0], [.6, 1.2, .72]));
    L.push(part(box(.055, .24, .03, .013), o.tie, [0, .39, .222], [-.2, 0, 0]));
    for (const s of [-1, 1]) {
      L.push(part(cap(.1, .22), '#17171b', [s * .13, .05, .24], [PI / 2, 0, 0]));
      L.push(part(cap(.088, .2), '#17171b', [s * .13, -.15, .42]));
      L.push(part(ball(.11, 12, 8), '#0b0b0d', [s * .13, -.33, .48], [0, 0, 0], [.92, .68, 1.4]));
      L.push(part(cap(.075, .16), S, [s * .27, .36, .03], [-.35, 0, s * .25]));
      L.push(part(cap(.07, .14), S, [s * .22, .22, .19], [-1.25, 0, -s * .5]));
      L.push(part(ball(.075, 10, 8), o.skin, [s * .12, .23, .32]));
    }
    L.push(part(cap(.09, .05), o.skin, [0, .58, 0]));
    if (o.item === 'siddur') {
      L.push(part(box(.32, .04, .22, .015), '#7d1f27', [0, .27, .37], [.5, 0, 0]));
      L.push(part(box(.28, .03, .19, .01), '#f7f1df', [0, .295, .37], [.5, 0, 0]));
    }
    body.add(solid(L));
    if (o.item !== 'siddur') {
      const p = pushka(.5); p.position.set(0, .22, .38); body.add(p);
    }
    const head = new T.Group(); head.position.y = .95;
    head.add(solid(headParts(o)));
    const face = new T.Mesh(faceGeo, mat.faces.happy); face.scale.set(...HEAD); face.renderOrder = 2;
    head.add(face); body.add(head);
    lite = false; root.traverse(m => { m.castShadow = false; });            // simple stand-ins cast the crowd's shadows
    return { root, body, head, face, t: rand(0, 9), hop: 0 };
  }

  // ---------- props ----------
  function pushka(s = 1) {
    const g = solid([
      part(box(.38, .3, .3, .04), '#fff', [0, .15, 0]),
      part(box(.42, .07, .34, .03), '#fff', [0, .32, 0]),
      part(box(.34, .03, .26, .012), '#fff', [0, .365, 0]),
      part(box(.4, .03, .32, .012), '#fff', [0, .02, 0])
    ], mat.brass);
    const slot = new T.Mesh(box(.15, .012, .035, .005), mat.slot ||= new T.MeshBasicMaterial({ color: '#2b1a05' }));
    slot.position.y = .382; g.add(slot); g.scale.setScalar(s);
    return g;
  }
  function sheet(w, h, tex, edge = '#fff', d = .035) {
    const g = new T.Group();
    g.add(solid([part(box(w, h, d, .017), edge)], new T.MeshStandardMaterial({ vertexColors: true, roughness: .16 })));
    const f = new T.Mesh(new T.PlaneGeometry(w * .94, h * .94),
      new T.MeshStandardMaterial({ map: tex, roughness: .16 }));
    f.position.z = d / 2 + .002; g.add(f);
    return g;
  }
  function letterProp() {
    const g = sheet(.42, .56, canvasTex(256, 340, (x, w, h) => {
      x.fillStyle = '#fdfcf7'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#23211e'; x.font = '800 25px Figtree, sans-serif'; x.textAlign = 'center';
      x.fillText('To Whom It May', w / 2, 42); x.fillText('Concern', w / 2, 70);
      x.fillStyle = '#a9a69d';
      for (let i = 0; i < 11; i++) x.fillRect(26, 94 + i * 18, i % 4 === 3 ? 120 : 204, 6);
      x.strokeStyle = '#2b50a8'; x.lineWidth = 5; x.beginPath(); x.moveTo(140, 318);
      x.bezierCurveTo(160, 285, 172, 335, 190, 306); x.bezierCurveTo(200, 296, 208, 330, 232, 304); x.stroke();
    }));
    const ring = solid([part(torus(.05, .012), '#26262a', [.12, .29, 0], [0, .9, 0])]); g.add(ring);
    return g;
  }
  function tabletProp() {
    return sheet(.46, .56, canvasTex(256, 312, (x, w, h) => {
      x.fillStyle = '#fbfbfa'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#141414'; x.textAlign = 'center'; x.font = '800 50px Figtree, sans-serif';
      x.fillText('Tap', w / 2, 92); x.fillText('to Pay!', w / 2, 146);
      x.strokeStyle = '#2f7bf0'; x.lineWidth = 11; x.lineCap = 'round';
      for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(w / 2 - 30, 224, 22 + i * 24, -.75, .75); x.stroke(); }
    }), '#f4f4f2', .06);
  }
  function blueprintProp() {
    return sheet(.66, .46, canvasTex(384, 268, (x, w, h) => {
      x.fillStyle = '#2358a6'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 1.5;
      for (let i = 0; i < w; i += 24) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
      x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(70, 116, 244, 100);
      x.beginPath(); x.moveTo(56, 116); x.lineTo(192, 58); x.lineTo(328, 116); x.closePath(); x.stroke();
      x.strokeRect(168, 156, 48, 60); x.strokeRect(96, 142, 42, 38); x.strokeRect(246, 142, 42, 38);
      x.fillStyle = '#fff'; x.font = '800 26px Figtree, sans-serif'; x.textAlign = 'center'; x.fillText('NEW WING', w / 2, 248);
    }), '#2358a6', .03);
  }
  function siddurProp() {
    return solid([
      part(box(.27, .35, .08, .02), '#1f51c9'), part(box(.25, .325, .062, .008), '#f7f1df', [.018, 0, 0]),
      part(box(.03, .355, .086, .012), '#173e9d', [-.125, 0, 0]),
      part(torus(.05, .009), '#e5bd58', [0, .02, .042]), part(box(.13, .018, .01, .003), '#e5bd58', [0, -.09, .042])
    ]);
  }

  let billMat;
  const billGeo = new T.PlaneGeometry(.36, .17, 8, 1);
  { const p = billGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 11) * .03); billGeo.computeVertexNormals(); }
  function bill() {
    billMat ||= new T.MeshStandardMaterial({
      side: T.DoubleSide, roughness: .6, map: canvasTex(256, 120, (x, w, h) => {
        x.fillStyle = '#7fae76'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2f6135'; x.lineWidth = 5; x.strokeRect(9, 9, w - 18, h - 18);
        x.fillStyle = '#b9d6ab'; x.beginPath(); x.ellipse(w / 2, h / 2, 34, 42, 0, 0, 7); x.fill(); x.lineWidth = 3; x.stroke();
        x.fillStyle = '#2f6135'; x.font = '800 44px Figtree, sans-serif'; x.textAlign = 'center'; x.fillText('$', w / 2, h / 2 + 16);
        x.font = '800 28px Figtree, sans-serif'; for (const [a, b] of [[32, 40], [224, 40], [32, 102], [224, 102]]) x.fillText('1', a, b);
      })
    });
    const m = new T.Mesh(billGeo, billMat); m.castShadow = true; return m;
  }

  let heartGeo, heartMat;
  function heart() {
    if (!heartGeo) {
      const s = new T.Shape(); s.moveTo(0, -.5);
      s.bezierCurveTo(-.9, .1, -.5, .75, 0, .32); s.bezierCurveTo(.5, .75, .9, .1, 0, -.5);
      heartGeo = new T.ExtrudeGeometry(s, { depth: .16, bevelSize: .07, bevelThickness: .07, bevelSegments: 3, curveSegments: 10 });
      heartGeo.center(); heartMat = new T.MeshStandardMaterial({ color: '#ea3b4c', roughness: .22 });
    }
    return new T.Mesh(heartGeo, heartMat);
  }

  /** Auction-style pledge paddle on a raised arm. */
  function paddle(txt) {
    const g = new T.Group();
    g.add(solid([part(cap(.075, .42), '#1d1d21', [0, .12, 0]), part(cap(.076, .02), '#f6f4ef', [0, .37, 0]), part(ball(.085, 10, 8), '#f3c19c', [0, .46, 0]), part(cap(.022, .2), '#8a5a35', [0, .62, 0]), part(new T.CylinderGeometry(.29, .29, .04, 28), '#ffffff', [0, .96, 0], [PI / 2, 0, 0])]));
    const f = new T.Mesh(new T.CircleGeometry(.27, 28), new T.MeshBasicMaterial({ map: canvasTex(128, 128, (x, w) => {
      x.fillStyle = '#fdfcf9'; x.fillRect(0, 0, w, w); x.strokeStyle = '#1f51c9'; x.lineWidth = 7; x.beginPath(); x.arc(w / 2, w / 2, 53, 0, 7); x.stroke();
      x.fillStyle = '#17171b'; x.font = `800 ${txt.length > 3 ? 42 : txt.length > 2 ? 54 : 66}px Figtree, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, w / 2 + 4);
    }) }));
    f.position.set(0, .96, .023); g.add(f); g.rotation.x = -.55; return g;
  }
  /** The gabbai's hand klopping on his shtender: this shul's gavel. */
  function klopper() {
    const g = new T.Group(), arm = new T.Group();
    g.add(solid([part(box(1.5, .14, .9, .04), '#7b4b33', [0, -.07, 0]), part(box(1.36, 1.2, .8, .04), '#573120', [0, -.72, 0]), part(box(1.0, .7, .84, .05), '#6b3f2a', [0, -.7, 0])], mat.wood));
    g.add(solid([part(torus(.14, .02), '#fff', [0, -.62, .43])], mat.brass));
    arm.position.set(1.15, .3, 0);
    arm.add(solid([part(cap(.17, .75), '#1d1d21', [-.12, .02, 0], [0, 0, PI / 2]), part(cap(.175, .07), '#f6f4ef', [-.64, .02, 0], [0, 0, PI / 2]), part(ball(.23, 16, 12), '#f3c19c', [-.93, 0, 0], [0, 0, 0], [1, .9, .95]),
      ...[-1, 0, 1].map(i => part(ball(.085, 10, 8), '#f3c19c', [-1.1, .02, i * .12])), part(ball(.08, 10, 8), '#f3c19c', [-.93, .06, .2])]));
    const ring = new T.Mesh(new T.RingGeometry(.8, 1, 40), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.set(0, .02, 0); g.add(ring);
    g.add(arm); g.arm = arm; g.ring = ring; return g;
  }

  // ---------- checkpoint ring ----------
  function ring() {
    const g = new T.Group();
    const glow = new T.Mesh(new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, map: canvasTex(256, 256, (x, w) => {
        const r = x.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2);
        r.addColorStop(0, 'rgba(255,196,50,.18)'); r.addColorStop(.72, 'rgba(255,186,34,.5)');
        r.addColorStop(.86, 'rgba(255,190,50,.42)'); r.addColorStop(1, 'rgba(255,200,70,0)');
        x.fillStyle = r; x.fillRect(0, 0, w, w);
      })
    }));
    glow.rotation.x = -PI / 2; glow.position.y = .012; glow.scale.setScalar(1.12); g.add(glow);
    const m = new T.MeshStandardMaterial({ color: '#ff9f0a', emissive: '#f07c00', emissiveIntensity: .55, roughness: .2, metalness: .4 });
    const t = new T.Mesh(torus(.82, .05), m); t.rotation.x = PI / 2; t.position.y = .035; g.add(t);
    const beam = new T.Mesh(new T.CylinderGeometry(.82, .82, 1, 40, 1, true), new T.MeshBasicMaterial({
      transparent: true, side: T.DoubleSide, depthWrite: false, map: canvasTex(4, 128, (x, w, h) => {
        const r = x.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(255,190,40,0)'); r.addColorStop(1, 'rgba(255,190,40,.5)');
        x.fillStyle = r; x.fillRect(0, 0, w, h);
      })
    }));
    beam.position.y = .5; g.add(beam);
    // dwell progress drawn as a filling disc
    const fill = new T.Mesh(new T.CircleGeometry(.78, 40), new T.MeshBasicMaterial({ color: '#ffc02e', transparent: true, opacity: .55, depthWrite: false }));
    fill.rotation.x = -PI / 2; fill.position.y = .018; g.add(fill);
    const label = new T.Mesh(new T.PlaneGeometry(2.7, .8), new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    label.rotation.x = -PI / 2; label.position.set(0, .03, 1.22); g.add(label);
    const book = siddurProp(); book.scale.setScalar(1.5); book.position.y = .75; g.add(book);
    const cache = {};
    return {
      g, beam, fill, book, glow, label: () => label.material.map,
      setLabel(s) {
        label.material.map = cache[s] ||= canvasTex(512, 128, (x, w, h) => {
          x.font = '800 66px Figtree, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.lineWidth = 16; x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,.92)'; x.strokeText(s, w / 2, h / 2);
          x.fillStyle = '#5a3500'; x.fillText(s, w / 2, h / 2);
        });
        label.material.needsUpdate = true;
      }
    };
  }

  // ---------- split-flap board ----------
  class Flap {
    constructor() {
      this.W = 1280; this.H = 500; const K = matchMedia('(pointer: coarse)').matches ? .55 : .8; this.K = K; this.glyphs = {};
      this.c = document.createElement('canvas'); this.c.width = this.W * K; this.c.height = this.H * K;
      this.x = this.c.getContext('2d'); this.x.scale(K, K);
      this.tex = new T.CanvasTexture(this.c); this.tex.colorSpace = T.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = T.LinearFilter;
      const row = (n, x, y, w, h, gap, font, ink) => Array.from({ length: n }, (_, i) =>
        ({ x: x + i * (w + gap), y, w, h, cur: ' ', to: ' ', q: [], p: 0, wait: 0, font, ink }));
      this.top = row(10, 30, 30, 114, 270, 8.5, 188, '#f8f5ea');
      this.low = row(16, 30, 330, 69, 140, 7.7, 92, '#ffc63d');
      const g = this.x.createLinearGradient(0, 0, 0, this.H); g.addColorStop(0, '#0b0b0c'); g.addColorStop(1, '#141416');
      this.x.fillStyle = g; this.x.fillRect(0, 0, this.W, this.H);
      for (const c of [...this.top, ...this.low]) this.draw(c);
      this.onflip = null;
    }
    set(row, s) {
      const cells = this[row], pad = Math.floor((cells.length - s.length) / 2);
      s = (' '.repeat(Math.max(0, pad)) + s).padEnd(cells.length).slice(0, cells.length);
      cells.forEach((c, i) => {
        if (c.to === s[i]) return;
        c.to = s[i]; c.wait = i * .022;
        const set = row === 'top' ? '0123456789' : 'ABCDEFGHIKLMNOPRSTUY';
        c.q = [pick(set), pick(set), s[i]];
      });
    }
    update(dt) {
      let dirty = false, flips = 0;
      for (const c of [...this.top, ...this.low]) {
        if (!c.q.length) continue;
        if (c.wait > 0) { c.wait -= dt; continue; }
        c.p += dt * 13; dirty = true;
        if (c.p >= 1) { c.cur = c.q.shift(); c.p = 0; flips++; }
        this.draw(c);
      }
      this.stale ||= dirty; this.odd = !this.odd; if (this.stale && this.odd) { this.tex.needsUpdate = true; this.stale = false; }
      if (flips && this.onflip) this.onflip(flips);
    }
    /** Each letter is painted once, then reused for every flip. */
    glyph(c, ch) {
      return this.glyphs[ch + c.font] ||= (() => {
        const k = document.createElement('canvas'), K = this.K; k.width = Math.ceil(c.w * K); k.height = Math.ceil(c.h * K); const x = k.getContext('2d'); x.scale(K, K);
        const g = x.createLinearGradient(0, 0, 0, c.h); g.addColorStop(0, '#34343a'); g.addColorStop(.49, '#202024'); g.addColorStop(.51, '#2c2c31'); g.addColorStop(1, '#19191c');
        x.fillStyle = g; x.beginPath(); x.roundRect(0, 0, c.w, c.h, 12); x.fill();
        x.fillStyle = c.ink; x.font = `800 ${c.font}px Figtree, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, c.w / 2, c.h / 2 + c.font * .035); return k;
      })();
    }
    half(c, ch, top, sy) {
      const k = this.glyph(c, ch), h2 = c.h / 2, m = c.y + h2, d = h2 * sy, x = this.x; if (d < .5) return;
      x.drawImage(k, 0, top ? 0 : k.height / 2, k.width, k.height / 2, c.x, top ? m - d : m, c.w, d);
      if (sy < 1) { x.fillStyle = `rgba(0,0,0,${.5 * (1 - sy)})`; x.fillRect(c.x, top ? m - d : m, c.w, d); }
    }
    draw(c) {
      const next = c.q.length ? c.q[0] : c.cur;
      this.x.fillStyle = '#0b0b0c'; this.x.fillRect(c.x - 1, c.y - 1, c.w + 2, c.h + 2);
      this.half(c, next, true, 1); this.half(c, c.cur, false, 1);
      if (c.p > 0) { if (c.p < .5) this.half(c, c.cur, true, 1 - c.p * 2); else this.half(c, next, false, c.p * 2 - 1); }
      this.x.fillStyle = '#050506'; this.x.fillRect(c.x, c.y + c.h / 2 - 2, c.w, 4);
    }
  }

  // ---------- the shul ----------
  const ROOM = { x: 3.15, zMin: -5.7, zMax: 4.75, wall: -6.5 };
  const BIMAH = { x: 0, z: 2.1, hx: .92, hz: .58 };

  function shul(scene) {
    mat.wood = new T.MeshStandardMaterial({
      vertexColors: true, roughness: .5, map: canvasTex(256, 256, (x, w, h) => {
        x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
          x.strokeStyle = `rgba(40,16,6,${rand(.05, .26)})`; x.lineWidth = rand(.6, 2.6); const y = rand(0, h);
          x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(80, y + rand(-7, 7), 170, y + rand(-7, 7), w, y); x.stroke();
        }
      })
    });
    const W1 = '#6b3f2a', W2 = '#573120', W3 = '#7b4b33';

    const floorTex = canvasTex(1024, 1024, (x, w) => {
      const n = 4, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const v = 146 + Math.floor(rand(-4, 4)); x.fillStyle = `rgb(${v},${v - 3},${v - 7})`; x.fillRect(i * s, j * s, s, s);
        for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(90,80,65,${rand(.01, .05)})`; x.fillRect(i * s + rand(0, s), j * s + rand(0, s), rand(1, 3), rand(1, 3)); }
      }
      x.fillStyle = '#87817a'; for (let i = 0; i < n; i++) { x.fillRect(i * s - 2, 0, 4, w); x.fillRect(0, i * s - 2, w, 4); }
    });
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(10, 10);
    const floor = new T.Mesh(new T.PlaneGeometry(48, 48), new T.MeshStandardMaterial({ map: floorTex, roughness: .48 }));
    floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);

    // light that spills in whenever the doors fly open
    const spill = new T.Mesh(new T.PlaneGeometry(6.4, 4.6), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, map: canvasTex(256, 256, (x, w, h) => {
      const r = x.createRadialGradient(w / 2, 0, 10, w / 2, 0, h * .95); r.addColorStop(0, 'rgba(255,250,232,1)'); r.addColorStop(.35, 'rgba(255,248,226,.75)'); r.addColorStop(1, 'rgba(255,246,220,0)');
      x.fillStyle = r; x.beginPath(); x.moveTo(w * .34, 0); x.lineTo(w * .66, 0); x.lineTo(w, h); x.lineTo(0, h); x.fill();
    }) }));
    spill.rotation.x = -PI / 2; spill.position.set(0, .02, ROOM.wall + 2.45); scene.add(spill);

    const wall = new T.Mesh(new T.PlaneGeometry(60, 14), new T.MeshStandardMaterial({ color: '#d3cdc5', roughness: .95 }));
    wall.position.set(0, 7, ROOM.wall); wall.receiveShadow = true; scene.add(wall);
    scene.add(solid([part(box(60, .3, .1, .03), '#e6e1d9', [0, .15, ROOM.wall + .05]), part(box(60, .06, .14, .02), '#f0ece5', [0, .31, ROOM.wall + .06])]));

    // doors, hinged so they can swing for every new arrival
    const dz = ROOM.wall + .1, frame = [];
    for (const s of [-1, 1]) frame.push(part(box(.2, 2.95, .28, .03), W2, [s * 1.2, 1.47, dz]));
    frame.push(part(box(2.75, .24, .34, .04), W2, [0, 2.98, dz]));
    scene.add(solid(frame, mat.wood));
    const dark = new T.Mesh(new T.PlaneGeometry(2.3, 2.9), new T.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false }));
    dark.position.set(0, 1.45, ROOM.wall + .012); scene.add(dark);
    const doors = [-1, 1].map(s => {
      const h = new T.Group(); h.position.set(s * 1.1, 0, dz); const L = [part(box(1.08, 2.84, .12, .02), W1, [-s * .54, 1.44, 0])];
      for (const y of [.5, 1.42, 2.34]) {
        L.push(part(box(.82, .72, .15, .03), W2, [-s * .56, y, .012]));
        L.push(part(box(.64, .54, .18, .05), W3, [-s * .56, y, .012]));
      }
      h.add(solid(L, mat.wood));
      h.add(solid([part(cap(.03, .52), '#fff', [-s * .98, 1.4, .17]), part(blob(.04), '#fff', [-s * .98, 1.13, .12]), part(blob(.04), '#fff', [-s * .98, 1.67, .12])], mat.brass));
      scene.add(h); return { h, s };
    });

    // board
    const board = new T.Group(), flap = new Flap();
    board.position.set(0, 4.5, ROOM.wall + .75); board.rotation.x = -.5;
    board.add(solid([part(box(5.5, 2.36, .24, .12), '#101012')], new T.MeshStandardMaterial({ vertexColors: true, roughness: .3 })));
    board.add(solid([
      part(box(5.62, .07, .3, .03), '#fff', [0, 1.17, 0]), part(box(5.62, .07, .3, .03), '#fff', [0, -1.17, 0]),
      part(box(.07, 2.36, .3, .03), '#fff', [-2.79, 0, 0]), part(box(.07, 2.36, .3, .03), '#fff', [2.79, 0, 0]),
      part(box(5.16, .035, .27, .01), '#fff', [0, 1.0, 0]), part(box(5.16, .035, .27, .01), '#fff', [0, -1.0, 0]),
      part(box(.035, 2.03, .27, .01), '#fff', [-2.57, 0, 0]), part(box(.035, 2.03, .27, .01), '#fff', [2.57, 0, 0])
    ], mat.brass));
    const scr = new T.Mesh(new T.PlaneGeometry(5.06, 1.976), new T.MeshBasicMaterial({ map: flap.tex, toneMapped: false }));
    scr.position.z = .124; board.add(scr);
    const pts = [];
    for (let i = 0; i <= 16; i++) for (const y of [-1.085, 1.085]) pts.push([-2.68 + i * .335, y]);
    for (let i = 1; i < 7; i++) for (const x of [-2.68, 2.68]) pts.push([x, -1.085 + i * .31]);
    const bulbM = new T.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb52e', emissiveIntensity: .8, roughness: .3 });
    const bulbs = new T.InstancedMesh(blob(.042), bulbM, pts.length);
    pts.forEach((p, i) => bulbs.setMatrixAt(i, new T.Matrix4().makeTranslation(p[0], p[1], .13))); board.add(bulbs);
    const chain = []; for (const s of [-1, 1]) for (let i = 0; i < 26; i++)
      chain.push(part(new T.TorusGeometry(.055, .016, 6, 12), '#fff', [s * 2.1, 1.25 + i * .085, 0], [0, i % 2 ? PI / 2 : 0, 0], [.75, 1, 1]));
    board.add(solid(chain, mat.brass)); scene.add(board);

    // bimah
    const b = new T.Group(); b.position.set(BIMAH.x, 0, BIMAH.z);
    const B = [part(box(1.6, .82, .92, .04), W2, [0, .44, 0]), part(box(1.76, .12, 1.08, .03), W1, [0, .06, 0]), part(box(1.76, .1, 1.08, .03), W3, [0, .88, 0])];
    for (const s of [-1, 1]) {
      B.push(part(box(.08, .16, 1.08, .025), W1, [s * .84, .97, 0])); B.push(part(box(1.76, .16, .08, .025), W1, [0, .97, s * .5]));
      B.push(part(box(.52, .54, .06, .03), W1, [s * .32, .45, .46])); B.push(part(box(.36, .38, .09, .04), W3, [s * .32, .45, .46]));
      B.push(part(box(.12, .84, .12, .03), W3, [s * .76, .45, .44]));
    }
    b.add(solid(B, mat.wood));
    b.add(solid([-1, 1].map(s => part(cap(.02, .16), '#fff', [s * .09, .47, .52])), mat.brass)); scene.add(b);

    // pews and regulars
    const people = [], P = [];
    const seat = (x, z, yaw, o) => {
      const s = sitter(o); s.root.position.set(x, .54, z); s.root.rotation.y = yaw; s.root.scale.setScalar(1.12);
      s.yaw = yaw; scene.add(s.root); people.push(s); s.voice = rand(95, 190); s.sq = s.sv = 0;
      s.paddle = paddle(pick(['18', '36', '54', '72', '180', '360', '1800'])); s.paddle.position.set(x + (Math.abs(yaw) > 3 ? .36 : -Math.sign(x) * .28), 1.25, z + .1); s.paddle.visible = false; s.raise = 0; s.up = 0; scene.add(s.paddle);
    };
    const greys = [2, 6, 11, 14, 16, 21];
    const look = i => ({
      hair: greys.includes(i) ? '#ece9e2' : pick(HAIR), curly: Math.random() < .5, glasses: [0, 1, 2, 9, 14].includes(i),
      kippah: pick(['#182039', '#17171c', '#1b2a52']), item: i % 4 === 3 ? 'siddur' : 'pushka', beard: [6, 11].includes(i)
    });
    let id = 0;
    for (const s of [-1, 1]) {
      const len = 10.9;
      P.push(part(box(.74, .1, len, .03), W1, [s * 4.05, .5, -.35])); P.push(part(box(.1, .95, len, .03), W2, [s * 4.45, .82, -.35], [0, 0, -s * .1]));
      P.push(part(box(.16, .08, len, .03), W3, [s * 4.5, 1.3, -.35])); P.push(part(box(.08, .42, len, .02), W2, [s * 3.78, .27, -.35]));
      for (let i = 0; i < 9; i++) P.push(part(box(.72, .5, .09, .025), W2, [s * 4.05, .25, -5.7 + i * 1.338]));
      for (let i = 0; i < 8; i++) seat(s * 4.02, -5.08 + i * 1.34, -s * PI / 2, look(id++));
    }
    for (const s of [-1, 1]) {
      P.push(part(box(3.1, .1, .74, .03), W1, [s * 2.75, .5, 6.55])); P.push(part(box(3.1, .5, .1, .03), W2, [s * 2.75, .74, 6.95], [.1, 0, 0]));
      P.push(part(box(3.1, .08, .16, .03), W3, [s * 2.75, 1.0, 6.98])); P.push(part(box(3.1, .42, .08, .02), W2, [s * 2.75, .27, 6.28]));
      for (const e of [-1, 1]) P.push(part(box(.1, .98, .84, .03), W2, [s * 2.75 + e * 1.56, .49, 6.58]));
      for (let i = 0; i < 3; i++) seat(s * 2.75 + (i - 1) * .98, 6.5, PI, look(id++));
    }
    scene.add(solid(P, mat.wood));
    const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), q = new T.Quaternion();
    for (const [y, rx, ry] of [[1.52, .43, .4], [.9, .3, .42]]) {
      const m = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), ghost, people.length); m.castShadow = true;
      people.forEach((s, i) => m.setMatrixAt(i, new T.Matrix4().compose(V(s.root.position.x, y + .06, s.root.position.z), q, V(rx, ry, rx)))); m.computeBoundingSphere(); scene.add(m);
    }

    // the dedication plaque that ends every run
    const plaqueTex = canvasTex(768, 560, () => {});
    const pl = new T.Group();
    pl.add(solid([part(box(2.0, 1.48, .12, .05), W2)], mat.wood));
    pl.add(solid([part(box(1.84, 1.32, .1, .04), '#fff', [0, 0, .04])], mat.brass));
    const pf = new T.Mesh(new T.PlaneGeometry(1.78, 1.27), new T.MeshStandardMaterial({ map: plaqueTex, transparent: true, roughness: .35, metalness: .3 }));
    pf.position.z = .094; pl.add(pf);
    pl.add(solid([-1, 1].flatMap(a => [-1, 1].map(c => part(ball(.05, 12, 8), '#fff', [a * .84, c * .58, .1], [0, 0, 0], [1, 1, .6]))), mat.brass));
    pl.visible = false; scene.add(pl);

    return { spill, doors, flap, bulbM, people, plaque: pl, plaqueTex, board, open: 0 };
  }

  window.Models = { mat, part, solid, person, klopper, pushka, letterProp, tabletProp, blueprintProp, siddurProp, bill, heart, ring, shul, buildFaces, ROOM, BIMAH, rand, pick, canvasTex };
})();
