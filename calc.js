// Calculadora de zapatas: carga + terreno -> tamaño del cimiento, con un dibujo a escala que se
// actualiza en directo. También pinta la ficha de cimentación de cada estructura analizada.
// Fórmulas: Guía de cimentaciones en obras de carretera (2009), apdo. 4.5.5, para el hundimiento;
// Guía de ejemplos con Eurocódigo 7 (2020), padm = 8·N·fB·fD·fL, para el asiento en arenas.
// Terrenos: valores dentro de los rangos del CTE DB SE-C (tablas D.23, D.25 y D.27).
// Usa mk, S, clear, css y nf de app.js. Unidades: m, kN, kPa.
window.Cimiento = (function () {
  const SUELOS = {
    arena_suelta: { n: "Arena suelta", s: "como la seca de la playa", N: 8, fi: 30, g: 17 },
    arena_media: { n: "Arena media", s: "como la húmeda y pisada", N: 20, fi: 33, g: 18 },
    arena_densa: { n: "Arena densa", s: "cuesta clavar una pala", N: 40, fi: 36, g: 20 },
    grava: { n: "Grava densa", s: "cantos bien encajados", N: 50, fi: 40, g: 21 },
    arcilla_firme: { n: "Arcilla firme", s: "se marca con el pulgar", su: 75, g: 19, E: 25000 },
    arcilla_dura: { n: "Arcilla dura", s: "se raya con la uña", su: 200, g: 20, E: 80000 },
    roca: { n: "Roca", s: "hace falta un martillo", p: 1000, g: 24 },
  };
  const CARGAS = {
    // min y max: pesos razonables para cada una (kN). ancho: metros que se ven en el dibujo; no cambia al mover los controles
    pasarela: { n: "Pasarela", V: 800, e: 0, min: 100, max: 3000, ancho: 13, t: "La pasarela se ve de lado y está cortada: sigue a izquierda y derecha hasta sus otros pilares." },
    pila: { n: "Pila de puente", V: 5300, e: 0, min: 1000, max: 15000, ancho: 15, t: "El puente se ve de frente, como si la carretera viniera hacia ti." },
    pilono: { n: "Pilono atirantado", V: 60000, e: 0, min: 10000, max: 100000, ancho: 24, t: "El puente se ve de lado. Solo sale la parte de abajo del pilono, que sigue hacia arriba. Los cables están juntos para que quepan." },
    grua: { n: "Grúa torre", V: 323, e: 2.1, min: 150, max: 1500, ancho: 13, t: "Solo sale el principio del mástil, que sigue hacia arriba." },
  };
  const EUR = 200; // € por m³ de hormigón armado colocado (CYPE, zapata con 50 kg/m³ de acero: 200,88 €)
  const FH = 3, FV = 2; // seguridad frente a hundimiento y vuelco
  const rad = Math.PI / 180, up = (x, d) => Math.ceil(x / d - 1e-9) * d;

  // Presiones admisibles de una zapata de ancho eficaz b y largo l, a profundidad D
  function admisible(k, b, l, D, agua) {
    const s = SUELOS[k], g1 = agua ? s.g - 10 : s.g, q = s.g * D;
    if (s.p) return { hund: s.p, asi: Infinity, q };
    if (s.su) { const sc = 1 + (b / l) / 5.14; const hund = (q + 5.14 * s.su * sc) / FH; return { hund, asi: q + (0.025 * s.E) / (0.88 * b * (1 - 0.3 ** 2)), q, sc }; }
    const t = Math.tan(s.fi * rad), Nq = ((1 + Math.sin(s.fi * rad)) / (1 - Math.sin(s.fi * rad))) * Math.exp(Math.PI * t), Nc = (Nq - 1) / t, Ng = 2 * (Nq - 1) * t;
    const sq = 1 + (b / l) * (Nq / Nc), sg = 1 - 0.3 * (b / l), ph = q * Nq * sq + 0.5 * g1 * b * Ng * sg;
    return { hund: ph / FH, asi: asientoArena(s.N, b, l, D), q, Nq, Ng, ph, sq, sg, g1, f: factores(b, l, D) };
  }
  const factores = (b, l, D) => [Math.min(1.5, ((b + 0.3) / b) ** 2), Math.min(1.5, 1 + D / (3 * b)), ((l + 0.25 * b) / (1.25 * l)) ** 2]; // fB, fD, fL
  function asientoArena(N, b, l, D) { const [fB, fD, fL] = factores(b, l, D); return 8 * N * fB * fD * fL; }

  // Zapata cuadrada más pequeña que cumple las tres comprobaciones
  function solve(o) {
    const s = SUELOS[o.suelo] || SUELOS.arena_media, V = Math.max(10, o.V), M = Math.abs(o.M || 0), a = Math.max(0.4, up(Math.sqrt(V / 8000), 0.1));
    let r = null;
    for (let B = 1; B <= 20.01; B += 0.1) {
      if (B < a + 0.4) continue;
      const h = Math.max(0.5, up((B - a) / 4, 0.1)), D = Math.max(o.D, h), W = 25 * B * B * h + s.g * (D - h) * (B * B - a * a), R = V + W, e = M / R, b = B - 2 * e;
      if (b < B / 3) continue;
      const p = R / (B * b), q = admisible(o.suelo, b, B, D, o.agua), fv = M ? (R * B) / 2 / M : Infinity;
      r = { B: Math.round(B * 10) / 10, h, D, a, W, R, e, b, p, ...q, fv, V, M };
      if (p <= q.hund && p <= q.asi && fv >= FV) { r.ok = true; break; }
    }
    if (!r) return null;
    const u = { hund: r.p / r.hund, asi: r.p / r.asi, vue: FV / r.fv };
    r.u = u; r.manda = Object.keys(u).reduce((m, k) => (u[k] > u[m] ? k : m));
    r.vol = r.B * r.B * r.h; r.grande = !r.ok || r.B > 10;
    const d = V > 20000 ? 1.5 : 1, A = (Math.PI * d * d) / 4; r.pil = { d, q: A * 4000, n: Math.max(4, Math.ceil(V / (A * 4000))) }; // tope estructural 4 MPa
    return r;
  }

  const ton = (kN) => { const t = kN / 9.81; return nf(t >= 100 ? Math.round(t / 10) * 10 : Math.round(t), 0); };
  const fk = (v) => (v >= 10000 ? nf(v / 1000, v >= 1e5 ? 0 : 1) + " MN" : nf(v, 0) + " kN");

  // ---------- Escena a escala ----------
  const TIERRA = { arena_suelta: ["--soil", "dot"], arena_media: ["--soil", "dot2"], arena_densa: ["--hard", "dot3"], grava: ["--hard", "peb"], arcilla_firme: ["--clay", "dash"], arcilla_dura: ["--clay", "dash2"], roca: ["--rock", "crack"] };
  let uid = 0;
  function pattern(defs, id, kind) {
    const ink = css("--mut"), p = S("pattern", { id, width: 46, height: 46, patternUnits: "userSpaceOnUse" }, defs), R = (i, k) => ((i * k + 0.31) % 1) * 46;
    const n = { dot: 12, dot2: 22, dot3: 34, peb: 9, dash: 9, dash2: 15 }[kind];
    if (kind.startsWith("dot")) for (let i = 1; i <= n; i++) S("circle", { cx: R(i, 0.7549), cy: R(i, 0.5698), r: 1, fill: ink, opacity: 0.55 }, p);
    if (kind === "peb") for (let i = 0; i < 9; i++) S("ellipse", { cx: 8 + (i % 3) * 15, cy: 8 + Math.floor(i / 3) * 15, rx: 5.6 - (i % 2), ry: 4.4 + (i % 2), fill: css("--conc"), stroke: ink, "stroke-width": 0.7, opacity: 0.8 }, p);
    if (kind.startsWith("dash")) for (let i = 1; i <= n; i++) { const x = R(i, 0.7549) * 0.72, y = R(i, 0.5698); S("path", { d: `M${x} ${y}h${kind === "dash" ? 9 : 12}`, stroke: ink, "stroke-width": 1.1, opacity: 0.6 }, p); }
    if (kind === "crack") S("path", { d: "M0 16L18 11L30 20L46 16M18 11L14 0M30 20L25 46M0 37L27 34M46 38L28 32", fill: "none", stroke: ink, "stroke-width": 1, opacity: 0.7 }, p);
  }
  // v: valores que se dibujan (pueden ser intermedios durante la animación)
  function scene(svg, v, o) {
    clear(svg);
    const W = svg.clientWidth || 600, ver = CARGAS[o.carga] || CARGAS.pila, k = W / ver.ancho, y0 = W < 480 ? 176 : 236, H = Math.round(y0 + (5 * W) / 13 + 82), id = "e" + ++uid; // k: píxeles por metro, fija para cada estructura
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const C = { ink: css("--ink"), mut: css("--mut"), red: css("--red"), blue: css("--blue"), conc: css("--conc"), fig: css("--fig"), steel: css("--steel") };
    const cx = W * 0.5, [tone, pt] = TIERRA[o.suelo] || TIERRA.arena_media;
    const defs = S("defs", {}, svg); pattern(defs, id + "p", pt);
    const bxx = cx + v.e * k, gr = S("radialGradient", { id: id + "b", gradientUnits: "userSpaceOnUse", cx: 0, cy: 0, r: 1, gradientTransform: `translate(${bxx} ${y0 + v.D * k}) scale(${v.b * k * 0.72} ${Math.min(v.b * k * 1.5, (H - y0 - v.D * k) * 1.02)})` }, defs); for (const [o2, a] of [[0, 0.62], [0.45, 0.34], [0.75, 0.12], [1, 0]]) S("stop", { offset: o2, "stop-color": C.red, "stop-opacity": a }, gr);
    const R = (x, y, w, h, f, st, sw) => S("rect", { x, y, width: Math.max(0, w), height: Math.max(0, h), fill: f, ...(st ? { stroke: st, "stroke-width": sw || 1.4 } : {}) }, svg);
    const L = (x1, y1, x2, y2, c, w, ex) => S("line", { x1, y1, x2, y2, stroke: c, "stroke-width": w || 1.4, "stroke-linecap": "round", ...ex }, svg);
    const P = (d, c, w, f, ex) => S("path", { d, stroke: c || "none", "stroke-width": w || 1.4, fill: f || "none", "stroke-linejoin": "round", ...ex }, svg);
    const T = (x, y, s, q) => { const { it, halo, ...z } = q || {}; const t = S("text", { x, y, "font-size": 13, "text-anchor": "middle", fill: C.ink, "font-family": it ? "Literata,Georgia,serif" : "Overpass,system-ui,sans-serif", ...(it ? { "font-style": "italic" } : {}), ...(halo ? { stroke: C.fig, "stroke-width": 4, "paint-order": "stroke" } : {}), ...z }, svg); t.textContent = s; return t; };
    const A = (x1, y1, x2, y2, c, w) => { const a = Math.atan2(y2 - y1, x2 - x1), z = 4 + w * 1.7; L(x1, y1, x2 - Math.cos(a) * z * 0.7, y2 - Math.sin(a) * z * 0.7, c, w); P(`M${x2} ${y2}L${x2 - z * Math.cos(a - 0.45)} ${y2 - z * Math.sin(a - 0.45)}L${x2 - z * Math.cos(a + 0.45)} ${y2 - z * Math.sin(a + 0.45)}Z`, null, 0, c); };
    // terreno
    const bw = v.B * k, yb = y0 + v.D * k, yt = yb - v.h * k, x0 = cx - bw / 2, x1 = x0 + bw;
    R(0, y0, W, H - y0, css(tone)); R(0, y0, W, H - y0, `url(#${id}p)`);
    if (o.agua) { P(`M0 ${yb}` + Array.from({ length: Math.ceil(W / 24) }, (_, i) => `q6 -5 12 0t12 0`).join("") + `V${H}H0Z`, null, 0, css("--water"), { opacity: 0.62 }); T(12, yb + 18, "agua", { "text-anchor": "start", fill: C.blue, "font-size": 12, halo: false }); }
    // bulbo de presiones: el terreno trabaja hasta unas 2 veces el ancho
    const bx = cx + v.e * k, be = Math.max(4, v.b * k);
    R(0, yb, W, H - yb, `url(#${id}b)`);
    L(0, y0, W, y0, C.ink, 1.6);
    // estructura por encima, cortada por arriba
    // Todo lo que está sobre el suelo mide siempre lo mismo: solo cambia la zapata
    const luz = y0 - 2.8 * k; let top = 62; // luz: altura del tablero
    if (o.carga === "grua") {
      const mw = 1.2 * k, s1 = mw; for (const s of [-1, 1]) L(cx + s * mw / 2, top, cx + s * mw / 2, yt, C.steel, 2.6);
      for (let y = yt, i = 0; y > top + 1; y -= s1, i++) { const y2 = Math.max(top, y - s1); L(cx + (i % 2 ? 1 : -1) * mw / 2, y, cx + (i % 2 ? -1 : 1) * mw / 2, y2, C.steel, 1.4); L(cx - mw / 2, y2, cx + mw / 2, y2, C.steel, 1.4); }
    } else if (o.carga === "pilono") {
      const t = 2.2 * k; P(`M${cx - t / 2} ${yt}V${y0}L${cx - t / 2 - 26} ${top}H${cx + t / 2 - 34}L${cx + t / 2} ${y0}V${yt}Z`, C.ink, 1.4, C.fig); for (let i = 1; i < 7; i++) L(cx + t / 2 - 34 + 5 * i, top + 8 * i, W + 6, top + 6 + i * ((y0 - top - 26) / 6) * 0.86, C.red, 1.1); R(cx + t / 2, y0 - 16, W, 7, C.conc, C.ink, 1);
    } else if (o.carga === "pasarela") {
      top = luz; R(cx - 0.2 * k, top + 0.2 * k, 0.4 * k, yt - top - 0.2 * k, C.conc, C.ink); R(-4, top, W + 8, 0.25 * k, C.steel); L(-4, top - k, W + 4, top - k, C.steel, 2); for (let x = cx - 7 * k; x <= W + 4; x += k) L(x, top - k, x, top, C.steel, 1.1);
      const yl = top + 0.25 * k + 17; T(10, yl, "← sigue", { "text-anchor": "start", "font-size": 12, fill: C.mut }); T(W - 10, yl, "sigue →", { "text-anchor": "end", "font-size": 12, fill: C.mut });
    } else {
      const aw = 0.9 * k, h1 = 1.1 * k, dw = 10 * k; top = luz - h1; R(cx - aw / 2, luz - 2, aw, yt - luz + 2, C.conc, C.ink); P(`M${cx - dw / 2} ${top}H${cx + dw / 2}V${top + 0.3 * k}L${cx + 2 * k} ${luz}H${cx - 2 * k}L${cx - dw / 2} ${top + 0.3 * k}Z`, C.ink, 1.4, C.conc); T(cx, top + 0.62 * k + 2, "calzada", { "font-size": 12 });
    }
    // excavación, zapata
    for (const x of [x0 - 5, x0 + bw + 5]) if (yt - y0 > 3) L(x, y0, x, yb, C.ink, 1, { "stroke-dasharray": "3 4", opacity: 0.55 });
    S("rect", { x: x0, y: yt, width: bw, height: v.h * k, rx: 1.5, fill: C.conc, stroke: C.ink, "stroke-width": 1.8 }, svg);
    // respuesta del suelo, solo en la zona que trabaja
    const na = Math.max(3, Math.round(be / 22)); for (let i = 0; i <= na; i++) A(bx - be / 2 + 5 + ((be - 10) * i) / na, yb + 26, bx - be / 2 + 5 + ((be - 10) * i) / na, yb + 3, C.blue, 1.6);
    T(bx, yb + 43, nf(v.p, 0) + " kPa", { fill: C.blue, "font-weight": 700, "font-size": 15, halo: true });
    // carga
    const lx = o.carga === "pilono" ? cx - 40 : cx; A(lx, 6, lx, top - 4, C.red, 3.4); T(lx + 12, 24, fk(v.V), { fill: C.red, "font-weight": 700, "font-size": 16, "text-anchor": "start", halo: true });
    if (v.M > 1) { const r = 27, y = y0 - 30; P(`M${cx - r} ${y + 5}A${r} ${r * 0.62} 0 0 1 ${cx + r - 2} ${y - 4}`, C.red, 2.6); P(`M${cx + r + 2} ${y + 5}l-9 -6l9 -5Z`, null, 0, C.red); T(cx + r + 10, y + 4, fk(v.M) + "·m", { fill: C.red, "font-weight": 700, "text-anchor": "start", halo: true }); }
    // cotas
    const dim = (x1, y1, x2, y2, s) => { L(x1, y1, x2, y2, C.ink, 1); const h = y1 === y2; for (const [x, y] of [[x1, y1], [x2, y2]]) h ? L(x, y - 4, x, y + 4, C.ink, 1) : L(x - 4, y, x + 4, y, C.ink, 1); T((x1 + x2) / 2, (y1 + y2) / 2 + 5, s, { it: true, "font-size": 15, halo: true }); };
    dim(x0, yb + 60, x0 + bw, yb + 60, nf(v.B, 1) + " m"); dim(Math.min(W - 24, x1 + 30), y0, Math.min(W - 24, x1 + 30), yb, nf(v.D, 1) + " m");
    // persona de 1,70 m, para la escala
    const ph = 1.7 * k, px = Math.max(26, W * 0.12), hd = ph * 0.075; if (y0 - ph > 4) { S("circle", { cx: px, cy: y0 - ph + hd, r: hd, fill: C.ink }, svg); P(`M${px - ph * 0.11} ${y0 - ph * 0.5}V${y0 - ph * 0.74}Q${px} ${y0 - ph * 0.88} ${px + ph * 0.11} ${y0 - ph * 0.74}V${y0 - ph * 0.5}H${px + ph * 0.07}V${y0 - 1}H${px + ph * 0.012}V${y0 - ph * 0.44}H${px - ph * 0.012}V${y0 - 1}H${px - ph * 0.07}V${y0 - ph * 0.5}Z`, null, 0, C.ink); T(px, y0 + 15, "1,70 m", { "font-size": 11, fill: C.ink, halo: true }); }
  }

  // ---------- Calculadora ----------
  const st = { carga: "pila", suelo: "arena_media", V: 5300, e: 0, D: 2, agua: false };
  let cur = null, raf = 0, tm = 0, ui = null;
  const lim = () => { const c = CARGAS[st.carga]; return [Math.log(c.min), Math.log(c.max)]; }, quiet = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const round2 = (v) => { const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  function icon(kind) {
    const s = S("svg", { viewBox: "0 0 60 40", "aria-hidden": "true" }), p = (d, w = 2) => S("path", { d, fill: "none", stroke: "currentColor", "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round" }, s);
    p("M4 37H56", 1.2);
    if (kind === "pasarela") { p("M6 20H54M6 12H54M6 12V20M18 12V20M30 12V20M42 12V20M54 12V20", 1.6); p("M30 20V37", 3); }
    if (kind === "pila") { p("M6 9H54L42 17H18Z"); p("M24 17V37M36 17V37", 3); }
    if (kind === "pilono") { p("M14 4L20 37", 3); p("M20 29H56"); p("M14 5L30 29M14 5L42 29M14 5L54 29M14 5L5 37", 1.2); }
    if (kind === "grua") { p("M20 37V9M27 37V9M20 37L27 30L20 23L27 16L20 9", 1.5); p("M7 9H56M23 9V3L52 9", 1.8); p("M8 10V16H14V10", 2.4); p("M46 9V22", 1.2); }
    return s;
  }
  function build() {
    const root = document.getElementById("calc"); if (!root) return;
    const fig = mk("figure"), svg = S("svg", { role: "img", "aria-label": "Corte a escala del cimiento calculado" }); const cap = mk("figcaption"); fig.append(svg, cap);
    const pan = mk("div", "cpan"), group = (t, cls, list, name) => {
      const f = mk("fieldset", cls); f.append(mk("legend", null, t)); const w = mk("div", "ops");
      for (const [k, q] of Object.entries(list)) { const l = mk("label"), i = mk("input"); i.type = "radio"; i.name = "c-" + name; i.value = k; i.checked = st[name] === k; i.onchange = () => { st[name] = k; if (name === "carga") { st.V = q.V; st.e = q.e; sync(); } update(); }; l.append(i); const b = mk("span", "op"); if (name === "carga") b.append(icon(k)); else { const c = S("svg", { viewBox: "0 0 46 46", class: "sw", "aria-hidden": "true" }), d = S("defs", {}, c); c._k = k; paintSw(c, d); b.append(c); } const x = mk("span"); x.append(mk("b", null, q.n)); if (q.s) x.append(mk("small", null, q.s)); b.append(x); l.append(b); w.append(l); }
      f.append(w); return f;
    };
    const slider = (id, t, min, max, step) => { const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"), n = mk("p", "meta"); l.htmlFor = i.id = "cz-" + id; i.type = "range"; i.min = min; i.max = max; i.step = step; l.append(mk("span", null, t), o); d.append(l, i, n); return { d, i, o, n }; };
    const sV = slider("v", "Peso que llega", 0, 1, 0.001), sE = slider("e", "Cuánto intenta volcarla", 0, 3, 0.1), sD = slider("d", "Profundidad", 1, 5, 0.1);
    const ag = mk("label", "chk"), ac = mk("input"); ac.type = "checkbox"; ag.append(ac, document.createTextNode("Hay agua a la altura del cimiento"));
    sV.i.oninput = () => { const [a, b] = lim(); st.V = round2(Math.exp(a + (b - a) * sV.i.value)); update(); }; sE.i.oninput = () => { st.e = Number(sE.i.value); update(); }; sD.i.oninput = () => { st.D = Number(sD.i.value); update(); }; ac.onchange = () => { st.agua = ac.checked; update(); };
    pan.append(group("¿Qué se apoya?", "gc", CARGAS, "carga"), sV.d, sE.d, group("¿Sobre qué terreno?", "gs", SUELOS, "suelo"), sD.d, ag);
    const out = mk("div", "cout"); out.setAttribute("aria-live", "polite"); const left = mk("div", "cfig"); left.append(fig, out);
    root.append(left, pan); tabla(); const det = mk("details", "todo"); det.append(mk("summary", null, "Ver la cuenta paso a paso")); const pasos = mk("ol", "pasos"); det.append(pasos); root.after(det);
    ui = { svg, cap, out, sV, sE, sD, ac, pasos, root };
    new ResizeObserver(() => requestAnimationFrame(() => cur && scene(svg, cur, st))).observe(svg);
    new MutationObserver(() => { cur && scene(svg, cur, st); root.querySelectorAll(".sw").forEach((c) => { clear(c); paintSw(c, S("defs", {}, c)); }); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    sync(); update();
  }
  function paintSw(c, d) { const [tone, pt] = TIERRA[c._k], id = "w" + ++uid; pattern(d, id, pt); S("circle", { cx: 23, cy: 23, r: 22, fill: css(tone) }, c); S("circle", { cx: 23, cy: 23, r: 22, fill: `url(#${id})`, stroke: css("--mut"), "stroke-width": 1 }, c); }
  function sync() { const [a, b] = lim(); ui.sV.i.value = (Math.log(st.V) - a) / (b - a); ui.sE.i.value = st.e; ui.sD.i.value = st.D; ui.ac.checked = st.agua; ui.root.querySelectorAll("input[type=radio]").forEach((i) => { i.checked = st[i.name.slice(2)] === i.value; }); }
  function bar(t, u, a, main) { const d = mk("div", "chkb" + (main ? " main" : "")); const h = mk("div", "h"); h.append(mk("b", null, t), mk("span", null, nf(Math.min(999, u * 100), 0) + " %")); const m = mk("div", "meter"), i = mk("i"); i.style.width = Math.min(100, u * 100) + "%"; if (u > 1.001) i.className = "over"; m.append(i); d.append(h, m, mk("p", "meta", a)); return d; }
  const compara = (B) => (B < 1.5 ? "como una mesa pequeña" : B < 2.6 ? "como una cama grande" : B < 3.8 ? "como un dormitorio pequeño" : B < 5.6 ? "como un salón" : B < 8 ? "como un garaje para tres coches" : B < 12 ? "como una pista de pádel de ancho" : B < 20 ? "como una cancha de baloncesto de ancho" : "enorme");
  function update() {
    const M = st.V * st.e, r = solve({ ...st, M }), { sV, sE, sD, out, pasos, svg } = ui; if (!r) return;
    sV.o.textContent = fk(st.V); sV.n.textContent = "Unas " + ton(st.V) + " toneladas" + (st.V >= 3000 ? ", como " + nf(st.V / 392, 0) + " camiones cargados." : st.V >= 250 ? ", como " + nf(st.V / 14.7, 0) + " coches." : ".");
    sE.o.textContent = st.e ? fk(M) + "·m" : "nada"; sE.n.textContent = st.e ? "Como si el peso estuviera " + nf(st.e, 1) + " m fuera del centro." : "El peso cae justo en el centro."; sD.o.textContent = nf(st.D, 1) + " m"; sD.n.textContent = r.D > st.D + 0.01 ? "La zapata es tan gruesa que hay que bajar a " + nf(r.D, 1) + " m." : "Hasta la base de la zapata.";
    ui.cap.textContent = CARGAS[st.carga].t + " La persona y la estructura no cambian de tamaño: crece o encoge la zapata.";
    clear(out); const big = mk("p", "cbig", r.ok ? nf(r.B, 1) + " × " + nf(r.B, 1) + " m" : "Más de 20 m de lado"); out.append(big);
    if (r.ok) out.append(mk("p", "csub", "Zapata cuadrada de " + nf(r.h, 1) + " m de canto (grosor), " + compara(r.B) + ". Son " + nf(r.vol, r.vol < 10 ? 1 : 0) + " m³ de hormigón: " + (r.vol <= 8 ? "un camión hormigonera." : nf(Math.ceil(r.vol / 8), 0) + " camiones hormigonera.")), mk("p", "csub", "Precio estimado: " + (r.vol * EUR < 1000 ? "unos " + nf(Math.round((r.vol * EUR) / 10) * 10, 0) : "unos " + nf(round2(r.vol * EUR), 0)) + " €, a " + EUR + " € por m³ de hormigón armado. No incluye excavar, el encofrado ni los impuestos."));
    if (r.grande) out.append(mk("div", "msg", "Una zapata tan grande rara vez compensa: aquí se estudiarían pilotes. Como primera idea, unos " + r.pil.n + " de " + nf(r.pil.d, 1) + " m de diámetro, si abajo hay suelo firme que los sujete."));
    const s = SUELOS[st.suelo], g = mk("div", "chks"), why = { hund: "Que el suelo no se rompa", asi: "Que no baje más de 2,5 cm", vue: "Que no vuelque" };
    g.append(bar(why.hund, r.u.hund, nf(r.p, 0) + " de " + nf(r.hund, 0) + " kPa", r.manda === "hund"));
    g.append(isFinite(r.asi) ? bar(why.asi, r.u.asi, nf(r.p, 0) + " de " + nf(r.asi, 0) + " kPa", r.manda === "asi") : bar(why.asi, 0, "En roca casi no baja", false));
    g.append(M ? bar(why.vue, r.u.vue, "Seguridad " + nf(Math.min(99, r.fv), 1) + ", mínimo 2", r.manda === "vue") : bar(why.vue, 0, "Sin momento, no vuelca", false)); out.append(g);
    if (r.ok) out.append(mk("p", "meta", (r.B <= 1.05 ? "Es el tamaño mínimo que usa la calculadora." : r.manda === "asi" ? "Aquí manda el asiento: el suelo aguantaría más, pero bajaría demasiado." : r.manda === "hund" ? "Aquí manda la resistencia del suelo." : "Aquí manda el vuelco: hace falta anchura y peso, no resistencia.")));
    clear(pasos); const li = (b, t) => { const l = mk("li"); l.append(mk("b", null, b + " ")); t.split("ensayo SPT").forEach((x, i) => { if (i) { const a = mk("a", null, "ensayo SPT"); a.href = "#spt"; l.append(a); } l.append(document.createTextNode(x)); }); pasos.append(l); };
    li("Peso total.", "Llegan " + fk(r.V) + " y se suman " + fk(r.W) + " de la zapata y de la tierra que tiene encima: " + fk(r.R) + ".");
    if (M) li("Zona que trabaja.", "El momento equivale a mover el peso total e = M / V = " + nf(r.e, 2) + " m. Solo cuenta un ancho B* = B − 2e = " + nf(r.b, 1) + " m.");
    li("Presión.", "V es ese peso total" + (M ? "" : ", y B* es el lado entero, porque el peso cae en el centro") + ". p = V / (B* · B) = " + nf(r.R, 0) + " / (" + nf(r.b, 1) + " · " + nf(r.B, 1) + ") = " + nf(r.p, 0) + " kPa.");
    if (s.p) li("Roca.", "Se toma el valor orientativo del Código Técnico para roca con grietas separadas más de 30 cm: 1 MPa.");
    else if (s.su) { li("Hundimiento.", "En arcilla, a corto plazo: (γ·D + 5,14 · su · sc) / 3 = (" + nf(r.q, 0) + " + 5,14 · " + s.su + " · " + nf(r.sc, 2) + ") / 3 = " + nf(r.hund, 0) + " kPa."); li("Asiento.", "Con la fórmula elástica y E = " + s.E / 1000 + " MPa, bajaría 2,5 cm con " + nf(r.asi, 0) + " kPa."); }
    else { li("Hundimiento.", "Con un rozamiento φ = " + s.fi + "°, Nq = " + nf(r.Nq, 1) + " y Nγ = " + nf(r.Ng, 1) + ". El suelo se rompería con ph = q · Nq · sq + ½ · γ · B* · Nγ · sγ = " + nf(r.q, 0) + " · " + nf(r.Nq, 1) + " · " + nf(r.sq, 2) + " + ½ · " + r.g1 + " · " + nf(r.b, 1) + " · " + nf(r.Ng, 1) + " · " + nf(r.sg, 2) + " = " + nf(r.ph, 0) + " kPa. Entre 3 de seguridad: " + nf(r.hund, 0) + " kPa."); li("Asiento.", "Con N = " + s.N + " golpes en el ensayo SPT, bajaría 2,5 cm con 8 · N · fB · fD · fL = 8 · " + s.N + " · " + r.f.map((x) => nf(x, 2)).join(" · ") + " = " + nf(r.asi, 0) + " kPa."); }
    if (M) li("Vuelco.", "Momento que sujeta entre momento que vuelca: " + nf(r.R, 0) + " · " + nf(r.B / 2, 2) + " / " + nf(M, 0) + " = " + nf(r.fv, 1) + ". Se pide 2.");
    li("Resultado.", "Se prueba desde 1 m y se crece de 10 en 10 cm hasta que se cumple todo."); { const l = mk("li"), a = mk("a", null, "Qué significa cada letra y de dónde sale cada fórmula"); a.href = "#calc-como"; l.append(a); pasos.append(l); }
    // animación corta entre el tamaño anterior y el nuevo
    const to = { B: r.B, D: r.D, h: r.h, a: r.a, e: r.e, b: r.b, p: r.p, V: r.V, M }, from = cur || to, t0 = performance.now(); cancelAnimationFrame(raf);
    if (!cur || quiet() || !svg.clientWidth) { cur = to; scene(svg, cur, st); return; }
    const step = (t) => { const x = Math.min(1, Math.max(0, (t - t0) / 320)), q = 1 - (1 - x) ** 3; cur = {}; for (const n in to) cur[n] = from[n] + (to[n] - from[n]) * q; cur.V = to.V; cur.M = to.M; cur.p = to.p; scene(svg, cur, st); if (x < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); clearTimeout(tm); tm = setTimeout(() => { cancelAnimationFrame(raf); cur = to; scene(svg, cur, st); }, 420);
  }
  function abrir(o) { Object.assign(st, o); const c = CARGAS[st.carga]; st.V = Math.min(c.max, Math.max(c.min, round2(st.V))); st.e = Math.min(3, Math.round(st.e * 10) / 10); sync(); update(); }

  // Tabla con los datos de cada suelo, sacada de SUELOS para que siempre coincida con el cálculo
  function tabla() {
    const t = document.getElementById("calc-suelos"); if (!t) return; const fila = (tag, xs) => { const r = mk("tr"); xs.forEach((x) => r.append(mk(tag, null, x))); return r; }, h = mk("thead"), b = mk("tbody"), v = (x, u) => (x ? nf(x, 0) + u : "–");
    h.append(fila("th", ["Suelo", "γ, kN/m³", "φ", "su, kPa", "N", "E, MPa"])); for (const s of Object.values(SUELOS)) b.append(fila("td", [s.n, nf(s.g, 0), v(s.fi, "°"), v(s.su, ""), v(s.N, ""), v(s.E && s.E / 1000, "")])); t.replaceChildren(h, b);
  }

  // ---------- Ficha de cada estructura ----------
  function ficha(model, res, r2) {
    const root = document.getElementById("r-cim"); if (!root) return; clear(root); const c = r2.cimentacion || {}, ter = c.terreno || {};
    const p = mk("p", "lead"); p.append(document.createTextNode((c.tipo || "Tipo sin estimar") + " "), tagEl(c.etiqueta && /^(Fuente|Estimado)/i.test(c.etiqueta) ? c.etiqueta : "Estimado")); root.append(p);
    const suelo = SUELOS[ter.clase] ? ter.clase : "arena_media", inf = new Map((c.apoyos || []).map((a) => [String(a.nudo), a]));
    const list = []; if (res) for (const a of model.apoyos || []) { const i = res.idx.get(String(a.nudo)); if (i === undefined) continue; const q = [0, 1, 2].map((d) => res.R[3 * i + d]); list.push({ id: String(a.nudo), H: q[0], V: q[1], M: q[2], ...(inf.get(String(a.nudo)) || {}) }); }
    if (list.length) {
      const g = mk("div", "apo"), Vm = Math.max(...list.map((a) => Math.abs(a.V)), 1);
      for (const a of list) {
        const d = mk("div"), sv = S("svg", { viewBox: "0 0 90 96", "aria-hidden": "true" }), up = a.V < 0, col = up ? css("--red") : css("--blue"), z = 16 + 26 * Math.sqrt(Math.abs(a.V) / Vm);
        S("rect", { x: 0, y: 58, width: 90, height: 38, fill: css("--soil") }, sv); S("path", { d: "M0 58H90", stroke: css("--ink"), "stroke-width": 1.4 }, sv); S("rect", { x: 20, y: 66, width: 50, height: up ? 24 : 13, fill: css("--conc"), stroke: css("--ink"), "stroke-width": 1.4 }, sv); S("rect", { x: 40, y: 50, width: 10, height: 16, fill: css("--conc"), stroke: css("--ink"), "stroke-width": 1.4 }, sv);
        const ya = up ? 48 : 48 - z, yb = up ? 48 - z : 48; S("path", { d: `M45 ${ya}V${yb + (up ? 6 : -6)}`, stroke: col, "stroke-width": 3 }, sv); S("path", { d: up ? `M45 ${yb}l-6 9h12Z` : `M45 ${yb}l-6 -9h12Z`, fill: col }, sv);
        const t = mk("div"); t.append(mk("b", null, a.nombre || "Apoyo " + a.id), mk("p", "big", fmtF(Math.abs(a.V))), mk("p", "meta", (up ? "tira hacia arriba: necesita peso o anclaje" : "aprieta el suelo, unas " + ton(a.V) + " t") + (Math.abs(a.H) > 0.02 * Vm ? "; además empuja " + fmtF(Math.abs(a.H)) + " en horizontal" : "") + (Math.abs(a.M) > 0.02 * Vm ? "; momento " + fmtM(Math.abs(a.M)) : "") + "."));
        if (a.tipo) t.append(mk("p", null, a.tipo)); d.append(sv, t); g.append(d);
      }
      root.append(g);
    }
    const dl = mk("dl", "facts"), add = (a, b) => { if (!b) return; const dd = mk("dd"); richInline(dd, b); dl.append(mk("dt", null, a), dd); }; add("Por qué", c.por_que); add("El terreno", ter.texto);
    const mx = list.filter((a) => a.V > 0).sort((a, b) => b.V - a.V)[0], s0 = mx && solve({ suelo, V: mx.V, M: Math.abs(mx.M) > 0.02 * mx.V ? mx.M : 0, D: 2, agua: false });
    if (s0) add("Una zapata", "Si el apoyo que más aprieta (" + (mx.nombre || mx.id) + ") fuera sobre " + SUELOS[suelo].n.toLowerCase() + ", " + (s0.ok ? "necesitaría una zapata de " + nf(s0.B, 1) + " × " + nf(s0.B, 1) + " m" : "no bastaría una zapata") + (s0.grande ? ". Es tan grande que se compararía con unos " + s0.pil.n + " pilotes de " + nf(s0.pil.d, 1) + " m de diámetro" : "") + ". [Estimado]");
    add("Qué comprobar", c.que_comprobar); if (dl.firstChild) root.append(dl);
    if (mx) { const b = mk("a", "btn", "Probarlo en la calculadora"); b.href = "#calculadora"; b.onclick = () => { const e = s0 && s0.M ? Math.abs(s0.M / mx.V) : 0; abrir({ V: mx.V, e, suelo, carga: r2.clase === "grua" ? "grua" : (r2.tipologia || "").toLowerCase().includes("atirant") ? "pilono" : (r2.tipologia || "").toLowerCase().includes("pasarela") ? "pasarela" : "pila" }); }; root.append(b); }
    root.append(mk("p", "meta", "El cimiento casi nunca se ve en la foto. Las fuerzas salen del modelo 2D; el tipo y el terreno son una suposición razonada, y solo un estudio geotécnico los confirma."));
  }
  return { SUELOS, solve, asientoArena, scene, build, abrir, ficha };
})();
