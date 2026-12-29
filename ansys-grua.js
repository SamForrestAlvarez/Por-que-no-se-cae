// La zona rodeada de la grúa, calculada en Ansys: mapa de von Mises en 3D, con los esfuerzos que tiene cada panel en ese momento.
// Cada tramo tipo se calculó una vez para N, V y M unidad. La tarjeta gráfica suma las seis componentes de cada caso y después obtiene von Mises.
window.AnsysGrua = (() => {
  "use strict";
  const mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−");
  const { canto, SA, NB, H } = Grua.modelo, HP = 1.2, Y0 = H - HP; // Y0: altura del cordón de abajo de la pluma
  const NZ = [...Array.from({ length: 12 }, (_, i) => i), ...Array.from({ length: 25 }, (_, i) => 12 + i * 0.975)]; // nudos del mástil
  // Tramos de la pluma con los mismos perfiles, en metros desde el eje del mástil
  const TRAMOS = [["pluma-1", 10.77], ["pluma-2", 20.77], ["pluma-3", 25.77], ["pluma-4", 35.77], ["pluma-5", 51]];
  const TOPE = 275, PASO = 25, BANDAS = [[88, 58, 146], [66, 104, 226], [62, 155, 254], [27, 215, 208], [70, 248, 132], [166, 253, 60], [225, 221, 55], [254, 163, 49], [240, 91, 18], [195, 36, 3], [122, 4, 3]];

  const pedidos = {}, pide = (id) => (pedidos[id] ||= new Promise((ok, mal) => { if (window.ANSYS_GRUA?.[id]) return ok(); const s = mk("script"); s.src = "ansys-grua-datos-" + id + ".js" + (/github\.io$/.test(location.hostname) ? "?v=1" : ""); /* súbelo al cambiar los datos */ s.onload = ok; s.onerror = () => { delete pedidos[id]; s.remove(); mal(); }; document.head.append(s); }));
  const lee = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer; // enteros de 16 bits, el byte bajo primero, como en todos los equipos actuales
  const cruza = (v, n, e, k, desde = 0) => { const o = new v.constructor(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) o[4 * i + j] = v[(desde + j) * n + i]; return o; }; // de columnas a filas de 4, alineadas para la tarjeta

  // ---------- Qué paneles hay en la zona y qué esfuerzos tiene cada uno ----------
  // e: { panel(k), cuna(x), mastil(z) } en kN y m
  function paneles(q, e) {
    const l = [];
    if (q.P) for (let k = 0; k < NB.length - 1; k++) {
      const a = NB[k], b = NB[k + 1], c = (a + b) / 2, c0 = Math.max(a, q.P[0]), c1 = Math.min(b, q.P[1]); if (c1 - c0 < 0.02) continue; const h = canto(c), { M, V } = e.panel(k);
      l.push({ en: "pluma", id: TRAMOS.find((t) => c < t[1])[0], k, a, b, c, c0, c1, ha: canto(a + 1e-3), hb: canto(b - 1e-3), h, N: 0, V: V - e.cuna(c), M, V0: V, ref: Math.abs(M) / h });
    }
    if (q.T) for (let k = 0; k < NZ.length - 1; k += 2) {
      const a = NZ[k], b = NZ[k + 2], c = (a + b) / 2, c0 = Math.max(a, q.T[0]), c1 = Math.min(b, q.nudo ? Math.min(q.T[1], Y0) : q.T[1]); if (c1 - c0 < 0.02) continue; const s = e.mastil(c);
      l.push({ en: "mástil", id: "mastil", k, a, b, c, c0, c1, N: s.N, V: s.T, M: -s.M, ref: Math.abs(s.N) / 4 + Math.abs(s.M) / 2.16 });
    }
    return l;
  }
  const factores = (D, p) => [p.N / 100, p.V / 10, (p.M / 100) * (p.en === "pluma" ? D.alto / 1000 / p.h : 1)]; // el axil de los cordones es M/alto: se corrige el alto del modelo al de este panel
  const axiles = (D, p) => { const o = {}, f = factores(D, p); ["N", "V", "M"].forEach((k, i) => { for (const b in D.axiles[k]) o[b] = (o[b] || 0) + f[i] * D.axiles[k][b]; }); return o; };

  // ---------- Dibujo con WebGL ----------
  const VS = `#version 300 es
  precision highp float;
  in vec3 aP; in vec3 aN1; in vec3 aN2; in vec3 aV1; in vec3 aV2; in vec3 aM1; in vec3 aM2;
  uniform vec3 uMin, uF, uE, uClip; uniform vec4 uEje; uniform vec3 uAlto; uniform mat3 uR; uniform vec3 uC; uniform vec4 uVis;
  out vec3 vW; out float vS; out float vD;
  void main() {
    vec3 p = aP * 0.1 + uMin; float s = (uClip.z > 0.5 ? p.y : p.x), u = uEje.x + (s - uEje.y) * uEje.z; vec3 w;
    if (uClip.z > 0.5) w = vec3(p.x * 0.001, u, p.z * 0.001);
    else { float h = mix(uAlto.x, uAlto.y, (u - uEje.x) / uEje.w); w = vec3(u, uClip.x + p.y * 0.001 + (h - uAlto.z) * clamp(p.y * 0.001 / uAlto.z, 0., 1.), p.z * 0.001); }
    vec3 d = aN1 * uE.x * uF.x + aV1 * uE.y * uF.y + aM1 * uE.z * uF.z, t = aN2 * uE.x * uF.x + aV2 * uE.y * uF.y + aM2 * uE.z * uF.z;
    vS = sqrt(.5 * ((d.x - d.y) * (d.x - d.y) + (d.y - d.z) * (d.y - d.z) + (d.z - d.x) * (d.z - d.x)) + 3. * dot(t, t));
    vec3 q = uR * (w - uC); vW = q; vD = u; gl_Position = vec4(q.x * uVis.x, q.y * uVis.y, -q.z * uVis.z, 1.);
  }`, FS = `#version 300 es
  precision highp float;
  in vec3 vW; in float vS; in float vD; uniform vec2 uCorte; uniform bool uPick; uniform vec3 uB[11]; uniform vec4 uVis; out vec4 c;
  void main() {
    if (vD < uCorte.x || vD > uCorte.y) discard;
    if (uPick) { float v = min(vS, 6000.) / 6000. * 65535., z = clamp(vW.z * uVis.z * .5 + .5, 0., 1.) * 65535.; c = vec4(floor(v / 256.) / 255., mod(floor(v), 256.) / 255., floor(z / 256.) / 255., mod(floor(z), 256.) / 255.); return; }
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float l = .66 + .34 * abs(dot(n, normalize(vec3(-.35, .5, .8)))); if (!gl_FrontFacing) l *= .62;
    c = vec4(uB[int(clamp(floor(vS / ${PASO}.), 0., 10.))] * l, 1.);
  }`;
  function motor(cv) {
    const g = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true }); if (!g) return null;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(o)); return o; };
    const pr = g.createProgram(), AT = ["aP", "aN1", "aN2", "aV1", "aV2", "aM1", "aM2"]; g.attachShader(pr, sh(g.VERTEX_SHADER, VS)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS)); AT.forEach((a, i) => g.bindAttribLocation(pr, i, a)); g.linkProgram(pr); g.useProgram(pr);
    const U = {}; for (const u of ["uMin", "uF", "uE", "uClip", "uEje", "uAlto", "uR", "uC", "uVis", "uCorte", "uPick", "uB"]) U[u] = g.getUniformLocation(pr, u); g.uniform3fv(U.uB, BANDAS.flat().map((v) => v / 255));
    g.enable(g.DEPTH_TEST); const piezas = {}; let fb = null, fw = 0, fh = 0;
    function pieza(id) { // sube a la tarjeta la malla y las tensiones de un tramo, una sola vez
      if (piezas[id]) return piezas[id]; const d = window.ANSYS_GRUA[id], n = d.n, va = g.createVertexArray(); g.bindVertexArray(va);
      const pon = (i, datos, tipo) => { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, datos, g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, tipo, false, 8, 0); };
      pon(0, cruza(new Uint16Array(lee(d.x)), n, 0, 3), g.UNSIGNED_SHORT); const e = [0, 0, 0]; ["N", "V", "M"].forEach((c, j) => { const q = d.casos[c]; if (!q) return; const v = new Int16Array(lee(q.s)); e[j] = q.e; pon(1 + 2 * j, cruza(v, n, 0, 3), g.SHORT); pon(2 + 2 * j, cruza(v, n, 0, 3, 3), g.SHORT); });
      const t = new Uint16Array(lee(d.t)), o = new Uint16Array(t.length); for (let i = 0; i < d.nt; i++) for (let j = 0; j < 3; j++) o[3 * i + j] = t[j * d.nt + i]; g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, o, g.STATIC_DRAW); g.bindVertexArray(null);
      return (piezas[id] = { va, e, n: o.length });
    }
    function pasa(l, v, pick) {
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.uniformMatrix3fv(U.uR, false, v.R); g.uniform3fv(U.uC, v.C); g.uniform4f(U.uVis, ...v.vis, 0); g.uniform1i(U.uPick, pick ? 1 : 0);
      for (const p of l) {
        const d = window.ANSYS_GRUA[p.id], q = pieza(p.id), m = p.en === "mástil"; g.bindVertexArray(q.va); g.uniform3fv(U.uMin, d.min); g.uniform3fv(U.uE, q.e); g.uniform3fv(U.uF, factores(d, p));
        g.uniform4f(U.uEje, p.a, d.cx - d.panel / 2, (p.b - p.a) / d.panel, p.b - p.a); g.uniform3f(U.uClip, Y0, 0, m ? 1 : 0); g.uniform3f(U.uAlto, p.ha || 0, p.hb || 0, d.alto / 1000); g.uniform2f(U.uCorte, p.c0, p.c1); g.drawElements(g.TRIANGLES, q.n, g.UNSIGNED_SHORT, 0);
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
  function crea() {
    const el = mk("div", "ag"), caja = mk("div", "ag-m"), cv = mk("canvas"), lec = mk("span", "ag-l"), ver = mk("div", "zch ag-v"), esca = mk("div", "ag-e"), tit = mk("p", "ag-t", "Tensión de von Mises, en MPa"), aviso = mk("p", "meta"), tb = mk("div", "zt"), zoom = mk("div", "ag-z"), guia = mk("span", "ag-g", "Arrastra para girar");
    cv.setAttribute("role", "img"); cv.tabIndex = 0; caja.append(cv, lec, guia, zoom); lec.hidden = true;
    const bar = mk("div", "ag-b"), nums = mk("div", "ag-n"); for (const c of BANDAS) { const i = mk("i"); i.style.background = `rgb(${c})`; bar.append(i); } for (const v of [0, 50, 100, 150, 200, 250]) { const s = mk("span", null, String(v)); s.style.left = (100 * v) / TOPE + "%"; nums.append(s); } esca.append(tit, bar, nums);
    const INI = { yaw: -0.42, pit: 0.2 }, st = { ...INI, z: 1, C: null, v: "todo", cl: "" }; let mt, l = [], peor = null, caj = null, pend = false, vis = null;
    const boton = (t, f, donde, et) => { const b = mk("button", "alt", t); b.type = "button"; if (et) b.setAttribute("aria-label", et); b.onclick = f; donde.append(b); return b; };
    function nudo(arriba) { // el nudo más cargado de los que quedan dentro de la zona: el del panel más cargado puede haber quedado fuera del corte
      const v = l.filter((p) => p.en === "pluma"); if (!v.length) return null; const x0 = v[0].c0, x1 = v.at(-1).c1, m = Math.min(0.15, (x1 - x0) / 4); let r = null;
      for (const p of v) for (const x of arriba ? [p.a + SA(p.a)] : [p.a, p.b]) if (x > x0 + m && x < x1 - m && (!r || p.ref > r.ref)) r = { x, ref: p.ref }; return r && r.x;
    }
    const enfoca = (v) => { st.v = v; Object.assign(st, INI, { z: 1, C: null }); if (v !== "todo") { const p = peor, a = v === "arriba", x = p.en === "pluma"; const n = x && nudo(a); if (x && !n) return enfoca("todo"); st.C = !x ? [0.54, Math.min(p.c1, Math.max(p.c0, p.c)), 0.54] : a ? [n, Y0 + canto(n), 0] : [n, Y0, 0.505]; st.pit = a ? -0.5 : 0.45; st.z = 0; } repinta(); };
    const bT = boton("Zona entera", () => enfoca("todo"), ver), bA = boton("Nudo de arriba", () => enfoca("arriba"), ver), bB = boton("Nudo de abajo", () => enfoca("abajo"), ver);
    const acerca = (f) => { const e = escala(); st.z = Math.max(0.6, Math.min(60, (st.z || e.k / e.k0) * f)); if (!st.C) st.C = caj.c; repinta(); }; boton("+", () => acerca(1.5), zoom, "Acercar"); boton("−", () => acerca(1 / 1.5), zoom, "Alejar");
    el.append(caja, esca, aviso, tb);
    const repinta = () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; dibuja(); }); } };
    const giro = (y, p) => { const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p); return [[cy, 0, sy], [sy * sp, cp, -cy * sp], [-sy * cp, sp, cy * cp]]; }; // filas: derecha, arriba y hacia quien mira
    function escala() { // píxeles por metro para que quepa la zona con la vista inicial
      const W = caja.clientWidth, A = caja.clientHeight, R = giro(INI.yaw, INI.pit); let u = 0, v = 0; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const p = [x * caj.d[0], y * caj.d[1], z * caj.d[2]], t = R.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]); u = Math.max(u, Math.abs(t[0])); v = Math.max(v, Math.abs(t[1])); }
      const k0 = Math.min((W - 24) / 2 / u, (A - 24) / 2 / v); return { k0, k: st.z ? k0 * st.z : Math.min(W, A) / 0.75, W, A };
    }
    function dibuja() {
      if (!mt || !l.length || !caja.clientWidth) return; bT.setAttribute("aria-pressed", String(st.v === "todo")); bA.setAttribute("aria-pressed", String(st.v === "arriba")); bB.setAttribute("aria-pressed", String(st.v === "abajo"));
      const { k, W, A } = escala(), r = Math.min(2, devicePixelRatio || 1), w = Math.round(W * r), h = Math.round(A * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const R = giro(st.yaw, st.pit), m = [0, 1, 2].flatMap((c) => R.map((f) => f[c])), fondo = 1 / (2 * Math.hypot(...caj.d) + 1.5); vis = { R: m, f: R, C: st.C || caj.c, vis: [(2 * k) / W, (2 * k) / A, fondo], k, W, A }; mt.pinta(l, vis);
    }
    const punto = (e) => { const b = cv.getBoundingClientRect(), r = cv.width / b.width; return mt && vis && l.length ? mt.lee(l, vis, Math.round((e.clientX - b.left) * r), Math.round((e.clientY - b.top) * r)) : null; };
    let pl = false; const lectura = (e) => { if (pl) return; pl = true; requestAnimationFrame(() => { pl = false; const p = punto(e); lec.hidden = !p; if (p) lec.textContent = p.s > TOPE ? "más de " + TOPE + " MPa" : nf(p.s) + " MPa"; }); };
    // un dedo o el ratón giran; dos dedos acercan y desplazan
    const ded = new Map(); let ini = null; const mueve = (dx, dy) => { const f = vis.f; st.C = [0, 1, 2].map((i) => (st.C || caj.c)[i] - (dx * f[0][i] - dy * f[1][i]) / vis.k); };
    const toma = () => { const p = [...ded.values()]; ini = p.length > 1 ? { d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), c: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] } : p.length ? { c: p[0], n: 0 } : null; };
    cv.addEventListener("pointerdown", (e) => { if (e.button || !vis) return; cv.setPointerCapture(e.pointerId); ded.set(e.pointerId, [e.clientX, e.clientY]); toma(); lectura(e); });
    cv.addEventListener("pointermove", (e) => {
      if (!ded.has(e.pointerId)) { if (!ded.size) lectura(e); return; } ded.set(e.pointerId, [e.clientX, e.clientY]); const a = ini; toma(); const dx = ini.c[0] - a.c[0], dy = ini.c[1] - a.c[1];
      if (ini.d) { if (!st.z) st.z = vis.k / escala().k0; st.z = Math.max(0.6, Math.min(60, (st.z * ini.d) / Math.max(1, a.d || ini.d))); mueve(dx, dy); } else if (e.shiftKey) mueve(dx, dy); else { st.yaw += dx * 0.009; st.pit = Math.max(-1.57, Math.min(1.57, st.pit + dy * 0.009)); }
      ini.n = (a.n || 0) + Math.abs(dx) + Math.abs(dy); if (ini.n > 4) { lec.hidden = true; guia.hidden = true; } repinta();
    });
    for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, (e) => { ded.delete(e.pointerId); toma(); }); cv.addEventListener("pointerleave", () => { if (!ded.size) lec.hidden = true; });
    cv.addEventListener("wheel", (e) => { if (!e.ctrlKey || !vis) return; e.preventDefault(); acerca(Math.exp(-e.deltaY * 0.01)); }, { passive: false });
    cv.addEventListener("dblclick", (e) => { const p = punto(e); if (!p) return; const b = cv.getBoundingClientRect(), u = (e.clientX - b.left - vis.W / 2) / vis.k, v = (vis.A / 2 - (e.clientY - b.top)) / vis.k, f = vis.f; if (!st.z) st.z = vis.k / escala().k0; st.C = vis.C.map((c, i) => c + f[0][i] * u + f[1][i] * v + f[2][i] * p.z); acerca(2); });
    cv.addEventListener("keydown", (e) => { const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (d) { e.preventDefault(); st.yaw += d[0]; st.pit = Math.max(-1.57, Math.min(1.57, st.pit + d[1])); repinta(); } else if (e.key === "+" || e.key === "-") acerca(e.key === "+" ? 1.3 : 1 / 1.3); });
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); mt = undefined; }); cv.addEventListener("webglcontextrestored", () => { mt = motor(cv); repinta(); }); new ResizeObserver(repinta).observe(caja);

    // q: zona; lp: paneles(); mano(p): axiles a mano del panel p; clave: identifica la zona, para no perder el giro al mover la carga
    let turno = 0; async function pinta(q, lp, mano, clave) {
      const yo = ++turno, ids = [...new Set(lp.map((p) => p.id))]; if (ids.some((i) => !window.ANSYS_GRUA?.[i])) { l = []; aviso.textContent = "Cargando los resultados de Ansys…"; tb.replaceChildren(); } try { await Promise.all(ids.map(pide)); } catch { if (yo === turno) aviso.textContent = "No se han podido cargar los resultados. Recarga la página."; return; } if (yo !== turno) return;
      if (!mt) { try { mt = motor(cv); } catch { mt = null; } if (!mt) { caja.hidden = esca.hidden = true; } } l = lp; peor = lp.reduce((a, b) => (b.ref > a.ref ? b : a)); const plu = lp.filter((p) => p.en === "pluma"), mas = lp.filter((p) => p.en === "mástil");
      const X = [], Y = []; if (plu.length) { X.push(plu[0].c0, plu.at(-1).c1); Y.push(Y0 - 0.05, Y0 + Math.max(...plu.map((p) => p.ha)) + 0.07); } if (mas.length) { X.push(-0.6, 0.6); Y.push(mas[0].c0, mas.at(-1).c1); } const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); caj = { c: [(x0 + x1) / 2, (y0 + y1) / 2, 0], d: [(x1 - x0) / 2, (y1 - y0) / 2, mas.length ? 0.6 : 0.555] };
      const W = caja.clientWidth || 400; caja.style.height = (y1 - y0 > x1 - x0 ? 390 : Math.round(Math.min(330, Math.max(230, W * 0.7)))) + "px"; if (clave !== st.cl) { st.cl = clave; Object.assign(st, INI, { z: 1, C: null, v: "todo" }); } bA.hidden = peor.en !== "pluma" || !nudo(true); bB.hidden = peor.en === "pluma" && !nudo(false); if ((st.v === "arriba" && bA.hidden) || (st.v === "abajo" && bB.hidden)) Object.assign(st, INI, { z: 1, C: null, v: "todo" }); bB.textContent = peor.en === "pluma" ? "Nudo de abajo" : "Nudo";
      cv.setAttribute("aria-label", "Zona rodeada en 3D, con la tensión de von Mises en color"); const D = window.ANSYS_GRUA[peor.id], a = axiles(D, peor), u = peor.en === "pluma" ? "m del mástil" : "m de altura", ff = (v) => nf(Math.abs(v), Math.abs(v) < 99.95 ? 1 : 0);
      aviso.replaceChildren((lp.length > 1 ? "Son " + lp.length + " paneles, cada uno con sus esfuerzos en este momento. " : "Es un solo panel. ") + (q.K || q.nudo ? "Falta " + [q.K && "la contrapluma", q.nudo && "la pieza de giro"].filter(Boolean).join(" y ") + ": todavía no está" + (q.K && q.nudo ? "n calculadas" : " calculada") + " en Ansys. " : "") + "El color indica cuánta tensión hay, no si es tracción o compresión. Junto a las soldaduras, el valor depende del tamaño de la malla: indica dónde se concentra la tensión, no cuánto vale exactamente. " + (matchMedia("(pointer:coarse)").matches ? "Toca un punto para leer su tensión y separa dos dedos para acercarte." : "Señala un punto para leer su tensión y haz doble clic para acercarte a él."));
      const cel = (v, d) => (Math.abs(v) < 0.05 ? "0" : mk("b", d ? null : v > 0 ? "t-r" : "t-b", (d ? "±" : v > 0 ? "+" : "−") + ff(v))), t = mk("table"), b = mk("tbody"), fila = (l, th) => { const r = mk("tr"); l.forEach((v, i) => { const x = mk(th || !i ? "th" : "td"); x.append(v); r.append(x); }); return r; }, h = mk("thead"); h.append(fila(["Axil (kN) entre " + nf(peor.a, 1) + " y " + nf(peor.b, 1) + " " + u, "Ansys", "A mano"], true));
      for (const [n, c, v, d] of mano(peor)) b.append(fila([n, cel(a[c], d), cel(v, d)])); t.append(h, b); const pf = D.perfiles, tubo = (p) => nf(p[0], 0) + " × " + nf(p[1], p[1] % 1 ? 1 : 0) + " mm", red = (p) => nf(p[0], 1) + " × " + nf(p[1], p[1] % 1 ? 1 : 0) + " mm";
      tb.replaceChildren(t, mk("p", "meta", (lp.length > 1 ? "Es el panel más cargado de la zona: " : "En su centro: ") + (peor.en === "pluma" ? "M " + ff(peor.M) + " kN·m y T " + ff(peor.V0) + " kN. " : "N " + ff(peor.N) + " kN, M " + ff(peor.M) + " kN·m y T " + ff(peor.V) + " kN. ") + "Perfiles supuestos: tubo cuadrado de " + (pf.cordon ? tubo(pf.cordon) + " en los cordones" : tubo(pf.arriba) + " arriba y de " + tubo(pf.abajo) + " abajo") + ", y redondo de " + red(pf.diagonal) + " en las diagonales. " + (peor.en === "pluma" ? (peor.id === "pluma-4" ? "Aquí la pluma baja en cuña, y se calculó con su altura media: la diferencia con el cálculo a mano es mayor. " : "") + "No se cuenta la flexión que producen las ruedas del carro en los cordones de abajo, ni el viento de lado. " : "No se cuenta la torsión. "))); dibuja();
    }
    return { el, ver, pinta, st, get motor() { return mt; }, get vista() { return vis; } };
  }
  return { paneles, crea, axiles, factores, pide, NZ };
})();
