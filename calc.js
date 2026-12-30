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
    arcilla_blanda: { n: "Arcilla blanda", s: "se hunde el dedo", su: 35, g: 17, E: 8000 },
    arcilla_firme: { n: "Arcilla firme", s: "se marca con el pulgar", su: 75, g: 19, E: 25000 },
    arcilla_dura: { n: "Arcilla dura", s: "se raya con la uña", su: 200, g: 20, E: 80000 },
    roca: { n: "Roca", s: "hace falta un martillo", p: 1000, g: 24 },
  };
  const CARGAS = {
    // min y max: pesos razonables para cada una (kN). ancho: metros que se ven en el dibujo; no cambia al mover los controles
    pasarela: { n: "Pasarela", V: 800, e: 0, min: 100, max: 3000, ancho: 13, t: "La pasarela se ve de lado y está cortada: sigue a izquierda y derecha hasta sus otros pilares." },
    pila: { n: "Pila de puente", V: 5300, e: 0, min: 1000, max: 15000, ancho: 15, t: "El puente se ve de frente, como si la carretera viniera hacia ti." },
    pilono: { n: "Pilono atirantado", V: 60000, e: 0, min: 10000, max: 100000, ancho: 24, t: "El puente se ve de lado. Solo sale la parte de abajo del pilono, que sigue hacia arriba. Los cables están juntos para que quepan." },
    grua: { n: "Grúa torre", V: 325, e: 2.3, min: 150, max: 1500, emax: 11, ancho: 13, t: "Solo sale el principio del mástil, que sigue hacia arriba." },
    nave: { n: "Pilar de nave", oculta: 1, V: 65, e: 0.5, min: 20, max: 1000, emax: 8, ancho: 11, t: "Es el pie de un pilar de la nave industrial, que sigue hacia arriba." }, // solo se llega desde la nave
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

  // Comprueba una zapata cuadrada de lado B
  const pilar = (V) => Math.max(0.4, up(Math.sqrt(V / 8000), 0.1)), minB = (V) => Math.max(1, Math.round((pilar(V) + 0.4) * 10) / 10);
  function evalua(o, B) {
    const s = SUELOS[o.suelo] || SUELOS.arena_media, V = o.V < 0 ? o.V : Math.max(10, o.V), M = Math.abs(o.M || 0), a = pilar(Math.abs(V)), h = Math.max(0.5, up((B - a) / 4, 0.1)), D = Math.max(o.D, h), W = 25 * B * B * h + s.g * (D - h) * (B * B - a * a), R = V + W, e = M / R, b0 = B - 2 * e, b = Math.max(b0, B * 0.02);
    const p = b0 > 0 ? R / (B * b) : Infinity, q = admisible(o.suelo, b, B, D, o.agua), fv = M ? (R * B) / 2 / M : Infinity, r = { B: Math.round(B * 10) / 10, h, D, a, W, R, e, b, p, ...q, fv, V, M };
    r.ok = b0 >= B / 3 - 1e-9 && p <= q.hund && p <= q.asi && fv >= FV && (V > 0 || W >= -1.5 * V); r.u = { hund: p / q.hund, asi: p / q.asi, vue: FV / fv }; r.manda = Object.keys(r.u).reduce((m, k) => (r.u[k] > r.u[m] ? k : m)); r.vol = r.B * r.B * h; r.grande = !r.ok || r.B > 10;
    const d = V > 20000 ? 1.5 : 1, A = (Math.PI * d * d) / 4; r.pil = { d, q: A * 4000, n: Math.max(4, Math.ceil(V / (A * 4000))) }; // tope estructural 4 MPa
    return r;
  }
  // Zapata cuadrada más pequeña que cumple las tres comprobaciones
  function solve(o) {
    let r = null; const m = pilar(Math.max(10, o.V)) + 0.4;
    for (let B = 1; B <= 20.01; B += 0.1) { if (B < m) continue; const q = evalua(o, B); if (q.b < B / 3) continue; r = q; if (r.ok) break; }
    return r;
  }

  // ---------- ¿Se rompe de verdad? Sin márgenes de seguridad ----------
  // El suelo se rompe con la presión de hundimiento entera (la admisible por 3). El tiempo es de este dibujo, no real, pero respeta
  // el orden: la roca avisa poco, la arcilla mucho, y cuanto más te pasas menos dura.
  const CEDE = { arena_suelta: [7, 1.6], arena_media: [6, 1.4], arena_densa: [5, 1.2], grava: [5, 1.2], arcilla_blanda: [10, 3.8], arcilla_firme: [9, 3.4], arcilla_dura: [7.5, 2.6], roca: [2.6, 0.7] }; // segundos que resiste justo en el límite, segundos que tarda en hundirse
  function fallo(o, r) {
    const uh = r.p / (FH * r.hund), uv = 1 / r.fv, vuelca = uv >= 1 || r.b < 0.16 * r.B; if (o.fat) return cansa(o, r); if (!(uh > 1 || uv >= 1)) {
      const g = Math.max(uh, uv > 0.62 ? uv : 0); if (g < 0.5) return null; const lim = 0.1 + 0.42 * (g - 0.5) / 0.5, vu = uv > 0.62 && uv >= uh; // aún no se rompe, pero los bordes ya han cedido
      return { id: vu ? "vuelco" : "hund", u: g, T: 9 / lim, lim, S: vu ? 0 : Math.min(1.9, Math.max(0.45, 0.35 * r.B)) * 0.6, suelo: o.suelo, carga: o.carga, v: r, o: { ...o }, fin: 0.2, aviso: vu ? "Resiste, pero la base empieza a despegarse" : "Resiste, pero aparecen grietas", nota: "Está al " + nf(g * 100, 0) + " % de romperse. Las grietas crecen despacio y se paran: el borde ha cedido y el resto aún sujeta." };
    }
    const k = o.suelo, ar = !!SUELOS[k].su, ro = k === "roca", suelta = k === "arena_suelta", u = vuelca ? Math.max(uv, 1) : uh, [T0, dur0] = CEDE[k], dur = dur0 / Math.min(1.7, Math.max(1, u) ** 0.5), T = Colapso.ritmo(vuelca ? 4 : T0, u), S = vuelca ? 0 : Math.min(1.9, Math.max(0.45, 0.35 * r.B)) * (suelta ? 1.25 : ro ? 0.6 : 1);
    const rec = solve(o), caja = o.carga === "grua" ? "la grúa" : o.carga === "pilono" ? "el pilono" : o.carga === "pasarela" ? "el pilar de la pasarela" : o.carga === "nave" ? "el pilar de la nave" : "la pila", veces = u < 1.05 ? "justo el límite" : nf(u, 1) + " veces lo que resiste";
    const f = { id: vuelca ? "vuelco" : "hund", u, T, dur: 0, S, suelo: k, carga: o.carga, v: r, o: { ...o }, uh, uv };
    // hasta dónde gira: la pila se para cuando el tablero toca el suelo
    f.fin = o.carga === "pila" ? Math.max(0.12, Math.atan2(2.8 - S, 5)) : o.carga === "pasarela" ? (vuelca ? 0.6 : 0.26) : o.carga === "pilono" ? (vuelca ? 0.5 : 0.2) : vuelca ? 0.75 : 0.34; if (suelta && !vuelca && o.carga !== "grua") f.fin *= 0.55;
    if (vuelca) { f.giro = Colapso.caida({ a: 0.035, w: 0.02, L: o.carga === "grua" ? 35 : 7, m: 0.25 * Math.min(2, u - 0.95), fin: f.fin }); f.cae = f.giro.T; } else f.cae = dur;
    if (o.carga === "grua") { f.mastil = Colapso.caida({ a: 0.03, w: 0.16, L: 24, fin: Math.PI / 2 }); f.cae = Math.max(f.cae, f.mastil.T); } f.dur = f.cae + 2.9;
    f.aviso = vuelca ? "Se está levantando por un lado" : ro ? "La roca cruje" : ar ? "La arcilla está deslizando" : suelta ? "La arena se está hundiendo" : "El suelo se está agrietando"; f.titulo = vuelca ? "Ha volcado" : ro ? "La roca ha roto" : "El suelo se ha hundido";
    f.que = vuelca ? "El vuelco. El momento de vuelco es de " + fk(r.M) + "·m y el momento estabilizador del peso, de " + fk((r.R * r.B) / 2) + "·m. " + (uv >= 1 ? "" : "Casi todo el peso cae sobre el borde, y el suelo de esa esquina no lo resiste.") : "El suelo, no el hormigón. La presión de la zapata es de " + (isFinite(r.p) ? nf(r.p, 0) : "muchísimos") + " kPa y la presión de hundimiento de ese terreno, de unos " + nf(FH * r.hund, 0) + ": " + veces + ".";
    f.por = vuelca ? "Primero se despega un lado de la zapata. Mientras el peso caiga dentro, volvería a su sitio. Cuando sobrepasa el borde, el equilibrio se pierde y la caída se acelera." : ro ? "La roca casi no se deforma, así que hay poco aviso: aparecen grietas finas y rompe de forma frágil." : ar ? "La arcilla desliza sobre una superficie curva: baja por un lado y se levanta por el otro. Es un fallo lento y con mucho aviso." : suelta ? "La arena suelta tiene huecos. Se compacta bajo la zapata y esta desciende casi vertical, sin levantar el suelo de alrededor." : "La arena desliza sobre dos superficies curvas que salen a la superficie. Por eso el suelo se abre y se abomba a los lados antes de hundirse.";
    f.real = vuelca ? "El tiempo de caída sale de la física de una barra que gira por su propio peso. El aviso previo está calculado solo para el dibujo." : ar ? "En 1913, un silo de Transcona (Canadá) apoyado en arcilla bajó unos 30 cm en una hora y acabó inclinado 27° en un día. Aquí se representa en segundos." : ro ? "Depende de sus grietas. El límite que se usa aquí es orientativo: el valor del Código Técnico por 3." : "Puede tardar desde segundos hasta días. Aquí está acelerado, y la forma del hueco es orientativa.";
    f.fix = (rec && rec.ok ? "Con una zapata de " + nf(rec.B, 1) + " × " + nf(rec.B, 1) + " m cumple con margen. " : "Aquí no basta ninguna zapata de hasta 20 m: hacen falta pilotes o un suelo más resistente. ") + (vuelca ? "Conviene aumentar la anchura y el peso de la zapata." : "Conviene repartir el peso en más superficie, cimentar a más profundidad o elegir un suelo más resistente.");
    f.arreglar = () => { st.B = null; if (!(rec && rec.ok)) st.suelo = "arena_densa"; sync(); update(); }; return f;
  }

  const ton = (kN) => { const t = kN / 9.81; return nf(t >= 100 ? Math.round(t / 10) * 10 : Math.round(t), 0); };
  const fk = (v) => (v >= 10000 ? nf(v / 1000, v >= 1e5 ? 0 : 1) + " MN" : nf(v, 0) + " kN");

  // ---------- Escena a escala ----------
  const TIERRA = { arena_suelta: ["--soil", "dot"], arena_media: ["--soil", "dot2"], arena_densa: ["--hard", "dot3"], grava: ["--hard", "peb"], arcilla_blanda: ["--clay", "dash"], arcilla_firme: ["--clay", "dash"], arcilla_dura: ["--clay", "dash2"], roca: ["--rock", "crack"] };
  let uid = 0;
  function pattern(defs, id, kind) {
    const ink = css("--mut"), p = S("pattern", { id, width: 46, height: 46, patternUnits: "userSpaceOnUse" }, defs), R = (i, k) => ((i * k + 0.31) % 1) * 46;
    const n = { dot: 12, dot2: 22, dot3: 34, peb: 9, dash: 9, dash2: 15 }[kind];
    if (kind.startsWith("dot")) for (let i = 1; i <= n; i++) S("circle", { cx: R(i, 0.7549), cy: R(i, 0.5698), r: 1, fill: ink, opacity: 0.55 }, p);
    if (kind === "peb") for (let i = 0; i < 9; i++) S("ellipse", { cx: 8 + (i % 3) * 15, cy: 8 + Math.floor(i / 3) * 15, rx: 5.6 - (i % 2), ry: 4.4 + (i % 2), fill: css("--conc"), stroke: ink, "stroke-width": 0.7, opacity: 0.8 }, p);
    if (kind.startsWith("dash")) for (let i = 1; i <= n; i++) { const x = R(i, 0.7549) * 0.72, y = R(i, 0.5698); S("path", { d: `M${x} ${y}h${kind === "dash" ? 9 : 12}`, stroke: ink, "stroke-width": 1.1, opacity: 0.6 }, p); }
    if (kind === "crack") S("path", { d: "M0 16L18 11L30 20L46 16M18 11L14 0M30 20L25 46M0 37L27 34M46 38L28 32", fill: "none", stroke: ink, "stroke-width": 1, opacity: 0.7 }, p);
  }
  // Fatiga de una zapata: el terreno no se agrieta por repetición, sino que baja un poco más cada vez. Lo que se cansa es su armadura.
  // Acero: curva del Eurocódigo 2 para barras rectas (162,5 MPa a un millón de ciclos, pendientes 5 y 9). Se supone armada justa: 310 MPa con toda la carga.
  const USO = { pasarela: [500, 40, "pasos de grupos"], pila: [2000, 25, "camiones"], pilono: [2000, 15, "camiones"], grua: [100, 70, "izados"], nave: [100, 40, "cargas"] };
  const baja = (r) => (isFinite(r.asi) ? (2.5 * r.p) / r.asi : 0);
  function cansa(o, r) {
    const s = 3.1 * o.psi, Nf = 1e6 * (162.5 / s) ** (s > 162.5 ? 5 : 9), an = o.n * 365, vida = Nf / an, s1 = baja(r), sN = (a) => s1 * (1 + (o.psi / 100) * 0.2 * Math.log10(Math.max(1, a * an))), nom = USO[o.carga][2], fin = Math.min(100, vida), rec = solve({ ...o, fat: false }), S = Math.min(1.9, Math.max(0.45, 0.35 * r.B)), dur = Math.max(1.3, CEDE[o.suelo][1]);
    const f = { ...Colapso.cansancio(vida, an, nom, s1 ? (a) => "ha bajado " + nf(sN(a), 1) + " cm" : null), id: "fatiga", nf: Nf, u: 1, S, suelo: o.suelo, carga: o.carga, v: r, o: { ...o }, fin: o.carga === "pila" ? Math.max(0.12, Math.atan2(2.8 - S, 5)) : o.carga === "grua" ? 0.34 : 0.2, cae: dur, aviso: "Pasan los años", titulo: "Se ha roto por fatiga", final: "100 años y sigue en pie" };
    if (o.carga === "grua") { f.mastil = Colapso.caida({ a: 0.03, w: 0.16, L: 24, fin: Math.PI / 2 }); f.cae = Math.max(dur, f.mastil.T); } f.dur = f.cae + 1.7;
    f.que = "La armadura de la zapata. Cada ciclo le cambia la tensión unos " + nf(s, 0) + " MPa. Un solo ciclo no la rompe, pero tras " + Colapso.muchos(Nf) + " ciclos las barras se rompen y la zapata se parte por la mitad."; f.por = "La carga nunca pasó de lo que resiste la zapata. La rotura se debe a la repetición: una grieta muy pequeña en el acero crece en cada ciclo, hasta que la sección restante es insuficiente."; f.real = "El suelo no se rompe así: se asienta un poco más con cada repetición, cada vez menos." + (s1 ? " Aquí habría pasado de " + nf(s1, 1) + " a " + nf(sN(fin), 1) + " cm." : "") + " Esa cuenta es orientativa. En cimientos normales la fatiga casi nunca es determinante."; f.fix = "Con más armadura, para que cada barra trabaje menos. Bajar la tensión a la mitad multiplica la vida por más de 30. También ayuda que la parte variable de la carga sea menor.";
    f.arreglar = () => { st.psi = USO[o.carga][1]; st.fat = false; if (!(rec && rec.ok)) st.suelo = "arena_densa"; st.B = null; sync(); update(); }; return f;
  }
  // Postura de la estructura y del terreno en cada instante del colapso. Medidas en píxeles.
  function ruina(c, { W, H, k, y0, yb, yt, x0, x1, bw, cx, v, o }) {
    const f = c.f, d = f.fat && c.fase !== "cae" && c.fase !== "caida" ? 0 : c.d, t = c.t, vu = f.id === "vuelco", cae = c.fase === "cae" || c.fase === "caida", { suave, tope, azar } = Colapso, ro = f.suelo === "roca", ar = f.suelo.startsWith("arcilla"), punz = f.suelo === "arena_suelta";
    const mal = Math.min(1, Math.max(0, (f.u - 1) / 1.6)), q = cae ? (vu ? tope((f.giro.en(t) - 0.035) / (f.fin - 0.035), 0, 1) : ar ? suave(t / f.cae) : tope(t / (f.carga === "grua" ? CEDE[f.suelo][1] : f.cae), 0, 1) ** 2) : 0, qs = vu ? 0 : q;
    const S1 = f.S, sink = (0.13 * d * S1 + 0.87 * qs * S1) * k, th = vu ? (cae ? f.giro.en(t) : 0.035 * d * d) : 0.035 * d * d * (punz ? 0.4 : 1) + (f.fin - 0.035) * q, px = vu ? x1 : cx, py = yb, gr = (a) => (a * 180) / Math.PI;
    const pose = `translate(0 ${sink.toFixed(2)}) rotate(${gr(th).toFixed(3)} ${px} ${py})`, punto = (x, y) => { const X = x - px, Y = y - py, a = Math.cos(th), b = Math.sin(th); return [px + X * a - Y * b, py + X * b + Y * a + sink]; };
    const roto = f.carga === "pila" && cae ? suave((t - f.cae * (vu ? 1 : 0.92)) / 0.45) : 0; let poseM = pose, codo = null; if (f.mastil && cae) { // el mástil se dobla justo encima del suelo; la parte de abajo sigue anclada a la zapata
      const m = f.mastil.en(t), mas = Math.max(0, m - th), p0 = punto(cx + 0.6 * k, y0 - 0.5 * k), baja = (y0 - 2 - p0[1]) * suave((mas + th) / 1.5); codo = [p0[0], p0[1] + baja]; poseM = `translate(0 ${baja.toFixed(1)}) rotate(${gr(mas).toFixed(3)} ${p0[0].toFixed(1)} ${p0[1].toFixed(1)}) ` + pose; }
    // superficie del terreno: se hunde encima de la zapata y se abomba a los lados
    const hv = vu || punz || ro ? 0 : Math.min(0.55 * k, bw * 0.09) * (0.45 * suave(d) + 0.55 * qs), cr = (vu ? 0 : 0.85 * sink) + (punz ? 0.1 * sink : 0), sup = []; for (let x = 0; x <= W + 4; x += 4) { const u = (x - cx) / (bw / 2), g = (m, s) => Math.exp(-(((x - m) / s) ** 2)); let y = y0 - hv * (1.5 * g(x1 + bw * 0.42, bw * 0.34) + 0.75 * g(x0 - bw * 0.42, bw * 0.34)); const dentro = 1 - tope((Math.abs(u) - 0.98) * 5, 0, 1); y += cr * dentro + (dentro && dentro < 1 ? (azar(x, 5) - 0.5) * cr * 0.25 : 0) + (qs && dentro === 1 ? (azar(x, 9) - 0.5) * 5 * qs : 0); if (vu && x > x0 - 6 && x < x1) y -= (x1 - Math.max(x, x0)) * Math.tan(th) * 0.5 + (azar(x, 5) - 0.5) * 24 * (th - 0.035 * d * d > 0.01 ? th : 0) * 0.3; sup.push([x, y]); }
    // hueco oscuro que deja la zapata al girar
    const A = punto(x0, yb), B = punto(x0, yt), CC = punto(x1, yb), hueco = vu ? `M${x1} ${yb}L${x0} ${yb}L${A[0]} ${A[1]}Z` : `M${x0} ${y0 + cr}L${x0 - 2} ${yb}L${A[0]} ${A[1]}L${B[0]} ${B[1]}L${Math.max(x0, B[0]) + 1} ${y0 + cr + 3}Z M${x0} ${yb}L${A[0]} ${A[1]}L${CC[0]} ${CC[1]}L${x1} ${yb}Z`;
    // grietas: siguen las superficies por las que resbala el terreno
    const G = [], w = 0.8 + 2.2 * d + 1.2 * qs, ext = Math.min(bw * 1.25, W * 0.42), pr = Math.min(bw * 0.75, H - yb - 8), curva = (s, L) => Array.from({ length: 13 }, (_, i) => { const a = i / 12; return [cx - s * bw * 0.5 + s * (bw + L) * a, yb + pr * Math.sin(Math.PI * Math.min(1, a * 1.02)) ** 0.9 * (1 - 0.25 * a) - (yb - y0) * a ** 3]; });
    if (vu) { for (let i = 0; i < 4; i++) { const x = x0 - 6 - i * bw * 0.09; G.push([[[x, y0], [x + 5 * (i % 2 ? 1 : -1), y0 + (yb - y0) * (0.8 - i * 0.16)]], d * 1.4 - i * 0.2, w * 0.8, i + 2, 8]); } G.push([[[x1, yb], [x1 + bw * 0.2, yb + 22], [x1 + bw * 0.42, yb + 26]], d * 1.2, w, 11, 9], [[[x1, yb], [x1 - bw * 0.12, yb + 30]], d * 1.2 - 0.2, w, 12, 9]); }
    else if (ro) for (let i = 0; i < 11; i++) { const a = 0.12 + (i / 10) * (Math.PI - 0.24), l = Math.min(bw * (0.6 + 0.8 * azar(i, 4)), 150) + 26, sx = cx + (azar(i, 2) - 0.5) * bw * 0.9; G.push([[[sx, yb], [sx + Math.cos(a) * l * 0.5, yb + Math.sin(a) * l * 0.4], [sx + Math.cos(a + 0.3 * (azar(i, 3) - 0.5)) * l, yb + Math.sin(a) * l * 0.85]], d * 1.7 - azar(i, 6) * 0.6, w * (0.5 + 0.7 * azar(i, 8)), i + 20, 13]); }
    else if (punz) { for (const s of [-1, 1]) { const x = cx + s * bw / 2; G.push([[[x, yb], [x + s * 3, y0]], d * 1.3, w, 31 + s, 7], [[[x, yb], [x + s * bw * 0.12, yb + pr * 0.55]], d * 1.2 - 0.15, w * 0.7, 35 + s, 9]); } }
    else { G.push([curva(1, ext), d * 1.25, w * 1.15, 41, ar ? 4 : 10]); if (!ar) G.push([curva(-1, ext * 0.8), d * 1.2 - 0.2, w * 0.7, 43, 10], [[[x0, yb], [cx, yb + pr * 0.62], [x1, yb]], d * 1.4 - 0.1, w * 0.7, 44, 8]); }
    if (!vu && !punz) for (let i = 0; i < 6; i++) { const s = i % 2 ? -1 : 1, x = cx + s * (bw / 2 + ext * (0.12 + 0.15 * i)), l = (yb - y0) * (0.35 + 0.5 * azar(i, 7)); G.push([[[x, y0 - hv * 0.6], [x + (azar(i, 9) - 0.5) * 18, y0 + l]], d * 1.5 - 0.25 - 0.1 * i, w * 0.75, 51 + i, 8]); }
    // golpes: dónde y cuándo salen polvo y escombro
    const golpes = [], tq = vu && f.giro ? f.giro.T : f.cae * (f.carga === "grua" ? 0.4 : 0.92), z = Math.max(26, Math.min(70, k * 1.5)); if (!vu) golpes.push([x0, y0, 0.05, z * 0.7, 1], [x1, y0, 0.12, z * 0.8, 2], [cx, y0, CEDE[f.suelo][1] * 0.8, z, 3]); else golpes.push([x0, y0, 0.05, z * 0.6, 1], [x1, y0, tq * 0.9, z, 2]);
    if (f.carga === "pila") golpes.push([cx + 5 * k, y0, tq, z * 1.3, 4]); if (f.carga === "pasarela") golpes.push([cx, y0, tq * 0.95, z * 1.2, 4]); if (f.carga === "pilono") golpes.push([Math.min(W - 40, cx + 5 * k), y0, tq * 0.9, z, 4]); if (f.mastil) for (let i = 0; i < 4; i++) golpes.push([cx + (1.5 + i * 1.7) * k, y0, f.mastil.T, z * 1.1, 5 + i]);
    const gol = cae ? golpes.map((g) => [g[2], 1.6]).concat([[f.mastil ? f.mastil.T : tq, f.mastil ? 13 : 9]]) : [];
    // si te pasas mucho, las grietas se ramifican por todas partes
    if (!vu) for (let i = 0; i < Math.round(mal * 26); i++) { const a = 0.1 + azar(i, 61) * (Math.PI - 0.2), l = bw * (0.5 + 1.5 * azar(i, 62)), sx = cx + (azar(i, 63) - 0.5) * bw * 1.1; G.push([[[sx, yb + 3], [sx + Math.cos(a) * l * 0.55, yb + Math.sin(a) * l * 0.4], [sx + Math.cos(a) * l, yb + Math.sin(a + 0.35 * (azar(i, 64) - 0.5)) * l * 0.8]], d * 1.8 - azar(i, 65) * 0.7, w * 0.6, 70 + i, 14]); }
    // movimiento de cada grano: baja con la zapata, sale por los lados y sube. La presión se concentra debajo o en el borde sobre el que gira
    const tipo = ro ? "roca" : ar ? "arcilla" : punz ? "suelta" : f.suelo === "grava" ? "grava" : "arena", paso = Math.max(W < 480 ? 8 : 11, Math.min(24, bw * (ro ? 0.2 : f.suelo === "grava" ? 0.16 : 0.115))), gx = bw * 1.05 + 20, gy = Math.min(H - yb, bw * 1.15 + 14), nz = vu ? 0.3 * bw : 0, ap = f.fat ? qs : Math.min(1, d * 1.05);
    const suelta = { x0: Math.max(0, cx - bw / 2 - gx), x1: Math.min(W, cx + bw / 2 + gx), y0: y0 + 2, y1: Math.min(H, yb + gy), paso, tipo, tono: css(TIERRA[f.suelo][0]),
      borde: (x, y) => Math.min(1, (1 - Math.max(0, Math.abs(x - cx) - bw / 2) / gx) * 1.3) * Math.min(1, 1.35 - Math.max(0, y - yb) / gy), fuera: (x, y) => Math.abs(x - cx) < bw / 2 && y < yb,
      mueve: (x, y) => { const j = azar(x, y); if (vu) { const X = x - x1, Y = y - yb, D = Math.hypot(X, Y) || 1, e = Math.exp(-((D / nz) ** 1.5)), z = e * (0.5 * d + 3.2 * q) * bw * 0.055; return [(X / D) * z + (X > 0 ? z * 0.6 : 0), (Y > 0 ? (Y / D) * z : -z * 0.9 * (X > 0 ? 1 : 0)), Math.min(1, Math.exp(-((D / (bw * (0.16 + 0.16 * q))) ** 2)) * (0.75 * ap + 0.7 * q) + 0.1 * j * ap)]; }
        const a = (x - cx) / (bw / 2), b = (y - yb) / bw, de = Math.abs(a) < 1.02, sg = a < 0 ? -1 : 1, baja1 = b >= 0 ? sink * Math.exp(-1.5 * b) * (de ? 1 : Math.exp(-3 * (Math.abs(a) - 1))) : 0, lat = punz ? 0.12 : ro ? 0.25 : 0.75, sal = b >= 0 ? sg * sink * lat * Math.min(1, Math.abs(a)) * Math.exp(-1.2 * b) : sg * sink * 0.12, sube = de || punz ? 0 : -hv * 1.4 * Math.exp(-((Math.abs(a) - 1.8) ** 2) * 1.4) * (sg > 0 ? 1 : 0.5) * Math.exp(-Math.max(0, b)), P = b < -0.05 ? 0 : Math.exp(-((a * 0.85) ** 4)) * Math.exp(-2.1 * Math.max(0, b)); return [sal + (j - 0.5) * 2 * ap * P, baja1 + sube, Math.min(1, P * (0.55 * ap + 0.55 * qs + 0.35 * mal * ap))]; } };
    return { granos: d > 0.01 || cae ? suelta : null, mal, fat: f.fat, seg: f.fat ? c.d * f.T : 0, df: c.d, fase: c.fase, d, t, q, S: S1, vuelco: vu, pose, poseM, punto, sup, hueco, grietas: G, golpes, gol, roto, codo };
  }
  // v: valores que se dibujan (pueden ser intermedios durante la animación)
  function scene(svg, v, o) {
    const col = ui && ui.col && svg === ui.svg && ui.col.f ? ui.col : null; if (col) { v = col.f.v; o = col.f.o; } // durante un colapso se dibujan los datos con los que empezó
    clear(svg);
    const W = svg.clientWidth || 600, ver = CARGAS[o.carga] || CARGAS.pila, k = W / ver.ancho, y0 = o.mini ? 132 : W < 420 ? 176 : W < 480 ? 208 : 236, H = Math.round(o.mini ? y0 + v.D * k + 74 : y0 + (5 * W) / 13 + 82), id = "e" + ++uid; // k: píxeles por metro, fija para cada estructura
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const C = { ink: css("--ink"), mut: css("--mut"), red: css("--red"), blue: css("--blue"), conc: css("--conc"), fig: css("--fig"), steel: css("--steel") }; let G = svg; // G: grupo en el que se dibuja
    const cx = W * 0.5, [tone, pt] = TIERRA[o.suelo] || TIERRA.arena_media;
    const defs = S("defs", {}, svg); pattern(defs, id + "p", pt);
    const bxx = cx + v.e * k, gr = S("radialGradient", { id: id + "b", gradientUnits: "userSpaceOnUse", cx: 0, cy: 0, r: 1, gradientTransform: `translate(${bxx} ${y0 + v.D * k}) scale(${v.b * k * 0.72} ${Math.min(v.b * k * 1.5, (H - y0 - v.D * k) * 1.02)})` }, defs); for (const [o2, a] of [[0, 0.62], [0.45, 0.34], [0.75, 0.12], [1, 0]]) S("stop", { offset: o2, "stop-color": C.red, "stop-opacity": a }, gr);
    const R = (x, y, w, h, f, st, sw) => S("rect", { x, y, width: Math.max(0, w), height: Math.max(0, h), fill: f, ...(st ? { stroke: st, "stroke-width": sw || 1.4 } : {}) }, G);
    const L = (x1, y1, x2, y2, c, w, ex) => S("line", { x1, y1, x2, y2, stroke: c, "stroke-width": w || 1.4, "stroke-linecap": "round", ...ex }, G);
    const P = (d, c, w, f, ex) => S("path", { d, stroke: c || "none", "stroke-width": w || 1.4, fill: f || "none", "stroke-linejoin": "round", ...ex }, G);
    const T = (x, y, s, q) => { const { it, halo, ...z } = q || {}; const t = S("text", { x, y, "font-size": 13, "text-anchor": "middle", fill: C.ink, "font-family": it ? "Literata,Georgia,serif" : "Overpass,system-ui,sans-serif", ...(it ? { "font-style": "italic" } : {}), ...(halo ? { stroke: C.fig, "stroke-width": 4, "paint-order": "stroke" } : {}), ...z }, G); t.textContent = s; return t; };
    const A = (x1, y1, x2, y2, c, w) => { const a = Math.atan2(y2 - y1, x2 - x1), z = 4 + w * 1.7; L(x1, y1, x2 - Math.cos(a) * z * 0.7, y2 - Math.sin(a) * z * 0.7, c, w); P(`M${x2} ${y2}L${x2 - z * Math.cos(a - 0.45)} ${y2 - z * Math.sin(a - 0.45)}L${x2 - z * Math.cos(a + 0.45)} ${y2 - z * Math.sin(a + 0.45)}Z`, null, 0, c); };
    // terreno
    const bw = v.B * k, yb = y0 + v.D * k, yt = yb - v.h * k, x0 = cx - bw / 2, x1 = x0 + bw;
    const Z = col ? ruina(col, { W, H, k, y0, yb, yt, x0, x1, bw, cx, v, o }) : null, mv = Z && Z.d > 0.01, tr = Z && ((Z.d > 0.02 && !col.f.lim) || Z.fat), suelo = Z ? "M" + Z.sup.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") : `M0 ${y0}H${W}`; // tr: algo se mueve ya
    const cam = col ? Colapso.camara(svg, W, H, col, { x: cx, y: yb - 1.2 * k, z: 1.2, x2: cx + (o.carga === "grua" ? 0 : 1.5 * k), y2: y0, z2: 1.14, gol: Z.gol }) : null; if (col) { Colapso.ambiente(svg, W, y0, col, { hz: y0, m: Math.max(6, k * 0.42) }); for (const [c, op] of [[css(tone), 1], ["#1a120a", 0.42]]) R(-40, y0, W + 80, H, c).setAttribute("opacity", op); } // el fondo del hueco es tierra en sombra
    if (Z && Z.fat) Colapso.cielo(svg, W, y0, H, Z.seg + Z.t * 0.3);
    P(suelo + `V${H + 20}H0Z`, null, 0, css(tone)); P(suelo + `V${H + 20}H0Z`, null, 0, `url(#${id}p)`);
    if (o.agua) { P(`M0 ${yb}` + Array.from({ length: Math.ceil(W / 24) }, (_, i) => `q6 -5 12 0t12 0`).join("") + `V${H}H0Z`, null, 0, css("--water"), { opacity: 0.62 }); T(12, yb + 18, "agua", { "text-anchor": "start", fill: C.blue, "font-size": 12, halo: false }); }
    // bulbo de presiones: el terreno trabaja hasta unas 2 veces el ancho
    const bx = cx + v.e * k, be = Math.max(4, v.b * k);
    if (Z && Z.granos) Colapso.granos(svg, Z.granos); if (!Z || (Z.fase === "cede" && !Z.granos)) R(0, yb, W, H - yb, `url(#${id}b)`);
    P(suelo, C.ink, 1.6);
    if (mv) { P(Z.hueco, null, 0, css("--grieta"), { opacity: 0.66 }); for (const [ps, qd, w, s1, j] of Z.grietas) Colapso.grieta(svg, ps, qd, w, s1, css("--grieta"), j); }
    if (Z) { G = S("g", { transform: Z.pose }, svg); }
    // estructura por encima, cortada por arriba
    // Todo lo que está sobre el suelo mide siempre lo mismo: solo cambia la zapata
    const luz = y0 - 2.8 * k; let top = 62; // luz: altura del tablero
    if (o.carga === "grua") {
      if (Z) { G = S("g", { transform: Z.poseM }, svg); top = yt - 34 * k; } const mw = 1.2 * k, s1 = mw, y1 = Z && Z.codo ? y0 - 0.5 * k : yt; if (y1 < yt) { // tramo anclado y barras retorcidas en el codo
        G = S("g", { transform: Z.pose }, svg); for (const s of [-1, 1]) L(cx + s * mw / 2, y1, cx + s * mw / 2, yt, C.steel, 2.6); for (let y = yt, i = 0; y > y1 + 2; y -= s1, i++) L(cx + (i % 2 ? 1 : -1) * mw / 2, y, cx + (i % 2 ? -1 : 1) * mw / 2, Math.max(y1, y - s1), C.steel, 1.4); P(`M${cx - mw / 2} ${y1}q${-0.05 * k} ${-0.3 * k} ${0.22 * k} ${-0.42 * k}`, C.steel, 2.6); P(`M${cx - mw / 2} ${y1 + 0.3 * k}q${0.5 * k} ${-0.1 * k} ${0.55 * k} ${-0.5 * k}M${cx + mw / 2} ${y1}q${0.24 * k} ${0.02 * k} ${0.2 * k} ${0.3 * k}`, C.steel, 1.4); G = S("g", { transform: Z.poseM }, svg); }
      for (const s of [-1, 1]) L(cx + s * mw / 2, top, cx + s * mw / 2, y1, C.steel, 2.6);
      for (let y = y1, i = 0; y > top + 1; y -= s1, i++) { const y2 = Math.max(top, y - s1); L(cx + (i % 2 ? 1 : -1) * mw / 2, y, cx + (i % 2 ? -1 : 1) * mw / 2, y2, C.steel, 1.4); L(cx - mw / 2, y2, cx + mw / 2, y2, C.steel, 1.4); }
    } else if (o.carga === "nave") { // pilar de acero en H, visto por el alma, con su placa de base; sigue hacia arriba
      const a = 0.42 * k, yp = y0 - 0.12 * k; top = Z ? y0 - 6 * k : 62; R(cx - 0.45 * k, yp, 0.9 * k, yt - yp + 1, C.conc, C.ink); R(cx - 0.36 * k, yp - 0.09 * k, 0.72 * k, 0.09 * k, C.steel, C.ink, 1); R(cx - a / 2, top, a, yp - 0.09 * k - top, C.fig, C.steel, 1.4); for (const s of [-1, 1]) R(cx + s * (a / 2 - 0.035 * k) - 0.035 * k, top, 0.07 * k, yp - 0.09 * k - top, C.steel);
    } else if (o.carga === "pilono") {
      const t = 2.2 * k; const m = Z ? 2.6 : 1, yc = y0 - (y0 - top) * m; P(`M${cx - t / 2} ${yt}V${y0}L${cx - t / 2 + 34 * m} ${yc}H${cx + t / 2 + 26 * m}L${cx + t / 2} ${y0}V${yt}Z`, C.ink, 1.4, C.fig);
      if (!Z) { for (let i = 1; i < 7; i++) L(cx + t / 2 + 26 * (1 - (8 * i) / (y0 - top)), top + 8 * i, W + 6, top + 6 + i * ((y0 - top - 26) / 6) * 0.86, C.red, 1.1); R(cx + t / 2, y0 - 16, W, 7, C.conc, C.ink, 1); }
      else { // los cables se van soltando y el tablero, que se queda sin ellos, cae sobre el terreno
        G = svg; const q = Z.q; for (let i = 1; i < 7; i++) { const p0 = Z.punto(cx + t / 2 + 26 * (1 - (8 * i) / (y0 - top)), top + 8 * i), y2 = top + 6 + i * ((y0 - top - 26) / 6) * 0.86, roto = q > 0.12 + i * 0.09, z = Math.min(1, (q - 0.12 - i * 0.09) * 3); if (!roto) L(p0[0], p0[1], W + 6, y2, C.red, 1.1 + 1.2 * Z.d); else { const l = 70 + 12 * i, b1 = Math.sin(Z.t * 9 + i) * 12 * Math.exp(-Z.t); P(`M${p0[0]} ${p0[1]}q${14 + 20 * (1 - z)} ${l * 0.45} ${b1 + 8 + 46 * (1 - z)} ${l * (0.6 + 0.4 * z)}`, C.red, 1.3); } }
        const cae = Colapso.suave((q - 0.3) / 0.6); P(`M${cx + t / 2 + 4 + 14 * cae} ${y0 - 16 + 9 * cae + Z.d * 2}L${W + 6} ${y0 - 16 - 3 * cae}v7L${cx + t / 2 + 4 + 14 * cae} ${y0 - 9 + 9 * cae + Z.d * 2}Z`, C.ink, 1, C.conc); G = S("g", { transform: Z.pose }, svg); }
    } else if (o.carga === "pasarela") {
      top = luz; R(cx - 0.2 * k, top + 0.2 * k, 0.4 * k, yt - top - 0.2 * k, C.conc, C.ink); if (Z) { // el tablero se queda sin apoyo en el centro y se dobla en V, colgado de los otros pilares
        const p0 = Z.punto(cx, top + 0.2 * k), lim = y0 - 0.25 * k - top + Z.S * k * 0.7, dy = Math.min(lim, Math.max(p0[1] - top - 0.2 * k, Colapso.suave((Z.q - 0.1) / 0.8) * lim * (Z.vuelco ? 1 : 0.55))); G = svg;
        for (const s of [-1, 1]) { const xa = s < 0 ? -4 : W + 4, ab = Z.q > 0.35 ? 5 * s : 0, y = (x) => top + dy * Colapso.tope(1 - Math.abs(x - cx) / (W * 0.62), 0, 1); P(`M${xa} ${y(xa)}L${cx + ab} ${y(cx)}v${0.25 * k}L${xa} ${y(xa) + 0.25 * k}Z`, null, 0, C.steel); L(xa, y(xa) - k, cx + ab, y(cx) - k, C.steel, 2); for (let i = 0; i <= 7; i++) { const x = cx + s * i * k + (i ? 0 : ab); if (x > -4 && x < W + 4) L(x, y(x) - k, x, y(x), C.steel, 1.1); } } G = S("g", { transform: Z.pose }, svg);
      } else { R(-4, top, W + 8, 0.25 * k, C.steel); L(-4, top - k, W + 4, top - k, C.steel, 2); for (let x = cx - 7 * k; x <= W + 4; x += k) L(x, top - k, x, top, C.steel, 1.1); }
      if (!Z) { const yl = top + 0.25 * k + 17; T(10, yl, "← sigue", { "text-anchor": "start", "font-size": 12, fill: C.mut }); T(W - 10, yl, "sigue →", { "text-anchor": "end", "font-size": 12, fill: C.mut }); }
    } else {
      const aw = 0.9 * k, h1 = 1.1 * k, dw = 10 * k; top = luz - h1; R(cx - aw / 2, luz - 2, aw, yt - luz + 2, C.conc, C.ink); const ro = Z ? Z.roto : 0, jx = cx + 1.75 * k, G0 = G, GD = ro > 0 ? S("g", { transform: `rotate(${-4.5 * ro} ${jx} ${top})` }, G) : G; // GD: voladizo que se parte al tocar el suelo
      if (ro > 0) { const zz = [0, 0.13, -0.05, 0.16, 0.02, 0.12, 0.05].map((q, n) => [jx + (n ? q * k : 0), top + (n / 6) * h1]), bo = (r) => (r ? [...zz].reverse() : zz).map((p) => p.map((q) => q.toFixed(1)).join(" ")).join("L"); for (const [q, w] of [[0.3, 1], [0.62, 1.3], [0.9, 1.3]]) P(`M${jx - 0.5 * k} ${top + q * h1}L${jx + 0.05 * k} ${top + q * h1}q${0.2 * k * ro} ${0.1 * k * ro} ${0.55 * k} ${-0.06 * k * ro}`, C.steel, w); P(`M${cx - dw / 2} ${top}L${bo()}H${cx - 2 * k}L${cx - dw / 2} ${top + 0.3 * k}Z`, C.ink, 1.4, C.conc); G = GD; P(`M${cx + dw / 2} ${top}V${top + 0.3 * k}L${cx + 2 * k} ${luz}L${bo(1)}Z`, C.ink, 1.4, C.conc); G = G0; const gc = css("--grieta"); for (const [x, y, a, l, n] of [[1.5, 0.1, 1.9, 0.7, 3], [1.2, 0.05, 1.7, 0.55, 5], [-1.1, 0, 1.35, 0.5, 7], [-1.8, 0, 1.5, 0.4, 9]]) Colapso.grieta(G, [[cx + x * k, top + y * k], [cx + x * k + Math.cos(a) * l * k, top + y * k + Math.sin(a) * l * k]], ro * 1.2, 1.3, n, gc, 5); for (const n of [0, 1, 2]) Colapso.grieta(G, [[cx - aw / 2, luz + (0.25 + 0.4 * n) * k], [cx + aw * (0.25 - 0.2 * n), luz + (0.32 + 0.4 * n) * k]], ro * 1.3 - n * 0.2, 1.2, 13 + n, gc, 5); }
      else P(`M${cx - dw / 2} ${top}H${cx + dw / 2}V${top + 0.3 * k}L${cx + 2 * k} ${luz}H${cx - 2 * k}L${cx - dw / 2} ${top + 0.3 * k}Z`, C.ink, 1.4, C.conc); for (const s of [-1, 1]) { const x = cx + s * (dw / 2 - 0.35 * k), hl = 1.9 * k, cae1 = Z ? Math.sin(Z.d * 45) * 1.6 * Z.d + (s > 0 ? 16 : 5) * ro + (Z.t > 0 ? 5 * Math.sin(Z.t * 13) * Math.exp(-1.6 * Z.t) : 0) : 0, no = !Z || !Z.fat ? 0 : Math.max(0, -Math.sin(((Z.seg / 1.7 + 0.22) % 1) * 6.283)), q = S("g", { transform: `rotate(${cae1} ${x} ${top})` }, s > 0 ? GD : G); S("path", { d: `M${x} ${top}v${-hl}h${-s * 0.55 * k}`, fill: "none", stroke: C.steel, "stroke-width": 2.4 }, q); if (no > 0.1) S("path", { d: `M${x - s * 0.55 * k} ${top - hl}l${-0.9 * k} ${hl}h${1.8 * k}Z`, fill: "#ffe28a", opacity: no * 0.45 }, q); S("circle", { cx: x - s * 0.55 * k, cy: top - hl + 1, r: 3, fill: no > 0.1 ? "#ffe28a" : C.steel }, q); }
      { // furgoneta aparcada, sin nadie dentro: resbala cuando el tablero se inclina
        const vq = Z ? Z.q : 0, xv = cx + 1.1 * k + (vq > 0.45 ? ((vq - 0.45) / 0.55) ** 2 * 1.95 * k : 0), a1 = 1.75 * k, h2 = 1.7 * k, q = S("g", { transform: `translate(${xv} ${top})` }, xv > jx - k ? GD : G); S("path", { d: `M0 ${-0.25 * k}V${-h2 * 0.85}Q0 ${-h2} ${0.2 * k} ${-h2}H${a1 - 0.2 * k}Q${a1} ${-h2} ${a1} ${-h2 * 0.85}V${-0.25 * k}Z`, fill: C.red, stroke: C.ink, "stroke-width": 1.4 }, q); S("rect", { x: 0.2 * k, y: -h2 * 0.86, width: a1 - 0.4 * k, height: h2 * 0.34, fill: C.fig, stroke: C.ink, "stroke-width": 1 }, q); for (const z of [0.12, 1.38]) S("rect", { x: z * k, y: -0.32 * k, width: 0.26 * k, height: 0.32 * k, fill: C.ink }, q); for (const z of [0.3, 1.45]) S("circle", { cx: z * k, cy: -0.62 * k, r: 0.1 * k, fill: "#ffe28a", stroke: C.ink, "stroke-width": 0.7 }, q); }
      if (!Z) T(cx, top + 0.62 * k + 2, "calzada", { "font-size": 12 });
    }
    // excavación, zapata
    for (const x of [x0 - 5, x0 + bw + 5]) if (!Z && yt - y0 > 3) L(x, y0, x, yb, C.ink, 1, { "stroke-dasharray": "3 4", opacity: 0.55 });
    if (Z && Z.fat && Z.fase !== "cede") for (const s of [-1, 1]) S("path", { d: s < 0 ? `M${x0} ${yt}H${cx + 3}L${cx - 4} ${yt + v.h * k * 0.5}L${cx + 2} ${yb}H${x0}Z` : `M${x1} ${yt}H${cx + 3}L${cx - 4} ${yt + v.h * k * 0.5}L${cx + 2} ${yb}H${x1}Z`, fill: C.conc, stroke: C.ink, "stroke-width": 1.8, transform: `${Z.pose} rotate(${-s * 17 * Z.q} ${cx} ${yt})` }, svg); else S("rect", { x: x0, y: yt, width: bw, height: v.h * k, rx: 1.5, fill: C.conc, stroke: C.ink, "stroke-width": 1.8, ...(Z ? { transform: Z.pose } : {}) }, svg); G = svg;
    if (Z && Z.fat && Z.fase === "cede") { // cargas que van y vienen, con su grieta y la lupa
      const e = 0.5 + 0.5 * Math.sin(Z.seg * 9), lx = cx; A(lx, top - 16 - 34 * e - 8, lx, top - 4, C.red, 2 + 2.4 * e); if (Z.df > 0.05) Colapso.grieta(svg, [[cx, yb], [cx + 3, yt + 3]], Z.df ** 2 * 1.02, 1 + 2 * Z.df, 5, C.red, 7); const rl = W < 480 ? 34 : 50, xl = W - rl - 14, yl = Math.min(H - rl - 26, yb + rl + 16); L(cx + 4, yb - 3, xl - rl * 0.8, yl - rl * 0.6, C.ink, 1.2); Colapso.lupa(svg, xl, yl, rl, Z.df, Z.seg, false, "barra de acero"); }
    if (!tr) {
    // respuesta del suelo, solo en la zona que trabaja
    const na = Math.max(3, Math.round(be / 22)); for (let i = 0; i <= na; i++) A(bx - be / 2 + 5 + ((be - 10) * i) / na, yb + 26, bx - be / 2 + 5 + ((be - 10) * i) / na, yb + 3, C.blue, 1.6);
    T(bx, yb + 43, (isFinite(v.p) ? nf(v.p, 0) + " kPa" : "el peso cae fuera"), { fill: C.blue, "font-weight": 700, "font-size": 15, halo: true });
    // carga
    const lx = cx; if (!tr) A(lx, 6, lx, top - 4, C.red, 3.4); if (!tr) T(lx + 12, 24, fk(v.V), { fill: C.red, "font-weight": 700, "font-size": 16, "text-anchor": "start", halo: true });
    if (v.M > 1) { const r = 27, y = y0 - 30; P(`M${cx - r} ${y + 5}A${r} ${r * 0.62} 0 0 1 ${cx + r - 2} ${y - 4}`, C.red, 2.6); P(`M${cx + r + 2} ${y + 5}l-9 -6l9 -5Z`, null, 0, C.red); T(cx + r + 10, y + 4, fk(v.M) + "·m", { fill: C.red, "font-weight": 700, "text-anchor": "start", halo: true }); }
    // cotas
    const dim = (x1, y1, x2, y2, s) => { L(x1, y1, x2, y2, C.ink, 1); const h = y1 === y2; for (const [x, y] of [[x1, y1], [x2, y2]]) h ? L(x, y - 4, x, y + 4, C.ink, 1) : L(x - 4, y, x + 4, y, C.ink, 1); T((x1 + x2) / 2, (y1 + y2) / 2 + 5, s, { it: true, "font-size": 15, halo: true }); };
    dim(x0, yb + 60, x0 + bw, yb + 60, nf(v.B, 1) + " m"); dim(Math.min(W - 24, x1 + 30), y0, Math.min(W - 24, x1 + 30), yb, nf(v.D, 1) + " m");
    }
    // persona de 1,70 m, para la escala
    const ph = 1.7 * k, px = Math.max(26, W * 0.12), va = Z && !col.f.lim && !(Z.fat && Z.fase === "cede") ? Math.max(0, 1 - Z.d * 3) : 1, hd = ph * 0.075; if (y0 - ph > 4 && va > 0) { S("circle", { cx: px, cy: y0 - ph + hd, r: hd, fill: C.ink, opacity: va }, svg); P(`M${px - ph * 0.11} ${y0 - ph * 0.5}V${y0 - ph * 0.74}Q${px} ${y0 - ph * 0.88} ${px + ph * 0.11} ${y0 - ph * 0.74}V${y0 - ph * 0.5}H${px + ph * 0.07}V${y0 - 1}H${px + ph * 0.012}V${y0 - ph * 0.44}H${px - ph * 0.012}V${y0 - 1}H${px - ph * 0.07}V${y0 - ph * 0.5}Z`, null, 0, C.ink, { opacity: va }); if (!tr) T(px, y0 + 15, "1,70 m", { "font-size": 11, fill: C.ink, halo: true }); }
    if (Z && Z.fase !== "cede") { const tc = Z.t, pol = css("--polvo"), q = Colapso.posa(col); for (const [x, y, t1, s1, i] of Z.golpes) { Colapso.escombro(svg, x, y + 2, tc - t1, s1 * (0.8 + 0.5 * Z.mal), i === 4 && o.carga === "pila" ? C.conc : css(tone), i, 30); Colapso.polvo(svg, x, y, tc - t1, s1 * (1 + 0.5 * Z.mal), pol, i, { q }); if (i > 3) Colapso.cortina(svg, x, y, tc - t1, s1 * 1.2, pol, i, q); } }
    if (col) Colapso.cine(svg, cam, col);
  }

  // ---------- Calculadora ----------
  const st = { carga: "pila", suelo: "arena_media", V: 5300, e: 0, D: 2, agua: false, B: null, n: 2000, psi: 25, fat: false }; // B: lado elegido; null, el recomendado
  const PRU = [["La arena se abre", { carga: "pila", suelo: "arena_media", V: 9000, e: 0, B: 1.9 }], ["La arcilla resbala", { carga: "pila", suelo: "arcilla_firme", V: 5300, e: 0, B: 3 }], ["La roca se parte", { carga: "pilono", suelo: "roca", V: 60000, e: 0, B: 3.9 }], ["La arena suelta se compacta", { carga: "pasarela", suelo: "arena_suelta", V: 3000, e: 0, B: 1.4 }], ["La grúa vuelca", { carga: "grua", suelo: "arena_densa", V: 325, e: 2, B: 2.2 }], ["En el límite", { carga: "pila", suelo: "arena_media", V: 9000, e: 0, B: 2.2 }], ["Zapata enana", { carga: "pila", suelo: "arena_media", V: 15000, e: 0, B: 1.8 }]];
  let cur = null, raf = 0, tm = 0, ui = null;
  const lim = () => { const c = CARGAS[st.carga]; return [Math.log(c.min), Math.log(c.max)]; }, quiet = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const round2 = (v) => { const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  function icon(kind) {
    const s = S("svg", { viewBox: "0 0 60 40", "aria-hidden": "true" }), p = (d, w = 2) => S("path", { d, fill: "none", stroke: "currentColor", "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round" }, s);
    p("M4 37H56", 1.2);
    if (kind === "pasarela") { p("M6 20H54M6 12H54M6 12V20M18 12V20M30 12V20M42 12V20M54 12V20", 1.6); p("M30 20V37", 3); }
    if (kind === "pila") { p("M6 9H54L42 17H18Z"); p("M24 17V37M36 17V37", 3); }
    if (kind === "pilono") { p("M22 4L13 37", 3); p("M16 29H57"); p("M22 5L30 29M22 5L42 29M22 5L54 29M22 5L3 37H13", 1.2); }
    if (kind === "grua") { p("M20 37V9M27 37V9M20 37L27 30L20 23L27 16L20 9", 1.5); p("M7 9H56M23 9V3L52 9", 1.8); p("M8 10V16H14V10", 2.4); p("M46 9V22", 1.2); }
    return s;
  }
  function build() {
    const root = document.getElementById("calc"); if (!root) return;
    const fig = mk("figure"), svg = S("svg", { role: "img", "aria-label": "Corte a escala del cimiento calculado" }); const cap = mk("figcaption"); fig.append(svg, cap);
    const pan = mk("div", "cpan gpan"), group = (t, cls, list, name) => {
      const f = mk("fieldset", cls); f.append(mk("legend", null, t)); const w = mk("div", "ops");
      for (const [k, q] of Object.entries(list)) { if (q.oculta) continue; const l = mk("label"), i = mk("input"); i.type = "radio"; i.name = "c-" + name; i.value = k; i.checked = st[name] === k; i.onchange = () => { st[name] = k; if (name === "carga") { st.B = null; [st.n, st.psi] = USO[k]; st.V = q.V; st.e = q.e; sync(); } update(); }; l.append(i); const b = mk("span", "op"); if (name === "carga") b.append(icon(k)); else { const c = S("svg", { viewBox: "0 0 46 46", class: "sw", "aria-hidden": "true" }), d = S("defs", {}, c); c._k = k; paintSw(c, d); b.append(c); } const x = mk("span"); x.append(mk("b", null, q.n)); if (q.s) x.append(mk("small", null, q.s)); b.append(x); l.append(b); w.append(l); }
      f.append(w); return f;
    };
    const slider = (id, t, min, max, step) => { const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"), n = mk("p", "meta"); l.htmlFor = i.id = "cz-" + id; i.type = "range"; i.min = min; i.max = max; i.step = step; l.append(mk("span", null, t), o); d.append(l, i, n); return { d, i, o, n }; };
    const sV = slider("v", "Peso que llega", 0, 1, 0.001), sE = slider("e", "Par que intenta volcarla", 0, 3, 0.1), sD = slider("d", "Profundidad", 1, 5, 0.1), sB = slider("b", "Lado de la zapata", 1, 20, 0.1), rb = mk("button", "alt rec", "Volver al recomendado"); rb.type = "button"; rb.onclick = () => { st.B = null; update(); sB.i.focus(); }; sB.d.append(rb); sB.i.oninput = () => { st.B = Number(sB.i.value); update(); };
    const ag = mk("label", "chk"), ac = mk("input"); ac.type = "checkbox"; ag.append(ac, document.createTextNode("Hay agua a la altura del cimiento"));
    sV.i.oninput = () => { const [a, b] = lim(); st.V = round2(Math.exp(a + (b - a) * sV.i.value)); update(); }; sE.i.oninput = () => { st.e = Number(sE.i.value); update(); }; sD.i.oninput = () => { st.D = Number(sD.i.value); update(); }; ac.onchange = () => { st.agua = ac.checked; update(); };
    pan.append(group("¿Qué se apoya?", "gc", CARGAS, "carga"), sV.d, sE.d, group("¿Sobre qué terreno?", "gs", SUELOS, "suelo"), sD.d, ag); pan.prepend(sB.d); const og = mk("div", "msg"); og.hidden = true; og.style.gridColumn = "1/-1"; const an = Colapso.anios({ st, clave, update, texto: "Una carga que se resiste una vez puede romper la zapata si se repite mucho. Aquí el daño por fatiga lo acumula la armadura. El suelo no: solo baja un poco más.", ctl: [{ id: "cz-n", k: "n", t: "Veces al día", min: 100, max: 10000, step: 100, fmt: (v) => nf(v, 0) }, { id: "cz-p", k: "psi", t: "Parte variable del peso", min: 5, max: 90, step: 5, fmt: (v) => v + " %" }], puede: () => ui.no, fig: svg });
    const out = mk("div", "cout"); out.setAttribute("aria-live", "polite"); const left = mk("div", "cfig"); left.append(fig, out);
    const pr = mk("div", "pru"); pr.append(mk("b", "prt", "Casos de fallo:")); for (const [t, e] of PRU) { const b = mk("button", "alt", t); b.type = "button"; b.onclick = () => { ui.col.nuevo(); Object.assign(st, { agua: false, D: 2, n: USO[e.carga][0], psi: USO[e.carga][1] }, e); sync(); update(); svg.scrollIntoView({ block: "nearest", behavior: quiet() ? "auto" : "smooth" }); }; pr.append(b); }
    root.append(pr, og, left, pan, an.el); tabla(); const det = mk("details", "todo"); det.append(mk("summary", null, "Ver la cuenta paso a paso")); const pasos = mk("ol", "pasos"); det.append(pasos); root.after(det);
    ui = { svg, cap, out, sV, sE, sD, sB, rb, ac, pasos, root, an, og }; ui.col = Colapso.crea({ svg, root, pinta: () => cur && scene(svg, ui.col.f ? ui.col.f.v : cur, st) });
    new ResizeObserver(() => requestAnimationFrame(() => cur && scene(svg, cur, st))).observe(svg);
    new MutationObserver(() => { cur && scene(svg, cur, st); root.querySelectorAll(".sw").forEach((c) => { clear(c); paintSw(c, S("defs", {}, c)); }); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    sync(); update();
  }
  function paintSw(c, d) { const [tone, pt] = TIERRA[c._k], id = "w" + ++uid; pattern(d, id, pt); S("circle", { cx: 23, cy: 23, r: 22, fill: css(tone) }, c); S("circle", { cx: 23, cy: 23, r: 22, fill: `url(#${id})`, stroke: css("--mut"), "stroke-width": 1 }, c); }
  function sync() { const [a, b] = lim(); ui.sV.i.value = (Math.log(st.V) - a) / (b - a); ui.sE.i.max = CARGAS[st.carga].emax || 3; ui.sE.i.value = st.e; ui.sD.i.value = st.D; ui.ac.checked = st.agua; ui.root.querySelectorAll("input[type=radio]:not([name=c-tipo])").forEach((i) => { i.checked = st[i.name.slice(2)] === i.value; }); }
  function bar(t, u, a, main) { const d = mk("div", "chkb" + (main ? " main" : "")); const h = mk("div", "h"); h.append(mk("b", null, t), mk("span", null, nf(Math.min(999, u * 100), 0) + " %")); const m = mk("div", "meter"), i = mk("i"); i.style.width = Math.min(100, u * 100) + "%"; if (u > 1.001) i.className = "over"; m.append(i); d.append(h, m, mk("p", "meta", a)); return d; }
  const kp = (p) => (isFinite(p) ? nf(p, 0) : "∞");
  const compara = (B) => (B < 1.5 ? "como una mesa pequeña" : B < 2.6 ? "como una cama grande" : B < 3.8 ? "como un dormitorio pequeño" : B < 5.6 ? "como un salón" : B < 8 ? "como un garaje para tres coches" : B < 12 ? "como una pista de pádel de ancho" : B < 20 ? "como una cancha de baloncesto de ancho" : "enorme");
  const clave = () => JSON.stringify({ ...st, fat: 0 });
  function update() {
    if (st.fat && st.fat !== clave()) st.fat = false; if (ui.de && (st.V !== ui.de.V || st.e !== ui.de.e || (st.carga !== "grua" && st.carga !== "nave"))) ui.de = null; ui.og.hidden = !ui.de; const M = st.V * st.e, rec = solve({ ...st, M }); if (!rec) return; const mB = minB(st.V); if (st.B != null) st.B = Math.max(mB, st.B); const r = st.B == null ? rec : evalua({ ...st, M }, st.B), { sV, sE, sD, out, pasos, svg, sB, rb } = ui; sB.i.min = mB; sB.i.max = Math.min(20, Math.max(8, Math.ceil(rec.B * 1.5))); sB.i.value = r.B; sB.o.textContent = nf(r.B, 1) + " m"; sB.n.textContent = st.B == null && !rec.ok ? "Es la mayor que se comprueba, y no cumple." : st.B == null ? "Es el tamaño recomendado. Muévelo para elegirlo tú y ver qué ocurre si es insuficiente." : "Lo has elegido tú. Recomendado: " + (rec.ok ? nf(rec.B, 1) + " m." : "ninguno, no basta una zapata."); rb.hidden = st.B == null;
    sV.o.textContent = fk(st.V); sV.n.textContent = "Unas " + ton(st.V) + " toneladas" + (st.V >= 3000 ? ", como " + nf(st.V / 392, 0) + " camiones cargados." : st.V >= 250 ? ", como " + nf(st.V / 14.7, 0) + " coches." : ".");
    sE.o.textContent = st.e ? fk(M) + "·m" : "nada"; sE.n.textContent = st.e ? "Como si el peso estuviera " + nf(st.e, st.e < 0.95 ? 2 : 1) + " m fuera del centro." : "El peso está centrado."; sD.o.textContent = nf(st.D, 1) + " m"; sD.n.textContent = r.D > st.D + 0.01 ? "La zapata es tan gruesa que hay que bajar a " + nf(r.D, 1) + " m." : "Hasta la base de la zapata.";
    ui.cap.textContent = CARGAS[st.carga].t + " La persona y la estructura no cambian de tamaño: crece o encoge la zapata.";
    clear(out); const big = mk("p", "cbig", r.ok || st.B != null ? nf(r.B, 1) + " × " + nf(r.B, 1) + " m" : "Más de 20 m de lado"); out.append(big);
    if (r.ok || st.B != null) out.append(mk("p", "csub", "Zapata cuadrada de " + nf(r.h, 1) + " m de canto (grosor), " + compara(r.B) + ". Son " + nf(r.vol, r.vol < 10 ? 1 : 0) + " m³ de hormigón: " + (r.vol <= 8 ? "un camión hormigonera." : nf(Math.ceil(r.vol / 8), 0) + " camiones hormigonera.")), mk("p", "csub", "Precio estimado: " + (r.vol * EUR < 1000 ? "unos " + nf(Math.round((r.vol * EUR) / 10) * 10, 0) : "unos " + nf(round2(r.vol * EUR), 0)) + " €, a " + EUR + " € por m³ de hormigón armado. No incluye excavar, el encofrado ni los impuestos."));
    if (window.Pilotes && (!rec.ok || (rec.B > 7 && st.suelo !== "roca"))) out.append(Pilotes.aviso({ ...st, M }, rec));
    const s = SUELOS[st.suelo], g = mk("div", "chks"), why = { hund: "Que el suelo no se rompa", asi: "Que no baje más de 2,5 cm", vue: "Que no vuelque" };
    g.append(bar(why.hund, r.u.hund, kp(r.p) + " de " + nf(r.hund, 0) + " kPa", r.manda === "hund"));
    g.append(isFinite(r.asi) ? bar(why.asi, r.u.asi, kp(r.p) + " de " + nf(r.asi, 0) + " kPa", r.manda === "asi") : bar(why.asi, 0, "En roca casi no baja", false));
    g.append(M ? bar(why.vue, r.u.vue, "Seguridad " + nf(Math.min(99, r.fv), 1) + ", mínimo 2", r.manda === "vue") : bar(why.vue, 0, "Sin momento, no vuelca", false)); out.append(g);
    if (r.ok && st.B == null) out.append(mk("p", "meta", (r.B <= 1.05 ? "Es el tamaño mínimo que usa la calculadora." : r.manda === "asi" ? "La comprobación determinante es el asiento: el suelo resistiría más presión, pero descendería demasiado." : r.manda === "hund" ? "La comprobación determinante es el hundimiento." : "La comprobación determinante es el vuelco: exige anchura y peso.")));
    clear(pasos); const li = (b, t) => { const l = mk("li"); l.append(mk("b", null, b + " ")); t.split("ensayo SPT").forEach((x, i) => { if (i) { const a = mk("a", null, "ensayo SPT"); a.href = "#spt"; l.append(a); } l.append(document.createTextNode(x)); }); pasos.append(l); };
    li("Peso total.", "Llegan " + fk(r.V) + " y se suman " + fk(r.W) + " de la zapata y de la tierra que tiene encima: " + fk(r.R) + ".");
    if (M) li("Ancho eficaz.", "El momento equivale a mover el peso total e = M / V = " + nf(r.e, 2) + " m. Solo cuenta un ancho B* = B − 2e = " + nf(r.b, 1) + " m.");
    li("Presión.", "V es ese peso total" + (M ? "" : ", y B* es el lado entero, porque el peso cae en el centro") + ". p = V / (B* · B) = " + nf(r.R, 0) + " / (" + nf(r.b, 1) + " · " + nf(r.B, 1) + ") = " + kp(r.p) + " kPa.");
    if (s.p) li("Roca.", "Se toma el valor orientativo del Código Técnico para roca con grietas separadas más de 30 cm: 1 MPa.");
    else if (s.su) { li("Hundimiento.", "En arcilla, a corto plazo: (γ·D + 5,14 · su · sc) / 3 = (" + nf(r.q, 0) + " + 5,14 · " + s.su + " · " + nf(r.sc, 2) + ") / 3 = " + nf(r.hund, 0) + " kPa."); li("Asiento.", "Con la fórmula elástica y E = " + s.E / 1000 + " MPa, bajaría 2,5 cm con " + nf(r.asi, 0) + " kPa."); }
    else { li("Hundimiento.", "Con un rozamiento φ = " + s.fi + "°, Nq = " + nf(r.Nq, 1) + " y Nγ = " + nf(r.Ng, 1) + ". El suelo se rompería con ph = q · Nq · sq + ½ · γ · B* · Nγ · sγ = " + nf(r.q, 0) + " · " + nf(r.Nq, 1) + " · " + nf(r.sq, 2) + " + ½ · " + r.g1 + " · " + nf(r.b, 1) + " · " + nf(r.Ng, 1) + " · " + nf(r.sg, 2) + " = " + nf(r.ph, 0) + " kPa. Entre 3 de seguridad: " + nf(r.hund, 0) + " kPa."); li("Asiento.", "Con N = " + s.N + " golpes en el ensayo SPT, bajaría 2,5 cm con 8 · N · fB · fD · fL = 8 · " + s.N + " · " + r.f.map((x) => nf(x, 2)).join(" · ") + " = " + nf(r.asi, 0) + " kPa."); }
    if (M) li("Vuelco.", "Momento que sujeta entre momento que vuelca: " + nf(r.R, 0) + " · " + nf(r.B / 2, 2) + " / " + nf(M, 0) + " = " + nf(r.fv, 1) + ". Se pide 2.");
    li("Resultado.", "Se prueba desde 1 m y se crece de 10 en 10 cm hasta que se cumple todo."); { const l = mk("li"), a = mk("a", null, "Qué significa cada letra y de dónde sale cada fórmula"); a.href = "#calc-como"; l.append(a); pasos.append(l); }
    // animación corta entre el tamaño anterior y el nuevo
    const to = { B: r.B, D: r.D, h: r.h, a: r.a, e: r.e, b: r.b, p: r.p, V: r.V, M }, from = cur || to, t0 = performance.now(); cancelAnimationFrame(raf);
    const o = { ...st, M }, es = fallo({ ...o, fat: false }, r); ui.no = es && !es.lim ? "Antes tiene que resistir la carga estática." : ""; if (ui.no) st.fat = false; o.fat = st.fat; ui.an.sync(); const fl = st.fat ? fallo(o, r) : es, key = JSON.stringify(st), baj = baja(r), col = ui.col; let nota = { t: "Resiste con margen", p: "Cumple las tres comprobaciones." };
    if (!r.ok) nota = r.p > r.hund || r.fv < FV ? { justo: 1, t: "Resiste, pero sin margen", p: r.fv < FV ? "La seguridad frente al vuelco es insuficiente. No sería admisible en un proyecto." : "El suelo aún no se rompe, pero la seguridad es " + nf((FH * r.hund) / r.p, 1) + " y se pide 3." } : { justo: 1, t: "No se cae, pero baja unos " + nf(baj, baj < 10 ? 1 : 0) + " cm", p: "Más de los 2,5 cm permitidos: se inclinan suelos y se atascan puertas mucho antes de caerse." };
    col.revisa(fl, key, nota); if (col.fase === "cae" || col.f) { cur = { B: r.B, D: r.D, h: r.h, a: r.a, e: r.e, b: r.b, p: r.p, V: r.V, M }; if (quiet()) { scene(svg, cur, st); } if (col.f) return; }
    if (!cur || quiet() || !svg.clientWidth) { cur = to; scene(svg, cur, st); return; }
    const step = (t) => { const x = Math.min(1, Math.max(0, (t - t0) / 320)), q = 1 - (1 - x) ** 3; cur = {}; for (const n in to) cur[n] = from[n] + (to[n] - from[n]) * q; cur.V = to.V; cur.M = to.M; cur.p = to.p; scene(svg, cur, st); if (x < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); clearTimeout(tm); tm = setTimeout(() => { cancelAnimationFrame(raf); cur = to; scene(svg, cur, st); }, 420);
  }
  function abrir({ exacto, origen, vuelve, ...o }) { Object.assign(st, o); const c = CARGAS[st.carga]; st.B = null; [st.n, st.psi] = USO[st.carga]; st.V = Math.min(c.max, Math.max(c.min, exacto ? st.V : round2(st.V))); st.e = Math.min(c.emax || 3, exacto ? st.e : Math.round(st.e * 10) / 10);
    ui.de = origen ? { V: st.V, e: st.e } : null; if (origen) { clear(ui.og); const a = mk("a", null, vuelve ? vuelve[0] : "Cambiar la grúa"); a.href = vuelve ? vuelve[1] : "#gruas"; ui.og.append(document.createTextNode(origen + " "), a); } sync(); update(); }

  // Tabla con los datos de cada suelo, sacada de SUELOS para que siempre coincida con el cálculo
  function tabla() {
    const t = document.getElementById("calc-suelos"); if (!t) return; const fila = (tag, xs) => { const r = mk("tr"); xs.forEach((x) => r.append(mk(tag, null, x))); return r; }, h = mk("thead"), b = mk("tbody"), v = (x, u) => (x ? nf(x, 0) + u : "–");
    h.append(fila("th", ["Suelo", "γ, kN/m³", "φ", "su, kPa", "N", "E, MPa"])); for (const s of Object.values(SUELOS)) b.append(fila("td", [s.n, nf(s.g, 0), v(s.fi, "°"), v(s.su, ""), v(s.N, ""), v(s.E && s.E / 1000, "")])); t.replaceChildren(h, b);
  }

  // Vista previa junto a la grúa: la misma cuenta y el mismo dibujo que al abrir la calculadora con esos datos
  function mini(svg, z) {
    const o = { suelo: z.suelo, carga: z.carga, V: z.V, e: z.e, M: z.V * z.e, D: z.D, agua: false, mini: true }, r = solve(o); if (r && svg.clientWidth) scene(svg, { B: r.B, D: r.D, h: r.h, a: r.a, e: r.e, b: r.b, p: r.p, V: r.V, M: o.M }, o); return r;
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
        const d = mk("div"), sv = S("svg", { viewBox: "0 0 90 96", "aria-hidden": "true" }), up = a.V < 0, col = up ? css("--trac") : css("--comp"), z = 16 + 26 * Math.sqrt(Math.abs(a.V) / Vm);
        S("rect", { x: 0, y: 58, width: 90, height: 38, fill: css("--soil") }, sv); S("path", { d: "M0 58H90", stroke: css("--ink"), "stroke-width": 1.4 }, sv); S("rect", { x: 20, y: 66, width: 50, height: up ? 24 : 13, fill: css("--conc"), stroke: css("--ink"), "stroke-width": 1.4 }, sv); S("rect", { x: 40, y: 50, width: 10, height: 16, fill: css("--conc"), stroke: css("--ink"), "stroke-width": 1.4 }, sv);
        const ya = up ? 48 : 48 - z, yb = up ? 48 - z : 48; S("path", { d: `M45 ${ya}V${yb + (up ? 6 : -6)}`, stroke: col, "stroke-width": 3 }, sv); S("path", { d: up ? `M45 ${yb}l-6 9h12Z` : `M45 ${yb}l-6 -9h12Z`, fill: col }, sv);
        const t = mk("div"); t.append(mk("b", null, a.nombre || "Apoyo " + a.id), mk("p", "big", fmtF(Math.abs(a.V))), mk("p", "meta", (up ? "tracción hacia arriba: necesita peso o anclaje" : "aprieta el suelo, unas " + ton(a.V) + " t") + (Math.abs(a.H) > 0.02 * Vm ? "; además empuja " + fmtF(Math.abs(a.H)) + " en horizontal" : "") + (Math.abs(a.M) > 0.02 * Vm ? "; momento " + fmtM(Math.abs(a.M)) : "") + "."));
        if (a.tipo) t.append(mk("p", null, a.tipo)); d.append(sv, t); g.append(d);
      }
      root.append(g);
    }
    const dl = mk("dl", "facts"), add = (a, b) => { if (!b) return; const dd = mk("dd"); richInline(dd, b); dl.append(mk("dt", null, a), dd); }; add("Por qué", c.por_que); add("El terreno", ter.texto);
    const mx = list.filter((a) => a.V > 0).sort((a, b) => b.V - a.V)[0], s0 = mx && solve({ suelo, V: mx.V, M: Math.abs(mx.M) > 0.02 * mx.V ? mx.M : 0, D: 2, agua: false });
    if (s0) add("Una zapata", "Si el apoyo con más presión (" + (mx.nombre || mx.id) + ") fuera sobre " + SUELOS[suelo].n.toLowerCase() + ", " + (s0.ok ? "necesitaría una zapata de " + nf(s0.B, 1) + " × " + nf(s0.B, 1) + " m" : "no bastaría una zapata") + (s0.grande ? ". Es tan grande que se compararía con unos " + s0.pil.n + " pilotes de " + nf(s0.pil.d, 1) + " m de diámetro" : "") + ". [Estimado]");
    add("Qué comprobar", c.que_comprobar); if (dl.firstChild) root.append(dl);
    if (mx) { const b = mk("a", "btn", "Probarlo en la calculadora"); b.href = "#calc-zapata"; b.onclick = () => { const e = s0 && s0.M ? Math.abs(s0.M / mx.V) : 0; abrir({ V: mx.V, e, suelo, carga: r2.clase === "grua" ? "grua" : (r2.tipologia || "").toLowerCase().includes("atirant") ? "pilono" : (r2.tipologia || "").toLowerCase().includes("pasarela") ? "pasarela" : "pila" }); }; root.append(b); }
    root.append(mk("p", "meta", "El cimiento casi nunca se ve en la foto. Las fuerzas salen del modelo 2D; el tipo y el terreno son una suposición razonada, y solo un estudio geotécnico los confirma."));
  }
  return { SUELOS, solve, evalua, fallo, get col() { return ui.col; }, asientoArena, scene, mini, build, abrir, ficha, st, util: { SUELOS, CARGAS, TIERRA, CEDE, pattern, icon, paintSw, ton, fk, round2, bar } };
})();
