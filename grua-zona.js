// Rodear una zona de la grúa: el sólido libre de esa parte, el axil de las barras de la celosía y la comprobación del equilibrio.
// Ejes en metros: x desde el eje del mástil hacia la pluma, z desde el suelo. Signos: + derecha, arriba y antihorario.
// La geometría de la celosía es una hipótesis (el fabricante no la publica): pluma triangular con un cordón arriba y dos abajo, y mástil cuadrado.
window.GruaZona = (() => {
  "use strict";
  const { canto, ancho, H, X0, CONTRA, XL, seg, LJ, W, mPluma, mContra } = Grua.modelo, G9 = 9.81;
  const HP = 1.2, NP = 26, PP = (LJ - X0) / NP, NM = 30, PM = H / NM; // HP: del borde de arriba del mástil al cordón de abajo de la pluma; paneles y paso de los nudos
  const SM = 1.2, lm = (z) => (z < 12 ? 1.3 : 1.08), dp = (x) => Math.hypot(PP / 2, canto(x), ancho(x) / 2) / canto(x), dm = (z) => Math.hypot(lm(z), PM) / lm(z), ZB = H - 0.5; // lm: lado del mástil entre ejes; // dp y dm: largo de la diagonal entre su proyección; ZB: altura a la que se dibuja la pluma
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−"), fk = (v) => nf(Math.abs(v), Math.abs(v) < 99.95 ? 1 : 0);
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const S = (n, a, p) => { const e = document.createElementNS("http://www.w3.org/2000/svg", n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };

  // ---------- Esfuerzos en cualquier sección ----------
  const pesoPluma = (a, b) => seg.reduce((s, t) => { const x = Math.max(a, t.a), y = Math.min(b, t.b); if (y > x) { s.F += t.q * (y - x); s.S += (t.q * (y * y - x * x)) / 2; } return s; }, { F: 0, S: 0 });
  const tPluma = (o, x) => pesoPluma(x, LJ).F + (o.r > x ? W.gancho(o) : 0), qC = W.contra / CONTRA, tContra = (x) => qC * (CONTRA - x) + (x < XL ? W.lastre : 0);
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
      const w = qC * (K[1] - K[0]); if (w > 1e-6) cargas.push({ t: "peso", en: "contrapluma", n: "Peso de la contrapluma", c: "peso", p: [-(K[0] + K[1]) / 2, H], F: [0, -w] });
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
    return { P, K, T, nudo, cortes, cargas, filas, suma, O, donde: nudo ? "la unión de la pluma con el mástil" : T && T[0] === 0 ? "la base del mástil" : "el primer corte de la tabla", barras: barras(o, P, T) };
  }
  // ---------- Axil de las barras: método de las secciones ----------
  // Cada cordón se obtiene con el flector en el nudo opuesto; cada diagonal, con el cortante de su panel, menos lo que ya resiste el cordón de arriba donde la pluma baja en cuña.
  const may = (l) => l.reduce((a, b) => (Math.abs(b.N) > Math.abs(a.N) ? b : a));
  function barras(o, P, T) {
    const out = [];
    if (P) {
      const s = [], i = [], d = []; for (let k = 0; k < NP; k++) {
        const a = X0 + k * PP, m = a + PP / 2, b = a + PP, hay = (x, y) => y > P[0] && x < P[1];
        if (hay(k ? a - PP / 2 : a, m)) s.push({ N: -mPluma(a, o.Q, o.r) / canto(a), x: a }); if (hay(a, b)) i.push({ N: mPluma(m, o.Q, o.r) / canto(m) / 2, x: m });
        for (const [x, y, g] of [[a, m, -1], [m, b, 1]]) if (hay(x, y)) { const c = (x + y) / 2, cu = c > 25.77 && c < 35.77 ? (0.057 * -mPluma(c, o.Q, o.r)) / canto(c) : 0; d.push({ N: (g * (tPluma(o, c) - cu) * dp(c)) / 2, x: c }); };
      }
      const lug = (q) => "a " + nf(q.x, 1) + " m del mástil"; if (s.length) out.push({ en: "Pluma", n: "Cordón de arriba", ...may(s), lug });
      if (i.length) out.push({ en: "Pluma", n: "Cordones de abajo, cada uno", ...may(i), lug }); for (const g of [1, -1]) { const l = d.filter((q) => q.N * g > 0); if (l.length) out.push({ en: "Pluma", n: g > 0 ? "Diagonales traccionadas, cada una" : "Diagonales comprimidas, cada una", ...may(l), lug }); }
    }
    if (T) {
      const p = [], c = [], d = []; for (let k = 0; k <= NM; k++) { const z = Math.min(T[1], Math.max(T[0], k * PM)), e = mastil(o, z), m = e.M / lm(z) / 2; p.push({ N: e.N / 4 - m, x: z }); c.push({ N: e.N / 4 + m, x: z }); d.push({ N: (Math.abs(e.T) * dm(z)) / 2, x: z }); }
      const lug = (q) => (q.x < 0.05 ? "en la base" : "a " + nf(q.x, 1) + " m de altura"); out.push({ en: "Mástil", n: "Cordones del lado de la pluma, cada uno", ...may(p), lug }, { en: "Mástil", n: "Cordones del lado del lastre, cada uno", ...may(c), lug }); const D = may(d); out.push({ en: "Mástil", n: "Diagonales, cada una", ...D, lug, dos: D.N >= 0.05 });
    }
    return out;
  }

  // ---------- Dibujo de la zona aislada ----------
  function dibuja(svg, o, q) {
    const W0 = svg.clientWidth || 420, C = { ink: css("--ink"), mut: css("--mut"), tr: css("--trac"), co: css("--comp"), steel: css("--steel"), conc: css("--conc"), fig: css("--fig"), red: css("--red") }, MA = "light-dark(#a65a00,#f0a040)";
    const { P, K, T } = q, xs = [...(P ? P : []), ...(K ? [-K[0], -K[1]] : []), ...(T ? [-SM / 2, SM / 2] : [])], zs = [...(P || K ? [H, H - HP] : []), ...(T ? T : [])], x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const lat = W0 < 400 ? 72 : 88, arr = 62 + (q.nudo ? 6 : 0), aba = 78, k = Math.min((W0 - 2 * lat) / Math.max(x1 - x0, 1), 210 / Math.max(z1 - z0, 1), 34), HH = Math.round((z1 - z0) * k + arr + aba), X = (x) => W0 / 2 + (x - (x0 + x1) / 2) * k, Y = (z) => arr + (z1 - z) * k;
    svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W0} ${HH}`); svg.setAttribute("height", HH);
    const L = (a, b, c, w, ex) => S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: c, "stroke-width": w, "stroke-linecap": "round", ...ex }, svg), et = [], tx = (x, y, t, c, an = "middle") => et.push({ x, y, t, c, an });
    const fl = (a, b, c, w = 2.8) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], h = 9 + w * 0.6; L(a, [b[0] - u[0] * h * 0.7, b[1] - u[1] * h * 0.7], c, w, { "stroke-linecap": "butt" }); S("path", { d: `M${b[0]} ${b[1]}L${b[0] - u[0] * h - u[1] * h * 0.5} ${b[1] - u[1] * h + u[0] * h * 0.5}L${b[0] - u[0] * h + u[1] * h * 0.5} ${b[1] - u[1] * h - u[0] * h * 0.5}Z`, fill: c }, svg); };
    // celosía: cada barra, recortada a la zona
    const w1 = Math.max(1.6, Math.min(4, k * 0.14)), w2 = Math.max(1, w1 * 0.55), trozo = (a, b, i, lo, hi, w) => { const va = a[i], vb = b[i], t = (v) => (v - va) / (vb - va), u = [t(lo), t(hi)].sort((x, y) => x - y), s = Math.max(0, u[0]), e = Math.min(1, u[1]); if (e <= s) return; const p = (t) => [X(a[0] + (b[0] - a[0]) * t), Y(a[1] + (b[1] - a[1]) * t)]; L(p(s), p(e), C.steel, w); };
    if (P) { const a = Math.max(P[0], X0); if (P[1] > a) { { const l = [a, 10.77, 25.77, 35.77, P[1]].filter((x) => x >= a && x <= P[1]); for (let i = 1; i < l.length; i++) L([X(l[i - 1] + 0.001), Y(H - HP + canto(l[i - 1] + 0.001))], [X(l[i]), Y(H - HP + canto(l[i] - 0.001))], C.steel, w1); } L([X(a), Y(H - HP)], [X(P[1]), Y(H - HP)], C.steel, w1); for (let i = 0; i < NP; i++) { const x = X0 + i * PP; const t = H - HP + canto(x + PP / 2); trozo([x, H - HP], [x + PP / 2, t], 0, a, P[1], w2); trozo([x + PP / 2, t], [x + PP, H - HP], 0, a, P[1], w2); } } }
    if (K) L([X(-K[1]), Y(H - 0.9)], [X(-K[0]), Y(H - 0.9)], C.steel, Math.max(4, k * 0.3), { "stroke-linecap": "butt" });
    if (T) { for (const x of [-SM / 2, SM / 2]) L([X(x), Y(T[0])], [X(x), Y(T[1])], C.steel, w1); for (let i = 0; i < NM; i++) { const s = i % 2 ? 1 : -1; trozo([(s * SM) / 2, i * PM], [(-s * SM) / 2, (i + 1) * PM], 1, T[0], T[1], w2); } }
    if (q.nudo) S("rect", { x: X(-SM * 0.65), y: Y(H) - 2, width: SM * 1.3 * k, height: HP * k + 4, fill: C.steel }, svg);
    const m = (c) => [X(c.p[0]), c.n[0] ? Y(ZB) : Y(c.p[1])];
    // fuerzas de cada corte
    for (const c of q.cortes) {
      const [px, py] = m(c), h = c.n[0] !== 0, d = h ? c.n[0] : -c.n[1], cc = c.N < 0 ? C.co : C.tr; let bajo = false;
      if (h) { // pluma o contrapluma: cortante vertical y flector
        const up = c.F[1] > 0, g = (HP * k) / 2 + 13, x = px + d * 11; if (c.T >= 0.05) { fl([x, py + (up ? g : -g)], [x, py + (up ? -g : g)], C.ink); tx(x + d * 4, up ? py - g - 9 : py + g + 17, "T " + fk(c.T) + " kN", C.ink); bajo = !up; }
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
      if (c.t === "viento") { const x = X((-lv * SM) / 2) - lv * 6, y = ym; for (const e of [-12, 0, 12]) fl([x - lv * 26, y + e], [x, y + e], C.mut, 1.5); tx(x - lv * 32, y - 2, c.c, C.mut, lv > 0 ? "end" : "start"); tx(x - lv * 32, y + 13, s, C.mut, lv > 0 ? "end" : "start"); }
      else if (c.en === "mástil" && c.t === "peso") { const x = X((lv * SM) / 2) + lv * 14, y = ym; fl([x, y - 17], [x, y + 17], C.mut, 1.8); tx(x + lv * 8, y - 2, c.c, C.mut, lv > 0 ? "start" : "end"); tx(x + lv * 8, y + 13, s, C.mut, lv > 0 ? "start" : "end"); }
      else if (c.t === "giro") { const x = X(0), y = Y(H) - 4; fl([x, y - 28], [x, y], C.mut, 1.8); tx(x, y - 34, c.c + " " + s, C.mut); }
      else { const x = X(c.p[0]), y = Y(H - HP) + 3, gr = c.t !== "peso"; fl([x, y], [x, y + (gr ? 34 : 24)], gr ? C.red : C.mut, gr ? 2.8 : 1.8); if (gr) tx(x, y + 50, c.c + " " + s, C.red); else { const d = gancho && X(gancho.p[0]) > x ? -1 : 1; q.nudo ? tx(x, y + 39, c.c + " " + s, C.mut) : tx(x + d * 9, y + 17, c.c + " " + s, C.mut, d > 0 ? "start" : "end"); } }
    }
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
    const bt = mk("button", "alt", "Rodear una zona"), qt = mk("button", "zq", "✕ Quitar zona"), pie = mk("div", "gz-pie"), gz = mk("div", "gz"), zn = mk("p", "zn"), zch = mk("div", "zch"), otra = mk("button", "alt", "Rodear otra"), dib = S("svg", { role: "img", "aria-label": "Zona rodeada, aislada, con las fuerzas que recibe" }), tb = mk("div", "zt gz-b"), eq = mk("div", "zt gz-e"), ans = mk("div", "gz-an"); for (const b of [bt, qt, otra]) b.type = "button"; zn.setAttribute("aria-live", "polite");
    ans.hidden = true; // sitio del botón «Ver en Ansys»: se mostrará cuando haya resultados de los tramos tipo
    const pista = mk("span", "gz-pista", "Dibuja un círculo sobre la figura"); pie.append(pista, bt, qt); svg.before(pie); gz.append(zn, zch, dib, tb, ans); const pon = (h, n, dedo) => { zona.h = h; zona.n = n || ""; zona.dedo = !!dedo; redibuja(); if (h && innerWidth < 1000) gz.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); };
    bt.onclick = () => { zona.on = true; pon(null); qt.focus({ preventScroll: true }); if (innerWidth < 1000) svg.scrollIntoView({ block: "center" }); }; qt.onclick = () => { zona.on = false; pon(null); bt.focus({ preventScroll: true }); }; otra.onclick = () => { pon(null); if (innerWidth < 1000) svg.scrollIntoView({ block: "center" }); };
    for (const n in ZONAS) { const b = mk("button", "alt", n); b.type = "button"; b.onclick = () => pon(ZONAS[n](ui.o), n, matchMedia("(pointer:coarse)").matches); zch.append(b); } zch.append(otra);
    let pt = null, tr = null; const met = (e) => { const r = svg.getBoundingClientRect(), g = ui.g; return [(e.clientX - r.left - g.xm) / g.k, (g.yg - (e.clientY - r.top)) / g.k]; };
    svg.addEventListener("pointerdown", (e) => { if (!eligiendo() || ui.rota || e.button) return; e.preventDefault(); pt = [met(e)]; svg.setPointerCapture(e.pointerId); tr = S("path", { fill: "#e0a100", "fill-opacity": 0.15, stroke: css("--ink"), "stroke-width": 2.4, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg); });
    svg.addEventListener("pointermove", (e) => { if (!pt) return; pt.push(met(e)); tr.setAttribute("d", camino(pt)); });
    svg.addEventListener("pointerup", (e) => { if (!pt) return; const p = pt, a = (i) => Math.max(...p.map((q) => q[i])) - Math.min(...p.map((q) => q[i])); pt = null; pon(Math.max(a(0), a(1)) * ui.g.k < 14 || Math.min(a(0), a(1)) < 0.4 ? Nave.circulo(p[0][0], p[0][1], 2.6) : Nave.envolvente(p), "", e.pointerType === "touch"); });
    svg.addEventListener("pointercancel", () => { if (pt) { pt = null; redibuja(); } });
    ui = { svg, root, pista, bt, qt, pie, gz, zn, zch, otra, dib, tb, eq, ans, g: null, o: null, rota: false }; return { gz, eq };
  }
  const camino = (p) => "M" + p.map(([x, z]) => (ui.g.xm + x * ui.g.k).toFixed(1) + " " + (ui.g.yg - z * ui.g.k).toFixed(1)).join("L");
  function marca() { if (zona.on && zona.h) S("path", { d: camino(zona.h) + "Z", fill: "#e0a100", "fill-opacity": 0.2, stroke: css("--ink"), "stroke-width": 2, "stroke-dasharray": "6 5", "stroke-linejoin": "round" }, ui.svg); }
  function tabla(cab, filas, suma) {
    const t = mk("table"), h = mk("thead"), b = mk("tbody"), fila = (l, th, c) => { const r = mk("tr", c); l.forEach((v, i) => { const x = mk(th || !i ? "th" : "td"); if (th || !i) x.scope = th ? "col" : "row"; x.append(...(Array.isArray(v) ? v : [v])); r.append(x); }); return r; };
    h.append(fila(cab, true)); for (const f of filas) b.append(fila(f)); if (suma) b.append(fila(suma, false, "suma")); t.append(h, b); return t;
  }
  function pinta(o, g, rota) { // se llama con cada cambio de la grúa
    ui.o = o; ui.g = g; ui.rota = rota; const { bt, qt, pie, gz, zn, zch, otra, dib, tb, eq, svg, root } = ui, on = zona.on && !rota, q = on && zona.h ? solido(o, zona.h) : null, ok = !!(q && (q.P || q.K || q.T));
    pie.hidden = rota; bt.hidden = on; ui.pista.hidden = !(on && eligiendo() && !zona.h); qt.hidden = !on; qt.textContent = ok ? "✕ Quitar zona" : "✕ Cancelar"; gz.hidden = !on; root.classList.toggle("conzona", on); dib.style.display = ok ? "" : "none"; tb.hidden = eq.hidden = !ok; otra.hidden = !(ok && zona.dedo);
    svg.style.cursor = on && eligiendo() ? "crosshair" : ""; svg.style.touchAction = on && eligiendo() ? "none" : "pan-y"; if (!on) return; zch.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === zona.n))); zn.replaceChildren();
    if (!ok) { zn.append(mk("b", null, zona.h ? "Ahí no hay ninguna barra. " : "Rodea una zona de la grúa. "), "Dibuja un círculo con el ratón o con el dedo sobre la figura, o elige una de estas."); return; }
    zn.append(mk("b", null, nombre(q)), " Fuerzas que recibe: N, axil; T, cortante; M, flector."); dibuja(dib, o, q);
    tb.replaceChildren(); if (q.barras.length) {
      const col = (N) => { if (Math.abs(N) < 0.05) return "0"; const s = mk("b", N > 0 ? "t-r" : "t-b", (N > 0 ? "+" : "−") + fk(N)); return s; }, dos = q.P && q.T;
      tb.append(tabla(["Barra más cargada de la zona", "Axil (kN)", "Dónde"], q.barras.map((b) => [(dos ? b.en + ". " : "") + b.n, b.dos ? [mk("b", null, "±" + fk(b.N))] : [col(b.N)], Math.abs(b.N) < 0.05 ? "" : b.lug(b)])));
      const p = mk("p", "meta"); p.append("+ tracción, − compresión. ", q.T && Math.abs(q.T && mastil(o, q.T[0]).T) < 0.05 ? "Sin viento no hay cortante en el mástil, y sus diagonales no trabajan. " : q.T ? "En el mástil, las diagonales alternan tracción y compresión. " : ""); tb.append(p);
    }
    if (q.K && !q.P && !q.T) tb.append(mk("p", "meta", "La contrapluma se calcula como una viga, sin celosía: solo tiene los esfuerzos de la sección."));
    const n1 = (v) => { const s = nf(Math.abs(v) < 0.05 ? 0 : v, 1); return v >= 0.05 ? "+" + s : s; }, a = mk("a", null, "Equilibrio y sólido libre"); a.href = "#solido-libre"; const hip = mk("p", "meta", "Las medidas exteriores son las de la ficha de Liebherr: la pluma es triangular, con un cordón arriba y dos abajo, mide 1,93 m de alto junto al mástil y 1,24 m en el último tercio; el mástil es cuadrado, de 1,42 m de lado en los primeros 12 m y de 1,20 m después. Los perfiles y el zigzag de las diagonales no aparecen en la ficha y son una suposición. El axil de cada barra sale de cortar la celosía y plantear el equilibrio, con las distancias entre ejes de cordones. No se cuentan la torsión al girar ni el viento sobre la pluma. "); hip.append(a);
    eq.replaceChildren(mk("p", "zt1", "Comprobación del equilibrio de la zona"), mk("p", "meta", "Signos: positivo hacia la derecha, hacia arriba y en sentido antihorario. Los momentos se toman respecto a " + q.donde + "."), tabla(["Fuerza", "Horizontal (kN)", "Vertical (kN)", "Momento (kN·m)"], q.filas.filter((f) => Math.max(Math.abs(f.H), Math.abs(f.V), Math.abs(f.M)) >= 0.05).map((f) => [f.n, n1(f.H), n1(f.V), n1(f.M)]), ["Suma", n1(q.suma.H), n1(q.suma.V), n1(q.suma.M)]), hip);
  }
  return { solido, zona, eligiendo, crea, marca, pinta, ZONAS, PP, NM, HP };
})();
