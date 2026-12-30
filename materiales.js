// Materiales del puente Puerta de Las Rozas: una vista del puente con cada pieza en su material y, al elegirla, su sección por dentro.
window.Materiales = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const PZ = [
    { id: "tablero", n: "Tablero", mat: "Hormigón y acero", chips: ["horm", "acero"], por: "La losa de hormigón va arriba, donde hay compresión, y sirve de suelo para el asfalto. El acero va abajo, donde hay tracción. El cajón es cerrado para resistir la torsión que provoca el tráfico cargado a un lado.", nota: ["pub", "Los anchos, la altura y la losa son datos publicados. El grosor de las chapas es una estimación. La altura está dibujada al doble para que se vea la losa."] },
    { id: "tirantes", n: "Tirantes", mat: "Cable de acero de alta resistencia", chips: ["cable"], por: "Solo trabajan a tracción, y ahí este acero resiste unas cinco veces más que el normal. Se reparte en cordones finos, dentro de una vaina que los protege del agua y que se pueden cambiar uno a uno.", nota: ["est", "El número de cordones es una estimación. Cada tirante es una pareja de cables."] },
    { id: "pilono", n: "Pilono", mat: "Acero en chapa soldada", chips: ["acero"], por: "Pesa mucho menos que uno de hormigón y permite la forma inclinada y esbelta. Es hueco porque está comprimido: con el material lejos del centro, la carga crítica de pandeo es mayor.", nota: ["est", "El material está publicado, y también que está relleno de hormigón en más de la mitad de su altura. Las medidas son una sección media estimada, porque los cartabones cambian de ancho con la altura. Las chapas interiores están dibujadas como ejemplo."] },
    { id: "retenida", n: "Retenida", mat: "Acero, una pieza rígida", chips: ["acero"], por: "Es la pieza más traccionada del puente: sujeta por detrás la cabeza del pilono frente a los nueve tirantes. Con acero normal necesita mucha más área que un cable, pero es más rígida y la cabeza del pilono se mueve menos.", nota: ["est", "Está publicado que es rígida, y la fuerza para la que se calculó. Las medidas son una estimación."] },
    { id: "puntal", n: "Puntal inferior", mat: "Acero en chapa soldada", chips: ["acero"], por: "Une el pie del pilono con el de la retenida y cierra el triángulo. Los dos pies tienden a juntarse, así que trabaja a compresión. Es hueco por la misma razón que el pilono.", nota: ["est", "La pieza está publicada. Las medidas son una estimación."] },
    { id: "contrapeso", n: "Contrapeso", mat: "Hormigón armado", chips: ["horm"], por: "Su función es aportar peso. La retenida tira hacia arriba y el peso del hormigón la ancla. Las barras de acero de dentro resisten las tracciones, que el hormigón casi no soporta.", nota: ["esq", "Está publicado que es un cajón de hormigón semienterrado con 20 celdas, 16 de ellas rellenas de tierra. El dibujo es un esquema."] },
  ];
  const RES = [["cable", "Cable, a tracción", 1860], ["acero", "Acero, a tracción o a compresión", 355], ["horm", "Hormigón, a compresión", 35], ["horm", "Hormigón, a tracción", 3]];
  const SELLO = { pub: "Datos publicados", est: "Medidas estimadas", esq: "Esquema" };
  let uid = 0;

  // Texturas: chapa de acero con brillo, hormigón con árido, cable trenzado y terreno
  function tramas(svg) {
    const d = S("defs", {}, svg), n = "mt" + ++uid, g = (id, st, o) => { const l = S("linearGradient", { id: n + id, x1: 0, y1: 0, x2: 0, y2: 1, ...o }, d); for (const [a, c] of st) S("stop", { offset: a, "stop-color": c }, l); }, pat = (id, w, h, fondo, dib, o) => { const p = S("pattern", { id: n + id, width: w, height: h, patternUnits: "userSpaceOnUse", ...o }, d); if (fondo) S("rect", { width: w, height: h, fill: fondo }, p); dib(p); };
    const A = ["light-dark(#8fa5c4,#8197b8)", "light-dark(#5b7296,#5a7094)", "light-dark(#3f5475,#425778)"];
    g("a", [[0, A[0]], [0.5, A[1]], [1, A[2]]]); g("ah", [[0, A[0]], [0.55, A[1]], [1, A[2]]], { x2: 1, y2: 0 });
    pat("h", 34, 34, "light-dark(#c3bbab,#8d8678)", (p) => { for (const [x, y, r, c] of [[5, 6, 2.6, 0], [16, 4, 1.5, 1], [26, 9, 3, 1], [10, 17, 1.8, 1], [20, 19, 2.6, 0], [30, 24, 1.7, 0], [6, 28, 3, 1], [17, 30, 1.6, 0], [27, 31, 1.2, 1], [1.5, 15, 1.1, 0]]) S("circle", { cx: x, cy: y, r, fill: c ? "light-dark(#a49b88,#6f695d)" : "light-dark(#dcd6c9,#a8a193)" }, p); });
    pat("t", 26, 26, "light-dark(#d3a56a,#4b3520)", (p) => { for (const [x, y] of [[4, 6], [17, 3], [11, 15], [22, 20], [5, 22]]) S("circle", { cx: x, cy: y, r: 1.5, fill: "light-dark(#b98448,#6a4c2f)" }, p); });
    pat("c", 9, 9, "light-dark(#d9dee6,#a9b4c4)", (p) => S("path", { d: "M-2 11L11 -2", stroke: "light-dark(#76839a,#5d6a80)", "stroke-width": 2.4 }, p));
    return (k) => `url(#${n + k})`;
  }
  const txt = (p, x, y, s, o) => { const t = S("text", { x, y, "font-size": 15, "font-weight": 700, fill: "var(--ink)", "font-family": "Overpass,system-ui,sans-serif", ...o }, p); t.textContent = s; return t; };

  // ---------- Vista del puente ----------
  function escena(svg, elige) {
    const W = svg.clientWidth; if (!W) return null; const mov = W < 640, x0 = mov ? -39 : -46, x1 = mov ? 109 : 116, k = W / (x1 - x0), H = Math.round(k * (mov ? 64 : 55)), oy = H - k * (mov ? 19 : 15), X = (x) => (x - x0) * k, Y = (y) => oy - y * k;
    svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px"; const T = tramas(svg), df = svg.querySelector("defs"), ci = S("linearGradient", { id: "mtci" + uid, x1: 0, y1: 0, x2: 0, y2: 1 }, df); S("stop", { offset: 0, "stop-color": "var(--cielo)" }, ci); S("stop", { offset: 1, "stop-color": "var(--cielo2)" }, ci);
    const pol = (p, f, g, o) => S("polygon", { points: p.map((q) => X(q[0]).toFixed(1) + "," + Y(q[1]).toFixed(1)).join(" "), fill: f, ...o }, g); S("rect", { width: W, height: H, fill: `url(#mtci${uid})` }, svg);
    const L = x0 - 2, R = x1 + 2, lom = (pp, f) => { let d = `M${X(L)} ${H}L${X(pp[0][0])} ${Y(pp[0][1])}`; for (let i = 1; i < pp.length; i++) { const a = pp[i - 1], b = pp[i], m = (a[0] + b[0]) / 2; d += `C${X(m)} ${Y(a[1])} ${X(m)} ${Y(b[1])} ${X(b[0])} ${Y(b[1])}`; } S("path", { d: d + `L${X(R)} ${H}Z`, fill: f }, svg); };
    lom([[L, 4], [-26, 9], [-6, 4], [18, 11], [36, 6], [58, 12], [80, 6], [98, 9], [R, 4]], "var(--sierra1)"); lom([[L, 0], [-10, 3], [24, -1], [52, 3], [84, -1], [R, 2]], "var(--sierra2)");
    pol([[3, -8], [97, -8], [97, -16], [3, -16]], "var(--via)", svg); pol([[4, -11.4], [96, -11.4], [96, -11.9], [4, -11.9]], "var(--blanco)", svg, { opacity: 0.55 }); pol([[3, -4], [97, -4], [97, -8], [3, -8]], "var(--campo)", svg);
    pol([[L, -0.4], [4, -0.4], [7, -8], [7, -30], [L, -30]], T("t"), svg); pol([[98, -0.4], [R, -0.4], [R, -30], [94, -30], [94, -8]], T("t"), svg);
    // cada pieza se pinta dos veces: primero un borde amarillo ancho, que solo se ve en la elegida
    const G = {}, pieza = (id, f) => { const g = S("g", { class: "mpz", "data-p": id }, svg), halo = S("g", { class: "mhalo", stroke: "var(--amar)", fill: "var(--amar)", "stroke-linejoin": "round", "stroke-linecap": "round" }, g); f(halo, true); f(g, false); (G[id] ||= []).push(g); g.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") elige(id); }); g.addEventListener("click", () => elige(id)); };
    const p2 = (p, f, g, h, o) => pol(p, h ? "var(--amar)" : f, g, h ? { "stroke-width": 9 } : { stroke: "light-dark(#22304a,#0c1220)", "stroke-width": 1.2, "stroke-linejoin": "round", ...o });
    pieza("contrapeso", (g, h) => { p2([[-28, -0.9], [-3.4, -0.9], [-3.4, -10.5], [-28, -10.5]], T("h"), g, h); });
    // zapata del pilono y apoyo del otro lado: hormigón, sin selección
    pol([[-5.4, -7], [6.6, -7], [6.6, -10.5], [-5.4, -10.5]], T("h"), svg, { stroke: "#0004" }); pol([[98, -2.6], [106, -2.6], [106, -7], [98, -7]], T("h"), svg, { stroke: "#0004" });
    pieza("tirantes", (g, h) => { for (let i = 1; i <= 9; i++) { const a = [15.2 + i * 0.35, 19.2 + i * 0.86], b = [9 + i * 9, 0.6], o = { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), "stroke-linecap": "round" }; if (h) S("line", { ...o, "stroke-width": Math.max(6, k * 1.15) }, g); else { S("line", { ...o, stroke: "transparent", "stroke-width": 16 }, g); S("line", { ...o, stroke: "light-dark(#2d3b55,#0f1626)", "stroke-width": Math.max(2.4, k * 0.52) }, g); S("line", { ...o, stroke: "light-dark(#dfe5ee,#c3cede)", "stroke-width": Math.max(1, k * 0.26), "stroke-dasharray": `${k * 0.55} ${k * 0.3}`, "stroke-linecap": "butt" }, g); } } });
    pieza("tablero", (g, h) => { p2([[-2, -0.9], [103, -0.9], [103, -2.9], [-2, -2.9]], T("a"), g, h); p2([[-6, 0.7], [105, 0.7], [105, -0.9], [-6, -0.9]], T("h"), g, h); if (!h) for (let x = 4; x < 102; x += 4.5) S("line", { x1: X(x), x2: X(x), y1: Y(-0.95), y2: Y(-2.85), stroke: "#fff", opacity: 0.32, "stroke-width": 1 }, g); });
    pieza("puntal", (g, h) => { p2([[-22.6, -4.4], [-19.6, -3], [1, -4.9], [1, -7]], T("ah"), g, h); });
    pieza("retenida", (g, h) => { p2([[-23, -3.2], [-22.6, -4.4], [-19, -4.4], [14.6, 22.6], [17.6, 28.2]], T("ah"), g, h); if (!h) for (let i = 1; i < 9; i++) { const t = i / 9, a = [-23 + 40.6 * t, -3.2 + 31.4 * t], b = [-19 + 33.6 * t, -4.4 + 27 * t]; S("line", { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), stroke: "#fff", opacity: 0.4, "stroke-width": 1 }, g); } });
    pieza("pilono", (g, h) => { p2([[19.5, 31.5], [19.0, 26.6], [16.3, 19.2], [14.0, 19.4], [12.4, 23], [9.6, 23.6]], "var(--rojo)", g, h); p2([[-1.4, -7], [2.6, -7], [18.3, 28.9], [15, 25.6]], T("ah"), g, h); if (!h) for (let i = 1; i < 9; i++) { const t = i / 9, a = [-1.4 + 16.4 * t, -7 + 32.6 * t], b = [2.6 + 15.7 * t, -7 + 35.9 * t]; S("line", { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), stroke: "#fff", opacity: 0.4, "stroke-width": 1 }, g); } });
    // rótulos con guía, fuera de las piezas
    if (!mov) for (const [id, s, x, y, px, py] of [["retenida", "Retenida: acero", -24, 21, -4, 11], ["pilono", "Pilono: acero", -9, 29, 11.6, 19], ["puntal", "Puntal inferior: acero", -31, 5, -14, -4.6], ["tirantes", "Tirantes: cable de acero", 56, 31, 30.5, 22], ["tablero", "Tablero: hormigón sobre acero", 72, -6.1, 58, -2.4], ["contrapeso", "Contrapeso: hormigón", -24, -12.7, -24, -8.5]]) {
      const g = S("g", { class: "mrot", "data-p": id }, svg), pq = W < 800, h = pq ? 26 : 32, w = s.length * (pq ? 7 : 8) + (pq ? 18 : 26); let cx = Math.min(W - w / 2 - 8, Math.max(w / 2 + 8, X(x))); const cy = Math.min(H - h / 2 - 6, Y(y)); S("path", { d: `M${cx} ${cy}L${X(px)} ${Y(py)}`, stroke: "var(--ink)", "stroke-width": 1.8 }, g); S("circle", { cx: X(px), cy: Y(py), r: 4.5, fill: "var(--ink)", stroke: "var(--bg)", "stroke-width": 1.5 }, g);
      S("rect", { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: h / 2 }, g); txt(g, cx, cy + 5, s, { "text-anchor": "middle", "font-size": pq ? 13.5 : 15, fill: null }).removeAttribute("fill"); (G[id] ||= []).push(g); g.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") elige(id); }); g.addEventListener("click", () => elige(id));
    }
    return (id) => { for (const q in G) G[q].forEach((g) => g.classList.toggle("on", q === id)); };
  }

  // ---------- Sección por dentro ----------
  const cota = (g, x1, y1, x2, y2, s, dx, dy, o) => { const v = Math.abs(x1 - x2) < 1, q = 5; S("path", { d: `M${x1} ${y1}L${x2} ${y2}` + (v ? `M${x1 - q} ${y1}h${2 * q}M${x2 - q} ${y2}h${2 * q}` : `M${x1} ${y1 - q}v${2 * q}M${x2} ${y2 - q}v${2 * q}`), stroke: "var(--ink)", "stroke-width": 1.4, fill: "none" }, g); txt(g, (x1 + x2) / 2 + dx, (y1 + y2) / 2 + dy, s, { "text-anchor": v ? (dx < 0 ? "end" : "start") : "middle", ...o }); };
  const guia = (g, x, y, x2, y2, s, an) => { S("path", { d: `M${x} ${y}L${x2} ${y2}`, stroke: "var(--ink)", "stroke-width": 1.4 }, g); S("circle", { cx: x, cy: y, r: 3.4, fill: "var(--ink)" }, g); txt(g, x2 + (an === "end" ? -5 : an === "middle" ? 0 : 5), y2 + (an === "middle" ? (y2 < y ? -6 : 16) : 5), s, { "text-anchor": an || "start" }); };
  const caja = (g, T, x, y, w, h, t, o) => { S("path", { d: `M${x} ${y}h${w}v${h}h${-w}ZM${x + t} ${y + t}v${h - 2 * t}h${w - 2 * t}v${-(h - 2 * t)}Z`, "fill-rule": "evenodd", fill: T("ah"), stroke: "light-dark(#22304a,#0c1220)", "stroke-width": 1.4, ...o }, g); };
  const SEC = {
    tablero(g, T) {
      const k = 22, x0 = 38, y0 = 92, v = 44, B = (x) => x0 + x * k; // 22 px por metro a lo ancho y 44 a lo alto
      S("rect", { x: B(0.6), y: y0 - 6, width: 20.8 * k, height: 6, fill: "light-dark(#3a3f48,#23272e)" }, g); // asfalto
      const h1 = 0.22 * v, yb = y0 + h1, ab = y0 + 1.78 * v; for (const s of [-1, 1]) { const e = 11 + s * 4.15, f = 11 + s * 10.7; S("path", { d: `M${B(e)} ${yb}L${B(f)} ${yb}L${B(f)} ${yb + 7}L${B(e)} ${yb + 44}Z`, fill: T("a"), stroke: "light-dark(#22304a,#0c1220)", "stroke-width": 1.2 }, g); S("path", { d: `M${B(e + s * 0.7)} ${yb + 9}L${B(e + s * 4.6)} ${yb + 9}L${B(e + s * 0.7)} ${yb + 27}Z`, fill: "var(--fig)", opacity: 0.85 }, g); }
      caja(g, T, B(6.85), yb, 8.3 * k, ab - yb, 5); for (const x of [8.5, 13.5]) S("rect", { x: B(x) - 2, y: yb + 5, width: 4, height: ab - yb - 10, fill: "light-dark(#5b7296,#5a7094)", opacity: 0.55 }, g);
      S("rect", { x: B(0), y: y0, width: 22 * k, height: h1, fill: T("h"), stroke: "light-dark(#5d5647,#d0c8b6)", "stroke-width": 1.2 }, g); for (let i = 0; i < 44; i++) S("circle", { cx: B(0.25 + i * 0.5), cy: y0 + h1 - 3, r: 1.5, fill: "light-dark(#2a2f3a,#14181f)" }, g);
      for (const x of [0.15, 21.45]) S("path", { d: `M${B(x)} ${y0}v-24h9v24Z`, fill: T("h"), stroke: "light-dark(#5d5647,#d0c8b6)" }, g); S("path", { d: `M${B(10.75)} ${y0}V30h3.2V${y0}M${B(11.1)} ${y0}V30h3.2V${y0}`, fill: "none", stroke: "light-dark(#2d3b55,#c3cede)", "stroke-width": 2.6 }, g); txt(g, B(11), 22, "tirantes, en el centro", { "text-anchor": "middle" });
      guia(g, B(3.2), y0 + 5, B(3.2), 60, "losa de hormigón, 22 cm", "middle"); guia(g, B(18.2), y0 - 3, B(18.2), 60, "asfalto", "middle"); guia(g, B(6.95), ab - 7, 150, 194, "cajón de acero", "end"); guia(g, B(17.4), yb + 24, 452, 192, "costillas de acero", "middle");
      cota(g, B(6.85), ab + 20, B(15.15), ab + 20, "8,30 m", 0, 20); cota(g, B(0), 256, B(22), 256, "22 m de ancho", 0, 21); cota(g, B(22) + 16, y0, B(22) + 16, ab, "1,78 m", -4, 0, { transform: `rotate(-90 ${B(22) + 16} ${(y0 + ab) / 2}) translate(33 -7)`, "font-size": 14 });
    },
    tirantes(g, T) {
      const cable = (cx, cy, R) => { S("circle", { cx, cy, r: R, fill: "light-dark(#2a2f3a,#0b0f16)", stroke: "light-dark(#10131a,#5d6a80)", "stroke-width": 1.5 }, g); S("circle", { cx, cy, r: R * 0.89, fill: "light-dark(#4b5464,#1c2330)" }, g); const p = [], r = R * 0.118; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = (i + j / 2) * r * 2.04, y = j * r * 1.77; p.push([x, y, Math.hypot(x, y)]); } p.sort((a, b) => a[2] - b[2]); for (const [x, y] of p.slice(0, 43)) S("circle", { cx: cx + x, cy: cy + y, r: r * 0.95, fill: T("c"), stroke: "light-dark(#2d3b55,#10131a)", "stroke-width": 1 }, g); return [cx + p[36][0], cy + p[36][1], r]; };
      cable(92, 132, 74); const q = cable(256, 132, 74); txt(g, 174, 40, "una pareja de cables por tirante", { "text-anchor": "middle" }); guia(g, 256, 60, 330, 26, "vaina de polietileno"); cota(g, 18, 226, 166, 226, "16 cm", 0, 21); txt(g, 256, 247, "43 cordones", { "text-anchor": "middle" });
      const cx = 458, cy = 142, R = 66; S("path", { d: `M${q[0]} ${q[1] - q[2]}L${cx - 18} ${cy - R + 2}M${q[0]} ${q[1] + q[2]}L${cx - 18} ${cy + R - 2}`, stroke: "var(--ink)", "stroke-width": 1.3, "stroke-dasharray": "5 5" }, g); S("circle", { cx, cy, r: R, fill: "var(--soft)", stroke: "var(--ink)", "stroke-width": 1.6 }, g); const w = R * 0.29; for (const [x, y] of [[0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3)])]) { S("circle", { cx: cx + x * w * 2.04, cy: cy + y * w * 2.04, r: w, fill: T("a"), stroke: "light-dark(#22304a,#0c1220)", "stroke-width": 1.2 }, g); S("circle", { cx: cx + x * w * 2.04 - w * 0.3, cy: cy + y * w * 2.04 - w * 0.32, r: w * 0.24, fill: "#fff", opacity: 0.5 }, g); } txt(g, cx, cy + R + 22, "un cordón, ampliado:", { "text-anchor": "middle" }); txt(g, cx, cy + R + 40, "siete alambres", { "text-anchor": "middle" });
    },
    pilono(g, T) {
      for (const y of [52, 154]) { caja(g, T, 110, y, 300, 78, 5); for (const x of [185, 260, 335]) S("path", { d: `M${x} ${y + 5}v14M${x} ${y + 73}v-14`, stroke: "light-dark(#3f5475,#8197b8)", "stroke-width": 5 }, g); for (const x of [110, 410]) for (const q of [y, y + 78]) S("circle", { cx: x, cy: q, r: 4, fill: "var(--rojo)" }, g); }
      txt(g, 260, 34, "dos cartabones iguales, huecos", { "text-anchor": "middle" }); cota(g, 110, 254, 410, 254, "4 m", 0, 21); cota(g, 92, 154, 92, 232, "1,2 m", -10, 5); guia(g, 335, 64, 452, 78, "chapas"); txt(g, 457, 101, "interiores"); guia(g, 407, 190, 452, 178, "chapa de"); txt(g, 457, 201, "4 cm"); guia(g, 410, 232, 452, 246, "soldadura");
    },
    retenida(g, T) {
      for (const x of [110, 290]) { caja(g, T, x, 54, 126, 168, 8.4); for (const a of [x, x + 126]) for (const b of [54, 222]) S("circle", { cx: a, cy: b, r: 4, fill: "var(--rojo)" }, g); }
      txt(g, 263, 34, "dos piezas huecas", { "text-anchor": "middle" }); cota(g, 110, 244, 236, 244, "90 cm", 0, 21); cota(g, 92, 54, 92, 222, "1,2 m", -10, 5); guia(g, 412, 130, 452, 118, "chapa de"); txt(g, 457, 141, "6 cm"); guia(g, 416, 222, 452, 236, "soldadura");
    },
    puntal(g, T) {
      for (const x of [110, 290]) { caja(g, T, x, 64, 126, 158, 8); for (const a of [x, x + 126]) for (const b of [64, 222]) S("circle", { cx: a, cy: b, r: 4, fill: "var(--rojo)" }, g); }
      txt(g, 263, 40, "dos piezas huecas, una por cartabón", { "text-anchor": "middle" }); cota(g, 110, 244, 236, 244, "80 cm", 0, 21); cota(g, 92, 64, 92, 222, "1 m", -10, 5); guia(g, 412, 130, 452, 118, "chapa de"); txt(g, 457, 141, "5 cm"); guia(g, 416, 222, 452, 236, "soldadura");
    },
    contrapeso(g, T) {
      S("rect", { x: 20, y: 92, width: 520, height: 190, fill: T("t") }, g); S("path", { d: "M20 92H540", stroke: "var(--ink)", "stroke-width": 2 }, g); S("rect", { x: 130, y: 72, width: 270, height: 158, fill: T("h"), stroke: "light-dark(#5d5647,#d0c8b6)", "stroke-width": 1.6 }, g); const st = { stroke: "light-dark(#2a2f3a,#14181f)", "stroke-width": 2.6, fill: "none" }; S("rect", { x: 143, y: 85, width: 244, height: 132, rx: 6, ...st }, g); for (let i = 1; i < 8; i++) S("path", { d: `M${143 + i * 30.5} 85v132`, ...st, "stroke-width": 1.6 }, g); for (let i = 1; i < 4; i++) S("path", { d: `M143 ${85 + i * 33}h244`, ...st, "stroke-width": 1.6 }, g);
      S("path", { d: "M206 190L300 12L324 25L230 203Z", fill: T("ah"), stroke: "light-dark(#22304a,#0c1220)", "stroke-width": 1.4 }, g); S("rect", { x: 184, y: 186, width: 70, height: 16, fill: T("a"), stroke: "light-dark(#22304a,#0c1220)", transform: "rotate(28 218 194)" }, g);
      const fl = (x1, y1, x2, y2, c) => { const a = Math.atan2(y2 - y1, x2 - x1), q = 15; S("path", { d: `M${x1} ${y1}L${x2 - Math.cos(a) * 12} ${y2 - Math.sin(a) * 12}`, stroke: c, "stroke-width": 7 }, g); S("path", { d: `M${x2} ${y2}L${x2 - q * 1.3 * Math.cos(a - 0.5)} ${y2 - q * 1.3 * Math.sin(a - 0.5)}L${x2 - q * 1.3 * Math.cos(a + 0.5)} ${y2 - q * 1.3 * Math.sin(a + 0.5)}Z`, fill: c }, g); };
      fl(350, 64, 376, 15, "var(--trac)"); txt(g, 388, 34, "la retenida tira", { fill: "var(--trac)" }); fl(330, 118, 330, 200, "var(--ink)"); S("rect", { x: 340, y: 143, width: 50, height: 26, rx: 13, fill: "var(--bg)" }, g); txt(g, 365, 161, "peso", { "text-anchor": "middle" }); guia(g, 143, 150, 118, 40, "barras de acero", "end"); txt(g, 470, 262, "terreno", { "text-anchor": "middle" });
    },
  };

  function crea(root) {
    if (!root) return; let sel = "tablero", marca = null; const fig = mk("figure", "mesc"), svg = S("svg", { role: "img", "aria-label": "El puente con cada pieza dibujada en su material" }), bot = mk("div", "mbot"), fic = mk("div", "mfic"), fs = mk("figure"), ss = S("svg", { viewBox: "0 0 560 290" }), nota = mk("figcaption"), tx = mk("div", "mtx"); bot.setAttribute("role", "group"); bot.setAttribute("aria-label", "Pieza del puente"); tx.setAttribute("aria-live", "polite"); fig.append(svg); fs.append(ss, nota); fic.append(fs, tx); root.append(fig, bot, fic);
    const bs = PZ.map((p) => { const b = mk("button", "alt", p.n); b.type = "button"; b.onclick = () => elige(p.id); bot.append(b); return b; });
    function ficha() {
      const p = PZ.find((q) => q.id === sel); ss.replaceChildren(); ss.setAttribute("role", "img"); ss.setAttribute("aria-label", "Sección de " + p.n.toLowerCase() + ", cortada"); const T = tramas(ss), g = S("g", { class: "msec" }, ss); SEC[sel](g, T); nota.replaceChildren(mk("span", "sello " + p.nota[0], SELLO[p.nota[0]]), " " + p.nota[1]);
      const h = mk("h3", null, p.n), m = mk("p", "mmat", p.mat), por = mk("p", null, p.por), t = mk("p", "mres", "Lo que resiste cada material, en MPa"), ul = mk("ul", "mbar"); for (const [c, n, v] of RES) { const li = mk("li", p.chips.includes(c) ? "on" : ""), i = mk("i", c); i.style.width = Math.max(0.4, v / 18.6) + "%"; li.append(mk("span", null, n), mk("b", null, "≈ " + v), i); ul.append(li); } tx.replaceChildren(h, m, por, t, ul);
    }
    function elige(id) { if (id === sel) return; sel = id; pon(); }
    function pon() { bs.forEach((b, i) => b.setAttribute("aria-pressed", PZ[i].id === sel)); if (marca) marca(sel); ficha(); }
    let w = 0; const re = () => { if (svg.clientWidth && svg.clientWidth !== w) { w = svg.clientWidth; marca = escena(svg, elige); if (marca) marca(sel); } }; new ResizeObserver(() => requestAnimationFrame(re)).observe(fig); re(); pon();
  }
  return { crea };
})();
