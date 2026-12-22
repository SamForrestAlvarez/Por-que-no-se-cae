// "Monta una nave": nave industrial de 30 × 20 m calculada en 3D (método de la rigidez, 6 grados de libertad por nudo).
// 6 pórticos cada 6 m, 6 m de altura de pilar y 8 m en cumbrera. Las cruces y los tirantes solo trabajan a tracción.
window.Nave = (function () {
  const E = 2.1e8, G = 8.1e7, NP = 6, S0 = 6, LUZ = 20, HP = 6, HC = 8;
  const HEB = { A: 118.4e-4, Iz: 14920e-8, Iy: 5135e-8, J: 124e-8, Wz: 1148e-6, Wy: 395e-6 }, IPE = { A: 84.5e-4, Iz: 23130e-8, Iy: 1318e-8, J: 51e-8, Wz: 1156e-6, Wy: 146e-6 }; // z local: eje fuerte
  const IPC = { ...IPE, J: 30 * IPE.J }; // las correas impiden que el dintel gire sobre sí mismo
  const ACR = 6.91e-4, ATI = 7.07e-4, ACO = 12e-4, AAT = 34e-4, G0 = 0.35; // cruces L60×6, tirante ø30, correas, vigas de atado HEB 120; peso propio de la cubierta (kN/m²)
  const YS = [0, 5, 10, 15, 20], zt = (y) => HP + (HC - HP) * (1 - Math.abs(y - LUZ / 2) / (LUZ / 2));
  const NOD = []; for (let f = 0; f < NP; f++) { const x = f * S0; NOD.push([x, 0, 0], [x, LUZ, 0]); for (const y of YS) NOD.push([x, y, zt(y)]); }
  const id = (f, k) => f * 7 + k; // k: 0 y 1, bases; 2 a 6, cubierta de alero a alero
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function bars(o) {
    const B = []; for (let f = 0; f < NP; f++) { B.push({ t: "pilar", f, i: id(f, 0), j: id(f, 2), s: HEB }, { t: "pilar", f, i: id(f, 1), j: id(f, 6), s: HEB }); for (let k = 2; k < 6; k++) B.push({ t: "dintel", f, i: id(f, k), j: id(f, k + 1), s: o.correas ? IPC : IPE, rel: o.rigidas ? 0 : k === 2 ? 5 : k === 5 ? 11 : 0 }); if (o.tirante) B.push({ t: "tirante", f, i: id(f, 2), j: id(f, 6), A: ATI, solo: 1 }); }
    if (o.correas) for (let f = 0; f < NP - 1; f++) for (let k = 2; k < 7; k++) B.push({ t: k === 2 || k === 6 ? "atado" : "correa", i: id(f, k), j: id(f + 1, k), A: k === 2 || k === 6 ? AAT : ACO });
    for (const f of [0, NP - 2]) { if (o.lateral) for (const [b, e] of [[0, 2], [1, 6]]) B.push({ t: "lateral", i: id(f, b), j: id(f + 1, e), A: ACR, solo: 1 }, { t: "lateral", i: id(f + 1, b), j: id(f, e), A: ACR, solo: 1 }); if (o.cubierta) for (let k = 2; k < 6; k++) B.push({ t: "cubierta", i: id(f, k), j: id(f + 1, k + 1), A: ACR, solo: 1 }, { t: "cubierta", i: id(f + 1, k), j: id(f, k + 1), A: ACR, solo: 1 }); }
    for (const b of B) { const d = sub(NOD[b.j], NOD[b.i]); b.L = Math.hypot(...d); b.c = d.map((v) => v / b.L); } return B;
  }
  const ND = NOD.length * 6;
  function stiff(b) { // rigidez local 12×12 de una barra de pórtico, con posible bisagra en el plano del pórtico
    const { A, Iz, Iy, J } = b.s, L = b.L, k = Array.from({ length: 12 }, () => new Float64Array(12)), p = (i, j, v) => { k[i][j] = v; k[j][i] = v; };
    const ea = (E * A) / L, gj = (G * J) / L, a = (E * Iz) / L ** 3, c = (E * Iy) / L ** 3; p(0, 0, ea); p(6, 6, ea); p(0, 6, -ea); p(3, 3, gj); p(9, 9, gj); p(3, 9, -gj);
    p(1, 1, 12 * a); p(7, 7, 12 * a); p(1, 7, -12 * a); p(1, 5, 6 * a * L); p(1, 11, 6 * a * L); p(5, 7, -6 * a * L); p(7, 11, -6 * a * L); p(5, 5, 4 * a * L * L); p(11, 11, 4 * a * L * L); p(5, 11, 2 * a * L * L);
    p(2, 2, 12 * c); p(8, 8, 12 * c); p(2, 8, -12 * c); p(2, 4, -6 * c * L); p(2, 10, -6 * c * L); p(4, 8, 6 * c * L); p(8, 10, 6 * c * L); p(4, 4, 4 * c * L * L); p(10, 10, 4 * c * L * L); p(4, 10, 2 * c * L * L); return k;
  }
  // Resuelve con las barras B; w: fuerza repartida por metro de barra (global) de cada barra; F: fuerzas en nudos
  function solve(B, F0, flojas) {
    const K = Array.from({ length: ND }, () => new Float64Array(ND)), F = Float64Array.from(F0);
    for (let b0 = 0; b0 < B.length; b0++) { const b = B[b0];
      if (!b.s) { const k = ((E * b.A) / b.L) * (flojas && flojas.has(b0) ? 1e-3 : 1); for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) { const v = k * b.c[p] * b.c[q]; K[b.i * 6 + p][b.i * 6 + q] += v; K[b.j * 6 + p][b.j * 6 + q] += v; K[b.i * 6 + p][b.j * 6 + q] -= v; K[b.j * 6 + p][b.i * 6 + q] -= v; } continue; }
      const z = [1, 0, 0], y = cross(z, b.c), R = [b.c, y, z], k = stiff(b), w = b.w || [0, 0, 0], wl = R.map((r) => r[0] * w[0] + r[1] * w[1] + r[2] * w[2]), L = b.L, fe = new Float64Array(12);
      fe[0] = fe[6] = (wl[0] * L) / 2; fe[1] = fe[7] = (wl[1] * L) / 2; fe[5] = (wl[1] * L * L) / 12; fe[11] = -fe[5];
      if (b.rel) { const r = b.rel, kr = k[r].slice(), pv = kr[r], fr = fe[r]; for (let p = 0; p < 12; p++) { fe[p] -= (kr[p] / pv) * fr; for (let q = 0; q < 12; q++) k[p][q] -= (kr[p] * kr[q]) / pv; } }
      b.R = R; b.k = k; b.fe = fe; b.wl = wl; const dof = (p) => (p < 6 ? b.i * 6 : b.j * 6) + (p < 6 ? p : p - 6);
      const T = (p, q) => ((p / 3) | 0) === ((q / 3) | 0) ? R[p % 3][q % 3] : 0, kt = k.map((row) => { const o = new Float64Array(12); for (let q = 0; q < 12; q++) { const h = ((q / 3) | 0) * 3; for (let m = h; m < h + 3; m++) o[q] += row[m] * T(m, q); } return o; });
      for (let p = 0; p < 12; p++) { const h = ((p / 3) | 0) * 3; for (let m = h; m < h + 3; m++) { const t = T(m, p); if (!t) continue; F[dof(p)] += t * fe[m]; for (let q = 0; q < 12; q++) K[dof(p)][dof(q)] += t * kt[m][q]; } }
    }
    for (let n = 0; n < NOD.length; n++) { for (let d = 0; d < 3; d++) K[n * 6 + d][n * 6 + d] += 1e-3; if (n % 7 < 2) for (const d of [0, 1, 2, 5]) K[n * 6 + d][n * 6 + d] += 1e12; }
    const bw = 90; for (let i = 0; i < ND; i++) { const p = K[i][i], e = Math.min(ND, i + bw); for (let r = i + 1; r < e; r++) { const m = K[r][i] / p; if (!m) continue; for (let c = i; c < e; c++) K[r][c] -= m * K[i][c]; F[r] -= m * F[i]; } }
    for (let i = ND - 1; i >= 0; i--) { let s = F[i]; for (let c = i + 1; c < Math.min(ND, i + bw); c++) s -= K[i][c] * F[c]; F[i] = s / K[i][i]; } return F;
  }
  const maxU = (u) => { let m = 0; for (let n = 0; n < NOD.length; n++) m = Math.max(m, Math.hypot(u[n * 6], u[n * 6 + 1], u[n * 6 + 2])); return m; };
  const qv = (v) => (0.613 * (v / 3.6) ** 2) / 1000; // kN/m²
  function calc(o) {
    const B = bars(o), q = qv(o.v), F = new Float64Array(ND), pf = new Float64Array(ND);
    for (const b of B) if (b.s) { const tr = b.f % (NP - 1) ? S0 : S0 / 2; if (b.t === "dintel") b.w = [0, 0, -(o.nieve + G0) * tr * Math.abs(b.c[1])]; else if (o.dir === "lado") b.w = [0, q * tr * (b.i % 7 === 0 ? 0.7 : 0.4), 0]; }
    if (o.dir === "frente") for (const [f, cp] of [[0, 0.7], [NP - 1, 0.3]]) YS.forEach((y, k) => { F[id(f, k + 2) * 6] += ((q * cp * zt(y)) / 2) * (k % 4 ? 5 : 2.5); });
    for (let n = 0; n < NOD.length; n++) { pf[n * 6] = 1 + 0.03 * n; pf[n * 6 + 1] = 1 + 0.02 * n; }
    const wB = B.map((b) => ({ ...b, w: null })), mec = maxU(solve(wB, pf)) > 1, r = { B, q, mec };
    if (mec) { const u = o.v ? solve(B, F) : new Float64Array(ND); if (o.v) for (let n = 0; n < NOD.length; n++) u[n * 6 + 2] = 0; const m = maxU(u); let mx = 0, my = 0; for (let n = 0; n < NOD.length; n++) { mx = Math.max(mx, Math.abs(u[n * 6])); my = Math.max(my, Math.abs(u[n * 6 + 1])); } r.cae = mx > 0.02 || my > 0.5; r.modo = r.cae ? u.map((v) => (v / m)) : u; return r; }
    let fl = new Set(), u; for (let it = 0; it < 12; it++) { u = solve(B, F, fl); let ch = false; B.forEach((b, i) => { if (!b.solo) return; const al = [0, 1, 2].reduce((s, d) => s + (u[b.j * 6 + d] - u[b.i * 6 + d]) * b.c[d], 0), f = al < 0; if (f !== fl.has(i)) { ch = true; f ? fl.add(i) : fl.delete(i); } }); if (!ch) break; }
    let sig = 0, Mm = 0, peor = 0; B.forEach((b, i) => {
      const al = [0, 1, 2].reduce((s, d) => s + (u[b.j * 6 + d] - u[b.i * 6 + d]) * b.c[d], 0); b.floja = fl.has(i); if (!b.s) { b.N = b.floja ? 0 : (E * b.A * al) / b.L; return; }
      const ul = new Float64Array(12); for (let p = 0; p < 12; p++) { const h = ((p / 3) | 0) * 3, g = (p < 6 ? b.i : b.j) * 6 + (h % 6); for (let d = 0; d < 3; d++) ul[p] += b.R[p % 3][d] * u[g + d]; }
      const f = b.k.map((row, p) => row.reduce((s, v, q2) => s + v * ul[q2], 0) - b.fe[p]); b.f12 = f; b.N = f[6]; b.pts = [];
      for (let n = 0; n <= 16; n++) { const x = (b.L * n) / 16, M = -f[5] + f[1] * x + (b.wl[1] * x * x) / 2, My = f[4] + f[2] * x, N = -f[0] - b.wl[0] * x; b.pts.push([x, M]); const s = (Math.abs(N) / b.s.A + Math.abs(M) / b.s.Wz + Math.abs(My) / b.s.Wy) / 1000; if (s > sig) { sig = s; } if (Math.abs(M) > Mm) { Mm = Math.abs(M); peor = b.f; } }
    });
    let dh = 0, dz = 0; for (let n = 0; n < NOD.length; n++) { dh = Math.max(dh, Math.hypot(u[n * 6], u[n * 6 + 1])); dz = Math.max(dz, -u[n * 6 + 2]); }
    return Object.assign(r, { u, dh, dz, sig, Mm, peor, max: (t, s) => B.reduce((m, b) => (b.t === t && (s ? b.N * s : Math.abs(b.N)) > (m ? Math.abs(m.N) : 0.05) ? b : m), null) });
  }

  // ---------- Dibujo ----------
  const st = { rigidas: true, correas: true, cubierta: true, lateral: true, tirante: false, dir: "frente", v: 120, nieve: 0.6, giro: 36 };
  const PIE = { rigidas: ["Esquinas rígidas", "pilar y dintel soldados"], correas: ["Correas", "atan unos pórticos a otros"], cubierta: ["Cruces en la cubierta", "viga contraviento"], lateral: ["Cruces laterales", "bajan el viento al suelo"], tirante: ["Tirante", "une los dos aleros"] };
  const PRU = [["Nave completa", {}], ["Viento de frente sin cruces laterales", { lateral: false }], ["Viento de frente sin cruces en la cubierta", { cubierta: false }], ["Viento de lado sin esquinas rígidas", { dir: "lado", rigidas: false }], ["Viento de lado", { dir: "lado" }], ["Gran nevada", { v: 0, nieve: 1.5 }], ["Gran nevada con tirante", { v: 0, nieve: 1.5, tirante: true }]];
  const BASE = { rigidas: true, correas: true, cubierta: true, lateral: true, tirante: false, dir: "frente", v: 120, nieve: 0.6 };
  let ui = null, res = null, act = null, amp = 10, raf = 0;
  const col = () => ({ ink: css("--ink"), mut: css("--mut"), red: css("--red"), blue: css("--blue"), steel: css("--steel"), fig: css("--fig"), soil: css("--soil"), snow: css("--snow"), rt: css("--redt"), bt: css("--bluet"), rule: css("--rule") });
  const txt = (g, x, y, s, ex) => { const t = S("text", { x, y, "font-size": 13.5, "text-anchor": "middle", "font-family": "Overpass,system-ui,sans-serif", stroke: css("--fig"), "stroke-width": 4, "paint-order": "stroke", fill: css("--ink"), ...ex }, g); t.textContent = s; return t; };
  const dp = (p) => "M" + p.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L");
  function metros(r) { // desplazamientos dibujados (m), tres por nudo
    const o = new Float64Array(NOD.length * 3); if (r.mec) { if (r.cae) for (let n = 0; n < NOD.length; n++) { const k = 1.5 + 1.6 * Math.min(1, st.v / 150); for (let d = 0; d < 2; d++) o[n * 3 + d] = r.modo[n * 6 + d] * k; const h = Math.min(NOD[n][2], HP), s = Math.hypot(o[n * 3], o[n * 3 + 1]); if (h) o[n * 3 + 2] = Math.sqrt(Math.max(0, h * h - s * s)) - h; } return o; }
    amp = Math.min(10, 2.6 / Math.max(r.dh, r.dz)); for (let n = 0; n < NOD.length; n++) for (let d = 0; d < 3; d++) o[n * 3 + d] = r.u[n * 6 + d] * amp; return o;
  }
  function draw3d() {
    const { svg } = ui, W = svg.clientWidth || 700, C = col(), r = res, a = (st.giro * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), pit = 0.42, D = 95, H = Math.round(Math.max(290, Math.min(520, W * 0.64))), esc = Math.min(W / 47, H / 25.5);
    clear(svg); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const raw = (x, y, z) => { const X = x - 15, Y = y - 10, d = X * sa + Y * ca, f = D / (D + d); return [(X * ca - Y * sa) * f, (-z * Math.cos(pit) - d * Math.sin(pit)) * f, d]; }, P = (x, y, z) => { const q = raw(x, y, z); return [W / 2 + q[0] * esc, H * 0.57 + q[1] * esc, q[2]]; };
    const Q = (n) => P(NOD[n][0] + act[n * 3], NOD[n][1] + act[n * 3 + 1], NOD[n][2] + act[n * 3 + 2]), poly = (ps, f, o, s) => S("path", { d: dp(ps) + "Z", fill: f, "fill-opacity": o == null ? 1 : o, stroke: s || "none", "stroke-width": 1, "stroke-linejoin": "round" }, svg);
    const L = (p, q, c, w, ex) => S("line", { x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: c, "stroke-width": w, "stroke-linecap": "round", ...ex }, svg);
    poly([P(-3, -3, 0), P(33, -3, 0), P(33, 23, 0), P(-3, 23, 0)], C.soil);
    for (let f = 0; f < NP; f++) L(P(f * S0, 0, 0), P(f * S0, 20, 0), C.mut, 0.8, { opacity: 0.35 });
    const viento = () => { // flechas de viento, más largas cuanto más sopla
      if (!st.v) return; const l = 2 + st.v / 28, pts = st.dir === "frente" ? [[3, 2.5], [10, 2.5], [17, 2.5], [6.5, 5.5], [13.5, 5.5]].map(([y, z]) => [[-1 - l, y, z], [-0.9, y, z]]) : [3, 9, 15, 21, 27].flatMap((x) => [[[x, -1 - l, 1.8], [x, -0.9, 1.8]], [[x, -1 - l, 4.6], [x, -0.9, 4.6]]]);
      for (const [p, q] of pts) { const A = P(...p), B = P(...q), m = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / m, uy = (B[1] - A[1]) / m; L(A, [B[0] - ux * 8, B[1] - uy * 8], C.ink, 2.2, { class: "viento" }); poly([B, [B[0] - ux * 10 - uy * 4.5, B[1] - uy * 10 + ux * 4.5], [B[0] - ux * 10 + uy * 4.5, B[1] - uy * 10 - ux * 4.5]], C.ink); }
      const A = P(...pts[0][0]); const e = st.dir === "frente" ? P(-1 - l, 15, 9.2) : P(29, -1 - l, 7.6); txt(svg, W < 460 ? (st.dir === "frente" ? 72 : W - 72) : Math.max(68, Math.min(W - 68, e[0])), W < 460 ? 50 : e[1], "viento, " + st.v + " km/h", { "font-weight": 700 });
    };
    const detras = st.dir === "frente" ? sa < 0 : ca < 0; if (detras) viento();
    const fz = r.mec ? 0 : 1.9 / 200, it = []; // metros de diagrama por kN·m
    for (const b of r.B) { const p = Q(b.i), q = Q(b.j); it.push({ z: (p[2] + q[2]) / 2 + (b.s ? 0 : 0.4), b, p, q }); } it.sort((x, y) => y.z - x.z);
    if (fz) for (const { b } of it) if (b.s) { const n = b.pts.length - 1, at = (k, off) => { const t = k / n, m = b.pts[k][1] * fz * off, o = [0, 1, 2].map((d) => NOD[b.i][d] + (NOD[b.j][d] - NOD[b.i][d]) * t + act[b.i * 3 + d] * (1 - t) + act[b.j * 3 + d] * t); return P(o[0], o[1] - b.c[2] * m, o[2] + b.c[1] * m); }; let k = 0; while (k < n) { const s = Math.sign(b.pts[k][1] + b.pts[k + 1][1]); let e = k; const bs = [at(k, 0)], tp = [at(k, 1)]; while (e < n && Math.sign(b.pts[e][1] + b.pts[e + 1][1]) === s) { e++; bs.push(at(e, 0)); tp.push(at(e, 1)); } if (e === k) { k++; continue; } if (s) S("path", { d: dp(bs.concat(tp.reverse())) + "Z", fill: s > 0 ? C.red : C.blue, "fill-opacity": 0.2 }, svg); k = e; } }
    for (const { b, p, q } of it) {
      const N = b.N || 0;
      if (b.s) { L(p, q, C.fig, 8); L(p, q, C.steel, b.t === "pilar" ? 5 : 4.4); if (b.t === "dintel" && !st.rigidas && b.rel) { const h = b.rel === 5 ? p : q; S("circle", { cx: h[0], cy: h[1], r: 4.6, fill: C.fig, stroke: C.ink, "stroke-width": 1.8 }, svg); } if (b.t === "pilar") S("path", { d: `M${p[0]} ${p[1]}l-5 7h10Z`, fill: C.fig, stroke: C.ink, "stroke-width": 1.3 }, svg); }
      else if (b.floja) S("path", { d: `M${p[0]} ${p[1]}Q${(p[0] + q[0]) / 2} ${(p[1] + q[1]) / 2 + 9} ${q[0]} ${q[1]}`, fill: "none", stroke: C.mut, "stroke-width": 1.1 }, svg);
      else L(p, q, r.mec || Math.abs(N) < 1.5 ? C.mut : N > 0 ? C.red : C.blue, r.mec || Math.abs(N) < 1.5 ? 1.4 : 1.7 + Math.min(4.2, Math.abs(N) / 9));
    }
    if (st.nieve) { const g = 0.25 + st.nieve * 0.75, tp = (n, h) => { const p = NOD[n]; return P(p[0] + act[n * 3] + (n < 7 ? -0.3 : 0.3), p[1] + act[n * 3 + 1], p[2] + act[n * 3 + 2] + h); }, l = (NP - 1) * 7, op = 0.28; for (const [u, w] of ca > 0 ? [[4, 5], [5, 6], [2, 3], [3, 4]] : [[2, 3], [3, 4], [4, 5], [5, 6]]) { poly([tp(u, g), tp(w, g), tp(l + w, g), tp(l + u, g)], C.snow, op); } const f = sa >= 0 ? 0 : l, e = ca >= 0 ? 2 : 6; poly([2, 3, 4, 5, 6].map((k) => tp(f + k, 0.1)).concat([6, 5, 4, 3, 2].map((k) => tp(f + k, g))), C.snow, 0.95, C.mut); poly([tp(e, 0.1), tp(l + e, 0.1), tp(l + e, g), tp(e, g)], C.snow, 0.95, C.mut); }
    if (!detras) viento();
    if (!r.mec) for (const [t, s] of [["lateral", 1], ["cubierta", 1], ["correa", -1], ["tirante", 1]]) { // cajitas: la barra que más trabaja de cada tipo
      const b = r.max(t, s); if (!b || Math.abs(b.N) < 4) continue; const cand = r.B.filter((x) => x.t === t && x.N * s > 0.93 * b.N * s).map((x) => ({ x, p: Q(x.i), q: Q(x.j) })).sort((x, y) => x.p[2] + x.q[2] - y.p[2] - y.q[2])[0], m = [(cand.p[0] + cand.q[0]) / 2, (cand.p[1] + cand.q[1]) / 2], c = s > 0 ? C.red : C.blue;
      S("rect", { x: m[0] - 8, y: m[1] - 8, width: 16, height: 16, fill: C.fig, stroke: c, "stroke-width": 1.7 }, svg); txt(svg, m[0], m[1] + 4.8, s > 0 ? "+" : "−", { fill: c, "font-weight": 700, "stroke-width": 0 }); txt(svg, m[0] + 13, m[1] + 5, fmtF(Math.abs(cand.x.N)), { fill: c, "font-weight": 700, "text-anchor": "start" });
    }
    if (r.cae) txt(svg, W / 2, 30, "Se cae", { fill: C.red, "font-weight": 700, "font-size": 22 });
  }
  function draw2d() { // el pórtico que más se dobla, visto de frente, con su diagrama de flectores
    const { svg2, fig2, cap2 } = ui, r = res; fig2.hidden = r.mec; if (r.mec) return; const W = svg2.clientWidth || 700, C = col(), k = Math.min((W - 154) / LUZ, 24), H = Math.round(HC * k + 118), x0 = (W - LUZ * k) / 2, yg = H - 34, P = (y, z) => [x0 + y * k, yg - z * k], bs = r.B.filter((b) => b.s && b.f === r.peor);
    clear(svg2); svg2.setAttribute("viewBox", `0 0 ${W} ${H}`); svg2.setAttribute("height", H); S("rect", { x: 0, y: yg + 9, width: W, height: 40, fill: C.soil }, svg2); S("path", { d: `M0 ${yg + 9}H${W}`, stroke: C.ink, "stroke-width": 1.2 }, svg2);
    const mz = 46 / Math.max(r.Mm, 1), at = (b, x, o) => { const n = NOD[b.i], q = P(n[1] + b.c[1] * x, n[2] + b.c[2] * x); return [q[0] - b.c[2] * o, q[1] - b.c[1] * o]; }, lob = [];
    for (const b of bs) { let c = null; for (let i = 0; i < b.pts.length - 1; i++) { const [x1, m1] = b.pts[i], [x2, m2] = b.pts[i + 1], s = Math.sign(m1 + m2); if (!s) continue; S("path", { d: dp([at(b, x1, 0), at(b, x1, m1 * mz), at(b, x2, m2 * mz), at(b, x2, 0)]) + "Z", fill: s > 0 ? C.rt : C.bt }, svg2); if (!c || c.s !== s) lob.push((c = { s, b, m: 0, x: 0 })); for (const [x, m] of [[x1, m1], [x2, m2]]) if (Math.abs(m) > Math.abs(c.m) && m * s > 0) { c.m = m; c.x = x; } } S("path", { d: dp(b.pts.map(([x, m]) => at(b, x, m * mz))), fill: "none", stroke: C.ink, "stroke-width": 1.2 }, svg2); }
    for (const b of bs) { const p = at(b, 0, 0), q = at(b, b.L, 0); S("path", { d: dp([p, q]), stroke: C.steel, "stroke-width": 5, "stroke-linecap": "round" }, svg2); }
    if (st.tirante) { const t = r.B.find((b) => b.t === "tirante" && b.f === r.peor), p = P(0, HP), q = P(LUZ, HP); S("path", { d: dp([p, q]), stroke: t.floja ? C.mut : C.red, "stroke-width": t.floja ? 1.2 : 3 }, svg2); }
    if (!st.rigidas) for (const y of [0, LUZ]) { const p = P(y, HP); S("circle", { cx: p[0], cy: p[1], r: 5, fill: C.fig, stroke: C.ink, "stroke-width": 1.8 }, svg2); }
    for (const y of [0, LUZ]) { const p = P(y, 0); S("path", { d: `M${p[0]} ${p[1]}l-7 9h14Z`, fill: C.fig, stroke: C.ink, "stroke-width": 1.4 }, svg2); }
    const lb = []; for (const c of lob.sort((p, q) => Math.abs(q.m) - Math.abs(p.m))) { if (Math.abs(c.m) * mz < 12) continue; const pil = c.b.t === "pilar", cc = c.s > 0 ? C.red : C.blue, o = at(c.b, c.x, c.m * mz), i = at(c.b, c.x, 0), d = Math.hypot(o[0] - i[0], o[1] - i[1]) || 1, vx = (o[0] - i[0]) / d, vy = (o[1] - i[1]) / d; const t = nf(Math.abs(c.m), 0) + " kN·m", ex = { "font-weight": 700, fill: cc }, iz = i[0] < W / 2; if (pil) txt(svg2, i[0] + (iz ? -9 : 9), i[1] + 16, t, { ...ex, "text-anchor": iz ? "end" : "start" }); else if (c.s > 0 && c.m > 0.82 * Math.max(...lob.filter((q) => q.b.t === "dintel").map((q) => q.m)) && !lb.some((q) => Math.abs(q - o[0]) < 70)) { lb.push(o[0]); txt(svg2, o[0] + vx * 10, o[1] + vy * 14 + 4, t, ex); } }
    const sg = []; for (const c of lob.sort((p, q) => Math.abs(q.m) - Math.abs(p.m))) { const pil = c.b.t === "pilar"; if (Math.abs(c.m) * mz < 18) continue; let x = Math.max(c.b.L * 0.16, Math.min(c.b.L * (pil ? (Math.abs(c.b.pts[10][1]) * mz < 16 ? 0.78 : 0.6) : 0.84), c.x)); const ip = c.b.pts.reduce((a, p) => (Math.abs(p[0] - x) < Math.abs(a[0] - x) ? p : a)); if (Math.abs(ip[1]) * mz < 15) continue; const z = at(c.b, ip[0], ip[1] * mz * 0.5); if (sg.some((q) => Math.hypot(q[0] - z[0], q[1] - z[1]) < 34)) continue; sg.push(z);
      const cc = c.s > 0 ? C.red : C.blue, g = S("g", { transform: `translate(${z[0]} ${z[1]}) rotate(${(-Math.atan2(c.b.c[2], c.b.c[1]) * 180) / Math.PI})` }, svg2); S("rect", { x: -7, y: -7, width: 14, height: 14, fill: C.fig, stroke: cc, "stroke-width": 1.6 }, g); txt(g, 0, 4.3, c.s > 0 ? "+" : "−", { transform: pil ? "rotate(90)" : "", "font-size": 12.5, "font-weight": 700, fill: cc, "stroke-width": 0 });
      for (const h of [-1, 1]) { const e = c.s; S("path", { d: `M${h * 11} ${e * 8}A11 11 0 0 ${h * e > 0 ? 0 : 1} ${h * 11} ${-e * 8}`, fill: "none", stroke: cc, "stroke-width": 1.7 }, g); S("path", { d: `M${h * 8.4} ${-e * 9.6}l${h * 6.2} ${-e * 1.4}l${-h * 0.6} ${e * 6}Z`, fill: cc }, g); }
      }
    cap2.textContent = "Pórtico " + (r.peor + 1) + " de " + NP + ", el que más se dobla. Rojo, flector positivo (se estira la cara de abajo o la derecha del pilar); azul, negativo.";
  }
  function pinta() { draw3d(); draw2d(); }
  function update(rapido) {
    res = calc(st); const de = act, a = metros(res), { out, por, s, capA } = ui; cancelAnimationFrame(raf); clearTimeout(ui.t);
    if (!de || rapido || matchMedia("(prefers-reduced-motion:reduce)").matches) { act = a; pinta(); } else { const t0 = performance.now(), fin = () => { cancelAnimationFrame(raf); act = a; draw3d(); }, paso = (t) => { const p = Math.min(1, (t - t0) / 450), e = 1 - (1 - p) ** 3; if (p >= 1) { clearTimeout(ui.t); return fin(); } act = a.map((v, i) => de[i] + (v - de[i]) * e); draw3d(); raf = requestAnimationFrame(paso); }; act = de; draw2d(); raf = requestAnimationFrame(paso); ui.t = setTimeout(fin, 700); }
    s.v.o.textContent = st.v ? st.v + " km/h" : "nada"; s.v.n.textContent = st.v ? "Empuja con " + nf(res.q * 100, 0) + " kg en cada m² (antes de repartir entre las fachadas)." : "Sin viento."; s.nieve.o.textContent = st.nieve ? nf(st.nieve * 100, 0) + " kg/m²" : "nada"; s.nieve.n.textContent = "Norma: Madrid 60, Soria 90, Ávila 100, León 120.";
    for (const k in PIE) ui.c[k].checked = st[k]; for (const k in ui.d) ui.d[k].checked = st.dir === k; s.v.i.value = st.v; s.nieve.i.value = st.nieve; ui.pr.forEach(([b, e]) => b.setAttribute("aria-pressed", Object.keys(BASE).every((k) => ({ ...BASE, ...e })[k] === st[k])));
    capA.textContent = res.mec ? "" : " El movimiento está dibujado " + nf(amp, amp < 9.9 ? 1 : 0) + " veces mayor de lo real."; explica();
  }
  function explica() {
    const r = res, { out, por } = ui, big = (a, b, t, mal) => { const d = mk("div"), p = mk("p", "big", b); if (mal) p.style.color = "var(--red)"; d.append(mk("b", null, a), p, mk("p", "meta", t)); out.append(d); }; clear(out); clear(por);
    const di = (b, t) => { por.append(mk("b", null, b + " "), document.createTextNode(t)); };
    if (r.mec) {
      const falta = [], fr = !st.correas || !st.lateral; if (!st.rigidas) falta.push("esquinas rígidas"); if (!st.correas) falta.push("correas"); if (!st.lateral) falta.push("cruces laterales");
      if (r.cae && st.dir === "frente") di("Fichas de dominó.", !st.correas ? "Sin correas cada pórtico está solo. El primero recibe el viento y no tiene en quién apoyarse." : "Las correas unen los pórticos, pero nada los sujeta al suelo en esa dirección, así que se tumban todos a la vez. Los pilares solo podrían resistir doblándose por su lado débil.");
      else if (r.cae) di("La nave se tumba de lado.", "Con bisagras en las esquinas y en las bases, cada pórtico es como el cuadrado de bisagras: se pliega. Las cruces laterales no ayudan, porque están en el otro plano.");
      else di("De pie, por suerte.", !fr ? "Un empujón de lado y se pliega: las esquinas son bisagras." : "Ahora mismo nada la empuja de frente, pero el primer viento en esa dirección la tumba.");
      big("Estado", r.cae ? "Se cae" : "Inestable", r.cae ? "No es cuestión de poner barras más gruesas: falta sujeción." : "Está en equilibrio, pero no aguanta un empujón.", 1); big("Qué falta", falta.length > 1 ? falta.length + " elementos" : falta[0][0].toUpperCase() + falta[0].slice(1), falta.length > 1 ? "Ponle " + falta.join(", ").replace(/, ([^,]*)$/, " y $1") + "." : "Añádelo y mira cómo se endereza."); return;
    }
    const mh = r.dh * 1000, la = r.max("lateral", 1), cu = r.max("cubierta", 1), ti = r.max("tirante", 1), fz = (b) => fmtF(Math.abs(b.N));
    if (st.v && st.dir === "frente") st.cubierta ? di("Mira las cruces rojas.", "El viento empuja la fachada, las cruces de la cubierta lo llevan a los lados y las laterales lo bajan al suelo. Los pórticos se doblan por el peso" + (st.nieve ? " y la nieve" : "") + ", casi nada por el viento.") : di("El tejado se comba.", "Los aleros están sujetos por las cruces laterales, pero en el centro solo aguantan los dinteles, doblándose por su lado débil. Con las cruces de cubierta se mueve muchísimo menos.");
    else if (st.v) di("Ahora trabajan los pórticos.", "De lado no hay diagonales que ayuden: el viento se aguanta doblando pilares y dinteles, y por eso las esquinas tienen que ser rígidas. Las cruces laterales casi no se enteran.");
    else if (st.nieve) di("La nieve abre el pórtico.", st.tirante ? "El tirante sujeta los aleros, que querían separarse, y el flector de las esquinas baja mucho." : "El tejado baja, empuja los pilares hacia fuera y las esquinas se doblan. Prueba a poner el tirante.");
    else di("Solo el peso propio.", "Sin viento ni nieve la nave casi no trabaja. Aun así, el tejado ya pesa.");
    big("Se mueve de lado", nf(mh, mh < 10 ? 1 : 0) + " mm", "Tope habitual: altura / 150 = 40 mm." + (mh > 40 ? " Se pasa." : ""), mh > 40);
    big("Baja el tejado", nf(r.dz * 1000, 0) + " mm", "Con el peso propio" + (st.nieve ? " y la nieve." : "."));
    big("Tensión en los pórticos", nf((r.sig / 275) * 100, 0) + " %", nf(r.sig, 0) + " MPa de los 275 del acero S275, sin coeficientes de seguridad ni pandeo.", r.sig > 275);
    if (ti) big("El tirante", fz(ti), "Tracción. Sin él, esa fuerza la harían las esquinas doblándose."); else if (la && st.dir === "frente" && st.v) big("Cruz lateral", fz(la), "Tracción en la que más trabaja. La otra de la X está floja."); else big("Mayor flector", nf(r.Mm, 0) + " kN·m", "Suele estar en la esquina: por eso ahí se pone un refuerzo en triángulo, la cartela.");
  }
  function build() {
    const root = document.getElementById("nave-sim"); if (!root) return; const pr = mk("div", "pru"), iz = mk("div"), fig = mk("figure"), svg = S("svg", { role: "img", "aria-label": "Nave industrial en tres dimensiones con el viento y la nieve que eliges" }), cap = mk("figcaption"), capA = mk("span"); fig.append(svg, cap); svg.style.cursor = "grab"; svg.style.touchAction = "pan-y";
    cap.append(mk("b", null, "Arrastra para girarla. "), document.createTextNode("Barras: rojo, tracción; azul, compresión; más gruesa, más fuerza; fina, gris y curvada, floja. La zona de color junto a los pórticos es cuánto se doblan."), capA);
    const fig2 = mk("figure"), svg2 = S("svg", { role: "img", "aria-label": "Diagrama de flectores del pórtico que más se dobla" }), c2 = mk("figcaption"), cap2 = mk("span"); c2.append(mk("b", null, "Flector. "), cap2); fig2.append(svg2, c2); const por = mk("p", "por"); por.setAttribute("aria-live", "polite"); iz.append(por, fig, fig2);
    const pan = mk("div", "gpan"), grupo = (t) => { const f = mk("fieldset", "gc"), w = mk("div", "ops"); f.append(mk("legend", null, t), w); pan.append(f); return w; }, op = (w, tipo, name, a, b, ic, on) => { const l = mk("label"), i = mk("input"), s = mk("span", "op"), q = S("svg", { viewBox: "0 0 40 40", "aria-hidden": "true" }), x = mk("span"); i.type = tipo; i.name = name; for (const [d, z, o] of ic) S("path", { d, fill: "none", stroke: "currentColor", "stroke-width": z, opacity: o || 1, "stroke-linecap": "round", "stroke-linejoin": "round" }, q); x.append(mk("b", null, a), mk("small", null, b)); s.append(q, x); l.append(i, s); w.append(l); i.onchange = () => on(i.checked); return i; };
    const POR = "M5 35V17L20 9L35 17V35", IC = { rigidas: [[POR, 2.4], ["M5 25L13 13M35 25L27 13", 3.4]], correas: [["M5 32L20 24L35 32M5 18L20 10L35 18", 1.6, 0.45], ["M5 18V32M12.5 14V28M20 10V24M27.5 14V28M35 18V32", 2.4]], cubierta: [["M4 30L20 30L36 14L20 14Z", 1.6, 0.45], ["M4 30L20 14M20 30L36 14M12 22L28 22M4 30L36 14", 2]], lateral: [["M6 34V8H34V34", 1.6, 0.45], ["M6 34L34 8M34 34L6 8", 2.4]], tirante: [[POR, 1.6, 0.45], ["M5 17H35", 3.2]] };
    ui = { svg, svg2, fig2, cap2, capA, por, c: {}, d: {}, s: {}, pr: [] }; const w = grupo("Quita y pon piezas"); w.parentNode.classList.add("piez"); for (const k in PIE) ui.c[k] = op(w, "checkbox", "nv-" + k, PIE[k][0], PIE[k][1], IC[k], (v) => { st[k] = v; update(); });
    const wd = grupo("¿De dónde viene el viento?"); ui.d.frente = op(wd, "radio", "nv-dir", "De frente", "contra la fachada", [["M22 34V14L30 8L38 14V34", 1.8, 0.6], ["M2 22H16M11 17L16 22L11 27", 2.6]], () => { st.dir = "frente"; update(); }); ui.d.lado = op(wd, "radio", "nv-dir", "De lado", "contra el lateral largo", [["M16 14L36 8V28L16 34Z", 1.8, 0.6], ["M2 22H13M8 17L13 22L8 27", 2.6]], () => { st.dir = "lado"; update(); });
    const sl = (k, t, max, step) => { const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"), n = mk("p", "meta"); i.type = "range"; i.id = l.htmlFor = "nv-" + k; i.min = 0; i.max = max; i.step = step; l.append(mk("span", null, t), o); d.append(l, i, n); i.oninput = () => { st[k] = Number(i.value); update(true); }; pan.append(d); ui.s[k] = { o, i, n }; }; sl("v", "Racha de viento", 160, 10); sl("nieve", "Nieve", 1.5, 0.1);
    for (const [t, e] of PRU) { const b = mk("button", "alt", t); b.type = "button"; b.onclick = () => { Object.assign(st, BASE, e); update(); }; pr.append(b); ui.pr.push([b, e]); }
    const out = mk("div", "gout"); ui.out = out; root.append(pr, iz, pan, out);
    let x0 = null, g0 = 0; svg.onpointerdown = (e) => { x0 = e.clientX; g0 = st.giro; svg.setPointerCapture(e.pointerId); svg.style.cursor = "grabbing"; }; svg.onpointermove = (e) => { if (x0 == null) return; st.giro = Math.max(8, Math.min(82, g0 + (e.clientX - x0) * 0.25)); draw3d(); }; svg.onpointerup = svg.onpointercancel = () => { x0 = null; svg.style.cursor = "grab"; };
    new ResizeObserver(() => requestAnimationFrame(() => svg.clientWidth && update(true))).observe(fig); new MutationObserver(() => update(true)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); update(true);
  }
  return { build, calc, st, NOD, qv };
})();
