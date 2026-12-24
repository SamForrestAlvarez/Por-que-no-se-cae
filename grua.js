// Grúa torre interactiva: carga, posición del carro y viento -> diagramas de flectores y vuelco.
// Pesos, longitudes y tabla de cargas: ficha técnica de la Liebherr 85 EC-B 5 con pluma de 50 m.
// Presión del viento: q = (V/14,4)² kg/m², como en la guía de la UPV. Unidades: m, kN.
window.Grua = (function () {
  const G9 = 9.81, H = 35.4, SM = 1.2; // altura de la torre (tramo base de 12 m + 2 de 11,70 m) y lado del mástil
  const PLUMA = [[10.06, 1.81], [10.23, 1.12], [10.2, 0.74], [5.21, 0.47], [7.68, 0.39], [5.17, 0.19], [1.24, 0.06]]; // [largo m, peso t]
  const X0 = 0.7, CONTRA = 11.4, PC = 2.34, LASTRE = 11.2, XL = 10.4, CARRO = 0.17, TORRE = 9.15, GIRO = 5.31;
  const TABLA = [[2.4, 5], [15.8, 5], [17.5, 4.46], [20, 3.85], [22.5, 3.38], [25, 3], [27.5, 2.69], [30, 2.43], [32.5, 2.21], [35, 2.03], [37.5, 1.87], [40, 1.72], [42.5, 1.6], [45, 1.49], [47.5, 1.39], [50, 1.3]];
  const max = (r) => { for (let i = 1; i < TABLA.length; i++) if (r <= TABLA[i][0]) { const [a, b] = [TABLA[i - 1], TABLA[i]]; return a[1] + ((b[1] - a[1]) * (r - a[0])) / (b[0] - a[0]); } return 1.3; };
  const seg = (() => { let x = X0; return PLUMA.map(([l, w]) => { const s = { a: x, b: x + l, q: (w * G9) / l }; x += l; return s; }); })();
  const LJ = seg.at(-1).b;
  // Flector de la pluma a distancia x del mástil (negativo: tracciona arriba)
  function mPluma(x, Q, r) { let m = 0; for (const s of seg) { const a = Math.max(s.a, x); if (s.b > a) m -= s.q * (s.b - a) * ((a + s.b) / 2 - x); } if (r > x) m -= (Q + CARRO) * G9 * (r - x); return m; }
  function mContra(x) { const q = (PC * G9) / CONTRA; return -(q * (CONTRA - x) ** 2) / 2 - (x < XL ? LASTRE * G9 * (XL - x) : 0); }
  function calc(o) {
    const fuera = o.v > 72 && o.vel !== false, r = fuera ? 3 : o.r, Q = fuera ? 0 : o.lim === false ? o.Q : Math.min(o.Q, max(r)), Mp = mPluma(0, Q, r), Mc = mContra(0);
    const M0 = -Mp + Mc; // > 0: vuelca hacia la pluma
    const q = ((o.v / 14.4) ** 2 * G9) / 1000, F = q * SM * H, s = fuera ? 1 : M0 >= 0 ? 1 : -1, Mv = (s * F * 2 * H) / 3; // en veleta, el viento empuja hacia la pluma
    const V = (TORRE + GIRO + PC + LASTRE + CARRO + Q + PLUMA.reduce((a, p) => a + p[1], 0)) * G9;
    return { fuera, r, Q, Mp, Mc, M0, F, Mv, M: M0 + Mv, V, e: Math.abs(M0 + Mv) / V, s };
  }
  // ---------- ¿Se rompe? ----------
  // La pluma cambia de sección en cada unión. Su resistencia se estima con la propia tabla de cargas: el mayor flector que esa tabla
  // permite en cada unión, por 1,5 de seguridad. El vuelco se mira sin margen, con la zapata girando sobre su borde.
  const HZ = 1.3, SEG = 1.5, UNION = [0, ...seg.slice(0, 3).map((s) => s.b)], ENV = UNION.map((x) => { let m = 0; for (let r = 3; r <= 50; r += 0.5) m = Math.max(m, -mPluma(x, max(r), r)); return m; });
  const peso = (V, B) => V + 25 * B * B * HZ;
  // Fatiga: cada izado estira y suelta las barras de la pluma. Con el flector máximo de la tabla se supone que trabajan a 237 MPa (S355 entre 1,5).
  const CAT = 71, S1 = 355 / SEG, TRAB = 250; // categoría de detalle supuesta para la soldadura (MPa) y días de trabajo al año
  function cansa(s) {
    const o = calc(s), ds = UNION.map((x, i) => (x < o.r - 1 ? (S1 * (o.Q + CARRO) * G9 * (o.r - x)) / ENV[i] : 0)), j = ds.indexOf(Math.max(...ds)), N = Colapso.ciclos(ds[j], CAT); return { o, j, ds: ds[j], N, vida: N / (s.n * TRAB) };
  }
  function fallo(s) {
    if (s.fat) {
      const k = cansa(s), base = Colapso.cansancio(k.vida, s.n * TRAB, "izados"), z = fallo({ ...s, fat: false, _j: k.j }); const f = { ...z.f, ...base, id: "pluma", u: 1.2, nf: k.N, aviso: "Pasan los años de trabajo", titulo: z.f.cadena ? "La fatiga ha partido la pluma, y ha volcado el resto" : "La fatiga ha partido la pluma", final: isFinite(k.N) ? "100 años y sigue en pie" : "Con tan poca carga no se cansa nunca" };
      f.que = "Una soldadura de la pluma, " + (k.j ? "a " + nf(UNION[k.j], 0) + " m del mástil" : "junto al mástil") + ". Cada izado le cambia la tensión unos " + nf(k.ds, 0) + " MPa, y a ese ritmo dura unos " + Colapso.muchos(k.N) + " ciclos."; f.por = "Nunca se pasó de carga. La grieta nace en la soldadura, crece muy despacio durante casi toda la vida y muy deprisa al final. Cuando la barra que queda sana ya no basta, se parte en un izado cualquiera.";
      f.real = "En Sídney, en 2019, la parte de arriba de una grúa torre se cayó: la investigación apunta a tornillos agrietados por fatiga. Por eso las grúas se revisan y tienen una vida limitada."; f.fix = "Con menos carga en la punta. Si la carga baja a la mitad, la vida se multiplica por 8 o más. También con revisiones que encuentren la grieta cuando aún es pequeña."; f.arreglar = () => { st.fat = false; st.Q = Math.max(0.5, Math.round(st.Q * 10) / 20); update(); }; return { o: k.o, f };
    }
    const o = calc(s), Rz = peso(o.V, s.B), sujeta = (Rz * s.B) / 2, uv = Math.abs(o.M) / sujeta, us = UNION.map((x, i) => -mPluma(x, o.Q, o.r) / ENV[i] / SEG), j = s._j ?? us.indexOf(Math.max(...us)), up = us[j]; o.up = Math.max(...us) * SEG; if (up < 1 && uv < 1 && s._j == null) return { o, f: null };
    const { caida } = Colapso, pluma = s._j != null || up >= uv, u = Math.max(up, uv), xb = UNION[j] || X0, Lo = LJ - xb, f = { id: pluma ? "pluma" : "vuelco", u, o: { ...s, ...o, lim: s.lim, vel: s.vel, B: s.B }, xb, Lo };
    const vuelca = (dir, w0, m) => ({ dir, g: caida({ a: 0.03, w: w0, L: 58, fin: 1.5, m }) }); // L: la masa está arriba, así que cae más despacio que una barra
    const kNm = (x) => nf(Math.round(x / 10) * 10, 0) + " kN·m", temporal = s.v > 72 && !s.vel;
    if (pluma) {
      f.T = Colapso.ritmo(3.6, u); f.gira = caida({ a: 0.02, w: 0.05, L: Lo, m: (1.5 * 9.81) / Lo, fin: Math.min(1.05, Lo > H ? Math.asin(H / Lo) : 1.05) }); f.tc = f.gira.T; { const hy = H - (Math.sin(f.gira.v ? Math.min(1.05, Lo > H ? Math.asin(H / Lo) : 1.05) : 1) * Lo) / 2, hc = Math.max(0.3, (Lo / 2) * Math.sin(Math.min(1.05, Lo > H ? Math.asin(H / Lo) : 1.05))); f.tq = f.tc + Math.max(0, (-1.5 + Math.sqrt(2.25 + 19.6 * Math.max(0, hy - hc))) / 9.8); } // la parte rota gira hasta que se arranca
      const resto = PLUMA.slice(j).reduce((a, p) => a + p[1], 0), Rr = peso(o.V - (o.Q + CARRO + resto) * G9, s.B), Mr = Math.abs(mContra(0)) - (j ? seg.slice(0, j).reduce((a, q) => a + (q.q * (q.b ** 2 - q.a ** 2)) / 2, 0) : 0) + Math.abs(o.Mv), Mp2 = Mr + 0.5 * (Mr + Math.max(0, o.M)); f.cadena = Mp2 > (Rr * s.B) / 2; // al soltarse la carga de golpe, la grúa rebota: se suma la mitad del cambio
      if (f.cadena) { f.vu = vuelca(-1, 0.02, 0.05); f.t2 = f.tc * 0.8; } f.cae = f.cadena ? f.t2 + f.vu.g.T : f.tc + 1.6; f.gt = [[Math.min(f.cae, 2.1), 0.7], [f.tq, 0.8], ...(f.cadena ? [[f.cae, 1.3]] : [])]; f.dur = f.cae + 2;
      f.aviso = "La pluma se está doblando"; f.titulo = f.cadena ? "Se ha partido la pluma y ha volcado el resto" : "Se ha partido la pluma";
      f.que = "La pluma, " + (j ? "en la unión que está a " + nf(xb, 0) + " m del mástil" : "junto al mástil") + ". Ahí el flector es " + nf(up * SEG, 1) + " veces el máximo de trabajo, y se ha supuesto que rompe a 1,5 veces.";
      f.por = "Arriba está estirada y abajo comprimida. Cuando la barra de abajo se dobla, ese punto se convierte en una bisagra y todo lo que queda fuera cae." + (f.cadena ? " Sin la pluma ya nada equilibra el lastre: tira hacia atrás con " + kNm(Mr) + ", que con el latigazo llegan a unos " + kNm(Mp2) + ", y esta zapata no puede con eso." : " Sin la pluma, el lastre tira hacia atrás con " + kNm(Mr) + ". La zapata lo aguanta y por eso el mástil sigue en pie.");
      f.real = "Pasó con tres grúas de Miami y Fort Lauderdale en el huracán Irma (2017): el viento soltó la pluma y, al quedar solo el contrapeso, el mástil se dobló hacia atrás.";
      f.fix = "Con el limitador puesto, que corta la subida antes de pasar de la carga que permite cada distancia: a " + nf(s.r, 0) + " m, " + nf(max(s.r), 2) + " t."; f.arreglar = () => { st.lim = true; if (temporal || f.cadena) st.vel = true; if (f.cadena) st.B = Math.max(st.B, 5.4); update(); };
    } else {
      f.T = Colapso.ritmo(4.4, u); f.vu = vuelca(o.M > 0 ? 1 : -1, 0.02, 0.12 * Math.min(1.5, u - 0.9)); f.t2 = 0; f.cae = f.vu.g.T; f.gt = [[f.cae * 0.8, 0.8], [f.cae, 1.4]]; f.dur = f.cae + 2; const lado = o.M > 0 ? "la pluma" : "el contrapeso";
      f.aviso = "Se está levantando la zapata"; f.titulo = "Ha volcado hacia " + lado; f.que = "El vuelco. El momento en la base es " + kNm(Math.abs(o.M)) + " y el peso, con esta zapata, solo sujeta " + kNm(sujeta) + "."; f.por = "La grúa entera gira sobre el borde de la zapata. Al principio va muy despacio, y cuanto más se inclina, más tira su propio peso: por eso acelera.";
      f.real = temporal ? "Con temporal la grúa se deja en veleta, con el freno de giro suelto. Bloqueada, el viento puede empujar siempre hacia el lado malo." : "La caída dura lo que tardaría una barra de esa altura. El aviso previo se ha acelerado."; f.arreglar = () => { st.B = Math.max(5.4, Math.min(8, Math.ceil(Bmin(s, 2) * 10) / 10)); if (temporal) st.vel = true; update(); };
      f.fix = (temporal ? "Déjala en veleta y con el carro recogido. " : "") + "Con una zapata de " + nf(Math.max(5.4, Bmin(s, 2)), 1) + " m la seguridad pasa de 2: pesa más y el borde queda más lejos.";
    }
    return { o, f };
  }
  const Bmin = (s, F) => { const M = Math.abs(calc(s).M); for (let B = 2; B < 12; B += 0.1) if ((peso(calc(s).V, B) * B) / 2 >= F * M) return B; return 12; };

  // Símbolo de signo del flector (cajita con arcos), como en los apuntes
  function caja(svg, x, y, z, pos, rot) {
    const g = S("g", { transform: `translate(${x} ${y}) rotate(${rot || 0}) scale(${z})` }, svg), ink = css("--ink"); S("rect", { x: -11, y: -11, width: 22, height: 22, fill: css("--fig"), stroke: ink, "stroke-width": 1.6 }, g);
    const t = S("text", { x: 0, y: 5, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: ink, "font-family": "Overpass,system-ui,sans-serif", transform: `rotate(${-(rot || 0)})` }, g); t.textContent = pos ? "+" : "−";
    for (const s of [-1, 1]) { const y0 = pos ? 13 : -13; S("path", { d: `M${s * 15} ${y0}Q${s * 27} 0 ${s * 15} ${-y0}`, fill: "none", stroke: ink, "stroke-width": 1.7 }, g); S("path", { d: `M${s * 13} ${-y0}l${s * 10} ${pos ? 0 : 0}l${-s * 3} ${pos ? 8 : -8}Z`, fill: ink }, g); }
  }
  const st = { Q: 1.3, r: 50, v: 0, B: 5.4, lim: true, vel: true, n: 60, fat: false };
  const BASE = { ...st }, PRU = [["Así se trabaja", {}], ["Sobrecarga sin limitador", { Q: 4, lim: false }], ["Pluma rota y zapata pequeña", { Q: 5, r: 50, lim: false, B: 3.4 }], ["Zapata pequeña y viento de obra", { v: 72, B: 2.2 }], ["Temporal con la grúa bloqueada", { Q: 0, r: 3, v: 180, vel: false, B: 4 }], ["El mismo temporal, en veleta", { Q: 0, r: 3, v: 180, B: 4 }]];
  let ui = null, geo = null;
  // Dibujo del colapso: todo en metros, con una cámara que se aleja para que quepa la caída
  function ruina() {
    const { svg, col } = ui, f = col.f, o = f.o, W = svg.clientWidth || 700, k0 = Math.min(11.5, (W - 24) / (LJ + CONTRA + 3)), Hh = Math.round(H * k0 + 132), { suave, tope, polvo, cascotes, temblor, grieta } = Colapso, cae = col.fase === "cae" || col.fase === "caida", t = col.t, d = col.d, C = { ink: css("--ink"), red: css("--red"), blue: css("--blue"), steel: css("--steel"), conc: css("--conc"), pol: css("--polvo"), soil: css("--soil") };
    clear(svg); svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("height", Hh);
    const pl = f.id === "pluma", tv = cae && f.vu ? t - f.t2 : -1, dir = f.vu ? f.vu.dir : 1, th = f.vu && cae ? (tv < 0 ? 0 : f.vu.g.en(tv)) : pl ? 0 : 0.03 * d * d;
    const fa = f.fat && !cae, seg = d * f.T, iz = fa ? 0.5 + 0.5 * Math.sin(seg * 7) : 1;
    // cámara: x del mástil y metros visibles
    const ex = !f.vu ? [-CONTRA - 1.5, LJ + 1.5] : pl ? [-H - Math.max(CONTRA + 5, f.xb + 1), LJ + 1.5] : dir > 0 ? [-8, H + LJ - 2] : [-H - LJ - 1, 9], z0 = 12 + (CONTRA + 1.5) * k0, c = f.vu && cae ? suave(t / Math.max(1.2, f.cae * 0.7)) : 0, k1 = Math.min(k0, (W - 16) / (ex[1] - ex[0])), k = k0 + (k1 - k0) * c, xm = z0 + (8 - ex[0] * k1 - z0) * c ** 2.2, gol = cae ? temblor(t - f.cae, 13) + (pl ? temblor(t - f.tq, 6) + temblor(t, 4) : 0) : f.fat ? 0 : pl ? Math.sin(d * 70) * 0.7 * d : 0, yg = Hh - 62 + gol;
    const P0 = (x, y) => [xm + x * k, yg - y * k], pth = (ps, s, w, fi, e) => S("path", { d: "M" + ps.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + (fi ? "Z" : ""), stroke: s || "none", "stroke-width": w || 1, fill: fi || "none", "stroke-linejoin": "round", "stroke-linecap": "round", ...e }, svg);
    if (f.fat) Colapso.cielo(svg, W, yg, Hh, d * f.T * (cae ? 1 : 1) + t * 0.3);
    S("rect", { x: 0, y: yg, width: W, height: 90, fill: C.soil }, svg); pth([[0, yg], [W, yg]], C.ink, 1.6);
    // giro de la grúa entera sobre el borde de la zapata
    const piv = [dir * o.B / 2, -HZ], ro = (x, y, a = th, q = piv) => { const X = x - q[0], Y = y - q[1], ca = Math.cos(a), sa = Math.sin(a) * dir; return [q[0] + X * ca + Y * sa, q[1] - X * sa + Y * ca]; };
    const cel = (a, b, h, p) => { // celosía entre dos puntos en metros; h: canto hacia un lado
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, n = Math.max(1, Math.round(L / p)), A = (s, q) => P0(a[0] + ux * s - uy * q, a[1] + uy * s + ux * q); pth([A(0, 0), A(L, 0)], C.steel, 1.9); pth([A(0, h), A(L, h)], C.steel, 1.9); pth(Array.from({ length: 2 * n + 1 }, (_, i) => A((L * i) / (2 * n), i % 2 ? h : 0)), C.steel, 1); };
    // hueco y zapata
    const zp = [[-o.B / 2, 0], [o.B / 2, 0], [o.B / 2, -HZ], [-o.B / 2, -HZ]], thz = Math.min(th, 0.62), bajo = Math.max(6, 0.5 * k); const zr = zp.map(([x, y]) => { const q = ro(x, y - 0.4, thz, [piv[0], piv[1] - 0.4]); return P0(q[0], q[1]); });
    if (f.vu && th > 0.004) { const e = P0(-dir * o.B / 2, -HZ - 0.4), v = P0(piv[0], -HZ - 0.4); pth([v, e, zr[dir > 0 ? 3 : 2]], null, 0, css("--grieta"), { opacity: 0.6 }); for (let i = 0; i < 4; i++) grieta(svg, [P0(-dir * (o.B / 2 + 0.6 + i * 1.2), 0), P0(-dir * (o.B / 2 + 0.3 + i * 1.1), -1.7 + i * 0.35)], d * 1.5 - i * 0.2, 1 + d, i + 1, css("--grieta"), 7); }
    pth(zr, C.ink, 1.5, C.conc);
    // mástil. En una caída hacia atrás sin pluma, el pie se dobla y la zapata casi no se mueve
    const top = ro(0, H), pie = ro(0, 0), mr = 0.75, m = (y, s) => ro(s * mr, y); pth([m(0, -1), m(H, -1)].map((p) => P0(...p)), C.steel, 2); pth([m(0, 1), m(H, 1)].map((p) => P0(...p)), C.steel, 2); { const ps = []; for (let y = 0, i = 0; y <= H; y += H / 20, i++) ps.push(P0(...m(y, i % 2 ? 1 : -1))); pth(ps, C.steel, 1); }
    // ángulos de pluma y contrapluma respecto a la horizontal (positivo, hacia arriba)
    const G = dir > 0 ? -th : th, suelo = (h, L) => -Math.asin(tope(h / L, 0, 1)), hT = Math.max(0.6, top[1]);
    const punta = (p, a, L) => [p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L];
    // contrapluma con el lastre
    let ac = Math.PI + G; if (dir < 0 && f.vu && Math.sin(ac) * CONTRA + hT < 0) ac = Math.PI - suelo(hT, CONTRA); if (dir > 0 && f.vu && th > 1.2) ac = Math.PI + G; const pc = punta(top, ac, CONTRA), pl1 = punta(top, ac, CONTRA - 1.9); pth([P0(...top), P0(...pc)], C.steel, 4.5 * Math.max(0.7, k / k0)); { const q = [pl1, pc, [pc[0] - Math.sin(ac) * 2.2, pc[1] + Math.cos(ac) * 2.2], [pl1[0] - Math.sin(ac) * 2.2, pl1[1] + Math.cos(ac) * 2.2]]; pth(q.map((p) => P0(p[0], Math.max(0, p[1]))), C.ink, 1.2, C.conc); }
    // pluma
    const jh = 1.15, carga = (p, y, c1) => { const b = (9 + 9 * Math.sqrt(o.Q)) / k0; const q = P0(p[0], y); S("rect", { x: q[0] - (b * k) / 2, y: q[1], width: b * k, height: b * 0.8 * k, fill: C.red }, svg); if (c1) pth([P0(...p), q], C.ink, 1.1); }, hb = (0.8 * (9 + 9 * Math.sqrt(o.Q))) / k0, y0 = H * 0.38; let cx1 = null;
    if (pl) {
      const comba = f.fat ? 0.012 * iz + 0.02 * d ** 8 : 0.05 * d * d, s2 = f.vu ? tv - f.vu.g.T * 0.93 : 0, ai = s2 > 0 ? Math.min(Math.PI, G + 0.9 * s2 + 1.4 * s2 * s2) : G, pb = punta(top, ai, f.xb); cel(top, pb, ai > 1.6 ? -jh : jh, 2); let a = -comba, p = pb;
      if (cae) { const g = f.gira, tg = Math.min(t, g.T); a = -g.en(tg); if (t > g.T) { // se arranca y cae: primero toca la punta, luego se tumba
          const s = t - g.T, hy = pb[1] + (Math.sin(a) * f.Lo) / 2, vx = 1.2, yc = Math.max(0.3, hy - 1.5 * s - 4.9 * s * s); const c0 = [H < 0 ? 0 : f.xb + (Math.cos(a) * f.Lo) / 2 + vx * Math.min(s, 1.6), yc], lim = Math.asin(tope((2 * yc) / f.Lo, 0, 1)); a = -Math.min(-a, lim); p = [c0[0] - (Math.cos(a) * f.Lo) / 2, yc - (Math.sin(a) * f.Lo) / 2]; } }
      cel(p, punta(p, a, f.Lo), jh, 2); if (!cae || t < f.gira.T) { const q = P0(pb[0], pb[1]); S("circle", { cx: q[0], cy: q[1], r: 5 + 9 * d, fill: "none", stroke: C.red, "stroke-width": 2.4, opacity: 0.35 + 0.65 * Math.abs(Math.sin(d * 14 + t * 9)) }, svg); }
      const s = Math.max(0, o.r - f.xb), pr = cae ? [f.xb + s, H] : punta(pb, a, s); if (o.Q) { if (!cae) carga(pr, pr[1] - H * (fa ? 0.3 + 0.55 * iz : 0.62), 1); else { const y = Math.max(hb, y0 - 4.9 * t * t); carga([pr[0], 0], y, 0); cx1 = pr[0]; } }
    } else {
      let a = G, L1 = LJ, tr = th; if (dir > 0) { const lim = suelo(hT, LJ); if (a < lim) { // la punta toca el suelo y la pluma se pliega por la mitad
          const pu = [top[0] + Math.sqrt(Math.max(0, LJ * LJ - hT * hT)) * (1 - 0.05 * suave((th - 0.6) / 0.9)), 0.2], mx = (top[0] + pu[0]) / 2, my = (top[1] + pu[1]) / 2, D = Math.hypot(pu[0] - top[0], pu[1] - top[1]), al = Math.sqrt(Math.max(0, (LJ * LJ - D * D) / 4)), nx = (top[1] - pu[1]) / D, ny = (pu[0] - top[0]) / D, q = [mx + nx * al, my + ny * al]; cel(top, q, jh, 2.4); cel(q, pu, jh, 2.4); a = null; } }
      else if (tv > f.vu.g.T * 0.93) { const s = tv - f.vu.g.T * 0.93; a = G + Math.min(Math.PI - G, 0.9 * s + 1.1 * s * s); if (a > Math.PI) a = Math.PI; } // la pluma sigue girando por inercia y cae al otro lado
      if (a !== null) cel(top, punta(top, a, L1), dir < 0 && a > 1.6 ? -jh : jh, 2.2);
      const pr = a === null ? null : punta(top, a, o.r); if (o.Q) { if (pr && pr[1] > H * 0.62 + hb && !(cae && t > f.cae)) carga(pr, pr[1] - H * 0.62, 1); else if (cae) { cx1 = o.r + 12; carga([cx1, 0], hb, 0); } }
    }
    if (dir > 0 || !f.vu || !cae || th < 0.02) { const q = P0(...top), z = 1.7 * k; S("rect", { x: q[0] - z / 2, y: q[1] - z * 0.7, width: z, height: z, fill: C.steel, transform: `rotate(${(th * dir * 180) / Math.PI} ${q[0]} ${q[1]})` }, svg); }
    // lupas: la barra que se parte o los granos que se aplastan bajo el borde de la zapata
    if (!cae || t < 0.5) {
      const rl = Math.min(W < 520 ? 44 : 74, H * k0 * 0.24), lx = xm + (W < 520 ? 19 : 17) * k, ly = yg - H * k * 0.42, tx = (y, s1) => { const e = S("text", { x: lx, y, "text-anchor": "middle", "font-size": W < 520 ? 12 : 13.5, "font-weight": 700, "font-family": "Overpass,system-ui,sans-serif", fill: C.ink, stroke: css("--fig"), "stroke-width": 4, "paint-order": "stroke" }, svg); e.textContent = s1; };
      if (pl) { const q = P0(f.xb, H); pth([[lx + rl * 0.5, ly - rl * 0.86], q], C.ink, 1.1, null, { "stroke-dasharray": "4 4" }); if (f.fat) Colapso.lupa(svg, lx, ly, rl, d, seg, cae, "soldadura, muy ampliada"); else { // la barra comprimida se dobla y las diagonales la siguen
          const id2 = "lp" + Math.round(rl), cp = S("clipPath", { id: id2 }, S("defs", {}, svg)); S("circle", { cx: lx, cy: ly, r: rl }, cp); S("circle", { cx: lx, cy: ly, r: rl, fill: css("--fig") }, svg); const g = S("g", { "clip-path": `url(#${id2})` }, svg), b1 = rl * 0.62 * d * d, w = (a, c1, z) => S("path", { d: a, fill: "none", stroke: c1, "stroke-width": z, "stroke-linecap": "round" }, g); w(`M${lx - rl} ${ly + rl * 0.42}H${lx - rl * 0.5}Q${lx} ${ly + rl * 0.42 + b1 * 2} ${lx + rl * 0.5} ${ly + rl * 0.42}H${lx + rl}`, d > 0.3 ? C.blue : C.steel, rl * 0.15); for (const [a, b] of [[-1, -0.5], [-0.5, 0], [0, 0.5], [0.5, 1]]) { const up = (z) => Math.abs(z) === 0.5 ? ly + rl * 0.42 : z === 0 ? ly - rl * 0.5 : ly - rl * 0.5; w(`M${lx + a * rl} ${up(a)}L${lx + b * rl} ${up(b)}`, C.steel, rl * 0.07); } const ro2 = cae ? rl * 0.16 : 0; w(`M${lx - rl} ${ly - rl * 0.5}H${lx - ro2}`, d > 0.3 ? C.red : C.steel, rl * 0.15); w(`M${lx + ro2} ${ly - rl * 0.5}H${lx + rl}`, d > 0.3 ? C.red : C.steel, rl * 0.15); if (d > 0.55) grieta(g, [[lx, ly - rl * 0.6], [lx + 3, ly - rl * 0.4]], (d - 0.55) * 2.3, 2.5, 3, C.ink, 6); S("circle", { cx: lx, cy: ly, r: rl, fill: "none", stroke: C.ink, "stroke-width": 3 }, svg); tx(ly + rl + 17, "la barra de abajo se dobla"); } }
      else { const id2 = "lz" + Math.round(rl), cp = S("clipPath", { id: id2 }, S("defs", {}, svg)); S("circle", { cx: lx, cy: ly, r: rl }, cp); pth([[lx - rl * 0.6, ly + rl * 0.8], P0(piv[0], -HZ)], C.ink, 1.1, null, { "stroke-dasharray": "4 4" }); S("circle", { cx: lx, cy: ly, r: rl, fill: C.soil }, svg); const g = S("g", { "clip-path": `url(#${id2})` }, svg), ex2 = lx + dir * rl * 0.12, ey = ly - rl * 0.02, hun = rl * 0.22 * d + (cae ? rl * 0.25 * t * 2 : 0), ap = Math.min(1, d + (cae ? t : 0)); Colapso.granos(g, { x0: lx - rl, x1: lx + rl, y0: ly - rl, y1: ly + rl, paso: rl * 0.2, tipo: "arena", tono: C.soil, borde: () => 1, fuera: (x, y) => (ex2 - x) * dir > 0 && y < ey, mueve: (x, y) => { const X = x - ex2, Y = y - ey, D = Math.hypot(X, Y) || 1, e = Math.exp(-((D / (rl * 0.6)) ** 2)) * hun; return [(X / D) * e, Y > 0 ? (Y / D) * e : -e * 0.6, Math.min(1, ap * 1.1 * Math.exp(-((D / (rl * (0.42 + 0.3 * d))) ** 2)))]; } }); S("rect", { x: dir > 0 ? ex2 - 3 * rl : ex2, y: ey - rl * 0.75, width: 3 * rl, height: rl * 0.75, fill: C.conc, stroke: C.ink, "stroke-width": 2.5, transform: `translate(0 ${hun * 0.8}) rotate(${dir * (2 + 11 * d + (cae ? t * 26 : 0))} ${ex2} ${ey})` }, g); S("circle", { cx: lx, cy: ly, r: rl, fill: "none", stroke: C.ink, "stroke-width": 3 }, svg); tx(ly + rl + 17, "el borde aplasta los granos"); }
    }
    // polvo y cascotes
    if (cae && pl) { const q = P0(f.xb, H); Colapso.chispas(svg, q[0], q[1], t, 34, 3, 26); Colapso.chispas(svg, q[0], q[1] + 20, t - f.tc, 26, 9, 16); }
    if (cae && f.vu && !pl && dir > 0) { const q = P0(o.B / 2 + 53, 0); Colapso.chispas(svg, q[0], q[1], t - f.vu.g.T * 0.8, 26, 4, 20); }
    if (cae) { const sz = Math.max(20, 5.4 * k), go = (x, t1, s, i) => { const q = P0(x, 0); polvo(svg, q[0], q[1], t - t1, sz * s, C.pol, i); cascotes(svg, q[0], q[1], t - t1, sz * s * 0.55, i % 2 ? C.conc : C.steel, i, 15); };
      if (pl) { go(o.r, Math.sqrt((y0 - hb) / 4.9), 1.1, 1); go(f.xb + f.Lo * 0.85, f.tq, 1.2, 2); go(f.xb + f.Lo * 0.4, f.tq + 0.35, 1.5, 3); }
      if (f.vu) { go(-dir * o.B / 2, f.t2 + 0.1, 0.7, 4); for (let i = 0; i < 4; i++) go(dir * (8 + i * 9), f.cae, 1.5, 5 + i); if (!pl) for (let i = 0; i < 3; i++) go(dir > 0 ? 42 + i * 15 : -42 - i * 13, dir > 0 ? f.vu.g.T * (0.8 + 0.08 * i) : f.cae + 0.9, 1.3, 11 + i); } }
  }
  function draw() {
    if (ui.col && ui.col.f) { ruina(); const o = calc(st); return { ...o, B: st.B, F: (peso(o.V, st.B) * st.B) / 2 / Math.max(1, Math.abs(o.M)) }; }
    const { svg } = ui, W = svg.clientWidth || 700, o = calc(st), k = Math.min(11.5, (W - 24) / (LJ + CONTRA + 3)), Hh = Math.round(H * k + 132), xm = 12 + (CONTRA + 1.5) * k, yg = Hh - 62, yj = yg - H * k, C = { ink: css("--ink"), mut: css("--mut"), red: css("--red"), blue: css("--blue"), steel: css("--steel"), conc: css("--conc"), fig: css("--fig"), bt: css("--bluet"), rt: css("--redt") };
    clear(svg); svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("height", Hh); geo = { xm, k };
    const L = (a, b, c, d, s, w, ex) => S("line", { x1: a, y1: b, x2: c, y2: d, stroke: s, "stroke-width": w, "stroke-linecap": "round", ...ex }, svg), P = (d, s, w, f, ex) => S("path", { d, stroke: s || "none", "stroke-width": w || 1, fill: f || "none", "stroke-linejoin": "round", ...ex }, svg);
    const T = (x, y, s, ex) => { const t = S("text", { x, y, "font-size": W < 520 ? 12 : 13.5, "text-anchor": "middle", fill: C.ink, "font-family": "Overpass,system-ui,sans-serif", stroke: C.fig, "stroke-width": 4, "paint-order": "stroke", ...ex }, svg); t.textContent = s; };
    const X = (x) => xm + x * k, jh = Math.max(7, 1.5 * k), mw = Math.max(8, SM * k * 1.15);
    S("rect", { x: 0, y: yg, width: W, height: 62, fill: css("--soil") }, svg); L(0, yg, W, yg, C.ink, 1.6);
    // viento
    if (o.v0 || st.v > 0) { const n = 3, l = 14 + st.v * 0.22; for (let i = 0; i < n; i++) { const y = yj + H * k * (0.42 + i * 0.17), x = o.s > 0 ? xm - mw - 14 - l : xm + mw + 14 + l; if (Math.abs(st.v) > 3) { L(x, y, x + o.s * (l - 5), y, C.mut, 1.8); P(`M${x + o.s * l} ${y}l${-o.s * 8} -4.5v9Z`, null, 0, C.mut); } } }
    // diagramas de flectores, a la misma escala: pluma y contrapluma hacia abajo (M < 0), mástil a un lado
    const Mref = 1500, sc = Math.min(H * k * 0.42, 150) / Mref, ds = []; for (let i = 0; i <= 60; i++) { const x = (LJ * i) / 60; ds.push([X(x), yj + jh / 2 - mPluma(x, o.Q, o.r) * sc]); } const dc = []; for (let i = 0; i <= 24; i++) { const x = (CONTRA * i) / 24; dc.push([X(-x), yj + jh / 2 - mContra(x) * sc]); }
    const area = (a) => P(`M${a[0][0]} ${yj + jh / 2}L` + a.map((q) => q.map((z) => z.toFixed(1)).join(" ")).join("L") + `L${a.at(-1)[0]} ${yj + jh / 2}Z`, C.blue, 1.2, C.bt); area(ds); area(dc);
    // mástil: M constante por el desequilibrio, más el viento, que crece hacia abajo
    const mm = (z) => o.M0 + (o.Mv * ((2 * H) / 3 - z + z ** 3 / (3 * H * H))) / ((2 * H) / 3), dm = []; for (let i = 0; i <= 30; i++) { const z = (H * i) / 30; dm.push([z, mm(z)]); }
    const px = (m) => xm + m * sc, neg = Math.abs(o.M) > 15 && o.M > 0; let run = [dm[0]]; const flush = () => { if (run.length < 2) return; const m = run[Math.floor(run.length / 2)][1]; P(`M${xm} ${yg - run[0][0] * k}L` + run.map(([z, q]) => px(q).toFixed(1) + " " + (yg - z * k).toFixed(1)).join("L") + `L${xm} ${yg - run.at(-1)[0] * k}Z`, m > 0 ? C.blue : C.red, 1.2, m > 0 ? C.bt : C.rt); };
    for (let i = 1; i < dm.length; i++) { if (Math.sign(dm[i][1]) !== Math.sign(dm[i - 1][1])) { flush(); run = [dm[i]]; } else run.push(dm[i]); } flush();
    // celosías
    const cel = (x1, x2, y, h, p) => { L(x1, y, x2, y, C.steel, 1.8); L(x1, y + h, x2, y + h, C.steel, 1.8); const n = Math.max(1, Math.round(Math.abs(x2 - x1) / p)); let d = `M${x1} ${y + h}`; for (let i = 1; i <= n * 2; i++) d += `L${x1 + ((x2 - x1) * i) / (n * 2)} ${i % 2 ? y : y + h}`; P(d, C.steel, 1); };
    cel(X(X0), X(LJ), yj, jh * 0.8, jh * 1.3); L(xm, yj + jh * 0.6, X(-CONTRA), yj + jh * 0.6, C.steel, 4);
    P(`M${X(-CONTRA)} ${yj + jh * 0.3}h${1.9 * k}v${jh * 1.9}h${-1.9 * k}Z`, C.ink, 1.2, C.conc);
    { const st2 = mw * 1.15; L(xm - mw / 2, yg, xm - mw / 2, yj, C.steel, 2); L(xm + mw / 2, yg, xm + mw / 2, yj, C.steel, 2); let d = `M${xm - mw / 2} ${yg}`; for (let y = yg, i = 1; y > yj; i++) { y = Math.max(yj, y - st2); d += `L${xm + (i % 2 ? 1 : -1) * mw / 2} ${y}`; } P(d, C.steel, 1); }
    P(`M${xm + mw / 2} ${yj + jh * 0.9}h${Math.max(9, 1.5 * k)}v${Math.max(11, 1.9 * k)}h${-Math.max(9, 1.5 * k)}Z`, C.steel, 1.2, C.fig); S("rect", { x: xm - mw * 0.75, y: yj - 3, width: mw * 1.5, height: jh + 4, fill: C.steel }, svg);
    // carro y carga
    const xr = X(o.r), yh = yj + H * k * (o.Q ? 0.62 : 0.2), b = 9 + 9 * Math.sqrt(o.Q); S("rect", { x: xr - 6, y: yj + jh * 0.8, width: 12, height: 5, rx: 2, fill: C.red }, svg); L(xr, yj + jh * 0.8 + 5, xr, yh, C.ink, 1.1); if (o.Q) { S("rect", { x: xr - b / 2, y: yh, width: b, height: b * 0.8, fill: C.red }, svg); T(Math.min(W - 24, xr), yh + b * 0.8 + 16, nf(o.Q, 2) + " t", { fill: C.red, "font-weight": 700 }); } else P(`M${xr} ${yh}q6 5 0 9q-6 0 -5 -5`, C.ink, 1.6);
    // valores y cajitas de signo, dentro de su zona
    const lab = (v) => nf(Math.round(v / 10) * 10, 0) + " kN·m"; const yJ = (x) => (-mPluma(x, o.Q, o.r) * sc), zb = 0.62, need = 13 * zb * 2 + 8;
    let xb = LJ * 0.12; const fits = yJ(xb + 2.2) > need; caja(svg, X(xb) + (fits ? 0 : 4), yj + jh / 2 + (fits ? yJ(xb) / 2 + 3 : yJ(xb) + 18), zb, false); T(X(xb) + 34, yj + jh / 2 + yJ(xb) + (fits ? 4 : 26), lab(o.Mp), { "text-anchor": "start", fill: C.blue, "font-weight": 700 });
    const yc = -o.Mc * sc; T(X(-0.6), yj + jh / 2 + yc + 16, lab(o.Mc), { "text-anchor": "end", fill: C.blue, "font-weight": 700 }); if (yc > need + 6) caja(svg, X(-2.4) - 4, yj + jh / 2 + yc * 0.42 + 4, zb, false);
    if (Math.abs(o.M) > 15) { const pos = o.M < 0, wM = Math.abs(o.M) * sc, inside = wM > 26 * zb + mw / 2 + 5, sd = pos ? -1 : 1; caja(svg, xm + sd * (inside ? mw / 2 + (wM - mw / 2) / 2 : Math.max(wM, mw / 2) + 14), yg - 30, zb, pos, -90); T(Math.max(pos ? 80 : 0, xm + sd * (Math.max(wM, mw / 2) + (inside ? 8 : 44))), yg - 10, lab(-o.M), { "text-anchor": pos ? "end" : "start", fill: pos ? C.red : C.blue, "font-weight": 700 }); }
    // zapata y resultante
    const B = st.B, hz = HZ; S("rect", { x: X(-B / 2), y: yg + 6, width: B * k, height: Math.max(9, hz * k), fill: C.conc, stroke: C.ink, "stroke-width": 1.5 }, svg);
    const Rz = peso(o.V, B), ez = o.M / Rz, xe = X(ez), yb = yg + 6 + Math.max(9, hz * k); L(xe, yb + 26, xe, yb + 8, C.blue, 3); P(`M${xe} ${yb + 1}l-6 9h12Z`, null, 0, C.blue); T(xe + 12, yb + 24, "el suelo responde aquí", { "text-anchor": "start", fill: C.blue, stroke: "none" });
    const F = (Rz * B) / 2 / Math.max(1, Math.abs(o.M)); return { ...o, F, ez, B };
  }
  const clave = () => JSON.stringify({ ...st, fat: 0 });
  function update() {
    if (st.fat && st.fat !== clave()) st.fat = false; const es = fallo({ ...st, fat: false }), kc = cansa(st); ui.no = es.f ? "Primero tiene que aguantar un solo día." : es.o.fuera ? "En veleta no trabaja, así que no hay izados." : ""; if (ui.no) st.fat = false; ui.an.sync(); const o1 = es.o, f = st.fat ? fallo(st).f : es.f, u1 = o1.up, seg1 = (peso(o1.V, st.B) * st.B) / 2 / Math.max(1, Math.abs(o1.M));
    ui.col.revisa(f, JSON.stringify(st), u1 > 1.001 ? { justo: 1, t: "Aguanta, pero gastando el margen", p: "La pluma va al " + nf(u1 * 100, 0) + " % de lo permitido. Se rompería hacia el 150 %." } : seg1 < 2 ? { justo: 1, t: "Aguanta, pero por poco", p: "Seguridad frente al vuelco de " + nf(seg1, 1) + ", y se pide 2." } : { t: u1 > 0.9 ? "Aguanta, dentro de lo permitido" : "Aguanta con margen", p: o1.fuera ? "En veleta y sin carga, como se deja con temporal." : "La pluma va al " + nf(u1 * 100, 0) + " % de lo permitido." });
    for (const i of ["lim", "vel"]) ui[i].checked = st[i]; for (const [k, q] of [["Q", ui.sQ], ["r", ui.sr], ["v", ui.sv], ["B", ui.sB]]) q.i.value = st[k]; ui.sB.o.textContent = nf(st.B, 1) + " m"; ui.sB.n.textContent = "Cuadrada y de 1,3 m de grosor. La habitual aquí sería de unos 5,4 m."; ui.pr.forEach(([b, e]) => b.setAttribute("aria-pressed", Object.keys(BASE).every((k) => ({ ...BASE, ...e })[k] === st[k])));
    const o = draw(), { sQ, sr, sv, out } = ui, cap = max(st.r); sQ.o.textContent = nf(o.Q, 2) + " t"; sr.o.textContent = nf(o.r, 0) + " m"; sv.o.textContent = nf(st.v, 0) + " km/h";
    sQ.n.textContent = o.fuera ? "Con este viento no se trabaja: sin carga." : st.Q > cap + 0.001 && !st.lim ? "Pasas del límite: a " + nf(st.r, 0) + " m se permiten " + nf(cap, 2) + " t." : st.Q > cap + 0.001 ? "El limitador no deja más: a " + nf(st.r, 0) + " m puede con " + nf(cap, 2) + " t." : "A " + nf(st.r, 0) + " m puede con " + nf(cap, 2) + " t."; sr.n.textContent = o.fuera ? "Carro recogido, como se deja al parar." : "También puedes arrastrar el carro en el dibujo."; sv.n.textContent = o.fuera ? "Por encima de 72 km/h se para y se deja en veleta." : st.v > 72 ? "A esta velocidad ya no se puede trabajar." : "Se puede trabajar hasta 72 km/h."; sQ.i.disabled = sr.i.disabled = o.fuera;
    clear(out); const c = (a, b, t) => { const d = mk("div"); d.append(mk("b", null, a), mk("p", "big", b), mk("p", "meta", t)); out.append(d); }, lado = o.M > 0 ? "la pluma" : "el contrapeso";
    c("Momento en la base", nf(Math.round(Math.abs(o.M) / 10) * 10, 0) + " kN·m", Math.abs(o.M) < 15 ? "Casi equilibrada." : "Tira hacia " + lado + (st.v > 3 ? ", viento incluido." : "."));
    c("Peso total", nf(o.V, 0) + " kN", "Unas " + nf(o.V / G9, 0) + " toneladas, más o menos un tercio es el lastre.");
    c("Sin zapata volcaría", o.e > SM / 2 ? "Sí" : "No", "El peso cae a " + nf(o.e, 2) + " m del eje, y el mástil solo tiene " + nf(SM / 2, 1) + " m a cada lado.");
    c("Con zapata de " + nf(o.B, 1) + " m", o.F < 1 ? "Vuelca" : o.F > 50 ? "Muy segura" : "Seguridad " + nf(o.F, 1), "Frente al vuelco. Se pide 2 como mínimo.");
  }
  function build() {
    const root = document.getElementById("grua-sim"); if (!root) return; const fig = mk("figure"), svg = S("svg", { role: "img", "aria-label": "Grúa torre con sus diagramas de flectores" }); fig.append(svg); { const f = mk("figcaption"); f.append(mk("b", null, "Flectores en directo. "), document.createTextNode("En la pluma y la contrapluma son negativos: la parte de arriba está traccionada. El mástil recibe la diferencia entre los dos.")); fig.append(f); }
    const pan = mk("div", "gpan"), sl = (id, t, a, b, s) => { const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"), n = mk("p", "meta"); i.type = "range"; i.id = l.htmlFor = "g-" + id; i.min = a; i.max = b; i.step = s; i.value = st[id]; l.append(mk("span", null, t), o); d.append(l, i, n); i.oninput = () => { st[id] = Number(i.value); update(); }; pan.append(d); return { i, o, n }; };
    const sQ = sl("Q", "Carga en el gancho", 0, 5, 0.05), sr = sl("r", "Distancia al mástil", 3, 50, 0.5), sv = sl("v", "Viento", 0, 200, 1), sB = sl("B", "Lado de la zapata", 2, 8, 0.1), chk = (id, t) => { const l = mk("label", "chk"), i = mk("input"); i.type = "checkbox"; i.id = "g-" + id; l.append(i, document.createTextNode(t)); i.onchange = () => { st[id] = i.checked; update(); }; pan.append(l); return i; }, lim = chk("lim", "Limitador de carga: no deja levantar de más"), vel = chk("vel", "Pararla y dejarla en veleta si pasa de 72 km/h"), an = Colapso.anios({ st, clave, update, texto: "Cada izado estira la pluma y la suelta. Aunque la carga esté permitida, las soldaduras se van cansando.", ctl: [{ id: "g-n", k: "n", t: "Izados al día", min: 10, max: 300, step: 10, fmt: (v) => nf(v, 0) }], puede: () => ui.no }), pr = [], bp = mk("div", "pru"), out = mk("div", "gout"); out.setAttribute("aria-live", "polite"); for (const [t, e] of PRU) { const b = mk("button", "alt", t); b.type = "button"; b.onclick = () => { Object.assign(st, BASE, e); update(); svg.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }; bp.append(b); pr.push([b, e]); }
    root.append(bp, fig, pan, out); ui = { svg, sQ, sr, sv, sB, out, lim, vel, pr, an }; pan.append(an.el); ui.col = Colapso.crea({ svg, root, pinta: draw });
    const drag = (ev) => { if (!geo || ui.col.f || (st.v > 72 && st.vel)) return; const b = svg.getBoundingClientRect(); st.r = Math.min(50, Math.max(3, Math.round(((ev.clientX - b.left - geo.xm) / geo.k) * 2) / 2)); sr.i.value = st.r; update(); };
    svg.style.touchAction = "pan-y"; svg.addEventListener("pointerdown", (ev) => { const b = svg.getBoundingClientRect(); if (Math.abs(ev.clientX - b.left - geo.xm - st.r * geo.k) < 34) { svg.setPointerCapture(ev.pointerId); drag(ev); } }); svg.addEventListener("pointermove", (ev) => { if (svg.hasPointerCapture(ev.pointerId)) drag(ev); });
    new ResizeObserver(() => requestAnimationFrame(() => svg.clientWidth && update())).observe(fig); new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); update();
  }
  return { calc, fallo, cansa, st, get col() { return ui.col; }, max, build, mPluma, mContra, LJ };
})();
