// Motor común de los colapsos. Cada simulador le dice si algo falla y cuánto tarda en ceder, y él lleva el
// reloj: primero avisa (daño d de 0 a 1), luego deja caer la estructura (tiempo t en segundos) y al final lo explica.
// Todos los efectos dependen solo del tiempo, así que se pueden repetir, frenar o parar en cualquier instante.
window.Colapso = (function () {
  const quieto = () => matchMedia("(prefers-reduced-motion:reduce)").matches, tope = (x, a, b) => Math.min(b, Math.max(a, x)), suave = (x) => { x = tope(x, 0, 1); return x * x * (3 - 2 * x); };
  const azar = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

  // Barra que cae girando sobre un extremo: θ'' = 1,5·g/L·sen θ + m·cos θ. Devuelve el ángulo en cada instante y cuándo llega al final.
  function caida({ a = 0.02, w = 0, L, fin, m = 0 }) {
    const p = [], dt = 1 / 120; let th = a, v = w; while (th < fin && p.length < 2400) { p.push(th); v += (((1.5 * 9.81) / L) * Math.sin(th) + m * Math.cos(th)) * dt; th += v * dt; }
    const T = p.length * dt; return { T, v, en: (t) => (t <= 0 ? a : t < T ? p[Math.min(p.length - 1, Math.floor(t / dt))] : fin - Math.abs(Math.sin((t - T) * 10)) * Math.exp(-5 * (t - T)) * Math.min(0.05, v * 0.04)) };
  }

  // ---------- Efectos ----------
  function polvo(g, x, y, t, s, col, k = 1) { // nube que se levanta y se deshace
    if (t < 0 || t > 2.8) return; const a = 1 - Math.exp(-2.4 * t), o = 0.5 * (1 - t / 2.8) * Math.min(1, t * 12);
    onda(g, x, y, t, s); for (let i = 0; i < 17; i++) { const an = Math.PI * (0.02 + 0.96 * azar(i, k)), d = s * a * (0.35 + 0.95 * azar(i, k + 3)); S("circle", { cx: x + Math.cos(an) * d * 1.5, cy: y - Math.sin(an) * d * 0.6, r: s * (0.14 + 0.42 * a * (0.5 + azar(i, k + 7))), fill: col, opacity: o }, g); }
  }
  function onda(g, x, y, t, s) { // anillo que se abre a ras de suelo con el golpe
    if (t < 0 || t > 0.7) return; const a = 1 - (1 - t / 0.7) ** 2; S("ellipse", { cx: x, cy: y, rx: s * 4 * a, ry: s * 0.75 * a, fill: "none", stroke: css("--polvo"), "stroke-width": 5 * (1 - a) + 0.5, opacity: 0.8 * (1 - a) }, g);
  }
  function chispas(g, x, y, t, s, k = 1, n = 16) { // acero que se parte
    if (t < 0 || t > 0.9) return; for (let i = 0; i < n; i++) { const an = azar(i, k) * 6.28, v = s * (2 + 4 * azar(i, k + 1)), u = Math.max(0, t - 0.05), P = (q) => [x + Math.cos(an) * v * q, y + Math.sin(an) * v * q + s * 7 * q * q], a = P(u), b = P(t); S("path", { d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, stroke: i % 3 ? "#ffb020" : "#fff1b8", "stroke-width": 2, "stroke-linecap": "round", opacity: 1 - t / 0.9 }, g); }
  }
  // Terreno hecho de granos. mueve(x, y) devuelve [dx, dy, presión de 0 a 1]; con mucha presión el grano se parte y se compacta.
  function granos(g, { x0, x1, y0, y1, paso, tipo, mueve, fuera, tono, borde }) {
    const red = css("--red"), n = Math.ceil((x1 - x0) / paso), m = Math.ceil((y1 - y0) / (paso * 0.86)), partes = tipo === "roca" ? 4 : 3, rr = paso * (tipo === "suelta" ? 0.38 : 0.47), px = [], rj = [[], [], []];
    const pol = (x, y, r, k, l = 6, ax = 1, ay = 1) => { let d = ""; for (let i = 0; i < l; i++) { const a = (i / l) * 6.283 + azar(k, 3), q = r * (0.78 + 0.34 * azar(k + i, 5)); d += (i ? "L" : "M") + (x + Math.cos(a) * q * ax).toFixed(1) + " " + (y + Math.sin(a) * q * ay).toFixed(1); } return d + "Z"; };
    for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) {
      const k = j * 97 + i, X = x0 + (i + (j % 2) / 2) * paso + (azar(k, 1) - 0.5) * paso * 0.25, Y = y0 + (j + 0.5) * paso * 0.86, bo = borde(X, Y); if (bo <= 0.02 || fuera(X, Y)) continue; const [dx, dy, P] = mueve(X, Y), x = X + dx, y = Y + dy, r = rr * Math.min(1, bo * 2.2) * (0.8 + 0.35 * azar(k, 2));
      if (P > 0.45 + 0.4 * azar(k, 7)) { const q = Math.min(1, (P - 0.45) * 2.2); for (let e = 0; e < partes; e++) { const a = azar(k, 11) * 6 + (e / partes) * 6.28, z = r * (0.45 + 0.35 * q); rj[2].push(pol(x + Math.cos(a) * z, y + Math.sin(a) * z * 0.6 + r * 0.2 * q, r * 0.52, k + e * 13, 4)); } }
      else { const c = P > 0.22 ? 1 : 0; (c ? rj[1] : px).push(tipo === "arcilla" ? pol(x, y, r, k, 6, 1.35, 0.55) : tipo === "roca" ? pol(x, y, r * 1.12, k, 5) : pol(x, y, r, k, tipo === "grava" ? 6 : 8)); }
    }
    const t0 = { "stroke-width": 0.8, "stroke-linejoin": "round" }; S("path", { d: px.join(""), fill: tono, stroke: css("--mut"), ...t0 }, g); S("path", { d: rj[1].join(""), fill: tono, stroke: css("--ink"), ...t0 }, g); S("path", { d: rj[1].join(""), fill: red, "fill-opacity": 0.3 }, g); S("path", { d: rj[2].join(""), fill: tono, stroke: css("--grieta"), ...t0, "stroke-width": 1 }, g); S("path", { d: rj[2].join(""), fill: red, "fill-opacity": 0.62 }, g);
  }
  // Cielo que pasa de día a noche. seg: segundos de dibujo; cada día dura 1,7 s
  const DIA = 1.7, mez = (a, b, f) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - f) + parseInt(b.substr(i, 2), 16) * f).toString(16).padStart(2, "0")).join("");
  function cielo(g, W, y0, H, seg) {
    const f = (seg / DIA + 0.22) % 1, al = Math.sin(f * 2 * Math.PI), osc = matchMedia("(prefers-color-scheme:dark)").matches && document.documentElement.dataset.theme !== "light" || document.documentElement.dataset.theme === "dark", dia = osc ? "#2b5c86" : "#cfe8fa", noche = osc ? "#0a1026" : "#7f8fbd", oca = osc ? "#7a4a35" : "#f6cfa4", n = suave(0.5 - al * 1.8), o = Math.max(0, 1 - Math.abs(al) * 3.2); S("rect", { x: -20, y: -20, width: W + 40, height: H + 40, fill: mez(mez(dia, noche, n), oca, o * 0.75) }, g);
    if (n > 0.3) for (let i = 0; i < 34; i++) S("circle", { cx: azar(i, 1) * W, cy: azar(i, 2) * y0 * 0.8, r: 0.8 + azar(i, 3), fill: "#fff", opacity: (n - 0.3) * (0.5 + 0.5 * azar(i, 4)) }, g);
    const pos = (q) => [W * (0.06 + 0.88 * q), y0 - Math.sin(q * Math.PI) * y0 * 0.82 + 12], R = Math.max(13, Math.min(24, W * 0.032)); if (f < 0.5) { const [x, y] = pos(f * 2); S("circle", { cx: x, cy: y, r: R * 1.7, fill: "#ffd54a", opacity: 0.25 }, g); S("circle", { cx: x, cy: y, r: R, fill: "#ffc21f" }, g); } else { const [x, y] = pos(f * 2 - 1); S("path", { d: `M${x} ${y - R}A${R} ${R} 0 1 0 ${x} ${y + R}A${R * 0.8} ${R} 0 0 1 ${x} ${y - R}Z`, fill: "#fdf6d8", transform: `rotate(-25 ${x} ${y})` }, g); }
  }
  // Lupa sobre la soldadura: la grieta avanza un poco en cada ciclo y va dejando marcas
  function lupa(g, x, y, r, d, seg, rota, tit) {
    const id = "lu" + Math.round(x) + Math.round(r), cp = S("clipPath", { id }, S("defs", {}, g)); S("circle", { cx: x, cy: y, r }, cp); const z = S("g", { "clip-path": `url(#${id})` }, g), a = (0.1 + 1.75 * d ** 3.2) * r, ab = rota ? 7 : 1 + 3 * d + 1.2 * Math.sin(seg * 22) * d; S("rect", { x: x - r, y: y - r, width: 2 * r, height: 2 * r, fill: css("--steel") }, z); S("path", { d: `M${x - r} ${y - r}H${x + r}V${y - r * 0.42}Q${x} ${y - r * 0.5} ${x - r} ${y - r * 0.12}Z`, fill: css("--conc") }, z);
    const o = [x - r * 0.72, y - r * 0.2]; for (let i = 1; i <= 9; i++) { const q = (i / 9) * a; if (q > r * 0.12) S("path", { d: `M${o[0] - q * 0.45} ${o[1] + q * 0.08}A${q * 0.62} ${q} 0 0 0 ${o[0] + q * 0.62} ${o[1] + q * 0.1}`, fill: "none", stroke: css("--fig"), "stroke-width": 1, opacity: 0.45 }, z); }
    const ps = quiebra([o, [o[0] + a * 0.5, o[1] + a * 0.42], [o[0] + a * 0.95, o[1] + a * 0.62]], r * 0.12, 7); S("path", { d: "M" + ps.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L") + "L" + [...ps].reverse().map((p, i) => p[0].toFixed(1) + " " + (p[1] + (ab * i) / ps.length + 0.4).toFixed(1)).join("L") + "Z", fill: css("--red"), stroke: css("--red"), "stroke-width": 1.4 }, z);
    S("circle", { cx: x, cy: y, r, fill: "none", stroke: css("--ink"), "stroke-width": 3 }, g); const t = S("text", { x, y: y + r + 17, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, "font-family": "Overpass,system-ui,sans-serif", fill: css("--ink"), stroke: css("--fig"), "stroke-width": 4, "paint-order": "stroke" }, g); t.textContent = tit;
  }

  // ---------- Sonido, hecho con ruido, sin archivos. Apagado hasta que se pide ----------
  let ac = null, ruido = null; const son = { on: false };
  function suena(v, f0, f1, dur, q = 0.8) { if (!son.on || !ac) return; const t = ac.currentTime, s = ac.createBufferSource(), fi = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = ruido; s.loop = true; fi.type = "lowpass"; fi.Q.value = q; fi.frequency.setValueAtTime(f0, t); fi.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fi).connect(g).connect(ac.destination); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  const crac = (v) => suena(0.25 * v, 3200, 500, 0.09, 4), bum = (v) => { suena(0.9 * v, 420, 40, 1.3, 1); suena(0.35 * v, 1500, 120, 0.7); };
  function sonido(si) { son.on = si; if (si && !ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); ruido = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (si && ac) { ac.resume(); crac(0.8); } }
  // Segundos que aguanta: muchos si te pasas por poco, casi nada si te pasas mucho
  const ritmo = (T0, u) => tope((1.9 * T0) / u ** 2.7, 0.45, 16);

  // Curva de fatiga del Eurocódigo 3: ciclos que aguanta una soldadura con una variación de tensión s (MPa) y categoría cat
  const ciclos = (s, cat) => { const D = 0.737 * cat, L = 0.549 * D; return s >= D ? 2e6 * (cat / s) ** 3 : s > L ? 5e6 * (D / s) ** 5 : Infinity; };
  const muchos = (n) => (n >= 1e6 ? nf(n / 1e6, n < 1e7 ? 1 : 0) + " millones" : nf(n >= 1e4 ? Math.round(n / 1000) * 1000 : Math.round(n), 0));
  const edad = (a) => (a >= 1000 ? "más de " + nf(Math.floor(Math.min(a, 1e5) / 1000) * 1000, 0) + " años" : a >= 2 ? nf(a, 0) + " años" : a >= 0.17 ? nf(a * 12, 0) + " meses" : nf(Math.max(1, a * 365), 0) + " días"), fecha = (a, tot) => (tot < 2 ? "Día " + nf(Math.max(1, a * 365), 0) : "Año " + nf(Math.floor(a) + 1, 0));
  // Fatiga: el tiempo pasa deprisa y el daño se suma ciclo a ciclo. A los 100 años se para.
  function cansancio(vida, porAnio, nombre, extra) { const lim = vida > 100 ? 100 / vida : 0, tot = Math.min(100, vida); return { fat: 1, vida, tot, lim: lim || undefined, T: lim ? 9 / lim : 9, cuenta: (d) => { const a = d * vida; return fecha(Math.min(a, 99.9), tot) + " · " + muchos(a * porAnio) + (a * porAnio >= 1e6 ? " de " : " ") + nombre + " · vida gastada: " + nf(d * 100, d < 0.01 && d > 0 ? 2 : 0) + " %" + (extra ? " · " + extra(a) : ""); } }; }
  // Panel con los datos de la fatiga y el botón que pone en marcha el tiempo
  function anios({ st, clave, update, texto, ctl, puede }) {
    const f = mk("fieldset", "ctiempo"), b = mk("button", null, "Dejar pasar los años"), n = mk("p", "meta"), os = []; b.type = "button"; f.append(mk("legend", null, "Fatiga: ¿y si se repite miles de veces?"), mk("p", "ctx", texto)); const w = mk("div", "ctls"); for (const q of ctl) { const d = mk("div", "sl"), l = mk("label"), o = mk("output"), i = mk("input"); i.type = "range"; i.id = l.htmlFor = q.id; i.min = q.min; i.max = q.max; i.step = q.step; l.append(mk("span", null, q.t), o); d.append(l, i); i.oninput = () => { st[q.k] = Number(i.value); update(); }; w.append(d); os.push([q, i, o]); } f.append(w, b, n);
    b.onclick = () => { st.fat = st.fat ? false : clave(); update(); }; return { el: f, sync() { for (const [q, i, o] of os) { i.value = st[q.k]; o.textContent = q.fmt(st[q.k]); } const no = puede(); b.disabled = !!no && !st.fat; b.textContent = st.fat ? "Volver al primer día" : "Dejar pasar los años"; n.textContent = no || "Cada sol y cada luna del dibujo son muchos días seguidos."; } };
  }

  function cascotes(g, x, y, t, s, col, k = 1, n = 9) { // trozos que saltan y se quedan en el suelo
    if (t < 0) return; for (let i = 0; i < n; i++) { const vx = (azar(i, k) - 0.5) * s * 3.4, vy = s * (1 + 2 * azar(i, k + 1)), G = s * 5.2, tf = (2 * vy) / G, u = Math.min(t, tf), z = s * (0.09 + 0.13 * azar(i, k + 2)), r = Math.floor((u / tf) * 300 * (azar(i, k + 4) + 0.3)); S("path", { d: `M${-z} ${z * 0.6}L${-z * 0.5} ${-z}L${z} ${-z * 0.5}L${z * 0.8} ${z * 0.7}Z`, fill: col, stroke: css("--ink"), "stroke-width": 0.8, transform: `translate(${x + vx * u} ${y - vy * u + (G * u * u) / 2 - z * 0.6}) rotate(${r})` }, g); }
  }
  const temblor = (t, a) => (t > 0 && t < 1.2 ? a * Math.exp(-4.5 * t) * Math.sin(t * 58) : 0);
  // Línea quebrada entre puntos, para que parezca una grieta y no una curva
  function quiebra(ps, j, k) { const o = [ps[0]]; for (let i = 1; i < ps.length; i++) { const [a, b] = [ps[i - 1], ps[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 11)); for (let q = 1; q <= n; q++) { const f = q / n, z = q === n && i === ps.length - 1 ? 0 : (azar(i * 40 + q, k) - 0.5) * j; o.push([a[0] + (b[0] - a[0]) * f - ((b[1] - a[1]) / l) * z, a[1] + (b[1] - a[1]) * f + ((b[0] - a[0]) / l) * z]); } } return o; }
  function grieta(g, ps, q, w, k = 1, col, j = 9) { if (q <= 0) return; const z = quiebra(ps, j, k); S("path", { d: "M" + z.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L"), pathLength: 1, "stroke-dasharray": `${Math.min(1, q).toFixed(3)} 2`, fill: "none", stroke: col || css("--ink"), "stroke-width": w, "stroke-linejoin": "round" }, g); }

  // ---------- Reloj, aviso y explicación ----------
  // fallo: { id, u, T: segundos que aguanta, dur: segundos que tarda en caer, aviso, titulo, que, por, real, fix, arreglar() }
  function crea({ svg, root, pinta }) {
    const c = { fase: "ok", d: 0, t: 0, f: null }, caja = mk("div", "cede"), txt = mk("div", "ctxt"), tit = mk("b"), sub = mk("p"), bar = mk("div", "cbar"), bi = mk("i"), inf = mk("div", "informe"), chip = mk("button", "cchip", "Está cediendo. Ver"); let id = 0, ant = 0, vis = true, cerca = true, vel = 1, ku = "", kf = "", nota = null, tardo = 0, tcr = 0; const mudo = mk("button", "alt csn", "Sonido: no"); mudo.type = "button"; mudo.setAttribute("aria-pressed", "false"); mudo.onclick = () => { sonido(!son.on); document.querySelectorAll(".csn").forEach((b) => { b.textContent = "Sonido: " + (son.on ? "sí" : "no"); b.setAttribute("aria-pressed", son.on); }); }; caja.append(mudo);
    tit.setAttribute("role", "status"); bar.setAttribute("aria-hidden", "true"); bar.append(bi); txt.append(tit, sub); caja.prepend(txt, bar); inf.hidden = chip.hidden = true; chip.type = "button"; svg.after(caja, inf, chip); chip.onclick = () => svg.scrollIntoView({ block: "center", behavior: quieto() ? "auto" : "smooth" });
    const s1 = (x) => nf(x, 1) + " s", chips = () => { chip.hidden = !(c.fase === "cede" && !vis && cerca); };
    function hud() {
      caja.dataset.f = c.fase === "cede" && c.f.lim ? "justo" : c.fase === "ok" || c.fase === "vuelve" ? (nota && nota.justo ? "justo" : "ok") : c.fase; chips();
      if (c.fase === "cede") { tit.textContent = c.f.aviso; } else if (c.fase === "cae") { tit.textContent = c.f.titulo; sub.textContent = vel < 1 ? "A cámara lenta." : "Ya no hay marcha atrás."; } else if (c.fase === "caida") { tit.textContent = c.f.titulo; sub.textContent = c.f.fat ? "Aguantó " + edad(c.f.vida) + ", " + muchos(c.f.nf) + " ciclos." : quieto() ? "Aguantaría unos " + s1(c.f.T) + "." : "Aguantó " + s1(tardo || c.f.T) + " y cayó en " + s1(c.f.cae || c.f.dur) + "."; } else { tit.textContent = nota ? nota.t : "Aguanta"; sub.textContent = nota ? nota.p : ""; }
    }
    function cuenta() { bi.style.transform = `scaleX(${c.fase === "cae" || c.fase === "caida" ? 0 : 1 - (c.f && c.f.lim && !c.f.fat ? 0 : c.d)})`; if (c.fase === "cede" && c.f.cuenta) { const q = c.f.cuenta(c.d); if (sub.textContent !== q) sub.textContent = q; if (c.f.lim && c.d >= c.f.lim && c.f.final) tit.textContent = c.f.final; } else if (c.fase === "cede" && c.f.lim) sub.textContent = c.f.nota; else if (c.fase === "cede") sub.textContent = "Se rompe en " + s1(Math.max(0, (1 - c.d) * c.f.T)) + " si no lo arreglas."; }
    function informe() {
      clear(inf); inf.hidden = c.fase !== "caida"; if (inf.hidden) return; const f = c.f, dl = mk("dl"), add = (a, b) => { if (b) dl.append(mk("dt", null, a), mk("dd", null, b)); }; add("Qué ha fallado", f.que); add("Por qué así", f.por); add("En la realidad", f.real); add("Cómo se evita", f.fix);
      const bs = mk("div", "cbts"), bt = (t, fn, cl) => { const b = mk("button", cl, t); b.type = "button"; b.onclick = fn; bs.append(b); }; if (!quieto()) { bt("Repetir", () => repite(1), "alt"); bt("A cámara lenta", () => repite(0.3), "alt"); } bt("Arreglar y reconstruir", () => { f.arreglar(); tit.tabIndex = -1; tit.focus({ preventScroll: true }); }); inf.append(dl, bs);
    }
    function repite(v) { vel = v; c.fase = "cae"; c.t = 0; c.d = 1; informe(); hud(); svg.scrollIntoView({ block: "nearest", behavior: "smooth" }); pide(); }
    function fin() { c.fase = "caida"; c.t = c.f.dur; kf = ku; vel = 1; hud(); informe(); }
    const pide = () => { if (!id) { ant = 0; id = requestAnimationFrame(tic); } };
    function tic(ts) {
      id = 0; const dt = ant ? Math.min(0.05, (ts - ant) / 1000) : 0; ant = ts; if (!vis) return;
      if (c.fase === "cede") { const L = c.f.lim; if (L) { c.d = c.d > L ? Math.max(L, c.d - dt / 2) : Math.min(L, c.d + dt / c.f.T); if (c.d === L) { cuenta(); pinta(); return; } } else c.d += dt / c.f.T; tardo += dt; tcr -= dt; if (tcr < 0 && !c.f.fat) { crac(0.3 + c.d); tcr = (0.5 - 0.42 * c.d) * (0.5 + Math.random()); } if (c.d >= 1) { c.d = 1; c.t = 0; c.fase = "cae"; crac(2); bum(0.35); hud(); } }
      else if (c.fase === "vuelve") { c.d -= dt / 0.8; tardo = 0; if (c.d <= 0) { c.d = 0; c.fase = "ok"; c.f = null; hud(); } }
      else if (c.fase === "cae") { const t1 = c.t; c.t += dt * vel * (vel === 1 && c.t < 0.3 ? 0.4 : 1); for (const [tg, v] of c.f.gt || [[c.f.cae, 1]]) if (t1 < tg && c.t >= tg) bum(v); if (c.t >= c.f.dur) fin(); }
      cuenta(); pinta(); if (c.fase === "cede" || c.fase === "vuelve" || c.fase === "cae") id = requestAnimationFrame(tic);
    }
    // Se llama cada vez que cambian los datos. key identifica los datos: si no han cambiado, no se reconstruye nada.
    c.revisa = (f, key, n) => {
      nota = n; ku = key; if (c.fase === "cae" || (c.fase === "caida" && key === kf)) return; if (c.fase === "caida") { c.d = 0; c.t = 0; c.f = null; tardo = 0; }
      if (f && f.lim && quieto()) { c.f = f; c.d = f.lim; c.fase = "cede"; informe(); hud(); cuenta(); return; }
      if (f && quieto()) { c.f = f; c.d = 1; c.fase = "caida"; c.t = f.dur; kf = key; hud(); informe(); cuenta(); return; }
      if (f) { c.f = f; if (c.fase !== "cede") c.fase = "cede"; } else c.fase = c.d > 0 ? "vuelve" : "ok"; if (c.fase === "ok") c.f = null;
      informe(); hud(); cuenta(); if (c.fase !== "ok") pide();
    };
    c.para = () => { cancelAnimationFrame(id); id = 0; }; c.salta = (fase, d, t) => { c.para(); c.fase = fase; c.d = d; c.t = t; hud(); cuenta(); pinta(); }; // para las pruebas
    new IntersectionObserver((e) => { vis = e.at(-1).intersectionRatio >= 0.35; chips(); if (vis && c.fase !== "ok" && c.fase !== "caida") pide(); }, { threshold: [0, 0.35, 0.7] }).observe(svg); new IntersectionObserver((e) => { cerca = e.at(-1).isIntersecting; chips(); }).observe(root);
    return c;
  }
  return { crea, caida, ciclos, muchos, edad, cansancio, anios, ritmo, onda, chispas, granos, cielo, lupa, polvo, cascotes, grieta, quiebra, temblor, azar, tope, suave };
})();
