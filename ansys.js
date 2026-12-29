// La esquina de la nave, calculada en Ansys: mapa de tensiones de von Mises con la cartela y el pilar a elegir. La nieve y el flector los pone la nave (nave.js), que coloca el mapa en su figura.
// Los datos (ansys-datos.js) se piden al acercarse a la figura o a la tabla. Se calcularon con 1,85 kN/m²; en régimen elástico, la tensión es proporcional a la carga.
window.Ansys = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−");
  const C = { ink: "var(--ink)", mut: "var(--mut)", fig: "var(--fig)" };
  const FY = 275, Q0 = 1.85, G0 = 0.35, NX = 241, NY = 221, PASO = 10, X0 = -150, Y0 = -1500, XF = 2250, YF = 660, NMAX = 250; // milímetros y MPa
  const CAR = [["n", "Sin cartela", "", 0, 0], ["p", "Pequeña", "50 × 15 cm", 500, 150], ["m", "Mediana", "1 m × 30 cm", 1000, 300], ["g", "Grande", "1,5 m × 40 cm", 1500, 400]], PIL = ["220", "260", "300"], CEDE = [92, 96, 104];
  // escala de color de Ansys y de casi todos los programas: de azul (poca) a rojo (mucha)
  const PUNTOS = [[48, 18, 59], [70, 98, 216], [54, 170, 249], [26, 228, 182], [114, 254, 94], [199, 239, 52], [250, 186, 57], [245, 124, 30], [203, 42, 4], [122, 4, 3]];
  const color = (v) => { if (v > FY) return CEDE; const t = (Math.max(0, v) / FY) * (PUNTOS.length - 1), i = Math.min(PUNTOS.length - 2, Math.floor(t)), f = t - i; return PUNTOS[i].map((a, j) => Math.round(a + (PUNTOS[i + 1][j] - a) * f)); };
  const LUT = Array.from({ length: FY + 1 }, (_, i) => color(i)), rgb = (c) => `rgb(${c.join(",")})`, col = (v) => (v > FY ? CEDE : LUT[Math.round(v)]);

  const listos = {}, bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  function caso(id) {
    if (listos[id]) return listos[id]; const d = window.ANSYS_ESQUINA[id], b = bytes(d.m), v = new Float32Array(NX * NY).fill(-1); let k = 0;
    for (let i = 0; i < b.length; i++) if (b[i] === 255) k += b[++i]; else v[k++] = b[i] * d.u;
    const alas = d.a.map(([x1, y1, x2, y2, s]) => ({ x1, y1, x2, y2, v: Array.from(bytes(s), (q) => q * d.u), g: Math.abs(x1 - x2) < 2 ? d.tf : 13.5 }));
    const sup = alas.find((q) => q.x1 < 0 && q.x2 > q.x1 && q.y2 > q.y1), techo = (x) => sup.y1 + (x - sup.x1) * 0.2, suelo = (x) => Math.min(...alas.filter((q) => q !== sup && q.x1 <= x && q.x2 >= x && q.x2 - q.x1 > 2).map((q) => q.y1 + ((x - q.x1) * (q.y2 - q.y1)) / (q.x2 - q.x1))), panel = []; // panel: el alma del pilar dentro de la unión
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * PASO, y = Y0 + j * PASO; if (v[j * NX + i] >= 0 && Math.abs(x) < d.h / 2 - d.tf && y > d.yi + 7 && y < techo(x) - 7) panel.push(v[j * NX + i]); }
    return (listos[id] = { ...d, v, alas, techo, suelo, panel });
  }
  const inicio = (d) => ((FY * Q0) / d.max - G0) * 100; // nieve con la que el alma llega a 275 MPa
  const esc = (n) => (n / 100 + G0) / Q0; // n en kg/m²
  const partes = {};

  function crea(root) {
    if (!root) return; const escM = () => (st.M == null ? esc(st.n) : st.M / window.ANSYS_ESQUINA.n260.M); // proporción entre la esquina de ahora y la calculada
    root.classList.add("an"); const st = { c: "n", p: "260", n: 60, M: null }; let pedido = false, D = null, map = null, pt = null, anc = null; const vista = { z: 1, x: X0, y: YF }; // vista: aumento y esquina de arriba a la izquierda, en milímetros
    const der = mk("div", "nv-esq"), leer = mk("p"), fig = mk("figure"), caja = mk("div", "an-m"), cv = mk("canvas"), svg = S("svg", { role: "img" }), cap = mk("figcaption"), dice = mk("p", "ts-d"), res = mk("dl", "ts-r"); dice.setAttribute("aria-live", "polite"); cv.setAttribute("aria-hidden", "true");
    caja.append(cv, svg); const bz = mk("div", "ag-z an-z"); for (const [t, f, n] of [["+", 1.5, "Acercar"], ["−", 1 / 1.5, "Alejar"]]) { const b = mk("button", "alt", t); b.type = "button"; b.setAttribute("aria-label", n); b.onclick = () => acerca(f); bz.append(b); } caja.append(bz); fig.append(caja, cap); const tw = mk("div", "an-t"), ab = mk("div", "an-2"), lee0 = document.getElementById("an-lee"); ab.append(tw); if (lee0) ab.append(lee0); root.append(ab);
    cap.className = "meta gz-lb"; const cap0 = "Tensión de von Mises. En gris, donde el acero cede. " + (matchMedia("(pointer:coarse)").matches ? "Toca" : "Señala") + " un punto para leerla.";
    leer.append("Es la esquina vista de frente, con el pilar a la izquierda y el dintel a la derecha, cortados donde sigue la barra. El color indica cuánta tensión hay, no si es tracción o compresión. " + (matchMedia("(pointer:coarse)").matches ? "Separa dos dedos sobre lo que quieras ver de cerca. El botón + acerca al último punto tocado." : "Para acercarte a un punto, pellizca en el panel táctil, usa Ctrl y la rueda del ratón o haz doble clic. Con un clic queda marcado, y el botón + acerca a él. Arrastra para moverte."));
    const grupo = (t, l, k) => { const f = mk("fieldset", "an-g"), w = mk("div", "ver"); f.append(mk("legend", null, t)); const bs = l.map(([id, a, b]) => { const q = mk("button"); q.type = "button"; q.append(a); if (b) q.append(mk("small", null, b)); q.onclick = () => { st[k] = id; pinta(); }; w.append(q); return [id, q]; }); f.append(w); der.append(f); return () => bs.forEach(([id, q]) => q.setAttribute("aria-pressed", String(st[k] === id))); };
    const sc = grupo("Cartela", CAR.map(([a, b]) => [a, b.replace(" cartela", ""), ""]), "c"), sp = grupo("Pilar", PIL.map((p) => [p, "HEB " + p, ""]), "p");
    der.append(res);
    const dato = (t) => { const w = mk("div"), a = mk("dt", null, t), b = mk("dd"), n = mk("dd", "meta"); w.append(a, b, n); res.append(w); return { b, n }; }, rT = dato("Máxima en el alma del pilar"), rZ = dato("Parte del alma que cede"), rN = dato("Con nieve, cede desde"), bar = mk("div", "ts-b"), bi = mk("i"); bar.append(bi); rT.n.after(bar);
    // tabla: nieve con la que empieza a ceder cada una de las 12 esquinas; cada casilla es un botón
    const tb = mk("table"), th = mk("thead"), tr = mk("tr"), bd = mk("tbody"), cel = []; tr.append(mk("th", null, "Pilar")); for (const c of CAR) { const h = mk("th", null, c[1]); if (c[2]) h.append(mk("small", null, c[2])); tr.append(h); } th.append(tr);
    for (const p of PIL) { const f = mk("tr"), h = mk("th", null, "HEB " + p); h.scope = "row"; f.append(h); for (const c of CAR) { const t = mk("td"), b = mk("button"); b.type = "button"; b.onclick = () => { st.c = c[0]; st.p = p; pinta(); if (partes.alPulsar) partes.alPulsar(); }; t.append(b); f.append(t); cel.push({ b, id: c[0] + p }); } bd.append(f); }
    tb.append(th, bd); const te = mk("p", "meta"); tw.append(mk("h4", null, "Nieve con la que empieza a ceder el alma, en kg/m²"), te, tb);

    function pinta() {
      cap.textContent = st.c + st.p === "n260" ? cap0 : "Solo cambia este mapa. El resto de la nave sigue con HEB 260 y sin cartela.";
      sc(); sp(); if (!window.ANSYS_ESQUINA) return; D = caso(st.c + st.p); const k = escM(), m = D.max * k, cede = m > FY, zona = D.panel.reduce((s, v) => s + (v * k > FY), 0) / D.panel.length, car = CAR.find((c) => c[0] === st.c);
      rT.b.textContent = cede ? "más de 275 MPa" : nf(m) + " MPa"; rT.n.textContent = cede ? "Sin ceder serían " + nf(m) + "." : "El " + nf((100 * m) / FY) + "\u00a0% de los 275 del acero."; bi.style.width = Math.min(100, (100 * m) / FY) + "%"; bi.className = cede ? "an-c" : "";
      rZ.b.textContent = !cede ? "ninguna" : zona < 0.03 ? "muy poca" : zona > 0.975 ? "toda" : "un " + nf(20 * zona) * 5 + "\u00a0%"; rZ.n.textContent = "Dentro de la unión."; rN.b.textContent = nf(inicio(D)) + " kg/m²"; rN.n.textContent = "Sin viento, con esta esquina.";
      dice.replaceChildren(mk("b", null, cede ? (zona > 0.5 ? "Cede casi todo el alma de la unión. " : "Cede una parte del alma. ").replace(zona > 0.97 ? "casi todo" : "\0", "todo") : "El alma no cede. "), cede ? "No significa que la nave se caiga: el acero se deforma y reparte la tensión a los lados. Pero la unión queda deformada, y en un proyecto se reforzaría. El número que daría el cálculo sin ceder solo indica que cede, no la tensión que hay." : "La esquina necesita un flector de " + nf(D.M * k) + " kN·m y el acero sigue en régimen elástico: al quitar la carga, vuelve a su forma.");
      for (const { b, id } of cel) { const q = window.ANSYS_ESQUINA[id], si = q.max * esc(st.n) > FY; b.textContent = nf(inicio(q)); b.className = si ? "si" : ""; b.setAttribute("aria-pressed", String(id === st.c + st.p)); b.setAttribute("aria-label", "HEB " + id.slice(1) + ", " + CAR.find((c) => c[0] === id[0])[1].toLowerCase() + ": " + nf(inicio(q)) + " kg/m²" + (si ? ". Con la nieve elegida, cede" : "")); }
      te.textContent = "En gris, las que ceden solo con la nieve que tiene ahora la nave, " + nf(st.n) + " kg/m². Pulsa una casilla para ver esa esquina en la figura."; svg.setAttribute("aria-label", "Mapa de tensiones de la esquina con pilar HEB " + st.p + ", " + car[1].toLowerCase() + ". " + (cede ? "El alma del pilar cede en la unión." : "Tensión máxima en el alma del pilar: " + nf(m) + " MPa.")); dibuja(); cartela();
    }
    function valor(x, y) { // interpola entre los nodos con chapa; −1 si no hay chapa
      const u = (x - X0) / PASO, w = (y - Y0) / PASO, a = Math.floor(u), b = Math.floor(w), fu = u - a, fw = w - b; let s = 0, p = 0;
      for (const [q, r, g] of [[a, b, (1 - fu) * (1 - fw)], [a + 1, b, fu * (1 - fw)], [a, b + 1, (1 - fu) * fw], [a + 1, b + 1, fu * fw]]) if (q >= 0 && r >= 0 && q < NX && r < NY) { const v = D.v[r * NX + q]; if (v >= 0) { s += g * v; p += g; } } return p > 0.02 ? s / p : -1;
    }
    function dibuja() {
      const W = caja.clientWidth; if (!W || !D) { return; } const e0 = (W - 8) / (XF - X0), e = e0 * vista.z, H = Math.round((YF - Y0) * e0) + 12, X = (x) => 4 + (x - vista.x) * e, Y = (y) => 8 + (vista.y - y) * e, r = Math.min(2, window.devicePixelRatio || 1), k = escM(), nar = W < 520; map = { e, X, Y };
      cv.width = Math.round(W * r); cv.height = Math.round(H * r); caja.style.height = H + "px"; const c = cv.getContext("2d"), im = c.createImageData(cv.width, cv.height), px = im.data;
      const eje = D.h / 2 - D.tf / 2, lim = Array.from({ length: cv.width }, (_, n) => { const x = vista.x + (n / r - 4) / e; return Math.abs(x) > eje && x < 0 ? [1, 0] : [x > eje ? D.suelo(Math.min(x, 2240)) : Y0, D.techo(x)]; }); // el alma acaba en el eje de las alas
      for (let j = 0, q = 0; j < cv.height; j++) { const y = vista.y - (j / r - 8) / e; for (let n = 0; n < cv.width; n++, q += 4) { const x = vista.x + (n / r - 4) / e; if (y < lim[n][0] || y > lim[n][1]) continue; const v = valor(x, y); if (v < 0) continue; const p = col(v * k); px[q] = p[0]; px[q + 1] = p[1]; px[q + 2] = p[2]; px[q + 3] = 255; } }
      c.putImageData(im, 0, 0); c.setTransform(r, 0, 0, r, 0, 0); // alas y refuerzos, vistos de canto, con su espesor
      const tinta = getComputedStyle(root).color, gr = (a) => Math.max(a.g * e, nar ? 2.4 : 3.4), linea = (a, w, s) => { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(X(a.x1), Y(a.y1)); c.lineTo(X(a.x2), Y(a.y2)); c.stroke(); };
      c.lineCap = "square"; for (const a of D.alas) linea(a, gr(a) + 1.6, tinta); c.lineCap = "butt"; for (const a of D.alas) { const n = a.v.length; a.v.forEach((v, t) => { const f = t / n, g = Math.min(1, (t + 1) / n + 0.3 / n), P = (s) => [a.x1 + (a.x2 - a.x1) * s, a.y1 + (a.y2 - a.y1) * s], [x1, y1] = P(f), [x2, y2] = P(g); linea({ x1, y1, x2, y2 }, gr(a), rgb(col(v * k))); }); }
      // rótulos
      svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); const p = Piezas.lapiz(svg, W, C), sz = nar ? 12.5 : 15, T = (x, y, s, q) => p.text(x, y, s, { size: sz, ...q }), xi = D.h / 2, car = CAR.find((q) => q[0] === st.c); svg.style.height = H + "px";
      T(X(xi) + 12, Y(-1330), "pilar HEB " + st.p, { a: "start", w: 600 }); { const a = Math.max(vista.x, 300), b = Math.min(vista.x + W / e, 2250), xm = vista.z > 1 ? (a + b) / 2 : 1450; if ((b - a) * e > 130) { const g = S("g", { transform: `translate(${X(xm)} ${Y(D.techo(xm)) - 40 * e0}) rotate(-11.3)` }, svg); Piezas.lapiz(g, W, C).text(0, -4, "dintel IPE 400", { size: sz, w: 600 }); } }
      if (car[3]) T(X(xi + car[3] * 0.5), Y(D.suelo(xi + car[3] * 0.5)) + (nar ? 18 : 24), "cartela", { a: "start", w: 600 });
      { const x = X(xi), y = Y(D.yi), ra = Math.max(8, 38 * e), xt = x + ra + (nar ? 22 : 38), yt = y + ra + (nar ? 26 : 36); S("circle", { cx: x, cy: y, r: Math.max(8, 38 * e), fill: "none", stroke: C.fig, "stroke-width": 4.5 }, svg); S("circle", { cx: x, cy: y, r: Math.max(8, 38 * e), fill: "none", stroke: C.ink, "stroke-width": 1.8, "stroke-dasharray": "4 3" }, svg); p.ln(x + ra * 0.8, y + ra * 0.8, xt - 3, yt - 8, C.ink, 1.4); T(xt, yt + 4, "ángulo vivo", { a: "start", w: 600 }); }
      // escala de color
      const F = (x) => 4 + (x - X0) * e0, xa = F(nar ? 960 : 1130), xb = F(2215), y = 8 + (YF + 1150) * e0, h = 14, xy = xb - (nar ? 34 : 44), xs = xy - 6; if (vista.z > 1) S("rect", { x: xa - 14, y: y - 32, width: W - xa + 14, height: 72, rx: 8, fill: C.fig }, svg); T(xb, y - 12, nar ? "von Mises, MPa" : "Tensión de von Mises, MPa", { a: "end", w: 600 }); const gd = S("linearGradient", { id: "an-gd" }, S("defs", {}, svg)); PUNTOS.forEach((q, n) => S("stop", { offset: n / (PUNTOS.length - 1), "stop-color": rgb(q) }, gd)); S("rect", { x: xa, y, width: xs - xa, height: h, fill: "url(#an-gd)" }, svg); S("rect", { x: xy, y, width: xb - xy, height: h, fill: rgb(CEDE) }, svg); for (const v of nar ? [0, 100, 275] : [0, 50, 100, 150, 200, 275]) { const x = xa + ((xs - xa) * v) / FY; p.ln(x, y + h, x, y + h + 5, C.ink, 1.2); T(x, y + h + 19, String(v), { size: nar ? 12 : 13.5 }); } T((xy + xb) / 2 + 3, y + h + 19, "cede", { size: nar ? 12 : 13.5, w: 700 });
      if (anc) for (const [w, s] of [[4.5, "#fff"], [2, "#14161b"]]) S("circle", { cx: X(anc[0]), cy: Y(anc[1]), r: 7, fill: "none", stroke: s, "stroke-width": w }, svg); if (pt) lee(p, W, H, k);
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
    function lee(p, W, H, k) { // tensión en el punto señalado
      const { X, Y, e } = map; let v = valor(pt[0], pt[1]), dm = Math.max(12, 7 / e); for (const a of D.alas) { const L = Math.hypot(a.x2 - a.x1, a.y2 - a.y1) || 1, t = ((pt[0] - a.x1) * (a.x2 - a.x1) + (pt[1] - a.y1) * (a.y2 - a.y1)) / L / L; if (t < 0 || t > 1) continue; const q = Math.hypot(a.x1 + (a.x2 - a.x1) * t - pt[0], a.y1 + (a.y2 - a.y1) * t - pt[1]); if (q < dm) { dm = q; v = a.v[Math.min(a.v.length - 1, Math.floor(t * a.v.length))]; } } if (v < 0) return;
      const vivo = Math.hypot(pt[0] - D.h / 2, pt[1] - D.yi) < 45, s = vivo ? "ángulo vivo: depende de la malla" : v * k > FY ? "cede: supera 275 MPa" : nf(v * k) + " MPa", x = X(pt[0]), y = Y(pt[1]), w = s.length * 7.7 + 20, xr = Math.min(W - w - 2, Math.max(2, x - w / 2)), yr = y > 52 ? y - 44 : y + 16; S("circle", { cx: x, cy: y, r: 5, fill: "none", stroke: "#fff", "stroke-width": 4 }, svg); S("circle", { cx: x, cy: y, r: 5, fill: "none", stroke: "#14161b", "stroke-width": 2 }, svg); S("rect", { x: xr, y: yr, width: w, height: 28, rx: 8, fill: C.ink }, svg); const t = S("text", { x: xr + w / 2, y: yr + 19, "text-anchor": "middle", "font-size": 14.5, "font-weight": 700, fill: "var(--bg)" }, svg); t.textContent = s;
    }
    // Acerca hacia un punto de la figura, en píxeles, que no se mueve. Sin punto, hacia el marcado con un clic o hacia el centro
    const local = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, enMapa = ([x, y]) => [vista.x + (x - 4) / map.e, vista.y - (y - 8) / map.e];
    const coloca = () => { const v = vista; v.x = Math.min(XF - (XF - X0) / v.z, Math.max(X0, v.x)); v.y = Math.max(Y0 + (YF - Y0) / v.z, Math.min(YF, v.y)); svg.classList.toggle("an-mv", v.z > 1); map.e = ((caja.clientWidth - 8) / (XF - X0)) * v.z; rotula(); };
    function acerca(f, q) { if (!map) return; if (!q) q = anc ? [4 + (anc[0] - vista.x) * map.e, 8 + (vista.y - anc[1]) * map.e] : [caja.clientWidth / 2, caja.clientHeight / 2]; const m = enMapa(q), z = Math.max(1, Math.min(8, vista.z * f)), e = (map.e * z) / vista.z; vista.z = z; vista.x = m[0] - (q[0] - 4) / e; vista.y = m[1] + (q[1] - 8) / e; coloca(); }
    let raf = 0; const rotula = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(dibuja); }, ded = new Map(); let ini = null, rec = 0;
    const toma = () => { const p = [...ded.values()]; ini = p.length > 1 ? { c: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) } : p.length ? { c: p[0], d: 0 } : null; };
    const mide = (e) => { if (!map) return; pt = enMapa(local(e)); rotula(); };
    svg.addEventListener("pointerdown", (e) => { if (e.button || !map) return; ded.set(e.pointerId, local(e)); rec = ded.size > 1 ? 9 : 0; toma(); if (vista.z > 1 || ded.size > 1) for (const i of ded.keys()) svg.setPointerCapture(i); mide(e); });
    svg.addEventListener("pointermove", (e) => {
      if (!ded.has(e.pointerId)) { if (!ded.size) mide(e); return; } const a = ini; ded.set(e.pointerId, local(e)); toma(); const dx = ini.c[0] - a.c[0], dy = ini.c[1] - a.c[1]; rec += Math.hypot(dx, dy);
      if (vista.z === 1 && !ini.d) return mide(e); vista.x -= dx / map.e; vista.y += dy / map.e; if (rec > 4) pt = null; coloca(); if (ini.d) acerca(ini.d / Math.max(1, a.d), ini.c);
    });
    for (const t of ["pointerup", "pointercancel"]) svg.addEventListener(t, (e) => { if (t === "pointerup" && ded.size === 1 && rec <= 4) { const m = enMapa(local(e)); anc = [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]].some(([x, y]) => valor(m[0] + x, m[1] + y) >= 0) ? m : null; rotula(); } ded.delete(e.pointerId); toma(); });
    svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !ded.size) { pt = null; rotula(); } }); svg.addEventListener("dblclick", (e) => acerca(2, local(e))); Piezas.rueda(svg, () => vista.z > 1, (f, e) => { if (!ded.size) acerca(f, local(e)); });
    const pide = () => { if (pedido) return; pedido = true; const s = mk("script"); s.src = "ansys-datos.js"; s.onload = pinta; s.onerror = () => { pedido = false; dice.textContent = "No se han podido cargar los datos de esta figura. Recarga la página."; }; document.head.append(s); };
    new IntersectionObserver((l) => { if (l.some((q) => q.isIntersecting)) pide(); }, { rootMargin: "900px" }).observe(root); { const z = document.getElementById("ct-une"); if (z) new IntersectionObserver((l) => { if (l.some((q) => q.isIntersecting)) pide(); }, { rootMargin: "900px" }).observe(z); } let w0 = 0; new ResizeObserver(() => requestAnimationFrame(() => { if (caja.clientWidth !== w0) { w0 = caja.clientWidth; dibuja(); cartela(); } })).observe(caja); new MutationObserver(dibuja).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); matchMedia("(prefers-color-scheme:dark)").addEventListener("change", dibuja); pinta();
    Object.assign(partes, { mapa: fig, mandos: der, dice, leer, pon: (o) => { if (o.M != null) pide(); if (o.n === st.n && o.M === st.M) return; Object.assign(st, o); pinta(); } });
  }
  return Object.assign(partes, { crea });
})();
