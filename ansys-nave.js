// Las piezas y las uniones de la nave, calculadas en Ansys: von Mises en 3D con los esfuerzos que tiene cada pieza en ese momento.
// Cada pieza se calculó una vez para cada esfuerzo unidad (los datos salen de herramientas/nave.py). La tarjeta gráfica suma las tensiones de cada caso por su factor y después obtiene von Mises.
// Una pieza es { id, f: { caso: factor }, g: giro en el plano del pórtico (radianes), o: [x, y, z] en milímetros, m: -1 si es el espejo, t: chapas que se dibujan (todas si falta), marco: chapas que tienen que caber en la vista }.
window.AnsysNave = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const nf = (v, d = 0) => v.toLocaleString("es-ES", { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: "min2" }).replace("-", "−");
  const FY = 275, NC = 12, /* casos por pieza, como mucho */ FH = 5, /* final de la escala del hormigón, MPa */ TIPO = { zapata: 1, pernos: 2, fisuras: 3, barras: 4 } /* las dos últimas, del pie de hormigón: su color no es von Mises, sino cuánto se ha abierto el hormigón y la tensión de cada barra */, BA = [[150, 156, 166], [24, 92, 170], [196, 28, 38]] /* barras: sin tensión, tracción y compresión */, HO = [[226, 221, 211], [186, 128, 66], [88, 42, 20]], CEDE = [92, 96, 104], COL = [[48, 18, 59], [70, 98, 216], [54, 170, 249], [26, 228, 182], [114, 254, 94], [199, 239, 52], [250, 186, 57], [245, 124, 30], [203, 42, 4], [122, 4, 3]];
  const pedidos = {}, pide = (id) => (pedidos[id] ||= new Promise((ok, mal) => { if (window.ANSYS_NAVE?.[id]) return ok(); const s = mk("script"); s.src = "ansys-nave-datos-" + id + ".js" + (/github\.io$/.test(location.hostname) ? "?v=1" : ""); /* súbelo al cambiar los datos */ s.onload = ok; s.onerror = () => { delete pedidos[id]; s.remove(); mal(); }; document.head.append(s); }));
  function lee(s, n, k) { // k columnas de n enteros de 16 bits, guardados como diferencias y con los bytes bajos y altos separados
    const b = atob(s), m = n * k, o = new Uint16Array(m); for (let c = 0, i = 0; c < k; c++) { let v = 0; for (let e = 0; e < n; e++, i++) { v = (v + (b.charCodeAt(i) | (b.charCodeAt(m + i) << 8))) & 65535; o[i] = v; } } return o;
  }
  const abiertos = {}; function abre(id) { // la malla y, cuando hagan falta, las tensiones de cada caso
    if (abiertos[id]) return abiertos[id]; const d = window.ANSYS_NAVE[id], x = lee(d.x, d.n, 3), t = lee(d.t, d.nt, 3), c = {};
    return (abiertos[id] = { d, x, t, p: (i, j) => d.min[j] + x[j * d.n + i] * d.esc, s: (k) => (c[k] ||= new Int16Array(lee(d.casos[k].s, d.n, d.k).buffer)) });
  }
  function vm(q, f, i) { // von Mises en un nudo, en MPa
    const { d } = q, t = [0, 0, 0, 0, 0, 0]; for (const k in f) if (f[k] && d.casos[k]) { const s = q.s(k), g = f[k] * d.casos[k].e; for (let j = 0; j < d.k; j++) t[j] += g * s[j * d.n + i]; }
    return d.k === 3 ? Math.sqrt(t[0] ** 2 + t[1] ** 2 - t[0] * t[1] + 3 * t[2] ** 2) : Math.sqrt(0.5 * ((t[0] - t[1]) ** 2 + (t[1] - t[2]) ** 2 + (t[2] - t[0]) ** 2) + 3 * (t[3] ** 2 + t[4] ** 2 + t[5] ** 2));
  }
  // El alma del pilar dentro de la unión: la tensión máxima y la parte que supera 275 MPa. Se dejan fuera los 8 mm junto a las otras chapas
  function alma(id, f) {
    const q = abre(id), { d } = q; if (!q.al) { const g = (n) => d.grupos.find((e) => e[0] === n), r = g("rigidizador"), a = g("alma del pilar"), yi = q.p(r[2], 1), e = (d.perfil.h - d.perfil.tf) / 2 - 8; q.al = []; for (let i = a[2]; i < a[3]; i++) if (q.p(i, 1) > yi + 8 && Math.abs(q.p(i, 0)) < e) q.al.push(i); }
    let m = 0, n = 0; for (const i of q.al) { const v = vm(q, f, i); if (v > m) m = v; if (v > FY) n++; } return { max: m, cede: n / q.al.length };
  }

  // La tensión máxima de unas chapas, en MPa. vale(x, y, z): qué nudos se cuentan
  const maxima = (id, f, gs, vale) => { const q = abre(id); let m = 0; for (const e of q.d.grupos) if (gs ? gs.includes(e[0]) : !TIPO[e[0]]) for (let i = e[2]; i < e[3]; i++) if (!vale || vale(q.p(i, 0), q.p(i, 1), q.p(i, 2))) m = Math.max(m, vm(q, f, i)); return m; };

  // ---------- Dibujo con WebGL ----------
  const VS = `#version 300 es
  precision highp float;
  precision highp isampler2D;
  in vec3 aP; uniform isampler2D uS; uniform float uF[12]; uniform int uFila, uK; uniform vec3 uMin, uO, uC; uniform vec2 uG; uniform float uEsc, uM, uLin, uDef; uniform mat3 uR; uniform vec4 uVis;
  out vec3 vW; out float vS;
  void main() {
    vec3 p = aP * uEsc + uMin; float a = 0., s1 = 0.; vec3 d = vec3(0.), t = vec3(0.);
    if (uLin == 0. || uDef > 0.) for (int c = 0; c < 12; c++) if (uF[c] != 0.) { int g = gl_VertexID * uK; ivec2 q = ivec2(g & 2047, (g >> 11) + c * uFila); d += uF[c] * vec3(texelFetch(uS, q, 0).xyz); if (uK == 2) t += uF[c] * vec3(texelFetch(uS, q + ivec2(1, 0), 0).xyz); }
    vS = uK == 1 ? sqrt(d.x * d.x + d.y * d.y - d.x * d.y + 3. * d.z * d.z) : sqrt(.5 * ((d.x - d.y) * (d.x - d.y) + (d.y - d.z) * (d.y - d.z) + (d.z - d.x) * (d.z - d.x)) + 3. * dot(t, t));
    if (uDef > 0.) { vS = d.x; p += t * uDef; } // pie de hormigón: la segunda mitad de cada nudo es su movimiento
    p.xy = vec2(uG.x * p.x - uG.y * p.y, uG.y * p.x + uG.x * p.y); p += uO; p.x *= uM; vec3 q = uR * (p - uC); vW = q; gl_Position = vec4(q.x * uVis.x, q.y * uVis.y, -(q.z + uLin) * uVis.z, 1.);
  }`, FS = `#version 300 es
  precision highp float;
  in vec3 vW; in float vS; uniform bool uPick; uniform float uTope, uLin; uniform vec3 uB[10], uCede, uH[3], uBa[3]; uniform int uTipo; uniform vec4 uVis; out vec4 c;
  void main() {
    if (uLin > 0.) { c = vec4(.05, .055, .07, 1.) * .62; return; }
    if (uPick) { float v = uTipo == 0 ? min(vS, 5000.) * 6. : uTipo == 1 || uTipo == 3 ? 32768. + clamp(vS, 0., 100.) * 300. : uTipo == 4 ? (vS * 20. + 600.) * 6. : 65535., z = clamp(vW.z * uVis.z * .5 + .5, 0., 1.) * 65535.; c = vec4(floor(v / 256.) / 255., mod(floor(v), 256.) / 255., floor(z / 256.) / 255., mod(floor(z), 256.) / 255.); return; }
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float l = .74 + .26 * abs(dot(n, normalize(vec3(-.3, .45, .85)))), t = clamp(vS / uTope, 0., 1.) * 9.; int i = int(min(floor(t), 8.));
    if (uTipo == 2) { c = vec4(vec3(.72, .76, .82) * l, 1.); return; }
    if (uTipo == 4) { float b = clamp(vS / 25., -1., 1.); c = vec4(mix(uBa[0], b > 0. ? uBa[1] : uBa[2], pow(abs(b), .6)) * l, 1.); return; }
    if (uTipo == 1 || uTipo == 3) { float h = clamp(vS / 5., 0., 1.) * 2.; c = vec4((h < 1. ? mix(uH[0], uH[1], h) : mix(uH[1], uH[2], h - 1.)) * l, 1.); return; }
    c = vec4((vS > 275. ? uCede : mix(uB[i], uB[i + 1], t - float(i))) * l, 1.);
  }`;
  function motor(cv) {
    const g = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true }); if (!g) return null;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(o)); return o; };
    const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, VS)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS)); g.bindAttribLocation(pr, 0, "aP"); g.linkProgram(pr); g.useProgram(pr);
    const U = {}; for (const u of ["uF", "uS", "uFila", "uK", "uMin", "uO", "uC", "uEsc", "uM", "uLin", "uR", "uVis", "uPick", "uTope", "uB", "uCede", "uG", "uH", "uTipo", "uDef", "uBa"]) U[u] = g.getUniformLocation(pr, u); g.uniform3fv(U.uB, COL.flat().map((v) => v / 255)); g.uniform3fv(U.uCede, CEDE.map((v) => v / 255)); g.uniform3fv(U.uH, HO.flat().map((v) => v / 255)); g.uniform3fv(U.uBa, BA.flat().map((v) => v / 255)); g.uniform1i(U.uS, 0);
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); const piezas = {}; let fb = null, fw = 0, fh = 0;
    function pieza(id) { // sube a la tarjeta la malla de una pieza, una sola vez, y deja sitio para las tensiones de sus casos
      if (piezas[id]) return piezas[id]; const q = abre(id), { d, x, t } = q, n = d.n, P = new Uint16Array(4 * n), o = new Uint16Array(3 * d.nt), k = d.k / 3, cs = Object.keys(d.casos), fila = Math.ceil((n * k) / 2048), va = g.createVertexArray(), tx = g.createTexture();
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) P[4 * i + j] = x[j * n + i]; for (let i = 0; i < d.nt; i++) { for (let j = 0; j < 3; j++) o[3 * i + j] = t[j * d.nt + i]; }
      const bs = [], bg = [], nor = (i) => { const [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((e) => x[e * n + o[3 * i + j]])), u = b.map((v, e) => v - a[e]), w = c.map((v, e) => v - a[e]), r = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...r) || 1; return r.map((v) => v / l); };
      for (const e of d.grupos) { // borde de cada chapa: los lados que solo tiene un triángulo y, en la zapata, también las aristas
        const lados = new Map(), z = TIPO[e[0]] === 1 || TIPO[e[0]] === 3; for (let i = e[4]; i < e[5]; i++) { const m = z ? nor(i) : null; for (let j = 0; j < 3; j++) { const a = o[3 * i + j], b = o[3 * i + ((j + 1) % 3)], c = a < b ? a * 65536 + b : b * 65536 + a, v = lados.get(c); if (v === undefined) lados.set(c, m); else if (!z || Math.abs(v[0] * m[0] + v[1] * m[1] + v[2] * m[2]) > 0.7) lados.delete(c); } }
        const i0 = bs.length; for (const c of lados.keys()) bs.push(Math.floor(c / 65536), c % 65536); bg.push([i0, bs.length - i0]);
      }
      const bor = new Uint16Array(bs);
      g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, P, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.UNSIGNED_SHORT, false, 8, 0); const it = g.createBuffer(), ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, bor, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, it); g.bufferData(g.ELEMENT_ARRAY_BUFFER, o, g.STATIC_DRAW); g.bindVertexArray(null);
      g.bindTexture(g.TEXTURE_2D, tx); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16I, 2048, fila * NC); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
      return (piezas[id] = { q, d, va, tx, it, ib, bg, cs, fila, k, e: {} });
    }
    function sube(p, c, i) { // tensiones de un caso: un punto de la textura por nudo, o dos si tiene seis componentes
      const { d, k } = p; if (!d.casos[c]) return 0; const v = p.q.s(c), o = new Int16Array(2048 * p.fila * 4); for (let n = 0; n < d.n; n++) for (let j = 0; j < d.k; j++) o[4 * (n * k + (j > 2)) + (j % 3)] = v[j * d.n + n];
      g.bindTexture(g.TEXTURE_2D, p.tx); g.texSubImage2D(g.TEXTURE_2D, 0, 0, i * p.fila, 2048, p.fila, g.RGBA_INTEGER, g.SHORT, o); return (p.e[c] = d.casos[c].e);
    }
    function pasa(l, v, pick) {
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.uniformMatrix3fv(U.uR, false, v.R); g.uniform3fv(U.uC, v.C); g.uniform4f(U.uVis, ...v.vis, 0); g.uniform1i(U.uPick, pick ? 1 : 0); g.uniform1f(U.uTope, v.tope);
      for (const z of l) {
        const p = pieza(z.id), { d } = p; g.uniform1fv(U.uF, Array.from({ length: NC }, (_, i) => { const c = p.cs[i]; return c && z.f[c] ? z.f[c] * (p.e[c] || sube(p, c, i)) : 0; })); g.bindTexture(g.TEXTURE_2D, p.tx); g.bindVertexArray(p.va); g.uniform3fv(U.uMin, d.min); g.uniform3fv(U.uO, z.o || [0, 0, 0]); g.uniform1f(U.uEsc, d.esc); g.uniform1f(U.uM, z.m || 1); g.uniform1f(U.uDef, z.def || 0); g.uniform2f(U.uG, Math.cos(z.g || 0), Math.sin(z.g || 0)); g.uniform1i(U.uFila, p.fila); g.uniform1i(U.uK, p.k);
        g.uniform1f(U.uLin, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, p.it); for (const e of d.grupos) if (!z.t || z.t.includes(e[0])) { g.uniform1i(U.uTipo, TIPO[e[0]] || (z.liso ? 2 : 0)); g.drawElements(g.TRIANGLES, 3 * (e[5] - e[4]), g.UNSIGNED_SHORT, 6 * e[4]); }
        if (!pick) { g.uniform1f(U.uLin, 3); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, p.ib); d.grupos.forEach((e, i) => { if (p.bg[i][1] && (!z.t || z.t.includes(e[0]))) g.drawElements(g.LINES, p.bg[i][1], g.UNSIGNED_SHORT, 2 * p.bg[i][0]); }); }
      }
      g.bindVertexArray(null);
    }
    return {
      g, pinta(l, v) { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height); pasa(l, v, false); },
      lee(l, v, i, j) { // tensión y profundidad del punto señalado
        const w = cv.width, h = cv.height; if (!fb || fw !== w || fh !== h) { if (fb) { g.deleteFramebuffer(fb.f); g.deleteTexture(fb.t); g.deleteRenderbuffer(fb.z); } const f = g.createFramebuffer(), t = g.createTexture(), z = g.createRenderbuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, w, h); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.bindRenderbuffer(g.RENDERBUFFER, z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, z); fb = { f, t, z }; fw = w; fh = h; }
        const R = 4, x = Math.max(0, i - R), y = Math.max(0, h - 1 - j - R), n = 2 * R + 1, px = new Uint8Array(4 * n * n); g.bindFramebuffer(g.FRAMEBUFFER, fb.f); g.viewport(0, 0, w, h); g.enable(g.SCISSOR_TEST); g.scissor(x, y, n, n); pasa(l, v, true); g.readPixels(x, y, n, n, g.RGBA, g.UNSIGNED_BYTE, px); g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null);
        let r = null, m = 1e9; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const e = 4 * (a * n + b), z = px[e + 2] * 256 + px[e + 3], q = (a - R) ** 2 + (b - R) ** 2; if (z && q < m) { m = q; const w = px[e] * 256 + px[e + 1]; r = { ...(w === 65535 ? { perno: true, s: 0 } : w >= 32768 ? { hor: true, s: (w - 32768) / 300 } : { s: w / 6 }), z: ((z / 65535) * 2 - 1) / v.vis[2] }; } } return r;
      },
    };
  }

  // ---------- Visor ----------
  function crea() {
    const el = mk("div", "ag na"), caja = mk("div", "ag-m"), cv = mk("canvas"), rot = document.createElementNS(NS, "svg"), lec = mk("span", "ag-l"), guia = mk("span", "ag-g", "Arrastra para girar"), marca = mk("i", "ag-p"), zoom = mk("div", "ag-z"), msj = mk("p", "meta ag-msj"), esca = mk("div", "ag-e"), bar = mk("div", "na-b"), nums = mk("div", "ag-n"), tam = mk("div", "ag-x"), cab = mk("div", "ag-h");
    rot.setAttribute("class", "ag-r"); rot.setAttribute("aria-hidden", "true"); cv.setAttribute("role", "img"); cv.tabIndex = 0; lec.hidden = marca.hidden = true; caja.append(cv, rot, marca, lec, guia, zoom);
    const gris = mk("i"), tir = mk("i"); tir.style.background = `linear-gradient(90deg,${COL.map((c) => `rgb(${c})`).join(",")})`; gris.style.background = `rgb(${CEDE})`; bar.append(tir, gris); cab.append(mk("p", "ag-t", "Tensión de von Mises, en MPa"), tam); esca.append(cab, bar, nums); const eh = mk("div", "na-h"), eb = mk("div", "na-hb"), en = mk("div", "ag-n"); eb.style.background = `linear-gradient(90deg,${HO.map((c) => `rgb(${c})`).join(",")})`; for (let i = 0; i <= FH; i++) { const s = mk("span", null, i === FH ? "> " + FH : String(i)); s.style.left = (100 * i) / FH + "%"; if (i === FH) s.style.transform = "translateX(-100%)"; en.append(s); } const ed = mk("div"); ed.append(eb, en); eh.append(mk("p", "ag-t", "Hormigón, en MPa"), ed, mk("p", "na-no", "Acaba en 5, pero resiste unos 25 a compresión.")); eh.hidden = true; esca.append(eh); // escalas del pie de hormigón
    const e2 = mk("div", "na-2"); for (const [n, cs, ns] of [["Hormigón abierto, ‰", HO, ["0", "1", "2", "3", "4", "> 5"]], ["Barras de acero, MPa", [BA[2], BA[0], BA[1]], ["−500", "0", "500"]]]) { const d = mk("div"), b = mk("div", "na-hb"), m = mk("div", "ag-n"); b.style.background = `linear-gradient(90deg,${cs.map((c) => `rgb(${c})`).join(",")})`; ns.forEach((v, i) => { const s = mk("span", null, v); s.style.left = (100 * i) / (ns.length - 1) + "%"; s.style.transform = `translateX(${i === 0 ? 0 : i === ns.length - 1 ? -100 : -50}%)`; m.append(s); }); d.append(mk("p", "ag-t", n), b, m); e2.append(d); } e2.hidden = true; esca.append(e2); el.append(msj, caja, esca);
    const INI = { yaw: -0.5, pit: 0.24 }, st = { ...INI, z: 1, C: null, m: null, cl: "", tope: FY }; let mt, l = [], caj = null, pend = false, vis = null, ets = [], turno = 0;
    const bt = [[FY, "Hasta 275"], [100, "Hasta 100"]].map(([v, t]) => { const b = mk("button", "alt", t); b.type = "button"; b.onclick = () => { st.tope = v; numera(); repinta(); }; tam.append(b); return [v, b]; });
    const numera = () => { bt.forEach(([v, b]) => b.setAttribute("aria-pressed", String(v === st.tope))); const n = st.tope === FY ? [0, 50, 100, 150, 200, 275] : [0, 25, 50, 75, 100]; nums.replaceChildren(...n.map((v, i) => { const s = mk("span", null, i === n.length - 1 && st.tope < FY ? "> 100" : String(v)); s.style.left = (88 * v) / st.tope + "%"; if (i === n.length - 1) s.style.transform = "translateX(-75%)"; return s; })); const c = mk("b", null, "cede"); c.style.left = "95%"; const e = mk("span"); e.style.left = "95.5%"; e.append(c); nums.append(e); };
    const giro = (y, p) => { const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p); return [[cy, 0, sy], [sy * sp, cp, -cy * sp], [-sy * cp, sp, cy * cp]]; }; // filas: derecha, arriba y hacia quien mira
    const repinta = () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; dibuja(); }); } };
    const C0 = () => st.C || caj.c, plano = (p) => [0, 1].map((j) => p.reduce((s, v, i) => s + (v - C0()[i]) * vis.f[j][i], 0));
    // La primera pieza, con la vista inicial: su centro en la pantalla y medio ancho y medio alto, en milímetros
    function encuadra(z, yaw, pit) {
      const q = abre(z.id), R = giro(yaw, pit), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], o = z.o || [0, 0, 0], cg = Math.cos(z.g || 0), sg = Math.sin(z.g || 0), ta = [0, 1, 2].map((j) => Math.max(...q.x.subarray(j * q.d.n, (j + 1) * q.d.n)) * q.d.esc); for (const e of q.d.grupos) if (!z.marco || z.marco.includes(e[0])) for (let i = e[2]; i < e[3]; i += 3) { const x = q.p(i, 0), y = q.p(i, 1), p = [(cg * x - sg * y + o[0]) * (z.m || 1), sg * x + cg * y + o[1], q.p(i, 2) + o[2]]; for (let j = 0; j < 3; j++) { const v = R[j][0] * p[0] + R[j][1] * p[1] + R[j][2] * p[2]; if (v < a[j]) a[j] = v; if (v > b[j]) b[j] = v; } }
      const m = a.map((v, j) => (v + b[j]) / 2); return { yaw, pit, c: [0, 1, 2].map((i) => R[0][i] * m[0] + R[1][i] * m[1] + R[2][i] * m[2]), u: (b[0] - a[0]) / 2, v: (b[1] - a[1]) / 2, r: Math.hypot(...ta) };
    }
    function escala() { const W = caja.clientWidth, A = caja.clientHeight, k0 = Math.min((W - 36) / 2 / caj.u, (A - 76) / 2 / caj.v); return { k0, k: k0 * st.z, W, A }; }
    function dibuja() {
      if (!mt || !l.length || !caja.clientWidth) return; const { k, W, A } = escala(), r = Math.min(2, devicePixelRatio || 1), w = Math.round(W * r), h = Math.round(A * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const R = giro(st.yaw, st.pit); vis = { R: [0, 1, 2].flatMap((c) => R.map((f) => f[c])), f: R, C: C0(), vis: [(2 * k) / W, (2 * k) / A, 1 / (1.3 * caj.r)], k, W, A, tope: st.tope }; mt.pinta(l, vis);
      marca.hidden = !st.m; if (st.m) { const q = plano(st.m); marca.style.left = W / 2 + q[0] * k + "px"; marca.style.top = A / 2 - q[1] * k + "px"; }
      rot.replaceChildren(); rot.setAttribute("viewBox", `0 0 ${W} ${A}`); for (const { p, t, d, q: fin } of ets) { const q = plano(p); let x = W / 2 + q[0] * k + (d ? d[0] : 0), y = A / 2 - q[1] * k + (d ? d[1] : 0);
        if (fin) { const r1 = plano(fin), x1 = W / 2 + r1[0] * k, y1 = A / 2 - r1[1] * k, l = Math.hypot(x1 - x, y1 - y) || 1, a = (x1 - x) / l, b = (y1 - y) / l, h = Math.min(11, l * 0.5), li = { x1: x, y1: y, x2: x1 - h * 0.8 * a, y2: y1 - h * 0.8 * b }, pt = `M${x1} ${y1}L${x1 - h * a + h * 0.5 * b} ${y1 - h * b - h * 0.5 * a}L${x1 - h * a - h * 0.5 * b} ${y1 - h * b + h * 0.5 * a}Z`; for (const c of ["f", ""]) for (const [n, z] of [["line", li], ["path", { d: pt }]]) { const e = document.createElementNS(NS, n); for (const u in z) e.setAttribute(u, z[u]); e.setAttribute("class", c); rot.append(e); } x = (x + x1) / 2; y = Math.max(y, y1) + 22; } const an = t.length * 7 + 6; if (x < 0 || x > W || y < 32 || y > A - 6) continue; const e = document.createElementNS(NS, "text"); e.setAttribute("x", Math.max(an / 2, Math.min(W - an / 2, x))); e.setAttribute("y", y); e.textContent = t; rot.append(e); }
    }
    const enPantalla = (e) => { const b = cv.getBoundingClientRect(), { k } = escala(); return [(e.clientX - b.left - b.width / 2) / k, (b.top + b.height / 2 - e.clientY) / k]; }, sobre = (q, f = 1) => C0().map((c, i) => c + (vis.f[0][i] * q[0] + vis.f[1][i] * q[1]) * f);
    // Acerca hacia q, un punto de la pantalla que no se mueve. Sin q, hacia el marcado con un clic o hacia el centro. Al alejar, la vista vuelve a la pieza entera
    const acerca = (f, q) => { if (!vis) return; const z0 = st.z, z1 = Math.max(0.8, Math.min(40, z0 * f)); if (!q && st.m) q = plano(st.m); if (z1 > z0) st.C = q ? sobre(q, 1 - z0 / z1) : C0(); else if (z0 > 1) { const w = Math.max(0, z1 - 1) / (z0 - 1); st.C = C0().map((c, i) => caj.c[i] + (c - caj.c[i]) * w); } st.z = z1; repinta(); };
    for (const [t, f, n] of [["+", 1.5, "Acercar"], ["−", 1 / 1.5, "Alejar"]]) { const b = mk("button", "alt", t); b.type = "button"; b.setAttribute("aria-label", n); b.onclick = () => acerca(f); zoom.append(b); }
    const punto = (e) => { const b = cv.getBoundingClientRect(), r = cv.width / b.width; return mt && vis && l.length ? mt.lee(l, vis, Math.round((e.clientX - b.left) * r), Math.round((e.clientY - b.top) * r)) : null; };
    let pl = false; const lectura = (e) => { if (pl) return; pl = true; requestAnimationFrame(() => { pl = false; const p = punto(e); lec.hidden = !p; if (l[0].liso) lec.hidden = true; else if (p) lec.textContent = l[0].def ? (p.hor ? (p.s > 0.05 ? "hormigón abierto: " + nf(p.s, 1) + " por mil" : "hormigón sin fisura") : "barra: " + nf(Math.abs(p.s - 600)) + " MPa de " + (p.s > 600 ? "tracción" : "compresión")) : p.perno ? "perno" : p.hor ? "hormigón: " + (p.s > 0.05 ? nf(p.s, 1) : "casi 0") + " MPa" : p.s > FY ? "cede: más de 275 MPa" : nf(p.s) + " MPa"; }); };
    const ded = new Map(); let ini = null; const mueve = (dx, dy) => { const f = vis.f, { k } = escala(); st.C = C0().map((c, i) => c - (dx * f[0][i] - dy * f[1][i]) / k); }, gira = (a, b) => { st.yaw += a; st.pit = Math.max(-1.57, Math.min(1.57, st.pit + b)); };
    const toma = () => { const p = [...ded.values()]; ini = p.length > 1 ? { d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), c: [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] } : p.length ? { c: p[0], n: 0 } : null; };
    cv.addEventListener("pointerdown", (e) => { if (e.button || !vis) return; cv.setPointerCapture(e.pointerId); ded.set(e.pointerId, [e.clientX, e.clientY]); toma(); lectura(e); });
    cv.addEventListener("pointermove", (e) => { // un dedo o el ratón giran; dos dedos acercan y desplazan
      if (!ded.has(e.pointerId)) { if (!ded.size) lectura(e); return; } ded.set(e.pointerId, [e.clientX, e.clientY]); const a = ini; toma(); const dx = ini.c[0] - a.c[0], dy = ini.c[1] - a.c[1];
      if (ini.d) { mueve(dx, dy); acerca(ini.d / Math.max(1, a.d || ini.d), enPantalla({ clientX: ini.c[0], clientY: ini.c[1] })); } else if (e.shiftKey) mueve(dx, dy); else gira(dx * 0.009, dy * 0.009);
      ini.n = (a.d ? 9 : a.n || 0) + Math.abs(dx) + Math.abs(dy); if (ini.n > 4) { lec.hidden = true; guia.hidden = true; } repinta();
    });
    for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, (e) => { if (t === "pointerup" && ded.size === 1 && ini && ini.n <= 4) { const p = punto(e); st.m = p && sobre(enPantalla(e)).map((c, i) => c + vis.f[2][i] * p.z); repinta(); } const dos = ded.size > 1; ded.delete(e.pointerId); toma(); if (dos && ini) ini.n = 9; });
    cv.addEventListener("pointerleave", () => { if (!ded.size) lec.hidden = true; }); cv.addEventListener("dblclick", (e) => { if (punto(e)) acerca(2, enPantalla(e)); });
    let ult = [0, 0]; Piezas.rueda(cv, () => vis && st.z > 1, (f, e) => { if (!vis || ded.size) return; if (f > 1 && Math.hypot(e.clientX - ult[0], e.clientY - ult[1]) > 3) { ult = [e.clientX, e.clientY]; const p = punto(e); if (p) st.C = C0().map((c, i) => c + vis.f[2][i] * p.z); } acerca(f, enPantalla(e)); }); // el giro posterior será alrededor de lo que hay bajo el ratón
    cv.addEventListener("keydown", (e) => { const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (d) { e.preventDefault(); gira(...d); repinta(); } else if (e.key === "+" || e.key === "-") acerca(e.key === "+" ? 1.3 : 1 / 1.3); });
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); mt = undefined; }); cv.addEventListener("webglcontextrestored", () => { mt = motor(cv); repinta(); }); new ResizeObserver(repinta).observe(caja); numera();

    // ps: piezas; clave: identifica la vista, para no perder el giro al mover la carga; rotulos: [{ p, t, d }]; listo: se llama cuando los datos están cargados
    async function pinta(ps, { clave, rotulos, alto, nombre, espejo, listo, hormigon, pit }) {
      const yo = ++turno, ids = [...new Set(ps.map((p) => p.id))]; if (alto) caja.style.height = Math.round(alto) + "px"; if (ids.some((i) => !window.ANSYS_NAVE?.[i])) { msj.textContent = "Cargando los resultados de Ansys…"; if (clave !== st.cl) { l = []; ets = []; rot.replaceChildren(); if (mt) mt.g.clear(mt.g.COLOR_BUFFER_BIT); } }
      try { await Promise.all(ids.map(pide)); } catch { if (yo === turno) msj.textContent = "No se han podido cargar los resultados. Recarga la página."; return; } if (yo !== turno) return;
      if (!mt) { try { mt = motor(cv); } catch { mt = null; } caja.hidden = esca.hidden = !mt; } msj.textContent = mt ? "" : "Este navegador no puede dibujar el mapa en 3D."; l = ps; ets = rotulos || []; eh.hidden = !hormigon; e2.hidden = !ps[0].def; cab.hidden = bar.hidden = nums.hidden = !!(ps[0].def || ps[0].liso); zoom.classList.toggle("na-iz", espejo < 0); caj = encuadra(ps[0], INI.yaw * (espejo || 1), pit ?? INI.pit); if (clave !== st.cl) { st.cl = clave; Object.assign(st, { yaw: caj.yaw, pit: caj.pit, z: 1, C: null, m: null }); }
      cv.setAttribute("aria-label", nombre || "Pieza en 3D, con la tensión de von Mises en color"); if (listo) listo(); dibuja();
    }
    return { el, pinta, esca, st, get piezas() { return l; }, get vista() { return vis; }, get motor() { return mt; } };
  }
  return { crea, pide, alma, maxima, datos: (id) => window.ANSYS_NAVE[id], vm: (id, f, i) => vm(abre(id), f, i), FY };
})();
