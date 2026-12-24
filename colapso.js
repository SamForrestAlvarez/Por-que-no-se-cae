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
    for (let i = 0; i < 11; i++) { const an = Math.PI * (0.02 + 0.96 * azar(i, k)), d = s * a * (0.35 + 0.95 * azar(i, k + 3)); S("circle", { cx: x + Math.cos(an) * d * 1.5, cy: y - Math.sin(an) * d * 0.6, r: s * (0.12 + 0.34 * a * (0.5 + azar(i, k + 7))), fill: col, opacity: o }, g); }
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
    const c = { fase: "ok", d: 0, t: 0, f: null }, caja = mk("div", "cede"), txt = mk("div", "ctxt"), tit = mk("b"), sub = mk("p"), bar = mk("div", "cbar"), bi = mk("i"), inf = mk("div", "informe"), chip = mk("button", "cchip", "Está cediendo. Ver"); let id = 0, ant = 0, vis = true, cerca = true, vel = 1, ku = "", kf = "", nota = null, tardo = 0;
    tit.setAttribute("role", "status"); bar.setAttribute("aria-hidden", "true"); bar.append(bi); txt.append(tit, sub); caja.append(txt, bar); inf.hidden = chip.hidden = true; chip.type = "button"; svg.after(caja, inf, chip); chip.onclick = () => svg.scrollIntoView({ block: "center", behavior: quieto() ? "auto" : "smooth" });
    const s1 = (x) => nf(x, 1) + " s", chips = () => { chip.hidden = !(c.fase === "cede" && !vis && cerca); };
    function hud() {
      caja.dataset.f = c.fase === "ok" || c.fase === "vuelve" ? (nota && nota.justo ? "justo" : "ok") : c.fase; chips();
      if (c.fase === "cede") { tit.textContent = c.f.aviso; } else if (c.fase === "cae") { tit.textContent = c.f.titulo; sub.textContent = vel < 1 ? "A cámara lenta." : "Ya no hay marcha atrás."; } else if (c.fase === "caida") { tit.textContent = c.f.titulo; sub.textContent = quieto() ? "Aguantaría unos " + s1(c.f.T) + "." : "Aguantó " + s1(tardo || c.f.T) + " y cayó en " + s1(c.f.cae || c.f.dur) + "."; } else { tit.textContent = nota ? nota.t : "Aguanta"; sub.textContent = nota ? nota.p : ""; }
    }
    function cuenta() { bi.style.transform = `scaleX(${c.fase === "cae" || c.fase === "caida" ? 0 : 1 - c.d})`; if (c.fase === "cede") sub.textContent = "Se rompe en " + s1(Math.max(0, (1 - c.d) * c.f.T)) + " si no lo arreglas."; }
    function informe() {
      clear(inf); inf.hidden = c.fase !== "caida"; if (inf.hidden) return; const f = c.f, dl = mk("dl"), add = (a, b) => { if (b) dl.append(mk("dt", null, a), mk("dd", null, b)); }; add("Qué ha fallado", f.que); add("Por qué así", f.por); add("En la realidad", f.real); add("Cómo se evita", f.fix);
      const bs = mk("div", "cbts"), bt = (t, fn, cl) => { const b = mk("button", cl, t); b.type = "button"; b.onclick = fn; bs.append(b); }; if (!quieto()) { bt("Repetir", () => repite(1), "alt"); bt("A cámara lenta", () => repite(0.3), "alt"); } bt("Arreglar y reconstruir", () => { f.arreglar(); tit.tabIndex = -1; tit.focus({ preventScroll: true }); }); inf.append(dl, bs);
    }
    function repite(v) { vel = v; c.fase = "cae"; c.t = 0; c.d = 1; informe(); hud(); svg.scrollIntoView({ block: "nearest", behavior: "smooth" }); pide(); }
    function fin() { c.fase = "caida"; c.t = c.f.dur; kf = ku; vel = 1; hud(); informe(); }
    const pide = () => { if (!id) { ant = 0; id = requestAnimationFrame(tic); } };
    function tic(ts) {
      id = 0; const dt = ant ? Math.min(0.05, (ts - ant) / 1000) : 0; ant = ts; if (!vis) return;
      if (c.fase === "cede") { c.d += dt / c.f.T; tardo += dt; if (c.d >= 1) { c.d = 1; c.t = 0; c.fase = "cae"; hud(); } }
      else if (c.fase === "vuelve") { c.d -= dt / 0.8; tardo = 0; if (c.d <= 0) { c.d = 0; c.fase = "ok"; c.f = null; hud(); } }
      else if (c.fase === "cae") { c.t += dt * vel; if (c.t >= c.f.dur) fin(); }
      cuenta(); pinta(); if (c.fase === "cede" || c.fase === "vuelve" || c.fase === "cae") id = requestAnimationFrame(tic);
    }
    // Se llama cada vez que cambian los datos. key identifica los datos: si no han cambiado, no se reconstruye nada.
    c.revisa = (f, key, n) => {
      nota = n; ku = key; if (c.fase === "cae" || (c.fase === "caida" && key === kf)) return; if (c.fase === "caida") { c.d = 0; c.t = 0; c.f = null; tardo = 0; }
      if (f && quieto()) { c.f = f; c.d = 1; c.fase = "caida"; c.t = f.dur; kf = key; hud(); informe(); cuenta(); return; }
      if (f) { c.f = f; if (c.fase !== "cede") c.fase = "cede"; } else c.fase = c.d > 0 ? "vuelve" : "ok"; if (c.fase === "ok") c.f = null;
      informe(); hud(); cuenta(); if (c.fase !== "ok") pide();
    };
    c.para = () => { cancelAnimationFrame(id); id = 0; }; c.salta = (fase, d, t) => { c.para(); c.fase = fase; c.d = d; c.t = t; hud(); cuenta(); pinta(); }; // para las pruebas
    new IntersectionObserver((e) => { vis = e.at(-1).intersectionRatio >= 0.35; chips(); if (vis && c.fase !== "ok" && c.fase !== "caida") pide(); }, { threshold: [0, 0.35, 0.7] }).observe(svg); new IntersectionObserver((e) => { cerca = e.at(-1).isIntersecting; chips(); }).observe(root);
    return c;
  }
  return { crea, caida, polvo, cascotes, grieta, quiebra, temblor, azar, tope, suave };
})();
