/* Brass: the dedication plaque, aged by the run it commemorates.
   Old brass goes dark except where people keep touching it. So the plaque is a
   map of the shul (doors at the top), and every mark comes from something that
   happened: your route is polished bright, the meshulachim leave scratches,
   landings leave dents, dropped bills leave ghosts, and wherever you stood for
   Shemoneh Esrei there are two shoe prints, like an old shul floor. */
(function () {
  const W = 900, H = 1296, X0 = -3.45, Z0 = -5, S = W / 6.9, PI = Math.PI;
  const px = x => (x - X0) * S, py = z => (z - Z0) * S;
  let paths = [], marks = [];

  const layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round'; return g; };
  const trace = (g, p, o = 0, from = 0, to = p.length) => {            // a route, pushed sideways by o
    g.beginPath();
    for (let i = from; i < to; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      g.lineTo(px(p[i][0]) - dz / l * o, py(p[i][1]) + dx / l * o);
    }
    g.stroke();
  };
  /** The sole and heel of one shoe, toe pointing along a. */
  const shoe = (g, x, y, a, k = 1) => {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k);
    g.beginPath(); g.moveTo(-6, 9); g.bezierCurveTo(-9, -2, -12, -10, -10, -20); g.bezierCurveTo(-8, -33, 7, -34, 10, -21); g.bezierCurveTo(12, -10, 8, -1, 6, 9); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-7, 13); g.lineTo(7, 13); g.bezierCurveTo(9, 24, 6, 30, 0, 30); g.bezierCurveTo(-6, 30, -9, 24, -7, 13); g.closePath(); g.fill(); g.restore();
  };

  function words(g, r) {
    const F = 'Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    const put = (s, y, size, max = .86, x = W / 2) => { do { g.font = `700 ${size}px ${F}`; size -= 2; } while (g.measureText(s).width > W * max && size > 12); g.fillText(s, x, y); };
    put('This brass, and the', 112, 42); put(r.wing, 196, 86, .88); put('dedicated by', 262, 38);
    put('The Anonymous', 340, 66); put('Mincha Visitor', 412, 66); put(String(r.year), 474, 44);
    g.fillRect(W * .14, 1066, W * .72, 3);
    put('Rumored net worth', 1112, 34, .4, W * .28); put(r.worth, 1184, 70, .42, W * .28); put('Actual cash spent', 1112, 34, .4, W * .73); put(r.spent, 1184, 70, .42, W * .73);
    put('Tizku L’Mitzvos', 1254, 40);
  }

  /** Box blur along one direction, in place: feet do not leave hard edges. */
  function blur(a, q, step, len, rows, next) {
    const t = new Float32Array(len), n = 2 * q + 1;
    for (let j = 0; j < rows; j++) { const o = j * next; let s = 0; for (let i = -q; i <= q; i++) s += a[o + Math.max(0, i) * step]; for (let i = 0; i < len; i++) { t[i] = s / n; s += a[o + Math.min(len - 1, i + q + 1) * step] - a[o + Math.max(0, i - q) * step]; } for (let i = 0; i < len; i++) a[o + i * step] = t[i]; }
  }

  /** Smooth random field, used for tarnish. */
  function field(n) {
    const v = Float32Array.from({ length: (n + 2) * (Math.ceil(n * 1.6) + 3) }, Math.random), w = n + 2;
    return (x, y) => { let u = x / W * n, t = y / W * n; const i = u | 0, j = t | 0; u -= i; t -= j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const k = j * w + i; return (v[k] * (1 - u) + v[k + 1] * u) * (1 - t) + (v[k + w] * (1 - u) + v[k + w + 1] * u) * t; };
  }

  const Brass = {
    W, H,
    clear() { paths = []; marks = []; },
    /** Remember one route; returns a function that adds points to it. */
    path(kind, width, gaps) {
      let p = null, tx, tz;
      return { to(x, z) { if (!p) { if (paths.length > 400) return; paths.push(p = { kind, width, gaps, pts: [] }); } if (p.pts.length && Math.hypot(x - tx, z - tz) < .1) return; tx = x; tz = z; p.pts.push([x, z]); }, lift() { p = null; } };
    },
    mark(kind, x, z, size = 1, a = 0) { if (marks.length < 900) marks.push({ kind, x, z, size, a }); },

    /** Ages the plaque a slice at a time, so it can be made during the chase's last pile-up without a hitch. */
    *forge(r) {
      const buff = layer(), cut = layer(), text = layer(), feet = layer(), P = paths.filter(p => p.pts.length > 2), M = marks.slice(); words(text, r); yield;

      // polish: where feet went. Every pass over the same spot shines it a little more
      for (const p of P) {
        if (p.kind === 'me') {
          for (let i = 0; i < p.pts.length - 1; i += 28) for (const [w, a] of [[84, .1], [60, .15], [38, .22], [18, .2]]) { buff.lineWidth = w; buff.strokeStyle = `rgba(255,255,255,${a})`; trace(buff, p.pts, 0, i, Math.min(p.pts.length, i + 29)); }
          buff.fillStyle = 'rgba(255,255,255,.3)'; let d = 0, s = 1;
          for (let i = 1; i < p.pts.length; i++) { const [a, b] = p.pts[i - 1], [c, e] = p.pts[i]; d += Math.hypot(c - a, e - b); if (d > .5) { d = 0; s = -s; const t = Math.atan2(c - a, -(e - b)); shoe(buff, px(c) + Math.cos(t) * s * 11, py(e) + Math.sin(t) * s * 11, t, .62); } }
        } else { buff.lineWidth = p.width * S * 1.1; buff.strokeStyle = 'rgba(255,255,255,.09)'; trace(buff, p.pts); }
      }
      yield;

      // scratches: bundles of thin lines that skip, as wide as whoever made them
      for (const p of P) if (p.kind !== 'me') {
        const n = Math.max(4, Math.round(p.width * 24));
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1) * 2 - 1; if (p.gaps && Math.floor((u + 1) / 2 * (p.gaps * 2 + 1)) % 2) continue;
          const o = (u * p.width / 2 + (Math.random() - .5) * .03) * S; let k = 0;
          while (k < p.pts.length - 1) { const len = 4 + Math.random() * 26 | 0; if (Math.random() < .68) { cut.lineWidth = .8 + Math.random() ** 3 * 2.6; cut.strokeStyle = `rgba(255,255,255,${.18 + Math.random() * .5})`; trace(cut, p.pts, o, k, Math.min(p.pts.length, k + len + 1)); } k += len; }
        }
      }
      yield;

      // everything that happened in one spot
      const dents = [];
      for (const m of M) {
        const x = px(m.x), y = py(m.z);
        if (m.kind === 'dent') {
          const R = m.size * S; dents.push([x, y, R, 9 * Math.min(1.3, m.size * 2.4)], ...Array.from({ length: 3 }, () => { const a = Math.random() * 7, d = R * (.8 + Math.random() * .6); return [x + Math.cos(a) * d, y + Math.sin(a) * d, R * (.18 + Math.random() * .16), 4]; }));
          cut.strokeStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 9; i++) { const a = Math.random() * 7, d = R * (.75 + Math.random() * .3), e = d + R * (.2 + Math.random() * .7); cut.lineWidth = .8 + Math.random() * 1.4; cut.beginPath(); cut.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d); cut.lineTo(x + Math.cos(a + .08) * e, y + Math.sin(a + .08) * e); cut.stroke(); }
        } else if (m.kind === 'nick') { cut.fillStyle = 'rgba(255,255,255,.75)'; cut.beginPath(); cut.ellipse(x, y, 1.4 + m.size * 18, 1 + m.size * 10, Math.random() * 3, 0, 7); cut.fill(); }
        else if (m.kind === 'bill') { for (const [g, f, l] of [[buff, .34, 0], [cut, 0, .34]]) { g.save(); g.translate(x, y); g.rotate(m.a); g.fillStyle = `rgba(255,255,255,${f})`; g.strokeStyle = `rgba(255,255,255,${l})`; g.lineWidth = 1.6; g.fillRect(-23, -11, 46, 22); if (l) { g.strokeRect(-23, -11, 46, 22); g.beginPath(); g.arc(0, 0, 6, 0, 7); g.stroke(); } g.restore(); } }
        else if (m.kind === 'stand') {                        // size runs 0 to 1: how long you held it
          const t = PI - m.a, k = 1.7, halo = buff.createRadialGradient(x, y, 30, x, y, 78); halo.addColorStop(0, 'rgba(0,0,0,.9)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
          buff.globalCompositeOperation = 'destination-out'; buff.fillStyle = halo; buff.fillRect(x - 80, y - 80, 160, 160); buff.globalCompositeOperation = 'source-over';           // tarnish left round the shoes
          for (const s of [-1, 1]) { const fx = x + Math.cos(t) * s * 21, fy = y + Math.sin(t) * s * 21; feet.fillStyle = `rgba(255,255,255,${.5 + m.size * .5})`; shoe(feet, fx, fy, t, k); }
        }
      }
      yield;
      const N = W * H, B = new Float32Array(N), A = new Float32Array(N), T = new Float32Array(N), F = new Float32Array(N), pick = (g, out, k) => { const d = g.getImageData(0, 0, W, H).data; for (let i = 0; i < N; i++) out[i] = d[i * 4 + 3] * k; };
      pick(buff, B, 1 / 255); yield; for (const q of [6, 4]) { blur(B, q, 1, W, H, W); yield; blur(B, q, W, H, W, 1); yield; } pick(cut, A, 1 / 255); yield; pick(text, T, 1 / 255); yield;
      pick(feet, F, 1 / 255); yield; blur(F, 2, 1, W, H, W); yield; blur(F, 2, W, H, W, 1); yield;
      const Z = new Float32Array(N);
      for (const [x, y, R, d] of dents) for (let j = Math.max(0, y - R * 1.3 | 0); j < Math.min(H, y + R * 1.3); j++) for (let i = Math.max(0, x - R * 1.3 | 0); i < Math.min(W, x + R * 1.3); i++) {
        const q = Math.hypot(i - x, j - y) / R; if (q < 1.3) Z[j * W + i] += q < 1 ? -d * (1 - q * q) ** 2 + d * .16 * q ** 6 : d * .16 * ((1.3 - q) / .3) ** 2;      // a bowl with a raised lip
      }
      for (let i = 0; i < N; i++) Z[i] -= F[i] * 9 + A[i] * 1.5 + T[i] * 2.4 * (1 - B[i] * .35);
      yield;

      // light it from the upper left, dark where nobody went
      const out = layer(), im = out.createImageData(W, H), D = im.data, n1 = field(5), n2 = field(19), n3 = field(70);
      for (let y = 0; y < H; y++) {
        const grain = (Math.random() - .5) * .09;
        for (let x = 0; x < W; x++) {
          const i = y * W + x, b = Math.min(1, Math.max(B[i], F[i] * .92)), edge = Math.min(x, y, W - 1 - x, H - 1 - y), rough = n2(x, y) * .55 + n3(x, y) * .45;
          const hx = Z[i - (x ? 1 : 0)] - Z[i + (x < W - 1 ? 1 : 0)], hy = Z[i - (y ? W : 0)] - Z[i + (y < H - 1 ? W : 0)], slope = Math.max(-.9, Math.min(.9, -(hx * .6 + hy * .8) * .3));
          const p = Math.max(0, Math.min(1, b * (1.12 - rough * .3) + n1(x, y) * .2 + Math.min(0, (edge - 46) / 90) * .5));
          const sweep = Math.sin((x * .8 + y * .55) / 150 + 1.2 + (hx + hy) * .22), sheen = sweep * (.05 + p * .13) + grain * (1 - p * .6) + (rough - .5) * .2 * (1 - p);
          const wx = x * .8 + rough * 90 + 20, wy = y * .7 + n3(y * .69, x) * 60;
          let R = 88 + 164 * p, G = 56 + 148 * p, L = 26 + 76 * p; const lum = 1 + slope + sheen;
          const green = Math.max(0, n2(wx, wy) * .55 + n1(wx, wy) * .45 - .55) * 3.4 * (1 - p) ** 2; R += (84 - R) * green * .6; G += (120 - G) * green * .6; L += (98 - L) * green * .6;          // verdigris where nobody ever stepped
          const shine = Math.max(0, slope) * 120 * (.35 + p) + Math.max(0, sweep - .72) * 130 * p, ink = T[i] * .84, raw = A[i] * .3 * (1 - p);
          R = (R + raw * 130) * lum + shine; G = (G + raw * 105) * lum + shine * .92; L = (L + raw * 50) * lum + shine * .66;
          const j = i * 4; D[j] = R + (34 - R) * ink; D[j + 1] = G + (19 - G) * ink; D[j + 2] = L + (6 - L) * ink; D[j + 3] = 255;
        }
        if (y % 40 === 39) yield;
      }
      out.putImageData(im, 0, 0);
      for (const x of [44, W - 44]) for (const y of [44, H - 44]) {
        const g = out.createRadialGradient(x - 5, y - 6, 2, x, y, 18); g.addColorStop(0, '#f1d488'); g.addColorStop(1, '#8a6322');
        out.fillStyle = 'rgba(30,16,4,.6)'; out.beginPath(); out.arc(x + 1, y + 3, 20, 0, 7); out.fill(); out.fillStyle = g; out.beginPath(); out.arc(x, y, 17, 0, 7); out.fill();
        out.strokeStyle = '#4a300c'; out.lineWidth = 4; out.beginPath(); out.moveTo(x - 10, y - 7); out.lineTo(x + 10, y + 7); out.stroke();
      }
      return out.canvas;
    }
  };
  window.Brass = Brass;
})();
