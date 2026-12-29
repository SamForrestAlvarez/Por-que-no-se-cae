// Rodear una zona de la grúa: el sólido libre de esa parte, el axil de las barras de la celosía y la comprobación del equilibrio.
// Ejes en metros: x desde el eje del mástil hacia la pluma, z desde el suelo. Signos: + derecha, arriba y antihorario.
// La geometría de la celosía es una hipótesis (los nudos se han medido en el dibujo de la ficha; el ancho y los perfiles no aparecen): pluma triangular con un cordón arriba y dos abajo, y mástil cuadrado.
window.GruaZona = (() => {
  "use strict";
  const { canto, ancho, SA, NB, H, X0, CONTRA, XC, XL, XT, seg, LJ, W, mPluma, mContra } = Grua.modelo, G9 = 9.81;
  const HP = 1.2, NZ = AnsysGrua.NZ, LM = 1.08; // HP: del borde de arriba del mástil al cordón de abajo de la pluma; NZ: alturas de los nudos del mástil; LM: lado del mástil entre ejes de cordones
  const SM = 1.2, dp = (x, y, h) => Math.hypot(y - x, h, ancho(x) / 2) / h, ZB = H - 0.5; // dp: largo de la diagonal entre su proyección; ZB: altura a la que se dibuja la pluma
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−"), fk = (v) => nf(Math.abs(v), Math.abs(v) < 99.95 ? 1 : 0);
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const S = (n, a, p) => { const e = document.createElementNS("http://www.w3.org/2000/svg", n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };

  // ---------- Esfuerzos en cualquier sección ----------
  const pesoPluma = (a, b) => seg.reduce((s, t) => { const x = Math.max(a, t.a), y = Math.min(b, t.b); if (y > x) { s.F += t.q * (y - x); s.S += (t.q * (y * y - x * x)) / 2; } return s; }, { F: 0, S: 0 });
  const tPluma = (o, x) => pesoPluma(x, LJ).F + (o.r > x ? W.gancho(o) : 0), qC = W.contra / (CONTRA - XC), tContra = (x) => qC * (CONTRA - Math.max(x, XC)) + (x < XL ? W.lastre : 0);
  const mastil = (o, z) => ({ N: -(o.V - (W.torre * z) / H), T: o.s * o.F * (1 - (z / H) ** 2), M: o.M0 + (o.Mv * ((2 * H) / 3 - z + z ** 3 / (3 * H * H))) / ((2 * H) / 3) }); // M > 0: comprime el lado de la pluma

  // ---------- Qué parte queda dentro ----------
  const dentro = (h, x, z) => h.every((a, i) => { const b = h[(i + 1) % h.length]; return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });
  function recorta(h, A, B) { // tramo de A a B que cae en el polígono, en distancias desde A
    const l = Math.hypot(B[0] - A[0], B[1] - A[1]), c = [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; let a = 0, b = l;
    h.forEach((p, i) => { const q = h[(i + 1) % h.length], n = [p[1] - q[1], q[0] - p[0]], d0 = n[0] * (A[0] - p[0]) + n[1] * (A[1] - p[1]), dc = n[0] * c[0] + n[1] * c[1]; if (Math.abs(dc) < 1e-12) { if (d0 < 0) b = -1; } else if (dc > 0) a = Math.max(a, -d0 / dc); else b = Math.min(b, -d0 / dc); });
    return b - a > 0.3 ? [a, b] : null;
  }
  // La barra tiene ancho: vale con que la zona toque uno de sus bordes
  const union = (l) => { const v = l.filter(Boolean); return v.length ? [Math.min(...v.map((q) => q[0])), Math.max(...v.map((q) => q[1]))] : null; };
  function solido(o, h) {
    const alto = [H, ZB, H - HP], pl = union(alto.map((z) => recorta(h, [0, z], [LJ, z]))), co = union(alto.map((z) => recorta(h, [0, z], [-CONTRA, z]))), ma = union([-SM / 2, 0, SM / 2].map((x) => recorta(h, [x, 0], [x, H])));
    const cerca = [pl && pl[0] < X0, co && co[0] < X0, ma && ma[1] > H - HP].filter(Boolean).length, nudo = cerca > 1 || dentro(h, 0, ZB); // el nudo donde se unen pluma, contrapluma y mástil
    if (nudo) { if (pl) pl[0] = 0; if (co) co[0] = 0; if (ma) ma[1] = H; } else { if (pl) pl[0] = Math.max(pl[0], X0); if (co) co[0] = Math.max(co[0], 0.05); if (ma) ma[1] = Math.min(ma[1], H - 0.05); }
    // si el nudo está dentro, las tres barras llegan a él aunque la zona casi no las toque
    const P = pl || (nudo ? [0, X0] : null), K = co || (nudo ? [0, 0.6] : null), T = ma || (nudo ? [H - HP, H] : null); if (P && LJ - P[1] < 0.3) P[1] = LJ; if (K && CONTRA - K[1] < 0.3) K[1] = CONTRA; if (T && T[0] < 0.3) T[0] = 0;
    const cortes = [], cargas = [], corte = (q) => { cortes.push(q); };
    if (P) {
      if (P[1] < LJ) corte({ en: "pluma", nom: "Pluma, corte derecho", p: [P[1], H], n: [1, 0], F: [0, -tPluma(o, P[1])], M: mPluma(P[1], o.Q, o.r), T: tPluma(o, P[1]), N: 0 });
      if (!nudo) corte({ en: "pluma", nom: "Pluma, corte izquierdo", p: [P[0], H], n: [-1, 0], F: [0, tPluma(o, P[0])], M: -mPluma(P[0], o.Q, o.r), T: tPluma(o, P[0]), N: 0 });
      const w = pesoPluma(P[0], P[1]); if (w.F > 1e-6) cargas.push({ t: "peso", en: "pluma", n: "Peso de la pluma", c: "peso", p: [w.S / w.F, H], F: [0, -w.F] });
      if (o.r > P[0] && o.r <= P[1]) cargas.push({ t: "gancho", en: "pluma", n: o.Q ? "Carga y carro" : "Carro", c: o.Q ? "carga y carro" : "carro", p: [o.r, H], F: [0, -W.gancho(o)] });
    }
    if (K) {
      if (K[1] < CONTRA) corte({ en: "contrapluma", nom: "Contrapluma, corte izquierdo", p: [-K[1], H], n: [-1, 0], F: [0, -tContra(K[1])], M: -mContra(K[1]), T: tContra(K[1]), N: 0 });
      if (!nudo) corte({ en: "contrapluma", nom: "Contrapluma, corte derecho", p: [-K[0], H], n: [1, 0], F: [0, tContra(K[0])], M: mContra(K[0]), T: tContra(K[0]), N: 0 });
      const kc = Math.max(K[0], XC), w = qC * Math.max(0, K[1] - kc); if (w > 1e-6) cargas.push({ t: "peso", en: "contrapluma", n: "Peso de la contrapluma", c: "peso", p: [-(kc + K[1]) / 2, H], F: [0, -w] });
      if (XL > K[0] && XL <= K[1]) cargas.push({ t: "lastre", en: "contrapluma", n: "Lastre", c: "lastre", p: [-XL, H], F: [0, -W.lastre] });
    }
    if (T) {
      const a = mastil(o, T[0]), b = mastil(o, T[1]); corte({ en: "mástil", base: T[0] === 0, nom: T[0] === 0 ? "Unión con la zapata" : "Mástil, corte de abajo", p: [0, T[0]], n: [0, -1], F: [-a.T, -a.N], M: a.M, T: Math.abs(a.T), N: a.N });
      if (!nudo) corte({ en: "mástil", nom: "Mástil, corte de arriba", p: [0, T[1]], n: [0, 1], F: [b.T, b.N], M: -b.M, T: Math.abs(b.T), N: b.N });
      cargas.push({ t: "peso", en: "mástil", n: "Peso del mástil", c: "peso", p: [0, (T[0] + T[1]) / 2], F: [0, (-W.torre * (T[1] - T[0])) / H] });
      const f = a.T - b.T; if (Math.abs(f) > 1e-9) cargas.push({ t: "viento", en: "mástil", n: "Viento", c: "viento", p: [0, (2 * (T[1] ** 3 - T[0] ** 3)) / (3 * (T[1] ** 2 - T[0] ** 2))], F: [f, 0] });
    }
    if (nudo) cargas.push({ t: "giro", en: "mástil", n: "Cabina y mecanismo de giro", c: "cabina y giro", p: [0, H], F: [0, -W.giro] });
    const O = nudo ? [0, H] : T && T[0] === 0 ? [0, 0] : cortes.length ? cortes[0].p : [0, H], fila = (n, F, M, p) => ({ n, H: F[0], V: F[1], M: M + (p[0] - O[0]) * F[1] - (p[1] - O[1]) * F[0] });
    const filas = [...cortes.map((c) => fila(c.nom, c.F, c.M, c.p)), ...cargas.map((c) => fila(c.n, c.F, 0, c.p))], suma = filas.reduce((s, q) => ({ H: s.H + q.H, V: s.V + q.V, M: s.M + q.M }), { H: 0, V: 0, M: 0 });
    return { P, K, T, nudo, cortes, cargas, filas, suma, O, donde: nudo ? "la unión de la pluma con el mástil" : T && T[0] === 0 ? "la base del mástil" : "el primer corte de la tabla", lista: lista(o, P, T) };
  }
  // ---------- Axil de las barras: método de las secciones ----------
  // Cada cordón se obtiene con el flector en el nudo opuesto; cada diagonal, con el cortante de su panel, menos lo que ya resiste el cordón de arriba donde la pluma baja en cuña.
  // Cada barra: { g, n, A, B, N }, con sus extremos en metros. Las de la pluma y las del mástil salen por parejas, una en cada cara.
  function lista(o, P, T) {
    const l = [], y = H - HP, u = NB.length - 1;
    if (P) {
      const mete = (g, n, A, B, N) => { if (B[0] > P[0] + 1e-6 && A[0] < P[1] - 1e-6) l.push({ en: "Pluma", g, n, A, B, N }); }; let t0 = X0;
      for (let k = 0; k < u; k++) { const p = panel(o, k), { a, t, b } = p, U = [t, y + canto(t)]; mete("arriba", "Cordón de arriba", [t0, y + canto(t0)], U, -mPluma(a, o.Q, o.r) / canto(a)); mete("abajo", "Cada cordón de abajo", [a, y], [b, y], p.abajo); mete("diag", "Cada diagonal corta", [a, y], U, p.corta); mete("diag", "Cada diagonal larga", U, [b, y], p.larga); t0 = t; }
      mete("arriba", "Cordón de arriba", [t0, y + canto(t0)], [NB[u], y + canto(NB[u])], -mPluma(NB[u], o.Q, o.r) / canto(NB[u]));
    }
    if (T) for (let i = 0; i < NZ.length - 1; i++) {
      const a = NZ[i], b = NZ[i + 1]; if (b <= T[0] + 1e-6 || a >= T[1] - 1e-6) continue; const e = mastil(o, (a + b) / 2), s = i % 2 ? -1 : 1, M = (z) => mastil(o, z).M / 2 / LM, d = Math.hypot(LM, b - a) / LM, x = LM / 2; // la diagonal sube hacia la pluma (s = 1) o hacia el lastre
      l.push({ en: "Mástil", g: "pluma", n: "Cada cordón del lado de la pluma", A: [x, a], B: [x, b], N: e.N / 4 - M(s > 0 ? a : b) }, { en: "Mástil", g: "lastre", n: "Cada cordón del lado del lastre", A: [-x, a], B: [-x, b], N: e.N / 4 + M(s > 0 ? b : a) }, { en: "Mástil", g: "diagm", n: "Cada diagonal", A: [-s * x, a], B: [s * x, b], N: (s * e.T * d) / 2 });
    }
    return l;
  }
  const lugar = (b) => (b.en === "Pluma" ? "a " + nf((b.A[0] + b.B[0]) / 2, 1) + " m del mástil" : b.A[1] < 0.05 ? "en la base" : "a " + nf((b.A[1] + b.B[1]) / 2, 1) + " m de altura");
  function maximas(l) { // la barra más cargada de cada tipo
    const may = (n, f) => { const v = l.filter(f); return v.length ? [{ ...v.reduce((a, b) => (Math.abs(b.N) > Math.abs(a.N) ? b : a)), n }] : []; };
    return [...may("Cordón de arriba", (b) => b.g === "arriba"), ...may("Cordones de abajo, cada uno", (b) => b.g === "abajo"), ...may("Diagonales traccionadas, cada una", (b) => b.g === "diag" && b.N > 0), ...may("Diagonales comprimidas, cada una", (b) => b.g === "diag" && b.N < 0), ...may("Cordones del lado de la pluma, cada uno", (b) => b.g === "pluma"), ...may("Cordones del lado del lastre, cada uno", (b) => b.g === "lastre"), ...may("Diagonales, cada una", (b) => b.g === "diagm")];
  }
  const cuna = (o, x) => (x > 25.77 && x < 35.77 ? (0.066 * -mPluma(x, o.Q, o.r)) / canto(x) : 0); // cortante que resiste el cordón de arriba por ir inclinado
  function aMano(o, p) { // axiles a mano del panel que se compara con Ansys
    if (p.en === "pluma") { const q = panel(o, p.k); return [["Cordón de arriba", "arriba", q.arriba], ["Cada cordón de abajo", "abajo+", q.abajo], ["Cada diagonal corta", "corta2+", q.corta], ["Cada diagonal larga", "larga2+", q.larga]]; }
    const d = (p.b - p.a) / 2, m = (p.M + p.V * d) / 2 / LM; return [["Cordón más cargado, lado de la pluma", "pluma+", p.N / 4 + m], ["Cordón más cargado, lado del lastre", "contra-", p.N / 4 - m], ["Cada diagonal", "cara3-3", (p.V / 2) * Math.hypot(LM, d) / LM, true]];
  }

  // Axiles del panel k: nudos de abajo en a y b, nudo de arriba en t. La diagonal corta va de a a t y la larga, de t a b.
  // El peso y las ruedas del carro llegan a los nudos: dentro del panel el cortante V es constante y el flector, una recta.
  function panel(o, k) {
    const a = NB[k], b = NB[k + 1], t = a + SA(a), h = canto(t), Ma = mPluma(a, o.Q, o.r), Mb = mPluma(b, o.Q, o.r), V = (Mb - Ma) / (b - a), Mt = Ma + V * (t - a);
    return { a, t, b, V, M: (Ma + Mb) / 2, arriba: -Mb / canto(b), abajo: Mt / h / 2, corta: (-(V - cuna(o, a + 1e-6)) / 2) * dp(a, t, h), larga: ((V - cuna(o, b - 1e-6)) / 2) * dp(t, b, h) };
  }

  const datos = (o) => ({ panel: (k) => panel(o, k), cuna: (x) => cuna(o, x), mastil: (z) => mastil(o, z) });
  const compara = (o, q) => AnsysGrua.paneles(q, datos(o)).flatMap((p) => { const a = AnsysGrua.axiles(window.ANSYS_GRUA[p.id], p); return aMano(o, p).map(([n, c, m]) => ({ id: p.id, c: p.c, n, a: a[c], m })); }); // para las pruebas: Ansys frente a mano en todos los paneles

  // ---------- Dibujo de la zona aislada ----------
  function dibuja(svg, o, q) {
    const W0 = svg.clientWidth || 420, C = { ink: css("--ink"), mut: css("--mut"), tr: css("--trac"), co: css("--comp"), steel: css("--steel"), conc: css("--conc"), fig: css("--fig"), red: css("--red") }, MA = "light-dark(#a65a00,#f0a040)";
    const { P, K, T } = q, xs = [...(P ? P : []), ...(K ? [-K[0], -K[1]] : []), ...(T ? [-SM / 2, SM / 2] : [])], zs = [...(P ? [H - HP, H - HP + canto(Math.max(P[0], X0))] : []), ...(K || q.nudo ? [H, H - HP] : []), ...(T ? T : [])], x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const lat = W0 < 400 ? 72 : 88, arr = 62 + (q.nudo ? 6 : 0), aba = 78, k = Math.min((W0 - 2 * lat) / Math.max(x1 - x0, 1), (P || K ? 210 : 330) / Math.max(z1 - z0, 1), 64), HH = Math.round((z1 - z0) * k + arr + aba), X = (x) => W0 / 2 + (x - (x0 + x1) / 2) * k, Y = (z) => arr + (z1 - z) * k;
    svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W0} ${HH}`); svg.setAttribute("height", HH);
    const L = (a, b, c, w, ex) => S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: c, "stroke-width": w, "stroke-linecap": "round", ...ex }, svg), et = [], tx = (x, y, t, c, an = "middle") => et.push({ x, y, t, c, an });
    const fl = (a, b, c, w = 2.8) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], h = 9 + w * 0.6; L(a, [b[0] - u[0] * h * 0.7, b[1] - u[1] * h * 0.7], c, w, { "stroke-linecap": "butt" }); S("path", { d: `M${b[0]} ${b[1]}L${b[0] - u[0] * h - u[1] * h * 0.5} ${b[1] - u[1] * h + u[0] * h * 0.5}L${b[0] - u[0] * h + u[1] * h * 0.5} ${b[1] - u[1] * h - u[0] * h * 0.5}Z`, fill: c }, svg); };
    // celosía: cada barra, recortada a la zona, con el color de su axil y el valor si cabe
    const w1 = Math.max(2, Math.min(4.6, k * 0.1)), w2 = Math.max(1.3, w1 * 0.62), rot = []; for (const b of q.lista) {
      const i = b.en === "Pluma" ? 0 : 1, [lo, hi] = i ? T : P, t = (v) => (v - b.A[i]) / (b.B[i] - b.A[i]), s = Math.max(0, t(lo)), e = Math.min(1, t(hi)), pt = (f) => [X(b.A[0] + (b.B[0] - b.A[0]) * f), Y(b.A[1] + (b.B[1] - b.A[1]) * f)]; if (e <= s) continue; const p1 = pt(s), p2 = pt(e), di = b.g === "diag" || b.g === "diagm";
      b.el = L(p1, p2, Math.abs(b.N) < 0.05 ? C.steel : b.N > 0 ? C.tr : C.co, di ? w2 : w1, { "stroke-linecap": di ? "round" : "butt" }); b.p = [p1, p2]; const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), pan = i ? (b.B[1] - b.A[1]) * k : (b.B[0] < 25.8 ? 1.6 : canto(b.B[0])) * k; if (Math.abs(b.N) >= 0.05 && l > 40 && e - s > 0.55 && pan > (i ? 44 : 50)) rot.push({ b, p1, p2 });
    }
    const conN = rot.length > 0;
    if (K) L([X(-K[1]), Y(H - 0.9)], [X(-K[0]), Y(H - 0.9)], C.steel, Math.max(4, k * 0.3), { "stroke-linecap": "butt" });
    if (K) { const l = [[-XT, H - 0.9], [-0.7, H + 0.35]], y = (x) => l[0][1] + ((x + XT) / (XT - 0.7)) * (l[1][1] - l[0][1]), a = Math.max(-K[1], -XT), b = Math.min(-K[0], -0.7); if (b - a > 0.1) L([X(a), Y(y(a))], [X(b), Y(y(b))], C.steel, Math.max(1.6, k * 0.07)); } // tirantes
    if (q.nudo) S("rect", { x: X(-SM * 0.65), y: Y(H) - 2, width: SM * 1.3 * k, height: HP * k + 4, fill: C.steel }, svg);
    const alto = (c) => (c.en === "pluma" ? canto(Math.max(c.p[0], X0)) : HP), m = (c) => [X(c.p[0]), c.n[0] ? Y(H - HP + alto(c) / 2) : Y(c.p[1])];
    // fuerzas de cada corte
    for (const c of q.cortes) {
      const [px, py] = m(c), h = c.n[0] !== 0, d = h ? c.n[0] : -c.n[1], cc = c.N < 0 ? C.co : C.tr; let bajo = false;
      if (h) { // pluma o contrapluma: cortante vertical y flector
        const up = c.F[1] > 0, g = (alto(c) * k) / 2 + 13, x = px + d * 11; if (c.T >= 0.05) { fl([x, py + (up ? g : -g)], [x, py + (up ? -g : g)], C.ink); tx(x + d * 4, up ? py - g - 9 : py + g + 17, "T " + fk(c.T) + " kN", C.ink); bajo = !up; }
        if (Math.abs(c.M) >= 0.05) { arco(px + d * 14, py, d, c.M > 0, g + 4); tx(px + d * 26, bajo ? py - g - 12 : py + g + 20, "M " + fk(c.M) + " kN·m", MA); }
      } else { // mástil: axil vertical, cortante horizontal y flector
        const g = (SM * k) / 2 + 13, y = py + d * 11, abajo = d > 0; if (c.T >= 0.05) { const s = Math.sign(c.F[0]); fl([px - s * g, y], [px + s * g, y], C.ink); tx(px + s * (g + 7), y + 5, "T " + fk(c.T) + " kN", C.ink, s > 0 ? "start" : "end"); }
        const y1 = py + d * 18, y2 = py + d * 52; c.F[1] > 0 === abajo ? fl([px, y2], [px, y1], cc, 3.2) : fl([px, y1], [px, y2], cc, 3.2); tx(px, abajo ? y2 + 15 : y2 - 7, "N " + fk(c.N) + " kN", cc);
        if (Math.abs(c.M) >= 0.05) { const s = c.T >= 0.05 ? -Math.sign(c.F[0]) : 1; arco(px, py + d * 14, null, c.M > 0, g + 4, d); tx(px + s * (g + 12), py + d * 30 + 5, "M " + fk(c.M) + " kN·m", MA, s > 0 ? "start" : "end"); }
      }
    }
    function arco(x, y, d, anti, g, v) { // flecha curva por fuera del corte; anti: antihorario
      const A = d != null ? [x, y + g] : [x - g, y], B = d != null ? [x, y - g] : [x + g, y], Q = d != null ? [x + d * 30, y] : [x, y + v * 30]; let ini = A, fin = B; const giro = (B[0] - A[0]) * (Q[1] - A[1]) - (B[1] - A[1]) * (Q[0] - A[0]); // en pantalla, y hacia abajo
      if (giro > 0 !== anti) [ini, fin] = [B, A]; const t = [fin[0] - Q[0], fin[1] - Q[1]], l = Math.hypot(...t), u = [t[0] / l, t[1] / l], e = [fin[0] - u[0] * 8, fin[1] - u[1] * 8]; S("path", { d: `M${ini[0]} ${ini[1]}Q${Q[0]} ${Q[1]} ${e[0]} ${e[1]}`, stroke: MA, "stroke-width": 2.4, fill: "none" }, svg); S("path", { d: `M${fin[0]} ${fin[1]}L${fin[0] - u[0] * 11 - u[1] * 5.5} ${fin[1] - u[1] * 11 + u[0] * 5.5}L${fin[0] - u[0] * 11 + u[1] * 5.5} ${fin[1] - u[1] * 11 - u[0] * 5.5}Z`, fill: MA }, svg);
    }
    // cargas que actúan dentro de la zona
    const v = q.cargas.find((c) => c.t === "viento"), lv = v ? Math.sign(v.F[0]) : 1, ym = T ? Y(T[0] + (T[1] - T[0]) * (q.nudo ? 0.3 : 0.5)) : 0, gancho = q.cargas.find((c) => c.t === "gancho" || c.t === "lastre");
    for (const c of q.cargas) {
      const F = Math.hypot(...c.F), s = fk(F) + " kN"; if (F < 0.05) continue;
      if (c.t === "viento") { const x = X((-lv * SM) / 2) - lv * (conN ? 22 : 6), y = ym; for (const e of [-12, 0, 12]) fl([x - lv * 26, y + e], [x, y + e], C.mut, 1.5); tx(x - lv * 32, y - 2, c.c, C.mut, lv > 0 ? "end" : "start"); tx(x - lv * 32, y + 13, s, C.mut, lv > 0 ? "end" : "start"); }
      else if (c.en === "mástil" && c.t === "peso") { const x = X((lv * SM) / 2) + lv * (conN ? 28 : 14), y = ym; fl([x, y - 17], [x, y + 17], C.mut, 1.8); tx(x + lv * 8, y - 2, c.c, C.mut, lv > 0 ? "start" : "end"); tx(x + lv * 8, y + 13, s, C.mut, lv > 0 ? "start" : "end"); }
      else if (c.t === "giro") { const x = X(0), y = Y(H) - 4; fl([x, y - 28], [x, y], C.mut, 1.8); tx(x, y - 34, c.c + " " + s, C.mut); }
      else { const x = X(c.p[0]), y = Y(H - HP) + 3, gr = c.t !== "peso"; fl([x, y], [x, y + (gr ? 34 : 24)], gr ? C.red : C.mut, gr ? 2.8 : 1.8); if (gr) tx(x, y + 50, c.c + " " + s, C.red); else { const d = gancho && X(gancho.p[0]) > x ? -1 : 1; q.nudo ? tx(x, y + 39, c.c + " " + s, C.mut) : tx(x + d * 9, y + 17, c.c + " " + s, C.mut, d > 0 ? "start" : "end"); } }
    }
    // axil de cada barra, girado a lo largo de ella; el de los cordones, por dentro en la pluma y por fuera en el mástil
    for (const { b, p1, p2 } of rot) {
      let x = (p1[0] + p2[0]) / 2, y = (p1[1] + p2[1]) / 2, a = (Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) * 180) / Math.PI; if (a > 90) a -= 180; if (a <= -90) a += 180; if (b.g === "arriba") y += 11; else if (b.g === "abajo") y -= 10; else if (b.g === "pluma") x += 11; else if (b.g === "lastre") x -= 11;
      const t = S("text", { x, y, "text-anchor": "middle", dy: "0.35em", transform: `rotate(${a.toFixed(1)} ${x} ${y})`, "font-size": 11.5, "font-weight": 700, fill: b.N > 0 ? C.tr : C.co, "font-family": "Overpass,system-ui,sans-serif", stroke: C.fig, "stroke-width": 3.5, "paint-order": "stroke", "pointer-events": "none" }, svg); t.textContent = (b.N > 0 ? "+" : "−") + fk(b.N);
    }
    for (const b of q.lista) if (b.p) { const h = L(b.p[0], b.p[1], "transparent", 13, { "pointer-events": "stroke" }), pon = () => { svg.querySelector(".gz-sel")?.remove(); const s = L(b.p[0], b.p[1], C.ink, 8, { opacity: 0.28, class: "gz-sel", "pointer-events": "none" }); b.el.before(s); ui.lb.replaceChildren(mk("b", null, b.n + ", " + lugar(b) + ": "), Math.abs(b.N) < 0.05 ? "sin axil." : (b.N > 0 ? "+" : "−") + fk(b.N) + " kN, " + (b.N > 0 ? "tracción." : "compresión.")); }; h.addEventListener("pointerenter", pon); h.addEventListener("pointerdown", pon); }
    // rótulos: primero se colocan y luego se separan los que se pisan
    for (const e of et) { e.w = e.t.length * 7 + 4; const x = e.an === "start" ? e.x : e.an === "end" ? e.x - e.w : e.x - e.w / 2; e.l = Math.min(Math.max(3, x), W0 - e.w - 3); }
    for (let n = 0; n < 60; n++) { let ok = true; for (let i = 0; i < et.length; i++) for (let j = i + 1; j < et.length; j++) { const a = et[i], b = et[j], dx = Math.min(a.l + a.w, b.l + b.w) - Math.max(a.l, b.l), dy = 15 - Math.abs(a.y - b.y); if (dx > 0 && dy > 0) { ok = false; const s = a.y <= b.y ? 1 : -1; a.y -= (s * dy) / 2 + 0.2; b.y += (s * dy) / 2 + 0.2; } } for (const e of et) e.y = Math.min(HH - 5, Math.max(13, e.y)); if (ok) break; }
    for (const e of et) { const t = S("text", { x: e.l + e.w / 2, y: e.y, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: e.c, "font-family": "Overpass,system-ui,sans-serif", stroke: C.fig, "stroke-width": 4, "paint-order": "stroke" }, svg); t.textContent = e.t; }
  }

  // ---------- Panel ----------
  const zona = { on: false, h: null, n: "", dedo: false }; let ui = null;
  const ZONAS = { "Arranque de la pluma": () => Nave.circulo(4.2, ZB, 3, 2.4), "Carro": (o) => Nave.circulo(Math.min(o.r, LJ - 2.5), ZB, 2.6, 2.4), "Unión con el mástil": () => Nave.circulo(0, H - 2.4, 4.4, 4.4), "Mitad del mástil": () => Nave.circulo(0, H / 2, 2.6, 3), "Base": () => Nave.circulo(0, 1.6, 2.8, 3.2) };
  const eligiendo = () => zona.on && !(zona.h && zona.dedo);
  function nombre(q) {
    const l = []; if (q.nudo) l.push("unión de la pluma, la contrapluma y el mástil"); else { if (q.P) l.push("pluma, de " + nf(q.P[0], 1) + " a " + nf(q.P[1], 1) + " m del mástil"); if (q.K) l.push("contrapluma, de " + nf(q.K[0], 1) + " a " + nf(q.K[1], 1) + " m del mástil"); if (q.T) l.push("mástil, de " + nf(q.T[0], 1) + " a " + nf(q.T[1], 1) + " m de altura"); }
    const s = l.join("; "); return s[0].toUpperCase() + s.slice(1) + ".";
  }
  function crea(svg, root, redibuja) {
    const bt = mk("button", "alt", "Rodear una zona"), qt = mk("button", "zq", "✕ Quitar zona"), pie = mk("div", "gz-pie"), gz = mk("div", "gz"), zn = mk("p", "zn"), zch = mk("div", "zch"), otra = mk("button", "alt", "Rodear otra"), dib = S("svg", { role: "img", "aria-label": "Zona rodeada, aislada, con las fuerzas que recibe" }), tb = mk("div", "zt gz-b"), eq = mk("div", "zt gz-e"), ans = mk("div", "gz-an"), lb = mk("p", "meta gz-lb"), sin = mk("p", "meta"); for (const b of [bt, qt, otra]) b.type = "button"; zn.setAttribute("aria-live", "polite");
    const av = mk("button", "alt", "Ver en Ansys"), visor = AnsysGrua.crea(); av.type = "button"; visor.el.hidden = true; ans.hidden = true; visor.ver.prepend(av); ans.append(visor.ver, sin, visor.el); av.onclick = () => { zona.ansys = !zona.ansys; redibuja(); };
    const pista = mk("span", "gz-pista", "Dibuja un círculo sobre la figura"); pie.append(pista, bt, qt); svg.before(pie); gz.append(zn, zch, ans, dib, lb, tb); const pon = (h, n, dedo) => { zona.h = h; zona.n = n || ""; zona.dedo = !!dedo; redibuja(); if (h && innerWidth < 1000) gz.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); };
    bt.onclick = () => { zona.on = true; pon(null); qt.focus({ preventScroll: true }); if (innerWidth < 1000) svg.scrollIntoView({ block: "center" }); }; qt.onclick = () => { zona.on = false; pon(null); bt.focus({ preventScroll: true }); }; otra.onclick = () => { pon(null); if (innerWidth < 1000) svg.scrollIntoView({ block: "center" }); };
    for (const n in ZONAS) { const b = mk("button", "alt", n); b.type = "button"; b.onclick = () => pon(ZONAS[n](ui.o), n, matchMedia("(pointer:coarse)").matches); zch.append(b); } zch.append(otra);
    let pt = null, tr = null; const met = (e) => { const r = svg.getBoundingClientRect(), g = ui.g; return [(e.clientX - r.left - g.xm) / g.k, (g.yg - (e.clientY - r.top)) / g.k]; };
    svg.addEventListener("pointerdown", (e) => { if (!eligiendo() || ui.rota || e.button) return; e.preventDefault(); pt = [met(e)]; svg.setPointerCapture(e.pointerId); tr = S("path", { fill: "#e0a100", "fill-opacity": 0.15, stroke: css("--ink"), "stroke-width": 2.4, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg); });
    svg.addEventListener("pointermove", (e) => { if (!pt) return; pt.push(met(e)); tr.setAttribute("d", camino(pt)); });
    svg.addEventListener("pointerup", (e) => { if (!pt) return; const p = pt, a = (i) => Math.max(...p.map((q) => q[i])) - Math.min(...p.map((q) => q[i])); pt = null; pon(Math.max(a(0), a(1)) * ui.g.k < 14 || Math.min(a(0), a(1)) < 0.4 ? Nave.circulo(p[0][0], p[0][1], 2.6) : Nave.envolvente(p), "", e.pointerType === "touch"); });
    svg.addEventListener("pointercancel", () => { if (pt) { pt = null; redibuja(); } });
    ui = { svg, root, pista, bt, qt, pie, gz, zn, zch, otra, dib, tb, eq, ans, av, visor, lb, sin, g: null, o: null, rota: false }; return { gz, eq };
  }
  const camino = (p) => "M" + p.map(([x, z]) => (ui.g.xm + x * ui.g.k).toFixed(1) + " " + (ui.g.yg - z * ui.g.k).toFixed(1)).join("L");
  function marca() { if (zona.on && zona.h) S("path", { d: camino(zona.h) + "Z", fill: "#e0a100", "fill-opacity": 0.2, stroke: css("--ink"), "stroke-width": 2, "stroke-dasharray": "6 5", "stroke-linejoin": "round" }, ui.svg); }
  function tabla(cab, filas, suma) {
    const t = mk("table"), h = mk("thead"), b = mk("tbody"), fila = (l, th, c) => { const r = mk("tr", c); l.forEach((v, i) => { const x = mk(th || !i ? "th" : "td"); if (th || !i) x.scope = th ? "col" : "row"; x.append(...(Array.isArray(v) ? v : [v])); r.append(x); }); return r; };
    h.append(fila(cab, true)); for (const f of filas) b.append(fila(f)); if (suma) b.append(fila(suma, false, "suma")); t.append(h, b); return t;
  }
  function pinta(o, g, rota) { // se llama con cada cambio de la grúa
    ui.o = o; ui.g = g; ui.rota = rota; const { bt, qt, pie, gz, zn, zch, otra, dib, tb, eq, ans, av, visor, lb, sin, svg, root } = ui, on = zona.on && !rota, q = on && zona.h ? solido(o, zona.h) : null, ok = !!(q && (q.P || q.K || q.T));
    pie.hidden = rota; bt.hidden = on; ui.pista.hidden = !(on && eligiendo() && !zona.h); qt.hidden = !on; qt.textContent = ok ? "✕ Quitar zona" : "✕ Cancelar"; gz.hidden = !on; root.classList.toggle("conzona", on); dib.style.display = ok ? "" : "none"; tb.hidden = eq.hidden = !ok; if (!ok) ans.hidden = lb.hidden = true; otra.hidden = !(ok && zona.dedo);
    svg.style.cursor = on && eligiendo() ? "crosshair" : ""; svg.style.touchAction = on && eligiendo() ? "none" : "pan-y"; if (!on) return; zch.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === zona.n))); zn.replaceChildren();
    if (!ok) { zn.append(mk("b", null, zona.h ? "Ahí no hay ninguna barra. " : "Rodea una zona de la grúa. "), "Dibuja un círculo con el ratón o con el dedo sobre la figura, o elige una de estas."); return; }
    zn.append(mk("b", null, nombre(q)), " Fuerzas que recibe: N, axil; T, cortante; M, flector."); 
    const lp = AnsysGrua.paneles(q, datos(o)), va = !!(lp.length && zona.ansys); ans.hidden = false; visor.ver.hidden = !lp.length; sin.hidden = !!lp.length; sin.textContent = "Esta parte todavía no está calculada en Ansys."; av.textContent = va ? "Ver los esfuerzos" : "Ver en Ansys"; visor.el.hidden = !va; visor.ver.classList.toggle("solo", !va); dib.style.display = va ? "none" : ""; lb.hidden = va || !q.lista.length; lb.textContent = (matchMedia("(pointer:coarse)").matches ? "Toca" : "Señala") + " una barra para leer su axil, en kN.";
    if (va) visor.pinta(q, lp, (p) => aMano(o, p), JSON.stringify(zona.h)); else dibuja(dib, o, q);
    const abierta = !!tb.querySelector("details[open]"); tb.replaceChildren(); if (q.lista.length) {
      const col = (N, d) => (Math.abs(N) < 0.05 ? "0" : mk("b", d ? null : N > 0 ? "t-r" : "t-b", (d ? "±" : N > 0 ? "+" : "−") + fk(N))), dos = q.P && q.T;
      tb.append(tabla(["Barra más cargada de la zona", "Axil (kN)", "Dónde"], maximas(q.lista).map((b) => [(dos ? b.en + ". " : "") + b.n, [col(b.N, b.g === "diagm")], Math.abs(b.N) < 0.05 ? "" : lugar(b)])));
      const p = mk("p", "meta"); p.append("+ tracción, − compresión. ", q.T && Math.abs(mastil(o, q.T[0]).T) < 0.05 ? "Sin viento no hay cortante en el mástil, y sus diagonales no trabajan. " : q.T ? "En el mástil, las diagonales alternan tracción y compresión, y las de la cara de atrás van al revés que las dibujadas. " : ""); tb.append(p);
      const de = mk("details", "gz-todas"); de.open = abierta; de.append(mk("summary", null, "Axil de todas las barras de la zona")); const n1 = (v) => nf(v, 1);
      if (q.P) { const f = []; for (let k = 0; k < NB.length - 1; k++) if (NB[k + 1] > q.P[0] && NB[k] < q.P[1]) { const p = panel(o, k); f.push([n1(p.a) + " a " + n1(p.b), [col(p.arriba)], [col(p.abajo)], [col(p.corta)], [col(p.larga)]]); } de.append(tabla(["Pluma, m del mástil", "Cordón de arriba", "Cordones de abajo", "Diagonal corta", "Diagonal larga"], f)); }
      if (q.T) { const f = []; for (let i = NZ.length - 2; i >= 0; i--) { const m = q.lista.filter((b) => b.en === "Mástil" && b.A[1] === NZ[i]); if (m.length) f.push([n1(NZ[i]) + " a " + n1(NZ[i + 1]), ...["pluma", "lastre", "diagm"].map((g) => [col(m.find((b) => b.g === g).N, g === "diagm")])]); } de.append(tabla(["Mástil, m de altura", "Cordones, lado de la pluma", "Cordones, lado del lastre", "Diagonales"], f)); } tb.append(de);
    }
    if (q.K && !q.P && !q.T) tb.append(mk("p", "meta", "La contrapluma no es una celosía: son dos vigas con dos tirantes que suben hasta la cabina. El flector y el cortante son los de la sección completa, vigas y tirantes juntos."));
    const n1 = (v) => { const s = nf(Math.abs(v) < 0.05 ? 0 : v, 1); return v >= 0.05 ? "+" + s : s; }, a = mk("a", null, "Equilibrio y sólido libre"); a.href = "#solido-libre"; const hip = mk("p", "meta", "Las medidas exteriores son las de la ficha de Liebherr: la pluma es triangular, con un cordón arriba y dos abajo, mide 1,84 m de alto en los tres primeros tramos y 1,24 m en el último tercio; el mástil es cuadrado, de 1,20 m de lado. La posición de las diagonales está medida en el dibujo de la ficha. Los perfiles no aparecen en ella y son una suposición. El axil de cada barra sale de cortar la celosía y plantear el equilibrio, con las distancias entre ejes de cordones. No se cuentan la torsión al girar ni el viento sobre la pluma. "); hip.append(a);
    eq.replaceChildren(mk("p", "zt1", "Comprobación del equilibrio de la zona"), mk("p", "meta", "Signos: positivo hacia la derecha, hacia arriba y en sentido antihorario. Los momentos se toman respecto a " + q.donde + "."), tabla(["Fuerza", "Horizontal (kN)", "Vertical (kN)", "Momento (kN·m)"], q.filas.filter((f) => Math.max(Math.abs(f.H), Math.abs(f.V), Math.abs(f.M)) >= 0.05).map((f) => [f.n, n1(f.H), n1(f.V), n1(f.M)]), ["Suma", n1(q.suma.H), n1(q.suma.V), n1(q.suma.M)]), hip);
  }
  return { solido, zona, eligiendo, crea, marca, pinta, ZONAS, NB, HP, visor: () => ui.visor, compara, datos };
})();
