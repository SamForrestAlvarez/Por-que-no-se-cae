// Las formas de pandeo de la nave entera, calculadas con Ansys para siete casos. Son ejemplos: no cambian con los mandos de la nave.
window.NavePandeo = (() => {
  "use strict";
  const D = window.NAVE_PANDEO, NS = "http://www.w3.org/2000/svg", EXA = 1.7, GIRO = 36, mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d }), S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const NOM = { "nieve-con-cruces": ["Nieve", "con todas las cruces"], "nieve-sin-cubierta": ["Nieve", "sin cruces en la cubierta"], "nieve-empotrado": ["Nieve", "con el pie empotrado"], "nieve-tirante": ["Nieve", "con tirante"], "viento-lado": ["Viento de lado", "con todas las cruces"], "viento-frente": ["Viento de frente", "con todas las cruces"], "viento-frente-sin-cubierta": ["Viento de frente", "sin cruces en la cubierta"] };
  const st = { c: 1, m: 0, giro: GIRO, t: 1 }; let el, raf = 0;
  const lista = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l.at(-1) : l[0]);
  // Qué dinteles se mueven y si las correas los sujetan
  function lee(c, m) {
    const s = c.s[m], por = Array(6).fill(0), v = (n) => Math.hypot(s[3 * n], s[3 * n + 1], s[3 * n + 2]) / 1000; for (const [t, p, ns] of D.b) if (t) for (const n of ns) por[p] = Math.max(por[p], v(n));
    const mov = por.map((q, i) => [q, i + 1]).filter(([q]) => q > 0.15).map(([, i]) => i), libre = Math.max(...[3, 4, 5].flatMap((k) => mov.map((p) => v((p - 1) * 7 + k)))) > 0.3; return { mov, libre, por };
  }
  function dibuja() {
    const { svg } = el, W = svg.clientWidth; if (!W) return; const H = Math.round(Math.max(270, Math.min(420, W * 0.62))), a = (st.giro * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), pit = 0.42, c = D.casos[st.c], s = c.s[st.m], { por } = lee(c, st.m), e = Math.min(W / 39, H / 25);
    const P = (x, y, z) => { const X = x - 15, Y = y - 10, d = X * sa + Y * ca, f = 95 / (95 + d); return [W / 2 + (X * ca - Y * sa) * f * e, H * 0.6 - (z * Math.cos(pit) + d * Math.sin(pit)) * f * e]; }, N = (n, k) => P(...[0, 1, 2].map((j) => D.n[3 * n + j] + (k * s[3 * n + j]) / 1000));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H); svg.replaceChildren(); const L = (p, cl) => S("path", { d: "M" + p.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L"), class: cl }, svg), k = EXA * st.t;
    S("path", { d: "M" + [[-2, -2], [32, -2], [32, 22], [-2, 22]].map(([x, y]) => P(x, y, 0).map((v) => v.toFixed(1)).join(" ")).join("L") + "Z", class: "np-s" }, svg);
    for (const [t, i, j] of c.ot) L([N(i, k), N(j, k)], t === 3 ? "np-t" : "np-o"); for (const [t, p, ns] of D.b) if (t && por[p] > 0.15) L(ns.map((n) => N(n, 0)), "np-r");
    const orden = [...D.b].sort((p, q) => { const d = (b) => { const n = b[2][4]; return (D.n[3 * n] - 15) * sa + (D.n[3 * n + 1] - 10) * ca; }; return d(q) - d(p); }); for (const [t, p, ns] of orden) L(ns.map((n) => N(n, k)), t && por[p] > 0.15 ? "np-m" : "np-b");
  }
  function anima() { cancelAnimationFrame(raf); if (matchMedia("(prefers-reduced-motion:reduce)").matches) { st.t = 1; dibuja(); return; } const t0 = performance.now(), paso = (t) => { const u = Math.min(1, (t - t0) / 900); st.t = u * u * (3 - 2 * u); dibuja(); if (u < 1) raf = requestAnimationFrame(paso); }; raf = requestAnimationFrame(paso); }
  function pon(c, m = 0) {
    st.c = c; st.m = m; const k = D.casos[c], { mov, libre } = lee(k, m), todos = mov.length === 6; el.filas.forEach((r, i) => { r.classList.toggle("on", i === c); r.querySelector("button").setAttribute("aria-pressed", String(i === c)); }); el.ms.forEach((b, i) => { b.setAttribute("aria-pressed", String(i === m)); b.textContent = i + 1 + ".ª: × " + nf(k.f[i], 2); });
    el.dice.replaceChildren(mk("b", null, todos ? "Se mueven los seis dinteles a la vez. " : "Se mueven los dinteles de los pórticos " + lista(mov) + ". "), libre ? (m ? "Las correas los unen, pero no los sujetan: se van con ellos." : "Las correas los unen, pero sin las cruces no hay nada que las sujete: cada dintel queda suelto de alero a alero.") : "Las cruces sujetan las correas, y estas sujetan el dintel. Solo puede curvarse entre una correa y la siguiente.", " " + (k.f[0] === k.f[1] && m < 2 && !libre ? "La primera y la segunda forma son casi iguales: la nave es simétrica." : ""));
    el.svg.setAttribute("aria-label", "Forma de pandeo de la nave: " + NOM[k.id].join(", ").toLowerCase() + ". " + el.dice.textContent); anima();
  }
  // El caso más parecido a la nave que hay puesta
  function elige(o) { let b = 0, mx = -1; D.casos.forEach((c, i) => { const w = c.o.v > 0, viento = o.v >= 100 && o.nieve < 1, p = (c.o.cubierta === o.cubierta ? 8 : 0) + (w === viento ? 4 : 0) + (!w || c.o.dir === o.dir ? 2 : 0) + (c.o.pie === o.pie ? 1.5 : 0) + (c.o.tirante === o.tirante ? 1 : 0); if (p > mx) { mx = p; b = i; } }); pon(b); }
  function build() {
    const r = document.getElementById("nave-formas-fig"); if (!r || !D) return; const fig = mk("figure"), caja = mk("div", "np-c"), svg = S("svg", { role: "img", tabindex: 0 }), guia = mk("span", "ag-g", "Arrastra para girar"), ms = mk("div", "np-ms"), der = mk("div"), tb = mk("table", "np-tb"), hd = mk("thead"), bd = mk("tbody"), dice = mk("p", "np-d"); caja.append(svg, guia); fig.append(caja, ms); dice.setAttribute("aria-live", "polite");
    ms.append(mk("span", null, "Forma")); const bs = [0, 1, 2].map((i) => { const b = mk("button", "alt"); b.type = "button"; b.onclick = () => pon(st.c, i); ms.append(b); return b; }), re = mk("button", "alt np-re", "Repetir"); re.type = "button"; re.onclick = anima; ms.append(re);
    const h = mk("tr"); for (const t of ["Caso", "Ansys, nave ideal", "Eurocódigo"]) { const c = mk("th", null, t); c.scope = "col"; h.append(c); } hd.append(h);
    const filas = D.casos.map((c, i) => { const f = mk("tr"), a = mk("th"), b = mk("button", "enl"), u = Nave.calc({ rigidas: true, correas: true, pilar: "acero", perfil: "260", pg: 0, ...c.o }).pan.u, n = NOM[c.id]; a.scope = "row"; b.type = "button"; b.append(mk("b", null, n[0]), " " + n[1]); b.onclick = () => pon(i); a.append(b); const e = mk("td", u >= 1 ? "np-no" : null, nf(u * 100, 0) + " %"); f.append(a, mk("td", null, "× " + nf(c.f[0], 2)), e); f.onclick = (ev) => { if (!ev.target.closest("button")) pon(i); }; bd.append(f); return f; });
    tb.append(hd, bd); der.append(tb, dice); r.append(fig, der); el = { svg, filas, ms: bs, dice };
    let x0 = null; svg.addEventListener("pointerdown", (e) => { x0 = e.clientX; svg.setPointerCapture(e.pointerId); }); svg.addEventListener("pointermove", (e) => { if (x0 == null) return; st.giro += (e.clientX - x0) * 0.4; x0 = e.clientX; guia.hidden = true; dibuja(); }); for (const t of ["pointerup", "pointercancel"]) svg.addEventListener(t, () => { x0 = null; });
    svg.addEventListener("keydown", (e) => { const d = { ArrowLeft: -8, ArrowRight: 8 }[e.key]; if (d) { e.preventDefault(); st.giro += d; dibuja(); } }); new ResizeObserver(() => dibuja()).observe(svg); pon(1);
  }
  return { build, elige, st };
})();
