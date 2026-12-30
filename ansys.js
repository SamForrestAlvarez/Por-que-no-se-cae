// La esquina de la nave: tabla con las 12 calculadas en Ansys y los esquemas de la cartela y sus refuerzos. La nieve, la cartela y el pilar los pone la nave (nave.js). El mapa en 3D está en ansys-nave.js.
// Los datos (ansys-datos.js) se piden al acercarse a la tabla. Se calcularon con 1,85 kN/m²; en régimen elástico, la tensión es proporcional a la carga.
window.Ansys = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−");
  const C = { ink: "var(--ink)", mut: "var(--mut)", fig: "var(--fig)" };
  const FY = 275, Q0 = 1.85, G0 = 0.35; // MPa y kN/m²
  const CAR = [["n", "Sin cartela", "", 0, 0], ["p", "Pequeña", "50 × 15 cm", 500, 150], ["m", "Mediana", "1 m × 30 cm", 1000, 300], ["g", "Grande", "1,5 m × 40 cm", 1500, 400]], PIL = ["220", "260", "300"];
  const listos = {};
  function caso(id) {
    if (listos[id]) return listos[id]; const d = window.ANSYS_ESQUINA[id], alas = d.a.map(([x1, y1, x2, y2]) => ({ x1, y1, x2, y2 })), sup = alas.find((q) => q.x1 < 0 && q.x2 > q.x1 && q.y2 > q.y1), techo = (x) => sup.y1 + (x - sup.x1) * 0.2; // techo: el ala de arriba del dintel
    return (listos[id] = { ...d, techo });
  }
  const inicio = (d) => ((FY * Q0) / d.max - G0) * 100; // nieve con la que el alma llega a 275 MPa
  const esc = (n) => (n / 100 + G0) / Q0; // n en kg/m²
  const partes = {};

  function crea(root) {
    if (!root) return; root.classList.add("an"); const st = { c: "n", p: "260", n: 60 }; let pedido = false, D = null; const tw = mk("div", "an-t"), ab = mk("div", "an-2"), lee0 = document.getElementById("an-lee"); ab.append(tw); if (lee0) ab.append(lee0); root.append(ab);
    // tabla: nieve con la que empieza a ceder cada una de las 12 esquinas; cada casilla es un botón
    const tb = mk("table"), th = mk("thead"), tr = mk("tr"), bd = mk("tbody"), cel = []; tr.append(mk("th", null, "Pilar")); for (const c of CAR) { const h = mk("th", null, c[1]); if (c[2]) h.append(mk("small", null, c[2])); tr.append(h); } th.append(tr);
    for (const p of PIL) { const f = mk("tr"), h = mk("th", null, "HEB " + p); h.scope = "row"; f.append(h); for (const c of CAR) { const t = mk("td"), b = mk("button"); b.type = "button"; b.onclick = () => Nave.esquina(c[0], p); t.append(b); f.append(t); cel.push({ b, id: c[0] + p }); } bd.append(f); }
    tb.append(th, bd); const te = mk("p", "meta"); tw.append(mk("h4", null, "Nieve con la que empieza a ceder el alma, en kg/m²"), te, tb);

    function pinta() {
      if (!window.ANSYS_ESQUINA) return; D = caso(st.c + st.p);
      for (const { b, id } of cel) { const q = window.ANSYS_ESQUINA[id], si = q.max * esc(st.n) > FY; b.textContent = nf(inicio(q)); b.className = si ? "si" : ""; b.setAttribute("aria-pressed", String(id === st.c + st.p)); b.setAttribute("aria-label", "HEB " + id.slice(1) + ", " + CAR.find((c) => c[0] === id[0])[1].toLowerCase() + ": " + nf(inicio(q)) + " kg/m²" + (si ? ". Con la nieve elegida, cede" : "")); }
      te.textContent = "En gris, las que ceden solo con la nieve que tiene ahora la nave, " + nf(st.n) + " kg/m². Pulsa una casilla para ver esa esquina en la figura."; cartela();
    }
    // Apartado de la cartela: tres esquemas con el pilar elegido y la cartela elegida (la mediana, si no hay ninguna)
    const T1 = { ac: "light-dark(#d5dae3,#3a4252)", di: "light-dark(#b9cbe4,#33527d)", ca: "light-dark(#f3d58c,#7a5f1c)", su: "light-dark(#c46a00,#ffb347)", mo: "light-dark(#7a2f9e,#d09bf0)", mc: "light-dark(#e3cdf0,#5a3a70)" };
    const hoja = (id) => { const s = document.getElementById(id), W = s ? s.clientWidth : 0; if (!W) return null; s.replaceChildren(); const p = Piezas.lapiz(s, W, C); return { s, W, p, T: (x, y, t, q) => p.text(x, y, t, { size: 14, ...q }), alto: (H) => { s.setAttribute("viewBox", `0 0 ${W} ${Math.round(H)}`); s.style.height = Math.round(H) + "px"; } }; };
    const elegida = () => CAR.find((c) => c[0] === (st.c === "n" ? "m" : st.c));
    // Pilar, dintel y cartela de frente. hue: separación entre pilar y dintel, en píxeles
    function esquina({ s, p, T }, x0, y0, an, q, d, hue) {
      const xi = d.h / 2, e = (an - (hue ? 62 : 16)) / 1780, ys = d.techo(xi), bajo = d.yi + CAR.find((c) => c[0] === d.car)[4], X = (x) => x0 + (hue ? 52 : 8) + (x + xi) * e, Y = (y) => y0 + (560 - y) * e, pol = (l, f) => S("path", { d: "M" + l.map(([x, y]) => X(x).toFixed(1) + " " + Y(y).toFixed(1)).join("L") + "Z", fill: f, stroke: C.ink, "stroke-width": 1.4, "stroke-linejoin": "round" }, s);
      const xf = 1650 - (hue ? (hue + 6) / e : 0), D2 = (x) => X(x) + hue, yp = bajo - q[4], fin = (x) => bajo + (x - xi) * 0.2, L = xi + q[3], xe = Math.min(L, xf), ye = q[4] ? yp + ((fin(L) - yp) * (xe - xi)) / (L - xi) : fin(xf), po2 = (l, f) => pol(l.map(([x, y]) => [x + hue / e, y]), f);
      pol([[-xi, d.techo(-xi)], [xi, ys], [xi, -850], [-xi, -850]], T1.ac); po2([[xi, ys], [xf, d.techo(xf)], [xf, fin(xf)], [xi, bajo]], T1.di); if (q[4]) po2([[xi, bajo], [xe, fin(xe)], [xe, ye], [xi, yp]], T1.ca);
      T(X(0), Y(-740), "pilar", { size: 13 }); const xm = hue ? (xi + xf) / 2 : 1150; T(D2(xm), Y((d.techo(xm) + fin(xm)) / 2) + 5, "dintel", { size: 13 });
      return { X, Y, D2, xi, ys, bajo, yp, fin, L, xf, xe, ye, fondo: Y(-850) };
    }
    function cartela() { if (!D) return; const d = Object.assign(D, { car: st.c }), q = elegida(); une(d, q); refuerzo(); fuerzas(d, q); }
    function une(d, q) {
      const h = hoja("ct-une"); if (!h) return; const { p, T, W, alto } = h, { X, Y, xi, ys, bajo, yp, fin, L, fondo } = esquina(h, 0, 6, W, q, d, 0); alto(fondo + 8);
      p.ln(X(xi), Y(bajo - 12), X(xi), Y(yp + 8), T1.su, 5); p.ln(X(xi + 30), Y(fin(xi + 30)) + 1, X(L - 60), Y(fin(L - 60)) + 1, T1.su, 5); p.ln(X(-xi), Y(d.techo(-xi)), X(xi), Y(ys), T1.mo, 5); p.ln(X(-xi), Y(yp), X(xi), Y(yp), T1.mo, 5);
      T(X(-xi) + 11, Y(d.techo(-xi)) + 19, "3", { w: 700, c: T1.mo }); T(X(-xi) + 11, Y(yp) - 8, "3", { w: 700, c: T1.mo }); T(X(xi) - 9, Y((bajo + yp) / 2) + 5, "1", { w: 700, c: T1.su }); T(X(xi + (L - xi) * 0.6), Y(fin(xi + (L - xi) * 0.6)) - 8, "2", { w: 700, c: T1.su });
      const xt = X(xi) + 16, yt = Math.min(Y(yp) + 30, fondo - 46); [["1", "soldada o atornillada al pilar", T1.su], ["2", "soldada al dintel", T1.su], ["3", "refuerzos dentro del pilar", T1.mo]].forEach(([n, t, c], k) => { T(xt, yt + 21 * k, n, { a: "start", w: 700, c }); T(xt + 15, yt + 21 * k, t, { a: "start" }); });
    }
    // El refuerzo de abajo: a la izquierda, un trozo de pilar en perspectiva; a la derecha, el pilar cortado y visto desde arriba. HEB 260, en milímetros
    function refuerzo() {
      const h = hoja("ct-ref"); if (!h) return; const { s, W, p, T, alto } = h, dos = W > 560, an = dos ? W * 0.52 : W, A = 0.46, B = 0.5, H = 260, b = 130, tf = 17.5, tw = 5, xi = H / 2 - tf, g = 13.5, AL = 330, S0 = 250, e = Math.min(0.74, (an - 20) / 470);
      const ox = 14 + 118 * e + (dos ? 0 : (an - 20 - 470 * e) / 2), oy = 40 + (AL * Math.cos(B) + 60) * e, V = (x, y, z) => [ox + (x * Math.cos(A) + z * Math.sin(A)) * e + 58 * e, oy + (-y * Math.cos(B) + (-x * Math.sin(A) + z * Math.cos(A)) * Math.sin(B)) * e], cara = (l, f, o) => S("path", { d: "M" + l.map((q) => V(...q).map((n) => n.toFixed(1)).join(" ")).join("L") + "Z", fill: f, stroke: C.ink, "stroke-width": 1.3, "stroke-linejoin": "round", ...o }, s);
      const F1 = "light-dark(#d5dae3,#3a4252)", F2 = "light-dark(#bcc4d1,#2c3341)", F3 = "light-dark(#eef1f5,#566076)";
      const cajon = (x1, x2, y1, y2, z1, z2, c) => { cara([[x1, y1, z1], [x1, y2, z1], [x1, y2, z2], [x1, y1, z2]], c[1]); cara([[x1, y1, z2], [x2, y1, z2], [x2, y2, z2], [x1, y2, z2]], c[0]); cara([[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]], c[2]); };
      const lin = (l, c, w) => S("path", { d: "M" + l.map((q) => V(...q).map((n) => n.toFixed(1)).join(" ")).join("L"), fill: "none", stroke: c, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }, s);
      cajon(xi, H / 2, 0, AL, -b, b, [F1, F2, F3]); cajon(-xi, xi, 0, AL, -tw, tw, [F1, F2, F3]); const ym = AL * 0.42; lin([[-xi, ym, tw], [xi, ym, tw], [xi, ym, b]], T1.su, 5); cajon(-H / 2, -xi, 0, AL, -b, b, [F1, F2, F3]);
      const c = 30, pl = (y) => [[-xi, y, b + S0], [-xi, y, tw + c + S0], [-xi + c, y, tw + S0], [xi - c, y, tw + S0], [xi, y, tw + c + S0], [xi, y, b + S0]]; cara([[-xi, ym, b + S0], [xi, ym, b + S0], [xi, ym + g, b + S0], [-xi, ym + g, b + S0]], T1.mo); cara([[-xi, ym, tw + c + S0], [-xi, ym + g, tw + c + S0], [-xi, ym + g, b + S0], [-xi, ym, b + S0]], T1.mo); cara(pl(ym + g), T1.mc);
      { const [x1, y1] = V(0, ym + g, tw + S0 + 40), [x2, y2] = V(0, ym + g, tw + 40); p.arrow(x1, y1, x2, y2, T1.mo, 4, 13); }
      T(4, 16, "Una chapa en cada hueco", { a: "start", w: 700, size: 15 }); { const [x, y] = V(-H / 2, 60, 0); T(x, y, "ala", { size: 13 }); } { const [x, y] = V(20, AL * 0.74, tw); T(x + 6, y + 4, "alma", { size: 13 }); } { const [x, y] = V(xi, ym, b + S0); T(Math.min(x - 34, an - 70), y + 34, "refuerzo", { size: 14, w: 700, c: T1.mo }); }
      const fin1 = V(-xi, ym, b + S0)[1] + 30, base = Math.max(fin1, V(-H / 2, 0, b)[1] + 10);
      // corte horizontal
      const an2 = dos ? W - an - 20 : W, x0 = dos ? an + 20 : 0, y0 = dos ? 0 : base + 16, k = Math.min(0.92, (an2 - 142) / 262), cx = x0 + 50 + 130 * k + (dos ? 0 : Math.max(0, (an2 - 142 - 262 * k) / 2)), cy = y0 + 62 + 130 * k, X = (x) => cx + x * k, Z = (z) => cy + z * k; T(x0 + 4, y0 + 16, "Cortado, visto desde arriba", { a: "start", w: 700, size: 15 });
      const r = 24, co = C.ink; for (const q of [-1, 1]) { S("path", { d: "M" + [[-xi, q * b], [-xi, q * (tw + c)], [-xi + c, q * tw], [xi - c, q * tw], [xi, q * (tw + c)], [xi, q * b]].map(([x, z]) => X(x) + " " + Z(z)).join("L") + "Z", fill: T1.mc, stroke: T1.mo, "stroke-width": 1.5 }, s); }
      S("path", { d: `M${X(-130)} ${Z(-b)}H${X(-xi)}V${Z(-tw - r)}Q${X(-xi)} ${Z(-tw)} ${X(-xi + r)} ${Z(-tw)}H${X(xi - r)}Q${X(xi)} ${Z(-tw)} ${X(xi)} ${Z(-tw - r)}V${Z(-b)}H${X(130)}V${Z(b)}H${X(xi)}V${Z(tw + r)}Q${X(xi)} ${Z(tw)} ${X(xi - r)} ${Z(tw)}H${X(-xi + r)}Q${X(-xi)} ${Z(tw)} ${X(-xi)} ${Z(tw + r)}V${Z(b)}H${X(-130)}Z`, fill: "light-dark(#8b95a5,#8b95a5)", stroke: co, "stroke-width": 1.4 }, s);
      for (const q of [-1, 1]) { for (const w of [-1, 1]) p.ln(X(w * xi), Z(q * (tw + c + 6)), X(w * xi), Z(q * (b - 5)), T1.su, 5); p.ln(X(-xi + c + 6), Z(q * tw) + q * 2, X(xi - c - 6), Z(q * tw) + q * 2, T1.su, 4); T(X(0), Z(q * 72) + 5, "refuerzo", { w: 700, c: T1.mo }); }
      T(X(-112), Z(-b) - 8, "ala", { size: 13 }); T(X(118), Z(-b) - 8, "ala", { size: 13 }); { const xa = X(-130) - 8; p.ln(xa, Z(0), X(-xi + 34), Z(0), C.ink, 1.4); S("circle", { cx: X(-xi + 34), cy: Z(0), r: 2.6, fill: C.ink }, s); T(xa - 4, Z(0) + 4.5, "alma", { size: 13, a: "end" }); }
      const xf = X(130) + 74; p.arrow(xf, Z(0), X(130) + 3, Z(0), "var(--comp)", 4, 13); T(X(130) + 40, Z(0) + 22, "empuja", { w: 700, c: "var(--comp)" });
      const yl = Z(b) + 30; p.ln(X(-130), yl - 5, X(-130) + 22, yl - 5, T1.su, 5); T(X(-130) + 30, yl, "soldadura", { a: "start" }); alto(dos ? Math.max(base, yl + 10) : yl + 12);
    }
    // Sólido libre: el dintel, separado del pilar. Cada fuerza llega a la cara del pilar, a la altura de su refuerzo
    function fuerzas(d, q) {
      const h = hoja("ct-fza"); if (!h) return; const { s, W, p, T, alto } = h, dos = W > 560, an = dos ? (W - 28) / 2 : W, hue = 72, tr = "var(--trac)", co = "var(--comp)", F = []; let fondo = 0;
      [CAR[0], q].forEach((c, n) => {
        const x0 = dos ? n * (an + 28) : 0, y0 = dos || !n ? 0 : fondo + 22; T(x0 + 4, y0 + 16, c[3] ? "Con la cartela " + c[1].toLowerCase() : "Sin cartela", { a: "start", w: 700, size: 15 });
        const { X, Y, D2, xi, ys, bajo, yp, fin, L, xf, xe, ye, fondo: fo } = esquina(h, x0, y0 + 32, an, c, d, hue), x1 = X(xi) + 3, x2 = D2(xi) - 5, ya = Y(ys) + 2, yb = Y(yp), z = Math.round((ys - yp) / 10), f = Math.round((d.M * esc(st.n) * 10) / z) * 10; F.push([z, f]); fondo = fo;
        p.ln(X(-xi), yb, X(xi), yb, T1.mo, 4); p.ln(X(-xi), Y(d.techo(-xi)), X(xi), Y(ys), T1.mo, 4); p.ln(D2(xi), ya, D2(xf), Y(d.techo(xf)) + 2, tr, 5); p.ln(D2(xi), yb, D2(c[3] ? xe : xf), Y(ye), co, 5); p.arrow(x1, ya, x2, ya, tr, 4, 13); p.arrow(x2, yb, x1, yb, co, 4, 13); T((x1 + x2) / 2, ya - 10, "tira", { w: 700, c: tr }); T((x1 + x2) / 2, yb + 20, "empuja", { w: 700, c: co });
        const xd = X(-xi) - 13, ym = (Y(ys) + yb) / 2; p.dimV(xd, Y(ys), yb, ""); T(xd - 5, ym - 2, String(z), { a: "end", w: 700 }); T(xd - 5, ym + 14, "cm", { a: "end", size: 13 }); T(x0 + 4, y0 + 36, "cada fuerza, unos " + nf(f) + " kN", { a: "start" });
      }); alto(fondo + 8);
      const pie = document.getElementById("ct-pie"); pie.replaceChildren(mk("b", null, "Las fuerzas que el dintel hace sobre el pilar, "), "con pilar HEB " + st.p + " y " + nf(st.n) + " kg/m² de nieve, los elegidos en la figura de la nave. El dintel se ha dibujado separado para que se vean. En morado, los refuerzos.");
      s.setAttribute("aria-label", "Sin cartela, dos fuerzas de unos " + nf(F[0][1]) + " kN separadas " + F[0][0] + " cm. Con la cartela " + q[1].toLowerCase() + ", unos " + nf(F[1][1]) + " kN separadas " + F[1][0] + " cm. Arriba, el dintel tira del pilar; abajo, lo empuja.");
    }
    const pide = () => { if (pedido) return; pedido = true; const s = mk("script"); s.src = "ansys-datos.js"; s.onload = () => { pinta(); if (partes.alCargar) partes.alCargar(); }; s.onerror = () => { pedido = false; te.textContent = "No se han podido cargar los datos de esta tabla. Recarga la página."; }; document.head.append(s); };
    for (const z of [root, document.getElementById("ct-une")]) if (z) new IntersectionObserver((l) => { if (l.some((q) => q.isIntersecting)) pide(); }, { rootMargin: "900px" }).observe(z); let w0 = 0; new ResizeObserver(() => requestAnimationFrame(() => { if (ab.clientWidth !== w0) { w0 = ab.clientWidth; cartela(); } })).observe(ab); { const z = document.getElementById("ct-une"); let w1 = 0; if (z) new ResizeObserver(() => requestAnimationFrame(() => { if (z.clientWidth && z.clientWidth !== w1) { w1 = z.clientWidth; cartela(); } })).observe(z.parentElement); } // la cartela está en su página de teoría new MutationObserver(cartela).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); pinta();
    Object.assign(partes, { pide, pon: (o) => { if (["n", "c", "p"].every((k) => o[k] === st[k])) return; Object.assign(st, o); pinta(); } });
  }
  return Object.assign(partes, { crea, inicio: (id) => inicio(window.ANSYS_ESQUINA[id]) });
})();
