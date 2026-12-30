// Dibujos del apartado "Los 4 esfuerzos". Dibujos propios; criterio de signos de los
// apuntes de Resistencia de Materiales (UPM): N>0 tracción, T>0 cara izquierda sube,
// M>0 tracciona la fibra inferior, Mt>0 vector saliente de la cara. Positivos hacia arriba.
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const col = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#888";
  function el(tag, a, p) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; }

  // Ejemplo de los pasos del método: viga de 12 m colgada de un cable en el centro
  let ej = null;
  function ejemplo() {
    if (ej) return ej;
    const bar = (id, de, a, tipo, EA, EI) => ({ id, de, a, tipo, EA_kN: EA, EI_kNm2: EI });
    const res = Solver.solve({
      nudos: [{ id: "A", x: 0, y: 0 }, { id: "B", x: 6, y: 0 }, { id: "C", x: 12, y: 0 }, { id: "D", x: 0, y: 5 }],
      barras: [bar("a", "A", "B", "puntal", 2e6, 3e4), bar("b", "B", "C", "puntal", 2e6, 3e4), bar("c", "D", "B", "cable", 6e4, 0)],
      apoyos: [{ nudo: "A", tipo: "articulado" }, { nudo: "C", tipo: "deslizante" }, { nudo: "D", tipo: "articulado" }],
      cargas: [{ barras: ["a", "b"], q_kN_m: -20 }],
    });
    const u = (n) => { const k = 3 * res.idx.get(n); return [res.u[k], res.u[k + 1]]; };
    const dmax = Math.max(...res.els.filter((e) => !e.truss).flatMap((e) => Solver.barShape(e, 12).map((q) => Math.abs(q.gy))));
    return (ej = { res, u, dmax });
  }

  function draw(svg) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const C = { ink: col("--ink"), mut: col("--mut"), red: col("--red"), blue: col("--blue"), tr: col("--trac"), co: col("--comp"), trt: col("--tract"), cot: col("--compt"), redt: col("--redt"), bluet: col("--bluet"), soft: col("--fig"), steel: col("--steel"), conc: col("--conc"), soil: col("--soil"), hard: col("--hard"), water: col("--water"), snow: col("--snow") };
    let g = el("g", {}, svg);
    const ln = (x1, y1, x2, y2, c = C.ink, w = 1.6, extra = {}) => el("line", { x1, y1, x2, y2, stroke: c, "stroke-width": w, "stroke-linecap": "round", ...extra }, g);
    const path = (d, c = C.ink, w = 1.6, fill = "none", extra = {}) => el("path", { d, stroke: c, "stroke-width": w, fill, "stroke-linejoin": "round", ...extra }, g);
    const head = (x, y, ang, c, s = 7) => {
      const a1 = ang + 2.7, a2 = ang - 2.7;
      path(`M${x} ${y}L${x + s * Math.cos(a1)} ${y + s * Math.sin(a1)}L${x + s * Math.cos(a2)} ${y + s * Math.sin(a2)}Z`, c, 1, c);
    };
    const arrow = (x1, y1, x2, y2, c = C.ink, w = 1.6) => { ln(x1, y1, x2, y2, c, w); head(x2, y2, Math.atan2(y2 - y1, x2 - x1), c); };
    const dbl = (x1, y1, x2, y2, c) => { // vector momento: doble punta
      ln(x1, y1, x2, y2, c, 1.6); const a = Math.atan2(y2 - y1, x2 - x1);
      head(x2, y2, a, c); head(x2 - 7 * Math.cos(a), y2 - 7 * Math.sin(a), a, c);
    };
    // Texto con subíndices: "I_{z}"
    const txt = (x, y, s, o = {}) => {
      const size = o.size || 12;
      const t = el("text", { x, y, fill: o.c || C.ink, "font-size": size, "font-family": o.serif ? "Literata,Georgia,serif" : "Overpass,system-ui,sans-serif", "text-anchor": o.a || "middle", "font-weight": o.w || 400, ...(o.it ? { "font-style": "italic" } : {}), ...(o.halo ? { stroke: C.soft, "stroke-width": 4, "paint-order": "stroke" } : {}) }, g);
      let back = 0;
      for (const [k, part] of s.split(/_\{([^}]*)\}/).entries()) {
        if (!part) continue;
        const sub = k % 2, sp = el("tspan", { "font-size": sub ? size * 0.72 : size }, t);
        const dy = (sub ? size * 0.22 : 0) - back; if (dy) sp.setAttribute("dy", dy);
        back += dy; sp.textContent = part;
      }
      return t;
    };
    const m = (x, y, s, o = {}) => txt(x, y, s, { it: true, serif: true, size: 13, ...o });
    const box = (x, y, s, sign, c = C.ink) => { el("rect", { x: x - s / 2, y: y - s / 2, width: s, height: s, fill: C.soft, stroke: c, "stroke-width": 1.6 }, g); txt(x, y + 4.5, sign, { w: 700, size: 13, c }); };
    const wall = (x, y1, y2) => { ln(x, y1, x, y2, C.ink, 2); for (let y = y1; y < y2; y += 7) ln(x, y + 7, x - 6, y + 1, C.ink, 1); };
    const pin = (x, y) => { path(`M${x} ${y}L${x - 7} ${y + 11}L${x + 7} ${y + 11}Z`, C.ink, 1.4); ln(x - 10, y + 14, x + 10, y + 14, C.ink, 1.2); };
    const roller = (x, y) => { path(`M${x} ${y}L${x - 7} ${y + 11}L${x + 7} ${y + 11}Z`, C.ink, 1.4); ln(x - 10, y + 15, x + 10, y + 15, C.ink, 1.2); ln(x - 10, y + 18, x + 10, y + 18, C.ink, 1.2); };
    const qload = (x1, x2, y, n = 8) => { ln(x1, y - 16, x2, y - 16, C.red, 1); for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n; arrow(x, y - 16, x, y - 2, C.red, 1); } };
    const arcArrow = (cx, cy, r, a0, a1, c, ccw) => { // arco con punta en a1 (radianes, y hacia abajo)
      const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
      path(`M${x0} ${y0}A${r} ${r} 0 ${large} ${ccw ? 0 : 1} ${x1} ${y1}`, c, 1.6);
      const t = ccw ? a1 - Math.PI / 2 : a1 + Math.PI / 2; head(x1, y1, t, c);
    };
    // Símbolo de signo dentro del diagrama, como en los apuntes
    const sym = (k, pos, x, y, z = 1) => {
      const G = g, q = Math.PI / 4, d = pos ? 1 : -1, c = k === "N" ? (pos ? C.tr : C.co) : C.ink; g = el("g", { transform: `translate(${x} ${y}) scale(${z})` }, G);
      box(0, 0, 22, k === "M" || k === "T" ? "" : pos ? "+" : "−", c);
      if (k === "N") for (const s of [-1, 1]) pos ? arrow(s * 13, 0, s * 38, 0, c) : arrow(s * 38, 0, s * 14, 0, c);
      else if (k === "Mt") for (const s of [-1, 1]) dbl(s * 13, 0, s * 40, 0, c);
      else if (k === "T") { arrow(-18, 15 * d, -18, -15 * d); arrow(18, -15 * d, 18, 15 * d); }
      else { arcArrow(0, 0, 20, 3 * q, 5 * q, C.ink, false); arcArrow(0, 0, 20, q, -q, C.ink, true); }
      g = G;
    };
    const cotaH = (x1, x2, y, s, o = {}) => { // cota horizontal con el texto en medio
      ln(x1, y - 4, x1, y + 4, C.mut, 1); ln(x2, y - 4, x2, y + 4, C.mut, 1);
      ln(x1, y, x2, y, C.mut, 1); head(x2, y, 0, C.mut, 5); head(x1, y, Math.PI, C.mut, 5);
      m((x1 + x2) / 2, y + 4, s, { halo: true, ...o });
    };
    const cotaV = (x, y1, y2, s, o = {}) => {
      ln(x - 4, y1, x + 4, y1, C.mut, 1); ln(x - 4, y2, x + 4, y2, C.mut, 1);
      ln(x, y1, x, y2, C.mut, 1); head(x, y2, Math.PI / 2, C.mut, 5); head(x, y1, -Math.PI / 2, C.mut, 5);
      m(x, (y1 + y2) / 2 + 4, s, { halo: true, ...o });
    };
    const dash = { "stroke-dasharray": "4 3" };
    const viga = () => { // biapoyada con carga q y cota L
      m(120, 13, "q", { c: C.red, size: 16, w: 700 });
      qload(30, 210, 36); ln(30, 37, 210, 37, C.ink, 3); pin(30, 39); roller(210, 39); cotaH(30, 210, 72, "L");
    };
    const spring = (x1, x2, y) => { // muelle en zigzag entre x1 y x2
      const n = 8, a = x1 + 12, w = (x2 - 12 - a) / n; let d = `M${x1} ${y}L${a} ${y}`;
      for (let i = 0; i < n; i++) d += `L${a + w * (i + 0.5)} ${y + (i % 2 ? 9 : -9)}`;
      path(d + `L${x2 - 12} ${y}L${x2} ${y}`, C.ink, 1.8);
    };
    const dot = (x, y) => el("circle", { cx: x, cy: y, r: 5, fill: C.red, stroke: C.soft, "stroke-width": 1.5 }, g);
    const axis = (x1, x2, y) => ln(x1, y, x2, y, C.ink, 1.2);

    const cim = window.CIM && svg.dataset.th.startsWith("cim-") && window.CIM[svg.dataset.th.slice(4)]; // zona de cimentaciones
    if (cim) return cim({ C, el, ln, path, head, arrow, txt, m, arcArrow, cotaH, cotaV, sym, box, g: () => g, group: (tr) => { const G = g; g = el("g", { transform: tr }, G); return () => { g = G; }; } });
    switch (svg.dataset.th) {
      case "i1": case "i2": case "i3": case "i4": case "i5": case "i6": {
        // Seis secciones de unos 100 cm², a escala: 1 cm = 4,4 px. Eje z horizontal por el centro.
        const E = 4.4, x = 74, y = 62, k = svg.dataset.th, st = { fill: C.bluet, stroke: C.ink, "stroke-width": 1.6, "fill-rule": "evenodd" };
        const poly = (pts) => el("path", { d: "M" + pts.map((q) => [x + q[0] * E, y - q[1] * E].join(" ")).join("L") + "Z", "stroke-linejoin": "miter", ...st }, g);
        const rect = (b, h) => poly([[-b / 2, h / 2], [b / 2, h / 2], [b / 2, -h / 2], [-b / 2, -h / 2]]);
        const I = { i1: "3333", i2: "208", i3: "796", i4: "4205", i5: "5365", i6: "7088" }[k];
        let half = 10, bw = 0;
        if (k === "i1") { rect(5, 20); bw = 5; }
        if (k === "i2") { rect(20, 5); half = 2.5; bw = 20; }
        if (k === "i3") { half = 0; el("circle", { cx: x, cy: y, r: 5.64 * E, ...st }, g); }
        if (k === "i4") { half = 0; const c = (r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`; el("path", { d: c(10 * E) + c(8.256 * E), ...st }, g); }
        if (k === "i5") { poly([[-5, 10], [5, 10], [5, 6.25], [-3, 6.25], [-3, -6.25], [5, -6.25], [5, -10], [-5, -10]]); bw = 10; }
        if (k === "i6") { poly([[-10, 10], [10, 10], [10, 7.9], [0.5, 7.9], [0.5, -7.9], [10, -7.9], [10, -10], [-10, -10], [-10, -7.9], [-0.5, -7.9], [-0.5, 7.9], [-10, 7.9]]); bw = 20; }
        const zx = k === "i3" ? 34 : k === "i1" || k === "i5" ? 32 : 50;
        ln(x - zx, y, x + zx, y, C.red, 1.1, dash); m(x + zx + 1, y - 4, "z", { c: C.red, size: 12, a: "end" });
        if (half) { if (k === "i2") { cotaV(18, y - half * E, y + half * E, ""); m(8, y + 4, "h"); } else cotaV(12, y - half * E, y + half * E, "h"); cotaH(x - bw * E / 2, x + bw * E / 2, 120, ""); m(x, 134, "b", { halo: true }); }
        if (k === "i3" || k === "i4") {
          const R = (k === "i3" ? 5.64 : 10) * E; el("circle", { cx: x, cy: y, r: 2, fill: C.ink }, g);
          arrow(x, y, x - R * 0.707, y - R * 0.707, C.ink, 1.1); m(x - R * 0.707 - 6, y - R * 0.707 - 2, "R");
          if (k === "i4") { const r = 8.256 * E; arrow(x, y, x + r * 0.707, y + r * 0.707, C.ink, 1.1); m(x + 9, y + 23, "r"); }
        }
        if (k === "i5" || k === "i6") {
          const c5 = k === "i5", hi = (c5 ? 6.25 : 7.9) * E, a = x + (c5 ? -5 : -0.5) * E, b = x + (c5 ? -3 : 0.5) * E;
          cotaV(x + (c5 ? 3 : 6) * E, y - hi, y + hi, ""); m(x + (c5 ? 3 : 6) * E - 9, y + 20, "h_{i}", { size: 12 });
          ln(a - 9, y - 16, a - 1, y - 16, C.mut, 1); head(a, y - 16, 0, C.mut, 4); ln(b + 9, y - 16, b + 1, y - 16, C.mut, 1); head(b, y - 16, Math.PI, C.mut, 4); m(a - 14, y - 12, "t", { size: 12 });
        }
        txt(x, 158, "I_{z} = " + I + " cm⁴", { w: 700, size: 12 });
        break;
      }
      case "n1": {
        const x = 45;
        box(x, 34, 22, "+", C.tr); arrow(x + 13, 34, x + 38, 34, C.tr); arrow(x - 13, 34, x - 38, 34, C.tr);
        txt(x, 62, "N > 0", { w: 700, c: C.tr }); txt(x, 75, "tracción", { c: C.tr, size: 11 });
        box(x, 112, 22, "−", C.co); arrow(x + 39, 112, x + 14, 112, C.co); arrow(x - 39, 112, x - 14, 112, C.co);
        txt(x, 140, "N < 0", { w: 700, c: C.co }); txt(x, 153, "compresión", { c: C.co, size: 11 });
        break;
      }
      case "n2": {
        wall(28, 22, 54); el("rect", { x: 28, y: 31, width: 160, height: 14, fill: C.soft, stroke: C.ink, "stroke-width": 1.4 }, g);
        arrow(190, 38, 222, 38, C.tr); m(208, 27, "P", { c: C.tr, size: 15, w: 700 }); cotaH(28, 188, 72, "L");
        el("rect", { x: 28, y: 112, width: 160, height: 34, fill: C.trt, stroke: C.tr, "stroke-width": 1.2 }, g); axis(28, 188, 146);
        sym("N", true, 108, 129); m(195, 118, "+P", { a: "start" }); m(14, 134, "N", { w: 700 });
        break;
      }
      case "n3": {
        wall(24, 38, 84);
        el("rect", { x: 24, y: 45, width: 158, height: 32, fill: C.trt, stroke: C.tr, "stroke-width": 1.6 }, g);
        el("rect", { x: 24, y: 44, width: 150, height: 34, fill: "none", stroke: C.mut, "stroke-width": 1.2, ...dash }, g);
        arrow(183, 61, 214, 61, C.tr); m(202, 51, "P", { c: C.tr, w: 700 });
        cotaH(24, 174, 100, "L"); ln(174, 82, 174, 96, C.mut, 1); ln(182, 80, 182, 96, C.mut, 1); m(181, 112, "δ", { size: 15, w: 700 });
        txt(24, 136, "- - -  barra antes de cargar", { a: "start", c: C.mut, size: 11 }); txt(24, 153, "▬  barra alargada (exagerada)", { a: "start", c: C.tr, size: 11 });
        break;
      }
      case "n4": {
        el("rect", { x: 20, y: 40, width: 120, height: 70, fill: C.soft, stroke: C.ink, "stroke-width": 1.6 }, g); ln(140, 34, 140, 116, C.ink, 2.4);
        for (let y = 46; y <= 104; y += 11.6) arrow(142, y, 184, y, C.tr, 1.4);
        ln(186, 40, 186, 110, C.tr, 1); m(206, 79, "σ", { c: C.tr, size: 17, w: 700 });
        txt(80, 79, "barra de lado", { c: C.mut, size: 11 }); txt(140, 132, "corte", { size: 11 }); m(120, 157, "σ = N / A");
        break;
      }
      case "t1": {
        const x = 45;
        box(x, 36, 22, "+"); arrow(x - 18, 50, x - 18, 20); arrow(x + 18, 22, x + 18, 52); txt(x, 72, "T > 0", { w: 700 });
        box(x, 114, 22, "−"); arrow(x - 18, 100, x - 18, 130); arrow(x + 18, 128, x + 18, 98); txt(x, 150, "T < 0", { w: 700 });
        break;
      }
      case "t2": {
        viga(); path("M30 124L30 84L120 124Z", C.tr, 1.2, C.trt); path("M120 124L210 164L210 124Z", C.co, 1.2, C.cot); axis(30, 210, 124);
        m(62, 94, "+qL/2", { a: "start" }); m(172, 163, "−qL/2", { a: "end" }); m(14, 128, "T", { w: 700 });
        sym("T", true, 47, 111, 0.62); sym("T", false, 193, 137, 0.62);
        break;
      }
      case "t3": { // T>0: la cara derecha baja respecto a la izquierda
        el("rect", { x: 70, y: 36, width: 84, height: 70, fill: "none", stroke: C.mut, "stroke-width": 1.2, ...dash }, g);
        path("M70 36L154 43L154 113L70 106Z", C.ink, 1.8, C.bluet);
        arrow(52, 96, 52, 46); m(38, 75, "T", { w: 700, size: 15 }); arrow(172, 62, 172, 112); m(187, 92, "T", { w: 700, size: 15 });
        path("M136 36A66 66 0 0 1 135.8 41.5", C.red, 1.6); m(166, 46, "γ", { c: C.red, size: 16, w: 700 });
        txt(112, 152, "rebanada muy corta de la viga", { c: C.mut, size: 11 });
        break;
      }
      case "t4": { // sección de frente con b y h; gráfica de tau
        const x = 46, y = 34, w = 44, h = 88, cy = y + h / 2, f = (u) => 1 - ((u - cy) / (h / 2)) ** 2;
        el("rect", { x, y, width: w, height: h, fill: C.bluet, stroke: C.ink, "stroke-width": 1.6 }, g);
        // longitud según la parábola: 26 en el centro, 17 y 6 hacia los bordes
        for (const [d, l] of [[0, 26], [24.5, 17], [39, 6]]) for (const sg of d ? [-1, 1] : [1]) for (const dx of [9, 22, 35]) {
          const u = cy + sg * d, hd = Math.max(2.6, l * 0.32); ln(x + dx, u - l / 2, x + dx, u + l / 2 - hd * 0.8, C.red, 0.7 + l / 17); head(x + dx, u + l / 2, Math.PI / 2, C.red, hd);
        }
        cotaV(24, y, y + h, "h", { size: 15 }); cotaH(x, x + w, 138, "b", { size: 16, w: 700 });
        ln(38, cy, 216, cy, C.mut, 1, dash); m(98, cy - 5, "z", { c: C.mut });
        path(`M128 ${y}Q232 ${cy} 128 ${y + h}Z`, C.red, 1.6, C.redt); ln(128, y - 4, 128, y + h + 4, C.ink, 1.2);
        for (const u of [48, 63, 93, 108]) ln(128, u, 128 + 52 * f(u), u, C.red, 0.8);
        m(186, cy - 6, "τ_{máx}", { a: "start", c: C.red, w: 700, size: 14 });
        txt(68, 22, "de frente", { size: 11, c: C.mut }); txt(166, 22, "τ a cada altura", { size: 11, c: C.mut }); txt(210, cy + 14, "fibra neutra", { size: 10, c: C.mut });
        m(170, 158, "τ = T·m_{z}* / (b·I_{z})");
        break;
      }
      case "m1": {
        const x = 45, r = 20, q = Math.PI / 4;
        box(x, 34, 22, "+"); arcArrow(x, 34, r, 3 * q, 5 * q, C.ink, false); arcArrow(x, 34, r, q, -q, C.ink, true);
        txt(x, 66, "M > 0", { w: 700 }); txt(x, 79, "tracción abajo", { size: 10.5 });
        box(x, 112, 22, "−"); arcArrow(x, 112, r, 5 * q, 3 * q, C.ink, true); arcArrow(x, 112, r, -q, q, C.ink, false);
        txt(x, 144, "M < 0", { w: 700 }); txt(x, 157, "tracción arriba", { size: 10.5 });
        break;
      }
      case "m2": {
        viga(); path("M30 162Q120 70 210 162Z", C.tr, 1.2, C.trt); axis(30, 210, 162);
        sym("M", true, 120, 141, 0.9); m(120, 108, "qL²/8"); m(14, 164, "M", { w: 700 });
        break;
      }
      case "m4": { // barra de lado, cortada, con sigma sobre su propio canto; y sección de frente
        const y0 = 48, y1 = 148, cy = 98;
        el("rect", { x: 34, y: y0, width: 170, height: y1 - y0, fill: C.soft, stroke: "none" }, g);
        ln(34, y0, 204, y0, C.ink, 2); ln(34, y1, 204, y1, C.ink, 2); ln(204, y0 - 6, 204, y1 + 6, C.ink, 2.6);
        path(`M34 ${y0}L28 ${y0 + 25}L40 ${y0 + 50}L28 ${y0 + 75}L34 ${y1}`, C.mut, 1.2);
        path(`M204 ${cy}L204 ${y0}L278 ${y0}Z`, C.co, 1.2, C.cot); path(`M204 ${cy}L204 ${y1}L278 ${y1}Z`, C.tr, 1.2, C.trt);
        for (const d of [50, 34, 18]) { const L = 74 * d / 50; arrow(204 + L, cy - d, 206, cy - d, C.co, 1.5); arrow(206, cy + d, 204 + L, cy + d, C.tr, 1.5); }
        ln(24, cy, 288, cy, C.mut, 1.2, dash); txt(112, cy - 6, "fibra neutra (σ = 0)", { size: 13, c: C.mut });
        txt(112, y0 + 18, "se acorta", { size: 13, c: C.co }); txt(112, y1 - 10, "se alarga", { size: 13, c: C.tr });
        txt(240, 38, "compresión", { size: 13, w: 700, c: C.co }); txt(240, 168, "tracción", { size: 13, w: 700, c: C.tr });
        txt(112, 22, "Barra de lado, cortada", { size: 14, w: 700 }); txt(358, 22, "Corte de frente", { size: 14, w: 700 });
        el("rect", { x: 332, y: y0, width: 52, height: cy - y0, fill: C.cot }, g); el("rect", { x: 332, y: cy, width: 52, height: y1 - cy, fill: C.trt }, g);
        el("rect", { x: 332, y: y0, width: 52, height: y1 - y0, fill: "none", stroke: C.ink, "stroke-width": 2 }, g);
        ln(318, cy, 396, cy, C.mut, 1.2, dash); m(404, cy + 5, "z", { size: 15 }); cotaV(306, y0, y1, "h", { size: 16 }); cotaH(332, 384, 168, "b", { size: 16 });
        arrow(358, cy, 358, 62, C.ink, 1.4); m(368, 72, "y", { size: 15 });
        m(112, 188, "σ = −M_{z}·y / I_{z}", { size: 16 });
        break;
      }
      case "m5": { // curvatura
        const cx = 120, cy = -80, R = 200, a = 0.22, pt = (r, t) => [cx + r * Math.sin(t), cy + r * Math.cos(t)].map((v) => v.toFixed(1)).join(" ");
        path(`M${pt(R - 8, -a)}A${R - 8} ${R - 8} 0 0 0 ${pt(R - 8, a)}L${pt(R + 8, a)}A${R + 8} ${R + 8} 0 0 1 ${pt(R + 8, -a)}Z`, C.ink, 1.6, C.bluet);
        path(`M${pt(R, -a)}A${R} ${R} 0 0 0 ${pt(R, a)}`, C.mut, 1.2, "none", dash);
        for (const t of [-a, a]) { const [x, y] = pt(R, t).split(" ").map(Number); const f = (yy) => cx + (x - cx) * (yy - cy) / (y - cy); ln(f(26), 26, x, y, C.red, 1.2, dash); }
        m(166, 66, "ρ", { c: C.red, size: 18, w: 700 }); txt(120, 17, "se cortan arriba, muy lejos", { size: 11, c: C.red });
        arcArrow(62, 112, 16, Math.PI * 0.7, Math.PI * 1.35, C.ink, false); m(34, 116, "M", { w: 700 }); arcArrow(178, 112, 16, Math.PI * 0.3, -Math.PI * 0.35, C.ink, true); m(207, 116, "M", { w: 700 });
        m(120, 156, "1/ρ = M / (E·I)");
        break;
      }
      case "m6": { // elástica y flecha
        m(120, 13, "q", { c: C.red, size: 16, w: 700 }); qload(30, 210, 36);
        ln(30, 40, 210, 40, C.mut, 1.4, dash); pin(30, 40); roller(210, 40);
        path("M30 40C75 56 165 56 210 40", C.ink, 3);
        arrow(120, 40, 120, 51, C.red, 1.6); m(120, 70, "f", { c: C.red, size: 16, w: 700 }); arrow(74, 40, 74, 49, C.blue, 1.4); m(70, 67, "y(x)", { c: C.blue, size: 12 });
        cotaH(30, 210, 108, "L"); m(120, 142, "f = 5·q·L⁴ / (384·E·I)"); txt(120, 160, "deformada exagerada", { size: 11, c: C.mut });
        break;
      }
      case "q1": {
        const x = 60, k = Math.PI;
        box(x, 36, 22, "+"); dbl(x + 13, 36, x + 40, 36, C.ink); dbl(x - 13, 36, x - 40, 36, C.ink);
        arcArrow(x + 44, 36, 11, -k * 0.55, k * 0.6, C.red, false); arcArrow(x - 44, 36, 11, k * 0.45, k * 1.6, C.red, false); txt(x, 68, "M_{t} > 0", { w: 700 });
        box(x, 112, 22, "−"); dbl(x + 40, 112, x + 13, 112, C.ink); dbl(x - 40, 112, x - 13, 112, C.ink);
        arcArrow(x + 44, 112, 11, k * 0.55, -k * 0.6, C.red, true); arcArrow(x - 44, 112, 11, k * 1.55, k * 0.4, C.red, true); txt(x, 144, "M_{t} < 0", { w: 700 });
        break;
      }
      case "q2": {
        wall(28, 20, 56); el("rect", { x: 28, y: 29, width: 160, height: 18, rx: 3, fill: C.soft, stroke: C.ink, "stroke-width": 1.4 }, g);
        dbl(189, 38, 228, 38, C.red); m(210, 25, "M_{t}", { c: C.red, w: 700, size: 14 }); cotaH(28, 188, 74, "L");
        el("rect", { x: 28, y: 112, width: 160, height: 34, fill: C.trt, stroke: C.tr, "stroke-width": 1.2 }, g); axis(28, 188, 146);
        sym("Mt", true, 108, 129); m(194, 118, "+M_{t}", { a: "start" }); m(14, 134, "M_{t}", { w: 700, size: 12 });
        break;
      }
      case "q3": {
        wall(26, 40, 124);
        path("M26 52L176 52A14 32 0 0 1 176 116L26 116Z", C.ink, 1.5, C.soft); el("ellipse", { cx: 176, cy: 84, rx: 14, ry: 32, fill: C.bluet, stroke: C.ink, "stroke-width": 1.5 }, g);
        ln(26, 70, 163, 70, C.mut, 1.3, dash); path("M26 70C75 70.6 120 75 162 82", C.red, 2);
        ln(176, 84, 163, 70, C.mut, 1.2, dash); ln(176, 84, 162, 82, C.red, 1.6); m(146, 99, "Δθ", { size: 14, w: 700, c: C.red });
        arcArrow(192, 84, 24, -Math.PI * 0.45, Math.PI * 0.4, C.ink, false); m(228, 88, "M_{t}", { w: 700 });
        cotaH(26, 176, 142, "L"); txt(104, 26, "recta antes, hélice después", { size: 11, c: C.mut });
        break;
      }
      // ---- Método de la rigidez ----
      case "r1": { // muelle F = k·x
        wall(30, 44, 84); spring(30, 130, 64); el("rect", { x: 130, y: 54, width: 20, height: 20, fill: C.soft, stroke: C.mut, "stroke-width": 1.2, ...dash }, g);
        wall(30, 104, 144); spring(30, 164, 124); el("rect", { x: 164, y: 114, width: 20, height: 20, fill: C.bluet, stroke: C.ink, "stroke-width": 1.6 }, g);
        arrow(184, 124, 216, 124, C.red, 2); m(202, 114, "F", { c: C.red, w: 700, size: 15 });
        ln(150, 78, 150, 92, C.mut, 1, dash); ln(184, 92, 184, 112, C.mut, 1, dash); cotaH(150, 184, 92, "", {}); m(198, 96, "x", { c: C.blue, w: 700, size: 15 });
        m(80, 44, "k", { w: 700, size: 15 }); txt(80, 24, "sin fuerza", { size: 11, c: C.mut }); txt(80, 160, "con fuerza F", { size: 11, c: C.mut });
        break;
      }
      case "r2": { // barra a axil = muelle de rigidez EA/L
        wall(30, 42, 86); el("rect", { x: 30, y: 54, width: 140, height: 20, fill: C.bluet, stroke: C.ink, "stroke-width": 1.6 }, g); arrow(170, 64, 206, 64, C.red, 2); m(190, 54, "F", { c: C.red, w: 700, size: 15 });
        m(100, 69, "E, A", { size: 14 }); cotaH(30, 170, 98, "L");
        wall(30, 120, 156); spring(30, 170, 138); arrow(170, 138, 206, 138, C.red, 2); m(100, 122, "k = E·A / L", { size: 14, w: 700 });
        break;
      }
      case "r3": { // dos cables en paralelo: el rígido se lleva más
        ln(40, 26, 200, 26, C.ink, 2); for (let x = 40; x < 200; x += 8) ln(x, 26, x + 6, 20, C.ink, 1);
        ln(75, 26, 75, 112, C.ink, 2); ln(165, 26, 165, 112, C.ink, 5);
        el("rect", { x: 60, y: 112, width: 120, height: 12, fill: C.soft, stroke: C.ink, "stroke-width": 1.6 }, g);
        const xp = 135; arrow(xp, 124, xp, 158, C.red, 2.2); m(xp + 32, 152, "30 kN", { c: C.red, w: 700 });
        txt(68, 62, "k = 10", { size: 12, a: "end" }); txt(174, 62, "k = 20", { size: 12, a: "start" });
        txt(68, 92, "10 kN", { size: 13, a: "end", w: 700, c: C.red }); txt(174, 92, "20 kN", { size: 13, a: "start", w: 700, c: C.red });
        break;
      }
      case "r4": { // ejemplo con matriz: dos barras en línea
        wall(24, 38, 82); spring(24, 104, 60); spring(116, 196, 60); dot(110, 60); dot(202, 60);
        arrow(208, 60, 240, 60, C.red, 2.2); m(226, 48, "30 kN", { c: C.red, w: 700, size: 12 });
        txt(66, 40, "k_{a} = 20", { size: 12 }); txt(156, 40, "k_{b} = 10", { size: 12 }); txt(110, 40, "1", { w: 700 }); txt(202, 40, "2", { w: 700 });
        ln(110, 68, 110, 104, C.mut, 1, dash); ln(202, 68, 202, 104, C.mut, 1, dash);
        arrow(110, 98, 121, 98, C.blue, 2); m(110, 118, "u_{1} = 1,5 mm", { c: C.blue, w: 700, size: 13, halo: true });
        arrow(202, 98, 235, 98, C.blue, 2); m(202, 118, "u_{2} = 4,5 mm", { c: C.blue, w: 700, size: 13, halo: true });
        txt(128, 156, "rigideces en kN/mm", { size: 11, c: C.mut });
        break;
      }
      case "r5": { // mesa de tablero rígido empujada de lado: cada pata, k = 12·E·I / L³
        const yb = 158, yt = 58, d = 30, S = (x) => { let q = `M${x} ${yb}`; for (let i = 1; i <= 24; i++) { const t = i / 24; q += `L${(x + d * (3 * t * t - 2 * t ** 3)).toFixed(1)} ${(yb - (yb - yt) * t).toFixed(1)}`; } return q; };
        ln(20, yb + 1, 226, yb + 1, C.ink, 2); for (let x = 24; x < 226; x += 8) ln(x + 6, yb + 1, x, yb + 7, C.ink, 1);
        for (const x of [66, 156]) ln(x, yb, x, yt, C.mut, 1.2, dash); el("rect", { x: 54, y: yt - 13, width: 114, height: 13, fill: "none", stroke: C.mut, "stroke-width": 1.2, ...dash }, g);
        for (const x of [66, 156]) { path(S(x), C.steel, 5); el("rect", { x: x - 8, y: yb - 5, width: 16, height: 6, fill: C.ink }, g); }
        el("rect", { x: 54 + d, y: yt - 13, width: 114, height: 13, fill: C.conc, stroke: C.ink, "stroke-width": 1.6 }, g);
        arrow(20, yt - 6, 52, yt - 6, C.red, 2.4); m(32, yt - 14, "F", { c: C.red, w: 700, size: 16 });
        ln(54, 40, 54, 26, C.mut, 1); ln(54 + d, 40, 54 + d, 26, C.mut, 1); arrow(54, 31, 54 + d, 31, C.blue, 1.8); m(54 + d / 2, 22, "δ", { c: C.blue, w: 700, size: 16 });
        cotaV(218, yt, yb, "L"); txt(125, 184, "cada pata se dobla en S", { size: 12.5, w: 700 });
        break;
      }
      case "r6": { // de dónde sale el −10: se mueve el nudo 2 y se sujeta el 1
        txt(66, 24, "k_{a} = 20", { size: 12 }); txt(166, 24, "k_{b} = 10", { size: 12 });
        wall(24, 40, 84); spring(24, 104, 62); spring(116, 210, 62); dot(110, 62); el("circle", { cx: 192, cy: 62, r: 5, fill: "none", stroke: C.mut, "stroke-width": 1.3, ...dash }, g); dot(216, 62); txt(110, 46, "1", { w: 700 }); txt(216, 46, "2", { w: 700 });
        ln(192, 69, 192, 90, C.mut, 1, dash); ln(216, 69, 216, 90, C.mut, 1, dash); arrow(192, 86, 216, 86, C.blue, 1.8); m(205, 105, "1 mm", { c: C.blue, w: 700, size: 13 });
        ln(110, 69, 110, 136, C.mut, 1, dash); arrow(110, 98, 146, 98, C.ink, 2); txt(118, 91, "b tira 10 kN", { size: 11.5, a: "start", halo: true }); arrow(110, 128, 72, 128, C.red, 2.6); m(64, 133, "−10 kN", { c: C.red, w: 700, size: 15, a: "end" });
        txt(118, 132, "la fuerza que lo sujeta", { size: 11.5, a: "start", c: C.red }); txt(125, 166, "el nudo 1 no se mueve", { size: 12.5, w: 700 });
        break;
      }
      case "p1": case "p2": case "p3": case "p4": { // una viga colgada de un cable, calculada de verdad con solver.js
        const R = ejemplo(), k = svg.dataset.th, X = (x) => 34 + x * 14, Y = (y) => 116 - y * 14, P = { A: [0, 0], B: [6, 0], C: [12, 0], D: [0, 5] };
        const beam = (c, w, ex) => ln(X(0), Y(0), X(12), Y(0), c, w, ex), stay = (c, w, ex) => ln(X(0), Y(5), X(6), Y(0), c, w, ex);
        wall(X(0), Y(5) - 14, Y(5) + 14);
        if (k !== "p4") { pin(X(0), Y(0) + 2); roller(X(12), Y(0) + 2); }
        if (k === "p1") { stay(C.steel, 2); beam(C.ink, 4); qload(X(0), X(12), Y(0) - 2, 10); m(X(12) + 8, Y(0) - 14, "q", { c: C.red, w: 700, size: 15 }); }
        if (k === "p2") {
          stay(C.steel, 2); beam(C.ink, 3); for (const n in P) dot(X(P[n][0]), Y(P[n][1]));
          txt(X(0) + 10, Y(0) - 12, "1", { w: 700 }); txt(X(6) + 8, Y(0) - 12, "2", { w: 700 }); txt(X(12), Y(0) - 12, "3", { w: 700 }); txt(X(0) + 14, Y(5) - 6, "4", { w: 700 });
          m(X(3), Y(0) + 20, "a", { c: C.blue, w: 700, size: 15 }); m(X(9), Y(0) + 20, "b", { c: C.blue, w: 700, size: 15 }); m(X(3) + 12, Y(2.5) - 6, "c", { c: C.blue, w: 700, size: 15 });
        }
        if (k === "p3") {
          stay(C.mut, 1.2, dash); beam(C.mut, 1.2, dash);
          const amp = 0.75 / R.dmax, B = R.u("B"); let d = "";
          for (const e of R.res.els.filter((q) => !q.truss)) for (const q of Solver.barShape(e, 12)) d += (d ? "L" : "M") + X((e.id === "b" ? 6 : 0) + 6 * q.xi + q.gx * amp) + " " + Y(q.gy * amp);
          path(d, C.ink, 3); ln(X(0), Y(5), X(6 + B[0] * amp), Y(B[1] * amp), C.steel, 2); dot(X(6 + B[0] * amp), Y(B[1] * amp));
          m(X(6) + 16, Y(B[1] * amp) - 8, "u", { c: C.blue, w: 700, size: 16 });
        }
        if (k === "p4") {
          const y0 = Y(0) - 4, mx = Math.max(...R.res.els.map((e) => Math.abs(e.Mmax))), sc = 34 / mx; let d = `M${X(0)} ${y0}`;
          for (const e of R.res.els.filter((q) => !q.truss)) for (const q of e.pts) d += `L${X((e.id === "b" ? 6 : 0) + q.x)} ${y0 - q.M * sc}`;
          stay(C.tr, 2.4); m(X(3) + 24, Y(2.5) - 8, "N", { c: C.tr, w: 700, size: 15 });
          path(d + `L${X(12)} ${y0}Z`, C.ink, 1.6, C.bluet); axis(X(0), X(12), y0); m(X(12) - 2, y0 - 26, "M", { w: 700, size: 15 });
        }
        break;
      }
      case "a1": case "a2": { // la misma viga: tres nudos frente a una malla
        const x1 = 24, x2 = 216, y1 = 52, y2 = 92;
        if (svg.dataset.th === "a1") { ln(x1, 72, x2, 72, C.ink, 3); for (const x of [x1, 120, x2]) dot(x, 72); pin(x1, 77); roller(x2, 77); txt(120, 128, "3 nudos, 2 barras", { size: 12, c: C.mut }); }
        else {
          el("rect", { x: x1, y: y1, width: x2 - x1, height: y2 - y1, fill: C.bluet, stroke: C.ink, "stroke-width": 1.6 }, g);
          for (let i = 1; i < 24; i++) ln(x1 + i * 8, y1, x1 + i * 8, y2, C.ink, 0.6); for (let j = 1; j < 5; j++) ln(x1, y1 + j * 8, x2, y1 + j * 8, C.ink, 0.6);
          pin(x1 + 4, y2 + 1); roller(x2 - 4, y2 + 1); txt(120, 128, "150 nudos, 120 elementos", { size: 12, c: C.mut });
        }
        break;
      }
      // ---- Fatiga ----
      case "f1": { // tensión que sube y baja
        const Y = (v) => 128 - v; arrow(34, 142, 34, 12); arrow(34, 142, 232, 142); m(20, 20, "σ", { size: 16, w: 700 }); txt(230, 158, "tiempo", { a: "end", size: 11, c: C.mut });
        let d = ""; for (let i = 0; i <= 120; i++) { const u = i / 120; d += (i ? "L" : "M") + (38 + u * 150) + " " + Y(52 + 30 * Math.sin(u * 8 * Math.PI)); } path(d, C.ink, 2);
        ln(38, Y(82), 206, Y(82), C.mut, 1, dash); ln(38, Y(22), 206, Y(22), C.mut, 1, dash);
        arrow(198, Y(52), 198, Y(80), C.red, 1.8); arrow(198, Y(52), 198, Y(24), C.red, 1.8); m(218, Y(52) + 5, "Δσ", { c: C.red, w: 700, size: 16 });
        m(60, Y(82) - 7, "σ_{máx}"); m(60, Y(22) + 14, "σ_{mín}");
        break;
      }
      case "f2": { // la grieta crece: tres cortes de la misma pieza
        [["1", 6, "nace"], ["2", 26, "crece"], ["3", 60, "se rompe"]].forEach(([n, a, s], i) => {
          const x = 22 + i * 82, w = 56; txt(x + w / 2, 16, n, { w: 700, size: 13 });
          if (i < 2) { el("rect", { x, y: 34, width: w, height: 74, fill: C.bluet, stroke: C.ink, "stroke-width": 1.6 }, g); path(`M${x + w} 67L${x + w - a} 71L${x + w} 75Z`, C.red, 1.6, C.soft); }
          else { path(`M${x} 30H${x + w}V64L${x + 40} 60L${x + 22} 66L${x} 61Z`, C.ink, 1.6, C.bluet); path(`M${x} 74L${x + 22} 79L${x + 40} 73L${x + w} 77V112H${x}Z`, C.ink, 1.6, C.bluet); }
          arrow(x + w / 2, i < 2 ? 32 : 28, x + w / 2, 20, C.red, 1.6); arrow(x + w / 2, i < 2 ? 110 : 114, x + w / 2, 124, C.red, 1.6); txt(x + w / 2, 144, s, { size: 12.5 });
        });
        txt(132, 162, "miles o millones de ciclos", { size: 13, c: C.mut });
        break;
      }
      case "f3": { // curva S-N de la categoría 80 (EN 1993-1-9), ejes logarítmicos
        const X = (N) => 44 + (Math.log10(N) - 5) * 54, Y = (s) => 132 - Math.log10(s / 25) * 112, D = 80 * Math.cbrt(2 / 5), L = D * Math.pow(0.05, 0.2);
        arrow(44, 136, 44, 10); arrow(44, 136, 272, 136); m(24, 20, "Δσ", { w: 700, size: 15 }); m(268, 154, "N", { w: 700, size: 15 });
        for (const [N, s] of [[1e5, "10⁵"], [1e6, "10⁶"], [1e7, "10⁷"], [1e8, "10⁸"]]) { ln(X(N), 133, X(N), 139, C.ink, 1); txt(X(N), 151, s, { size: 13, c: C.mut }); }
        path(`M${X(1e5)} ${Y(80 * Math.cbrt(20))}L${X(5e6)} ${Y(D)}L${X(1e8)} ${Y(L)}L${X(6e8)} ${Y(L)}`, C.blue, 2.4);
        for (const [N, s, a] of [[2.5e5, 160, "160 MPa: 250 000 ciclos"], [2e6, 80, "80 MPa: 2 millones"]]) { dot(X(N), Y(s)); txt(X(N) + 10, Y(s) - 5, a, { a: "start", size: 12.8, w: 700, c: C.red }); }
        txt(X(6e8), Y(L) - 17, "casi no daña", { a: "end", size: 13, c: C.mut });
        break;
      }
      case "f4": { // un agujero concentra las tensiones
        el("rect", { x: 22, y: 34, width: 196, height: 88, fill: C.soft, stroke: C.ink, "stroke-width": 1.6 }, g); el("circle", { cx: 120, cy: 78, r: 15, fill: C.soft, stroke: C.ink, "stroke-width": 1.6 }, g);
        for (const s of [-1, 1]) for (const [a, b] of [[8, 19], [18, 25], [28, 32], [38, 39]]) path(`M24 ${78 + s * a}C70 ${78 + s * a} 88 ${78 + s * b} 120 ${78 + s * b}S170 ${78 + s * a} 216 ${78 + s * a}`, C.blue, 1.2);
        for (const s of [-1, 1]) el("circle", { cx: 120, cy: 78 + s * 21, r: 7, fill: C.redt, stroke: C.red, "stroke-width": 1.8 }, g);
        arrow(20, 78, 4, 78, C.red, 2); arrow(220, 78, 236, 78, C.red, 2); txt(120, 24, "aquí nace la grieta", { size: 12, w: 700, c: C.red }); ln(120, 28, 120, 49, C.red, 1);
        txt(120, 144, "las líneas de fuerza se concentran", { size: 13, c: C.mut }); txt(120, 158, "junto al agujero", { size: 13, c: C.mut });
        break;
      }
      case "q4": { // sección circular de frente: tau perpendicular al radio y proporcional a r
        const cx = 120, cy = 116, R = 84, T = 32;
        el("circle", { cx, cy, r: R, fill: C.soft, stroke: C.ink, "stroke-width": 2 }, g);
        el("circle", { cx, cy, r: R * 0.6, fill: "none", stroke: C.blue, "stroke-width": 1.3, ...dash }, g);
        for (const a of [-Math.PI / 2, 0, Math.PI / 2, Math.PI]) { // sentido antihorario, como Mt>0 en la cara frontal
          const u = [Math.cos(a), Math.sin(a)], v = [Math.sin(a), -Math.cos(a)], q = (r, t) => [cx + u[0] * r + v[0] * t, cy + u[1] * r + v[1] * t];
          const e = q(R, 0), tip = q(R, T); path(`M${cx} ${cy}L${e.join(" ")}L${tip.join(" ")}Z`, C.red, 1, C.redt); ln(cx, cy, ...e, C.ink, 1.2);
          for (const k of [0.4, 0.6, 0.8, 1]) arrow(...q(R * k, 0), ...q(R * k, T * k), C.red, k === 1 ? 2 : 1.4);
        }
        el("circle", { cx, cy, r: 3, fill: C.ink }, g);
        arcArrow(cx, cy, 22, -Math.PI * 0.08, -Math.PI * 1.4, C.ink, true); m(142, 141, "M_{t}", { w: 700, size: 15, halo: true });
        m(84, 22, "τ_{máx}", { c: C.red, w: 700, size: 15 });
        txt(177, 193, "mismo r,", { size: 11, c: C.blue, a: "start" }); txt(177, 206, "misma τ", { size: 11, c: C.blue, a: "start" }); ln(180, 183, 156, 153, C.blue, 1);
        m(120, 222, "τ = M_{t}·r / I_{0}", { size: 15 });
        break;
      }
    }
  }
  const all = () => document.querySelectorAll("svg[data-th]").forEach(draw);
  all();
  new MutationObserver(all).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.matchMedia && matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", all);
})();
