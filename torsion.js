// Torsión del tablero del puente Puerta de Las Rozas: tráfico en un solo lado, de cero a lleno.
// Torsión uniforme (Saint-Venant) en una barra de eje recto con el giro impedido en los dos estribos.
// Eje x del pilono al estribo del otro lado; la sección se mira hacia x creciente. Mt > 0: doble flecha saliente de la cara.
window.Torsion = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−");
  const C = { ink: "var(--ink)", mut: "var(--mut)", fig: "var(--fig)", tr: "var(--trac)", co: "var(--comp)", trt: "var(--tract)", cot: "var(--compt)" };

  // ---------- Datos: metros, kN ----------
  const L = 102, ANCHO = 22, CANTO = 1.78, LOSA = 0.22, CAJ = 8.3, ALA = 0.014, ALMA = 0.015, G = 81e6, GC = 34e6 / 2.4; // GC: hormigón con E = 34 GPa y ν = 0,2
  const CARRIL = [4.525, 7.775]; // eje de cada carril: mediana de 5,80 m y dos carriles de 3,25 m
  const TIPO = { bus: { l: 12, w: 2.55, h: 3.1, P: 180 }, car: { l: 4.5, w: 1.8, h: 1.45, P: 15 } }, HUECO = 1;
  const AM = 20, LIM = (0.6 * 355) / Math.sqrt(3); // veces que se amplía el giro al dibujarlo; límite de la tensión tangencial, MPa
  // sección cerrada de pared delgada: ala superior con la losa encima (pasada a acero), dos almas y ala inferior, igual que en la sección A. Fórmulas de Bredt
  const bm = CAJ - ALMA, hm = CANTO - LOSA / 2 - ALA / 2, OM = bm * hm, J = (4 * OM * OM) / (bm / ((LOSA * GC) / G + ALA) + bm / ALA + (2 * hm) / ALMA), GJ = G * J;

  const cabe = (b) => [Math.ceil(b / 2), Math.floor(b / 2)].reduce((s, n) => s + Math.floor((L - n * (TIPO.bus.l + HUECO)) / (TIPO.car.l + HUECO) + 1e-9), 0);
  const BMAX = 2 * Math.floor(L / (TIPO.bus.l + HUECO)), CMAX = cabe(0);
  // reparte los vehículos entre los dos carriles y los separa por igual a lo largo del puente
  function coloca(b, c) {
    const car = [[], []], usa = [0, 0], mete = (id, t, k) => { car[k].push({ id, t }); usa[k] += TIPO[t].l + HUECO; };
    for (let i = 0; i < b; i++) mete("b" + i, "bus", 1 - (i % 2));
    for (let i = 0; i < c; i++) mete("c" + i, "car", usa[1] <= usa[0] && usa[1] + TIPO.car.l + HUECO <= L + 1e-9 ? 1 : usa[0] + TIPO.car.l + HUECO <= L + 1e-9 ? 0 : 1);
    return car.flatMap((l, k) => {
      const B = l.filter((v) => v.t === "bus"), A = l.filter((v) => v.t === "car"), o = []; let ib = 0, ia = 0; while (ib < B.length || ia < A.length) o.push(ia >= A.length || (ib < B.length && (ib + 0.5) / B.length <= (ia + 0.5) / A.length) ? B[ib++] : A[ia++]);
      const g = (L - l.reduce((s, v) => s + TIPO[v.t].l, 0)) / (l.length || 1); let x = g / 2; return o.map((v) => { const r = { ...v, k, e: CARRIL[k], x: x + TIPO[v.t].l / 2 }; x += TIPO[v.t].l + g; return r; });
    });
  }
  const N = 204;
  function calcula(vs, dos) {
    const dx = L / N, m = new Float64Array(N + 1); // torsor que ha entrado hasta cada sección
    let P = 0, Pe = 0, R0 = 0; for (const v of vs) { const q = TIPO[v.t], T = q.P * v.e; P += q.P; Pe += T; if (dos) continue; R0 += T * (1 - v.x / L); for (let i = 0; i <= N; i++) m[i] += T * Math.min(1, Math.max(0, (i * dx - v.x + q.l / 2) / q.l)); }
    const Mt = Array.from(m, (a) => R0 - a), fi = [0]; for (let i = 1; i <= N; i++) fi.push(fi[i - 1] + ((Mt[i] + Mt[i - 1]) / 2) * (dx / GJ)); const err = fi[N]; for (let i = 0; i <= N; i++) fi[i] -= (err * i) / N; // residuo de la integración
    const max = Math.max(...Mt.map(Math.abs)), fm = Math.max(...fi);
    return { P: dos ? 2 * P : P, e: P ? Pe / P : 0, Mt, fi, max, fm, iM: fi.indexOf(fm), q: max / (2 * OM), tau: max / (2 * OM * ALA) / 1000, taulosa: max / (2 * OM * LOSA) / 1000, baja: fm * (ANCHO / 2) * 1000 };
  }

  function crea(root) {
    if (!root) return; const st = { b: 0, c: 0, dos: false, x: 22 }, quieto = matchMedia("(prefers-reduced-motion:reduce)"); let R, vis = null, raf = 0, llena = 0;
    // ----- mandos -----
    const pan = mk("div", "pban"), blo = (n, s) => { const d = mk("div", "pb pb" + n), h = mk("h4"); h.append(mk("span", "pn", String(n)), mk("span", null, s)); d.append(h); pan.append(d); return d; }, p1 = blo(1, "Pon el tráfico"), p2 = blo(2, "Repártelo"), p3 = blo(3, "Mueve el corte"), izq = mk("div", "tm-i"), fs = mk("figure"), ss = S("svg", { role: "img", "aria-label": "Sección del tablero, girada por el tráfico" }), cs = mk("p"), fp = mk("figure", "ts-pl"), sp = S("svg", { role: "img", "aria-label": "El tablero visto desde arriba con los vehículos y, debajo, los diagramas de torsor y de giro" }), cp = mk("p");
    const exp = mk("div", "tm-x"); cs.className = cp.className = "meta"; exp.append(cs, cp); fs.append(ss); fp.append(sp); izq.append(fs); root.classList.add("mesa", "tm"); root.append(pan, izq, fp, exp);
    const bot = (t, f, p) => { const b = mk("button", "alt", t); b.type = "button"; b.onclick = f; p.append(b); return b; }, para = () => { clearInterval(llena); llena = 0; bl.textContent = "Llenar poco a poco"; };
    const desl = (id, t, max) => { const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"), n = mk("p", "meta"); i.type = "range"; i.id = l.htmlFor = "ts-" + id; i.min = 0; i.max = max; i.step = 1; i.value = 0; l.append(mk("span", null, t), o); d.append(l, i, n); p1.append(d); return { i, o, n }; };
    const lado = mk("div", "mbot ts-l"); lado.setAttribute("role", "group"); lado.setAttribute("aria-label", "Lado del puente con tráfico"); const l1 = bot("Solo en un lado", () => { st.dos = false; pon(); }, lado), l2 = bot("Igual en los dos lados", () => { st.dos = true; pon(); }, lado);
    const sb = desl("b", "Autobuses llenos", BMAX), sc = desl("c", "Coches", CMAX); p2.append(lado); sb.i.oninput = () => { para(); st.b = +sb.i.value; pon(); }; sc.i.oninput = () => { para(); st.c = Math.min(+sc.i.value, cabe(st.b)); pon(); };
    const ac = mk("div", "ts-ac"), bl = bot("Llenar poco a poco", () => { if (llena) return para(); if (st.b === BMAX && st.c === cabe(BMAX)) st.b = st.c = 0; bl.textContent = "Parar"; const s = () => { if (st.b < BMAX) st.b++; else if (st.c < cabe(BMAX)) st.c++; st.c = Math.min(st.c, cabe(st.b)); pon(); if (st.b === BMAX && st.c === cabe(BMAX)) para(); }; llena = setInterval(s, 420); s(); }, ac), pre = (t, b, c) => bot(t, () => { para(); st.b = b; st.c = c; pon(); }, ac);  pre("Solo coches", 0, CMAX); pre("Todo lleno", BMAX, cabe(BMAX)); pre("Vaciar", 0, 0); p2.append(ac);
    const res = mk("dl", "ts-r"), dato = (t) => { const d = mk("div"), a = mk("dt", null, t), b = mk("dd"), n = mk("dd", "meta"); d.append(a, b, n); res.append(d); return { b, n }; }, rM = dato("Torsor máximo"), rF = dato("Giro máximo"), rT = dato("Tensión tangencial máxima"); const bar = mk("div", "ts-b"), bi = mk("i"); bar.append(bi); rT.n.after(bar);
    const dice = mk("p", "ts-d"); dice.setAttribute("aria-live", "polite"); izq.append(dice, res);

    // ----- estado y animación: lo que se ve pasa poco a poco al estado nuevo -----
    function pon(ya) {
      const vs = coloca(st.b, st.c), n = cabe(st.b); R = calcula(vs, st.dos); sb.i.value = st.b; sc.i.max = n; sc.i.value = st.c; sb.o.textContent = st.b + " de " + BMAX; sc.o.textContent = st.c + " de " + n; sb.n.textContent = "De 12 m y 180 kN (18 t) cada uno."; sc.n.textContent = st.b ? "Con " + (st.b === 1 ? "ese autobús" : "esos autobuses") + " caben " + n + ". De 15 kN (1,5 t) cada uno." : "De 15 kN (1,5 t) cada uno, parados y separados 1 m."; l1.setAttribute("aria-pressed", !st.dos); l2.setAttribute("aria-pressed", st.dos);
      const fM = (v) => (v >= 1000 ? nf(v / 1000, 1) + " MN·m" : nf(v) + " kN·m"), g = (R.fm * 180) / Math.PI, pc = R.tau / LIM;
      rM.b.textContent = fM(R.max); rM.n.textContent = R.max ? "Junto a un estribo." : "No hay torsión."; rF.b.textContent = nf(g, g ? 2 : 0) + "°"; rF.n.textContent = R.fm ? "Hacia el centro del vano. El borde baja " + nf(R.baja, R.baja < 10 ? 1 : 0) + " mm." : "El tablero no gira."; rT.b.textContent = nf(R.tau, R.tau ? 1 : 0) + " MPa"; rT.n.textContent = "En la chapa de abajo: el " + nf(100 * pc, pc && pc < 0.1 ? 1 : 0) + "\u00a0% del límite de servicio, " + nf(LIM) + "\u00a0MPa."; bi.style.width = Math.min(100, 100 * pc) + "%";
      const tot = nf(R.P) + " kN"; dice.replaceChildren(); const B = (t) => mk("b", null, t);
      if (!R.P) dice.append(B("Sin tráfico no hay torsión. "), "El peso propio es igual a los dos lados del eje, así que no tiende a girar el tablero.");
      else if (st.dos) dice.append(B("Los dos lados se compensan. "), "Hay el doble de peso, " + tot + ", pero cada lado tiende a girar el tablero en un sentido y los dos momentos se anulan. El peso lo sostienen los tirantes, con más axil.");
      else dice.append(B(tot + " a " + nf(R.e, 1) + " m del eje. "), "Los tirantes van en el centro: sostienen el peso, pero casi no impiden el giro. Lo resiste el cajón, que lleva el torsor hasta los estribos." + (st.b === BMAX && st.c === cabe(BMAX) ? " No cabe ningún vehículo más." : ""));
      const meta = { vs: new Map(vs.map((v) => [v.id, v])), Mt: R.Mt, fi: R.fi, dos: st.dos ? 1 : 0 }; if (!vis || ya || quieto.matches) { vis = { vs: new Map(vs.map((v) => [v.id, { ...v, op: 1 }])), Mt: [...R.Mt], fi: [...R.fi], dos: meta.dos }; cancelAnimationFrame(raf); raf = 0; return dibuja(); }
      const ini = { Mt: vis.Mt, fi: vis.fi, dos: vis.dos }, de = new Map(); for (const [id, v] of vis.vs) de.set(id, v); const t0 = performance.now(), D = llena ? 380 : 520; cancelAnimationFrame(raf);
      const paso = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / D)), s = 1 - (1 - u) ** 3, mix = (a, b) => a + (b - a) * s, nv = new Map(); for (const [id, v] of meta.vs) { const a = de.get(id); nv.set(id, a ? { ...v, x: mix(a.x, v.x), e: mix(a.e, v.e), op: mix(a.op, 1) } : { ...v, x: mix(v.x - 14, v.x), op: s }); } for (const [id, a] of de) if (!meta.vs.has(id) && u < 1) nv.set(id, { ...a, x: a.x + 14 * s, op: a.op * (1 - s) }); vis = { vs: nv, Mt: ini.Mt.map((a, i) => mix(a, meta.Mt[i])), fi: ini.fi.map((a, i) => mix(a, meta.fi[i])), dos: mix(ini.dos, meta.dos) }; dibuja(); raf = u < 1 ? requestAnimationFrame(paso) : 0; }; raf = requestAnimationFrame(paso);
    }
    const en = (a, x) => { const i = Math.min(N - 1, Math.max(0, Math.floor((x / L) * N))), t = (x / L) * N - i; return a[i] + (a[i + 1] - a[i]) * t; };
    function dibuja() { planta(); seccion(); }

    // ----- la sección en el corte elegido, mirando hacia el estribo del otro lado -----
    function seccion() {
      const W = ss.clientWidth; if (!W) return; const esc1 = innerWidth >= 1000, k = Math.min((W - 16) / 24.4, esc1 ? 17 : 99), nar = W < 420, sz = nar ? 13 : 15, y0 = Math.max(nar ? 132 : 112, 7 * k, 3.55 * k + 86), H = Math.round(y0 + 1.78 * k + (nar ? 74 : esc1 ? 78 : 92)), cx = W / 2; ss.replaceChildren(); ss.setAttribute("viewBox", `0 0 ${W} ${H}`); ss.style.height = H + "px"; const p = Piezas.lapiz(ss, W, C), X = (m) => cx + m * k, Y = (m) => y0 + m * k;
      const f = en(vis.fi, st.x), M = en(vis.Mt, st.x), T = (x, y, s, o) => p.text(x, y, s, { size: sz, ...o }), ap = st.x < 0.6 || st.x > L - 0.6, yc = Y(CANTO * 0.5);
      // posición sin girar
      if (Math.abs(f) > 2e-5) S("path", { d: `M${X(-11)} ${Y(0)}H${X(11)}V${Y(LOSA)}H${X(4.15)}V${Y(CANTO)}H${X(-4.15)}V${Y(LOSA)}H${X(-11)}Z`, fill: "none", stroke: C.mut, "stroke-width": 1.3, "stroke-dasharray": "6 5" }, ss);
      if (ap) { S("rect", { x: X(-6.5), y: Y(CANTO) + 9, width: 13 * k, height: H - Y(CANTO) - 9, fill: "light-dark(#c3bbab,#8d8678)" }, ss); for (const s of [-1, 1]) S("rect", { x: X(s * 3.4) - 0.6 * k, y: Y(CANTO), width: 1.2 * k, height: 9, fill: C.ink }, ss); T(cx, H - 14, "estribo, con dos apoyos", { w: 600 }); }
      const g = S("g", { transform: `rotate(${((f * AM * 180) / Math.PI).toFixed(3)} ${cx} ${yc})` }, ss), q = Piezas.lapiz(g, W, C);
      // tirantes, vehículos y sección
      for (const s of [-0.36, 0.36]) q.ln(X(s), Y(0), X(s), 6, "var(--rojo)", 3);
      const ve = (e, t, op) => { const z = TIPO[t], x = X(e - z.w / 2), w = z.w * k, h = z.h * k, y = Y(-0.08) - h, col = t === "bus" ? "var(--nav)" : "var(--estr)", v = S("g", { opacity: op }, g), r = 0.16 * k; S("rect", { x: x + w * 0.08, y: Y(-0.08) - 0.42 * k, width: w * 0.2, height: 0.42 * k, fill: "#14181f" }, v); S("rect", { x: x + w * 0.72, y: Y(-0.08) - 0.42 * k, width: w * 0.2, height: 0.42 * k, fill: "#14181f" }, v);
        if (t === "bus") { S("rect", { x, y, width: w, height: h - 0.26 * k, rx: r, fill: col, stroke: "#fff", "stroke-width": 1.2 }, v); S("rect", { x: x + w * 0.1, y: y + 0.5 * k, width: w * 0.8, height: 1.05 * k, rx: r / 2, fill: "#d8ecf8" }, v); S("rect", { x: x + w * 0.22, y: y + 0.13 * k, width: w * 0.56, height: 0.24 * k, fill: "var(--amar)" }, v); }
        else { S("path", { d: `M${x} ${y + h * 0.82}V${y + h * 0.5}L${x + w * 0.16} ${y + h * 0.42}L${x + w * 0.26} ${y}H${x + w * 0.74}L${x + w * 0.84} ${y + h * 0.42}L${x + w} ${y + h * 0.5}V${y + h * 0.82}Z`, fill: col, stroke: "#fff", "stroke-width": 1.2, "stroke-linejoin": "round" }, v); S("path", { d: `M${x + w * 0.25} ${y + h * 0.41}L${x + w * 0.32} ${y + h * 0.1}H${x + w * 0.68}L${x + w * 0.75} ${y + h * 0.41}Z`, fill: "#d8ecf8" }, v); }
        for (const s of [0.06, 0.84]) S("rect", { x: x + w * s, y: y + h * (t === "bus" ? 0.76 : 0.56), width: w * 0.1, height: Math.max(2, h * 0.07), fill: "var(--rojo)" }, v); };
      for (let c = 0; c < 2; c++) { const d = [...vis.vs.values()].filter((v) => v.k === c && v.op > 0.05 && v.x + TIPO[v.t].l / 2 >= st.x).sort((a, b) => a.x - b.x)[0]; if (d) { ve(d.e, d.t, d.op); if (vis.dos > 0.02) ve(-d.e, d.t, d.op * vis.dos); } }
      const ac = "light-dark(#7f95b5,#8197b8)", bo = "light-dark(#22304a,#0c1220)"; for (const s of [-1, 1]) { S("path", { d: `M${X(s * 4.15)} ${Y(LOSA)}L${X(s * 10.7)} ${Y(LOSA)}V${Y(LOSA) + 0.16 * k}L${X(s * 4.15)} ${Y(1.25)}Z`, fill: ac, opacity: 0.55, stroke: bo, "stroke-width": 1 }, g); }
      S("path", { d: `M${X(-4.15)} ${Y(LOSA) + 2}V${Y(CANTO)}H${X(4.15)}V${Y(LOSA) + 2}Z`, fill: C.fig, stroke: bo, "stroke-width": 5, "stroke-linejoin": "miter" }, g); S("path", { d: `M${X(-4.15)} ${Y(LOSA) + 2}V${Y(CANTO)}H${X(4.15)}V${Y(LOSA) + 2}Z`, fill: "none", stroke: ac, "stroke-width": 2.6 }, g);
      S("rect", { x: X(-11), y: Y(0), width: 22 * k, height: LOSA * k, fill: "light-dark(#c3bbab,#8d8678)", stroke: "light-dark(#5d5647,#d0c8b6)", "stroke-width": 1 }, g);
      // flujo de tensiones tangenciales: da la vuelta al cajón. En la cara que queda detrás del corte, Mt > 0 va en sentido antihorario
      const r = Math.min(1, Math.abs(M) / 8000); if (r > 0.004) { const col = M > 0 ? C.tr : C.co, w = (2 + 5 * r) * Math.min(1, (1.78 * k) / 40), d = 0.34 * k, xa = X(-4.15) + d, xb = X(4.15) - d, ya = Y(LOSA) + d, yb = Y(CANTO) - d, s = M > 0 ? 1 : -1, n = nar ? 3 : 5, fl = (x1, y1, x2, y2) => q.arrow(...(s > 0 ? [x1, y1, x2, y2] : [x2, y2, x1, y1]), col, w * 0.72, 4 + 2.2 * w); const l = (xb - xa) / n; for (let i = 0; i < n; i++) { fl(xb - i * l - l * 0.15, ya, xb - (i + 1) * l + l * 0.15, ya); fl(xa + i * l + l * 0.15, yb, xa + (i + 1) * l - l * 0.15, yb); } if (yb - ya > 22) { fl(xa - d * 0.45, ya + 3, xa - d * 0.45, yb - 3); fl(xb + d * 0.45, yb - 3, xb + d * 0.45, ya + 3); } }
      // peso y distancia al eje
      const P = R.P; if (P && !st.dos) { const e = R.e, z = Y(0) - 3.55 * k; p.arrow(X(e), z - 44, X(e), z - 4, C.ink, 3.4, 12); T(Math.min(X(e) + 12, W - 6), z - 26, "peso total", { a: "start", w: 700 }); p.ln(X(0), z - 60, X(e), z - 60, C.mut, 1.3); for (const m of [0, e]) p.ln(X(m), z - 65, X(m), z - 55, C.mut, 1.3); T(X(e / 2), z - 68, nf(e, 1) + " m", { w: 600 }); }
      if (!nar) T(X(-0.7), 22, "tirantes", { a: "end" }); if (!ap) { p.dimH(X(-4.15), X(4.15), Y(CANTO) + (nar || esc1 ? 28 : 36), "cajón cerrado, 8,30 m"); if (Math.abs(f) > 2e-5) T(cx, H - (nar ? 6 : 8), "Giro en este corte: " + nf((f * 180) / Math.PI, 2) + "°, dibujado " + AM + " veces mayor", { size: nar ? 12 : 14, c: C.mut }); }
    }

    // ----- el tablero desde arriba y los diagramas, con la misma escala a lo largo -----
    let esc = null;
    function planta() {
      const W = sp.clientWidth; if (!W) return; const nar = W < 540, iz = nar ? 12 : 26, k = (W - 2 * iz) / L, ky = Math.max(k, 5.2), X = (m) => iz + m * k, y0 = 34, yc = y0 + 11 * ky, Y = (e) => yc + e * ky, y1 = y0 + 22 * ky, hd = nar ? 46 : 52, m0 = y1 + 44 + hd, f0 = m0 + hd + (nar ? 46 : 58), hf = nar ? 48 : 52, H = Math.round(f0 + hf + 16), sz = nar ? 13 : 15; esc = { X, k, iz };
      sp.replaceChildren(); sp.setAttribute("viewBox", `0 0 ${W} ${H}`); sp.style.height = H + "px"; const p = Piezas.lapiz(sp, W, C), T = (x, y, s, o) => p.text(x, y, s, { size: sz, ...o }), R1 = (x, y, w, h, f, o) => S("rect", { x, y, width: w, height: h, fill: f, ...o }, sp);
      R1(X(0), Y(-11), L * k, 22 * ky, "light-dark(#c3bbab,#6f695d)"); for (const s of [-1, 1]) { const a = s > 0 ? 2.9 : -9.4; R1(X(0), Y(a), L * k, 6.5 * ky, "light-dark(#565d68,#2a303b)"); S("line", { x1: X(0), x2: X(L), y1: Y(s * 6.15), y2: Y(s * 6.15), stroke: "#fff", "stroke-width": 1.2, "stroke-dasharray": `${2 * k} ${2.5 * k}`, opacity: 0.8 }, sp); }
      for (let i = 1; i <= 9; i++) for (const s of [-1, 1]) S("circle", { cx: X(9 + 9 * i), cy: Y(s * 0.9), r: nar ? 2 : 3.6, fill: "var(--rojo)", stroke: "#fff", "stroke-width": nar ? 0.6 : 1.2 }, sp);
      const ve = (x, e, t, op) => { const z = TIPO[t], w = z.l * k, h = z.w * ky, g = S("g", { opacity: op }, sp), a = X(x) - w / 2, b = Y(e) - h / 2; S("rect", { x: a, y: b, width: w, height: h, rx: Math.min(4, h / 4), fill: t === "bus" ? "light-dark(#7fa6d8,#6d95c9)" : "light-dark(#9ed3c4,#6fb3a1)", stroke: "#10131a", "stroke-width": 1 }, g); if (t === "bus") for (const u of [0.25, 0.6]) S("rect", { x: a + w * u, y: b + h * 0.28, width: w * 0.14, height: h * 0.44, fill: "#fff", opacity: 0.55 }, g); else S("rect", { x: a + w * 0.3, y: b + h * 0.16, width: w * 0.42, height: h * 0.68, rx: 2, fill: "#10131a", opacity: 0.45 }, g); };
      for (const v of vis.vs.values()) { ve(v.x, v.e, v.t, v.op); if (vis.dos > 0.02) ve(L - v.x, -v.e, v.t, v.op * vis.dos); }
      const de = st.x < L / 2; T(X(de ? L : 0), 23, nar ? "Desde arriba" : "El tablero, desde arriba", { a: de ? "end" : "start", w: 700 });
      T(X(0), y1 + 18, nar ? "lado del pilono" : "estribo del lado del pilono", { a: "start", size: 13, c: C.mut }); T(X(L), y1 + 18, nar ? "otro estribo" : "estribo del otro lado", { a: "end", size: 13, c: C.mut });
      // torsor
      const dx = L / N, mM = 8000, A = (v) => m0 - (v / mM) * hd * 0.92, ini = []; let tr = []; const cierra = () => { if (tr.length > 1) { const pos = tr.reduce((s, q) => s + q[1], 0) > 0; p.path(`M${X(tr[0][0])} ${m0}` + tr.map((q) => `L${X(q[0]).toFixed(1)} ${A(q[1]).toFixed(1)}`).join("") + `L${X(tr.at(-1)[0])} ${m0}Z`, pos ? C.tr : C.co, 1.6, pos ? C.trt : C.cot); } tr = []; };
      vis.Mt.forEach((v, i) => { const a = vis.Mt[i - 1]; if (i && a > 0 !== v > 0) { const x = (i - 1 + (a - v ? a / (a - v) : 0)) * dx; tr.push([x, 0]); cierra(); tr.push([x, 0]); } tr.push([i * dx, v]); }); if (Math.max(...vis.Mt.map(Math.abs)) > 1) cierra(); p.ln(X(0), m0, X(L), m0, C.ink, 2);
      T(X(L), m0 - 10, "Momento torsor", { a: "end", w: 700 }); const u = (v) => (Math.abs(v) >= 1000 ? nf(v / 1000, 1) + " MN·m" : nf(v) + " kN·m"), a = vis.Mt[0], b = vis.Mt[N]; if (Math.abs(a) > 1) { const z = nar ? 0.7 : 0.92, hw = Piezas.HALF.MT[0] * z, sy = (v, x, y) => { if (Math.abs(v) > 1) Piezas.symbol(p, "MT", v > 0, x, y, z); };
        // el símbolo, junto al valor; en pantallas estrechas, al otro lado del eje, que está libre
        T(X(0) + (nar ? 4 : 2 * hw + 10), A(a) - 7, (a > 0 ? "+" : "") + u(a), { a: "start", w: 700, c: C.tr }); T(X(L) - 4, A(b) + 18, u(b), { a: "end", w: 700, c: C.co }); sy(a, X(0) + hw + 2, nar ? m0 + 17 : A(a) - 13); sy(b, nar ? X(L) - hw - 2 : X(L) - 12 - hw - u(b).length * sz * 0.56, nar ? m0 - 37 : A(b) + 14); }
      // giro
      const F = (v) => f0 + (v / 0.0036) * hf * 0.92, mx = Math.max(...vis.fi), im = vis.fi.indexOf(mx); if (mx > 1e-6) p.path(`M${X(0)} ${f0}` + vis.fi.map((v, i) => `L${X(i * dx).toFixed(1)} ${F(v).toFixed(1)}`).join("") + "Z", C.ink, 1.6, "color-mix(in srgb,var(--ink) 14%,transparent)"); p.ln(X(0), f0, X(L), f0, C.ink, 2); T(X(L), f0 - 9, "Giro del tablero" + (mx > 1e-6 ? ": máximo " + nf((mx * 180) / Math.PI, 2) + "°" : ""), { a: "end", w: 700 }); if (mx > 1e-6) S("circle", { cx: X(im * dx), cy: F(mx), r: 3.5, fill: C.fig, stroke: C.ink, "stroke-width": 1.6 }, sp);
      // corte
      const x = X(st.x); p.ln(x, y0 - 8, x, f0 + hf, "#fff", 5, { opacity: 0.8 }); p.ln(x, y0 - 8, x, f0 + hf, "light-dark(#8a5a00,#ffc629)", 2.6, { "stroke-dasharray": "9 6" }); S("rect", { x: Math.min(W - 58, Math.max(2, x - 28)), y: 6, width: 56, height: 24, rx: 12, fill: "var(--amar)", stroke: "#14161b", "stroke-width": 1.2 }, sp); const c = S("text", { x: Math.min(W - 30, Math.max(30, x)), y: 23, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: "#14161b" }, sp); c.textContent = "corte";
      for (const t of [...sp.querySelectorAll(":scope > text")]) if (+t.getAttribute("y") > y1) sp.append(t); // los rótulos, por delante de la línea de corte
      // valores en el corte: el torsor y el giro
      const punto = (y, col) => S("circle", { cx: x, cy: y, r: 4.5, fill: col, stroke: "#fff", "stroke-width": 1.5 }, sp), iq = st.x < L / 2, v = en(vis.Mt, st.x);
      if (Math.abs(v) > 1) { const tope = nar ? 20 : Math.max(17, 165 / k), lej = st.x > tope && st.x < L - tope, col = v > 0 ? C.tr : C.co; punto(A(v), col); if (st.x > 1 && st.x < L - 1) T(x + (iq ? 9 : -9), lej ? A(v) + (v > 0 ? -6 : 18) : v > 0 ? m0 + (nar ? 42 : 20) : m0 - (nar ? 52 : 28), (v > 0 ? "+" : "") + u(v), { a: iq ? "start" : "end", w: 700, c: col }); } // junto a los extremos, al otro lado del eje: ahí ya está el valor máximo
      const fc = en(vis.fi, st.x); if (mx > 1e-6) { const fuera = iq ? x > X(0) + 58 : x < X(L) - 58, d = iq === fuera ? -1 : 1, y = Math.max(F(fc), F(en(vis.fi, Math.min(L, Math.max(0, st.x + (d * 52) / k))))) + 18; punto(F(fc), C.ink); T(x + d * 9, y, nf((fc * 180) / Math.PI, 2) + "°", { a: d < 0 ? "end" : "start", w: 700 }); }
    }
    let ar = false; const lleva = (e) => { st.x = Math.min(L, Math.max(0, (e.clientX - sp.getBoundingClientRect().left - esc.iz) / esc.k)); rx.value = st.x; dibuja(); };
    sp.addEventListener("pointerdown", (e) => { if (!esc) return; ar = true; try { sp.setPointerCapture(e.pointerId); } catch (_) { /* el puntero ya no existe */ } lleva(e); }); sp.addEventListener("pointermove", (e) => { if (ar) lleva(e); }); for (const t of ["pointerup", "pointercancel"]) sp.addEventListener(t, () => { ar = false; });
    const co = mk("div", "ts-co"), lx = mk("label", null, "Posición del corte"), rx = mk("input"); rx.type = "range"; rx.id = lx.htmlFor = "ts-x"; rx.min = 0; rx.max = L; rx.step = 1; rx.value = st.x; rx.oninput = () => { st.x = +rx.value; dibuja(); }; const irX = (x) => () => { st.x = x; rx.value = x; dibuja(); }; co.append(lx, rx); const cb = mk("div", "tm-b"); bot("En el estribo: torsor máximo", irX(0), cb); bot("En el centro: giro máximo", irX(L / 2), cb); p3.append(co, cb, mk("p", "meta", "También puedes arrastrarlo en el dibujo del puente."));
    cs.append(mk("b", null, "La sección por el corte. "), "Se ve la parte del puente que queda detrás del corte. El cajón está cerrado por los cuatro lados: chapa de acero abajo, a los lados y arriba, donde además lleva encima la losa de hormigón. Las flechas de dentro del cajón son las tensiones tangenciales: dan la vuelta completa, y juntas forman el torsor. Más gruesas, más tensión. En azul, torsor positivo; en rojo, negativo.");
    cp.append(mk("b", null, "A lo largo del puente. "), "Arrastra el corte para leer el torsor y el giro en cualquier punto. Los puntos rojos de la mediana son los anclajes de los tirantes. Cada vehículo añade su torsor, que se reparte entre los dos estribos. Por eso el torsor es máximo en los extremos y el giro, hacia el centro. El símbolo es un trozo del tablero: el torsor es positivo si las dobles flechas salen de sus caras y negativo si entran. La flecha curva es el sentido de giro, por la regla de la mano derecha.");
    let w1 = 0, w2 = 0; new ResizeObserver(() => requestAnimationFrame(() => { if (vis && (ss.clientWidth !== w1 || sp.clientWidth !== w2)) { w1 = ss.clientWidth; w2 = sp.clientWidth; dibuja(); } })).observe(root); st.b = 4; st.c = 8; pon(true);
  }
  return { crea, calcula, coloca, cabe, BMAX, CMAX, OM, J, GJ, L };
})();
