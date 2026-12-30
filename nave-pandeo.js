// Primera forma de pandeo de la nave con mucha nieve, calculada con Ansys: con cruces en la cubierta y sin ellas.
// Los datos tienen otros cinco casos y tres formas de cada uno; aquí solo se enseñan estos dos.
window.NavePandeo = (() => {
  "use strict";
  const D = window.NAVE_PANDEO, NS = "http://www.w3.org/2000/svg", EXA = 1.7, mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }, S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const CASOS = [["nieve-con-cruces", "Con cruces en la cubierta.", "Las cruces sujetan las correas, y estas, el dintel. Solo puede pandear en ondas cortas, entre una correa y la siguiente."], ["nieve-sin-cubierta", "Sin cruces en la cubierta.", "Las correas unen los dinteles, pero nada las sujeta a ellas. Se mueven todos a la vez, en una sola curva de alero a alero."]];
  const st = { giro: 36, t: 1 }; let figs = [], raf = 0;
  function dibuja() {
    for (const { svg, c } of figs) {
      const W = svg.clientWidth; if (!W) continue; const H = Math.round(Math.max(230, Math.min(330, W * 0.6))), a = (st.giro * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), pit = 0.42, s = c.s[0], e = Math.min(W / 39, H / 25), k = EXA * st.t;
      const P = (x, y, z) => { const X = x - 15, Y = y - 10, d = X * sa + Y * ca, f = 95 / (95 + d); return [W / 2 + (X * ca - Y * sa) * f * e, H * 0.6 - (z * Math.cos(pit) + d * Math.sin(pit)) * f * e]; }, N = (n, q) => P(...[0, 1, 2].map((j) => D.n[3 * n + j] + (q * s[3 * n + j]) / 1000));
      const v = (n) => Math.hypot(s[3 * n], s[3 * n + 1], s[3 * n + 2]) / 1000, por = Array(6).fill(0); for (const [t, p, ns] of D.b) if (t) for (const n of ns) por[p] = Math.max(por[p], v(n));
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H); svg.replaceChildren(); const T = (p) => "M" + p.map((q) => q.map((u) => u.toFixed(1)).join(" ")).join("L"), L = (p, cl) => S("path", { d: T(p), class: cl }, svg);
      S("path", { d: T([[-2, -2], [32, -2], [32, 22], [-2, 22]].map(([x, y]) => P(x, y, 0))) + "Z", class: "np-s" }, svg);
      for (const [t, i, j] of c.ot) L([N(i, k), N(j, k)], t === 3 ? "np-t" : "np-o"); for (const [t, p, ns] of D.b) if (t && por[p] > 0.15) L(ns.map((n) => N(n, 0)), "np-r");
      const lejos = (b) => { const n = b[2][4]; return (D.n[3 * n] - 15) * sa + (D.n[3 * n + 1] - 10) * ca; }; for (const [t, p, ns] of [...D.b].sort((p, q) => lejos(q) - lejos(p))) L(ns.map((n) => N(n, k)), t && por[p] > 0.15 ? "np-m" : "np-b");
    }
  }
  function anima() { cancelAnimationFrame(raf); if (matchMedia("(prefers-reduced-motion:reduce)").matches) { st.t = 1; dibuja(); return; } const t0 = performance.now(), paso = (t) => { const u = Math.min(1, (t - t0) / 1100); st.t = u * u * (3 - 2 * u); dibuja(); if (u < 1) raf = requestAnimationFrame(paso); }; raf = requestAnimationFrame(paso); }
  function build() {
    const r = document.getElementById("nave-formas-fig"); if (!r || !D) return;
    figs = CASOS.map(([id, t, x]) => {
      const fig = mk("figure"), caja = mk("div", "np-c"), svg = S("svg", { role: "img", tabindex: 0, "aria-label": "Forma de pandeo de la nave. " + t + " " + x }), guia = mk("span", "ag-g", "Arrastra para girar"), pie = mk("figcaption"); caja.append(svg, guia); pie.append(mk("b", null, t), " " + x); fig.append(caja, pie); r.append(fig);
      let x0 = null; svg.addEventListener("pointerdown", (e) => { x0 = e.clientX; svg.setPointerCapture(e.pointerId); }); svg.addEventListener("pointermove", (e) => { if (x0 == null) return; st.giro += (e.clientX - x0) * 0.4; x0 = e.clientX; dibuja(); }); for (const n of ["pointerup", "pointercancel"]) svg.addEventListener(n, () => { x0 = null; });
      svg.addEventListener("keydown", (e) => { const d = { ArrowLeft: -8, ArrowRight: 8 }[e.key]; if (d) { e.preventDefault(); st.giro += d; dibuja(); } }); new ResizeObserver(() => dibuja()).observe(svg); return { svg, c: D.casos.find((c) => c.id === id) };
    });
    const d = r.closest("details"); if (d) d.addEventListener("toggle", () => { if (d.open) anima(); });
  }
  return { build, st };
})();
