// Sección fisurada del pilar de hormigón de la nave: 50 × 50 cm, 8 barras de 25 mm, hormigón HA-30 y acero B 500.
// Las secciones planas siguen planas. El hormigón sigue la curva parábola-rectángulo del Eurocódigo 2 a compresión y nada a tracción; el acero, una recta hasta 500 MPa. Sin coeficientes de seguridad.
// Ejes: y, hacia la izquierda del pórtico; z, a lo largo de la nave. Compresión positiva. Unidades: mm, N y MPa. mz comprime el lado +y; my, el lado +z.
window.SeccionHA = (() => {
  "use strict";
  const B = 500, REC = 60, FCK = 30, FY = 500, ES = 2e5, FCT = 2.9, NC = 50, a = B / 2 - REC, AS = Math.PI * 12.5 ** 2, BAR = [[a, a], [a, 0], [a, -a], [0, a], [0, -a], [-a, a], [-a, 0], [-a, -a]], c = Array.from({ length: NC }, (_, i) => ((i + 0.5) * B) / NC - B / 2), dA = (B / NC) ** 2;
  const horm = (e) => (e <= 0 ? [0, 0] : e < 0.002 ? [FCK * (1 - (1 - e / 0.002) ** 2), ((2 * FCK) / 0.002) * (1 - e / 0.002)] : [FCK, 0]), acero = (e) => (Math.abs(e) * ES < FY ? [e * ES, ES] : [Math.sign(e) * FY, ES * 1e-4]);
  function suma(p) { // esfuerzos y su derivada para la deformación p[0] + p[1]·y + p[2]·z
    const F = [0, 0, 0], K = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], pon = (y, z, s, t, A) => { const v = [1, y, z]; for (let i = 0; i < 3; i++) { F[i] += s * A * v[i]; for (let j = 0; j < 3; j++) K[i][j] += t * A * v[i] * v[j]; } };
    for (const y of c) for (const z of c) { const [s, t] = horm(p[0] + p[1] * y + p[2] * z); if (s) pon(y, z, s, t, dA); } for (const [y, z] of BAR) { const e = p[0] + p[1] * y + p[2] * z, [s, t] = acero(e), h = horm(e); pon(y, z, s - h[0], t - h[1], AS); } return { F, K };
  }
  function lineal(K, b) { const m = K.map((r, i) => [...r, b[i]]); for (let i = 0; i < 3; i++) { let k = i; for (let r = i + 1; r < 3; r++) if (Math.abs(m[r][i]) > Math.abs(m[k][i])) k = r; [m[i], m[k]] = [m[k], m[i]]; for (let r = i + 1; r < 3; r++) { const f = m[r][i] / m[i][i]; for (let q = i; q < 4; q++) m[r][q] -= f * m[i][q]; } } const x = [0, 0, 0]; for (let i = 2; i >= 0; i--) x[i] = (m[i][3] - m[i].slice(i + 1, 3).reduce((s, v, j) => s + v * x[i + 1 + j], 0)) / m[i][i]; return x; }
  // N en kN (compresión positiva), mz y my en kN·m
  function calc(N, mz, my) {
    const EC = 33e3, n = ES / EC, A = B * B + 8 * (n - 1) * AS, I = B ** 4 / 12 + 6 * (n - 1) * AS * a * a, R = [N * 1e3, mz * 1e6, my * 1e6], p0 = [R[0] / A / EC, R[1] / I / EC, R[2] / I / EC], ft = -(R[0] / A - ((Math.abs(R[1]) + Math.abs(R[2])) * B) / 2 / I), barras = (p, s) => BAR.map(([y, z]) => ({ y, z, s: s(p[0] + p[1] * y + p[2] * z) }));
    if (ft <= FCT) return { fis: false, ok: true, p: p0, ft, sc: (e) => e * EC, max: EC * (p0[0] + ((Math.abs(p0[1]) + Math.abs(p0[2])) * B) / 2), barras: barras(p0, (e) => e * ES), x: prof(p0) };
    const esc = [B * B * FCK, B ** 3 * FCK * 0.1, B ** 3 * FCK * 0.1], err = (F) => Math.hypot(...F.map((v, i) => (v - R[i]) / esc[i])); let p = p0.slice(), q = suma(p), e = err(q.F); for (let k = 0; k < 80 && e > 1e-7; k++) { const d = lineal(q.K, R.map((v, i) => v - q.F[i])); let u = 1, r, s, g; do { r = p.map((v, i) => v + u * d[i]); s = suma(r); g = err(s.F); u /= 2; } while (!(g < e) && u > 1e-4); if (!(g < e)) break; p = r; q = s; e = g; }
    return { fis: true, ok: e < 1e-4, p, ft, F: q.F, sc: (v) => horm(v)[0], max: horm(p[0] + ((Math.abs(p[1]) + Math.abs(p[2])) * B) / 2)[0], barras: barras(p, (v) => acero(v)[0]), x: prof(p) };
  }
  const prof = (p) => { const g = Math.hypot(p[1], p[2]); if (g < 1e-12) return p[0] > 0 ? Infinity : 0; return ((Math.abs(p[1]) + Math.abs(p[2])) * B / 2 + p[0]) / g; }; // de la esquina o cara más comprimida a la línea neutra
  // Flector que agota la sección con el axil N: 3,5 por mil en el borde comprimido
  function agota(N) { let lo = 1, hi = 4 * B, F; for (let k = 0; k < 50; k++) { const x = (lo + hi) / 2, g = 0.0035 / x; F = suma([0.0035 - (g * B) / 2, g, 0]).F; F[0] > N * 1e3 ? (hi = x) : (lo = x); } return F[1] / 1e6; }

  const NS = "http://www.w3.org/2000/svg", S = (t, o, p) => { const e = document.createElementNS(NS, t); for (const k in o) e.setAttribute(k, o[k]); if (p) p.append(e); return e; }, nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d }).replace("-", "−");
  // Vista desde arriba: la izquierda del pórtico, a la izquierda
  function dibuja(svg, r, H) {
    const W = svg.clientWidth || 380, L = Math.min(W - 150, H - 96), k = L / B, X = (y) => W / 2 - y * k, Y = (z) => H / 2 + 4 + z * k; svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H); svg.replaceChildren(); const T = (x, y, s, cl, an) => { const e = S("text", { x, y, class: cl || "", "text-anchor": an || "middle" }, svg); e.textContent = s; return e; };
    S("rect", { x: X(B / 2), y: Y(-B / 2), width: L, height: L, class: "ha-b" }, svg); const g = S("g", { "shape-rendering": "crispEdges" }, svg), M = Math.max(r.max, 0.01), n = 40, d = B / n, e = (y, z) => r.p[0] + r.p[1] * y + r.p[2] * z;
    const uni = Math.abs(r.p[2]) < 1e-9; for (let i = 0; i < n; i++) for (let j = 0; j < (uni ? 1 : n); j++) { const y = B / 2 - (i + 0.5) * d, z = uni ? 0 : (j + 0.5) * d - B / 2, s = r.sc(e(y, z)); if (s > 0) S("rect", { x: X(y + d / 2), y: uni ? Y(-B / 2) : Y(z - d / 2), width: d * k + 0.6, height: (uni ? L : d * k) + 0.4, class: "ha-c", style: `fill:color-mix(in srgb,var(--comp) ${(12 + (88 * s) / M).toFixed(1)}%,var(--hab))` }, g); }
    // línea neutra y fisuras, paralelas a ella
    const gr = Math.hypot(r.p[1], r.p[2]), corta = (q) => { const o = []; for (const [u, v] of [[B / 2, 1], [-B / 2, 1]]) { if (Math.abs(r.p[1]) > 1e-15) { const y = (q - r.p[0] - r.p[2] * u) / r.p[1]; if (Math.abs(y) <= B / 2) o.push([y, u]); } if (Math.abs(r.p[2]) > 1e-15) { const z = (q - r.p[0] - r.p[1] * u) / r.p[2]; if (Math.abs(z) <= B / 2) o.push([u, z]); } } return o.length > 1 ? [o[0], o.reduce((m, w) => (Math.hypot(w[0] - o[0][0], w[1] - o[0][1]) > Math.hypot(m[0] - o[0][0], m[1] - o[0][1]) ? w : m), o[0])] : null; };
    if (r.fis) for (let i = 1; i < 12; i++) { const l = corta(-gr * i * 55); if (!l) continue; const [A, Z] = l, N = 14, pts = Array.from({ length: N + 1 }, (_, m) => { const u = m / N, w = ((m * 7 + i * 5) % 5) - 2; return [X(A[0] + (Z[0] - A[0]) * u) + (m % N ? w * 0.9 : 0), Y(A[1] + (Z[1] - A[1]) * u) + (m % N ? -w * 0.5 : 0)]; }); S("path", { d: "M" + pts.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L"), class: "ha-f" }, svg); }
    const nl = corta(0); if (nl) { S("line", { x1: X(nl[0][0]), y1: Y(nl[0][1]), x2: X(nl[1][0]), y2: Y(nl[1][1]), class: "ha-n" }, svg); }
    S("rect", { x: X(B / 2), y: Y(-B / 2), width: L, height: L, class: "ha-o" }, svg);
    for (const b of r.barras) { S("circle", { cx: X(b.y), cy: Y(b.z), r: Math.max(6, 13 * k), class: Math.abs(b.s) < 0.5 ? "ha-0" : b.s > 0 ? "ha-k" : "ha-t" }, svg); const v = nf(Math.abs(b.s)), cl = Math.abs(b.s) < 0.5 ? "me" : b.s > 0 ? "co" : "tr", la = Math.abs(b.y) > 1; T(la ? X(b.y) + (b.y > 0 ? -1 : 1) * (REC * k + 9) : X(0), la ? Y(b.z) + 5 : Y(b.z) + Math.sign(b.z) * (REC * k + 16) + 5, v, cl, la ? (b.y > 0 ? "end" : "start") : "middle"); }
    T(X(B / 2), 16, "Izquierda", "me", "start"); T(X(-B / 2), 16, "Derecha", "me", "end"); T(W / 2, H - 8, "50 cm. Junto a cada barra, su tensión en MPa", "me");
  }
  return { calc, agota, dibuja, FCK, FY };
})();
