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
    const fuera = o.v > 72, r = fuera ? 3 : o.r, Q = fuera ? 0 : Math.min(o.Q, max(r)), Mp = mPluma(0, Q, r), Mc = mContra(0);
    const M0 = -Mp + Mc; // > 0: vuelca hacia la pluma
    const q = ((o.v / 14.4) ** 2 * G9) / 1000, F = q * SM * H, s = fuera ? 1 : M0 >= 0 ? 1 : -1, Mv = (s * F * 2 * H) / 3; // en veleta, el viento empuja hacia la pluma
    const V = (TORRE + GIRO + PC + LASTRE + CARRO + Q + PLUMA.reduce((a, p) => a + p[1], 0)) * G9;
    return { fuera, r, Q, Mp, Mc, M0, F, Mv, M: M0 + Mv, V, e: Math.abs(M0 + Mv) / V, s };
  }
  // Símbolo de signo del flector (cajita con arcos), como en los apuntes
  function caja(svg, x, y, z, pos, rot) {
    const g = S("g", { transform: `translate(${x} ${y}) rotate(${rot || 0}) scale(${z})` }, svg), ink = css("--ink"); S("rect", { x: -11, y: -11, width: 22, height: 22, fill: css("--fig"), stroke: ink, "stroke-width": 1.6 }, g);
    const t = S("text", { x: 0, y: 5, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: ink, "font-family": "Overpass,system-ui,sans-serif", transform: `rotate(${-(rot || 0)})` }, g); t.textContent = pos ? "+" : "−";
    for (const s of [-1, 1]) { const y0 = pos ? 13 : -13; S("path", { d: `M${s * 15} ${y0}Q${s * 27} 0 ${s * 15} ${-y0}`, fill: "none", stroke: ink, "stroke-width": 1.7 }, g); S("path", { d: `M${s * 13} ${-y0}l${s * 10} ${pos ? 0 : 0}l${-s * 3} ${pos ? 8 : -8}Z`, fill: ink }, g); }
  }
  const st = { Q: 1.3, r: 50, v: 0 }; let ui = null, geo = null;
  function draw() {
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
    const B = 5.4, hz = 1.3; S("rect", { x: X(-B / 2), y: yg + 6, width: B * k, height: Math.max(9, hz * k), fill: C.conc, stroke: C.ink, "stroke-width": 1.5 }, svg);
    const Rz = o.V + 25 * B * B * hz, ez = o.M / Rz, xe = X(ez), yb = yg + 6 + Math.max(9, hz * k); L(xe, yb + 26, xe, yb + 8, C.blue, 3); P(`M${xe} ${yb + 1}l-6 9h12Z`, null, 0, C.blue); T(xe + 12, yb + 24, "el suelo responde aquí", { "text-anchor": "start", fill: C.blue, stroke: "none" });
    const F = (Rz * B) / 2 / Math.max(1, Math.abs(o.M)); return { ...o, F, ez, B };
  }
  function update() {
    const o = draw(), { sQ, sr, sv, out } = ui, cap = max(st.r); sQ.o.textContent = nf(o.Q, 2) + " t"; sr.o.textContent = nf(o.r, 0) + " m"; sv.o.textContent = nf(st.v, 0) + " km/h";
    sQ.n.textContent = o.fuera ? "Con este viento no se trabaja: sin carga." : st.Q > cap + 0.001 ? "El limitador no deja más: a " + nf(st.r, 0) + " m puede con " + nf(cap, 2) + " t." : "A " + nf(st.r, 0) + " m puede con " + nf(cap, 2) + " t."; sr.n.textContent = o.fuera ? "Carro recogido, como se deja al parar." : "También puedes arrastrar el carro en el dibujo."; sv.n.textContent = o.fuera ? "Por encima de 72 km/h se para y se deja en veleta." : "Se puede trabajar hasta 72 km/h."; sQ.i.disabled = sr.i.disabled = o.fuera;
    clear(out); const c = (a, b, t) => { const d = mk("div"); d.append(mk("b", null, a), mk("p", "big", b), mk("p", "meta", t)); out.append(d); }, lado = o.M > 0 ? "la pluma" : "el contrapeso";
    c("Momento en la base", nf(Math.round(Math.abs(o.M) / 10) * 10, 0) + " kN·m", Math.abs(o.M) < 15 ? "Casi equilibrada." : "Tira hacia " + lado + (st.v > 3 ? ", viento incluido." : "."));
    c("Peso total", nf(o.V, 0) + " kN", "Unas " + nf(o.V / G9, 0) + " toneladas, más o menos un tercio es el lastre.");
    c("Sin zapata volcaría", o.e > SM / 2 ? "Sí" : "No", "El peso cae a " + nf(o.e, 2) + " m del eje, y el mástil solo tiene " + nf(SM / 2, 1) + " m a cada lado.");
    c("Con zapata de " + nf(o.B, 1) + " m", o.F > 50 ? "Muy segura" : "Seguridad " + nf(o.F, 1), "Frente al vuelco. Se pide 2 como mínimo.");
  }
  function build() {
    const root = document.getElementById("grua-sim"); if (!root) return; const fig = mk("figure"), svg = S("svg", { role: "img", "aria-label": "Grúa torre con sus diagramas de flectores" }); fig.append(svg); { const f = mk("figcaption"); f.append(mk("b", null, "Flectores en directo. "), document.createTextNode("En la pluma y la contrapluma son negativos: la parte de arriba está traccionada. El mástil recibe la diferencia entre los dos.")); fig.append(f); }
    const pan = mk("div", "gpan"), sl = (id, t, a, b, s) => { const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"), n = mk("p", "meta"); i.type = "range"; i.id = l.htmlFor = "g-" + id; i.min = a; i.max = b; i.step = s; i.value = st[id]; l.append(mk("span", null, t), o); d.append(l, i, n); i.oninput = () => { st[id] = Number(i.value); update(); }; pan.append(d); return { i, o, n }; };
    const sQ = sl("Q", "Carga en el gancho", 0, 5, 0.05), sr = sl("r", "Distancia al mástil", 3, 50, 0.5), sv = sl("v", "Viento", 0, 150, 1), out = mk("div", "gout"); out.setAttribute("aria-live", "polite"); root.append(fig, pan, out); ui = { svg, sQ, sr, sv, out };
    const drag = (ev) => { if (!geo || st.v > 72) return; const b = svg.getBoundingClientRect(); st.r = Math.min(50, Math.max(3, Math.round(((ev.clientX - b.left - geo.xm) / geo.k) * 2) / 2)); sr.i.value = st.r; update(); };
    svg.style.touchAction = "pan-y"; svg.addEventListener("pointerdown", (ev) => { const b = svg.getBoundingClientRect(); if (Math.abs(ev.clientX - b.left - geo.xm - st.r * geo.k) < 34) { svg.setPointerCapture(ev.pointerId); drag(ev); } }); svg.addEventListener("pointermove", (ev) => { if (svg.hasPointerCapture(ev.pointerId)) drag(ev); });
    new ResizeObserver(() => requestAnimationFrame(() => svg.clientWidth && update())).observe(fig); new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); update();
  }
  return { calc, max, build, mPluma, mContra, LJ };
})();
