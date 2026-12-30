// "Más canto, menos fuerza": un trozo de viga en I y otro de celosía con el mismo flector. Al cambiar la distancia z cambian las dos fuerzas, F = M / z.
window.Canto = (function () {
  const M = 100, NS = "http://www.w3.org/2000/svg";
  const s0 = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const m0 = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), nf = (x, d = 0) => x.toLocaleString("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: d });
  const ESC = 118, AL = 236; let z = 40, ui = null;
  function trozo(p, S, x0, y0, w, cual, C) {
    const h = (z / 100) * ESC, F = M / (z / 100), la = (w < 380 ? 72 : 104) * (F / 500), xa = x0 + 48, xc = xa + (w < 380 ? 96 : Math.min(210, w - 290)), ym = y0 + 32 + (1.2 * ESC) / 2 + 8, a = ym - h / 2, b = ym + h / 2, R = (x, y, an, al, f) => S("rect", { x, y, width: an, height: al, fill: f, stroke: C.ink, "stroke-width": 1.3 }, p.svg);
    p.text(x0 + 4, y0 + 16, cual === "viga" ? "Viga en I, vista de lado" : "Celosía, vista de lado", { a: "start", w: 700, size: 15 });
    if (cual === "viga") { R(xa, a, xc - xa, h, C.ac); R(xa, a - 4, xc - xa, 8, C.co); R(xa, b - 4, xc - xa, 8, C.tr); if (h > 60) p.text((xa + xc) / 2, ym + 4, "alma", { size: 13 }); }
    else {
      const n = 3, d = (xc - 12 - xa) / n, li = (x1, y1, x2, y2, c, q) => p.ln(x1, y1, x2, y2, c, q);
      for (let i = 0; i < n; i++) { li(xa + i * d, b, xa + (i + 0.5) * d, a, C.mut, 3.4); li(xa + (i + 0.5) * d, a, xa + (i + 1) * d, b, C.mut, 3.4); }
      li(xa, a, xc, a, C.co, 7); li(xa, b, xc, b, C.tr, 7); for (let i = 0; i <= n; i++) { S("circle", { cx: xa + i * d, cy: b, r: 4.5, fill: C.fig, stroke: C.ink, "stroke-width": 1.5 }, p.svg); if (i < n) S("circle", { cx: xa + (i + 0.5) * d, cy: a, r: 4.5, fill: C.fig, stroke: C.ink, "stroke-width": 1.5 }, p.svg); }
    }
    { // la sección, a la misma altura que las dos fuerzas
      const xs = x0 + w - 26, q = 17; p.text(x0 + w - 4, y0 + 16, "Sección", { a: "end", w: 700, size: 15 });
      if (cual === "viga") { R(xs - 3, a, 6, h, C.ac); R(xs - q, a - 4, 2 * q, 8, C.co); R(xs - q, b - 4, 2 * q, 8, C.tr); } else { p.ln(xs, a, xs, b, C.mut, 1.2, { "stroke-dasharray": "3 4" }); R(xs - 5.5, a - 5.5, 11, 11, C.co); R(xs - 5.5, b - 5.5, 11, 11, C.tr); }
    }
    p.ln(xc, a - 13, xc, b + 13, C.mut, 1.3, { "stroke-dasharray": "4 4" });
    p.arrow(xc + 5 + la, a, xc + 4, a, C.co, 4, 12); p.arrow(xc + 4, b, xc + 5 + la, b, C.tr, 4, 12);
    p.text(xc + la + 13, a + 5, nf(F) + " kN", { a: "start", w: 700, size: 15, c: C.co }); p.text(xc + la + 13, b + 5, nf(F) + " kN", { a: "start", w: 700, size: 15, c: C.tr });
    if (h > 44) p.dimV(xc + 16, a + 7, b - 7, nf(z) + " cm");
    const r = 30; p.path(`M${xa - 10} ${ym + r}A${r + 4} ${r + 4} 0 0 1 ${xa - 10} ${ym - r}`, C.ink, 2.4); p.head(xa - 5, ym - r - 2, -0.35, C.ink, 9); p.text(xa - 24, ym + 5, "M", { w: 700, size: 15 });
  }
  function pinta() {
    const { svg } = ui, W = svg.clientWidth; if (!W) return; const dos = W > 640, an = dos ? (W - 24) / 2 : W, C = { ink: v("--ink"), mut: v("--mut"), fig: v("--fig"), co: v("--comp"), tr: v("--trac"), ac: "light-dark(#d5dae3,#3a4252)" };
    svg.replaceChildren(); const p = Piezas.lapiz(svg, W, C); trozo(p, s0, 0, 0, an, "viga", C); trozo(p, s0, dos ? an + 24 : 0, dos ? 0 : AL, an, "celosia", C); const H = dos ? AL : 2 * AL; svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px";
  }
  function pon() {
    z = Number(ui.i.value); const F = M / (z / 100); ui.o.textContent = nf(z) + " cm"; ui.i.setAttribute("aria-valuetext", nf(z) + " centímetros, " + nf(F) + " kilonewtons");
    ui.n.replaceChildren(m0("span", "f", "F = M / z = 100 / " + nf(z / 100, 2) + " = " + nf(F) + " kN"), document.createTextNode(z <= 60 ? " Con el doble de distancia, " + nf(2 * z) + " cm, sería la mitad: " + nf(F / 2) + " kN." : " Con la mitad de distancia, " + nf(z / 2) + " cm, sería el doble: " + nf(2 * F) + " kN.")); pinta();
  }
  function build() {
    const root = document.getElementById("canto-sim"); if (!root) return; const d = m0("div", "sl"), l = m0("label"), o = m0("output"), i = m0("input"), n = m0("p", "por"), fig = m0("figure"), svg = s0("svg", { role: "img", "aria-label": "Un trozo de viga en I y otro de celosía con el mismo flector. Arriba hay una fuerza de compresión y abajo, una igual de tracción" }), cap = m0("figcaption", null, "Los dos trozos reciben el mismo flector, M = 100 kN·m. A la derecha de cada uno, su sección, es decir, la pieza cortada y vista de frente. Solo se dibujan las fuerzas que produce ese flector. Rojo, compresión; azul, tracción.");
    i.type = "range"; i.id = l.htmlFor = "canto-z"; i.min = 20; i.max = 120; i.step = 5; i.value = z; l.append(m0("span", null, "Distancia entre las dos fuerzas (z)"), o); d.append(l, i); n.style.minHeight = "0"; n.setAttribute("aria-live", "polite"); fig.append(svg, cap); const pa = m0("div", "pb pb1 pe-p"); pa.append(d, n); root.append(pa, fig); ui = { svg, i, o, n };
    i.oninput = pon; new ResizeObserver(() => requestAnimationFrame(() => svg.clientWidth && pinta())).observe(fig); new MutationObserver(pinta).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", pinta); pon();
  }
  return { build };
})();
