// Cálculo matricial de estructuras de barras en 2D (método de rigidez).
// Unidades: m, kN. Barras "viga", "arco" y "puntal" trabajan como barras de pórtico
// (axil + flexión). Las barras "cable" solo trabajan a axil (biela).
// Cargas: repartidas verticales (q en kN/m, negativo hacia abajo) sobre barras, y
// puntuales en nudos ({nudo, Fx_kN, Fy_kN, M_kNm}).
// Criterio de signos (apuntes de Resistencia de Materiales, UPM, módulo VI):
//  N > 0 tracción. T > 0 si la cara dorsal (izquierda) sube y la frontal baja.
//  M > 0 si tracciona la fibra inferior. "Izquierda/inferior" se toman con la barra
//  orientada de izquierda a derecha (o de abajo arriba si es vertical): eje y a la
//  izquierda del eje x, triedro directo. Se cumple T = dM/dx.
(function (root) {
  // Resuelve el modelo. Si hay cables que cuelgan un tablero, busca antes el tesado (la tensión
  // que se da a cada cable al montar) con el método de desplazamiento cero: con las cargas
  // permanentes solas, los puntos colgados del tablero quedan en su sitio. Sin tesado, un modelo
  // atirantado exagera mucho la flecha y el flector, y hay tirantes que salen comprimidos.
  function solve(model) {
    const plain = solveCore(model, null, null);
    let pre;
    if (model.sin_tesado) return plain; // grúas: los atados de la pluma no se tesan
    try { pre = findPrestress(model); } catch (_) { pre = null; }
    if (!pre) return plain;
    const res = solveCore(model, null, pre);
    const cab = res.els.filter((e) => pre.has(e.id));
    const Nm = Math.max(...res.els.map((e) => Math.abs(e.Nmax)));
    if (cab.some((e) => e.Nmax < -0.01 * Nm)) return plain;
    res.pre = pre;
    res.sinTesar = plain;
    return res;
  }

  function findPrestress(model) {
    const bars = model.barras || [], sup = new Set((model.apoyos || []).map((a) => String(a.nudo)));
    const deck = new Set();
    for (const b of bars) if (b.tipo === "viga") { deck.add(String(b.de)); deck.add(String(b.a)); }
    const groups = new Map(); // grado de libertad que se anula -> cables que lo gobiernan
    for (const b of bars) {
      if (b.tipo !== "cable") continue;
      const ends = [String(b.de), String(b.a)], hang = ends.filter((n) => deck.has(n) && !sup.has(n));
      let key = null;
      if (hang.length === 1) key = hang[0] + "|1";
      else if (b.tesado === true) { const f = ends.find((n) => !sup.has(n)); if (f) key = f + "|0"; }
      if (key) groups.set(key, [...(groups.get(key) || []), String(b.id)]);
    }
    if (![...groups.keys()].some((k) => k.endsWith("|1"))) return null;
    const perm = (model.cargas || []).filter((c) => c.tipo !== "variable");
    const dof = [...groups.keys()].map((k) => { const [n, d] = k.split("|"); return [n, Number(d)]; });
    const at = (r) => dof.map(([n, d]) => r.u[3 * r.idx.get(n) + d]);
    const u0 = at(solveCore(model, perm, null));
    const cols = [...groups.values()].map((ids) => at(solveCore(model, [], new Map(ids.map((id) => [id, 1000])))));
    const A = u0.map((_, i) => cols.map((c) => c[i]));
    const sc = Math.max(...A.map((r) => Math.max(...r.map(Math.abs))));
    const x = gauss(A, u0.map((v) => -v), sc);
    const pre = new Map();
    [...groups.values()].forEach((ids, i) => ids.forEach((id) => pre.set(id, x[i] * 1000)));
    return pre;
  }

  function solveCore(model, loads, pre) {
    const cargas = loads || model.cargas || [];
    const nodes = model.nudos || [];
    const bars = model.barras || [];
    const idx = new Map();
    nodes.forEach((n, i) => idx.set(String(n.id), i));
    if (nodes.length < 2 || bars.length < 1) throw new Error("El modelo no tiene nudos o barras suficientes.");
    const nd = nodes.length * 3;
    const K = Array.from({ length: nd }, () => new Float64Array(nd));
    const F = new Float64Array(nd);

    const qOf = new Map(), qhOf = new Map(); // repartida vertical y horizontal de cada barra
    for (const c of cargas) for (const [v, m] of [[c.q_kN_m, qOf], [c.qx_kN_m, qhOf]]) {
      const q = Number(v);
      if (!isFinite(q)) continue;
      for (const b of c.barras || []) m.set(String(b), (m.get(String(b)) || 0) + q);
    }

    for (const c of cargas) {
      if (c.nudo === undefined) continue;
      const n = idx.get(String(c.nudo));
      if (n === undefined) continue;
      F[3 * n] += Number(c.Fx_kN) || 0;
      F[3 * n + 1] += Number(c.Fy_kN) || 0;
      F[3 * n + 2] += Number(c.M_kNm) || 0;
    }

    const els = bars.map((b) => {
      const i = idx.get(String(b.de)), j = idx.get(String(b.a));
      if (i === undefined || j === undefined) throw new Error("La barra " + b.id + " une nudos que no existen.");
      const n1 = nodes[i], n2 = nodes[j];
      const dx = n2.x - n1.x, dy = n2.y - n1.y, L = Math.hypot(dx, dy);
      if (!(L > 1e-9)) throw new Error("La barra " + b.id + " tiene longitud nula.");
      const c = dx / L, s = dy / L;
      const truss = b.tipo === "cable";
      const EA = Math.max(Number(b.EA_kN) || 1e7, 1);
      const EI = truss ? 0 : Math.max(Number(b.EI_kNm2) || 1e6, 1e-3);
      const k = localK(EA, EI, L);
      const T = transf(c, s);
      const q = qOf.get(String(b.id)) || 0, qh = qhOf.get(String(b.id)) || 0;
      const qx = q * s + qh * c, qy = q * c - qh * s; // componentes locales de la carga global
      const feq = truss
        ? [qx * L / 2, qy * L / 2, 0, qx * L / 2, qy * L / 2, 0]
        : [qx * L / 2, qy * L / 2, qy * L * L / 12, qx * L / 2, qy * L / 2, -qy * L * L / 12];
      const P0 = truss && pre ? pre.get(String(b.id)) || 0 : 0; // tesado: tira de los dos nudos
      feq[0] += P0; feq[3] -= P0;
      // Extremos articulados (b.art = [de, a]): el flector ahí es nulo, así que se elimina el giro de ese
      // extremo de la matriz de la barra (condensación estática)
      if (!truss && b.art) [2, 5].forEach((g, n) => {
        if (!b.art[n] || !(k[g][g] > 1e-9 * EI / L)) return;
        const fila = [...k[g]], kgg = fila[g], fgg = feq[g];
        for (let a = 0; a < 6; a++) { const v = fila[a] / kgg; feq[a] -= v * fgg; for (let bb = 0; bb < 6; bb++) k[a][bb] -= v * fila[bb]; }
      });
      const dofs = [3 * i, 3 * i + 1, 3 * i + 2, 3 * j, 3 * j + 1, 3 * j + 2];
      const kg = mul(transpose(T), mul(k, T));
      const fg = mulv(transpose(T), feq);
      for (let a = 0; a < 6; a++) {
        F[dofs[a]] += fg[a];
        for (let bb = 0; bb < 6; bb++) K[dofs[a]][dofs[bb]] += kg[a][bb];
      }
      return { bar: b, i, j, L, c, s, k, T, feq, dofs, truss, qx, qy, EA, EI };
    });

    // Pequeño muelle de giro en todos los nudos: evita que un nudo unido solo por cables
    // deje el giro libre (mecanismo ficticio). No cambia los esfuerzos de forma apreciable.
    let kmax = 0;
    for (let a = 0; a < nd; a++) kmax = Math.max(kmax, Math.abs(K[a][a]));
    for (let n = 0; n < nodes.length; n++) K[3 * n + 2][3 * n + 2] += kmax * 1e-9 + 1e-6;
    const muelle = kmax * (Number(model.muelles) || 0); // muelles de prueba en los desplazamientos: sirven para buscar mecanismos
    if (muelle) for (let n = 0; n < nodes.length; n++) { K[3 * n][3 * n] += muelle; K[3 * n + 1][3 * n + 1] += muelle; }

    const fixed = new Uint8Array(nd);
    let nSup = 0;
    for (const ap of model.apoyos || []) {
      const n = idx.get(String(ap.nudo));
      if (n === undefined) continue;
      nSup++;
      const t = String(ap.tipo || "").toLowerCase();
      if (t.startsWith("empotr")) fixed[3 * n] = fixed[3 * n + 1] = fixed[3 * n + 2] = 1;
      else if (t.startsWith("desliz")) fixed[3 * n + 1] = 1;
      else fixed[3 * n] = fixed[3 * n + 1] = 1; // articulado
    }
    if (!nSup) throw new Error("El modelo no tiene apoyos.");

    const free = [];
    for (let a = 0; a < nd; a++) if (!fixed[a]) free.push(a);
    const A = free.map((r) => free.map((cc) => K[r][cc]));
    const rhs = free.map((r) => F[r]);
    const x = gauss(A, rhs, kmax);
    const u = new Float64Array(nd);
    free.forEach((d, n) => (u[d] = x[n]));

    const res = els.map((e) => {
      const ue = e.dofs.map((d) => u[d]);
      const ul = mulv(e.T, ue);
      const kl = mulv(e.k, ul);
      const f = kl.map((v, n) => v - e.feq[n]);
      // o = +1 si la barra ya va de izquierda a derecha (o de abajo arriba); -1 si va al revés.
      const cv = Number(model.vertical) || 1e-9, o = e.c < -cv || (Math.abs(e.c) <= cv && e.s < 0) ? -1 : 1; // model.vertical: por debajo de ese coseno, una barra casi vertical cuenta como vertical
      const pts = [];
      for (let p = 0; p <= 20; p++) {
        const xx = (e.L * p) / 20;
        const N = -f[0] - e.qx * xx; // tracción positiva
        const Ml = e.truss ? 0 : -f[2] + f[1] * xx + (e.qy * xx * xx) / 2; // antihorario en la cara frontal local
        const T = e.truss ? 0 : f[1] + e.qy * xx; // T = dM/dx; no cambia al invertir la barra
        pts.push({ x: xx, N, M: o * Ml, Ml, T });
      }
      const pick = (k) => pts.reduce((m, p) => (Math.abs(p[k]) > Math.abs(m) ? p[k] : m), 0);
      return { id: String(e.bar.id), bar: e.bar, L: e.L, c: e.c, s: e.s, o, i: e.i, j: e.j, ul, pts, Nmax: pick("N"), Mmax: pick("M"), Tmax: pick("T"), truss: e.truss };
    });

    // Reacciones
    const R = new Float64Array(nd);
    for (let a = 0; a < nd; a++) {
      let s = 0;
      for (let b = 0; b < nd; b++) s += K[a][b] * u[b];
      R[a] = fixed[a] ? s - F[a] : 0;
    }

    let dmax = 0, dnode = 0;
    for (let n = 0; n < nodes.length; n++) {
      const d = Math.hypot(u[3 * n], u[3 * n + 1]);
      if (d > dmax) { dmax = d; dnode = n; }
    }
    return { nodes, idx, u, els: res, R, dmax, dnode, F, muelle, muelleGiro: kmax * 1e-9 + 1e-6 };
  }

  // Desplazamientos a lo largo de una barra (coordenadas globales, sin amplificar)
  function barShape(e, nP) {
    const [u1, v1, t1, u2, v2, t2] = e.ul;
    const out = [];
    for (let p = 0; p <= nP; p++) {
      const xi = p / nP;
      const ua = u1 + (u2 - u1) * xi;
      let v;
      if (e.truss) v = v1 + (v2 - v1) * xi;
      else {
        const L = e.L;
        const h1 = 1 - 3 * xi * xi + 2 * xi ** 3, h2 = L * (xi - 2 * xi * xi + xi ** 3);
        const h3 = 3 * xi * xi - 2 * xi ** 3, h4 = L * (-(xi * xi) + xi ** 3);
        v = h1 * v1 + h2 * t1 + h3 * v2 + h4 * t2;
      }
      out.push({ xi, gx: ua * e.c - v * e.s, gy: ua * e.s + v * e.c });
    }
    return out;
  }

  function localK(EA, EI, L) {
    const a = EA / L, b = (12 * EI) / L ** 3, c = (6 * EI) / L ** 2, d = (4 * EI) / L, e = (2 * EI) / L;
    return [
      [a, 0, 0, -a, 0, 0],
      [0, b, c, 0, -b, c],
      [0, c, d, 0, -c, e],
      [-a, 0, 0, a, 0, 0],
      [0, -b, -c, 0, b, -c],
      [0, c, e, 0, -c, d],
    ];
  }
  function transf(c, s) {
    return [
      [c, s, 0, 0, 0, 0],
      [-s, c, 0, 0, 0, 0],
      [0, 0, 1, 0, 0, 0],
      [0, 0, 0, c, s, 0],
      [0, 0, 0, -s, c, 0],
      [0, 0, 0, 0, 0, 1],
    ];
  }
  function transpose(M) { return M[0].map((_, j) => M.map((r) => r[j])); }
  function mul(A, B) { return A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0))); }
  function mulv(A, v) { return A.map((r) => r.reduce((s, x, k) => s + x * v[k], 0)); }

  function gauss(A, b, scale) {
    const n = b.length;
    const M = A.map((r, i) => [...r, b[i]]);
    const tol = (scale || 1) * 1e-12;
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      if (Math.abs(M[piv][col]) < tol) throw new Error("El modelo es inestable (un mecanismo): faltan apoyos o barras.");
      [M[col], M[piv]] = [M[piv], M[col]];
      for (let r = col + 1; r < n; r++) {
        const f = M[r][col] / M[col][col];
        if (f) for (let k = col; k <= n; k++) M[r][k] -= f * M[col][k];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let s = M[r][n];
      for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
      x[r] = s / M[r][r];
    }
    return x;
  }

  root.Solver = { solve, barShape };
  if (typeof module !== "undefined") module.exports = root.Solver;
})(typeof window !== "undefined" ? window : globalThis);
