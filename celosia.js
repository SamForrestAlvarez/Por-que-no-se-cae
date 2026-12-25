// "Quita la diagonal": un marco de 5 × 5 m empujado por el viento, con cuatro formas de sujetarlo.
// Todo lo calcula solver.js. Pilares HEB 160, viga IPE 200, diagonal de tubo 80×4 y cruz de pletina 60×8.
window.Celosia = (function () {
  const E = 2.1e8, A5 = 5, PIL = { A: 54.3e-4, I: 2492e-8 }, VIG = { A: 28.5e-4, I: 1943e-8 }, TUB = { A: 12.16e-4, I: 117e-8 }, PLE = { A: 4.8e-4 };
  const LD = A5 * Math.SQRT2, PCR = (Math.PI ** 2 * E * TUB.I) / LD ** 2, PCP = (Math.PI ** 2 * E * 0.06 * 0.008 ** 3) / 12 / LD ** 2; // Euler, biarticulada
  const OPS = { nada: ["Sin diagonal", "esquinas con bisagra"], rigido: ["Esquinas rígidas", "soldadas, sin diagonal"], una: ["Una diagonal", "tubo"], cruz: ["Cruz de San Andrés", "dos pletinas finas"], tubos: ["Cruz de tubos", "dos barras gruesas"] };
  // H > 0: el viento empuja hacia la derecha. Devuelve el desplazamiento de arriba (m) y los axiles (kN).
  function calc(op, H) {
    if (op === "nada") return { cae: true, N: {} };
    const pin = op !== "rigido", b = (id, de, a, s, t) => ({ id, de, a, tipo: t || (pin ? "cable" : "puntal"), EA_kN: E * s.A, EI_kNm2: s.I ? E * s.I : undefined });
    const bars = [b("P1", "A", "D", PIL), b("P2", "B", "C", PIL), b("V", "D", "C", VIG)];
    if (op === "tubos") bars.push(b("D1", "A", "C", TUB, "cable"), b("D2", "B", "D", TUB, "cable")); if (op === "una" || (op === "cruz" && H >= 0)) bars.push(b("D1", "A", "C", op === "una" ? TUB : PLE, "cable")); if (op === "cruz" && H < 0) bars.push(b("D2", "B", "D", PLE, "cable"));
    const r = Solver.solve({ sin_tesado: true, nudos: [{ id: "A", x: 0, y: 0 }, { id: "B", x: A5, y: 0 }, { id: "C", x: A5, y: A5 }, { id: "D", x: 0, y: A5 }], barras: bars, apoyos: [{ nudo: "A", tipo: "articulado" }, { nudo: "B", tipo: "articulado" }], cargas: [{ nudo: H >= 0 ? "D" : "C", Fx_kN: H || 1e-6 }] });
    const N = {}; let M = 0; for (const e of r.els) { N[e.id] = e.Nmax; M = Math.max(M, Math.abs(e.Mmax)); } return { d: r.u[3 * 3], N, M, res: r };
  }
  // Celosías de la teoría: 6 paños de 1 × 1 m (Warren, triángulos), cargas P = 1 en los nudos de arriba
  function truss(kind) {
    const n = 6, nud = [], bar = [], add = (a, b) => bar.push({ id: a + "-" + b, de: a, a: b, tipo: "cable", EA_kN: 1e6 }), car = [];
    if (kind === "warren") {
      for (let i = 0; i <= n; i++) nud.push({ id: "I" + i, x: i, y: 0 }); for (let i = 0; i < n; i++) { nud.push({ id: "S" + i, x: i + 0.5, y: 1 }); car.push({ nudo: "S" + i, Fy_kN: -1 }); add("I" + i, "I" + (i + 1)); add("I" + i, "S" + i); add("S" + i, "I" + (i + 1)); if (i) add("S" + (i - 1), "S" + i); }
    } else {
      for (let i = 0; i <= n; i++) { nud.push({ id: "I" + i, x: i, y: 0 }, { id: "S" + i, x: i, y: 1 }); car.push({ nudo: "S" + i, Fy_kN: i % n ? -1 : -0.5 }); add("I" + i, "S" + i); }
      for (let i = 0; i < n; i++) { add("I" + i, "I" + (i + 1)); add("S" + i, "S" + (i + 1)); const izq = i < n / 2, baja = kind === "pratt" ? izq : !izq; baja ? add("S" + i, "I" + (i + 1)) : add("I" + i, "S" + (i + 1)); }
    }
    const r = Solver.solve({ sin_tesado: true, nudos: nud, barras: bar, apoyos: [{ nudo: "I0", tipo: "articulado" }, { nudo: "I" + n, tipo: "deslizante" }], cargas: car });
    return { nud, car, bars: r.els.map((e) => ({ id: e.id, a: nud[e.i], b: nud[e.j], N: e.Nmax })) };
  }
  const st = { op: "una", H: 20 }; let ui = null;
  function draw() {
    const { svg } = ui, W = svg.clientWidth || 600, k = Math.min(56, (W - 170) / (A5 + 1.2)), Hh = Math.round(A5 * k + 118), x0 = (W - A5 * k) / 2, yg = Hh - 42, r = calc(st.op, st.H), C = { ink: css("--ink"), mut: css("--mut"), red: css("--red"), blue: css("--blue"), steel: css("--steel"), fig: css("--fig") };
    clear(svg); svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.setAttribute("height", Hh);
    const L = (a, b, c, w, ex) => S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: c, "stroke-width": w, "stroke-linecap": "round", ...ex }, svg), P = (d, c, w, f, ex) => S("path", { d, stroke: c || "none", "stroke-width": w || 1, fill: f || "none", "stroke-linejoin": "round", ...ex }, svg);
    const T = (x, y, s, ex) => { const t = S("text", { x, y, "font-size": 13.5, "text-anchor": "middle", fill: C.ink, "font-family": "Overpass,system-ui,sans-serif", stroke: C.fig, "stroke-width": 4, "paint-order": "stroke", ...ex }, svg); t.textContent = s; };
    const A = [x0, yg], B = [x0 + A5 * k, yg], D0 = [x0, yg - A5 * k], C0 = [x0 + A5 * k, yg - A5 * k], sg = Math.sign(st.H) || 0;
    S("rect", { x: 0, y: yg + 11, width: W, height: Hh, fill: css("--soil") }, svg); L([0, yg + 11], [W, yg + 11], C.ink, 1.4);
    for (const [a, b] of [[A, D0], [B, C0], [D0, C0]]) L(a, b, C.mut, 1, { "stroke-dasharray": "4 5" });
    // desplazamiento dibujado: 6 veces mayor; sin diagonal, el marco se pliega
    let sh = r.cae ? sg * A5 * k * 0.42 * Math.min(1, 0.45 + Math.abs(st.H) / 55) : r.d * 6 * k; const drop = r.cae ? A5 * k - Math.sqrt((A5 * k) ** 2 - sh * sh) : 0, Dn = [D0[0] + sh, D0[1] + drop], Cn = [C0[0] + sh, C0[1] + drop];
    const col = (n) => (n == null || Math.abs(n) < 0.3 ? C.ink : n > 0 ? C.red : C.blue), wd = (n) => 3.5 + Math.min(4, Math.abs(n || 0) / 9);
    // cajita del axil, girada con la barra y dentro de ella
    const caja = (a, b, n, t, off) => { if (Math.abs(n) < 0.3) return; const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let an = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI; if (an > 90) an -= 180; if (an <= -90) an += 180; const g = S("g", { transform: `translate(${x} ${y}) rotate(${an})` }, svg), c = n > 0 ? C.red : C.blue; S("rect", { x: -38, y: -7, width: 76, height: 14, fill: C.fig }, g); S("rect", { x: -9, y: -9, width: 18, height: 18, fill: C.fig, stroke: c, "stroke-width": 1.8 }, g); const tx = S("text", { x: 0, y: 5, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: c, "font-family": "Overpass,system-ui,sans-serif", transform: `rotate(${-an})` }, g); tx.textContent = n > 0 ? "+" : "−"; for (const s of [-1, 1]) { const p = n > 0 ? s * 35 : s * 12, q = n > 0 ? s * 26 : s * 21; S("path", { d: `M${s * 13} 0H${s * 33}`, stroke: c, "stroke-width": 2 }, g); S("path", { d: `M${p} 0L${q} -4.5V4.5Z`, fill: c }, g); } T(x + off[0], y + off[1], fmtF(n), { fill: c, "font-weight": 700, "text-anchor": off[2] || "middle" }); };
    if (st.op === "rigido") { // pilares y viga curvados
      const amp = 6; for (const e of r.res.els) { const n = r.res.nodes[e.i], ps = Solver.barShape(e, 14).map((q) => [x0 + (n.x + e.c * e.L * q.xi + q.gx * amp) * k, yg - (n.y + e.s * e.L * q.xi + q.gy * amp) * k]); P("M" + ps.map((p) => p.map((z) => z.toFixed(1)).join(" ")).join("L"), C.ink, 5); }
      for (const p of [Dn, Cn]) S("rect", { x: p[0] - 7, y: p[1] - 7, width: 14, height: 14, fill: C.ink }, svg);
    } else {
      if (st.op === "una") L(A, Cn, col(r.N.D1), wd(r.N.D1));
      if (st.op === "tubos") { L(A, Cn, col(r.N.D1), wd(r.N.D1)); L(B, Dn, col(r.N.D2), wd(r.N.D2)); } if (st.op === "cruz") { const t1 = st.H >= 0, on = t1 ? [A, Cn, r.N.D1] : [B, Dn, r.N.D2], of = t1 ? [B, Dn] : [A, Cn], mx = (of[0][0] + of[1][0]) / 2, my = (of[0][1] + of[1][1]) / 2, z = Math.min(16, Math.abs(st.H)) * (t1 ? 1 : -1); P(`M${of[0].join(" ")}Q${mx + z * 1.7} ${my - Math.abs(z) * 1.7} ${of[1].join(" ")}`, C.blue, 2); if (sg) { const s = t1 ? 1 : -1; ["floja,", "casi 0 kN"].forEach((w, i) => T(mx + s * 6, D0[1] + A5 * k * 0.2 + i * 17, w, { fill: C.blue, "font-weight": 700 })); } L(on[0], on[1], col(on[2]), wd(on[2])); }
      L(A, Dn, col(r.N.P1), wd(r.N.P1) + 1); L(B, Cn, col(r.N.P2), wd(r.N.P2) + 1); L(Dn, Cn, col(r.N.V), wd(r.N.V) + 1);
      for (const p of [Dn, Cn]) S("circle", { cx: p[0], cy: p[1], r: 6, fill: C.fig, stroke: C.ink, "stroke-width": 2 }, svg);
      if (!r.cae) { if (st.op === "tubos") { caja(A, Cn, r.N.D1, 0.27, [-14, -14, "end"]); caja(B, Dn, r.N.D2, 0.27, [14, -14, "start"]); } else if (st.op === "una") caja(A, Cn, r.N.D1, 0.4, [22, 26, "start"]); else if (st.H >= 0) caja(A, Cn, r.N.D1, 0.3, [22, 26, "start"]); else caja(B, Dn, r.N.D2, 0.3, [-22, 26, "end"]); const f = st.H >= 0 || st.op === "una" ? [B, Cn, r.N.P2, 1] : [A, Dn, r.N.P1, -1]; caja(f[0], f[1], f[2], 0.55, [f[3] * 24, 4, f[3] > 0 ? "start" : "end"]); if (Math.abs(r.N.V) > 0.3) caja(Dn, Cn, r.N.V, 0.5, [0, 28]); }
    }
    for (const p of [A, B]) { P(`M${p[0]} ${p[1]}l-8 11h16Z`, C.ink, 1.6, C.fig); }
    if (sg) { const p = sg > 0 ? Dn : Cn, l = 26 + Math.abs(st.H) * 0.9, x2 = p[0] - sg * 10, x1 = x2 - sg * l; L([x1, p[1]], [x2 - sg * 8, p[1]], C.red, 4); P(`M${x2} ${p[1]}l${-sg * 13} -7v14Z`, null, 0, C.red); T((x1 + x2) / 2, p[1] - 14, Math.abs(st.H) + " kN", { fill: C.red, "font-weight": 700 }); }
    return r;
  }
  function update() {
    const r = draw(), { sH, out } = ui, H = st.H, big = (a, b, t) => { const d = mk("div"); d.append(mk("b", null, a), mk("p", "big", b), mk("p", "meta", t)); out.append(d); };
    sH.o.textContent = H ? Math.abs(H) + " kN" : "nada"; sH.n.textContent = H > 0 ? "Empuja hacia la derecha." : H < 0 ? "Empuja hacia la izquierda." : "Mueve el viento a un lado y al otro."; clear(out);
    if (r.cae) { big("Se mueve", H ? "Se cae" : "En equilibrio, por suerte", "Con bisagras en las esquinas nada impide que el cuadrado se deforme. No es cuestión de poner barras más gruesas."); big("Por qué", "Falta una barra", "Un cuadrado de bisagras es un mecanismo, como una caja de cartón sin tapa ni fondo."); return; }
    const mm = Math.abs(r.d) * 1000, base = Math.abs(calc("rigido", H || 1).d) * 1000, Nd = r.N.D1 != null ? r.N.D1 : r.N.D2, lim = (A5 / 150) * 1000;
    big("Se mueve arriba", H ? nf(mm, mm < 10 ? 1 : 0) + " mm" : "0 mm", st.op === "rigido" ? "El tope habitual es altura / 150 = " + nf(lim, 0) + " mm." + (mm > lim ? " Se pasa." : "") : H ? "Unas " + nf(base / mm, 0) + " veces menos que con esquinas rígidas y sin diagonal." : "Sin viento, nada.");
    if (st.op === "rigido") { big("Cómo aguanta", "Doblándose", "Los pilares y la viga trabajan a flexión: hasta " + nf(r.M, 0) + " kN·m. Se puede hacer, pero pide barras más gruesas."); return; }
    big(st.op === "tubos" ? "Las dos diagonales" : "La diagonal", H && st.op === "tubos" ? "Trabajan las dos" : H ? (Nd > 0 ? "Tracción" : "Compresión") : "Descansa", H && st.op === "tubos" ? fmtF(Math.abs(r.N.D1)) + " y " + fmtF(Math.abs(r.N.D2)) + ": una estirada y la otra comprimida, casi a medias." : H ? fmtF(Math.abs(Nd)) + ": la fuerza del viento por √2, porque va a 45°." : "Trabaja cuando llega el viento.");
    if (st.op === "una") big("¿Pandea?", H < 0 ? (Math.abs(Nd) > PCR ? "Sí" : "No, de momento") : "No", H < 0 ? "Comprimida aguanta " + nf(PCR, 0) + " kN antes de doblarse (Euler). Por eso es un tubo y no una pletina." : "Estirada no puede pandear. Cambia el viento de lado y verás.");
    else if (st.op === "tubos") big("¿Compensa?", "Más acero", "Cada una hace la mitad, pero hacen falta barras que no pandeen. Con pletinas finas basta y es más barato."); else big("La otra diagonal", H ? "Se afloja" : "Descansa", "El viento la comprime, pero es una pletina de 8 mm: se dobla con unos " + nf(PCP * 100, 0) + " kg, como una tira de papel si la empujas por las puntas. Cuando el viento cambia de lado, se intercambian.");
  }
  function build() {
    const root = document.getElementById("cel-sim"); if (!root) return; const fig = mk("figure"), svg = S("svg", { role: "img", "aria-label": "Marco empujado por el viento, con o sin diagonal" }); fig.append(svg); { const f = mk("figcaption"); f.append(mk("b", null, "Rojo, tracción; azul, compresión. "), document.createTextNode("Marco de 5 × 5 m. El movimiento está dibujado 6 veces mayor de lo real, y la línea gris a puntos es la posición de partida.")); fig.append(f); }
    const pan = mk("div", "gpan"), f = mk("fieldset", "gc"); f.append(mk("legend", null, "¿Cómo lo sujetas?")); const w = mk("div", "ops");
    for (const [k, [a, b]] of Object.entries(OPS)) { const l = mk("label"), i = mk("input"), s = mk("span", "op"), q = S("svg", { viewBox: "0 0 40 40", "aria-hidden": "true" }), p = (d, z) => S("path", { d, fill: "none", stroke: "currentColor", "stroke-width": z || 2.4, "stroke-linecap": "round" }, q); i.type = "radio"; i.name = "cel"; i.checked = k === st.op; i.onchange = () => { st.op = k; update(); }; p("M7 35V7H33V35"); if (k === "rigido") { p("M7 15L15 7M33 15L25 7", 3); } if (k !== "nada" && k !== "rigido") p("M7 35L33 7", k === "tubos" ? 3.6 : 1.8); if (k === "cruz" || k === "tubos") p("M33 35L7 7", k === "tubos" ? 3.6 : 1.8); if (k === "nada") for (const x of [7, 33]) S("circle", { cx: x, cy: 7, r: 3.4, fill: css("--fig"), stroke: "currentColor", "stroke-width": 1.8 }, q); const x = mk("span"); x.append(mk("b", null, a), mk("small", null, b)); s.append(q, x); l.append(i, s); w.append(l); }
    f.append(w); const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"), n = mk("p", "meta"); i.type = "range"; i.id = l.htmlFor = "cel-H"; i.min = -40; i.max = 40; i.step = 1; i.value = st.H; l.append(mk("span", null, "Viento"), o); d.append(l, i, n); i.oninput = () => { st.H = Number(i.value); update(); }; pan.append(f, d);
    const out = mk("div", "gout"); out.setAttribute("aria-live", "polite"); root.append(fig, pan, out); ui = { svg, sH: { o, n }, out };
    new ResizeObserver(() => requestAnimationFrame(() => svg.clientWidth && update())).observe(fig); new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); update();
  }
  return { build, calc, truss, PCR };
})();
