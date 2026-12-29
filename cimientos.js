// Dibujos de la zona "Cimentaciones". Cada función recibe las herramientas de dibujo de theory.js.
// Dibujos propios; conceptos de las guías de cimentaciones de la Dirección General de Carreteras
// (2009 y 2020) y del texto "Cimentaciones y Pilotaje" (UPM).
window.CIM = (function () {
  // Terreno: rectángulo de color con una línea de superficie
  const soil = (d, x, y, w, h, c, line = true) => { d.el("rect", { x, y, width: w, height: h, fill: c || d.C.soil }, d.g()); if (line) d.ln(x, y, x + w, y, d.C.ink, 1.4); };
  const conc = (d, x, y, w, h) => d.el("rect", { x, y, width: w, height: h, fill: d.C.conc, stroke: d.C.ink, "stroke-width": 1.5 }, d.g());
  // Puntos repartidos sin azar, para que el dibujo sea siempre igual
  const dots = (n, x, y, w, h, f) => { for (let i = 0; i < n; i++) f(x + ((i * 0.754877) % 1) * w, y + ((i * 0.569840 + 0.3) % 1) * h, i); };
  // Caja en perspectiva: esquina (x,y,z), lados (w,p,h)
  function iso(d, ox, oy, s) {
    const P = (x, y, z) => [ox + (x - y) * 0.87 * s, oy + (x + y) * 0.45 * s - z * s];
    const face = (pts, op) => { const D = "M" + pts.map((q) => q.join(" ")).join("L") + "Z"; d.path(D, d.C.ink, 1.3, d.C.conc); if (op) d.el("path", { d: D, fill: d.C.ink, opacity: op }, d.g()); };
    return { P, box(x, y, z, w, p, h) { face([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + p, z + h), P(x, y + p, z + h)], 0); face([P(x, y + p, z), P(x + w, y + p, z), P(x + w, y + p, z + h), P(x, y + p, z + h)], 0.12); face([P(x + w, y, z), P(x + w, y + p, z), P(x + w, y + p, z + h), P(x + w, y, z + h)], 0.26); } };
  }
  const load = (d, x, y, l = 26) => d.arrow(x, y - l, x, y, d.C.red, 2.4);
  const T = {};

  // --- La idea ---
  T.c1 = (d) => { // la misma persona, tres apoyos
    const { C, ln, arrow, txt, el } = d, g = d.g();
    [["tacón", "1 cm²", "6000 kPa", 5, 34], ["bota", "200 cm²", "30 kPa", 40, 12], ["raqueta", "1500 cm²", "4 kPa", 82, 3]].forEach(([n, a, p, w, dep], i) => {
      const x = 56 + i * 104, y = 88; soil(d, x - 52, y, 104, 52, C.snow, false); ln(x - 52, y, x - w / 2, y, C.ink, 1.4); ln(x + w / 2, y, x + 52, y, C.ink, 1.4);
      if (dep > 3) { el("rect", { x: x - w / 2, y: y - 1, width: w, height: dep + 1, fill: C.soft }, g); ln(x - w / 2, y, x - w / 2, y + dep, C.ink, 1.2); ln(x + w / 2, y, x + w / 2, y + dep, C.ink, 1.2); }
      el("rect", { x: x - w / 2, y: y + dep - 9, width: w, height: 9, rx: 3, fill: C.steel }, g); el("rect", { x: x - 4, y: y - 26, width: 8, height: 18 + dep, fill: C.steel }, g);
      arrow(x, 30, x, 58, C.red, 2.2); txt(x, 15, n, { w: 700, size: 13 }); txt(x + 8, 44, "60 kg", { a: "start", size: 11, c: C.red, w: 700 }); txt(x, 153, a, { size: 11, c: C.mut }); txt(x, 168, p, { w: 700, size: 13 });
    });
  };
  T.c2 = (d) => { // el pilar aprieta mucho, la zapata reparte
    const { C, arrow, txt, cotaH } = d; soil(d, 6, 66, 228, 96); d.el("rect", { x: 40, y: 64, width: 160, height: 56, fill: C.soft }, d.g()); d.ln(40, 66, 40, 120, C.ink, 1.2, { "stroke-dasharray": "4 3" }); d.ln(200, 66, 200, 120, C.ink, 1.2, { "stroke-dasharray": "4 3" });
    conc(d, 108, 30, 24, 60); conc(d, 50, 90, 140, 30); load(d, 120, 28, 24); txt(142, 20, "carga", { c: C.red, w: 700, a: "start" });
    for (let x = 58; x <= 182; x += 15.5) arrow(x, 144, x, 122, C.blue, 1.5); txt(120, 158, "reacción del suelo, repartida", { size: 11, c: C.blue, w: 700 });
    txt(146, 52, "pilar", { a: "start", size: 12 }); txt(120, 109, "zapata", { size: 12, w: 700 });
  };
  // --- El suelo ---
  const jar = (d, name, f) => { const g = d.g(); d.el("rect", { x: 14, y: 30, width: 122, height: 88, fill: d.C.soil }, g); f(); d.el("rect", { x: 14, y: 30, width: 122, height: 88, fill: "none", stroke: d.C.ink, "stroke-width": 1.6 }, g); d.txt(75, 20, name, { w: 700, size: 14 }); };
  T.s1 = (d) => { jar(d, "Grava", () => { for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const x = 25 + c * 20 + (r % 2 ? 4 : -2), y = 41 + r * 22; d.el("circle", { cx: Math.min(x, 126), cy: y, r: 9.5, fill: d.C.conc, stroke: d.C.ink, "stroke-width": 1 }, d.g()); } }); d.txt(75, 138, "más de 2 mm", { size: 12.5 }); };
  T.s2 = (d) => { jar(d, "Arena", () => dots(230, 17, 33, 116, 82, (x, y) => d.el("circle", { cx: x, cy: y, r: 1.7, fill: d.C.mut }, d.g()))); d.txt(75, 138, "de 0,08 a 2 mm", { size: 12.5 }); };
  T.s3 = (d) => { jar(d, "Arcilla", () => dots(75, 18, 34, 100, 80, (x, y, i) => d.ln(x, y, x + 13, y + ((i % 3) - 1) * 2, d.C.mut, 1.6))); d.txt(75, 138, "menos de 0,002 mm", { size: 12.5 }); };
  T.s4 = (d) => { jar(d, "Roca", () => { d.el("rect", { x: 14, y: 30, width: 122, height: 88, fill: d.C.conc }, d.g()); for (const p of ["M14 62L58 54L92 66L136 56", "M58 54L50 30", "M92 66L84 118", "M14 96L88 92", "M112 60L118 118"]) d.path(p, d.C.ink, 1.3); }); d.txt(75, 138, "un bloque, con grietas", { size: 12.5 }); };
  T.s5 = (d) => { // ensayo SPT: tres tramos de 15 cm en el fondo de un sondeo
    const { C, ln, txt, arrow, cotaV } = d, g = d.g(), x = 74, y0 = 82, f = 136, t = 28; soil(d, 6, y0, 288, 152);
    d.el("rect", { x: x - 17, y: y0 - 1, width: 34, height: f - y0 + 1, fill: C.soft }, g); d.path(`M${x - 17} ${y0}V${f}H${x + 17}V${y0}`, C.ink, 1.4); ln(x, 60, x, f - 14, C.steel, 4);
    d.el("rect", { x: x - 8, y: f - 16, width: 16, height: 16 + 3 * t, fill: C.soft, stroke: C.steel, "stroke-width": 3 }, g); d.el("rect", { x: x - 6, y: f + 2, width: 12, height: 3 * t - 3, fill: C.hard }, g);
    ln(x - 9, 60, x + 9, 60, C.ink, 3); d.el("rect", { x: x - 17, y: 12, width: 34, height: 22, fill: C.steel, stroke: C.ink }, g); arrow(x, 36, x, 56, C.red, 2.4);
    txt(102, 22, "maza de 63,5 kg", { a: "start", size: 13, w: 700 }); txt(102, 39, "cae siempre desde 76 cm", { a: "start", size: 12, c: C.mut }); txt(102, 112, "sondeo", { a: "start", size: 12.5, c: C.mut });
    [["no cuenta", C.mut, 400], ["se cuentan los golpes", C.red, 700], ["se cuentan los golpes", C.red, 700]].forEach(([s, c, w], i) => { const y = f + i * t; ln(x + 14, y, x + 30, y, C.ink, 1); txt(x + 58, y + t / 2 + 4, "15 cm", { size: 12, w: 700 }); txt(x + 82, y + t / 2 + 4, s, { a: "start", size: 12, c, w }); cotaV(x + 26, y, y + t, ""); });
    ln(x + 14, f + 3 * t, x + 30, f + 3 * t, C.ink, 1);
  };
  // --- Elegir ---
  T.e1 = (d) => {
    const { C, txt, ln } = d, g = d.g(), W = 160;
    [["Zapatas", "suelo resistente arriba"], ["Losa", "suelo de resistencia media"], ["Pilotes", "suelo resistente, profundo"]].forEach(([n, s], i) => {
      const x = 6 + i * (W + 10), c = x + W / 2; txt(c, 14, n, { w: 700, size: 14 }); soil(d, x, 70, W, 100, i === 0 ? C.hard : C.soil); if (i === 1) d.el("rect", { x, y: 148, width: W, height: 22, fill: C.hard }, g); if (i === 2) d.el("rect", { x, y: 142, width: W, height: 28, fill: C.hard }, g);
      const cols = [c - 46, c + 46]; for (const q of cols) { conc(d, q - 5, 34, 10, i === 0 ? 48 : i === 1 ? 40 : 38); } conc(d, x + 18, 26, W - 36, 8);
      if (i === 0) for (const q of cols) conc(d, q - 20, 82, 40, 12); if (i === 1) conc(d, x + 12, 74, W - 24, 13);
      if (i === 2) for (const q of cols) { for (const e of [-11, 11]) conc(d, q + e - 4, 82, 8, 66); conc(d, q - 20, 72, 40, 11); }
      txt(c, 187, s, { size: 12, c: C.mut });
    });
    txt(86, 136, "duro", { size: 12 }); txt(256, 122, "medio", { size: 12 }); txt(426, 112, "blando", { size: 12 }); txt(426, 162, "duro", { size: 12 });
  };
  // --- Tipos de cimentación superficial, en perspectiva ---
  T.z1 = (d) => { const b = iso(d, 90, 64, 13); b.box(0, 0, 0, 5, 5, 1.3); b.box(1.9, 1.9, 1.3, 1.2, 1.2, 4); };
  T.z2 = (d) => { const b = iso(d, 74, 58, 11); b.box(0, 0, 0, 9, 4, 1.3); b.box(1.4, 1.4, 1.3, 1.2, 1.2, 4); b.box(6.2, 1.4, 1.3, 1.2, 1.2, 4); };
  T.z3 = (d) => { const b = iso(d, 70, 58, 11); b.box(0, 0, 0, 9.5, 3.6, 1.2); b.box(0, 1.3, 1.2, 9.5, 1, 3.8); };
  T.z4 = (d) => { const b = iso(d, 90, 52, 10.5); b.box(0, 0, 0, 7.6, 7.6, 1); for (const [x, y] of [[1, 1], [5.6, 1], [1, 5.6], [5.6, 5.6]]) b.box(x, y, 1, 1, 1, 3.4); };
  // --- El acero de la zapata ---
  T.z5 = (d) => { // se dobla: abajo se estira
    const { C, arrow, txt, path, ln } = d; soil(d, 6, 60, 238, 134); conc(d, 113, 34, 24, 68); path("M35 88Q125 112 215 88V122Q125 148 35 122Z", C.ink, 1.5, C.conc);
    path("M35 88Q72 98 112 99.6M138 99.6Q178 98 215 88", C.co, 4); path("M35 122Q125 148 215 122", C.tr, 4); for (const x of [104, 125, 146]) ln(x, 134 - Math.abs(x - 125) * 0.06, x, 123, C.tr, 1.6);
    load(d, 125, 32, 26); for (let i = 0; i < 9; i++) { const x = 41 + i * 21, y = 122 + 13 * (1 - ((x - 125) / 90) ** 2) + 5; arrow(x, y + 20, x, y, C.steel, 1.4); }
    txt(70, 78, "se aprieta", { c: C.co, w: 700, size: 13 }); txt(125, 180, "abajo se estira", { c: C.tr, w: 700, size: 13 });
  };
  T.z6 = (d) => { // parrilla de acero abajo
    const { C, txt, path, ln } = d; soil(d, 6, 60, 238, 134); d.el("rect", { x: 28, y: 134, width: 194, height: 9, fill: C.soft, stroke: C.ink, "stroke-width": 1 }, d.g()); conc(d, 35, 92, 180, 42); conc(d, 109, 12, 32, 80);
    d.el("rect", { x: 110, y: 90, width: 30, height: 4, fill: C.conc }, d.g()); path("M43 106V126H207V106", C.tr, 3.2); for (let x = 53; x <= 198; x += 18) d.el("circle", { cx: x, cy: 121.5, r: 2.7, fill: C.tr }, d.g());
    path("M116 14V118H102M134 14V118H148", C.steel, 2.4); for (let y = 22; y < 92; y += 13) ln(115, y, 135, y, C.steel, 1.3);
    txt(100, 40, "acero del pilar", { a: "end", size: 12 }); ln(170, 128, 170, 160, C.tr, 1.1); txt(125, 173, "parrilla de acero", { c: C.tr, w: 700, size: 13 }); txt(125, 189, "donde se estira", { size: 12, c: C.mut });
  };
  // --- El pie del pilar de una nave ---
  const portico = (d, emp) => { // pórtico empujado por el viento, con su zapata y el momento que le llega
    const { C, arrow, txt, path, ln } = d, x0 = 62, x1 = 194, y0 = 136, yt = 58, yc = 38, mv = emp ? 9 : 22, zw = emp ? 58 : 32; soil(d, 6, y0, 238, 48);
    path(`M${x0} ${y0}V${yt}L${(x0 + x1) / 2} ${yc}L${x1} ${yt}V${y0}`, C.mut, 1.3, "none", { "stroke-dasharray": "4 4" }); for (const x of [x0, x1]) conc(d, x - zw / 2, y0 + 1, zw, 17);
    for (const x of [x0, x1]) path(emp ? `M${x} ${y0}C${x} ${y0 - 34} ${x + mv} ${yt + 34} ${x + mv} ${yt}` : `M${x} ${y0}C${x + mv * 0.42} ${y0 - 28} ${x + mv} ${yt + 30} ${x + mv} ${yt}`, C.steel, 5); path(`M${x0 + mv} ${yt}L${(x0 + x1) / 2 + mv} ${yc}L${x1 + mv} ${yt}`, C.steel, 5);
    for (const x of [x0, x1]) if (emp) { path(`M${x - 13} ${y0 - 9}A15 15 0 0 1 ${x + 13} ${y0 - 11}`, C.red, 2.2); path(`M${x + 16} ${y0 - 4}l-7 -5l7 -4Z`, C.red, 1, C.red); } else d.el("circle", { cx: x, cy: y0 - 1, r: 4.6, fill: C.soft, stroke: C.ink, "stroke-width": 1.8 }, d.g());
    for (const y of [70, 92, 114]) arrow(14, y, 42, y, C.ink, 2); txt(28, 52, "viento", { size: 12, w: 700 }); txt(125, 178, emp ? "llega momento: zapata ancha" : "sin momento: zapata pequeña", { size: 12.5, w: 700, c: emp ? C.red : C.ink });
  };
  T.pa = (d) => portico(d, false); T.pe = (d) => portico(d, true);
  T.pc = (d) => { // cáliz
    const { C, txt, path, ln, arrow } = d; soil(d, 6, 78, 238, 106); d.el("rect", { x: 52, y: 78, width: 146, height: 20, fill: C.soil }, d.g()); path("M46 152H204V130H166V72H150V122H100V72H84V130H46Z", C.ink, 1.5, C.conc); path("M100 73V122H150V73H143V115H107V73Z", C.mut, 1, C.soft); d.el("rect", { x: 107, y: 10, width: 36, height: 105, fill: C.conc, stroke: C.ink, "stroke-width": 1.5 }, d.g());
    for (const x of [112.5, 137.5]) ln(x, 12, x, 111, C.red, 2.2); for (let y = 20; y < 110; y += 12) ln(112, y, 138, y, C.steel, 1.1); path("M90 24A38 26 0 0 1 160 22", C.red, 2.2); path("M163 27l-8 -4l7 -5Z", C.red, 1, C.red); ln(146.5, 82, 186, 56, C.mut, 1.1); txt(190, 54, "mortero", { a: "start", size: 12 }); ln(158, 104, 200, 112, C.mut, 1.1); txt(203, 116, "cáliz", { a: "start", size: 12, w: 700 }); arrow(180, 84, 151, 84, C.blue, 2.2); arrow(70, 112, 99, 112, C.blue, 2.2); txt(125, 172, "las paredes sujetan el giro", { size: 12.5, w: 700 });
  };
  // --- Calculadora: las letras y la rotura del suelo ---
  T.k1 = (d) => {
    const { C, arrow, txt, m, ln, cotaH, cotaV } = d; soil(d, 6, 74, 328, 146); d.el("rect", { x: 70, y: 74, width: 180, height: 80, fill: C.soft }, d.g()); d.el("rect", { x: 70, y: 74, width: 180, height: 80, fill: C.soil, opacity: 0.6 }, d.g()); for (const x of [70, 250]) ln(x, 74, x, 124, C.mut, 1, { "stroke-dasharray": "4 3" });
    conc(d, 147, 36, 26, 88); conc(d, 70, 124, 180, 30); load(d, 160, 34, 28); m(172, 20, "V", { c: C.red, w: 700, size: 17, a: "start" }); d.arcArrow(160, 60, 30, -Math.PI * 0.85, -Math.PI * 0.12, C.red, false); m(200, 52, "M", { c: C.red, w: 700, size: 17, a: "start" });
    for (let i = 0; i < 9; i++) arrow(113 + i * 16.2, 174, 113 + i * 16.2, 157, C.blue, 1.6); m(92, 172, "p", { c: C.blue, w: 700, size: 17 }); cotaH(106, 250, 188, "B*", { size: 15 }); cotaH(70, 250, 210, "B", { size: 15 }); cotaV(304, 74, 154, "D", { size: 15 }); cotaV(268, 124, 154, "h", { size: 15 }); txt(40, 92, "suelo", { size: 12, c: C.mut }); txt(108, 143, "zapata", { size: 12, w: 700 });
  };
  T.k2 = (d) => {
    const { C, arrow, txt, path, m, ln, cotaV } = d, x0 = 130, x1 = 210, y0 = 60, yb = 104; soil(d, 6, y0, 328, 160); d.el("rect", { x: 22, y: y0, width: 296, height: yb - y0, fill: C.hard }, d.g()); ln(6, y0, 334, y0, C.ink, 1.4); ln(22, yb, 318, yb, C.mut, 1, { "stroke-dasharray": "4 3" });
    path(`M${x0} ${yb}L170 162L${x1} ${yb}Z`, C.red, 1.6, C.redt); path("M170 162Q236 196 318 104M170 162Q104 196 22 104", C.red, 1.8, "none", { "stroke-dasharray": "6 4" }); conc(d, x0, yb - 16, x1 - x0, 16); conc(d, 160, 26, 20, yb - 42); load(d, 170, 25, 22);
    arrow(170, 116, 170, 142, C.red, 2.4); arrow(238, 150, 272, 122, C.red, 2.2); arrow(102, 150, 68, 122, C.red, 2.2); for (const x of [40, 72, 104, 236, 268, 300]) arrow(x, y0 + 5, x, yb - 5, C.steel, 1.8);
    txt(262, 38, "el peso de los lados", { size: 12.5, w: 700 }); txt(262, 53, "lo sujeta", { size: 12.5, w: 700 }); txt(170, 212, "al deslizar, los granos rozan y lo frenan", { size: 12.5, w: 700, c: C.red });
  };
  // --- Ejemplo real: pila de un puente sobre arena ---
  T.x1 = (d) => {
    const { C, txt, arrow, cotaH, cotaV, ln, m } = d, S = 24, xc = 170, yb = 178, w = 8.5 * S; soil(d, 6, yb - 2.5 * S, 340, 78); conc(d, 34, 18, 272, 14); txt(170, 29, "tablero del puente", { size: 11.5 });
    for (const s of [-1, 1]) conc(d, xc + s * 2.5 * S - S / 2, 32, S, yb - S - 32); conc(d, xc - w / 2, yb - S, w, S); txt(xc, yb - 8, "zapata", { w: 700, size: 12.5 });
    for (let x = xc - w / 2 + 6; x <= xc + w / 2 - 5; x += 16) arrow(x, yb + 20, x, yb + 2, C.blue, 1.4); txt(xc, yb + 34, "259 kPa contra el suelo", { c: C.blue, w: 700, size: 12.5 });
    load(d, xc, 82, 34); txt(xc, 98, "5283 kN", { c: C.red, w: 700, size: 13 }); cotaH(xc - w / 2, xc + w / 2, yb + 52, "8,5 m"); cotaV(312, yb - 2.5 * S, yb, "2,5 m");
    txt(16, yb + 14, "arena", { a: "start", size: 12, c: C.mut });
  };
  // --- Pilotes ---
  const pileBase = (d, hardY) => { soil(d, 6, 52, 158, 112); if (hardY) { d.el("rect", { x: 6, y: hardY, width: 158, height: 164 - hardY, fill: d.C.hard }, d.g()); d.ln(6, hardY, 164, hardY, d.C.ink, 1); } };
  T.p1 = (d) => { const { C, arrow, txt } = d; pileBase(d, 132); conc(d, 76, 40, 18, 100); load(d, 85, 38, 24); for (const x of [74, 85, 96]) arrow(x, 160, x, 142, C.blue, 2); txt(30, 92, "blando", { size: 12, a: "middle" }); txt(30, 152, "duro", { size: 12 }); txt(130, 153, "punta", { c: C.blue, w: 700, size: 13 }); };
  T.p2 = (d) => { const { C, arrow, txt } = d; pileBase(d, 0); conc(d, 76, 40, 18, 100); load(d, 85, 38, 24); for (let y = 74; y <= 134; y += 15) for (const x of [70, 100]) arrow(x, y + 5, x, y - 9, C.blue, 1.8); txt(130, 100, "fuste", { c: C.blue, w: 700, size: 13 }); txt(34, 100, "blando", { size: 12 }); };
  T.p3 = (d) => { const { C, txt } = d; pileBase(d, 138); conc(d, 74, 24, 22, 32); for (const x of [40, 79, 118]) conc(d, x, 72, 12, 76); conc(d, 28, 54, 114, 20); load(d, 85, 22, 18); txt(85, 68, "encepado", { size: 12, w: 700 }); };
  T.h1 = (d) => { // hincado
    const { C, ln, arrow, txt } = d; soil(d, 6, 74, 208, 90); ln(136, 10, 136, 74, C.ink, 2.4); ln(136, 12, 110, 12, C.ink, 1.6); ln(136, 74, 156, 74, C.ink, 4); conc(d, 101, 46, 18, 88); d.path("M101 134L119 134L110 148Z", C.ink, 1.5, C.conc);
    d.el("rect", { x: 98, y: 18, width: 24, height: 17, fill: C.steel, stroke: C.ink }, d.g()); for (const s of [-1, 1]) arrow(110 + s * 14, 104, 110 + s * 42, 104, C.mut, 1.4); arrow(90, 20, 90, 42, C.red, 2.2); txt(84, 34, "golpe", { a: "end", c: C.red, w: 700 }); txt(110, 162, "desplaza y compacta el suelo", { size: 11, c: C.mut });
  };
  T.h2 = (d) => { // perforado: tres pasos
    const { C, ln, txt, arrow } = d, g = d.g(); soil(d, 6, 40, 308, 104);
    [["1. excavar", 56], ["2. armadura", 160], ["3. hormigón", 264]].forEach(([n, x], i) => { d.el("rect", { x: x - 13, y: 34, width: 26, height: 96, fill: i === 2 ? C.conc : C.soft }, g); ln(x - 13, 40, x - 13, 130, C.ink, 1.5); ln(x + 13, 40, x + 13, 130, C.ink, 1.5); ln(x - 13, 130, x + 13, 130, C.ink, 1.5); txt(x, 162, n, { w: 700, size: 12.5 });
      if (i === 0) { ln(x, 14, x, 124, C.steel, 3); for (let y = 66; y < 124; y += 13) d.path(`M${x - 11} ${y}L${x + 11} ${y + 7}`, C.steel, 2.6); arrow(x + 24, 34, x + 24, 14, C.mut, 1.6); }
      else { for (const q of [-8, 0, 8]) ln(x + q, 24, x + q, 124, C.steel, 1.8); for (let y = 34; y < 124; y += 11) ln(x - 8, y, x + 8, y, C.steel, 1.2); }
      if (i === 1) arrow(x + 24, 14, x + 24, 34, C.mut, 1.6); });
  };
  // --- Fallos ---
  const frame = (d) => soil(d, 4, 84, 162, 78);
  const foot = (d, rot, dx, dy) => { const G = d.group(`translate(${85 + dx} ${84 + dy}) rotate(${rot})`); conc(d, -8, -54, 16, 54); conc(d, -34, 0, 68, 14); G(); };
  T.f1 = (d) => { const { C } = d; frame(d); d.path("M50 114Q62 148 98 146Q136 140 154 84", C.red, 1.8, "none", { "stroke-dasharray": "5 4" }); d.path("M122 84Q138 66 158 84Z", C.ink, 1.3, C.soil); foot(d, -7, 0, 16); load(d, 86, 42, 26); d.arrow(124, 120, 140, 98, C.red, 1.8); };
  T.f2 = (d) => { const { C } = d; frame(d); d.el("rect", { x: 34, y: 84, width: 68, height: 14, fill: "none", stroke: C.mut, "stroke-width": 1.2, "stroke-dasharray": "4 3" }, d.g()); foot(d, 0, 22, 0); d.arrow(56, 48, 92, 48, C.red, 2.4); d.arrow(86, 110, 126, 110, C.red, 1.8); };
  T.f3 = (d) => { const { C } = d; frame(d); d.el("rect", { x: 51, y: 84, width: 68, height: 14, fill: "none", stroke: C.mut, "stroke-width": 1.2, "stroke-dasharray": "4 3" }, d.g()); foot(d, 16, 4, -8); d.arrow(52, 38, 88, 38, C.red, 2.4); d.el("circle", { cx: 119, cy: 98, r: 4, fill: C.red }, d.g()); };
  T.f4 = (d) => { const { C, ln, cotaV } = d; frame(d); d.path("M26 36L132 48L132 40L26 28Z", C.ink, 1.4, C.conc); d.path("M84 34L80 42L87 46", C.red, 2); conc(d, 34, 36, 12, 48); conc(d, 20, 84, 40, 12); conc(d, 112, 48, 12, 50); conc(d, 98, 98, 40, 12); ln(98, 84, 98, 98, C.ink, 1); ln(138, 84, 138, 98, C.ink, 1); d.el("rect", { x: 98, y: 83, width: 14, height: 15, fill: C.soft }, d.g()); d.el("rect", { x: 124, y: 83, width: 14, height: 15, fill: C.soft }, d.g()); cotaV(152, 96, 110, ""); };
  T.f5 = (d) => { const { C, path, arrow } = d, g = d.g(); d.el("rect", { x: 4, y: 46, width: 162, height: 50, fill: C.water }, g); path("M4 46Q24 42 44 46T84 46T124 46T166 46", C.blue, 1.6); path("M4 92L46 92Q58 126 92 122Q118 116 128 92L166 92V162H4Z", C.ink, 1.4, C.soil); conc(d, 77, 16, 16, 86); conc(d, 56, 100, 58, 13); arrow(14, 66, 58, 66, C.blue, 2.4); d.arcArrow(50, 98, 12, -Math.PI * 0.6, Math.PI * 0.75, C.red, false); };
  // --- Muros ---
  T.m1 = (d) => { // talud natural
    const { C, ln, txt } = d; soil(d, 6, 130, 188, 30); d.path("M18 130L92 82L166 130Z", C.ink, 1.5, C.soil); dots(60, 60, 96, 64, 32, (x, y) => d.el("circle", { cx: x, cy: y, r: 1.3, fill: C.mut }, d.g())); d.path("M44 130A26 26 0 0 0 39.8 116", C.red, 2); txt(56, 125, "φ", { c: C.red, w: 700, size: 15 }); txt(100, 34, "arena seca en reposo", { size: 12 }); txt(100, 50, "nunca se queda vertical", { size: 12 }); };
  T.m2 = (d) => { // muro ménsula y empujes
    const { C, ln, arrow, txt, cotaV, m } = d; d.el("rect", { x: 98, y: 22, width: 156, height: 126, fill: C.soil }, d.g()); ln(98, 22, 254, 22, C.ink, 1.4); soil(d, 6, 126, 74, 36); d.el("rect", { x: 6, y: 148, width: 248, height: 14, fill: C.soil }, d.g());
    conc(d, 84, 20, 14, 116); conc(d, 52, 134, 116, 14); d.path("M100 22L156 134L100 134Z", C.red, 1.4, C.redt); for (const y of [56, 82, 108, 130]) arrow(100 + (y - 22) / 2, y, 101, y, C.red, 1.5);
    cotaV(226, 22, 134, "H"); m(180, 104, "E", { c: C.red, w: 700, size: 17 }); txt(44, 72, "muro", { size: 12.5 }); txt(178, 48, "tierra", { size: 12.5 }); };
  // --- Mejorar el terreno ---
  T.t1 = (d) => { const { C, arrow, txt, ln } = d; soil(d, 6, 78, 208, 68); d.path("M24 78L54 40H166L196 78Z", C.ink, 1.5, C.hard); txt(110, 63, "peso de tierra", { size: 12, w: 700 }); for (let x = 46; x <= 174; x += 32) { ln(x, 80, x, 142, C.blue, 2.6, { "stroke-dasharray": "5 3" }); arrow(x + 9, 128, x + 9, 92, C.blue, 1.5); } d.el("rect", { x: 6, y: 146, width: 208, height: 16, fill: C.hard }, d.g()); txt(110, 24, "el agua sale por las mechas", { size: 12, c: C.blue, w: 700 }); };
  T.t2 = (d) => { const { C, txt } = d; soil(d, 6, 66, 208, 80); d.el("rect", { x: 6, y: 146, width: 208, height: 16, fill: C.hard }, d.g()); for (const x of [40, 87, 134, 181]) { d.el("rect", { x: x - 10, y: 66, width: 20, height: 80, fill: C.conc, stroke: C.ink, "stroke-width": 1.2 }, d.g()); for (let i = 0; i < 9; i++) d.el("circle", { cx: x + (i % 2 ? 4.5 : -4.5), cy: 72 + i * 8.6, r: 4, fill: C.soft, stroke: C.ink, "stroke-width": 0.8 }, d.g()); } conc(d, 16, 50, 188, 14); txt(110, 30, "columnas de grava", { size: 12.5, w: 700 }); };
  T.t3 = (d) => { // la maza cae cuatro veces y los granos se juntan; en bucle mientras se ve
    const { C, el, txt } = d, g = d.g(), svg = g.ownerSVGElement, xc = 143, y0 = 104, mw = 46, mh = 28, HU = [0, 17, 27, 33, 36], N = 4; if (svg._para) svg._para();
    const fondo = el("path", { fill: C.soil, stroke: "none" }, g), zona = el("ellipse", { cx: xc, rx: 64, fill: C.hard }, g), gr = [];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 22; c++) { const x = 13 + c * 12.6 + (r % 2 ? 5 : 0) + ((c * 7 + r * 3) % 5) - 2, p = 7 + r * 11.6 + ((c * 5 + r * 11) % 5) - 2, k = Math.abs(x - xc), w = k < mw / 2 + 2 ? 1 : Math.exp(-(((k - mw / 2 - 2) / 24) ** 2)); if (x < 278) gr.push({ p, w: w * Math.max(0, 1 - p / 104), e: el("circle", { cx: x, r: 3, fill: C.conc, stroke: C.mut, "stroke-width": 0.8 }, g) }); }
    const borde = el("path", { fill: "none", stroke: C.ink, "stroke-width": 1.6 }, g), cable = el("line", { x1: xc, x2: xc, y1: 0, stroke: C.ink, "stroke-width": 1.6 }, g), maza = el("rect", { x: xc - mw / 2, width: mw, height: mh, fill: C.steel, stroke: C.ink, "stroke-width": 1.4 }, g), polvo = el("path", { fill: "none", stroke: C.red, "stroke-width": 2, "stroke-linecap": "round" }, g), cuenta = txt(14, 22, "", { a: "start", w: 700, size: 14 }), nota = txt(272, 22, "", { a: "end", size: 12.5, c: C.mut });
    // h: hundimiento; y: base de la maza; n: golpes dados; p: 0-1, fuerza del golpe que se acaba de dar
    const pinta = (h, y, n, p) => {
      const a = xc - mw / 2 - 2, b = xc + mw / 2 + 2, D = `M6 ${y0}H${a - 8}Q${a} ${y0} ${a} ${y0 + Math.min(8, h)}V${y0 + h}H${b}V${y0 + Math.min(8, h)}Q${b} ${y0} ${b + 8} ${y0}H280`;
      fondo.setAttribute("d", D + "V212H6Z"); borde.setAttribute("d", D); zona.setAttribute("cy", y0 + h + 34); zona.setAttribute("ry", 34); zona.setAttribute("opacity", (h / 36) * 0.9); for (const q of gr) q.e.setAttribute("cy", y0 + q.p + h * q.w);
      maza.setAttribute("y", y - mh); cable.setAttribute("y2", y - mh); polvo.setAttribute("opacity", p); polvo.setAttribute("d", `M${a - 8} ${y0 - 6}l-12 -9M${a - 12} ${y0 - 2}h-15M${b + 8} ${y0 - 6}l12 -9M${b + 12} ${y0 - 2}h15`); cuenta.textContent = n ? "Golpe " + n + " de " + N : "Suelo suelto"; nota.textContent = n === N ? "granos más juntos" : "";
    };
    const ARR = 58, CAE = 0.5, HUN = 0.12, QUI = 0.5, SUB = 0.8, C1 = CAE + HUN + QUI + SUB, INI = 0.7, FIN = 2.2, TOT = INI + N * C1 + FIN;
    const en = (t) => { t -= INI; if (t < 0) return pinta(0, ARR, 0, 0); const i = Math.floor(t / C1); if (i >= N) return pinta(HU[N], ARR, N, 0); let q = t - i * C1; const a = HU[i], b = HU[i + 1];
      if (q < CAE) return pinta(a, ARR + (y0 + a - ARR) * (q / CAE) ** 2, i, 0); q -= CAE; if (q < HUN) { const h = a + (b - a) * (q / HUN); return pinta(h, y0 + h, i + 1, 1); } q -= HUN; if (q < QUI) return pinta(b, y0 + b, i + 1, Math.max(0, 1 - q / 0.35)); q = (q - QUI) / SUB; pinta(b, y0 + b + (ARR - y0 - b) * (q * q * (3 - 2 * q)), i + 1, 0); };
    const bt = document.getElementById("maza-b"), quieto = matchMedia("(prefers-reduced-motion:reduce)").matches; let t = svg._t || 0, ant = 0, raf = 0, ve = false, par = svg._par ?? quieto;
    const paso = (ms) => { if (ant) t = (t + Math.min(0.1, (ms - ant) / 1000)) % TOT; ant = ms; svg._t = t; en(t); raf = requestAnimationFrame(paso); };
    const marcha = () => { cancelAnimationFrame(raf); ant = 0; if (ve && !par) raf = requestAnimationFrame(paso); if (bt) bt.textContent = par ? "Ver en movimiento" : "Pausar"; };
    const io = new IntersectionObserver((e) => { ve = e[e.length - 1].isIntersecting; marcha(); }); io.observe(svg); if (bt) bt.onclick = () => { par = svg._par = !par; marcha(); }; svg._para = () => { cancelAnimationFrame(raf); io.disconnect(); };
    en(par && !t ? TOT - 1 : t); marcha();
  };
  T.t4 = (d) => { // jet grouting
    const { C, txt, ln, arrow, path, el } = d; soil(d, 6, 56, 208, 106); el("path", { d: "M44 72Q54 78 48 90Q56 100 47 112Q56 124 48 136Q54 146 46 152H84Q92 144 84 134Q92 122 84 110Q92 100 85 90Q92 80 86 72Z", fill: C.conc, stroke: C.ink, "stroke-width": 1.4 }, d.g());
    el("path", { d: "M134 116Q142 122 136 130Q144 140 135 152H176Q168 142 176 130Q170 122 176 116Z", fill: C.conc, stroke: C.ink, "stroke-width": 1.4 }, d.g()); ln(155, 24, 155, 118, C.steel, 5); for (const s of [-1, 1]) for (const y of [106, 112]) arrow(155 + s * 4, y, 155 + s * 26, y - 1, C.blue, 1.8); arrow(172, 52, 172, 28, C.mut, 1.8); txt(66, 46, "terminada", { size: 12.5 }); txt(146, 18, "cemento a presión", { size: 12.5, w: 700, c: C.blue });
  };
  // --- Nuestro puente ---
  T.n1 = (d) => {
    const { C, ln, arrow, txt } = d, X = (x) => 118 + x * 2.7, Y = (y) => 104 - y * 2.7; soil(d, 6, 118, 414, 70); for (let i = 1; i <= 9; i++) ln(X(16.5), Y(24.5), X(9 + 9 * i), Y(0), C.mut, 0.9);
    conc(d, X(-21.5) - 26, 116, 52, 40); conc(d, X(0.5) - 17, 122, 34, 14); ln(X(-21.5), Y(-4), X(0.5), Y(-6.5), C.co, 4); ln(X(0.5), Y(-6.5), X(16.5), Y(24.5), C.ink, 5); ln(X(16.5), Y(24.5), X(-21.5), Y(-4), C.tr, 3.4); ln(X(0), Y(0), X(102), Y(0), C.ink, 4);
    arrow(X(-21.5) - 14, 114, X(-21.5) - 14, 74, C.tr, 2.8); txt(X(-21.5) - 14, 66, "55 MN", { c: C.tr, w: 700, size: 13 }); txt(X(-21.5), 172, "estribo contrapeso", { size: 12 }); arrow(X(0.5) + 28, 112, X(0.5) + 28, 152, C.co, 2.8); txt(X(0.5) + 36, 150, "77 MN", { c: C.co, w: 700, size: 13, a: "start" }); txt(X(0.5) + 36, 134, "zapatas del pilono", { size: 12, a: "start" }); arrow(X(102), 140, X(102), 110, C.steel, 2); txt(X(102) - 4, 156, "1,7 MN", { size: 12, w: 700, c: C.steel });
  };
  // --- Tensión efectiva ---
  T.s6 = (d) => { // granos apretados, y con agua que ayuda a sostener
    const { C, arrow, txt, el } = d;
    [["seco", 0], ["con agua", 1]].forEach(([n, w], i) => { const x = 8 + i * 126; txt(x + 56, 16, n, { w: 700, size: 13 }); if (w) el("rect", { x, y: 48, width: 112, height: 86, fill: C.water }, d.g()); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) el("circle", { cx: x + 16 + c * 27, cy: 62 + r * 28, r: 13.4, fill: C.conc, stroke: C.ink, "stroke-width": 1 }, d.g()); el("rect", { x, y: 48, width: 112, height: 86, fill: "none", stroke: C.ink, "stroke-width": 1.5 }, d.g()); arrow(x + 56, 24, x + 56, 45, C.red, 2.4); if (w) for (const q of [28, 84]) arrow(x + q, 122, x + q, 92, C.blue, 2.2); txt(x + 56, 152, w ? "el agua sostiene parte" : "todo lo soportan los granos", { size: 10.5, c: w ? C.blue : C.mut, w: w ? 700 : 400 }); });
  };
  // --- Grúas ---
  const lat = (d, x1, y1, x2, y2, w, n) => { // celosía entre dos puntos
    const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2, P = (t, s) => [x1 + (x2 - x1) * t + s * nx, y1 + (y2 - y1) * t + s * ny]; for (const s of [-1, 1]) d.ln(...P(0, s), ...P(1, s), d.C.steel, 2.2); let D = "M" + P(0, 1).join(" "); for (let i = 1; i <= n; i++) D += "L" + P(i / n, i % 2 ? -1 : 1).join(" "); d.path(D, d.C.steel, 1.2);
  };
  T.g1 = (d) => { // partes
    const { C, ln, txt } = d; soil(d, 6, 178, 508, 30); conc(d, 88, 180, 64, 16); lat(d, 120, 178, 120, 62, 14, 12); lat(d, 128, 56, 470, 56, 12, 40); ln(112, 58, 34, 58, C.steel, 4.5); conc(d, 30, 60, 22, 26); d.el("rect", { x: 110, y: 48, width: 20, height: 16, fill: C.steel }, d.g()); d.el("rect", { x: 130, y: 66, width: 17, height: 20, fill: C.soft, stroke: C.steel, "stroke-width": 1.6 }, d.g());
    d.el("rect", { x: 352, y: 62, width: 16, height: 6, fill: C.red }, d.g()); ln(360, 68, 360, 122, C.ink, 1.2); d.el("rect", { x: 347, y: 122, width: 26, height: 20, fill: C.red }, d.g());
    txt(300, 40, "pluma", { w: 700, size: 13.5 }); txt(62, 46, "contrapluma", { w: 700, size: 13.5 }); txt(41, 102, "lastre", { w: 700, size: 13.5 }); txt(152, 82, "cabina", { a: "start", size: 12.5 }); txt(136, 134, "mástil o torre", { a: "start", w: 700, size: 13.5 }); txt(374, 80, "carro", { a: "start", size: 12.5 }); txt(380, 137, "carga", { a: "start", size: 12.5 }); txt(166, 194, "zapata", { a: "start", w: 700, size: 13.5 }); txt(150, 28, "corona de giro", { size: 12.5 });
  };
  T.g2 = (d) => { // balanza
    const { C, ln, arrow, txt, path } = d; path("M110 118L96 150H124Z", C.ink, 1.6, C.conc); ln(24, 116, 214, 116, C.ink, 4); d.el("rect", { x: 26, y: 82, width: 34, height: 32, fill: C.conc, stroke: C.ink, "stroke-width": 1.4 }, d.g()); d.el("rect", { x: 194, y: 98, width: 16, height: 16, fill: C.red }, d.g()); txt(43, 72, "11 t, cerca", { size: 12.5, w: 700 }); txt(190, 88, "1,3 t, lejos", { size: 12.5, w: 700, c: C.red }); d.cotaH(43, 110, 134, "11 m"); d.cotaH(110, 202, 134, "50 m");
  };
  T.g3 = (d) => { // pluma: cordones
    const { C, ln, arrow, txt, sym } = d; ln(30, 34, 30, 118, C.ink, 3); lat(d, 30, 64, 236, 64, 30, 14); ln(30, 49, 236, 49, C.tr, 3.4); ln(30, 79, 236, 79, C.co, 3.4); arrow(226, 84, 226, 116, C.tr, 2.4); txt(130, 40, "arriba, tracción", { c: C.tr, w: 700, size: 12.5 }); txt(120, 98, "abajo, compresión", { c: C.co, w: 700, size: 12.5 }); d.path("M30 126L30 162Q110 132 236 126Z", C.co, 1.4, C.cot); sym("M", false, 56, 141, 0.5); txt(226, 146, "M", { size: 14, c: C.co, w: 700 });
  };
  T.g4 = (d) => { // sección del mástil: cuatro cordones
    const { C, ln, txt, arrow } = d; const a = 40, b = 120, y = 40, z = 120; d.path(`M${a} ${y}H${b}V${z}H${a}Z`, C.steel, 1.4, "none", { "stroke-dasharray": "5 4" }); for (const [x, w, c] of [[a, y, C.tr], [a, z, C.tr], [b, y, C.co], [b, z, C.co]]) d.el("rect", { x: x - 8, y: w - 8, width: 16, height: 16, fill: c }, d.g()); txt(a - 2, 24, "+225", { c: C.tr, w: 700, size: 13 }); txt(b + 4, 24, "−387", { c: C.co, w: 700, size: 13 }); d.cotaH(a, b, 146, "1,08 m"); txt(80, 84, "kN en cada", { size: 11, c: C.mut }); txt(80, 97, "cordón", { size: 11, c: C.mut });
  };
  T.g5 = (d) => { // veleta, en planta
    const { C, ln, arrow, txt } = d; for (const y of [44, 84, 124]) arrow(8, y, 52, y, C.mut, 2); txt(30, 24, "viento", { size: 12.5, c: C.mut }); lat(d, 112, 84, 240, 84, 9, 16); ln(112, 84, 82, 84, C.steel, 5); conc(d, 74, 74, 12, 20); d.el("rect", { x: 104, y: 76, width: 16, height: 16, fill: C.ink }, d.g()); d.path("M112 84L226 30", C.mut, 1.2, "none", { "stroke-dasharray": "4 4" }); d.arcArrow(112, 84, 74, -0.44, -0.06, C.red, false); txt(170, 116, "gira sola hasta quedar", { size: 12 }); txt(170, 131, "a favor del viento", { size: 12 });
  };
  T.g6 = (d) => { const { C, ln } = d; soil(d, 4, 140, 162, 22); lat(d, 58, 140, 58, 44, 11, 11); lat(d, 58, 38, 158, 38, 9, 14); ln(58, 40, 20, 40, C.steel, 4); conc(d, 16, 42, 14, 18); conc(d, 38, 141, 40, 12); ln(130, 43, 130, 88, C.ink, 1.1); d.el("rect", { x: 122, y: 88, width: 16, height: 12, fill: C.red }, d.g()); };
  T.g7 = (d) => { const { C, ln, arrow } = d; soil(d, 4, 140, 162, 22); d.el("rect", { x: 40, y: 104, width: 84, height: 18, fill: C.steel }, d.g()); d.el("rect", { x: 108, y: 88, width: 22, height: 26, fill: C.soft, stroke: C.steel, "stroke-width": 1.8 }, d.g()); ln(62, 102, 134, 22, C.steel, 6); ln(134, 22, 134, 62, C.ink, 1.1); d.el("rect", { x: 126, y: 62, width: 16, height: 12, fill: C.red }, d.g()); for (const x of [30, 136]) { ln(x, 114, x, 134, C.steel, 4); conc(d, x - 13, 134, 26, 6); } ln(30, 114, 136, 114, C.steel, 3); for (const x of [58, 78, 108]) d.el("circle", { cx: x, cy: 127, r: 8, fill: C.ink }, d.g()); };
  T.g8 = (d) => { const { C, ln } = d; soil(d, 4, 140, 162, 22); lat(d, 14, 46, 156, 46, 12, 16); for (const x of [34, 136]) { ln(x - 8, 138, x, 52, C.steel, 3); ln(x + 8, 138, x, 52, C.steel, 3); ln(x - 12, 138, x + 12, 138, C.ink, 3); } d.el("rect", { x: 80, y: 53, width: 14, height: 6, fill: C.red }, d.g()); ln(87, 59, 87, 94, C.ink, 1.1); d.el("rect", { x: 70, y: 94, width: 34, height: 14, fill: C.red }, d.g()); };
  // --- Celosías y arriostramientos ---
  const hinge = (d, x, y, r = 4.5) => d.el("circle", { cx: x, cy: y, r, fill: d.C.soft, stroke: d.C.ink, "stroke-width": 1.8 }, d.g());
  T.b1 = (d) => { // cuadrado y triángulo
    const { C, ln, txt, arrow } = d; const poly = (ps, c = C.ink, w = 4) => ps.forEach((p, i) => { const q = ps[(i + 1) % ps.length]; ln(...p, ...q, c, w); });
    d.path("M44 128V58H114V128Z", C.mut, 1.1, "none", { "stroke-dasharray": "4 4" }); const a = [[44, 128], [76, 66], [146, 66], [114, 128]]; poly(a); a.forEach((p) => hinge(d, ...p)); arrow(16, 66, 64, 66, C.red, 2.6); txt(88, 22, "cuadrado", { w: 700, size: 13.5 }); txt(88, 150, "se deforma", { size: 12.5, c: C.red, w: 700 });
    const b = [[226, 128], [226, 58], [296, 58], [296, 128]]; ln(226, 128, 296, 58, C.tr, 4); poly(b); b.forEach((p) => hinge(d, ...p)); arrow(176, 58, 215, 58, C.red, 2.6); txt(261, 22, "con diagonal", { w: 700, size: 13.5 }); txt(261, 150, "dos triángulos: estable", { size: 12.5 });
    const t = [[376, 128], [418, 58], [460, 128]]; poly(t); t.forEach((p) => hinge(d, ...p)); arrow(364, 58, 406, 58, C.red, 2.6); txt(418, 22, "triángulo", { w: 700, size: 13.5 }); txt(418, 150, "no cambia de forma", { size: 12.5 });
  };
  T.b2 = (d) => { // estantería
    const { C, ln, txt } = d; for (const [x, s, n] of [[24, 26, "inestable"], [136, 0, "firme"]]) { const P = (u, v) => [x + u * 66 + s * v, 136 - v * 96]; for (const u of [0, 1]) ln(...P(u, 0), ...P(u, 1), C.steel, 3.4); if (!s) { ln(...P(0, 0), ...P(1, 1), C.tr, 1.8); ln(...P(1, 0), ...P(0, 1), C.tr, 1.8); } for (const v of [0.04, 0.36, 0.68, 1]) ln(...P(0, v), ...P(1, v), C.ink, 4); ln(x - 10, 138, x + 84, 138, C.mut, 1.2); txt(x + 34 + s * 0.4, 158, n, { size: 12.5, w: 700 }); } txt(56, 22, "sin cruz", { size: 12.5 }); txt(169, 22, "con cruz detrás", { size: 12.5 });
  };
  T.b12 = (d) => { // la pared, apoyada arriba en el marco y abajo en el suelo
    const { C, ln, txt, arrow } = d, L = (y, a, b, c) => { txt(150, y, a, { a: "start", w: 700, size: 13, c }); ["se transmite", b].forEach((t, i) => txt(150, y + 17 * (i + 1), t, { a: "start", size: 12.5 })); };
    ln(20, 176, 330, 176, C.ink, 1.6); ln(124, 40, 306, 40, C.steel, 5); ln(306, 40, 306, 176, C.steel, 5);
    d.path("M112 38H124V107H112Z", C.red, 1.6, C.redt); d.path("M112 107H124V176H112Z", C.mut, 1.6, C.soft); ln(100, 107, 140, 107, C.ink, 1.2);
    for (let i = 0; i < 6; i++) arrow(66, 50 + i * 23, 106, 50 + i * 23, i < 3 ? C.red : C.mut, 2); txt(86, 24, "viento", { size: 12.5 });
    arrow(130, 26, 178, 26, C.red, 3); txt(186, 30, "carga sobre la viga", { a: "start", size: 12.5, c: C.red, w: 700 }); arrow(74, 188, 122, 188, C.mut, 3); txt(130, 193, "empuje en la cimentación", { a: "start", size: 12.5, w: 700 });
    for (const [a, b] of [[40, 105], [109, 174]]) { ln(46, a, 46, b, C.mut, 1.2); ln(42, a, 50, a, C.mut, 1.2); ln(42, b, 50, b, C.mut, 1.2); txt(22, (a + b) / 2 + 4, "2,5 m", { size: 12 }); }
    L(61, "mitad de arriba", "al marco", C.red); L(129, "mitad de abajo", "a la cimentación");
  };
  T.b14 = (d) => { // la misma fuerza y la misma altura (10 kN y 5 m) con tres ángulos
    const { C, ln, txt, arrow } = d, e = 10.5, y0 = 88, h = 5 * e; let x = 44;
    for (const g of [20, 45, 70]) {
      const a = (g * Math.PI) / 180, b = h / Math.tan(a), N = 10 / Math.cos(a), l = 5 / Math.sin(a), bien = g === 45, m = x + b / 2, r = Math.min(24, b * 0.7);
      arrow(x - 38, y0 - h, x - 7, y0 - h, C.red, 2.6); txt(x - 24, y0 - h - 10, "10 kN", { size: 12, c: C.red, w: 700 });
      ln(x, y0, x + b, y0 - h, C.tr, 1.5 + N / 9); for (const [p, q] of [[[x, y0], [x, y0 - h]], [[x + b, y0], [x + b, y0 - h]], [[x, y0 - h], [x + b, y0 - h]]]) ln(...p, ...q, C.steel, 4.5);
      ln(x - 12, y0 + 3, x + b + 12, y0 + 3, C.ink, 1.4); d.path(`M${x + r} ${y0}A${r} ${r} 0 0 0 ${x + r * Math.cos(a)} ${y0 - r * Math.sin(a)}`, C.ink, 1.3, "none");
      txt(m, y0 + 24, g + "°", { w: 700, size: 16 }); txt(m, y0 + 43, N.toFixed(1).replace(".", ",") + " kN", { size: 13, w: 700, c: g === 70 ? C.red : C.ink }); txt(m, y0 + 60, l.toFixed(1).replace(".", ",") + " m", { size: 13, w: 700, c: g === 20 ? C.red : C.ink }); txt(m, y0 + 78, bien ? "equilibrio" : g < 45 ? "más longitud" : "más axil", { size: 12.5 });
      x += b + 62;
    }
  };
  T.b13 = (d) => { // la misma pared, de plano: una tabla sobre dos apoyos
    const { C, ln, txt, arrow } = d; for (let i = 0; i < 6; i++) arrow(38 + i * 32.8, 44, 38 + i * 32.8, 80, i < 3 ? C.mut : C.red, 2); txt(120, 30, "carga repartida, 100 %", { size: 12.5 });
    d.path("M24 84H120V95H24Z", C.mut, 1.6, C.soft); d.path("M120 84H216V95H120Z", C.red, 1.6, C.redt); for (const x of [30, 210]) d.path(`M${x} 96L${x - 10} 114H${x + 10}Z`, C.ink, 1.5, C.conc);
    txt(34, 136, "50 %", { w: 700, size: 14 }); txt(206, 136, "50 %", { w: 700, size: 14, c: C.red }); txt(34, 154, "suelo", { size: 12.5 }); txt(206, 154, "viga", { size: 12.5 });
  };
  // puerta de tablas: sin diagonal se descuelga; con ella, comprimida (madera) o traccionada (cable)
  const puerta = (modo) => (d) => {
    const { C, ln, txt, arrow, sym } = d, x0 = 46, x1 = 136, y0 = 22, y1 = 132, cae = modo ? 0 : 13, Y = (x, y) => y + (cae * (x - x0)) / (x1 - x0), cuad = (a, b, c, e, st, w, f) => d.path(`M${a} ${Y(a, c)}L${b} ${Y(b, c)}L${b} ${Y(b, e)}L${a} ${Y(a, e)}Z`, st, w, f);
    ln(14, 146, 172, 146, C.ink, 1.6); d.el("rect", { x: 24, y: 10, width: 13, height: 136, fill: C.conc, stroke: C.ink, "stroke-width": 1.3 }, d.g());
    for (let k = 0; k < 5; k++) cuad(x0 + k * 18, x0 + (k + 1) * 18, y0, y1, C.mut, 1, C.soil); for (const y of [34, 109]) cuad(x0, x1, y, y + 11, C.ink, 1.3, C.conc);
    if (modo === "madera") d.path(`M50 109L119 45H133L64 109Z`, C.co, 1.8, C.cot); if (modo === "cable") { ln(50, 40, 132, 114, C.tr, 3); for (const [x, y] of [[50, 40], [132, 114]]) d.el("circle", { cx: x, cy: y, r: 3.5, fill: C.tr }, d.g()); }
    for (const y of [35, 110]) d.el("rect", { x: 33, y, width: 19, height: 9, fill: C.ink }, d.g()); d.el("circle", { cx: 128, cy: Y(128, 77), r: 3, fill: C.ink }, d.g());
    if (!modo) { d.path(`M${x0} ${y0}H${x1}V${y1}H${x0}Z`, C.mut, 1.2, "none"); arrow(91, 64, 91, 94, C.red, 2.6); txt(98, 82, "peso", { a: "start", c: C.red, w: 700, size: 13 }); arrow(152, 106, 152, 126, C.red, 2); txt(91, 163, "la esquina libre roza el suelo", { size: 11.5, c: C.red, w: 700 }); }
    else { const m = modo === "madera", q = d.group(m ? "translate(91 77) rotate(-43)" : "translate(104 66) rotate(42)"); sym("N", !m, 0, 0, 0.62); q(); txt(91, 163, m ? "madera: comprimida" : "cable: traccionado", { size: 12, c: m ? C.co : C.tr, w: 700 }); }
  };
  T.b3 = puerta(""); T.b10 = puerta("madera"); T.b11 = puerta("cable");
  const cel = (kind) => (d) => { // celosía calculada por la web: color y grosor según el axil
    const { C, ln, txt, arrow, sym } = d, r = window.Celosia.truss(kind), k = 43, x0 = 21, yb = 116, h = 56, X = (q) => x0 + q.x * k, Y = (q) => yb - q.y * h, vals = r.bars.filter((b) => Math.abs(b.a.y - b.b.y) > 0.5);
    for (const c of r.car) { const n = r.nud.find((q) => q.id === c.nudo); arrow(X(n), Y(n) - 30, X(n), Y(n) - 6, C.ink, 1.3); }
    for (const b of r.bars) { const z = Math.abs(b.N) < 0.05; ln(X(b.a), Y(b.a), X(b.b), Y(b.b), z ? C.mut : b.N > 0 ? C.tr : C.co, z ? 1.2 : 1.8 + Math.abs(b.N) * 0.95, z ? { "stroke-dasharray": "3 4" } : {}); }
    for (const n of r.nud) d.el("circle", { cx: X(n), cy: Y(n), r: 2.8, fill: C.soft, stroke: C.ink, "stroke-width": 1.2 }, d.g());
    d.path(`M${x0} ${yb + 3}l-7 11h14Z`, C.ink, 1.4); d.path(`M${x0 + 6 * k} ${yb + 3}l-7 11h14Z`, C.ink, 1.4); ln(x0 + 6 * k - 9, yb + 18, x0 + 6 * k + 9, yb + 18, C.ink, 1.2);
  };
  T.b4 = cel("pratt"); T.b5 = cel("howe"); T.b6 = cel("warren");
  // Sólido libre: mismas flechas que en la nave (nave.js). En cada corte, el arco del flector pegado a la sección, el cortante a lo ancho y el axil
  const libre = (d) => {
    const { C } = d, MA = "light-dark(#a65a00,#f0a040)", G = 13, trazo = (D, c, w, e) => d.el("path", { d: D, stroke: c, "stroke-width": w, fill: "none", ...e }, d.g()), fl = (a, b, c, w = 2.6) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], h = 9 + w * 0.5; trazo(`M${a[0]} ${a[1]}L${b[0] - u[0] * h * 0.7} ${b[1] - u[1] * h * 0.7}`, c, w); trazo(`M${b[0]} ${b[1]}L${b[0] - u[0] * h - u[1] * h * 0.5} ${b[1] - u[1] * h + u[0] * h * 0.5}L${b[0] - u[0] * h + u[1] * h * 0.5} ${b[1] - u[1] * h - u[0] * h * 0.5}Z`, "none", 0, { fill: c }); };
    const at = (p, n, a, b) => [p[0] + n[0] * a - n[1] * b, p[1] + n[1] * a + n[0] * b]; // a: hacia fuera de la sección; b: a lo ancho
    return { MA, G, fl, trazo, at,
      barra: (l) => { const D = "M" + l.map((q) => q.join(" ")).join("L"); trazo(D, C.ink, G + 3, { "stroke-linejoin": "round" }); trazo(D, "#8b9099", G, { "stroke-linejoin": "round" }); },
      M: (p, n, anti) => { const k = anti ? -1 : 1, A = at(p, n, -4, -23 * k), B = at(p, n, -4, 23 * k), Q = at(p, n, 24, 0), t = [B[0] - Q[0], B[1] - Q[1]], h = Math.hypot(...t), a = [t[0] / h, t[1] / h]; trazo(`M${A.join(" ")}Q${Q.join(" ")} ${B[0] - a[0] * 8} ${B[1] - a[1] * 8}`, MA, 2.4); trazo(`M${B.join(" ")}L${B[0] - a[0] * 12 - a[1] * 5.5} ${B[1] - a[1] * 12 + a[0] * 5.5}L${B[0] - a[0] * 12 + a[1] * 5.5} ${B[1] - a[1] * 12 - a[0] * 5.5}Z`, "none", 0, { fill: MA }); },
      T: (p, n, k, a = 20) => fl(at(p, n, a, -23 * k), at(p, n, a, 23 * k), C.ink), N: (p, n, sale, a = 23, L = 40) => (sale ? fl(at(p, n, a, 0), at(p, n, a + L, 0), C.tr, 3) : fl(at(p, n, a + L, 0), at(p, n, a, 0), C.co, 3)),
      cota: (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [-(b[1] - a[1]) / l * 5, (b[0] - a[0]) / l * 5]; for (const [p, q] of [[a, b], ...[a, b].map((e) => [[e[0] - m[0], e[1] - m[1]], [e[0] + m[0], e[1] + m[1]]])]) trazo(`M${p.join(" ")}L${q.join(" ")}`, C.mut, 1.3); },
      O: (p, x, y) => { d.el("circle", { cx: p[0], cy: p[1], r: 4, fill: "#e0a100", stroke: C.ink, "stroke-width": 1.4 }, d.g()); d.txt(x, y, "O", { w: 700, size: 13 }); }, t: (x, y, s, c, o) => d.txt(x, y, s, { w: 700, size: 13, c: c || C.ink, ...o }) };
  };
  T.q1 = (d) => { // las dos caras de un corte
    const { C } = d, q = libre(d), y = 92, a = [150, y], b = [330, y], D = [1, 0], I = [-1, 0];
    q.barra([[34, y], a]); q.barra([b, [446, y]]); q.fl([70, 34], [70, y - 10], C.mut, 2.4); q.fl([34, 150], [34, y + 11], C.mut, 2.4); q.fl([400, 34], [400, y - 10], C.mut, 2.4); q.fl([446, 150], [446, y + 11], C.mut, 2.4);
    q.M(a, D, true); q.T(a, D, 1); q.N(a, D, true, 23, 34); q.M(b, I, false); q.T(b, I, 1); q.N(b, I, true, 23, 34);
    q.t(150, 56, "M", q.MA); q.t(172, 134, "T"); q.t(200, 80, "N", C.tr); q.t(330, 56, "M", q.MA); q.t(308, 62, "T"); q.t(280, 80, "N", C.tr); q.t(92, 176, "una parte", C.mut); q.t(388, 176, "la otra parte", C.mut); q.t(110, 30, "cargas", C.mut); q.t(66, 154, "apoyo", C.mut); q.t(414, 154, "apoyo", C.mut);
  };
  T.q2 = (d) => { // la ménsula entera
    const { C } = d, q = libre(d), y = 90, x0 = 34, L = 208; for (let i = 0; i < 9; i++) q.trazo(`M${x0} ${y - 32 + i * 8}l-8 8`, C.mut, 1.2); q.trazo(`M${x0} ${y - 34}V${y + 34}`, C.ink, 2.4);
    q.trazo(`M${x0} ${y}H${x0 + L}`, C.ink, q.G + 3); q.trazo(`M${x0} ${y}H${x0 + L}`, "#8b9099", q.G); q.fl([x0 + L - 2, 30], [x0 + L - 2, y - 9], C.mut, 2.6); q.t(x0 + L - 16, 42, "P", C.mut); q.trazo(`M${x0 + L / 4} ${y - 34}V${y + 26}`, C.ink, 1.6, { "stroke-dasharray": "5 4" }); q.t(x0 + L / 4 + 2, y - 42, "corte");
    q.cota([x0, 134], [x0 + L / 4, 134]); q.cota([x0 + L / 4, 134], [x0 + L, 134]); q.t(x0 + L / 8, 154, "L/4", C.mut); q.t(x0 + L * 0.62, 154, "3L/4", C.mut);
  };
  T.q3 = (d) => { // la parte derecha
    const { C } = d, q = libre(d), y = 90, a = [96, y], e = [252, y], I = [-1, 0]; q.barra([a, e]); q.fl([250, 30], [250, y - 9], C.mut, 2.6); q.t(236, 42, "P", C.mut); q.M(a, I, true); q.T(a, I, 1); q.t(76, 58, "T = P"); q.t(46, 131, "M = 3PL/4", q.MA); q.cota([a[0], 134], [250, 134]); q.t(174, 154, "3L/4", C.mut); q.O(a, 108, 74);
  };
  T.q4 = (d) => { // la parte izquierda, para comprobar
    const { C } = d, q = libre(d), y = 90, a = [112, y], b = [182, y], D = [1, 0], I = [-1, 0]; q.barra([a, b]); q.M(a, I, true); q.T(a, I, 1); q.M(b, D, false); q.T(b, D, 1); q.t(84, 58, "P"); q.t(72, 130, "PL", q.MA); q.t(214, 130, "T = P"); q.t(198, 54, "M = 3PL/4", q.MA); q.cota([a[0], 150], [b[0], 150]); q.t(147, 170, "L/4", C.mut); q.t(44, 88, "pared", C.mut);
  };
  T.q5 = (d) => { // esquina de la nave, con los valores de la figura interactiva
    const { C } = d, q = libre(d), o = [118, 122], a = [118, 238], u = [0.9806, -0.1961], b = [o[0] + u[0] * 127, o[1] + u[1] * 127], w = (t, h) => [o[0] + u[0] * t + u[1] * h, o[1] + u[1] * t - u[0] * h]; q.barra([a, o, b]);
    q.trazo(`M${w(12, 28).join(" ")}L${w(112, 28).join(" ")}`, C.mut, 1.4); for (let i = 0; i < 5; i++) { const p = w(20 + i * 21, 28); q.fl(p, [p[0], p[1] + 19], C.mut, 1.3); } q.t(166, 44, "nieve y cubierta", C.mut); q.t(158, 60, "12,1 kN", C.mut);
    q.M(a, [0, 1], true); q.T(a, [0, 1], -1); q.N(a, [0, 1], false); q.t(54, 280, "M 92,1 kN·m", q.MA); q.t(172, 280, "T 22,8 kN"); q.t(118, 318, "N 57,0 kN", C.co); q.M(b, u, false); q.T(b, u, 1); q.N(b, u, false); q.t(256, 58, "M 38,8 kN·m", q.MA); q.t(300, 134, "T 39,6 kN"); q.t(318, 72, "N 31,2 kN", C.co);
    q.cota([84, o[1]], [84, a[1]]); q.t(54, 184, "1,97 m", C.mut); q.cota(w(4, -46), w(127, -46)); q.t(200, 174, "2,16 m", C.mut);
    q.trazo(`M${o[0] + 8} ${o[1]}H236`, C.ink, 1.4, { "stroke-dasharray": "5 4" }); q.trazo(`M${o[0] + 92} ${o[1]}A92 92 0 0 0 ${w(92, 0).map((v) => v.toFixed(1)).join(" ")}`, C.ink, 1.6); q.t(188, 139, "α = 11,3°"); q.O(o, 102, 108);
  };
  T.q7 = (d) => { // componentes del axil y del cortante en el corte del dintel
    const { C } = d, q = libre(d), s = 0.1961, k = 0.9806, L = 150, a = [178, 62], b = [a[0] - L * k, a[1] + L * s], e = [a[0], b[1]], f = [308, 34], g = [f[0] + L * s, f[1] + L * k], h = [f[0], g[1]], arco = (p, r, A, B) => q.trazo(`M${p[0] + r * Math.cos(A)} ${p[1] + r * Math.sin(A)}A${r} ${r} 0 0 0 ${p[0] + r * Math.cos(B)} ${p[1] + r * Math.sin(B)}`, C.ink, 1.4), al = Math.asin(s), pt = { "stroke-dasharray": "5 4" };
    const comp = (p, r, c) => { q.fl(p, r, c, 1.8); }; comp(a, e, C.co); comp(e, b, C.co); comp(f, h, C.ink); comp(h, g, C.ink); q.fl(a, b, C.co, 3.4); q.fl(f, g, C.ink, 3.4); arco(b, 74, 0, -al); arco(f, 74, Math.PI / 2, Math.PI / 2 - al);
    q.t(90, 62, "N 31,2 kN", C.co); q.t(100, 113, "N·cos α = 30,6", C.co); q.t(186, 82, "N·sen α = 6,1", C.co, { a: "start" }); q.t(b[0] + 92, 88.5, "α"); q.t(338, 104, "T 39,6 kN", null, { a: "start" }); q.t(299, 144, "T·cos α = 38,8", null, { a: "end" }); q.t(322, 202, "T·sen α = 7,8"); q.t(f[0] + 9, 126, "α", null, { size: 12 });
  };
  // Tramo inferior de un pilar, de 2 m, con el pie articulado (q6) o empotrado (q8): misma escala y mismas cargas en la nave
  const pie = (emp) => (d) => {
    const { C } = d, q = libre(d), a = [168, 246], b = [168, 126], n = emp ? { H: "38,2", M: "18,8" } : { H: "22,8", M: "45,7" };
    q.trazo("M34 24V58", "#8b9099", 7); if (emp) q.trazo("M20 58H48V68H20Z", C.ink, 1.4, { fill: C.conc }); else q.trazo("M34 58L25 72H43Z", C.ink, 1.6, { fill: C.soft }); q.trazo(emp ? "M12 68H56" : "M12 72H56", C.ink, 1.6);
    q.barra([a, b]); if (emp) q.M(a, [0, 1], false); q.T(a, [0, 1], -1); q.N(a, [0, 1], false); q.M(b, [0, -1], emp); q.T(b, [0, -1], -1); q.N(b, [0, -1], false);
    q.t(168, 54, "N 57,0 kN", C.co); q.t(112, 102, "T " + n.H + " kN"); q.t(230, 102, "M " + n.M + " kN·m", q.MA); q.t(222, 288, "H " + n.H + " kN"); if (emp) q.t(98, 288, "M 95,2 kN·m", q.MA); q.t(168, 326, "V 57,0 kN", C.co); q.cota([128, 126], [128, 246]); q.t(94, 190, "d = 2 m", C.mut); q.O(a, 190, 236);
  };
  T.q6 = pie(false); T.q8 = pie(true);
  // Piezas de la nave: cada una en su grupo (data-p) y con su color, el mismo en el nombre, la flecha y la lista (web.css, --z-…)
  T.b15 = (d) => {
    const { C } = d, n = 3, Z = (p) => `var(--z-${p})`, P = (x, y, z) => [204 + x * 88 - y * 130, 350 - x * 24 - y * 30 - z * 120], R = (x, y) => P(x, y, 1 + 0.5 * (1 - Math.abs(y * 2 - 1))), D = (...q) => "M" + q.map((a) => a.map((v) => v.toFixed(1)).join(" ")).join("L");
    const G = (p) => d.el("g", { "data-p": p }, d.g()), l = (g, q, w, e) => d.el("path", { d: D(...q), stroke: Z(g.getAttribute("data-p")), "stroke-width": w, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", ...e }, g);
    const nombre = (g, x, y, t, a) => { const e = d.el("text", { x, y, "font-size": 16, "font-weight": 700, "text-anchor": a || "middle", "font-family": "Overpass,system-ui,sans-serif", fill: Z(g.getAttribute("data-p")), stroke: C.fig || "var(--fig)", "stroke-width": 4, "paint-order": "stroke" }, g); e.textContent = t; };
    const flecha = (g, a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [b[0] - u[0] * 9, b[1] - u[1] * 9]; l(g, [a, m], 2.4, { "stroke-linecap": "butt" }); d.el("path", { d: D(b, [m[0] - u[1] * 5, m[1] + u[0] * 5], [m[0] + u[1] * 5, m[1] - u[0] * 5]) + "Z", fill: Z(g.getAttribute("data-p")) }, g); };
    const su = G("suelo"); d.el("path", { d: D(P(-0.25, -0.14, 0), P(n + 0.25, -0.14, 0), P(n + 0.25, 1.14, 0), P(-0.25, 1.14, 0)) + "Z", fill: C.soil }, su);
    const po = G("portico"), al = G("alero"), co = G("correas"), v = 0.14; // lo del fondo, detrás de la cubierta
    for (let i = n; i >= 1; i--) l(po, [P(i, 1, 0), R(i, 1), R(i, 0.5)], 3.6); l(al, [R(0, 1), R(n + v, 1)], 3.4); l(co, [R(0, 0.75), R(n + v, 0.75)], 2.4);
    d.el("path", { d: D(R(0, 0), R(n + v, 0), R(n + v, 0.5), R(0, 0.5)) + "Z", fill: C.fig || "var(--fig)", "fill-opacity": 0.78 }, G("suelo"));
    const p2 = G("portico"); for (let i = n; i >= 1; i--) l(p2, [R(i, 0.5), R(i, 0), P(i, 0, 0)], i === n ? 5 : 4);
    const c2 = G("correas"); for (const y of [0.5, 0.25]) l(c2, [R(0, y), R(n + v, y)], 2.8); const a2 = G("alero"); l(a2, [R(0, 0), R(n + v, 0)], 5);
    const cu = G("cubierta"); l(cu, [R(0, 0), R(1, 0.5)], 4); l(cu, [R(1, 0), R(0, 0.5)], 4); const la = G("lateral"); l(la, [P(0, 0, 0), P(1, 0, 1)], 4); l(la, [P(1, 0, 0), P(0, 0, 1)], 4);
    const ti = G("tirante"); l(ti, [P(0, 0, 1), P(0, 1, 1)], 4); const pi = G("pilar"); for (const y of [0, 1]) l(pi, [P(0, y, 0), P(0, y, 1)], 9); const di = G("dintel"); l(di, [R(0, 0), R(0, 0.5), R(0, 1)], 9);
    const es = G("esquina"); for (const [y, s] of [[0, 1], [1, -1]]) l(es, [P(0, y, 0.8), R(0, y), R(0, y + s * 0.13)], 11, { "stroke-linecap": "butt", "stroke-linejoin": "round" });
    const r1 = R(1, 0.5), e1 = R(0, 1), m1 = R(0, 0.74), t1 = P(0, 0.62, 1), x1 = P(0.5, 0, 0.5), b1 = R(n + v, 0.25), a1 = R(n - 0.45, 0), f1 = R(n, 0.5);
    nombre(cu, r1[0] - 12, r1[1] - 50, "Cruces en la cubierta"); flecha(cu, [r1[0], r1[1] - 42], [r1[0], r1[1] - 5]);
    nombre(di, m1[0] - 18, m1[1] - 48, "Dintel"); flecha(di, [m1[0] - 14, m1[1] - 40], [m1[0] - 2, m1[1] - 8]);
    nombre(es, 5, e1[1] - 36, "Esquina", "start"); nombre(es, 5, e1[1] - 18, "rígida", "start"); flecha(es, [40, e1[1] - 11], [e1[0] - 7, e1[1] + 3]);
    const q1 = P(0, 1, 0.35); nombre(pi, 5, q1[1] + 5, "Pilar", "start"); flecha(pi, [45, q1[1]], [q1[0] - 6, q1[1]]);
    nombre(ti, t1[0], t1[1] + 56, "Tirante"); flecha(ti, [t1[0], t1[1] + 40], [t1[0], t1[1] + 4]);
    nombre(la, x1[0], 384, "Cruces laterales"); flecha(la, [x1[0], 369], [x1[0], x1[1] + 6]);
    nombre(a2, a1[0], a1[1] + 58, "Alero"); flecha(a2, [a1[0], a1[1] + 42], [a1[0], a1[1] + 5]);
    nombre(c2, b1[0] + 32, b1[1] - 30, "Correas"); flecha(c2, [b1[0] + 24, b1[1] - 23], [b1[0] + 4, b1[1] - 3]);
    nombre(p2, f1[0], f1[1] - 50, "Pórtico"); flecha(p2, [f1[0], f1[1] - 42], [f1[0], f1[1] - 6]);
  };
  T.b7 = (d) => { // nave en perspectiva
    const { C, ln, txt, arrow, path } = d, n = 5, P = (x, y, z) => [70 + x * 66 + y * 92, 236 - x * 9 - y * 30 - z * 78], L = (a, b, c, w, e) => ln(...P(...a), ...P(...b), c, w, e);
    path("M" + [P(-0.3, -0.12, 0), P(n + 0.3, -0.12, 0), P(n + 0.3, 1.12, 0), P(-0.3, 1.12, 0)].map((q) => q.join(" ")).join("L") + "Z", "none", 0, C.soil);
    const roof = (x, y) => [x, y, 1 + 0.5 * (1 - Math.abs(y * 2 - 1))], th = { op: 1 };
    for (let i = n; i >= 0; i--) { L([i, 1, 0], [i, 1, 1], C.steel, 2.4); }
    for (const x of [0, n - 1]) { L([x, 1, 0], [x + 1, 1, 1], C.tr, 1.6); L([x + 1, 1, 0], [x, 1, 1], C.tr, 1.6); }
    for (const y of [0, 0.25, 0.5, 0.75, 1]) L(roof(0, y), roof(n, y), C.mut, 1.1);
    for (const x of [0, n - 1]) for (const y of [0, 0.25, 0.5, 0.75]) { L(roof(x, y), roof(x + 1, y + 0.25), C.tr, 1.6); L(roof(x + 1, y), roof(x, y + 0.25), C.tr, 1.6); }
    for (let i = n; i >= 0; i--) { L([i, 0, 0], [i, 0, 1], C.steel, 4); L(roof(i, 0), roof(i, 0.5), C.steel, 3.4); L(roof(i, 0.5), roof(i, 1), C.steel, 3.4); }
    for (const x of [0, n - 1]) { L([x, 0, 0], [x + 1, 0, 1], C.tr, 2.6); L([x + 1, 0, 0], [x, 0, 1], C.tr, 2.6); }
    for (const [y, z] of [[0.2, 0.55], [0.5, 0.75], [0.8, 0.55]]) { const q = P(0, y, z); arrow(q[0] - 50, q[1] + 5, q[0] - 6, q[1] + 1, C.blue, 2.6); }
    txt(40, 100, "viento", { c: C.co, w: 700, size: 14 }); txt(250, 40, "cruces en la cubierta", { c: C.tr, w: 700, size: 13.5 }); txt(108, 262, "cruz lateral", { c: C.tr, w: 700, size: 13.5 }); txt(272, 250, "pórticos: resisten el viento de lado", { size: 12.5 }); 
  };
  T.b8 = (d) => { // pandeo: sujetar a media altura
    const { C, ln, txt, arrow, cotaV } = d; for (const [x, m] of [[52, 0], [176, 1]]) { ln(x - 16, 146, x + 16, 146, C.ink, 2.4); ln(x, 40, x, 146, C.mut, 1.1, { "stroke-dasharray": "4 4" }); if (m) { d.path(`M${x} 40Q${x + 24} 66 ${x} 93Q${x - 24} 120 ${x} 146`, C.ink, 4); ln(x, 93, x + 52, 93, C.tr, 3); ln(x + 52, 84, x + 52, 102, C.ink, 2); cotaV(x - 38, 93, 146, "L/2"); } else { d.path(`M${x} 40Q${x + 50} 93 ${x} 146`, C.ink, 4); cotaV(x - 30, 40, 146, "L"); } arrow(x, 14, x, 36, C.co, 2.8); txt(x + 14, 24, m ? "4 P" : "P", { a: "start", c: C.co, w: 700, size: 14 }); }
  };
  T.b9 = (d) => { // tipos
    const { C, ln, txt } = d; [["en cruz", "X"], ["una diagonal", "D"], ["en K", "K"]].forEach(([n, t], i) => { const x = 22 + i * 108, w = 74, y = 34, b = 118, xm = x + w / 2; if (t === "X") { ln(x, b, x + w, y, C.tr, 2); ln(x + w, b, x, y, C.tr, 2); } if (t === "D") ln(x, b, x + w, y, C.tr, 4); if (t === "K") { ln(x, b, xm, y, C.tr, 4); ln(xm, y, x + w, b, C.co, 4); } ln(x, y, x, b, C.steel, 4); ln(x + w, y, x + w, b, C.steel, 4); ln(x, y, x + w, y, C.steel, 4); ln(x - 10, b + 2, x + w + 10, b + 2, C.mut, 1.2); txt(xm, 20, n, { w: 700, size: 13 }); txt(xm, 138, t === "X" ? "barras finas," : t === "D" ? "barra que no" : "deja sitio para", { size: 11.5, c: C.mut }); txt(xm, 152, t === "X" ? "solo a tracción" : t === "D" ? "pandee" : "una puerta", { size: 11.5, c: C.mut }); });
  };
  return T;
})();
