/* Carpet: the meshulachim trail satin ribbons over the floor as they chase you.
   By the end of a run the floor is a one-off weave, which becomes "the new
   carpet" on the dedication card. Also draws the 3D plaque's engraving. */
(function () {
  const PPU = 128, X0 = -3.5, Z0 = -6.05, W = 7, D = 12.1, BASE = '#f1ede5';   // pixels per unit and floor rectangle
  // The weave lives in a texture on the graphics chip. Each frame only the few new
  // triangles are sent, so a long run costs no more than a short one.
  const rt = new THREE.WebGLRenderTarget(W * PPU, Math.round(D * PPU), { depthBuffer: false, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace });
  const MAX = 30000, pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aCol = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos); geo.setAttribute('tint', aCol);
  const ink = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 tint; varying vec4 v; void main() { v = tint; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec4 v; void main() { gl_FragColor = v; }'
  })); ink.frustumCulled = false;
  const inkScene = new THREE.Scene(), inkCam = new THREE.Camera(); inkScene.add(ink);
  let n = 0, wipe = true;
  const tints = {}, tint = css => tints[css] ||= new THREE.Color(css);
  function vert(wx, wz, c, a) {
    if (n >= MAX) return; const i = n * 3, j = n * 4;
    pos[i] = (wx - X0) / W * 2 - 1; pos[i + 1] = 1 - (wz - Z0) / D * 2; col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b; col[j + 3] = a; n++;
  }

  /** One ribbon: a strip of slightly different strands with soft edges, like bristles in paint. */
  class Ribbon {
    constructor(color, width, gaps = 0) {
      const k = Math.max(5, Math.round(width * 26)), base = new THREE.Color(color), hsl = {}, shade = new THREE.Color('#5a4028');
      base.getHSL(hsl, THREE.SRGBColorSpace); this.h = width / 2; this.cols = []; let open = false, last;
      const add = (u, c, a, link) => this.cols.push({ u, c, a, link }), f = .022 / this.h;
      for (let i = 0; i < k; i++) {
        const u = i / (k - 1) * 2 - 1, gap = gaps && Math.floor((u + 1) / 2 * (gaps * 2 + 1)) % 2;
        if (gap) { if (open) add(last.u + f, last.c, 0, true); open = false; continue; }
        const sheen = Math.exp(-((u + .3) ** 2) / .05) * .1 - Math.abs(u) ** 3 * .08 + (Math.random() - .5) * .2;
        const c = new THREE.Color().setHSL(hsl.h + (Math.random() - .5) * .02, hsl.s, Math.min(.93, Math.max(.08, hsl.l + sheen)), THREE.SRGBColorSpace);
        if (!open) { add(u - f * 3, shade, 0, false); add(u - f, shade, .2, true); add(u, c, 1, true); } else add(u, c, 1, true);
        open = true; last = { u, c };
      }
      if (open) { add(last.u + f, shade, .2, true); add(last.u + f * 3, shade, 0, true); }
    }
    lift() { this.p = null; }
    to(x, z) {
      const p = this.p; if (!p) { this.p = { x, z }; return; }
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .04) return;
      let nx = -dz / d, nz = dx / d;
      if (p.nx !== undefined) { nx = p.nx * .6 + nx * .4; nz = p.nz * .6 + nz * .4; const m = Math.hypot(nx, nz) || 1; nx /= m; nz /= m; }     // ease the edge round corners
      const ox = p.nx ?? nx, oz = p.nz ?? nz, h = this.h, C = this.cols;
      for (let i = 1; i < C.length; i++) {
        const a = C[i - 1], b = C[i]; if (!b.link) continue; const u = a.u * h, v = b.u * h;
        vert(p.x + ox * u, p.z + oz * u, a.c, a.a); vert(x + nx * u, z + nz * u, a.c, a.a); vert(x + nx * v, z + nz * v, b.c, b.a);
        vert(p.x + ox * u, p.z + oz * u, a.c, a.a); vert(x + nx * v, z + nz * v, b.c, b.a); vert(p.x + ox * v, p.z + oz * v, b.c, b.a);
      }
      this.p = { x, z, nx, nz };
    }
  }

  const Carpet = {
    Ribbon, texture: rt.texture,
    mesh() {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: rt.texture, roughness: .42 }));
      m.rotation.x = -Math.PI / 2; m.position.set(X0 + W / 2, .006, Z0 + D / 2); m.receiveShadow = true; return m;
    },
    clear() { n = 0; wipe = true; },
    /** A dropped bill stays where it landed and gets woven in. */
    bill(wx, wz, a) {
      const cs = Math.cos(a), sn = Math.sin(a), q = (w, h, c, o = 0, al = 1) => { const P = [[-w, -h], [w, -h], [w, h], [-w, -h], [w, h], [-w, h]]; for (const [u, v] of P) vert(wx + o + u * cs - v * sn, wz + o + u * sn + v * cs, tint(c), al); };
      q(.18, .09, '#281409', .025, .2); q(.17, .082, '#2f6135'); q(.155, .067, '#8fbd84'); q(.04, .045, '#2f6135'); q(.024, .03, '#cfe3c4');
    },
    /** Splatter: one drop, or a lobed splat where someone lands. */
    dot(wx, wz, color, r = .05) {
      const c = tint(color), e = .7 + Math.random() * .5, t = Math.random() * 3, cs = Math.cos(t), sn = Math.sin(t), N = r > .12 ? 20 : 9, f = 1 + .018 / r;
      const at = (a, k) => { const u = Math.cos(a) * r * k, v = Math.sin(a) * r * e * k; return [wx + u * cs - v * sn, wz + u * sn + v * cs]; };
      for (let i = 0; i < N; i++) {
        const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, p = at(a, 1), q = at(b, 1), P = at(a, f), Q = at(b, f);
        vert(wx, wz, c, 1); vert(...p, c, 1); vert(...q, c, 1); vert(...p, c, 1); vert(...P, c, 0); vert(...Q, c, 0); vert(...p, c, 1); vert(...Q, c, 0); vert(...q, c, 1);
      }
    },
    splat(wx, wz, color, r = .4) {
      const k = 9; for (let i = 0; i < k; i++) { const a = i / k * 6.283 + Math.random() * .5, d = r * (.35 + Math.random() * .4); Carpet.dot(wx + Math.cos(a) * d, wz + Math.sin(a) * d, color, r * (.3 + Math.random() * .22)); if (i % 2) Carpet.dot(wx + Math.cos(a) * r * (1.4 + Math.random()), wz + Math.sin(a) * r * (1.4 + Math.random()), color, r * .13); }
      Carpet.dot(wx, wz, color, r * .62);
    },
    /** Send this frame's new triangles to the weave. */
    flush(gl) {
      if (!n && !wipe) return; const auto = gl.autoClear, was = gl.getRenderTarget(); gl.autoClear = false; gl.setRenderTarget(rt);
      if (wipe) { const k = gl.getClearColor(new THREE.Color()), a = gl.getClearAlpha(); gl.setClearColor(BASE, 1); gl.clear(true, false, false); gl.setClearColor(k, a); wipe = false; }
      if (n) { for (const [q, k] of [[aPos, 3], [aCol, 4]]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * k); q.needsUpdate = true; } geo.setDrawRange(0, n); gl.render(inkScene, inkCam); n = 0; }
      gl.setRenderTarget(was); gl.autoClear = auto;
    },
    /** Copy the finished weave to a normal canvas for the card. */
    snapshot(gl) {
      Carpet.flush(gl); const w = rt.width, h = rt.height, px = new Uint8Array(w * h * 4); gl.readRenderTargetPixels(rt, 0, 0, w, h, px);
      const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'), im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); return k;
    },

    engrave(texture, r) {
      const k = texture.image, g = k.getContext('2d'); g.clearRect(0, 0, k.width, k.height);
      lines(g, k.width, k.height, r, 1); texture.needsUpdate = true;
    },

    card(r, weave) {
      const w = 1080, h = 1720, k = document.createElement('canvas'); k.width = w; k.height = h;
      const g = k.getContext('2d');
      g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(120,95,50,${Math.random() * .055})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 2); }
      g.textAlign = 'center'; g.fillStyle = '#2b2018'; g.font = 'italic 800 46px Figtree, sans-serif'; g.fillText('Just a Quick Mincha', w / 2, 78);

      // the carpet, laid sideways so the whole run fits
      const cw = 944, ch = 546, cx = (w - cw) / 2, cy = 124;
      g.save(); g.shadowColor = 'rgba(50,30,10,.4)'; g.shadowBlur = 26; g.shadowOffsetY = 12; g.fillStyle = '#22305f'; g.fillRect(cx, cy, cw, ch); g.restore();
      g.strokeStyle = '#e9dfc4'; g.lineWidth = 3;
      for (let y = cy + 4; y < cy + ch; y += 9) for (const s of [0, 1]) {
        const a = s ? cx + cw : cx; g.beginPath(); g.moveTo(a, y); g.lineTo(a + (s ? 22 : -22), y + (y % 2 ? 3 : -2)); g.stroke();
      }
      g.strokeStyle = '#d6a63f'; g.lineWidth = 4; g.strokeRect(cx + 9, cy + 9, cw - 18, ch - 18); g.strokeRect(cx + 29, cy + 29, cw - 58, ch - 58);
      g.fillStyle = '#d6a63f';
      const dot = (a, b) => { g.save(); g.translate(a, b); g.rotate(Math.PI / 4); g.fillRect(-4.5, -4.5, 9, 9); g.restore(); };
      for (let i = 0; i <= 44; i++) for (const b of [cy + 19, cy + ch - 19]) dot(cx + 19 + i * (cw - 38) / 44, b);
      for (let i = 1; i < 25; i++) for (const a of [cx + 19, cx + cw - 19]) dot(a, cy + 19 + i * (ch - 38) / 25);
      g.save(); const iw = cw - 72, ih = ch - 72; g.translate(cx + 36, cy + 36); g.fillStyle = '#f1ece0'; g.fillRect(0, 0, iw, ih);
      g.beginPath(); g.rect(0, 0, iw, ih); g.clip();
      g.translate(0, ih); g.rotate(-Math.PI / 2); g.drawImage(weave, 0, 0, ih, iw);
      g.globalAlpha = .07; g.fillStyle = '#000'; for (let i = 0; i < iw; i += 4) g.fillRect(0, i, ih, 1.4); g.restore();
      g.fillStyle = '#6d5d49'; g.font = '800 27px Figtree, sans-serif'; g.fillText('The new carpet, woven from this exact run', w / 2, cy + ch + 46);

      // brass plaque
      const py = 754, ph = 610, px = 68, pw = w - 136;
      g.save(); g.shadowColor = 'rgba(40,20,5,.5)'; g.shadowBlur = 30; g.shadowOffsetY = 14; g.fillStyle = '#4c2a1b'; g.beginPath(); g.roundRect(px, py, pw, ph, 18); g.fill(); g.restore();
      const b = g.createLinearGradient(px, py, px + pw, py + ph);
      [[0, '#f3d480'], [.22, '#c9962f'], [.42, '#f7e0a0'], [.6, '#d2a03a'], [.82, '#efcb71'], [1, '#b17f22']].forEach(s => b.addColorStop(...s));
      g.fillStyle = b; g.beginPath(); g.roundRect(px + 22, py + 22, pw - 44, ph - 44, 10); g.fill();
      g.globalAlpha = .1; for (let i = 0; i < 170; i++) { g.fillStyle = i % 2 ? '#fff' : '#6b4408'; g.fillRect(px + 24, py + 24 + i * 3.32, pw - 48, 1); } g.globalAlpha = 1;
      for (const a of [px + 52, px + pw - 52]) for (const d of [py + 52, py + ph - 52]) {
        g.fillStyle = '#8a5f16'; g.beginPath(); g.arc(a, d + 2, 13, 0, 7); g.fill(); g.fillStyle = '#f4d98c'; g.beginPath(); g.arc(a, d, 11, 0, 7); g.fill();
        g.strokeStyle = '#8a5f16'; g.lineWidth = 3; g.beginPath(); g.moveTo(a - 7, d - 5); g.lineTo(a + 7, d + 5); g.stroke();
      }
      g.save(); g.translate(px + 22, py + 22); lines(g, pw - 44, ph - 44, r, 0); g.restore();

      // run stickers
      const st = r.stickers.slice(0, 3), cols = ['#1f51c9', '#d8343f', '#2c8a57'], sw = 304;
      st.forEach((s, i) => {
        const sx = w / 2 + (i - (st.length - 1) / 2) * (sw + 14), sy = 1494;
        g.save(); g.translate(sx, sy); g.rotate([-.035, .025, -.02][i]); g.shadowColor = 'rgba(40,20,5,.35)'; g.shadowBlur = 12; g.shadowOffsetY = 5;
        g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-sw / 2, -82, sw, 164, 26); g.fill(); g.shadowColor = 'transparent';
        g.fillStyle = cols[i]; g.beginPath(); g.roundRect(-sw / 2 + 9, -73, sw - 18, 146, 19); g.fill(); g.fillStyle = '#fff';
        wrap(g, s, sw - 44, 31, 'italic 800 31px Figtree, sans-serif', 36); g.restore();
      });
      g.fillStyle = '#6d5d49'; g.font = '800 27px Figtree, sans-serif';
      g.fillText(`Lasted ${r.time} seconds. Reached minyan ${r.wave}.`, w / 2, 1656);
      return k;
    }
  };

  function wrap(g, s, max, size, font, lh) {
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const out = ['']; for (const w of s.split(' ')) {
      const t = (out[out.length - 1] + ' ' + w).trim();
      if (g.measureText(t).width > max && out[out.length - 1]) out.push(w); else out[out.length - 1] = t;
    }
    out.forEach((l, i) => g.fillText(l, 0, (i - (out.length - 1) / 2) * lh)); g.textBaseline = 'alphabetic';
  }
  function fit(g, s, max, size, face) { do { g.font = `700 ${size}px ${face}`; size -= 2; } while (g.measureText(s).width > max && size > 12); }
  /** Engraved text, shared by the 3D plaque and the card. */
  function lines(g, w, h, r) {
    const F = 'Cinzel, Georgia, serif', k = h / 566; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const put = (s, y, size, max = .84) => {
      fit(g, s, w * max, size * k, F);
      g.fillStyle = 'rgba(255,245,205,.75)'; g.fillText(s, w / 2, y * k + 2 * k); g.fillStyle = '#3d2405'; g.fillText(s, w / 2, y * k);
    };
    put('This carpet, and the', 78, 30); put(r.wing, 142, 58, .9); put('dedicated by', 192, 28); put('The Anonymous Mincha Visitor', 248, 46, .9); put(String(r.year), 296, 32);
    g.fillStyle = 'rgba(61,36,5,.55)'; g.fillRect(w * .14, 322 * k, w * .72, 2.5 * k);
    for (const [s, v, a] of [['Rumored net worth', r.worth, .3], ['Actual cash spent', r.spent, .7]]) {
      g.save(); g.translate(w * (a - .5), 0); put(s, 374, 27, .38); put(v, 446, 62, .4); g.restore();
    }
    put('Tizku L’Mitzvos', 516, 32);
  }
  window.Carpet = Carpet;
})();
