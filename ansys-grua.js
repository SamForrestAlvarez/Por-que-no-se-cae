// La zona rodeada de la grúa, calculada en Ansys: mapa de von Mises en 3D, con los esfuerzos que tiene cada panel en ese momento.
// Cada tramo tipo se calculó una vez para cada esfuerzo unidad: N, V y M en el plano de la pluma, H y L de lado, T de torsión y R, una rueda del carro en cuatro posiciones del panel.
// La tarjeta gráfica suma las seis componentes de cada caso y después obtiene von Mises. La contrapluma es una pieza entera, con su lastre y su peso.
window.AnsysGrua = (() => {
  "use strict";
  const mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−");
  const { canto, SA, NB, H } = Grua.modelo, HP = 1.2, Y0 = H - HP; // Y0: altura del cordón de abajo de la pluma
  const NZ = [...Array.from({ length: 12 }, (_, i) => i), ...Array.from({ length: 25 }, (_, i) => 12 + i * 0.975)]; // nudos del mástil
  // Tramos de la pluma con los mismos perfiles, en metros desde el eje del mástil
  const TRAMOS = [["pluma-1", 10.77], ["pluma-2", 20.77], ["pluma-3", 25.77], ["pluma-4", 35.77], ["pluma-5", 38.27], ["pluma-6", 45.77], ["pluma-7", 51.24]];
  const TOPE = 275, PASOS = [25, 10], BANDAS = [[88, 58, 146], [66, 104, 226], [62, 155, 254], [27, 215, 208], [70, 248, 132], [166, 253, 60], [225, 221, 55], [254, 163, 49], [240, 91, 18], [195, 36, 3], [122, 4, 3]];

  const CASOS = ["N", "V", "M", "H", "L", "T", "R0", "R25", "R50", "R75"], FIJOS = ["lastre", "peso"], YC = Y0 + 0.1; // YC: altura del eje de las vigas de la contrapluma
  const pedidos = {}, pide = (id) => (pedidos[id] ||= new Promise((ok, mal) => { if (window.ANSYS_GRUA?.[id]) return ok(); const s = mk("script"); s.src = "ansys-grua-datos-" + id + ".js" + (/github\.io$/.test(location.hostname) ? "?v=3" : ""); /* súbelo al cambiar los datos */ s.onload = ok; s.onerror = () => { delete pedidos[id]; s.remove(); mal(); }; document.head.append(s); }));
  const archivos = (l) => [...new Set(l.flatMap((p) => [p.id, ...(p.lado ? [p.id + "-lado"] : []), ...(p.R?.some((v) => v) ? [p.id + "-ruedas"] : [])]))];
  const grupo = (id, c) => window.ANSYS_GRUA[id + (/[HLT]/.test(c[0]) ? "-lado" : c[0] === "R" ? "-ruedas" : "")];
  function lee(s, n, k) { // k columnas de n enteros de 16 bits, guardados como diferencias y con los bytes bajos y altos separados
    const b = atob(s), m = n * k, o = new Uint16Array(m); for (let c = 0, i = 0; c < k; c++) { let v = 0; for (let e = 0; e < n; e++, i++) { v = (v + (b.charCodeAt(i) | (b.charCodeAt(m + i) << 8))) & 65535; o[i] = v; } } return o;
  }

  // ---------- Qué paneles hay en la zona y qué esfuerzos tiene cada uno ----------
  // e: { panel(k), cuna(x), mastil(z), ejes, lado } en kN y m. panel(k) da V y M sin el carro; ejes: [x, carga] de cada eje del carro; lado: { pluma(x), mastil(z) } con el viento de lado, o null
  const pos = (k, i) => (k < NB.length - 1 ? NB[k] + ((NB[k + 1] - NB[k]) * i) / 4 : NB[k]);
  // Cada eje se reparte entre las dos posiciones calculadas más cercanas: es la misma fuerza con el mismo momento. Da [panel, cuarto, carga].
  const ruedas = (ejes) => ejes.flatMap(([x, P]) => { let k = 0; while (k < NB.length - 2 && x >= NB[k + 1]) k++; const u = Math.min(4, Math.max(0, (4 * (x - NB[k])) / (NB[k + 1] - NB[k]))), i = Math.min(3, Math.floor(u)), w = u - i; return [[k, i, P * (1 - w)], i < 3 ? [k, i + 1, P * w] : [k + 1, 0, P * w]]; });
  function paneles(q, e) {
    const l = [], rs = ruedas(e.ejes);
    if (q.P) for (let k = 0; k < NB.length - 1; k++) {
      const a = NB[k], b = NB[k + 1], c = (a + b) / 2, c0 = Math.max(a, q.P[0]), c1 = Math.min(b, q.P[1]); if (c1 - c0 < 0.02) continue; const h = canto(c), s = e.panel(k), R = [0, 0, 0, 0]; let { M, V } = s; // V es la media de los dos extremos del panel
      for (const [n, i, P] of rs) { const x = pos(n, i); V += (P * ((x > a - 1e-6) + (x > b - 1e-6))) / 2; M -= P * Math.max(0, x - c); if (n === k) R[i] += P / 10; } const w = e.lado && e.lado.pluma(c);
      l.push({ en: "pluma", id: TRAMOS.find((t) => c < t[1])[0], k, a, b, c, c0, c1, ha: canto(a + 1e-3), hb: canto(b - 1e-3), h, N: 0, V: V - e.cuna(c), M, V0: V, ref: Math.abs(M) / h + (w ? Math.abs(w.L) : 0), R, lado: w });
    }
    if (q.T) for (let k = 0; k < NZ.length - 1; k += 2) {
      const a = NZ[k], b = NZ[k + 2], c = (a + b) / 2, c0 = Math.max(a, q.T[0]), c1 = Math.min(b, q.nudo ? Math.min(q.T[1], Y0) : q.T[1]); if (c1 - c0 < 0.02) continue; const s = e.mastil(c), w = e.lado && e.lado.mastil(c);
      l.push({ en: "mástil", id: "mastil", k, a, b, c, c0, c1, N: s.N, V: s.T, M: -s.M, lado: w, ref: Math.abs(s.N) / 4 + (Math.abs(s.M) + (w ? Math.abs(w.L) : 0)) / 2.16 });
    }
    if (q.K && q.K[1] > 1.4) l.push({ en: "contrapluma", id: "contrapluma", a: -q.K[1], b: -q.K[0], c: -(q.K[0] + q.K[1]) / 2, c0: -q.K[1], c1: -Math.max(q.K[0], 0), ref: 0 });
    return l;
  }
  // Un factor por cada caso de CASOS. El axil de los cordones es M/alto: se corrige el alto del modelo al de este panel.
  function factores(D, p) {
    if (p.en === "contrapluma") return [1, 1, 0, 0, 0, 0, 0, 0, 0, 0]; const w = p.lado || { H: 0, L: 0, T: 0 };
    return [p.N / 100, p.V / 10, (p.M / 100) * (p.en === "pluma" ? D.alto / 1000 / p.h : 1), w.H / 10, w.L / 100, w.T / 10, ...(p.R || [0, 0, 0, 0])];
  }
  const casos = (p) => (p.en === "contrapluma" ? FIJOS : CASOS);
  const axiles = (D, p) => { const o = {}, f = factores(D, p); casos(p).forEach((k, i) => { if (!f[i]) return; const a = grupo(p.id, k)?.axiles[k]; for (const b in a) o[b] = (o[b] || 0) + f[i] * a[b]; }); return o; };

  // Tensiones de un panel de la pluma, en MPa, para comparar el gancho vacío con la carga. abajo: máxima en los cordones de abajo entre nudos, donde los flectan las ruedas. Las demás, axil entre área.
  const vanos = {}; function vano(id) { // nudos de la malla en los cordones de abajo, lejos de las soldaduras, con las tensiones de cada caso
    const d = window.ANSYS_GRUA[id], v = (vanos[id] ||= { c: {} }); if (!v.i) { const x = lee(d.x, d.n, 3), b = d.perfiles.abajo[0], y = (i, j) => d.min[j] + x[j * d.n + i] * d.esc; v.i = []; v.u = []; for (let i = 0; i < d.n; i++) { const u = (y(i, 0) - d.cx) / d.panel + 0.5; if (u > 0.12 && u < 0.88 && Math.abs(y(i, 1)) < b / 2 + 2 && Math.abs(y(i, 2)) > -d.min[2] - b - 1) { v.i.push(i); v.u.push(u); } } }
    return (k) => { if (!v.c[k]) { const w = grupo(id, k)?.casos[k]; if (!w) return null; const t = new Int16Array(lee(w.s, d.n, 6).buffer), o = (v.c[k] = new Float32Array(6 * v.i.length)); v.i.forEach((i, n) => { for (let j = 0; j < 6; j++) o[6 * n + j] = t[j * d.n + i] * w.e; }); } return v.c[k]; };
  }
  function tension(p) {
    const D = window.ANSYS_GRUA[p.id], f = factores(D, p), saca = vano(p.id), cs = CASOS.map((k, i) => (f[i] ? [f[i], saca(k)] : null)).filter((c) => c && c[1]), { u } = vanos[p.id], a = axiles(D, p), t = [0, 0, 0, 0, 0, 0]; let abajo = 0;
    for (let n = 0; n < u.length; n++) { const x = p.a + u[n] * (p.b - p.a); if (x < p.c0 || x > p.c1) continue; t.fill(0); for (const [g, o] of cs) for (let j = 0; j < 6; j++) t[j] += g * o[6 * n + j]; abajo = Math.max(abajo, 0.5 * ((t[0] - t[1]) ** 2 + (t[1] - t[2]) ** 2 + (t[2] - t[0]) ** 2) + 3 * (t[3] ** 2 + t[4] ** 2 + t[5] ** 2)); }
    const [b, e] = D.perfiles.arriba, [q, w] = D.perfiles.diagonal, A = Math.PI * (q - w) * w, di = {}; for (const k in a) if (/^(corta|larga)/.test(k)) di[k] = (a[k] * 1000) / A;
    return { abajo: Math.sqrt(abajo), arriba: (Math.abs(a.arriba) * 1000) / (4 * (b - e) * e), di };
  }

  // ---------- Dibujo con WebGL ----------
  const VS = `#version 300 es
  precision highp float;
  precision highp isampler2D;
  in vec3 aP; uniform isampler2D uS; uniform float uF[10]; uniform int uFila, uTipo; uniform float uEsc;
  uniform vec3 uMin; uniform vec2 uY; uniform vec4 uEje; uniform vec3 uAlto; uniform mat3 uR; uniform vec3 uC; uniform vec4 uVis;
  out vec3 vW; out float vS; out float vD;
  void main() {
    vec3 p = aP * uEsc + uMin, w; float u;
    if (uTipo == 2) { u = p.x * .001; w = vec3(u, uY.y + p.y * .001, p.z * .001); }
    else if (uTipo == 1) { u = uEje.x + (p.y - uEje.y) * uEje.z; w = vec3(p.x * .001, u, p.z * .001); }
    else { u = uEje.x + (p.x - uEje.y) * uEje.z; float h = mix(uAlto.x, uAlto.y, (u - uEje.x) / uEje.w); w = vec3(u, uY.x + p.y * .001 + (h - uAlto.z) * clamp(p.y * .001 / uAlto.z, 0., 1.), p.z * .001); }
    vec3 d = vec3(0.), t = vec3(0.); int g = gl_VertexID * 2;
    for (int c = 0; c < 10; c++) if (uF[c] != 0.) { ivec2 a = ivec2(g & 2047, (g >> 11) + c * uFila); d += uF[c] * vec3(texelFetch(uS, a, 0).xyz); t += uF[c] * vec3(texelFetch(uS, a + ivec2(1, 0), 0).xyz); }
    vS = sqrt(.5 * ((d.x - d.y) * (d.x - d.y) + (d.y - d.z) * (d.y - d.z) + (d.z - d.x) * (d.z - d.x)) + 3. * dot(t, t));
    vec3 q = uR * (w - uC); vW = q; vD = u; gl_Position = vec4(q.x * uVis.x, q.y * uVis.y, -q.z * uVis.z, 1.);
  }`, FS = `#version 300 es
  precision highp float;
  in vec3 vW; in float vS; in float vD; uniform vec2 uCorte; uniform bool uPick; uniform float uPaso; uniform vec3 uB[11]; uniform vec4 uVis; out vec4 c;
  void main() {
    if (vD < uCorte.x || vD > uCorte.y) discard;
    if (uPick) { float v = min(vS, 6000.) / 6000. * 65535., z = clamp(vW.z * uVis.z * .5 + .5, 0., 1.) * 65535.; c = vec4(floor(v / 256.) / 255., mod(floor(v), 256.) / 255., floor(z / 256.) / 255., mod(floor(z), 256.) / 255.); return; }
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float l = .66 + .34 * abs(dot(n, normalize(vec3(-.35, .5, .8)))); if (!gl_FrontFacing) l *= .62;
    c = vec4(uB[int(clamp(floor(vS / uPaso), 0., 10.))] * l, 1.);
  }`;
  function motor(cv) {
    const g = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true }); if (!g) return null;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(o)); return o; };
    const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, VS)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS)); g.bindAttribLocation(pr, 0, "aP"); g.linkProgram(pr); g.useProgram(pr);
    const U = {}; for (const u of ["uMin", "uF", "uS", "uFila", "uTipo", "uEsc", "uY", "uEje", "uAlto", "uR", "uC", "uVis", "uCorte", "uPick", "uPaso", "uB"]) U[u] = g.getUniformLocation(pr, u); g.uniform3fv(U.uB, BANDAS.flat().map((v) => v / 255));
    g.enable(g.DEPTH_TEST); const piezas = {}; let fb = null, fw = 0, fh = 0;
    function pieza(id) { // sube a la tarjeta la malla de un tramo, una sola vez, y deja sitio para las tensiones de sus casos
      if (piezas[id]) return piezas[id]; const d = window.ANSYS_GRUA[id], n = d.n, va = g.createVertexArray(), x = lee(d.x, n, 3), t = lee(d.t, d.nt, 3), P = new Uint16Array(4 * n), o = new Uint16Array(3 * d.nt), fila = Math.ceil(n / 1024), tx = g.createTexture();
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) P[4 * i + j] = x[j * n + i]; for (let i = 0; i < d.nt; i++) for (let j = 0; j < 3; j++) o[3 * i + j] = t[j * d.nt + i];
      g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, P, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.UNSIGNED_SHORT, false, 8, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, o, g.STATIC_DRAW); g.bindVertexArray(null);
      g.bindTexture(g.TEXTURE_2D, tx); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16I, 2048, fila * (id === "contrapluma" ? 2 : id === "mastil" ? 6 : 10)); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
      return (piezas[id] = { va, tx, fila, n: o.length, nu: n, e: {} });
    }
    function sube(q, id, c, i) { // tensiones de un caso: dos puntos de la textura por nudo, (sx, sy, sz) y (sxy, syz, sxz)
      const d = grupo(id, c)?.casos[c]; if (!d) return 0; const v = lee(d.s, q.nu, 6), o = new Int16Array(2048 * q.fila * 4); for (let k = 0; k < q.nu; k++) for (let j = 0; j < 6; j++) o[8 * k + (j < 3 ? j : j + 1)] = v[j * q.nu + k];
      g.bindTexture(g.TEXTURE_2D, q.tx); g.texSubImage2D(g.TEXTURE_2D, 0, 0, i * q.fila, 2048, q.fila, g.RGBA_INTEGER, g.SHORT, o); return (q.e[c] = d.e);
    }
    function pasa(l, v, pick) {
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.uniformMatrix3fv(U.uR, false, v.R); g.uniform3fv(U.uC, v.C); g.uniform4f(U.uVis, ...v.vis, 0); g.uniform1i(U.uPick, pick ? 1 : 0); g.uniform1f(U.uPaso, v.paso); g.uniform2f(U.uY, Y0, YC); g.uniform1i(U.uS, 0);
      for (const p of l) {
        const d = window.ANSYS_GRUA[p.id], q = pieza(p.id), f = factores(d, p), cs = casos(p); g.uniform1fv(U.uF, f.map((x, i) => (x && cs[i] ? x * (q.e[cs[i]] || sube(q, p.id, cs[i], i)) : 0))); g.bindTexture(g.TEXTURE_2D, q.tx); g.bindVertexArray(q.va); g.uniform3fv(U.uMin, d.min); g.uniform1f(U.uEsc, d.esc); g.uniform1i(U.uFila, q.fila); g.uniform1i(U.uTipo, p.en === "pluma" ? 0 : p.en === "mástil" ? 1 : 2);
        g.uniform4f(U.uEje, p.a, d.cx - d.panel / 2, (p.b - p.a) / (d.panel || 1), p.b - p.a); g.uniform3f(U.uAlto, p.ha || 0, p.hb || 0, d.alto / 1000); g.uniform2f(U.uCorte, p.c0, p.c1); g.drawElements(g.TRIANGLES, q.n, g.UNSIGNED_SHORT, 0);
      }
      g.bindVertexArray(null);
    }
    return {
      g, pinta(l, v) { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height); pasa(l, v, false); },
      lee(l, v, i, j) { // tensión y profundidad del punto señalado
        const w = cv.width, h = cv.height; if (!fb || fw !== w || fh !== h) { if (fb) { g.deleteFramebuffer(fb.f); g.deleteTexture(fb.t); g.deleteRenderbuffer(fb.z); } const f = g.createFramebuffer(), t = g.createTexture(), z = g.createRenderbuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.bindRenderbuffer(g.RENDERBUFFER, z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, z); fb = { f, t, z }; fw = w; fh = h; }
        const R = 5, x = Math.max(0, i - R), y = Math.max(0, h - 1 - j - R), n = 2 * R + 1, px = new Uint8Array(4 * n * n); g.bindFramebuffer(g.FRAMEBUFFER, fb.f); g.viewport(0, 0, w, h); g.enable(g.SCISSOR_TEST); g.scissor(x, y, n, n); pasa(l, v, true); g.readPixels(x, y, n, n, g.RGBA, g.UNSIGNED_BYTE, px); g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null);
        let r = null, m = 1e9; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const e = 4 * (a * n + b), z = px[e + 2] * 256 + px[e + 3], d = (a - R) ** 2 + (b - R) ** 2; if (z && d < m) { m = d; r = { s: ((px[e] * 256 + px[e + 1]) / 65535) * 6000, z: ((z / 65535) * 2 - 1) / v.vis[2] }; } } return r;
      },
    };
  }

  // ---------- Visor ----------
  function crea(cambia) {
    const el = mk("div", "ag"), caja = mk("div", "ag-m"), cv = mk("canvas"), lec = mk("span", "ag-l"), esca = mk("div", "ag-e"), msj = mk("p", "meta ag-msj"), info = mk("div", "ag-i"), tit = mk("p", "ag-t", "Tensión de von Mises, en MPa"), aviso = mk("p"), tb = mk("div", "zt"), zoom = mk("div", "ag-z"), guia = mk("span", "ag-g", "Arrastra para girar"), vto = mk("div", "ag-w"), sop = mk("span", "ag-s"), marca = mk("i", "ag-p"), NS = "http://www.w3.org/2000/svg", rue = document.createElementNS(NS, "svg"), car = mk("div", "ag-c"), tam = mk("div", "ag-x"), uni = mk("p", "ag-u", "Donde se unen dos piezas de la pluma, el color puede cambiar de golpe: la fuerza es casi la misma a los dos lados, pero el tubo que va hacia la punta es más fino y su tensión sube."); uni.hidden = true; rue.setAttribute("class", "ag-r"); rue.setAttribute("aria-hidden", "true"); car.setAttribute("aria-live", "polite");
    cv.setAttribute("role", "img"); cv.tabIndex = 0; caja.append(cv, rue, marca, lec, guia, sop, zoom); marca.hidden = true; sop.hidden = true; const bv = ["A lo largo de la pluma", "De lado"].map((t, i) => { const b = mk("button", "alt", t); b.type = "button"; b.onclick = () => { st.lado = !!i; cambia(); }; return b; }); vto.append(mk("b", null, "Viento:"), ...bv); info.append(aviso, tb); lec.hidden = true;
    const bar = mk("div", "ag-b"), nums = mk("div", "ag-n"); for (const c of BANDAS) { const i = mk("i"); i.style.background = `rgb(${c})`; bar.append(i); } const be = PASOS.map((p) => { const b = mk("button", "alt", "Hasta " + 11 * p); b.type = "button"; b.onclick = () => { st.paso = p; st.fija = true; repinta(); }; tam.append(b); return b; }), cab = mk("div", "ag-h"); cab.append(tit, tam); esca.append(cab, bar, nums);
    const numera = () => { if (nums.dataset.p === String(st.paso)) return; nums.dataset.p = st.paso; nums.replaceChildren(...[0, 2, 4, 6, 8, 10].map((v) => { const s = mk("span", null, String(v * st.paso)); s.style.left = (100 * v) / 11 + "%"; return s; })); be.forEach((b, i) => b.setAttribute("aria-pressed", String(PASOS[i] === st.paso))); tit.textContent = st.paso === 25 ? "Tensión de von Mises, en MPa" : "Von Mises, en MPa. Escala ampliada: el acero cede a 275"; };
    const INI = { yaw: -0.42, pit: 0.2 }, st = { ...INI, z: 1, C: null, m: null, cl: "", lado: false, paso: 25, fija: false }; let mt, l = [], peor = null, caj = null, pend = false, vis = null;
    const boton = (t, f, donde, et) => { const b = mk("button", "alt", t); b.type = "button"; if (et) b.setAttribute("aria-label", et); b.onclick = f; donde.append(b); return b; };
    // Acerca hacia q, un punto de la pantalla en metros desde el centro: ese punto no se mueve. Sin q, hacia el punto marcado con un clic o, si no hay, hacia el centro. Al alejar, la vista vuelve poco a poco a la zona entera.
    const enPantalla = (e) => { const b = cv.getBoundingClientRect(), { k } = escala(); return [(e.clientX - b.left - b.width / 2) / k, (b.top + b.height / 2 - e.clientY) / k]; }, sobre = (q, f = 1) => vis.f[0].map((_, i) => (st.C || caj.c)[i] + (vis.f[0][i] * q[0] + vis.f[1][i] * q[1]) * f);
    const plano = (p) => { const C = st.C || caj.c; return [0, 1].map((j) => p.reduce((s, v, i) => s + (v - C[i]) * vis.f[j][i], 0)); };
    const acerca = (f, q) => { if (!vis) return; const e = escala(), z0 = e.k / e.k0, z1 = Math.max(0.8, Math.min(60, z0 * f)); if (!q && st.m) q = plano(st.m); if (z1 > z0) st.C = q ? sobre(q, 1 - z0 / z1) : st.C || caj.c; else if (z0 > 1) { const w = Math.max(0, z1 - 1) / (z0 - 1); st.C = (st.C || caj.c).map((c, i) => caj.c[i] + (c - caj.c[i]) * w); } st.z = z1; repinta(); }; boton("+", () => acerca(1.5), zoom, "Acercar"); boton("−", () => acerca(1 / 1.5), zoom, "Alejar");
    el.append(msj, caja, esca, car, uni);
    const repinta = () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; dibuja(); }); } };
    const giro = (y, p) => { const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p); return [[cy, 0, sy], [sy * sp, cp, -cy * sp], [-sy * cp, sp, cy * cp]]; }; // filas: derecha, arriba y hacia quien mira
    // Viento: aire = [eje, sentido], con eje 0 a lo largo de la pluma y 2 de lado, o null. Las flechas van en el lado del que viene y giran con la pieza.
    let aire = null; const pl0 = () => l.length > 0 && l.every((p) => p.en === "mástil");
    function lado(R, [i, s]) { // hacia dónde va en la pantalla (d), por qué lado se dibuja (a) y cuánto ocupa la pieza hacia ese lado, en metros (e)
      const d = [R[0][i] * s, R[1][i] * s], n = Math.hypot(...d), q = [-d[0] - (1 - n) * (d[0] < 0 ? -1 : 1), -d[1]], m = Math.hypot(...q) || 1, a = [q[0] / m, q[1] / m]; return { d, n, z: R[2][i] * s, a, e: [0, 1, 2].reduce((t, j) => t + Math.abs(R[0][j] * a[0] + R[1][j] * a[1]) * caj.d[j], 0) };
    }
    function escala() { // píxeles por metro para que quepa la zona con la vista inicial
      const W = caja.clientWidth, A = caja.clientHeight, R = giro(INI.yaw, INI.pit); let u = 0, v = 0; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const p = [x * caj.d[0], y * caj.d[1], z * caj.d[2]], t = R.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]); u = Math.max(u, Math.abs(t[0])); v = Math.max(v, Math.abs(t[1])); }
      let k0 = Math.min((W - 24) / 2 / u, (A - 24) / 2 / v); if (aire) { const { a, e } = lado(R, aire); k0 = Math.min(k0, (Math.abs(a[0]) >= Math.abs(a[1]) ? (W / 2 - 74) / Math.abs(a[0]) : (A / 2 - 62) / Math.abs(a[1])) / e); } if (pl0()) k0 = Math.min(k0, (A / 2 - 40) / v); return { k0, k: st.z ? k0 * st.z : Math.min(W, A) / 0.75, W, A };
    }
    function dibuja() {
      if (!mt || !l.length || !caja.clientWidth) return; 
      const { k, W, A } = escala(), r = Math.min(2, devicePixelRatio || 1), w = Math.round(W * r), h = Math.round(A * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const R = giro(st.yaw, st.pit), m = [0, 1, 2].flatMap((c) => R.map((f) => f[c])), fondo = 1 / (2 * Math.hypot(...caj.d) + 1.5); vis = { R: m, f: R, C: st.C || caj.c, vis: [(2 * k) / W, (2 * k) / A, fondo], k, W, A, paso: st.paso }; mt.pinta(l, vis); numera(); pintaRuedas(W, A); pintaViento(W, A); marca.hidden = !st.m; if (st.m) { const q = plano(st.m); marca.style.left = W / 2 + q[0] * k + "px"; marca.style.top = A / 2 - q[1] * k + "px"; } const z = aire ? R[2][aire[0]] * aire[1] : 0; sop.hidden = Math.abs(z) < 0.5; sop.textContent = z > 0 ? "El viento viene hacia ti" : "El viento se aleja de ti";
    }
    // Una flecha en la pantalla que termina en p y va hacia d, la dirección ya proyectada; si apunta casi a quien mira o se aleja, un punto o una cruz dentro de un círculo
    function pintaViento(W, A) {
      const g = (a, x, t) => { const e = document.createElementNS(NS, a); for (const c in x) e.setAttribute(c, x[c]); if (t) e.textContent = t; rue.append(e); return e; };
      const flecha = (c, [x, y], [u, v], n, z, L) => { if (n * L < 13) { for (const h of ["f", ""]) g("circle", { cx: x, cy: y, r: 6.5, class: c + " o " + h }); g("path", z > 0 ? { d: `M${x - 2.2} ${y}a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0Z`, class: c } : { d: `M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8`, class: c + " x" }); return; }
        const a = u / n, b = -v / n, l = n * L, h = Math.min(10, l * 0.6), pt = `M${x} ${y}L${x - h * a + h * 0.5 * b} ${y - h * b - h * 0.5 * a}L${x - h * a - h * 0.5 * b} ${y - h * b + h * 0.5 * a}Z`, li = { x1: x - l * a, y1: y - l * b, x2: x - h * 0.8 * a, y2: y - h * 0.8 * b }; g("line", { ...li, class: c + " f" }); g("path", { d: pt, class: c + " f" }); g("line", { ...li, class: c }); g("path", { d: pt, class: c }); };
      const dentro = (v, a, b) => Math.min(b, Math.max(a, v));
      if (aire) { const { d, n, z, a, e } = lado(vis.f, aire), c = plano(caj.c), q = [W / 2 + (c[0] + a[0] * e) * vis.k + a[0] * 14, A / 2 - (c[1] + a[1] * e) * vis.k - a[1] * 14], y = dentro(q[1], 62, A - (a[0] > 0 ? 96 : 74)), x = Math.abs(y - q[1]) > 6 ? (a[0] < 0 ? 58 : W - 58) : dentro(q[0], a[0] < 0 ? 58 : 16, W - (a[0] > 0 ? 58 : 16)); // al acercarse, las flechas se quedan en el borde
        for (const i of [-1, 0, 1]) flecha("v", [x + a[1] * 21 * i, y + a[0] * 21 * i], d, n, z, 42); const ax = Math.abs(a[0]) >= Math.abs(a[1]) || y !== q[1]; g("text", { x: dentro(x + a[0] * 21 * n, 26, W - 26), y: ax ? y - 21 * Math.abs(a[0]) - 14 - Math.abs(d[1]) * 21 : a[1] < 0 ? y + 42 * n + 18 : y - 42 * n - 8, class: "v" }, "viento"); }
      if (pl0()) { const [x0, y0] = plano([0, caj.c[1] + caj.d[1], 0]), d = [vis.f[0][0], vis.f[1][0]], n = Math.hypot(...d), z = vis.f[2][0], x = W / 2 + x0 * vis.k, y = dentro(A / 2 - y0 * vis.k - 24, 20, A - 20), p = [x + d[0] * 34, y - d[1] * 34]; flecha("p", p, d, n, z, 34); g("text", { x: p[0] + (d[0] < 0 ? -1 : 1) * 8 * (n * 34 < 13 ? 1.4 : 1), y: p[1] + 4, class: "p", style: "text-anchor:" + (d[0] < 0 ? "end" : "start") }, "hacia la pluma"); }
    }
    // las ruedas del carro: una flecha en cada cordón, más larga cuanto mayor es la carga
    function pintaRuedas(W, A) {
      rue.replaceChildren(); rue.setAttribute("viewBox", `0 0 ${W} ${A}`); const g = (a, x) => { const e = document.createElementNS(NS, a); for (const c in x) e.setAttribute(c, x[c]); rue.append(e); return e; }, R = ejes.filter(([x]) => x >= caj.x0 && x <= caj.x1); if (!R.length) return;
      for (const z of [-0.505, 0.505]) for (const [x, P] of R) {
        const L = (18 + 1.5 * P) / vis.k, [u, v] = plano([x, Y0 + 0.05, z]), [a, b] = plano([x, Y0 + 0.05 + L, z]), x1 = W / 2 + u * vis.k, y1 = A / 2 - v * vis.k, x0 = W / 2 + a * vis.k, y0 = A / 2 - b * vis.k, l = Math.hypot(x1 - x0, y1 - y0); if (l < 6) continue; const c = (x1 - x0) / l, s = (y1 - y0) / l, h = Math.min(9, l * 0.5), pt = `M${x1} ${y1}L${x1 - h * c + h * 0.5 * s} ${y1 - h * s - h * 0.5 * c}L${x1 - h * c - h * 0.5 * s} ${y1 - h * s + h * 0.5 * c}Z`, li = { x1: x0, y1: y0, x2: x1 - h * 0.8 * c, y2: y1 - h * 0.8 * s };
        g("line", { ...li, class: "f" }); g("path", { d: pt, class: "f" }); g("line", li); g("path", { d: pt });
      }
    }
    const punto = (e) => { const b = cv.getBoundingClientRect(), r = cv.width / b.width; return mt && vis && l.length ? mt.lee(l, vis, Math.round((e.clientX - b.left) * r), Math.round((e.clientY - b.top) * r)) : null; };
    let pl = false; const lectura = (e) => { if (pl) return; pl = true; requestAnimationFrame(() => { pl = false; const p = punto(e); lec.hidden = !p; if (p) lec.textContent = p.s > TOPE ? "más de " + TOPE + " MPa" : nf(p.s) + " MPa"; }); };
    // un dedo o el ratón giran; dos dedos acercan y desplazan
    const ded = new Map(); let ini = null; const mueve = (dx, dy) => { const f = vis.f, { k } = escala(); st.C = [0, 1, 2].map((i) => (st.C || caj.c)[i] - (dx * f[0][i] - dy * f[1][i]) / k); };
    const toma = () => { const p = [...ded.values()]; ini = p.length > 1 ? { d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), c: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] } : p.length ? { c: p[0], n: 0 } : null; };
    cv.addEventListener("pointerdown", (e) => { if (e.button || !vis) return; cv.setPointerCapture(e.pointerId); ded.set(e.pointerId, [e.clientX, e.clientY]); toma(); lectura(e); });
    cv.addEventListener("pointermove", (e) => {
      if (!ded.has(e.pointerId)) { if (!ded.size) lectura(e); return; } ded.set(e.pointerId, [e.clientX, e.clientY]); const a = ini; toma(); const dx = ini.c[0] - a.c[0], dy = ini.c[1] - a.c[1];
      if (ini.d) { mueve(dx, dy); acerca(ini.d / Math.max(1, a.d || ini.d), enPantalla({ clientX: ini.c[0], clientY: ini.c[1] })); } else if (e.shiftKey) mueve(dx, dy); else { st.yaw += dx * 0.009; st.pit = Math.max(-1.57, Math.min(1.57, st.pit + dy * 0.009)); }
      ini.n = (a.d ? 9 : a.n || 0) + Math.abs(dx) + Math.abs(dy); if (ini.n > 4) { lec.hidden = true; guia.hidden = true; } repinta();
    });
    for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, (e) => {
      if (t === "pointerup" && ded.size === 1 && ini && ini.n <= 4) { const p = punto(e); st.m = p && enPantalla(e); if (p) st.m = sobre(st.m).map((c, i) => c + vis.f[2][i] * p.z); repinta(); } // un clic marca el punto al que acercan los botones
      const dos = ded.size > 1; ded.delete(e.pointerId); toma(); if (dos && ini) ini.n = 9;
    }); cv.addEventListener("pointerleave", () => { if (!ded.size) lec.hidden = true; });
    let ult = [0, 0]; Piezas.rueda(cv, () => vis && st.z > 1, (f, e) => { // el giro posterior será alrededor de lo que hay bajo el ratón
      if (!vis || ded.size) return; if (f > 1 && Math.hypot(e.clientX - ult[0], e.clientY - ult[1]) > 3) { ult = [e.clientX, e.clientY]; const p = punto(e); if (p) st.C = (st.C || caj.c).map((c, i) => c + vis.f[2][i] * p.z); } acerca(f, enPantalla(e));
    });
    cv.addEventListener("dblclick", (e) => { const p = punto(e); if (!p) return; const b = cv.getBoundingClientRect(), u = (e.clientX - b.left - vis.W / 2) / vis.k, v = (vis.A / 2 - (e.clientY - b.top)) / vis.k, f = vis.f; if (!st.z) st.z = vis.k / escala().k0; st.C = vis.C.map((c, i) => c + f[0][i] * u + f[1][i] * v + f[2][i] * p.z); acerca(2); });
    cv.addEventListener("keydown", (e) => { const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (d) { e.preventDefault(); st.yaw += d[0]; st.pit = Math.max(-1.57, Math.min(1.57, st.pit + d[1])); repinta(); } else if (e.key === "+" || e.key === "-") acerca(e.key === "+" ? 1.3 : 1 / 1.3); });
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); mt = undefined; }); cv.addEventListener("webglcontextrestored", () => { mt = motor(cv); repinta(); }); new ResizeObserver(repinta).observe(caja);

    // q: zona; lp: paneles(); mano(p): axiles a mano del panel p; clave: identifica la zona, para no perder el giro al mover la carga; o: la grúa
    const tubos = (p) => { const f = window.ANSYS_GRUA[p.id].perfiles; return f.arriba + "/" + f.abajo; }; let salto = false; // ¿hay en la zona una unión donde cambian los tubos?
    let ejes = [], turno = 0; async function pinta(q, lp, mano, clave, o, lp0, ej, alto) { // lp0: los mismos paneles con el gancho vacío; ej: ejes del carro
      const yo = ++turno, pueden = o.v > 0 && !o.fuera, ids = archivos(lp), faltan = ids.some((i) => !window.ANSYS_GRUA?.[i]); vto.hidden = !pueden || lp.every((p) => p.en === "contrapluma"); aire = o.v > 0 && lp.some((p) => p.en !== "contrapluma") ? (lp.some((p) => p.lado) ? [2, 1] : [0, o.s || 1]) : null; bv.forEach((b, i) => { b.setAttribute("aria-pressed", String(!!i === !!(st.lado && pueden))); });
      if (faltan) msj.textContent = "Cargando los resultados de Ansys…"; if (faltan && clave !== st.cl) { l = []; if (mt) { mt.g.clear(mt.g.COLOR_BUFFER_BIT); } }
      try { await Promise.all(ids.map(pide)); } catch { if (yo === turno) msj.textContent = "No se han podido cargar los resultados. Recarga la página."; return; } if (yo !== turno) return;
      if (!mt) { try { mt = motor(cv); } catch { mt = null; } caja.hidden = esca.hidden = !mt; } msj.textContent = mt ? "" : "Este navegador no puede dibujar el mapa en 3D. Los axiles de Ansys están en la tabla de abajo."; l = lp; ejes = ej; peor = lp.reduce((a, b) => (b.ref > a.ref ? b : a));
      const de = (n) => lp.filter((p) => p.en === n), plu = de("pluma"), mas = de("mástil"), con = de("contrapluma"), X = [], Y = []; if (plu.length) { X.push(plu[0].c0, plu.at(-1).c1); Y.push(Y0 - 0.05, Y0 + Math.max(...plu.map((p) => p.ha)) + 0.07); } if (mas.length) { X.push(-0.6, 0.6); Y.push(mas[0].c0, mas.at(-1).c1); } if (con.length) { X.push(con[0].c0, Math.min(con[0].c1, -0.88)); Y.push(YC - 0.15, YC + 1.7); }
      const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); caj = { c: [(x0 + x1) / 2, (y0 + y1) / 2, 0], x0: plu.length ? plu[0].c0 : 9e9, x1: plu.length ? plu.at(-1).c1 : -9e9, d: [(x1 - x0) / 2, (y1 - y0) / 2, con.length ? 0.7 : mas.length ? 0.6 : 0.555] };
      const W = caja.clientWidth || 400; caja.style.height = (alto ? Math.round(alto) : y1 - y0 > x1 - x0 ? 300 : Math.round(Math.min(262, Math.max(220, W * 0.46)))) + "px"; if (clave !== st.cl) { st.cl = clave; Object.assign(st, INI, { z: 1, C: null, m: null }); }
      cv.setAttribute("aria-label", "Zona rodeada en 3D, con la tensión de von Mises en color"); salto = plu.some((p, i) => i && tubos(p) !== tubos(plu[i - 1])); uni.hidden = !salto || !mt; compara(plu, lp0.filter((p) => p.en === "pluma"), o, clave); explica(q, lp, mano, o); dibuja();
    }
    // Debajo de la escala: cuánto suben las tensiones de la zona con la carga, y qué escala conviene
    let clE = ""; function compara(plu, vac, o, clave) {
      if (clave !== clE) { clE = clave; st.fija = false; } car.replaceChildren(); car.hidden = !plu.length; if (!plu.length) { if (!st.fija) st.paso = 25; return; }
      const T = plu.map(tension), V = vac.map(tension), may = (d) => Object.keys(d).reduce((a, b) => (Math.abs(d[b]) > Math.abs(d[a]) ? b : a)), M = Math.max(...T.map((t) => Math.max(t.abajo, t.arriba, Math.abs(t.di[may(t.di)])))); if (!st.fija) st.paso = M > 125 ? 25 : M < 100 ? 10 : st.paso;
      const R = plu.map((p) => p.R.reduce((a, b) => a + b, 0)), hay = R.some((v) => v > 0.02), i = hay ? R.indexOf(Math.max(...R)) : T.reduce((a, t, n) => (t.abajo > T[a].abajo ? n : a), 0), j = T.reduce((a, t, n) => (Math.abs(t.di[may(t.di)]) > Math.abs(T[a].di[may(T[a].di)]) ? n : a), 0), kd = may(T[j].di), n0 = (v) => nf(Math.abs(v)) + " MPa";
      if (plu[0].c0 > o.r + 0.6) { car.append(mk("p", "meta", "El carro está a " + nf(o.r, o.r % 1 ? 1 : 0) + " m del mástil, antes de esta zona: su carga no pasa por estas barras. Para verla, aleja el carro.")); return; }
      const con = o.Q > 0, p = mk("p"), dato = (a, b) => (con ? [" de " + nf(a) + " a ", mk("b", null, n0(b))] : [" ", mk("b", null, n0(a))]);
      p.append(mk("b", null, con ? "Con " + nf(o.Q, 2) + " t colgadas, respecto al gancho vacío: " : "Con el gancho vacío: "), "el cordón de abajo más cargado pasa", ...dato(V[i].abajo, T[i].abajo), hay ? " bajo las ruedas" : " entre nudos", ", y la diagonal más cargada,", ...dato(Math.abs(V[j].di[kd]), T[j].di[kd]), "."); if (!con) p.replaceChildren(mk("b", null, "Con el gancho vacío: "), "el cordón de abajo más cargado llega a ", mk("b", null, n0(T[i].abajo)), hay ? " bajo las ruedas" : " entre nudos", ", y la diagonal más cargada, a ", mk("b", null, n0(T[j].di[kd])), ". Sube la carga para ver cómo cambia."); car.append(p);
    }
    // Debajo de todo: qué se ha calculado, los axiles del panel más cargado, los perfiles supuestos y lo que no se cuenta
    function explica(q, lp, mano, o) {
      const ff = (v) => nf(Math.abs(v), Math.abs(v) < 99.95 ? 1 : 0), cel = (v, d) => (Math.abs(v) < 0.05 ? "0" : mk("b", d ? null : v > 0 ? "t-r" : "t-b", (d ? "±" : v > 0 ? "+" : "−") + ff(v))), P = (t) => mk("p", "meta", t), dedo = matchMedia("(pointer:coarse)").matches;
      const tabla = (cab, filas) => { const t = mk("table"), h = mk("thead"), b = mk("tbody"), fila = (l, th) => { const r = mk("tr"); l.forEach((v, i) => { const x = mk(th || !i ? "th" : "td"); if (th || !i) x.scope = th ? "col" : "row"; if (l.length === 2 && !th && i) x.colSpan = 2; x.append(v); r.append(x); }); return r; }; h.append(fila(cab, true)); for (const f of filas) b.append(fila(f)); t.append(h, b); return t; };
      const tubo = (p) => nf(p[0], 0) + " × " + nf(p[1], p[1] % 1 ? 1 : 0) + " mm", red = (p) => nf(p[0], 1) + " × " + nf(p[1], p[1] % 1 ? 1 : 0) + " mm", hay = lp.filter((p) => p.en !== "contrapluma").length, con = lp.find((p) => p.en === "contrapluma"), ld = lp.some((p) => p.lado), rued = lp.some((p) => p.R?.some((v) => v));
      aviso.textContent = (hay > 1 ? "Son " + hay + " paneles, cada uno con los esfuerzos que tiene en este momento" : hay ? "Es un panel, con los esfuerzos que tiene en este momento" : "Es la contrapluma, con su peso y el lastre: ni la carga ni el carro ni el viento cambian su tensión en este cálculo") + (rued ? ", y las ruedas del carro apoyadas en los cordones de abajo" : "") + ". El color indica cuánta tensión hay, no si es tracción o compresión. " + (dedo ? "Toca un punto para leer su tensión y separa dos dedos sobre lo que quieras ver de cerca. El último punto tocado queda marcado, y el botón + acerca a él." : "Señala un punto para leer su tensión y para acercarte a él, pellizca en el panel táctil, usa Ctrl y la rueda del ratón o haz doble clic. Con un clic queda marcado, y el botón + acerca a él.") + (!hay || ld || o.v > 72 ? "" : o.v > 0 ? " El viento puede soplar a lo largo de la pluma o de lado: se elige encima del mapa." : " Si subes el viento, encima del mapa se puede elegir que sople de lado.");
      const sal = [];
      if (peor.en !== "contrapluma") {
        const plu = peor.en === "pluma", D = window.ANSYS_GRUA[peor.id], a = axiles(D, peor), pf = D.perfiles, w = peor.lado, donde = "Axil (kN) entre " + nf(peor.a, 1) + " y " + nf(peor.b, 1) + (plu ? " m del mástil" : " m de altura");
        if (w) sal.push(tabla([donde, "Lado del que viene el viento", "Lado contrario"], plu ? [["Cordón de arriba", cel(a.arriba)], ["Cordón de abajo", cel(a["abajo-"]), cel(a["abajo+"])], ["Diagonal corta", cel(a["corta2-"]), cel(a["corta2+"])], ["Diagonal larga", cel(a["larga2-"]), cel(a["larga2+"])], ["Diagonal entre los cordones de abajo", cel(a.bajo2, true)]] : [["Cordón del lado de la pluma", cel(a["pluma-"]), cel(a["pluma+"])], ["Cordón del lado del lastre", cel(a["contra-"]), cel(a["contra+"])], ["Diagonal más cargada", cel(Math.max(...Object.keys(a).filter((k) => /^cara/.test(k)).map((k) => Math.abs(a[k]))), true)]]));
        else sal.push(tabla([donde, "Ansys", "A mano"], mano(peor).map(([n, c, v, d]) => [n, cel(a[c], d), cel(v, d)])));
        sal.push(P((hay > 1 ? "Es el panel más cargado de la zona: " : "En su centro: ") + (plu ? "M " + ff(peor.M) + " kN·m y T " + ff(peor.V0) + " kN" : "N " + ff(peor.N) + " kN, M " + ff(peor.M) + " kN·m y T " + ff(peor.V) + " kN") + (w ? "; de lado, M " + ff(w.L) + " kN·m, T " + ff(w.H) + " kN y torsor " + ff(w.T) + " kN·m. " : ". ") + (peor.id === "pluma-4" ? "Aquí la pluma baja en cuña, y se calculó con su altura media: la diferencia con el cálculo a mano es mayor. " : "") + (!w && peor.R?.some((v) => v) ? "Tiene ruedas del carro encima: además del axil, los cordones de abajo se flectan entre nudos, y eso solo lo recoge Ansys. " : "") + "Perfiles supuestos: tubo cuadrado de " + (plu ? tubo(pf.arriba) + " arriba y de " + tubo(pf.abajo) + " abajo" : tubo(pf.cordon) + " en los cordones") + ", y redondo de " + red(pf.diagonal) + " en las diagonales" + (plu ? " y de " + red(pf.entre_cordones_de_abajo) + " entre los cordones de abajo" : "") + "."));
      }
      if (salto) sal.push(P("Las piezas de la pluma y sus longitudes son las de la ficha de Liebherr. Los tubos son supuestos, porque la ficha no los da, así que el cambio real de tensión en cada unión puede ser distinto. Tampoco están los refuerzos de las uniones."));
      if (con) { const D = window.ANSYS_GRUA.contrapluma, a = axiles(D, con); sal.push(tabla(["Contrapluma, axil (kN)", "Ansys", "A mano"], mano(con).map(([n, c, v]) => [n, cel(a[c]), cel(v)])), P("Se calculó entera, con el lastre repartido entre las dos vigas y articulada en el mástil. Perfiles supuestos: vigas HEA 280, unidas por chapas, y tirantes de tubo redondo de " + red(D.perfiles.tirante) + "."), P("La unión del tirante con la viga también es supuesta: una orejeta de " + nf(D.perfiles.orejeta_espesor) + " mm soldada a la viga, un bulón de " + nf(D.perfiles.bulon_diametro) + " mm en el que el tirante puede girar y una horquilla de " + D.perfiles.horquilla + " mm en el extremo del tubo. El rojo en el borde de los agujeros es una concentración de tensión: llega a unos 420 MPa en una franja muy estrecha, pero la media de la chapa es de unos 150 MPa. En un acero dúctil plastifica solo esa franja y la fuerza se reparte, así que el pico no indica por sí solo una rotura. La orejeta y la horquilla se dibujan por su plano medio, y por eso se ve un hueco entre ellas.")); }
      if (ld) sal.push(P("El viento de lado empuja en perpendicular al dibujo: flecta la pluma y el mástil en horizontal y, como la pluma es más larga que la contrapluma, también tuerce el mástil. Solo cambia el mapa y esta tabla. Los diagramas y las comprobaciones de la grúa siguen con el viento a lo largo de la pluma. El área expuesta es una estimación hecha con los perfiles supuestos, y no se cuenta el viento sobre la carga colgada."));
      if (q.nudo) sal.push(P("Falta la pieza de giro, donde se unen la pluma, la contrapluma y el mástil. La ficha no indica cómo es, así que no se ha calculado."));
      sal.push(P("El cálculo es elástico y lineal: no incluye el pandeo de las barras ni la plastificación. Junto a las soldaduras, la tensión depende del tamaño de la malla: indica dónde se concentra, no cuánto vale exactamente." + (rued ? " Cada rueda se aplica repartida, así que el aplastamiento local bajo ella tampoco está." : ""))); tb.replaceChildren(...sal);
    }
    return { el, vto, info, pinta, st, get motor() { return mt; }, get vista() { return vis; } };
  }
  return { paneles, crea, axiles, factores, pide, archivos, NZ };
})();
