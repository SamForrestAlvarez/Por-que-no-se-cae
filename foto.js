// Analizar una foto: se marca el esquema de una estructura plana sobre una imagen (nudos, barras, apoyos y cargas)
// y se calculan y dibujan encima sus esfuerzos con solver.js. Todo ocurre en el navegador: la imagen no se envía.
//
// Esquema (M), en píxeles de la foto. Es lo que se guarda y se carga, y lo que tendría que devolver cualquier
// otra cosa que proponga un esquema:
//   nudos   [{id, x, y}]
//   barras  [{id, de, a, tipo: "barra"|"cable", mat, per, b, h, art: [0|1, 0|1]}]   art: extremos articulados; b y h en cm si per = "otra"
//   apoyos  [{nudo, tipo: "articulado"|"deslizante"|"empotrado"}]
//   cargas  [{id, nudo, kN, ang} | {id, barra, kNm, ang}]   ang en grados: 0 derecha, 90 arriba, 270 abajo
//   medida  {a: [x, y], b: [x, y], m} | null      peso: incluir el peso propio
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", by = (id) => document.getElementById(id);
  const E = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const nf = (v, d = 2) => v.toLocaleString("es-ES", { maximumFractionDigits: d, useGrouping: "min2" }).replace("-", "−");
  const cifra = (v) => { const a = Math.abs(v); return nf(v, a >= 100 ? 0 : a >= 10 ? 1 : 2); };
  const fF = (v) => (Math.abs(v) >= 1000 ? cifra(v / 1000) + " MN" : cifra(v) + " kN"), fM = (v) => (Math.abs(v) >= 1000 ? cifra(Math.abs(v) / 1000) + " MN·m" : cifra(Math.abs(v)) + " kN·m"), sg = (v, f) => (v > 0 && f !== fM ? "+" : "") + f(v); // los flectores van sin signo: lo dan el símbolo y el color
  const FU = { N: fF, T: fF, M: fM }, clona = (o) => JSON.parse(JSON.stringify(o)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // ---------- Materiales y secciones: A en cm², I en cm⁴, h en cm; E en kN/m²; peso en kN/m³ ----------
  const rc = (b, h) => [b * h, (b * h ** 3) / 12, h], tc = (b, t) => [b * b - (b - 2 * t) ** 2, (b ** 4 - (b - 2 * t) ** 4) / 12, b], tr = (D, t) => [(Math.PI * (D * D - (D - 2 * t) ** 2)) / 4, (Math.PI * (D ** 4 - (D - 2 * t) ** 4)) / 64, D], ca = (d) => [0.7 * Math.PI * d * d / 4, 0, d];
  const MAT = {
    acero: { n: "Acero", r: [275, 275, 275], E: 2.1e8, g: 77, d: "IPE 200", p: { "Tubo redondo Ø48 mm": tr(4.83, 0.3), "Tubo cuadrado 40 mm": tc(4, 0.3), "Tubo cuadrado 100 mm": tc(10, 0.5), "IPE 100": [10.3, 171, 10], "IPE 200": [28.5, 1943, 20], "IPE 300": [53.8, 8356, 30], "IPE 400": [84.5, 23130, 40], "IPE 600": [156, 92080, 60], "HEB 200": [78.1, 5696, 20], "HEB 300": [149, 25170, 30] } },
    madera: { n: "Madera", r: [14.5, 21, 24], E: 1.1e7, g: 5, d: "10 × 20 cm", p: { "5 × 10 cm": rc(5, 10), "10 × 10 cm": rc(10, 10), "10 × 20 cm": rc(10, 20), "15 × 15 cm": rc(15, 15), "20 × 40 cm": rc(20, 40) } },
    hormigon: { n: "Hormigón", r: [2.6, 25, 0], E: 3e7, g: 25, d: "30 × 30 cm", p: { "20 × 20 cm": rc(20, 20), "30 × 30 cm": rc(30, 30), "30 × 50 cm": rc(30, 50), "50 × 100 cm": rc(50, 100) } },
    aluminio: { n: "Aluminio", r: [160, 160, 160], E: 7e7, g: 27, d: "Tubo redondo Ø50 mm", p: { "Tubo redondo Ø50 mm": tr(5, 0.3), "Tubo cuadrado 40 mm": tc(4, 0.3), "Tubo cuadrado 100 mm": tc(10, 0.4) } },
  };
  const CAB = { n: "Cable de acero", r: [1770, 0, 0], E: 1.6e8, g: 77, d: "Ø 10 mm", p: { "Ø 5 mm": ca(0.5), "Ø 10 mm": ca(1), "Ø 20 mm": ca(2), "Ø 50 mm": ca(5), "Ø 100 mm": ca(10) } };
  const matDe = (b) => (b.tipo === "cable" ? CAB : MAT[b.mat]);
  function seccion(b) { const m = matDe(b), s = b.per === "otra" && b.tipo !== "cable" ? rc(b.b, b.h) : m.p[b.per] || m.p[m.d]; return { A: s[0] / 1e4, I: s[1] / 1e8, c: s[2] / 200, E: m.E, w: m.g * s[0] / 1e4 }; }

  // ---------- ¿Aguanta? ----------
  // r: lo que resiste cada material, en MPa, a tracción, a compresión y a flexión. Acero S275 y aluminio 6063-T6 (límite elástico),
  // madera C24, hormigón HA-25 sin armar y cable de 1770 MPa (rotura). Sin coeficientes de seguridad
  // Pandeo de Euler con los extremos articulados y en el plano de la foto. u: esfuerzo entre resistencia; con más de 1 no aguanta
  function uso(b, pts, L) {
    const s = seccion(b), [ft, fc, fm] = matDe(b).r, W = s.I / s.c; let r = { u: 0, por: "tension", max: ft };
    for (const p of pts) {
      const n = p.N / s.A / 1000, m = b.tipo === "cable" ? 0 : Math.abs(p.M) / W / 1000, op = b.tipo === "cable" ? [[n / ft, ft, n]] : b.mat === "hormigon" ? [[(n + m) / ft, ft, n + m], [(m - n) / fc, fc, n - m]] : [[Math.abs(n) / (n > 0 ? ft : fc) + m / fm, m > Math.abs(n) ? fm : n > 0 ? ft : fc, n >= 0 ? n + m : n - m]];
      for (const [u, max, sig] of op) if (u > r.u) r = { u, max, sig, por: "tension" };
    }
    const Pc = b.tipo === "cable" ? 0 : (Math.PI ** 2 * s.E * s.I) / L ** 2, Nc = Math.max(0, ...pts.map((p) => -p.N)); if (Pc && Nc / Pc > r.u) r = { u: Nc / Pc, por: "pandeo", max: Pc, sig: Nc }; return { ...r, Pc: Nc > 0 ? Pc : 0 };
  }
  // la sección más pequeña del mismo material que resistiría esas fuerzas con un tercio de margen
  function haria(b, pts, L) { const m = matDe(b); return Object.keys(m.p).filter((k) => uso({ ...b, per: k }, pts, L).u <= 0.67).sort((x, y) => m.p[x][0] - m.p[y][0])[0]; }

  // Cargas habituales. Las repartidas, por metro cuadrado, según los valores del Código Técnico (DB SE-AE)
  const PUN = [["Una persona (80 kg)", 0.8], ["Tres personas", 2.4], ["Una moto (200 kg)", 2], ["Un coche (1.500 kg)", 15], ["Un camión (40 t)", 400]];
  const REP = [["Nieve en una cubierta plana", 1, 270], ["Uso de vivienda", 2, 270], ["Público de pie, muy junto", 5, 270], ["Viento contra una fachada", 0.8, 0]];

  // ---------- Cálculo ----------
  const nudo = (M, id) => M.nudos.find((n) => n.id === id), largo = (M, b) => { const p = nudo(M, b.de), q = nudo(M, b.a); return Math.hypot(p.x - q.x, p.y - q.y); };
  const conMedida = (M) => !!(M.medida && M.medida.m > 0);
  const escala = (M) => (conMedida(M) ? dist(M.medida.a, M.medida.b) / M.medida.m : Math.max(1, ...M.barras.map((b) => largo(M, b))) / 5); // píxeles por metro
  function modelo(M, fuera) {
    const k = escala(M), bs = M.barras.filter((b) => !fuera.has(b.id)), usa = new Set(bs.flatMap((b) => [b.de, b.a])), rad = (a) => (a * Math.PI) / 180;
    for (const c of M.cargas) if (c.nudo) usa.add(c.nudo);
    const cargas = M.cargas.filter((c) => c.nudo || !fuera.has(c.barra)).map((c) => (c.nudo ? { nudo: c.nudo, Fx_kN: c.kN * Math.cos(rad(c.ang)), Fy_kN: c.kN * Math.sin(rad(c.ang)) } : { barras: [c.barra], q_kN_m: c.kNm * Math.sin(rad(c.ang)), qx_kN_m: c.kNm * Math.cos(rad(c.ang)) }));
    if (M.peso) for (const b of bs) cargas.push({ barras: [b.id], q_kN_m: -seccion(b).w });
    return { sin_tesado: true, vertical: 0.3, nudos: M.nudos.filter((n) => usa.has(n.id)).map((n) => ({ id: n.id, x: n.x / k, y: -n.y / k })), apoyos: M.apoyos.filter((a) => usa.has(a.nudo)), cargas,
      barras: bs.map((b) => { const s = seccion(b); return { id: b.id, de: b.de, a: b.a, tipo: b.tipo === "cable" ? "cable" : "viga", EA_kN: s.E * s.A, EI_kNm2: s.E * s.I, art: b.art }; }) };
  }
  // ¿Es un mecanismo? Se añaden muelles muy flojos, se empuja cada nudo en una dirección cualquiera y se mira quién
  // resiste: si casi toda la energía va a los muelles, la estructura no se sujeta sola. El movimiento sirve para dibujarlo.
  function mecanismo(mod) {
    try {
      const r = Solver.solve({ ...mod, muelles: 1e-10, cargas: mod.nudos.map((n, i) => ({ nudo: n.id, Fx_kN: Math.sin(12.9898 * i + 1), Fy_kN: Math.cos(78.233 * i + 2) })) }); let a = 0, t = 0;
      r.u.forEach((v, i) => { a += v * v * (i % 3 === 2 ? r.muelleGiro : r.muelle); t += v * r.F[i]; }); return { si: a > 0.5 * t, u: r.u, nudos: mod.nudos };
    } catch (_) { return { si: true, u: null }; }
  }
  function calcula(M) {
    if (!M.barras.length) return { estado: "barras" }; if (!M.apoyos.length) return { estado: "apoyos" };
    const fuera = new Set(), vuelto = new Set();
    for (let it = 0; it < 2 * M.barras.length + 2; it++) {
      const mod = modelo(M, fuera), mec = mecanismo(mod); if (mec.si) return { estado: "mueve", mec, cable: fuera.size > 0, fuera };
      let res; try { res = Solver.solve(mod); } catch (_) { return { estado: "mueve", mec: { u: null }, cable: fuera.size > 0, fuera }; }
      // los cables no trabajan a compresión: se quita el más comprimido y se repite; si uno quitado se estiraría, vuelve
      const Nm = Math.max(1e-9, ...res.els.map((e) => Math.abs(e.Nmax))), malo = res.els.filter((e) => e.truss && e.Nmax < -1e-6 * Nm).sort((a, b) => a.Nmax - b.Nmax)[0];
      if (malo) { fuera.add(malo.id); continue; }
      const otra = [...fuera].find((id) => { if (vuelto.has(id)) return false; const b = M.barras.find((x) => x.id === id), i = res.idx.get(b.de), j = res.idx.get(b.a); if (i == null || j == null) return false; const p = res.nodes[i], q = res.nodes[j]; return (q.x - p.x) * (res.u[3 * j] - res.u[3 * i]) + (q.y - p.y) * (res.u[3 * j + 1] - res.u[3 * i + 1]) > 1e-9; });
      if (otra) { fuera.delete(otra); vuelto.add(otra); continue; }
      for (const e of res.els) { const b = M.barras.find((x) => x.id === e.id), s = seccion(b); e.b = b; e.sig = e.pts.reduce((m, p) => { const w = b.tipo === "cable" ? 0 : (Math.abs(p.M) * s.c) / s.I, v = p.N / s.A, t = v >= 0 ? v + w : v - w; return Math.abs(t) > Math.abs(m) ? t : m; }, 0) / 1000; }
      // el signo del flector en una barra casi vertical depende del lado desde el que se mire: siempre desde el interior de la estructura, y así coincide en las dos esquinas de un pórtico
      const cx = res.nodes.reduce((a, n) => a + n.x, 0) / res.nodes.length, an = Math.max(...res.nodes.map((n) => Math.abs(n.x - cx)));
      for (const e of res.els) { const x = (nudo(M, e.b.de).x + nudo(M, e.b.a).x) / 2 / escala(M); e.om = e.o; if (Math.abs(e.c) <= 0.3 && x - cx > 0.05 * an) { e.om = -e.o; for (const p of e.pts) p.M = -p.M; e.Mmax = -e.Mmax; } }
      let Fx = 0, Fy = 0; for (const c of mod.cargas) { if (c.nudo) { Fx += c.Fx_kN; Fy += c.Fy_kN; } else { const e = res.els.find((x) => x.id === c.barras[0]); Fx += (c.qx_kN_m || 0) * e.L; Fy += (c.q_kN_m || 0) * e.L; } }
      for (const e of res.els) e.uso = uso(e.b, e.pts, e.L);
      // con pocas barras de más, una estructura puede resolverse y ser casi un mecanismo: se mueve tanto que el resultado no vale
      let mov = 0; for (let i = 0; i < res.u.length; i += 3) mov = Math.max(mov, Math.hypot(res.u[i], res.u[i + 1])); const lado = Math.max(...["x", "y"].map((c) => Math.max(...res.nodes.map((n) => n[c])) - Math.min(...res.nodes.map((n) => n[c])))) || 1, falla = res.els.filter((e) => e.uso.u > 1).sort((a, b) => b.uso.u - a.uso.u);
      const casi = mov > 0.25 * lado; return { estado: "ok", res, fuera, Fx, Fy, mov, casi, blanda: !casi && !falla.length && mov > lado / 40, falla: casi ? [] : falla, mec: casi ? { u: res.u, nudos: mod.nudos } : null, reac: M.apoyos.filter((a) => res.idx.has(a.nudo)).map((a) => { const i = 3 * res.idx.get(a.nudo); return { ...a, Rx: res.R[i], Ry: res.R[i + 1], Mz: res.R[i + 2] }; }) };
    }
    return { estado: "mueve", mec: { u: null }, cable: true, fuera };
  }

  // ---------- Dibujo ----------
  // La foto siempre lleva los colores del tema claro (web.css): encima va un velo blanco
  const C = { ink: "var(--ink)", mut: "var(--mut)", fig: "#fff", tr: "var(--trac)", co: "var(--comp)", trt: "color-mix(in srgb,var(--trac) 34%,transparent)", cot: "color-mix(in srgb,var(--comp) 34%,transparent)" };
  const unico = (() => { let n = 0; return () => "fo" + ++n; })();
  // v: {W, H, k, ox, oy} pasa de píxeles de la foto a píxeles del dibujo
  function pinta(svg, D, v, o) {
    const { M, foto } = D, R = D.R, { W, H, k } = v, P = (n) => [v.ox + n.x * k, v.oy + n.y * k], ver = o.ver, res = R && R.estado === "ok" ? R.res : null, nar = W < 620, dia = o.modo === "esfuerzos" && res;
    svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.style.height = H + "px";
    const g = Piezas.lapiz(svg, W, C), { ln, path, arrow, text } = g, foco = o.sel || {}; g.W = W;
    E("image", { href: foto.src, x: v.ox, y: v.oy, width: foto.w * k, height: foto.h * k, preserveAspectRatio: "none" }, svg); E("rect", { x: v.ox, y: v.oy, width: foto.w * k, height: foto.h * k, fill: "#fff", opacity: o.velo }, svg);
    const pos = new Map(M.nudos.map((n) => [n.id, P(n)])), rot = [], Bs = M.barras.map((b) => ({ b, p: pos.get(b.de), q: pos.get(b.a) }));
    if (foco.barra) for (const { b, p, q } of Bs) if (b.id === foco.barra) ln(...p, ...q, "var(--amar)", 17, { opacity: 0.9 });
    if (foco.nudo && pos.has(foco.nudo)) { const [x, y] = pos.get(foco.nudo); E("circle", { cx: x, cy: y, r: 16, fill: "var(--amar)", opacity: 0.9 }, svg); }

    // diagramas: la barra es el eje y las ordenadas son perpendiculares a ella, como en la teoría. Con un solo esfuerzo,
    // relleno liso; con varios a la vez, el axil y el cortante llevan rayas para distinguirlos
    const recto = (G, a) => G.querySelector("text").setAttribute("transform", `rotate(${(-a).toFixed(1)})`); // el signo se lee siempre derecho, aunque el símbolo esté girado
    const simb = [], tramos = [], zs = nar ? 0.6 : 0.78, rs = 24 * zs, sit = []; if (dia) {
      const act = ["M", "T", "N"].filter((q) => ver[q]), lon = Bs.map(({ p, q }) => dist(p, q)).sort((a, b) => a - b), med = lon[lon.length >> 1] || 100, xs = [...pos.values()], cx = xs.reduce((a, p) => a + p[0], 0) / xs.length, cy = xs.reduce((a, p) => a + p[1], 0) / xs.length, tam = Math.max(...xs.map((p) => dist(p, [cx, cy])));
      const amp = { M: Math.min(66, 0.13 * Math.min(W, H)), T: Math.min(50, 0.1 * Math.min(W, H)), N: Math.min(Math.max(0.2 * med, 11), 40) };
      for (const q of act) {
        const m = Math.max(...res.els.map((e) => Math.abs(e[q + "max"]))); if (m < 1e-6) continue; const cima = q === "N" ? [] : [1, -1].map((s) => s * Math.max(...res.els.filter((e) => !e.truss).flatMap((e) => e.pts.map((p) => s * p[q])))); // el mayor de cada signo siempre lleva su valor
        for (const e of res.els) {
          if (q === "N" && !R.casi && Math.abs(e.Nmax) < 0.004 * m) { const [a, b] = [pos.get(e.b.de), pos.get(e.b.a)]; rot.push({ t: "≈ 0", x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, n: [-e.s, -e.c], pr: 0.02, c: C.mut }); continue; }
          if ((e.truss && q !== "N") || Math.abs(e[q + "max"]) < (q === "N" ? (R.casi ? 1e-6 : 0.004) : 0.02) * m) continue;
          const [x0, y0] = pos.get(e.b.de), [x1, y1] = pos.get(e.b.a), L = dist([x0, y0], [x1, y1]), b = (p) => [x0 + ((x1 - x0) * p.x) / e.L, y0 + ((y1 - y0) * p.x) / e.L], giro = (-Math.atan2(e.s, e.c) * 180) / Math.PI; const o1 = q === "M" ? e.om : e.o; let n = [-e.s * o1, -e.c * o1];
          // el lado del axil no tiene significado: en las barras del contorno se dibuja hacia fuera, para que no se tapen
          if (q === "N") { const d = ((x0 + x1) / 2 - cx) * n[0] + ((y0 + y1) / 2 - cy) * n[1], s = Math.sign(e.Nmax) || 1; if (Math.abs(d) > 0.13 * tam && d * s < 0) n = [-n[0], -n[1]]; }
          // el axil más pequeño también se separa de la barra lo bastante para verse
          const igual = q === "N" && e.pts.every((p) => p.N * e.Nmax > 0), alt = (w) => (igual ? Math.sign(w) * (5 + ((amp.N - 5) * Math.abs(w)) / m) : (w * amp[q]) / m), pt = (p) => { const [x, y] = b(p), a = alt(p[q]); return [x + n[0] * a, y + n[1] * a]; }, f1 = (z) => z.map((t) => t.toFixed(1)).join(" ");
          let tr = [], hi = e.pts[0], lo = hi; const cierra = () => { if (tr.length > 1) { const s = tr.reduce((a, p) => a + p[q], 0) > 0; if (q !== "N") { const w = tr.filter((p) => p[q]), cm = w.reduce((a, p) => (Math.abs(p[q]) > Math.abs(a[q]) ? p : a), w[0] || tr[0]), xm = (tr[0].x + tr.at(-1).x) / 2; tramos.push({ q, s, v: cm[q], x: cm.x, cte: Math.min(...w.map((p) => Math.abs(p[q]))) > 0.6 * Math.abs(cm[q]), xm, vm: e.pts.reduce((a, p) => (Math.abs(p.x - xm) < Math.abs(a.x - xm) ? p : a))[q], l: ((tr.at(-1).x - tr[0].x) / e.L) * L, b, pt, n: s ? n : [-n[0], -n[1]], g: (Math.atan2(n[0], -n[1]) * 180) / Math.PI, m, id: e.id }); } const d = tr.map((p) => f1(pt(p))).join("L"), D = `M${f1(b(tr[0]))}L${d}L${f1(b(tr.at(-1)))}Z`; if (act.length > 1 && q !== "M") path(D, "none", 0, "rgb(255 255 255/.45)"); path(D, s ? C.tr : C.co, 1.7, act.length > 1 ? Piezas.trama(g, q, s, giro) : s ? C.trt : C.cot); } tr = []; };
          e.pts.forEach((p, i) => { const a = e.pts[i - 1]; if (a && a[q] * p[q] < 0) { const c = { x: a.x + ((p.x - a.x) * a[q]) / (a[q] - p[q]), [q]: 0 }; tr.push(c); cierra(); tr.push(c); } tr.push(p); if (p[q] > hi[q]) hi = p; if (p[q] < lo[q]) lo = p; }); cierra();
          if (q === "N") {
            const v = e.Nmax, s = Math.sign(v), a = Math.abs(alt(v)), t = 0.5, c = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], u = [n[0] * s, n[1] * s]; rot.push({ k: "N", solo: true, pos: v > 0, t: sg(v, fF), x: c[0] + u[0] * a, y: c[1] + u[1] * a, n: u, pr: (0.9 * Math.abs(v)) / m });
            if (L > (nar ? 74 : 92) && Math.abs(v) > 0.06 * m) { const z = Math.min(0.62, Math.max(0.42, (a - 3) / 24)), k2 = a > 13 ? a / 2 : a + 8, w = L > 150 ? 0.27 : 0.5; simb.push({ x: x0 + (x1 - x0) * w + u[0] * k2, y: y0 + (y1 - y0) * w + u[1] * k2, z, giro, pos: v > 0 }); }
          } else if (q === "M") for (const u of [hi, lo]) if ((Math.abs(u[q]) > 0.12 * m || (Math.abs(u[q]) > 0.01 * m && cima.some((w) => Math.abs(w - u[q]) < 1e-9))) && (u === hi) === u[q] > 0) { const w = pt(u), s = Math.sign(u[q]); rot.push({ k: q, pos: s > 0, t: sg(u[q], FU[q]), x: w[0], y: w[1], n: [n[0] * s, n[1] * s], pr: Math.abs(u[q]) / m }); }
        }
        // el símbolo va en medio del tramo donde actúa el esfuerzo, girado con la barra: dentro del diagrama si cabe y, si no, junto a él. Uno por signo, en el mayor; en el cortante, si hay pocos tramos, en todos
        for (const s of [true, false]) { const l = tramos.filter((t) => t.q === q && t.s === s), may = Math.max(0, ...l.map((t) => Math.abs(t.v))), t0 = l.filter((t) => Math.abs(t.v) > 0.98 * may).sort((a, b) => b.l - a.l)[0], pocos = q === "T" && act.length === 1 && !nar && tramos.filter((t) => t.q === q).length <= 8; if (!t0 || may < 0.01 * m) continue; for (const t of pocos ? [t0, ...l.filter((t) => t !== t0 && Math.abs(t.v) > 0.08 * m && t.l > 2 * rs + 6)] : [t0]) { const [x0, y0] = t.b({ x: t.xm }), [x1, y1] = t.pt({ x: t.xm, [q]: t.vm }), h = dist([x0, y0], [x1, y1]); let a = h > 2 * rs + 6 && t.l > 2 * rs + 6 ? h / 2 : h + rs + 4; const en = (a) => [x0 + t.n[0] * a, y0 + t.n[1] * a], libre = ([x, y]) => x > rs && x < W - rs && y > rs && y < H - rs && !sit.some((c) => x - rs < c[2] && x + rs > c[0] && y - rs < c[3] && y + rs > c[1]); for (const c of [a, h + rs + 4, -rs - 6, h + 3 * rs + 8]) if (libre(en(c))) { a = c; break; } const [x, y] = en(a); t.fuera = a > h ? a + rs - h : 0; t.sx = 1; tramos.sim = (tramos.sim || []).concat({ q, s, x, y, g: t.g }); sit.push([x - rs, y - rs, x + rs, y + rs]); } }
        // cortante: si es casi constante, su valor va también en medio del tramo
        if (q === "T") for (const t of tramos) if (t.q === "T" && (Math.abs(t.v) > 0.12 * m || t.sx)) { const x = t.cte || t.sx ? t.xm : t.x, w = t.pt({ x, T: t.cte || !t.sx ? t.v : t.vm }), f = t.fuera || 0; rot.push({ k: "T", pos: t.s, t: sg(t.v, FU.T), x: w[0] + t.n[0] * f, y: w[1] + t.n[1] * f, n: t.n, pr: Math.abs(t.v) / m }); }
      }
    }
    // la estructura que se mueve, en trazos
    if (R && (R.estado === "mueve" || (R.casi && !o.fijo)) && R.mec.u) {
      const u = R.mec.u, id = new Map(R.mec.nudos.map((n, i) => [n.id, i])); let m = 0; for (let i = 0; i < u.length; i += 3) m = Math.max(m, Math.hypot(u[i], u[i + 1])); const a = (0.07 * Math.min(W, H)) / (m || 1), d = (n) => { const i = 3 * id.get(n), [x, y] = pos.get(n); return [x + u[i] * a, y - u[i + 1] * a]; };
      for (const { b } of Bs) if (id.has(b.de) && id.has(b.a)) { ln(...d(b.de), ...d(b.a), "#fff", 6); ln(...d(b.de), ...d(b.a), C.co, 3, { "stroke-dasharray": "9 7" }); }
    }
    // barras
    for (const { p, q } of Bs) ln(...p, ...q, "#fff", dia ? 5 : 7, { opacity: 0.85 });
    for (const { b, p, q } of Bs) if (R && R.fuera && R.fuera.has(b.id)) ln(...p, ...q, C.mut, 2, { "stroke-dasharray": "3 7" }); else ln(...p, ...q, C.ink, b.tipo === "cable" ? 1.8 : dia ? 2.8 : 4);
    // símbolo del axil, la rebanada con sus dos fuerzas, orientado como la barra
    for (const q of simb) { const G = E("g", {}, svg); let a = q.giro; if (a > 90) a -= 180; if (a < -90) a += 180; Piezas.symbol(Piezas.lapiz(G, W, C), "N", q.pos, 0, 0, q.z); recto(G, a); G.setAttribute("transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${a.toFixed(1)})`); }
    // cargas
    const rad = (a) => (a * Math.PI) / 180, fila = new Map(), op = { opacity: dia ? 0.75 : 1 };
    for (const c of M.cargas) {
      const d = [Math.cos(rad(c.ang)), -Math.sin(rad(c.ang))], on = foco.carga === c.id, col = on ? "light-dark(#8a5a00,#8a5a00)" : C.ink, G = E("g", op, svg), gg = Piezas.lapiz(G, W, C); let t, x, y;
      if (c.nudo) { const [a, b] = pos.get(c.nudo), z = c.kN < 0 ? -1 : 1, i = fila.get(c.nudo) || 0; fila.set(c.nudo, i + 1); const cho = Bs.some(({ b: q, p, q: r }) => { const o = q.de === c.nudo ? r : q.a === c.nudo ? p : null; if (!o) return false; const L = dist(o, [a, b]) || 1; return ((o[0] - a) * -d[0] * z + (o[1] - b) * -d[1] * z) / L > 0.9; }), f = cho ? -51 - 50 * i : 9 + 50 * i, tx = a - d[0] * z * (f + 42), ty = b - d[1] * z * (f + 42), px = a - d[0] * z * f, py = b - d[1] * z * f; gg.ln(tx, ty, px, py, "#fff", 7); gg.arrow(tx, ty, px, py, col, 3, 11); c._z = [[tx, ty], [px, py]]; t = fF(Math.abs(c.kN)); x = cho ? px : tx; y = cho ? py : ty; rot.push({ t, x, y, n: Math.abs(d[1]) > 0.5 ? [0, (cho ? 1 : -1) * d[1] * z] : [-d[0] * z * 0.4, -1], pr: dia ? 0.3 : 2, c: C.ink }); }
      else {
        const u = Bs.find((q) => q.b.id === c.barra), i = fila.get(c.barra) || 0, z = c.kNm < 0 ? -1 : 1; fila.set(c.barra, i + 1); const f0 = 7 + 36 * i, f1 = f0 + 25, al = (s, f) => [u.p[0] + (u.q[0] - u.p[0]) * s - d[0] * z * f, u.p[1] + (u.q[1] - u.p[1]) * s - d[1] * z * f], n = Math.max(2, Math.round(dist(u.p, u.q) / 26));
        gg.ln(...al(0, f1), ...al(1, f1), "#fff", 5); for (let j = 0; j <= n; j++) gg.arrow(...al(j / n, f1), ...al(j / n, f0), col, 1.5, 6); gg.ln(...al(0, f1), ...al(1, f1), col, 2); c._z = [al(0, (f0 + f1) / 2), al(1, (f0 + f1) / 2)]; t = cifra(Math.abs(c.kNm)) + " kN/m"; [x, y] = al(0.5, f1); rot.push({ t, x, y, n: [-d[0] * z, -d[1] * z], pr: dia ? 0.3 : 2, c: C.ink });
      }
    }
    // apoyos
    M.apoyos.forEach((a, i) => {
      const [x, y] = pos.get(a.nudo);
      if (a.tipo === "empotrado") { let dx = 0, dy = 0; for (const { b, p, q } of Bs) if (b.de === a.nudo || b.a === a.nudo) { const s = b.de === a.nudo ? 1 : -1, L = dist(p, q) || 1; dx += (s * (q[0] - p[0])) / L; dy += (s * (q[1] - p[1])) / L; } const an = Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx > 0 ? 90 : -90) : dy > 0.3 ? 180 : 0, G = E("g", { transform: `translate(${x} ${y}) rotate(${an})` }, svg); E("rect", { x: -18, y: 0, width: 36, height: 11, fill: C.ink, stroke: "#fff", "stroke-width": 2 }, G); }
      else { path(`M${x} ${y + 3}l-11 17h22Z`, "#fff", 6); path(`M${x} ${y + 3}l-11 17h22Z`, C.ink, 2.2, C.fig); if (a.tipo === "deslizante") for (const s of [-6, 6]) E("circle", { cx: x + s, cy: y + 24.5, r: 3.4, fill: C.fig, stroke: C.ink, "stroke-width": 1.8 }, svg); const yb = y + (a.tipo === "deslizante" ? 30 : 23); ln(x - 15, yb, x + 15, yb, "#fff", 5); ln(x - 15, yb, x + 15, yb, C.ink, 2.2); }
      if (dia && M.apoyos.length > 1 && !o.fijo) rot.push({ t: "Apoyo " + (i + 1), x, y: y + 22, n: [0, 1], pr: 0.35, c: C.ink });
    });
    // nudos y extremos articulados
    const ag = (b, i) => b.tipo !== "cable" && b.art[i];
    for (const n of M.nudos) {
      const p = pos.get(n.id), ex = Bs.flatMap(({ b, p: a, q }) => (b.de === n.id ? [[b, 0, a, q]] : b.a === n.id ? [[b, 1, q, a]] : [])).filter(([b]) => b.tipo !== "cable"), art = ex.filter(([b, i]) => ag(b, i)), todo = art.length > 0 && art.length === ex.length;
      if (!todo) for (const [, , a, q] of art) { const L = dist(a, q) || 1, t = Math.min(13, L / 3) / L; E("circle", { cx: a[0] + (q[0] - a[0]) * t, cy: a[1] + (q[1] - a[1]) * t, r: 4.6, fill: "#fff", stroke: C.ink, "stroke-width": 2 }, svg); }
      const r = o.fijo || dia ? (todo ? 4.4 : 3.6) : 7; E("circle", { cx: p[0], cy: p[1], r, fill: todo || !(o.fijo || dia) ? "#fff" : C.ink, stroke: C.ink, "stroke-width": todo && !(o.fijo || dia) ? 3 : 2 }, svg);
      if (!o.fijo) E("circle", { cx: p[0], cy: p[1], r: 23, fill: "transparent", class: "fo-n" }, svg);
    }
    if (o.modo === "medida" && M.medida) { const a = P({ x: M.medida.a[0], y: M.medida.a[1] }), b = P({ x: M.medida.b[0], y: M.medida.b[1] }), an = Math.atan2(b[1] - a[1], b[0] - a[0]); ln(...a, ...b, "#fff", 8); ln(...a, ...b, "light-dark(#8a5a00,#8a5a00)", 3); for (const q of [a, b]) ln(q[0] - 10 * Math.sin(an), q[1] + 10 * Math.cos(an), q[0] + 10 * Math.sin(an), q[1] - 10 * Math.cos(an), "light-dark(#8a5a00,#8a5a00)", 3); rot.push({ t: conMedida(M) ? nf(M.medida.m) + " m" : "¿metros?", x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, n: Math.abs(Math.sin(an)) > 0.7 ? [1, 0] : [0, -1], pr: 5, c: "#8a5a00" }); }
    // rótulos: primero los valores mayores; el que no tiene sitio no se escribe (está en la tabla)
    for (const q of tramos.sim || []) { const G = E("g", { transform: `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${q.g.toFixed(1)})` }, svg); E("circle", { r: rs, fill: "#fff", opacity: 0.85 }, G); const co = q.s ? C.tr : C.co; Piezas.symbol(Piezas.lapiz(G, W, { ...C, ink: co }), q.q, q.s, 0, 0, zs); recto(G, q.g); }
    for (const q of rot.sort((a, b) => b.pr - a.pr)) {
      if (q.k === "M" && rot.some((o) => o._p && o.k === "M" && o.t.slice(1) === q.t.slice(1) && dist([o.x, o.y], [q.x, q.y]) < 80)) continue; // en una esquina rígida el valor es el mismo en las dos barras
      const an = q.t.length * (nar ? 6.7 : 7.5), al = 20;
      for (const f of q.k === "T" ? [1, -1, 1.9, -1.9, 2.8] : [1, 1.9, -1, 2.8, -1.9]) {
        const e = 6 + Math.abs(q.n[0]) * (an / 2) + Math.abs(q.n[1]) * (al / 2), m = f > 0 ? e * f : -e * -f, x = Math.min(Math.max(q.x + q.n[0] * m, an / 2 + 5), W - an / 2 - 5), y = Math.min(Math.max(q.y + q.n[1] * m, al / 2 + 2), H - al / 2 - 2), c = [x - an / 2 - 2, y - al / 2, x + an / 2 + 2, y + al / 2];
        if (sit.some((s) => c[0] < s[2] && c[2] > s[0] && c[1] < s[3] && c[3] > s[1])) continue; sit.push(c); q._p = true;
        text(x, y + 4.6, q.t, { w: 700, size: nar ? 12.5 : 14, c: q.c || (q.pos ? C.tr : C.co) }); break;
      }
    }
    // señal en las barras que no aguantan
    if (dia && !o.fijo) for (const e of R.falla) { const [a, b] = [pos.get(e.b.de), pos.get(e.b.a)], x = a[0] + (b[0] - a[0]) * 0.38, y = a[1] + (b[1] - a[1]) * 0.38, s = nar ? 0.8 : 1, G = E("g", { transform: `translate(${x} ${y}) scale(${s})` }, svg); E("path", { d: "M0 -14L15 12H-15Z", fill: "var(--amar)", stroke: "#14161b", "stroke-width": 2.4, "stroke-linejoin": "round" }, G); E("path", { d: "M0 -5V3.5M0 7.6V8", stroke: "#14161b", "stroke-width": 3, "stroke-linecap": "round" }, G); }
    if (o.goma) { ln(...o.goma[0], ...o.goma[1], "#fff", 7); ln(...o.goma[0], ...o.goma[1], C.ink, 3, { "stroke-dasharray": "8 6" }); }
    if (o.inicio) { const [x, y] = o.inicio; E("circle", { cx: x, cy: y, r: 9, fill: "var(--amar)", stroke: C.ink, "stroke-width": 2.5 }, svg); }
    if (o.lupa) { // al arrastrar con el dedo, lo que queda debajo se ve ampliado en una esquina
      const [x, y] = o.lupa, r = 56, cx = x < W / 2 ? W - r - 10 : r + 10, cy = r + 10, id = unico(), q = 2.4, c = E("clipPath", { id }, svg); E("circle", { cx, cy, r }, c); const G = E("g", { "clip-path": `url(#${id})` }, svg);
      E("rect", { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, fill: "#888" }, G); E("image", { href: foto.src, x: cx - (x - v.ox) * q, y: cy - (y - v.oy) * q, width: foto.w * k * q, height: foto.h * k * q, preserveAspectRatio: "none" }, G); E("circle", { cx, cy, r, fill: "none", stroke: "#fff", "stroke-width": 5 }, svg); E("circle", { cx, cy, r, fill: "none", stroke: C.ink, "stroke-width": 2 }, svg); ln(cx - 14, cy, cx + 14, cy, C.co, 2); ln(cx, cy - 14, cx, cy + 14, C.co, 2);
    }
  }

  // ---------- Ejemplos ya marcados ----------
  const vacio = () => ({ nudos: [], barras: [], apoyos: [], cargas: [], medida: null, peso: true });
  function arma(ns, bs, comun, resto) { return { ...vacio(), nudos: Object.entries(ns).map(([id, [x, y]]) => ({ id, x, y })), barras: bs.map(([de, a, x], i) => ({ id: "b" + (i + 1), de, a, tipo: "barra", b: 10, h: 20, art: [0, 0], ...comun, ...x })), ...resto }; }
  const EJ = {
    columpio: { n: "Columpio de jardín", ver: "NM", src: "ejemplo-columpio.jpg", w: 1024, h: 768, de: ["Richard", "https://www.flickr.com/photos/xenization/5676659815"],
      nota: "Un pórtico de madera: dos postes clavados en el suelo y una viga, unidos con placas de acero en las esquinas. Del banco cuelgan tres personas, y cada cadena tira de la viga con 1,35 kN. La altura y las secciones están estimadas a partir de la foto.",
      M: arma({ n1: [187, 684], n2: [168, 132], n3: [242, 133], n4: [737, 137], n5: [804, 138], n6: [796, 655] }, [["n1", "n2"], ["n2", "n3"], ["n3", "n4"], ["n4", "n5"], ["n5", "n6"]], { mat: "madera", per: "15 × 15 cm" }, { apoyos: [{ nudo: "n1", tipo: "empotrado" }, { nudo: "n6", tipo: "empotrado" }], cargas: [{ id: "c1", nudo: "n3", kN: 1.35, ang: 270 }, { id: "c2", nudo: "n4", kN: 1.35, ang: 270 }], medida: { a: [187, 684], b: [168, 132], m: 2.1 } }) },
    puente: { n: "Puente en celosía", ver: "N", src: "ejemplo-puente.jpg", w: 1024, h: 683, de: ["Dan Grogan", "https://www.flickr.com/photos/armadano/16312925392"],
      nota: "Un puente de ferrocarril en celosía, calculado como si las barras estuvieran articuladas en los nudos. El tablero deja 320 kN en cada nudo de abajo, como si hubiera un tren encima. La luz de 48 m, las secciones y la carga están estimadas a partir de la foto.",
      M: arma({ a0: [90, 251], a1: [262, 259], a2: [419, 266], a3: [560, 273], a4: [696, 280], a5: [809, 287], a6: [931, 296], c1: [262, 70], c2: [415, 85], c3: [558, 102], c4: [690, 115], c5: [806, 128] },
        [["a0", "a1"], ["a1", "a2"], ["a2", "a3"], ["a3", "a4"], ["a4", "a5"], ["a5", "a6"], ["a0", "c1"], ["c1", "c2"], ["c2", "c3"], ["c3", "c4"], ["c4", "c5"], ["c5", "a6"], ["c1", "a1"], ["c2", "a2"], ["c3", "a3"], ["c4", "a4"], ["c5", "a5"], ["c1", "a2"], ["a2", "c3"], ["c3", "a4"], ["a4", "c5"]], { mat: "acero", per: "HEB 300", art: [1, 1] },
        { apoyos: [{ nudo: "a0", tipo: "articulado" }, { nudo: "a6", tipo: "deslizante" }], cargas: [1, 2, 3, 4, 5].map((i) => ({ id: "q" + i, nudo: "a" + i, kN: 320, ang: 270 })), medida: { a: [90, 251], b: [931, 296], m: 48 } }) },
  };

  // ---------- Explicación paso a paso de los ejemplos ----------
  // Cada paso: título, pestaña del editor a la que corresponde, qué se dibuja, qué se hace en la web y por qué en ese caso.
  // v(id, "N"|"M"|"sig") da el valor calculado; los textos son propios, no llegan de fuera, y por eso admiten enlaces.
  const VE = ["nudos", "barras", "apoyos", "medida", "cargas"]; // orden en el que van apareciendo
  const GUIA = {
    puente: [
      { t: "La foto", hasta: 0, web: "Se sube una foto hecha lo más de frente posible. Si está muy de lado, unas barras parecen más cortas que otras y el cálculo pierde precisión.", por: "El puente tiene dos celosías iguales, una a cada lado de la vía. Se analiza solo la más cercana, que está en un plano. La foto está tomada un poco de lado, así que las longitudes tienen un pequeño error." },
      { t: "Los nudos", tab: "barras", hasta: 1, web: "En la pestaña <b>Barras</b>, cada toque sobre la foto pone un nudo. Si no queda en su sitio, se arrastra.", por: "Hay un nudo en cada punto donde se juntan varias barras: siete abajo y cinco arriba. Se marca el cruce de los ejes de las barras, no el borde de las chapas." },
      { t: "Las barras", tab: "barras", hasta: 2, web: "Cada barra se traza tocando sus dos nudos. Después se eligen el material, la sección y el tipo de unión. Con «Dar este material y esta sección a todas» y «Articular todas las uniones» se hace de una vez.", por: "Son 21 barras de acero, y la sección está estimada. En la realidad, las uniones suelen ir atornilladas o soldadas y son bastante rígidas. Aquí se <b>calculan como articuladas</b> (círculo blanco) porque las cargas llegan por los nudos y las barras son esbeltas, así que el flector en los extremos es pequeño.", mas: "Aunque las uniones pudieran girar, la celosía no se deformaría como un cuadrado articulado, porque está hecha de triángulos: para cambiar su forma habría que estirar o acortar alguna barra. Está explicado en la teoría de las <a href=\"#celosias\">celosías</a>." },
      { t: "Los apoyos", tab: "apoyos", hasta: 3, web: "En <b>Apoyos</b> se elige el tipo y se toca el nudo que descansa en el pilar.", por: "A la izquierda, un apoyo <b>articulado</b>: sujeta en horizontal y en vertical. A la derecha, uno <b>deslizante</b>: solo sujeta en vertical. Así el puente puede alargarse con el calor sin empujar los pilares. En la foto no se ve cuál es cada uno, de modo que es una suposición." },
      { t: "La medida", tab: "medida", hasta: 4, web: "En <b>Medida</b> se tocan dos puntos y se escribe la distancia real entre ellos. Con una basta: la web deduce todas las demás.", por: "La luz se ha supuesto de <b>48 m</b>, porque no se conoce la real. Con ella, la celosía mide unos 11 m de alto, una altura razonable para que un tren pase por dentro." },
      { t: "Las cargas", tab: "cargas", hasta: 5, web: "En <b>Cargas</b> se elige una carga y se toca el nudo o la barra donde actúa. El peso propio se añade solo.", por: "Se suponen 40 kN por cada metro de vía, entre el tren y el tablero. Los nudos están separados unos 8 m, así que a cada uno le llegan 40 × 8 = <b>320 kN</b>. La carga se pone en los nudos porque ahí se apoyan las vigas que cruzan bajo la vía." },
      { t: "Los esfuerzos", tab: "esfuerzos", hasta: 5, dia: true, web: "En <b>Esfuerzos</b>, la web calcula la estructura y la dibuja. El diagrama se dibuja sobre cada barra: cuanto más se separa de ella, mayor es el axil.", por: () => "En <b class=\"t-r\">azul</b>, las barras a tracción, que se alargan. En <b class=\"t-b\">rojo</b>, las comprimidas, que se acortan. El símbolo de cada barra indica lo mismo con dos flechas. Solo se muestra el <a href=\"#axil\">axil</a>, porque en una celosía el flector es muy pequeño: aquí se debe solo al peso de cada barra." },
      { t: "Cómo se lee: arriba y abajo", tab: "esfuerzos", hasta: 5, dia: true, sel: { barra: "b4" }, por: (v) => "El puente entero trabaja como una viga apoyada en sus extremos. Las cargas la curvan hacia abajo: lo de arriba se comprime y lo de abajo se tracciona. <a href=\"#flector\">Momento flector</a>", mas: (v) => "Abajo, el axil crece hacia el centro, donde el flector del conjunto es mayor. Ahí está la barra más traccionada, resaltada en amarillo: <b class=\"t-r\">" + v("b4", "N") + "</b>." },
      { t: "Cómo se lee: diagonales y montantes", tab: "esfuerzos", hasta: 5, dia: true, sel: { barra: "b14" }, por: (v) => "Las diagonales llevan la carga hacia los apoyos. Las de los extremos son las que más trabajan: la de la derecha llega a <b class=\"t-b\">" + v("b12", "N") + "</b>, porque por ella pasa casi todo lo que recibe ese apoyo.", mas: (v) => "Dos barras verticales casi no tienen axil, como la resaltada (" + v("b14", "N") + "). No sobran: sujetan a media distancia las barras comprimidas de arriba y dificultan que <a href=\"#pandeo\">pandeen</a>." },
      { t: "Ahora, prueba", tab: "esfuerzos", hasta: 5, dia: true, fin: "Pulsa un cambio y mira qué pasa en la foto.", pr: [
        ["Quitar una diagonal", (M) => { M.barras = M.barras.filter((b) => b.id !== "b20"); }, "Queda un cuadrilátero de barras articuladas, que no es rígido. La celosía se movería como indican los trazos rojos."],
        ["Dejar solo la carga del centro", (M) => { M.cargas = M.cargas.filter((c) => c.id === "q3"); }, "Todos los axiles bajan, pero el reparto es parecido: las barras de arriba siguen comprimidas y las de abajo, traccionadas."],
        ["Fijar también el apoyo derecho", (M) => { M.apoyos[1].tipo = "articulado"; }, "Ahora los dos apoyos empujan en horizontal, como en un arco. Las barras de abajo dejan de estar tan traccionadas, a cambio de cargar los pilares."]] },
    ],
    columpio: [
      { t: "La foto", hasta: 0, web: "Se sube una foto hecha lo más de frente posible.", por: "El columpio cumple bien esa condición: los dos postes y la viga están en un mismo plano, y la foto está tomada casi de frente." },
      { t: "Los nudos", tab: "barras", hasta: 1, web: "En la pestaña <b>Barras</b>, cada toque sobre la foto pone un nudo. Si no queda en su sitio, se arrastra.", por: "Hacen falta seis: el pie de cada poste, las dos esquinas y los dos puntos de la viga de los que cuelgan las cadenas. Se marcan en el centro de la madera, no en el borde." },
      { t: "Las barras", tab: "barras", hasta: 2, web: "Cada barra se traza tocando sus dos nudos. Después se eligen el material, la sección y el tipo de unión.", por: "Son de madera, de unos 15 × 15 cm. Las esquinas son <b>rígidas</b>, porque las placas de acero impiden que el poste y la viga giren entre sí. El banco y las cadenas no se marcan: el banco se balancea, y la web solo calcula estructuras que no se mueven. En su lugar se pondrá la fuerza que hacen." },
      { t: "Los apoyos", tab: "apoyos", hasta: 3, web: "En <b>Apoyos</b> se elige el tipo y se toca el pie de cada poste.", por: "Los postes están clavados en el suelo, así que se suponen <b>empotrados</b>: el pie no se desplaza ni gira. Si solo estuvieran apoyados sobre una placa, sería más correcto un apoyo articulado. <a href=\"#pies\">Pies de pilar</a>" },
      { t: "La medida", tab: "medida", hasta: 4, web: "En <b>Medida</b> se tocan dos puntos y se escribe la distancia real entre ellos. Con una basta: la web deduce todas las demás.", por: "Se supone que los postes miden <b>2,1 m</b>, lo habitual para que una persona pase por debajo de la viga. Con esa medida, la viga tiene unos 2,4 m." },
      { t: "Las cargas", tab: "cargas", hasta: 5, web: "En <b>Cargas</b> se elige una carga y se toca el nudo o la barra donde actúa. El peso propio se añade solo.", por: "Tres personas de 80 kg y un banco de unos 35 kg pesan 275 kg, es decir, unos 2,7 kN. Hay dos cadenas, así que cada una tira de la viga con la mitad: <b>1,35 kN</b>. No se cuenta el balanceo, que aumentaría la fuerza." },
      { t: "Los esfuerzos: axil", tab: "esfuerzos", hasta: 5, dia: "N", web: "En <b>Esfuerzos</b>, la web calcula la estructura y la dibuja. Los botones muestran u ocultan cada esfuerzo.", por: (v) => "Los postes están <b class=\"t-b\">comprimidos</b>: bajan al suelo la carga y su propio peso. Cada uno llega a <b class=\"t-b\">" + v("b1", "N") + "</b>, la mitad del total. La viga apenas tiene <a href=\"#axil\">axil</a>, porque la carga le llega perpendicular." },
      { t: "Los esfuerzos: flector", tab: "esfuerzos", hasta: 5, dia: "M", sel: { barra: "b3" }, por: (v) => "La viga trabaja sobre todo a <a href=\"#flector\">flector</a>. En el centro vale <b class=\"t-r\">" + v("b3", "M") + "</b>: las cadenas la curvan hacia abajo y se tracciona la cara inferior.", mas: (v) => "En las esquinas cambia de signo, hasta <b class=\"t-b\">" + v("b2", "M") + "</b>, y la cara traccionada es la superior. Es el punto con más flector. Como la unión es rígida, ese momento pasa al poste, que también se curva: por eso las esquinas llevan placas de acero." },
      { t: "Ahora, prueba", tab: "esfuerzos", hasta: 5, dia: "NM", fin: "Pulsa un cambio y mira qué pasa en la foto.", pr: [
        ["Articular los pies", (M) => { M.apoyos.forEach((a) => { a.tipo = "articulado"; }); }, "El flector en el pie pasa a ser cero. El columpio sigue siendo estable, porque las esquinas son rígidas."],
        ["Articular también las esquinas", (M) => { M.apoyos.forEach((a) => { a.tipo = "articulado"; }); for (const [i, e] of [["b1", 1], ["b2", 0], ["b4", 1], ["b5", 0]]) M.barras.find((b) => b.id === i).art[e] = 1; }, "Con cuatro articulaciones, el pórtico es un mecanismo: caería hacia un lado, como indican los trazos rojos."],
        ["Que las tres personas se sienten a la izquierda", (M) => { M.cargas[0].kN = 2.1; M.cargas[1].kN = 0.6; }, "La cadena izquierda tira más, y el poste de ese lado recibe más compresión. El diagrama de flector deja de ser simétrico."]] },
    ],
  };

  // ---------- Editor ----------
  const TABS = [["barras", "Barras"], ["apoyos", "Apoyos"], ["medida", "Medida"], ["cargas", "Cargas"], ["esfuerzos", "Esfuerzos"]];
  const DICE = {
    barras: "Toca los dos extremos de cada barra: un pilar, una viga, una diagonal, un cable. Los extremos cercanos se unen solos. Después puedes arrastrar los nudos, o tocar una barra para cambiarla.",
    apoyos: "Elige el tipo de apoyo y toca el nudo donde la estructura se sujeta al suelo o a una pared. Tócalo otra vez para quitarlo.",
    cargas: "Elige una carga y toca dónde actúa: en un nudo o en una barra. Toca una flecha ya puesta para cambiarla.",
    medida: "Toca dos puntos de los que sepas la distancia real, como los extremos de un pilar o la altura de una puerta. Después escribe cuántos metros hay.",
    esfuerzos: "Toca una barra para ver sus valores. Si arrastras un nudo, todo se vuelve a calcular.",
  };
  const APO = [["articulado", "Articulado", "Sujeta, pero deja girar", '<path d="M20 8l-11 17h22Z" fill="none"/><path d="M4 30h32"/>'], ["deslizante", "Deslizante", "Solo sujeta en vertical", '<path d="M20 5l-11 17h22Z" fill="none"/><circle cx="14" cy="27" r="3" fill="none"/><circle cx="26" cy="27" r="3" fill="none"/><path d="M4 33h32"/>'], ["empotrado", "Empotrado", "Ni se mueve ni gira", '<path d="M20 5v18" stroke-width="5"/><path d="M4 24h32v8H4Z" fill="currentColor"/>']];
  function crea() {
    const cont = by("foto-ed"); if (!cont) return; const sec = by("foto");
    let D = null, tab = "barras", sel = {}, ini = null, zoom = 1, cen = null, v = null, atras = [], alante = [], num = 1, velo = null, tarea = 0;
    const ver = { N: true, T: false, M: true }, pred = { tipo: "barra", mat: "acero", per: "IPE 200", b: 10, h: 20, art: [0, 0], pmat: { barra: "IPE 200", cable: CAB.d } };
    let tipoAp = "articulado", carga = { clase: "pun", kN: 0.8, pi: 0, ri: 0, ancho: 3, ang: null };

    // estructura fija del editor
    const bot = (t, f, c = "alt") => { const b = mk("button", c, t); b.type = "button"; b.onclick = f; return b; };
    const tabs = mk("div", "fo-tabs"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Pasos"); const bt = {}; TABS.forEach(([k, n], i) => { const b = bot("", () => ve(k)); b.append(mk("i", null, i + 1), document.createTextNode(n)); bt[k] = b; tabs.append(b); });
    const dice = mk("p", "fo-dice"), vb = Piezas.botones([["N", "Axil"], ["T", "Cortante"], ["M", "Flector"]], ver, () => dibuja()), svg = E("svg", { role: "application", tabindex: "0", "aria-label": "Foto con el esquema de la estructura" }), li = mk("div", "fo-lienzo"), zo = mk("div", "fo-zoom");
    const zb = (t, n, f) => { const b = bot(t, f); b.setAttribute("aria-label", n); b.title = n; zo.append(b); return b; }; zb("+", "Acercar", () => acerca(1.5)); const zm = zb("−", "Alejar", () => acerca(1 / 1.5)), hec = mk("p", "fo-hec"); hec.setAttribute("role", "status"); li.append(svg, hec);
    const acc = mk("div", "fo-acc"), bA = bot("Deshacer", () => mueve(atras, alante)), bB = bot("Rehacer", () => mueve(alante, atras)), sv = mk("label", "fo-velo"), rv = mk("input"); rv.type = "range"; rv.min = 0; rv.max = 90; rv.oninput = () => { velo = rv.value / 100; dibuja(); }; sv.append(mk("span", null, "Atenuar la foto"), rv);
    const abre = mk("label", "btn fo-abre", "Abrir esquema"), ia = mk("input"); ia.type = "file"; ia.accept = ".json,application/json"; ia.onchange = () => { if (ia.files[0]) deJson(ia.files[0]); ia.value = ""; }; abre.append(ia);
    acc.append(zo, bA, bB, bot("Borrar todo", () => cambia(() => { const m = vacio(); m.peso = D.M.peso; D.M = m; sel = {}; ini = null; }, false, "Esquema borrado. Con «Deshacer» se recupera.")), sv, bot("Guardar esquema", guarda), abre);
    const cre = mk("p", "meta fo-cre"), izq = mk("div", "fo-izq"), pan = mk("div", "fo-pan"), av = mk("div", "fo-av"), con = mk("div", "fo-con"), sal = mk("div", "fo-sal"), err = mk("p", "fo-err"); av.setAttribute("aria-live", "polite"); err.setAttribute("role", "alert"); const ley = mk("p", "fo-ley"); izq.append(dice, vb, li, ley, acc, cre); pan.append(av, con, sal); cont.append(tabs, izq, pan);
    by("foto-err").append(err);

    // ----- estado -----
    const nid = (p) => { let i; do { i = p + num++; } while ([...D.M.nudos, ...D.M.barras, ...D.M.cargas].some((x) => x.id === i)); return i; };
    function guardaPaso() { atras.push(JSON.stringify(D.M)); if (atras.length > 80) atras.shift(); alante = []; }
    // un cambio es un paso de deshacer, salvo que lo deje todo igual. Lo que no se nota en el dibujo se confirma con `si`; si ya estaba así, con `no`
    function cambia(f, sinPanel, si, no) { const a = JSON.stringify(D.M); f(); poda(); const otro = JSON.stringify(D.M) !== a; if (otro) { atras.push(a); if (atras.length > 80) atras.shift(); alante = []; } recalcula(); if (!sinPanel) panel(); avisa(otro ? si : no); }
    let quitaAviso = 0; function avisa(t) { clearTimeout(quitaAviso); hec.textContent = t || ""; if (t) quitaAviso = setTimeout(() => { hec.textContent = ""; }, 5000); }
    function mueve(de, a) { if (!de.length) return; a.push(JSON.stringify(D.M)); D.M = JSON.parse(de.pop()); sel = {}; ini = null; recalcula(); panel(); }
    function poda() { const M = D.M, usa = new Set(M.barras.flatMap((b) => [b.de, b.a])); M.nudos = M.nudos.filter((n) => usa.has(n.id)); M.apoyos = M.apoyos.filter((a) => usa.has(a.nudo)); const bs = new Set(M.barras.map((b) => b.id)); M.cargas = M.cargas.filter((c) => (c.nudo ? usa.has(c.nudo) : bs.has(c.barra))); if ((sel.barra && !bs.has(sel.barra)) || (sel.nudo && !usa.has(sel.nudo)) || (sel.carga && !M.cargas.some((c) => c.id === sel.carga))) sel = {}; }
    function recalcula() { D.R = calcula(D.M); bA.disabled = !atras.length; bB.disabled = !alante.length; for (const b of vb.children) b.disabled = D.R.estado !== "ok"; salida(); dibuja(); }
    const luego = () => { if (!tarea) tarea = requestAnimationFrame(() => { tarea = 0; recalcula(); }); };
    const opac = () => (velo != null ? velo : tab === "esfuerzos" ? 0.62 : 0.12);
    function vista() { const W = li.clientWidth || 600, k0 = Math.min(W / D.foto.w, (innerWidth <= 980 ? Math.max(230, innerHeight * 0.46) : Math.max(300, innerHeight * 0.74)) / D.foto.h), H = Math.round(D.foto.h * k0), k = k0 * zoom; if (!cen) cen = [D.foto.w / 2, D.foto.h / 2]; const lim = (c, t, V) => (t * k <= V ? t / 2 : Math.min(Math.max(c, V / 2 / k), t - V / 2 / k)); cen = [lim(cen[0], D.foto.w, W), lim(cen[1], D.foto.h, H)]; v = { W, H, k, ox: W / 2 - cen[0] * k, oy: H / 2 - cen[1] * k }; svg.style.touchAction = zoom > 1 ? "none" : "pan-y"; zm.disabled = zoom <= 1; }
    let ext = {}, guia = null; // guia: {k: ejemplo, i: paso, r: resultado de la prueba}
    // qué significa cada color, según los esfuerzos que se ven
    function leyenda() { const on = D.R && D.R.estado === "ok" && !vb.hidden, a = '<b class="t-r">Azul</b>', r = '<b class="t-b">rojo</b>'; ley.innerHTML = !on ? "" : [ver.N && "<b>Axil.</b> " + a + ", tracción: la barra se alarga; " + r + ", compresión: se acorta.", ver.T && "<b>Cortante.</b> " + a + ", el lado izquierdo de cada trozo sube y el derecho baja; " + r + ", al revés.", ver.M && "<b>Flector.</b> " + a + ", se tracciona la cara de abajo (en un pilar, la de dentro); " + r + ", la de arriba (la de fuera). El diagrama va en el lado comprimido."].filter(Boolean).map((t) => "<span>" + t + "</span>").join(""); }
    function dibuja() { if (!D || cont.hidden) return; vista(); leyenda(); if (guia) { const q = GUIA[guia.k][guia.i]; if (!q.pr) { const M = clona(D.M); VE.forEach((n, i) => { if (i >= q.hasta) M[n] = n === "medida" ? null : []; }); rv.value = 0; pinta(svg, { M, foto: D.foto, R: q.dia ? D.R : null }, v, { modo: q.tab || "foto", sel: q.sel || {}, ver, velo: q.dia ? 0.62 : q.hasta ? 0.2 : 0 }); return; } } const P = (p) => [v.ox + p[0] * v.k, v.oy + p[1] * v.k]; rv.value = Math.round(opac() * 100); pinta(svg, D, v, { modo: tab, sel, ver, velo: opac(), inicio: ini && P(ini.p), goma: ext.goma && ini && [P(ini.p), P(ext.goma)], lupa: ext.lupa }); }
    function acerca(f, p) { zoom = Math.min(6, Math.max(1, zoom * f)); if (p) cen = p; dibuja(); }
    function ve(t) { if (guia) return sale(t); tab = t; ini = null; ext = {}; velo = null; avisa(); if (t !== "esfuerzos" && t !== "barras") sel = {}; for (const k in bt) k === t ? bt[k].setAttribute("aria-current", "step") : bt[k].removeAttribute("aria-current"); dice.textContent = DICE[t]; vb.hidden = t !== "esfuerzos"; salida(); panel(); dibuja(); }

    // ----- nudos y barras -----
    const enNudo = (p, r) => { let m = null, d = r / v.k; for (const n of D.M.nudos) { const q = dist(p, [n.x, n.y]); if (q <= d) { d = q; m = n; } } return m; };
    const aSeg = (p, a, b) => { const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2)), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return { d: dist(p, q), t, q }; };
    const xy = (id) => { const n = nudo(D.M, id); return [n.x, n.y]; };
    const enBarra = (p, r) => { let m = null, d = r / v.k; for (const b of D.M.barras) { const s = aSeg(p, xy(b.de), xy(b.a)); if (s.d <= d) { d = s.d; m = { b, ...s }; } } return m; };
    const enCarga = (s, r) => { let m = null, d = r; for (const c of D.M.cargas) if (c._z) { const q = aSeg(s, ...c._z).d; if (q <= d) { d = q; m = c; } } return m; };
    // parte una barra en el punto q: el nudo nuevo es rígido y las cargas repartidas pasan a los dos trozos
    function parte(b, q) { const M = D.M, n = { id: nid("n"), x: q[0], y: q[1] }, c = { ...clona(b), id: nid("b"), de: n.id, art: [0, b.art[1]] }; M.nudos.push(n); for (const k of M.cargas.filter((k) => k.barra === b.id)) M.cargas.push({ ...k, id: nid("c"), barra: c.id }); b.a = n.id; b.art = [b.art[0], 0]; M.barras.push(c); return n; }
    // punto tocado: un nudo cercano, un punto de una barra o un punto libre. Con `de`, casi horizontal o vertical se endereza
    function punto(p, r, de) { const n = enNudo(p, r); if (n) return { p: [n.x, n.y], n: n.id }; const b = enBarra(p, r * 0.7); if (b) return { p: b.q, b: b.b.id }; if (de) { const dx = Math.abs(p[0] - de[0]), dy = Math.abs(p[1] - de[1]); if (dy < 0.03 * dx) p = [p[0], de[1]]; else if (dx < 0.03 * dy) p = [de[0], p[1]]; } return { p }; }
    const hace = (u) => (u.n && nudo(D.M, u.n) ? u.n : u.b && D.M.barras.some((b) => b.id === u.b) ? (() => { const b = enBarra(u.p, 3); return parte(b ? b.b : D.M.barras.find((x) => x.id === u.b), u.p).id; })() : (() => { const n = { id: nid("n"), x: u.p[0], y: u.p[1] }; D.M.nudos.push(n); return n.id; })());
    function une(a, b) {
      if (dist(a.p, b.p) * v.k < 12 || (a.n && a.n === b.n)) return; cambia(() => {
        const M = D.M, i = hace(a), j = hace(b), A = xy(i), B = xy(j), L = dist(A, B);
        const paso = M.nudos.filter((n) => n.id !== i && n.id !== j).map((n) => ({ id: n.id, ...aSeg([n.x, n.y], A, B) })).filter((s) => s.d * v.k < 7 && s.t * L * v.k > 14 && (1 - s.t) * L * v.k > 14).sort((x, y) => x.t - y.t).map((s) => s.id); // si pasa por encima de otros nudos, se une a ellos
        const l = [i, ...paso, j]; for (let q = 0; q < l.length - 1; q++) if (!M.barras.some((x) => (x.de === l[q] && x.a === l[q + 1]) || (x.a === l[q] && x.de === l[q + 1]))) { const { pmat, ...x } = pred; M.barras.push({ ...clona(x), id: nid("b"), de: l[q], a: l[q + 1], art: [q ? 0 : pred.art[0], q < l.length - 2 ? 0 : pred.art[1]] }); }
      });
    }

    // ----- gestos -----
    const toques = new Map(); let gs = null;
    const loc = (e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, aFoto = (s) => [Math.min(Math.max((s[0] - v.ox) / v.k, 0), D.foto.w), Math.min(Math.max((s[1] - v.oy) / v.k, 0), D.foto.h)];
    svg.addEventListener("pointerdown", (e) => {
      if (!D || guia || (e.pointerType === "mouse" && e.button === 2)) return; const s = loc(e); toques.set(e.pointerId, s);
      if (toques.size === 2) { const [a, b] = [...toques.values()]; if (gs && gs.t === "nudo" && gs.mov) atras.length && (D.M = JSON.parse(atras.pop())); gs = { t: "dos", d: dist(a, b), z: zoom, c: aFoto([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) }; ext = {}; return; }
      const dedo = e.pointerType !== "mouse", r = dedo ? 24 : 14, p = aFoto(s), n = enNudo(p, r); gs = { t: n ? "nudo" : "fondo", n, s, p, r, dedo, mano: e.button === 1 || e.shiftKey, cen: [...cen], off: n && [n.x - p[0], n.y - p[1]] };
      if (n || !dedo || zoom > 1) { try { svg.setPointerCapture(e.pointerId); } catch (_) { /* el puntero ya no existe */ } }
    });
    svg.addEventListener("pointermove", (e) => {
      if (!D) return; const s = loc(e); if (toques.has(e.pointerId)) toques.set(e.pointerId, s);
      if (gs && gs.t === "dos") { if (toques.size < 2) return; const [a, b] = [...toques.values()]; zoom = Math.min(6, Math.max(1, (gs.z * dist(a, b)) / gs.d)); vista(); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; cen = [gs.c[0] + (v.W / 2 - m[0]) / v.k, gs.c[1] + (v.H / 2 - m[1]) / v.k]; dibuja(); return; }
      if (!gs) { if (ini && e.pointerType === "mouse") { ext.goma = punto(aFoto(s), 14, ini.p).p; dibuja(); } return; }
      if (!gs.mov && dist(s, gs.s) < (gs.dedo ? 7 : 4)) return; const p = aFoto(s);
      if (!gs.mov) { gs.mov = true; if (gs.t === "nudo") { guardaPaso(); ini = null; } else if (!gs.dedo && !gs.mano && (tab === "barras" || tab === "medida")) { gs.t = "traza"; if (!ini) ini = punto(gs.p, gs.r); } }
      if (gs.t === "nudo") {
        let q = [p[0] + gs.off[0], p[1] + gs.off[1]]; const M = D.M, n = nudo(M, gs.n.id), ve2 = M.barras.filter((b) => b.de === n.id || b.a === n.id).map((b) => xy(b.de === n.id ? b.a : b.de)); for (const w of ve2) { if (Math.abs(q[0] - w[0]) * v.k < 4) q[0] = w[0]; if (Math.abs(q[1] - w[1]) * v.k < 4) q[1] = w[1]; }
        n.x = Math.min(Math.max(q[0], 0), D.foto.w); n.y = Math.min(Math.max(q[1], 0), D.foto.h); if (gs.dedo) ext.lupa = [v.ox + n.x * v.k, v.oy + n.y * v.k]; luego();
      } else if (gs.t === "traza") { ext.goma = punto(p, gs.r, ini.p).p; dibuja(); }
      else if (zoom > 1) { cen = [gs.cen[0] - (s[0] - gs.s[0]) / v.k, gs.cen[1] - (s[1] - gs.s[1]) / v.k]; dibuja(); }
    });
    const fin = (e) => {
      toques.delete(e.pointerId); if (!gs) return; const g0 = gs; if (g0.t === "dos") { if (!toques.size) gs = null; return; } gs = null; ext.lupa = null; if (e.type === "pointercancel") { ext = {}; dibuja(); return; }
      if (g0.t === "traza") { const a = ini, b = punto(aFoto(loc(e)), g0.r, a.p); ini = null; ext = {}; acaba(a, b); dibuja(); return; }
      if (g0.mov) { if (g0.t === "nudo") recalcula(); else dibuja(); return; } toca(g0.p, g0.s, g0.r, g0.n);
    };
    svg.addEventListener("pointerup", fin); svg.addEventListener("pointercancel", fin); svg.addEventListener("pointerleave", () => { if (!gs && ext.goma) { ext.goma = null; dibuja(); } });
    svg.addEventListener("wheel", (e) => { if (!D || guia) return; if (!e.ctrlKey && !e.metaKey) { if (zoom > 1) { e.preventDefault(); cen = [cen[0] + e.deltaX / v.k, cen[1] + e.deltaY / v.k]; dibuja(); } return; } e.preventDefault(); acerca(e.deltaY < 0 ? 1.2 : 1 / 1.2, aFoto(loc(e))); }, { passive: false });
    svg.addEventListener("click", () => { if (guia) avisa(GUIA[guia.k][guia.i].pr ? "Para cambiar algo en la foto, pulsa «Cambiar este ejemplo»." : "Durante la explicación, la foto no se modifica."); });
    svg.addEventListener("keydown", (e) => {
      if (guia) return;
      if (e.key === "Escape") { ini = null; ext = {}; sel = {}; panel(); dibuja(); } else if ((e.key === "Delete" || e.key === "Backspace") && (sel.barra || sel.nudo || sel.carga)) { e.preventDefault(); borra(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? mueve(alante, atras) : mueve(atras, alante); }
      else if (sel.nudo && e.key.startsWith("Arrow")) { e.preventDefault(); const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; cambia(() => { const n = nudo(D.M, sel.nudo); n.x += d[0]; n.y += d[1]; }, true); }
    });
    function acaba(a, b) { if (tab === "medida") { if (dist(a.p, b.p) * v.k < 12) return; const m = +(dist(a.p, b.p) / escala(D.M)).toFixed(2); cambia(() => { D.M.medida = { a: a.p, b: b.p, m }; }); const i = con.querySelector("input"); if (i) { i.focus({ preventScroll: true }); i.select(); } } else une(a, b); }
    function toca(p, s, r, n) {
      if (tab === "barras" && ini && ini.n && !n) { const b = enBarra(p, r * 0.8); if (b && (b.b.de === ini.n || b.b.a === ini.n)) ini = null; } // una barra que ya sale de ese nudo: se elige
      if (tab === "medida" || (tab === "barras" && ini)) { const u = punto(p, r, ini && ini.p); if (!ini) ini = u; else { const a = ini; ini = null; ext = {}; acaba(a, u); } }
      else if (tab === "barras") { if (n) { ini = { p: [n.x, n.y], n: n.id }; sel = { nudo: n.id }; } else { const b = enBarra(p, r * 0.8); if (b) sel = { barra: b.b.id }; else { ini = { p }; sel = {}; } } panel(); }
      else if (tab === "apoyos") { const u = punto(p, r * 1.3); if (u.n || u.b) cambia(() => { const id = hace(u), M = D.M, a = M.apoyos.find((x) => x.nudo === id); if (a && a.tipo === tipoAp) M.apoyos = M.apoyos.filter((x) => x !== a); else if (a) a.tipo = tipoAp; else M.apoyos.push({ nudo: id, tipo: tipoAp }); }); else avisa("Toca un nudo o una barra."); }
      else if (tab === "cargas") {
        const w = enBarra(p, r), c = n ? null : enCarga(s, w ? Math.min(r, w.d * v.k) : r); if (c) { sel = { carga: c.id }; panel(); dibuja(); return; } const u = punto(p, r * 1.2); if (!u.n && !u.b) { sel = {}; panel(); dibuja(); avisa("Toca un nudo o una barra para poner la carga."); return; }
        if (carga.clase === "pun") cambia(() => { const x = { id: nid("c"), nudo: hace(u), kN: carga.kN, ang: 270 }; D.M.cargas.push(x); sel = { carga: x.id }; });
        else { const b = enBarra(p, r * 1.2); if (!b) avisa("Una carga repartida se pone en una barra, no en un nudo."); else cambia(() => { const x = { id: nid("c"), barra: b.b.id, kNm: qRep(), ang: REP[carga.ri] ? REP[carga.ri][2] : 270 }; D.M.cargas.push(x); sel = { carga: x.id }; }); }
      } else { if (n) sel = { nudo: n.id }; else { const b = enBarra(p, r); sel = b ? { barra: b.b.id } : {}; } panel(); salida(); }
      dibuja();
    }
    const qRep = () => (REP[carga.ri] ? REP[carga.ri][1] * carga.ancho : carga.q || 1);
    function borra() { cambia(() => { const M = D.M; if (sel.barra) M.barras = M.barras.filter((b) => b.id !== sel.barra); if (sel.nudo) M.barras = M.barras.filter((b) => b.de !== sel.nudo && b.a !== sel.nudo); if (sel.carga) M.cargas = M.cargas.filter((c) => c.id !== sel.carga); sel = {}; ini = null; }); }

    // ----- panel: controles -----
    const campo = (t, el, nota) => { const l = mk("label", "fo-c"); l.append(mk("span", null, t), el); if (nota) l.append(mk("small", null, nota)); con.append(l); return el; };
    const lista = (ops, val, f) => { const s = mk("select"); for (const [k, n] of ops) { const o = mk("option", null, n); o.value = k; s.append(o); } s.value = val; s.onchange = () => f(s.value); return s; };
    // un número: cada edición es un solo paso de deshacer
    const numero = (val, un, f, min = 0) => { const w = mk("span", "fo-num"), i = mk("input"); i.type = "number"; i.inputMode = "decimal"; i.step = "any"; i.min = min; i.value = val; let ya = false; i.oninput = () => { const x = Number(i.value); if (!(x > min) || !isFinite(x)) return; if (f.suelto) return f(x); if (!ya) { guardaPaso(); ya = true; } f(x); recalcula(); }; i.onchange = () => { ya = false; }; w.append(i, mk("span", null, un)); return w; };
    const grupo = (n, ops, val, f, c) => { const w = mk("div", "fo-g " + (c || "")); w.setAttribute("role", "group"); w.setAttribute("aria-label", n); for (const [k, t, s, ic] of ops) { const b = bot("", () => f(k)); if (ic) b.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 40 36" aria-hidden="true">${ic}</svg>`); const q = mk("span"); q.append(mk("b", null, t)); if (s) q.append(mk("small", null, s)); b.append(q); b.setAttribute("aria-pressed", String(k === val)); w.append(b); } con.append(w); return w; };
    const tit = (t) => con.append(mk("h3", null, t));
    function dirige(c) { // dirección de una carga: cuatro botones y, en las puntuales, el ángulo
      grupo("Dirección", [[270, "↓"], [90, "↑"], [0, "→"], [180, "←"]], c.ang, (k) => cambia(() => { c.ang = k; }), "fo-dir"); if (!c.nudo) return; const r = mk("input"); r.type = "range"; r.min = 0; r.max = 355; r.step = 5; r.value = c.ang; let ya = false; r.oninput = () => { if (!ya) { guardaPaso(); ya = true; } c.ang = Number(r.value); luego(); }; r.onchange = () => { ya = false; panel(); }; campo("Girar la flecha", r);
    }
    function deBarra(b, f) { // controles de una barra existente o de la próxima
      grupo("Cómo trabaja", [["barra", "Barra", "Resiste tracción, compresión y flexión"], ["cable", "Cable", "Solo resiste tracción"]], b.tipo, (k) => k !== b.tipo && f((x) => { x.tipo = k; x.per = k === "cable" ? CAB.d : MAT[x.mat].d; }), "fo-2");
      if (b.tipo !== "cable") campo("Material", lista(Object.entries(MAT).map(([k, m]) => [k, m.n]), b.mat, (k) => f((x) => { x.mat = k; if (x.per !== "otra") x.per = MAT[k].d; })));
      const cota = (k) => Object.assign((x) => { b[k] = x; }, { suelto: b === pred }), m = matDe(b); campo(b.tipo === "cable" ? "Diámetro" : "Sección", lista([...Object.keys(m.p).map((k) => [k, k]), ...(b.tipo === "cable" ? [] : [["otra", "Otra, rectangular maciza"]])], b.per, (k) => f((x) => { x.per = k; })));
      if (b.per === "otra" && b.tipo !== "cable") { campo("Ancho", numero(b.b, "cm", cota("b"))); campo("Canto", numero(b.h, "cm", cota("h")), "El lado que queda en el plano de la foto."); }
    }
    const iguales = (b) => D.M.barras.filter((x) => (x.tipo === "cable") === (b.tipo === "cable"));
    const aTodas = (b) => { const l = iguales(b), ca = b.tipo === "cable", q = ca ? l.length + " cables" : l.length + " barras", d = ca ? "de " + b.per : (MAT[b.mat].n + ", " + (b.per === "otra" ? nf(b.b) + " × " + nf(b.h) + " cm" : b.per)); return bot(ca ? "Dar este diámetro a todos los cables" : "Dar este material y esta sección a todas", () => cambia(() => { for (const x of l) Object.assign(x, { mat: b.mat, per: b.per, b: b.b, h: b.h }); }, false, "Cambiado en " + q + ": " + d + ".", "Ya estaba así en " + q + ": " + d + ".")); };
    function panel() {
      if (guia) return; con.replaceChildren(); if (!D) return; const M = D.M, b = sel.barra && M.barras.find((x) => x.id === sel.barra), n = sel.nudo && nudo(M, sel.nudo), c = sel.carga && M.cargas.find((x) => x.id === sel.carga);
      const quita = (t) => con.append(bot(t, borra, "alt fo-q"));
      if (b && (tab === "barras" || tab === "esfuerzos")) {
        tit(b.tipo === "cable" ? "Este cable" : "Esta barra"); deBarra(b, (f) => cambia(() => { f(b); Object.assign(pred, { tipo: b.tipo, mat: b.mat, per: b.per, b: b.b, h: b.h }); }, false, "Cambiado en esta barra."));
        if (b.tipo !== "cable") { const op = [["0", "Rígida"], ["1", "Articulada"]], [p, q] = [xy(b.de), xy(b.a)], hor = Math.abs(p[0] - q[0]) > Math.abs(p[1] - q[1]), pr = hor ? p[0] < q[0] : p[1] < q[1], nom = hor ? ["Unión izquierda", "Unión derecha"] : ["Unión de arriba", "Unión de abajo"]; for (const i of pr ? [0, 1] : [1, 0]) campo(nom[(i === 0) === pr ? 0 : 1], lista(op, String(b.art[i] ? 1 : 0), (k) => cambia(() => { b.art[i] = Number(k); }, false, k === "1" ? "Unión articulada." : "Unión rígida."))); }
        const w = mk("div", "fo-bs"); if (iguales(b).length > 1) w.append(aTodas(b)); w.append(bot("Añadir un nudo en medio", () => cambia(() => { const p = xy(b.de), q = xy(b.a); sel = { nudo: parte(b, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]).id }; }))); con.append(w); quita("Borrar"); return;
      }
      if (n && (tab === "barras" || tab === "esfuerzos")) {
        tit("Este nudo"); const ex = M.barras.filter((x) => x.tipo !== "cable" && (x.de === n.id || x.a === n.id)).map((x) => [x, x.de === n.id ? 0 : 1]), art = ex.length && ex.every(([x, i]) => x.art[i]);
        if (ex.length > 1) grupo("Unión del nudo", [[false, "Rígido", "Las barras no giran entre sí"], [true, "Articulado", "Cada barra puede girar"]], !!art, (k) => cambia(() => { ini = null; for (const [x, i] of ex) x.art[i] = k ? 1 : 0; }, false, k ? "Nudo articulado." : "Nudo rígido.", k ? "Ya era articulado." : "Ya era rígido."), "fo-2");
        if (ini && tab === "barras") con.append(mk("p", "meta", "Toca otro punto para trazar una barra desde aquí."), bot("No trazar ninguna", () => { ini = null; ext = {}; panel(); dibuja(); }, "alt fo-q")); quita("Borrar el nudo y sus barras"); return;
      }
      if (tab === "barras") {
        tit(M.barras.length ? "Barra nueva" : "Primera barra"); con.append(mk("p", "meta", M.barras.length ? "Esto se aplica a la próxima barra que traces. Para cambiar una ya dibujada, tócala en la foto." : "Elige cómo es y toca sus dos extremos en la foto. Se puede cambiar después.")); deBarra(pred, (f) => { f(pred); panel(); }); if (iguales(pred).length > 1) { const w = mk("div", "fo-bs"); w.append(aTodas(pred)); con.append(w); }
        if (M.barras.length > 1) { const w = mk("div", "fo-bs"), pon = (k) => () => cambia(() => { pred.art = [k, k]; for (const x of M.barras) x.art = [k, k]; }, false, k ? "Todas las uniones son articuladas." : "Todas las uniones son rígidas.", k ? "Ya eran todas articuladas." : "Ya eran todas rígidas."); w.append(bot("Articular todas las uniones", pon(1)), bot("Hacer rígidas todas", pon(0))); con.append(mk("p", "meta", "En una celosía, las barras se suelen considerar articuladas. En un pórtico soldado o de hormigón, rígidas."), w); }
      } else if (tab === "apoyos") { grupo("Tipo de apoyo", APO, tipoAp, (k) => { tipoAp = k; panel(); avisa(M.barras.length ? "Ahora toca el nudo donde va el apoyo." : ""); }, "fo-ap");
        if (M.apoyos.length) { tit("Apoyos puestos"); M.apoyos.forEach((a, i) => campo("Apoyo " + (i + 1), lista([...APO.map(([k, t]) => [k, t]), ["", "Quitar"]], a.tipo, (k) => cambia(() => { if (k) a.tipo = k; else M.apoyos = M.apoyos.filter((x) => x !== a); })))); } }
      else if (tab === "cargas") {
        if (c) {
          tit(c.nudo ? "Esta carga puntual" : "Esta carga repartida"); if (c.nudo) campo("Valor", numero(c.kN, "kN", (x) => { c.kN = x; }), "100 kg pesan aproximadamente 1 kN."); else campo("Valor", numero(+c.kNm.toFixed(3), "kN/m", (x) => { c.kNm = x; }), "En cada metro de barra."); dirige(c);
          if (!c.nudo && M.barras.length > 1) { const w = mk("div", "fo-bs"); w.append(bot("Ponerla en toda la línea", () => cambia(() => { const l = linea(c.barra); for (const id of l) if (!M.cargas.some((x) => x.barra === id && x.ang === c.ang)) M.cargas.push({ id: nid("c"), barra: id, kNm: c.kNm, ang: c.ang }); }, false, "La carga ocupa toda la línea.", "Ya ocupaba toda la línea."))); if (linea(c.barra).length > 1) con.append(w); }
          quita("Borrar la carga"); con.append(bot("Añadir otra", () => { sel = {}; panel(); dibuja(); }, "alt fo-q")); return;
        }
        grupo("Clase de carga", [["pun", "Puntual", "En un punto"], ["rep", "Repartida", "A lo largo de una barra"]], carga.clase, (k) => { carga.clase = k; panel(); }, "fo-2");
        con.append(mk("p", "meta", M.cargas.length ? "Elige la carga nueva y toca dónde actúa. Para cambiar o borrar una ya puesta, toca su flecha." : "Elige la carga y toca dónde actúa.")); if (carga.clase === "pun") { campo("Qué es", lista([...PUN.map(([t], i) => [i, t]), [-1, "Otro valor"]], carga.pi, (k) => { carga.pi = Number(k); if (PUN[k]) carga.kN = PUN[k][1]; panel(); })); const i = mk("input"); i.type = "number"; i.step = "any"; i.min = 0; i.value = carga.kN; i.inputMode = "decimal"; i.oninput = () => { if (Number(i.value) > 0) { carga.kN = Number(i.value); const k = PUN.findIndex((q) => q[1] === carga.kN); carga.pi = k; con.querySelector("select").value = k; } }; const w = mk("span", "fo-num"); w.append(i, mk("span", null, "kN")); campo("Valor", w, "100 kg pesan aproximadamente 1 kN."); }
        else {
          campo("Qué es", lista([...REP.map(([t, q], i) => [i, t + " (" + nf(q) + " kN/m²)"]), [-1, "Otro valor"]], carga.ri, (k) => { carga.ri = Number(k); panel(); })); const i = mk("input"), w = mk("span", "fo-num"); i.type = "number"; i.step = "any"; i.min = 0; i.inputMode = "decimal"; const out = mk("p", "fo-q1");
          if (REP[carga.ri]) { const di = () => { out.textContent = nf(REP[carga.ri][1]) + " kN/m² × " + nf(carga.ancho) + " m = " + nf(qRep()) + " kN en cada metro de barra"; }; i.value = carga.ancho; i.oninput = () => { if (Number(i.value) > 0) { carga.ancho = Number(i.value); di(); } }; w.append(i, mk("span", null, "m")); campo("Ancho que recoge la barra", w, "La separación hasta la barra paralela siguiente."); di(); con.append(out); }
          else { i.value = carga.q || 1; i.oninput = () => { if (Number(i.value) > 0) carga.q = Number(i.value); }; w.append(i, mk("span", null, "kN/m")); campo("Valor", w); }
        }
        const p = mk("label", "fo-chk"), k = mk("input"); k.type = "checkbox"; k.checked = M.peso; k.onchange = () => cambia(() => { M.peso = k.checked; }, true, k.checked ? "El peso propio se suma a las cargas." : "El peso propio no se cuenta."); p.append(k, document.createTextNode("Contar también el peso propio de las barras")); con.append(p);
      } else if (tab === "medida") { if (M.medida) campo("Distancia real", numero(M.medida.m, "m", (x) => { M.medida.m = x; })); }
    }
    // barras seguidas y alineadas con una dada (una viga partida por nudos)
    function linea(id) { const M = D.M, l = [id], dir = (b) => { const p = xy(b.de), q = xy(b.a), L = dist(p, q) || 1; return [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; }, d0 = dir(M.barras.find((b) => b.id === id)); for (let i = 0; i < l.length; i++) { const b = M.barras.find((x) => x.id === l[i]); for (const x of M.barras) if (!l.includes(x.id) && x.tipo !== "cable" && [x.de, x.a].some((n) => n === b.de || n === b.a)) { const e = dir(x); if (Math.abs(e[0] * d0[1] - e[1] * d0[0]) < 0.09) l.push(x.id); } } return l; }

    // ----- panel: avisos y resultados -----
    const irA = (t, k) => bot(t, () => ve(k), "alt");
    function salida() {
      if (guia) return; av.replaceChildren(); sal.replaceChildren(); if (!D) return; const { M, R } = D, di = (t, x, b, c) => { const d = mk("div", "fo-a " + (c || "")), p = mk("p"); if (t) p.append(mk("b", null, t + " ")); p.append(document.createTextNode(x)); d.append(p); if (b) d.append(b); av.append(d); }; for (const k in bt) bt[k].classList.toggle("ok", { barras: M.barras.length, apoyos: M.apoyos.length, cargas: M.cargas.length, medida: conMedida(M), esfuerzos: 0 }[k] > 0);
      if (R.estado === "barras") { if (tab !== "barras") di("No hay barras.", "Lo primero es marcarlas sobre la foto.", irA("Marcar las barras", "barras")); return; }
      if (R.estado === "apoyos") { if (tab !== "apoyos") di("Faltan los apoyos.", "Sin ellos, nada impide que la estructura se mueva.", irA("Poner los apoyos", "apoyos")); }
      else if (R.estado === "mueve") di("No está en equilibrio estable.", (R.cable ? "Algún cable queda comprimido, y un cable no resiste compresión. Sin él, la estructura se movería" : "La estructura se movería") + (R.mec.u ? ", como indican las líneas de trazos. " : ". ") + "Prueba a añadir un apoyo o una diagonal, a empotrar un apoyo o a hacer rígida una unión.", null, "mal");
      if (R.estado !== "ok") return;
      if (R.casi) di("Es casi un mecanismo.", "Las barras apenas impiden que se mueva, como indican las líneas de trazos, y salen esfuerzos enormes que no son reales. Suele faltar una diagonal: comprueba que todos los huecos quedan divididos en triángulos.", null, "mal");
      else if (R.blanda) di("Se deforma mucho.", "Algún nudo se movería " + (R.mov >= 1 ? nf(R.mov, 1) + " m" : nf(R.mov * 100, 0) + " cm") + ". El cálculo supone deformaciones pequeñas, así que estos valores son poco fiables. Prueba con secciones mayores o con una diagonal.");
      if (R.falla.length) { const e = R.falla.find((x) => x.id === sel.barra) || R.falla[0], q = e.uso, ca = e.b.tipo === "cable", el = ca ? "El cable" : "La barra", h = haria(e.b, e.pts, e.L), mp = (v) => cifra(Math.abs(v)) + " MPa", ot = R.falla.length - 1;
        const t = q.por === "pandeo" ? el + " señalada pandearía: se doblaría de lado. Está comprimida con " + fF(q.sig) + " y pandea con " + fF(q.max) + "." : ca ? "El cable señalado se rompería. Tendría " + mp(q.sig) + " y se rompe con " + mp(q.max) + "." : e.b.mat === "hormigon" ? "La barra señalada se rompería " + (q.sig > 0 ? "a tracción. Tendría " + mp(q.sig) + ", y el hormigón sin armar solo resiste " : "a compresión. Tendría " + mp(q.sig) + " y resiste ") + mp(q.max) + "." : e.b.mat === "madera" ? "La barra señalada se rompería. Tendría " + mp(q.sig) + " y esta madera resiste unos " + mp(q.max) + "." : "La barra señalada se deformaría sin recuperarse, y podría romperse. Tendría " + mp(q.sig) + " y su límite elástico es de " + mp(q.max) + ".";
        di("No aguanta.", t + " Es " + (q.u < 1.95 ? "un " + nf((q.u - 1) * 100, 0) + " % más de lo que resiste." : nf(q.u, q.u < 10 ? 1 : 0) + " veces lo que resiste.") + (h ? " Con esas fuerzas haría falta, para tener algo de margen, «" + h + "»." : e.b.mat === "hormigon" && !ca && q.sig > 0 ? " Haría falta armarlo con barras de acero, o usar otro material." : " Ninguna sección de la lista resiste esas fuerzas.") + (ot ? (ot === 1 ? " Hay otra barra que tampoco aguanta." : " Hay otras " + ot + " que tampoco aguantan.") : ""), sel.barra === e.id ? null : bot(ca ? "Ver el cable" : "Ver la barra", () => { sel = { barra: e.id }; if (tab !== "barras") ve("esfuerzos"); panel(); salida(); dibuja(); }), "mal"); }
      else if (!R.casi) { const e = R.res.els.reduce((a, x) => (x.uso.u > a.uso.u ? x : a)); if (e.uso.u > 0.67) di("Aguanta, pero con poco margen.", (e.b.tipo === "cable" ? "Un cable" : "Una barra") + " está al " + nf(e.uso.u * 100, 0) + " % de lo que resiste. En un proyecto se deja más margen.", sel.barra === e.id ? null : bot(e.b.tipo === "cable" ? "Ver el cable" : "Ver la barra", () => { sel = { barra: e.id }; if (tab !== "barras") ve("esfuerzos"); panel(); salida(); dibuja(); })); }
      if (!conMedida(M) && tab !== "medida") di("Falta una medida real.", "De momento se supone que la barra más larga mide 5 m.", irA("Poner una medida", "medida"));
      if (!M.cargas.length && tab !== "cargas") di("No hay cargas.", M.peso ? "Solo se cuenta el peso propio." : "Todos los esfuerzos son nulos.", irA("Añadir cargas", "cargas"));
      if (R.fuera.size) di("", R.fuera.size === 1 ? "Un cable no trabaja con estas cargas: quedaría comprimido. Está dibujado con puntos." : R.fuera.size + " cables no trabajan con estas cargas: quedarían comprimidos. Están dibujados con puntos.");
      if (tab !== "esfuerzos") { const b = irA("Ver los esfuerzos", "esfuerzos"); b.className = ""; sal.append(b); return; }
      const T = (t, l) => { const w = mk("table", "fo-t"), h = mk("caption", null, t), tb = mk("tbody"); for (const [a, x] of l) { const r = mk("tr"), th = mk("th"); if (a.href) { const k = mk("a", null, a.t); k.href = a.href; th.append(k); } else th.textContent = a; th.scope = "row"; const td = mk("td"); td.append(x); r.append(th, td); tb.append(r); } w.append(h, tb); return w; };
      const e = sel.barra && R.res.els.find((x) => x.id === sel.barra), si = (v, f) => (Math.abs(v) < 0.005 ? "0" : sg(v, f));
      if (e) sal.append(T("Valores máximos en " + (e.truss ? "este cable" : "esta barra"), [["Longitud", nf(e.L) + " m"], [{ t: "Axil", href: "#axil" }, si(e.Nmax, fF) + (Math.abs(e.Nmax) < 0.005 ? "" : e.Nmax > 0 ? ", tracción" : ", compresión")], ...(e.truss ? [] : [[{ t: "Cortante", href: "#cortante" }, si(e.Tmax, fF)], [{ t: "Flector", href: "#flector" }, si(e.Mmax, fM)]]), ["Tensión máxima", si(e.sig, (v) => cifra(v) + " MPa")], [e.uso.por === "pandeo" ? "Pandea con" : "Resiste", e.uso.por === "pandeo" ? fF(e.uso.max) : cifra(e.uso.max) + " MPa"], ["Aprovechamiento", nf(e.uso.u * 100, e.uso.u < 0.1 ? 1 : 0) + " %" + (e.uso.u > 1 ? ", no aguanta" : "")]]));
      const mx = (f) => R.res.els.reduce((a, x) => (f(x) > f(a) ? x : a)), ir = (x, t) => bot(t, () => { sel = { barra: x.id }; panel(); salida(); dibuja(); avisa("Es la barra resaltada en amarillo."); }, "fo-ir"), l = [], tr = mx((x) => x.Nmax), co = mx((x) => -x.Nmax), fl = mx((x) => Math.abs(x.Mmax)), te = mx((x) => Math.abs(x.sig));
      if (tr.Nmax > 0.005) l.push(["Mayor tracción", ir(tr, sg(tr.Nmax, fF))]); if (co.Nmax < -0.005) l.push(["Mayor compresión", ir(co, sg(co.Nmax, fF))]); if (Math.abs(fl.Mmax) > 0.005) l.push(["Mayor flector", ir(fl, sg(fl.Mmax, fM))]); if (Math.abs(te.sig) > 0.005) l.push(["Mayor tensión", ir(te, sg(te.sig, (v) => cifra(v) + " MPa"))]); if (l.length) sal.append(T("En toda la estructura (toca un valor para ver dónde)", l));
      const fx = (v) => (Math.abs(v) < 0.005 ? "0" : fF(Math.abs(v)) + (v > 0 ? "\u00a0→" : "\u00a0←")), fy = (v) => (Math.abs(v) < 0.005 ? "0" : fF(Math.abs(v)) + (v > 0 ? "\u00a0↑" : "\u00a0↓")), hh = R.reac.some((r) => Math.abs(r.Rx) > 0.005) || Math.abs(R.Fx) > 0.005, w = mk("table", "fo-t fo-r" + (R.reac.some((r) => r.tipo === "empotrado") ? " m" : "")), th = mk("thead"), h = mk("tr"), tb = mk("tbody"), emp = R.reac.some((r) => r.tipo === "empotrado"); w.append(mk("caption", null, "Equilibrio: los apoyos compensan las cargas")); for (const x of ["", "Vertical", ...(hh ? ["Horizontal"] : []), ...(emp ? ["Momento"] : [])]) h.append(mk("th", null, x)); th.append(h); const fila = (a, y, x, c, z) => { const r = mk("tr", c), t = mk("th", null, a); t.scope = "row"; r.append(t, mk("td", null, fy(y))); if (hh) r.append(mk("td", null, fx(x))); if (emp) r.append(mk("td", null, z == null ? "" : Math.abs(z) < 0.005 ? "0" : fM(Math.abs(z)) + (z > 0 ? "\u00a0↺" : "\u00a0↻"))); tb.append(r); };
      R.reac.forEach((r, i) => fila("Apoyo " + (i + 1), r.Ry, r.Rx, null, r.tipo === "empotrado" ? r.Mz : 0)); fila("Cargas", R.Fy, R.Fx, "suma"); w.append(th, tb); sal.append(w);
      const np = mk("p", "meta", "El cálculo es plano: todas las barras y las cargas están en el plano de la foto. No incluye la "), at = mk("a", null, "torsión"); at.href = "#torsor"; np.append(at, ", que aparece cuando una carga queda fuera de ese plano."); sal.append(np, mk("p", "meta", "Lo que resiste cada material es el valor de una calidad corriente, sin coeficientes de seguridad: acero S275, madera C24, hormigón HA-25 sin armar, aluminio 6063-T6 y cable de 1770 MPa. El pandeo se mira solo en el plano de la foto, con los extremos de cada barra articulados."), mk("p", "meta", "Es un cálculo aproximado, para aprender. No sirve para decidir si una estructura es segura."));
    }

    // ----- recorrido explicado de un ejemplo -----
    const gc = mk("div", "fo-guia"), gn = mk("div", "fo-gn"), ga = bot("Anterior", () => paso(guia.i - 1)), gs2 = bot("Siguiente", () => paso(guia.i + 1), ""), gk = mk("span"), gt = mk("div", "fo-gt"), gx = bot("Saltar la explicación", () => sale("esfuerzos"), "fo-gx"); gn.append(ga, gk, gs2); gc.append(gn, gt, gx); gt.setAttribute("aria-live", "polite");
    let ult = null; const reabre = bot("Volver a la explicación", () => { const k = D.foto.ej; if (cambiado(k)) guardaPaso(); D.M = clona(EJ[k].M); empieza(k, ult && ult.k === k ? ult.i : 0); avisa(atras.length ? "Ejemplo original. Tus cambios se recuperan al salir, con «Deshacer»." : ""); });
    const limpio = (M) => JSON.stringify({ ...M, cargas: M.cargas.map(({ _z, ...c }) => c) }), cambiado = (k) => limpio(D.M) !== limpio(EJ[k].M);
    acc.append(reabre);
    function sale(t) { const k = guia.k; ult = { k, i: guia.i }; guia = null; if (cambiado(k)) { atras.push(JSON.stringify(EJ[k].M)); alante = []; } cont.classList.remove("guia"); con.replaceChildren(); sel = {}; const q = GUIA[k].at(-1); pon(typeof q.dia === "string" ? q.dia : "N"); recalcula(); ve(t); }
    function paso(i) {
      const l = GUIA[guia.k], q = l[i], b = (r, h) => { if (!h) return; const p = mk("p"); if (r) p.append(mk("b", null, r + " ")); p.insertAdjacentHTML("beforeend", typeof h === "function" ? h(v2) : h); gt.append(p); }; if (l[guia.i].pr && i !== guia.i) D.M = clona(EJ[guia.k].M); guia.i = i; guia.r = null; recalcula(); avisa();
      const v2 = (id, k) => { const e = D.R.res.els.find((x) => x.id === id); return k === "N" ? sg(e.Nmax, fF) : sg(e.Mmax, fM); };
      tab = q.tab || "barras"; sel = {}; ini = null; ext = {}; velo = null; zoom = 1; cen = null; for (const k in bt) k === q.tab ? bt[k].setAttribute("aria-current", "step") : bt[k].removeAttribute("aria-current"); for (const k in bt) bt[k].classList.toggle("ok", ["barras", "apoyos", "medida", "cargas"].includes(k) && q.hasta >= { barras: 2, apoyos: 3, medida: 4, cargas: 5 }[k]);
      if (q.dia) pon(typeof q.dia === "string" ? q.dia : "N"); vb.hidden = !q.dia; ga.disabled = !i; gs2.hidden = i === l.length - 1; gk.textContent = "Paso " + (i + 1) + " de " + l.length; gx.hidden = !!q.pr; gt.replaceChildren(mk("h3", null, q.t));
      b("Qué se hace.", q.web); b(q.web ? "En este caso." : "", q.por); b("", q.mas); b("", q.fin);
      if (q.pr) {
        const w = mk("div", "fo-gp"), o = mk("p", "fo-go"), bs = q.pr.map(([t, f, r]) => bot(t, (e) => { const M = clona(EJ[guia.k].M); f(M); D.M = M; sel = {}; recalcula(); o.textContent = r; e.currentTarget.after(o); bs.forEach((x) => x.setAttribute("aria-pressed", String(x === e.currentTarget))); vu.hidden = false; })), vu = bot("Volver al ejemplo original", () => { D.M = clona(EJ[guia.k].M); recalcula(); o.textContent = ""; bs.forEach((x) => x.setAttribute("aria-pressed", "false")); vu.hidden = true; }, "fo-gx"); vu.hidden = true; w.append(...bs); gt.append(w, o, vu);
        const c = mk("div", "fo-bs"); c.append(bot("Subir una foto mía", () => inp.click(), ""), bot("Cambiar este ejemplo", () => sale("barras"))); gt.append(mk("p", null, "También puedes cambiar las barras, los apoyos o las cargas, o empezar con tu propia foto."), c);
      }
      dibuja();
    }
    function empieza(k, i = 0) { guia = { k, i, r: null }; cont.classList.add("guia"); av.replaceChildren(); sal.replaceChildren(); con.replaceChildren(gc); paso(i); }

    // ----- fotos y archivos -----
    const mal = (t) => { err.textContent = t; if (t) err.scrollIntoView({ block: "nearest" }); };
    function abreFoto(foto, M, t, cred, nota) {
      guia = null; cont.classList.remove("guia"); reabre.hidden = !foto.ej;
      D = { foto, M: M || vacio(), R: null }; { const b = D.M.barras.find((x) => x.tipo !== "cable"); Object.assign(pred, b ? { tipo: "barra", mat: b.mat, per: b.per, b: b.b, h: b.h, art: [...b.art] } : { tipo: "barra", mat: "acero", per: "IPE 200", b: 10, h: 20, art: [0, 0] }); } // la barra nueva empieza siendo como las que ya hay
      atras = []; alante = []; sel = {}; ini = null; zoom = 1; cen = null; velo = null; mal(""); cont.hidden = false; sec.classList.add("on"); cre.replaceChildren(); if (nota) cre.append(document.createTextNode(nota + " ")); if (cred) { const a = mk("a", null, cred[0]); a.href = cred[1]; const li2 = mk("a", null, "CC BY 2.0"); li2.href = "https://creativecommons.org/licenses/by/2.0/deed.es"; for (const x of [a, li2]) { x.target = "_blank"; x.rel = "noopener"; } cre.append("Foto: ", a, ", ", li2, "."); }
      D.R = calcula(D.M); bA.disabled = bB.disabled = true; ve(t); cont.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "instant" : "smooth" });
    }
    const pon = (l) => { [...vb.children].forEach((b, i) => { const k = "NTM"[i]; ver[k] = l.includes(k); b.setAttribute("aria-pressed", String(ver[k])); }); };
    const ejemplo = (k) => { const e = EJ[k]; pon(e.ver); abreFoto({ src: e.src, w: e.w, h: e.h, ej: k }, clona(e.M), "esfuerzos", e.de, e.nota); empieza(k); };
    function deArchivo(f) {
      if (!f) return; if (/\.json$/i.test(f.name) || f.type === "application/json") return deJson(f); mal(""); const u = URL.createObjectURL(f), i = new Image();
      i.onload = () => { const s = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)), w = Math.round(i.naturalWidth * s), h = Math.round(i.naturalHeight * s); URL.revokeObjectURL(u); if (!w || !h) return mal("Esta imagen no se puede leer."); const c = mk("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(i, 0, 0, w, h); abreFoto({ src: c.toDataURL("image/jpeg", 0.86), w, h }, null, "barras"); };
      i.onerror = () => { URL.revokeObjectURL(u); mal("Este archivo no se puede abrir como imagen. Prueba con una foto en JPG o PNG."); }; i.src = u;
    }
    function guarda() {
      const { M, foto } = D, m = clona(M); m.cargas.forEach((c) => delete c._z); const t = JSON.stringify({ formato: "por-que-no-se-cae/esquema", version: 1, foto: foto.ej ? { ejemplo: foto.ej } : { ancho: foto.w, alto: foto.h, datos: foto.src }, esquema: m }, null, 1), a = mk("a"), u = URL.createObjectURL(new Blob([t], { type: "application/json" })); a.href = u; a.download = "esquema.json"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    }
    async function deJson(f) { try { const o = JSON.parse(await f.text()), M = limpia(o); if (o.foto.ejemplo) { const e = EJ[o.foto.ejemplo]; abreFoto({ src: e.src, w: e.w, h: e.h, ej: o.foto.ejemplo }, M, "esfuerzos", e.de); } else abreFoto({ src: o.foto.datos, w: o.foto.ancho, h: o.foto.alto }, M, "esfuerzos"); } catch (_) { mal("Este archivo no es un esquema guardado con esta web."); } }

    // ----- arranque -----
    const inp = by("foto-in"); inp.onchange = () => { deArchivo(inp.files[0]); inp.value = ""; }; document.querySelectorAll("[data-ej]").forEach((b) => { b.onclick = () => ejemplo(b.dataset.ej); });
    sec.addEventListener("dragover", (e) => { if ([...(e.dataTransfer.types || [])].includes("Files")) { e.preventDefault(); sec.classList.add("cae"); } }); sec.addEventListener("dragleave", (e) => { if (!sec.contains(e.relatedTarget)) sec.classList.remove("cae"); }); sec.addEventListener("drop", (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); sec.classList.remove("cae"); deArchivo(e.dataTransfer.files[0]); });
    addEventListener("paste", (e) => { if (!sec.offsetParent) return; const f = [...(e.clipboardData ? e.clipboardData.files : [])].find((x) => x.type.startsWith("image/")); if (f) deArchivo(f); });
    new ResizeObserver(() => requestAnimationFrame(dibuja)).observe(li);
    // muestra de la entrada: el ejemplo del puente, ya calculado
    const pv = by("foto-pv"); if (pv) { const e = EJ.puente, M = clona(e.M), d = { foto: e, M, R: calcula(M) }; M.cargas = []; const p = () => { const W = pv.clientWidth; if (!W) return; const y0 = 20, y1 = 420, k = W / e.w; pinta(pv, d, { W, H: Math.round((y1 - y0) * k), k, ox: 0, oy: -y0 * k }, { modo: "esfuerzos", ver: { N: true }, velo: 0.55, fijo: true }); }; new ResizeObserver(() => requestAnimationFrame(p)).observe(pv); p(); }
    window.Foto.estado = () => D; window.Foto.abre = abreFoto;
  }
  // Lee un esquema de fuera quedándose solo con lo que se conoce y con números válidos
  function limpia(o) {
    const fi = (x) => { x = Number(x); if (!isFinite(x)) throw 0; return x; }, po = (x) => { x = fi(x); if (!(x > 0)) throw 0; return x; }, f = o.foto, e = o.esquema; if (o.formato !== "por-que-no-se-cae/esquema") throw 0;
    if (f.ejemplo) { if (!Object.hasOwn(EJ, f.ejemplo)) throw 0; } else { f.ancho = po(f.ancho); f.alto = po(f.alto); if (!/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(f.datos)) throw 0; }
    const id = (x) => String(x).slice(0, 40), ns = e.nudos.map((n) => ({ id: id(n.id), x: fi(n.x), y: fi(n.y) })), hay = new Set(ns.map((n) => n.id)), nu = (x) => { x = id(x); if (!hay.has(x)) throw 0; return x; };
    const bs = e.barras.map((b) => { const c = b.tipo === "cable", mat = Object.hasOwn(MAT, b.mat) ? b.mat : "acero", m = c ? CAB : MAT[mat]; if (nu(b.de) === nu(b.a)) throw 0; return { id: id(b.id), de: nu(b.de), a: nu(b.a), tipo: c ? "cable" : "barra", mat, per: Object.hasOwn(m.p, b.per) || (b.per === "otra" && !c) ? b.per : m.d, b: po(b.b || 10), h: po(b.h || 20), art: [b.art && b.art[0] ? 1 : 0, b.art && b.art[1] ? 1 : 0] }; }), hb = new Set(bs.map((b) => b.id)); if (hay.size !== ns.length || hb.size !== bs.length || ns.length > 400) throw 0;
    return { nudos: ns, barras: bs, apoyos: (e.apoyos || []).map((a) => ({ nudo: nu(a.nudo), tipo: APO.some((x) => x[0] === a.tipo) ? a.tipo : "articulado" })), cargas: (e.cargas || []).map((c) => { if (c.nudo) return { id: id(c.id), nudo: nu(c.nudo), kN: fi(c.kN), ang: fi(c.ang) }; if (!hb.has(id(c.barra))) throw 0; return { id: id(c.id), barra: id(c.barra), kNm: fi(c.kNm), ang: fi(c.ang) }; }), medida: e.medida ? { a: e.medida.a.slice(0, 2).map(fi), b: e.medida.b.slice(0, 2).map(fi), m: po(e.medida.m) } : null, peso: e.peso !== false };
  }
  window.Foto = { crea, calcula, limpia, EJ, seccion };
})();
