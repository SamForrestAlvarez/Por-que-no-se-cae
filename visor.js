// Fichas y diagramas del puente analizado.
{
const $ = (id) => document.getElementById(id);
// ---------- Utilidades ----------
function txt(el, s) { el.textContent = s == null ? "" : String(s); }
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }
const TAG_RE = /\[(Fuente\s*\d+(?:\s*[,y]\s*\d+)*|Visto|Estimado|Desconocido)\]/gi;
function tagEl(label) {
  const l = label.toLowerCase();
  const cls = l.startsWith("fuente") ? "f" : l === "visto" ? "v" : l === "estimado" ? "e" : "d";
  return mk("span", "tag " + cls, label.replace(/^fuente/i, "Fuente"));
}
function rich(container, text) {
  clear(container);
  const paras = String(text || "").split(/\n\s*\n/);
  for (const p of paras) {
    if (!p.trim()) continue;
    const pe = mk("p");
    let last = 0, m;
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(p))) {
      if (m.index > last) pe.append(document.createTextNode(p.slice(last, m.index)));
      pe.append(tagEl(m[1]));
      last = m.index + m[0].length;
    }
    if (last < p.length) pe.append(document.createTextNode(p.slice(last)));
    container.append(pe);
  }
  if (!container.firstChild) container.append(mk("p", "meta", "Sin información."));
}
function richInline(el, text) { const d = mk("div"); rich(d, text); el.append(...(d.firstChild ? d.firstChild.childNodes : [])); }
function nf(v, d) { return v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−"); }
function fmtF(kN) { const a = Math.abs(kN); return a >= 1000 ? nf(kN / 1000, a >= 1e4 ? 0 : 1) + " MN" : nf(kN, 0).replace(/^−0$/, "0") + " kN"; }
function fmtM(kNm) { return fmtF(kNm) + "·m"; }

// ---------- Pintar resultados ----------
function render(img, r1, r2) {
  $("r-img").src = img;
  const id = r1.identificacion || {};
  txt($("r-name"), id.identificada && id.nombre ? id.nombre : r2.nombre_corto || "Estructura sin identificar");
  txt($("r-tipo"), r2.tipologia || "");
  const u = r1.ubicacion;
  txt($("r-ubic"), u ? "Ubicación: " + u.texto + (u.metodo ? " (" + u.metodo + ")" : "") : "Ubicación desconocida");
  txt($("r-conf"), "Confianza del análisis: " + (r2.confianza || "sin indicar") + (id.identificada ? " · identificado con fuentes" : " · sin identificar"));
  rich($("r-a"), r2.parte_a);

  const tmat = $("t-mat").tBodies[0]; clear(tmat);
  for (const m of r2.materiales || []) {
    const tr = mk("tr"); const lim = mk("td"); richInline(lim, m.limites); const td = mk("td"); if (m.etiqueta) td.append(tagEl(String(m.etiqueta)));
    const pq = mk("td"); richInline(pq, m.por_que);
    tr.append(mk("td", null, m.parte), mk("td", null, m.material), pq, lim, td); tmat.append(tr);
  }
  if (!(r2.materiales || []).length) { const tr = mk("tr"); tr.append(mk("td", "meta", "Sin datos de materiales.")); tmat.append(tr); }
  rich($("r-sit"), r2.situacion_carga);
  const tcar = $("t-car").tBodies[0]; clear(tcar);
  for (const c of r2.cargas_supuestas || []) {
    const tr = mk("tr"); const v = mk("td"); v.append(document.createTextNode(String(c.valor || "") + " ")); if (c.etiqueta) v.append(tagEl(String(c.etiqueta)));
    const cu = mk("td"); richInline(cu, c.cuenta); const qp = mk("td"); richInline(qp, c.que_provoca);
    tr.append(mk("td", null, c.carga), v, cu, qp, mk("td", null, c.en_modelo ? "Sí" : "No, solo se explica")); tcar.append(tr);
  }
  const qs = ((r2.modelo || {}).cargas || []).map((c) => (c.nudo === undefined ? Math.abs(Number(c.q_kN_m)) + " kN/m" : fmtF(Math.abs(Number(c.Fy_kN) || 0))) + (c.origen ? " (" + c.origen + ")" : "")).join("; ");
  txt($("r-qtot"), qs ? "Carga vertical que entra en el modelo de los esquemas: " + qs + "." : "");

  const tb = $("t-el").tBodies[0]; clear(tb);
  for (const e of r2.elementos || []) {
    const tr = mk("tr");
    tr.append(mk("td", null, e.nombre), mk("td", null, e.color ? "“" + e.color + "”" : ""), mk("td", null, e.donde), mk("td", null, e.esfuerzo));
    tb.append(tr);
  }
  rich($("r-camino"), r2.camino_carga);
  const zl = $("r-zonas"); clear(zl);
  for (const z of r2.zonas_criticas || []) {
    const li = mk("li"); li.append(mk("b", null, z.zona)); const p = mk("div"); richInline(p, z.porque); li.append(p);
    if (z.modo_fallo) li.append(mk("div", "meta", "Qué vigila el diseño: " + z.modo_fallo));
    zl.append(li);
  }
  rich($("r-def"), r2.deformada);
  const tm = $("t-med").tBodies[0]; clear(tm);
  for (const m of r2.medidas || []) {
    const tr = mk("tr"); const td = mk("td"); if (m.etiqueta) td.append(tagEl(String(m.etiqueta)));
    tr.append(mk("td", null, m.dato), mk("td", null, m.valor), td); tm.append(tr);
  }
  rich($("r-porque"), r2.porque_asi);
  rich($("r-est"), r2.estructural_estetico);

  const h = $("r-hist"); clear(h);
  const hist = r1.historia || [];
  if (!hist.length) h.append(mk("p", "meta", "Sin información publicada encontrada sobre este proyecto."));
  for (const it of hist) { const p = mk("p"); p.append(document.createTextNode(String(it.texto || "") + " ")); if (it.fuente) p.append(tagEl("Fuente " + it.fuente)); h.append(p); }
  const df = r1.datos_fuente || [];
  if (df.length) {
    h.append(mk("h3", null, "Datos publicados"));
    const t = mk("table", "stack"); t.innerHTML = "<thead><tr><th>Dato</th><th>Valor</th><th>Fuente</th></tr></thead>"; const b = mk("tbody");
    for (const d of df) { const tr = mk("tr"); const td = mk("td"); if (d.fuente) td.append(tagEl("Fuente " + d.fuente)); tr.append(mk("td", null, d.dato), mk("td", null, d.valor), td); b.append(tr); }
    t.append(b); const sc = mk("div", "scroll"); sc.append(t); h.append(sc);
  }

  rich($("r-dudas"), r2.dudas);
  const sl = $("r-src"); clear(sl);
  const fs = r1.fuentes || [];
  if (!fs.length) sl.append(mk("li", "meta", "Ninguna fuente encontrada."));
  for (const f of fs) {
    const li = mk("li"); li.value = Number(f.n) || undefined;
    if (/^https?:\/\//i.test(String(f.url || ""))) { const a = mk("a", null, f.titulo || f.url); a.href = f.url; a.target = "_blank"; a.rel = "noopener"; li.append(a); }
    else li.append(document.createTextNode(String(f.titulo || "")));
    sl.append(li);
  }
  drawSchemes(r2.modelo, r2);
}

// ---------- Esquemas ----------
const NS = "http://www.w3.org/2000/svg";
let last = null;
function drawSchemes(model, r2) {
  txt($("calcerr"), ""); $("schemes").hidden = false; txt($("mism"), "");
  txt($("mconf"), model && model.confianza ? "Confianza del modelo: " + model.confianza + "." : "");
  let res;
  try {
    if (!model) throw new Error("La IA no ha devuelto un modelo de barras.");
    model = Piezas.applySections(model, (r2 || {}).piezas);
    res = Solver.solve(model);
  } catch (e) {
    txt($("calcerr"), "No se ha podido calcular el modelo: " + (e.message || e) + " El resto del análisis sigue siendo válido.");
    $("schemes").hidden = true; $("s-mat").parentElement.hidden = true; Cimiento.ficha(model, null, r2 || {}); return;
  }
  $("s-mat").parentElement.hidden = false;
  last = { model, res };
  drawAll();

  Piezas.render(model, res, r2 || {});
  Cimiento.ficha(model, res, r2 || {});
  txt($("tesado"), res.pre ? "Tiene en cuenta el tesado: los cables se tensan al construir hasta que el tablero queda recto con las cargas permanentes. La web calcula esa tensión; la real no suele estar publicada." : (res.els.some((e) => e.truss) ? "No incluye el tesado de los cables." : ""));

  // Barras más solicitadas
  const Nm = Math.max(1e-9, ...res.els.map((e) => Math.abs(e.Nmax)));
  const Mm = Math.max(1e-9, ...res.els.map((e) => Math.abs(e.Mmax)));
  const ranked = res.els.map((e) => ({ e, r: Math.max(Math.abs(e.Nmax) / Nm, Math.abs(e.Mmax) / Mm) })).sort((a, b) => b.r - a.r).slice(0, 3);
  last.top = new Set(ranked.map((x) => x.e.id));
  drawAll();
  const t3 = $("top3"); clear(t3);
  ranked.forEach(({ e }, k) => {
    const d = mk("div");
    d.append(mk("b", null, (k + 1) + ". " + (e.bar.elemento || "barra") + " (" + e.id + ")"));
    const main = Math.abs(e.Mmax) / Mm > Math.abs(e.Nmax) / Nm ? "Flector " + fmtM(Math.abs(e.Mmax)) : (e.Nmax >= 0 ? "Tracción " : "Compresión ") + fmtF(Math.abs(e.Nmax));
    d.append(mk("div", "big", main));
    d.append(mk("div", "meta", "Axil " + fmtF(e.Nmax) + " · cortante " + fmtF(e.Tmax) + " · flector " + fmtM(e.Mmax)));
    t3.append(d);
  });
  // Si cada parte tiene sección y límite, es más útil decir cuál va más justa
  const us = Piezas.uses(); txt($("t-top3"), us.length > 1 ? "Qué partes van más justas" : "Barras más solicitadas según el cálculo");
  if (us.length > 1) { clear(t3); us.slice(0, 3).forEach((q, k) => { const d = mk("div"); d.append(mk("b", null, (k + 1) + ". " + q.n), mk("p", "big", nf(q.used * 100, 0) + " % de su límite"), mk("p", "meta", q.d)); t3.append(d); }); }
  // Contraste IA frente a cálculo
  const out = [];
  for (const x of model.esfuerzo_esperado || []) {
    const e = res.els.find((y) => y.id === String(x.barra)); if (!e) continue;
    const t = String(x.tipo || "").toLowerCase();
    if (Math.abs(e.Nmax) < 0.05 * Nm) continue;
    if (t.startsWith("trac") && e.Nmax < 0) out.push(e.id + ": la IA esperaba tracción y el cálculo da compresión");
    if (t.startsWith("comp") && e.Nmax > 0) out.push(e.id + ": la IA esperaba compresión y el cálculo da tracción");
  }
  for (const e of res.els) if (e.truss && e.Nmax < -0.02 * Nm) out.push(e.id + " (" + (e.bar.elemento || "cable") + ") sale comprimido: un cable real no lo admite; en la realidad el tesado lo evita");
  txt($("mism"), out.length ? "Revisar: " + out.join("; ") + "." : "");
}

function drawAll() { if (!last) return; ["s-mat", "s-mod", "s-ax", "s-v", "s-m", "s-def"].forEach((id) => drawOne($(id), id)); }
const ro = new ResizeObserver(() => drawAll());
["s-mat", "s-mod", "s-ax", "s-v", "s-m", "s-def"].forEach((id) => ro.observe($(id)));

function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#888"; }
function S(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; }

function drawOne(svg, kind) {
  const { model, res } = last;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const W = svg.clientWidth || 600;
  const Nm = Math.max(1e-9, ...res.els.map((e) => Math.abs(e.Nmax)));
  const Mm = Math.max(1e-9, ...res.els.map((e) => Math.abs(e.Mmax)));
  const bx = res.nodes.map((n) => n.x), by = res.nodes.map((n) => n.y);
  const dim = Math.max(Math.max(...bx) - Math.min(...bx), Math.max(...by) - Math.min(...by), 1);
  const Tm = Math.max(1e-9, ...res.els.map((e) => Math.abs(e.Tmax)));
  const scM = (0.1 * dim) / Mm; // m de dibujo por kN·m
  const scT = (0.07 * dim) / Tm;
  const amp = res.dmax > 0 ? Math.max(1, Math.round((0.03 * dim) / res.dmax / 10) * 10) : 1;
  const mPts = new Map(), tPts = new Map(), dPts = new Map();
  for (const e of res.els) {
    const n1 = res.nodes[e.i];
    // Criterio de los apuntes: valores positivos hacia el eje y de la barra orientada de izquierda a derecha
    // (hacia arriba en una viga horizontal). Normal de dibujo: o·(-s, c).
    const nx = -e.s * e.o, ny = e.c * e.o;
    if (!e.truss) {
      mPts.set(e.id, e.pts.map((q) => [n1.x + e.c * q.x + nx * q.M * scM, n1.y + e.s * q.x + ny * q.M * scM]));
      tPts.set(e.id, e.pts.map((q) => [n1.x + e.c * q.x + nx * q.T * scT, n1.y + e.s * q.x + ny * q.T * scT]));
    }
    dPts.set(e.id, Solver.barShape(e, 10).map((q) => [n1.x + e.c * e.L * q.xi + q.gx * amp, n1.y + e.s * e.L * q.xi + q.gy * amp]));
  }
  const extra = kind === "s-m" ? [...mPts.values()].flat() : kind === "s-v" ? [...tPts.values()].flat() : kind === "s-def" ? [...dPts.values()].flat() : [];
  const xs = bx.concat(extra.map((q) => q[0])), ys = by.concat(extra.map((q) => q[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const spanX = Math.max(x1 - x0, 1), spanY = Math.max(y1 - y0, 1);
  const pad = 34, padT = 34, padB = 34;
  let k = (W - 2 * pad) / spanX;
  let H = spanY * k + padT + padB;
  if (H > 440) { k = (440 - padT - padB) / spanY; H = 440; }
  if (H < 200) H = 200;
  const ox = (W - spanX * k) / 2 - x0 * k, oy = padT + (H - padT - padB - spanY * k) / 2 + y1 * k;
  const P = (x, y) => [ox + x * k, oy - y * k];
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
  const ink = css("--ink"), mut = css("--mut"), red = css("--red"), blue = css("--blue"), rule = css("--rule");
  const defs = S("defs", {}, svg);
  const mid = (c) => svg.id + "-" + c;
  for (const [c, col] of [["r", red], ["b", blue], ["k", ink]]) {
    const m = S("marker", { id: mid(c), viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
    S("path", { d: "M0 0L10 5L0 10z", fill: col }, m);
  }
  const g = S("g", {}, svg);
  const angOf = (e) => (-Math.atan2(e.s * e.o, e.c * e.o) * 180) / Math.PI; // ángulo de la barra orientada de izquierda a derecha
  const line = (a, b, st) => S("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], "stroke-linecap": "round", ...st }, g);
  const label = (x, y, s, st) => { const t = S("text", { x, y, "font-size": 12, fill: ink, "font-family": "Overpass,system-ui,sans-serif", ...st }, g); t.textContent = s; return t; };
  const ends = (e) => [P(res.nodes[e.i].x, res.nodes[e.i].y), P(res.nodes[e.j].x, res.nodes[e.j].y)];

  if (kind === "s-mat") {
    const steel = css("--steel"), conc = css("--conc");
    const kindOf = (e) => { const m = String(e.bar.material || "").toLowerCase(); return m.startsWith("cable") || (!m && e.truss) ? "cable" : m.startsWith("horm") ? "hormigon" : m.startsWith("mixt") ? "mixto" : "acero"; };
    for (const e of res.els) {
      const [a, b] = ends(e); const kd = kindOf(e);
      if (kd === "cable") line(a, b, { stroke: steel, "stroke-width": 1.2 });
      else if (kd === "hormigon") line(a, b, { stroke: conc, "stroke-width": 7 });
      else if (kd === "mixto") {
        const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1, ox2 = (nx / l) * 3, oy2 = (ny / l) * 3;
        line([a[0] - ox2, a[1] - oy2], [b[0] - ox2, b[1] - oy2], { stroke: conc, "stroke-width": 5, "stroke-linecap": "butt" });
        line([a[0] + ox2, a[1] + oy2], [b[0] + ox2, b[1] + oy2], { stroke: steel, "stroke-width": 3, "stroke-linecap": "butt" });
      } else line(a, b, { stroke: steel, "stroke-width": 4 });
    }
    drawSupports(model, res, P, g, ink);
    const groups = new Map();
    for (const e of res.els) { const k2 = String(e.bar.elemento || e.bar.tipo || "barra"); if (!groups.has(k2)) groups.set(k2, []); groups.get(k2).push(e); }
    const placed = [];
    for (const [name, list] of groups) {
      const e = list[Math.floor(list.length / 2)]; const [a, b] = ends(e);
      let x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 - 12;
      while (placed.some((p) => Math.abs(p[0] - x) < 90 && Math.abs(p[1] - y) < 16)) y -= 18;
      placed.push([x, y]);
      label(x, y, name + " · " + kindOf(e).replace("hormigon", "hormigón"), { "text-anchor": "middle", "font-weight": 600, stroke: css("--fig"), "stroke-width": 4, "paint-order": "stroke" });
    }
    const cap = $("c-mat"); clear(cap);
    const leg = mk("div", "legend");
    for (const [n, st] of [["Acero", "background:" + steel], ["Hormigón", "background:" + conc], ["Mixto (hormigón sobre acero)", "background:linear-gradient(" + conc + " 60%," + steel + " 60%)"], ["Cable de acero", "background:" + steel + ";height:2px"]]) {
      const sp = mk("span"); const i = mk("i"); i.setAttribute("style", st); sp.append(i, document.createTextNode(n)); leg.append(sp);
    }
    cap.append(leg);
  }
  if (kind === "s-mod") {
    for (const e of res.els) { const [a, b] = ends(e); line(a, b, { stroke: ink, "stroke-width": e.truss ? 1.2 : 3 }); }
    drawSupports(model, res, P, g, ink);
    // cargas
    for (const c of model.cargas || []) {
      const q = Number(c.q_kN_m); if (!q) continue;
      for (const bid of c.barras || []) {
        const e = res.els.find((y) => y.id === String(bid)); if (!e) continue;
        const [a, b] = ends(e); const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 22));
        for (let i = 0; i <= n; i++) {
          const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n, dir = q < 0 ? 1 : -1;
          line([x, y - dir * 18], [x, y - dir * 3], { stroke: red, "stroke-width": 1 });
          S("path", { d: `M${x - 3} ${y - dir * 7}L${x} ${y - dir * 2}L${x + 3} ${y - dir * 7}`, fill: "none", stroke: red, "stroke-width": 1 }, g);
        }
      }
    }
    for (const c of model.cargas || []) { // puntuales en un nudo
      const i = c.nudo === undefined ? undefined : res.idx.get(String(c.nudo)), f = Number(c.Fy_kN); if (i === undefined || !f) continue;
      const [x, y] = P(res.nodes[i].x, res.nodes[i].y), dir = f < 0 ? 1 : -1; line([x, y - dir * 32], [x, y - dir * 5], { stroke: red, "stroke-width": 2.4 }); S("path", { d: `M${x - 5} ${y - dir * 11}L${x} ${y - dir * 2}L${x + 5} ${y - dir * 11}Z`, fill: red }, g); label(x + 7, Math.max(13, y - dir * 26 + 4), fmtF(Math.abs(f)), { "text-anchor": "start", "font-weight": 700, fill: red, stroke: css("--fig"), "stroke-width": 4, "paint-order": "stroke" });
    }
    const cs = (model.cargas || []).filter((c) => Number(c.q_kN_m) || Number(c.Fy_kN));
    if (cs.length) txt($("c-mod"), "La estructura convertida en barras, con sus apoyos y sus cargas: " + cs.map((c) => (c.nudo === undefined ? Math.abs(c.q_kN_m) + " kN/m" : fmtF(Math.abs(c.Fy_kN))) + (c.origen ? " (" + c.origen + ")" : "")).join(" + ") + ".");
  }
  if (kind === "s-ax") {
    for (const e of res.els) {
      const [a, b] = ends(e); const N = e.Nmax, small = Math.abs(N) < 0.03 * Nm;
      line(a, b, { stroke: small ? mut : N > 0 ? red : blue, "stroke-width": e.truss ? 1.3 : 2.2 });
    }
    drawSupports(model, res, P, g, ink);
    for (const e of res.els) {
      const N = e.Nmax; if (Math.abs(N) < 0.03 * Nm) continue;
      const [a, b] = ends(e); const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      const col = N > 0 ? red : blue, mk2 = N > 0 ? "r" : "b";
      const sg = S("g", { transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${angOf(e).toFixed(1)})` }, g);
      S("rect", { x: -7, y: -7, width: 14, height: 14, fill: css("--fig"), stroke: col, "stroke-width": 1.6 }, sg);
      const arr = (x1, x2) => S("line", { x1, y1: 0, x2, y2: 0, stroke: col, "stroke-width": 1.5, "marker-end": `url(#${mid(mk2)})` }, sg);
      if (N > 0) { arr(8, 24); arr(-8, -24); } else { arr(25, 9); arr(-25, -9); }
    }
    labelTop(res, ends, label, (e) => fmtF(e.Nmax), "N", W);
  }
  if (kind === "s-v" || kind === "s-m") {
    const isM = kind === "s-m", pts = isM ? mPts : tPts, key = isM ? "M" : "T", mx = isM ? Mm : Tm;
    for (const e of res.els) { const [a, b] = ends(e); line(a, b, { stroke: ink, "stroke-width": 1.5 }); }
    for (const e of res.els) {
      if (e.truss || Math.abs(e[key + "max"]) < 0.01 * mx) continue;
      const [a, b] = ends(e);
      // relleno por tramos de signo: rojo si positivo, azul si negativo
      const ps = pts.get(e.id), base = e.pts.map((q) => [res.nodes[e.i].x + e.c * q.x, res.nodes[e.i].y + e.s * q.x]);
      for (let n = 0; n < ps.length - 1; n++) {
        const v = (e.pts[n][key] + e.pts[n + 1][key]) / 2; if (Math.abs(v) < 1e-9 * mx) continue;
        const poly = [base[n], ps[n], ps[n + 1], base[n + 1]].map((q) => P(q[0], q[1]).map((z) => z.toFixed(1)).join(" "));
        S("path", { d: "M" + poly.join("L") + "Z", fill: v > 0 ? css("--redt") : css("--bluet"), stroke: "none" }, g);
      }
      S("path", { d: "M" + ps.map((q) => P(q[0], q[1]).map((z) => z.toFixed(1)).join(" ")).join("L"), fill: "none", stroke: ink, "stroke-width": 1.2 }, g);
    }
    drawSupports(model, res, P, g, ink);
    const top = res.els.filter((e) => !e.truss && Math.abs(e[key + "max"]) > 0.01 * mx).sort((p, q) => Math.abs(q[key + "max"]) - Math.abs(p[key + "max"])).slice(0, 3);
    for (const e of top) {
      const [a, b] = ends(e); const pk = e.pts.reduce((m, q) => (Math.abs(q[key]) > Math.abs(m[key]) ? q : m));
      const t = Math.min(0.85, Math.max(0.15, pk.x / e.L)); // pk.x se mide desde el nudo inicial (a)
      const cx = a[0] + (b[0] - a[0]) * t, cy = a[1] + (b[1] - a[1]) * t;
      const sg = S("g", { transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${angOf(e).toFixed(1)})` }, g);
      S("rect", { x: -7, y: -7, width: 14, height: 14, fill: css("--fig"), stroke: ink, "stroke-width": 1.6 }, sg);
      const pos = pk[key] > 0;
      const sgn = S("text", { x: 0, y: 4, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: ink, "font-family": "Overpass,system-ui,sans-serif" }, sg); sgn.textContent = pos ? "+" : "−";
      if (isM) {
        const arc = (d) => S("path", { d, fill: "none", stroke: ink, "stroke-width": 1.5, "marker-end": `url(#${mid("k")})` }, sg);
        // M>0: tracciona la fibra inferior (arcos como en los apuntes); M<0 al revés
        if (pos) { arc("M-11 9A11 11 0 0 1 -11 -9"); arc("M11 9A11 11 0 0 0 11 -9"); }
        else { arc("M-11 -9A11 11 0 0 0 -11 9"); arc("M11 -9A11 11 0 0 1 11 9"); }
      } else {
        // T>0: cara izquierda hacia arriba, cara derecha hacia abajo (en pantalla, arriba = y negativa)
        const ar = (x, y1, y2) => S("line", { x1: x, y1, x2: x, y2, stroke: ink, "stroke-width": 1.5, "marker-end": `url(#${mid("k")})` }, sg);
        if (pos) { ar(-11, 9, -12); ar(11, -9, 12); } else { ar(-11, -9, 12); ar(11, 9, -12); }
      }
    }
    labelTop(res, ends, label, (e) => (isM ? fmtM(e.Mmax) : fmtF(e.Tmax)), key, W);
  }
  if (kind === "s-def") {
    for (const e of res.els) { const [a, b] = ends(e); line(a, b, { stroke: mut, "stroke-width": 1, "stroke-dasharray": "4 4" }); }
    for (const e of res.els) {
      const pts = dPts.get(e.id).map((q) => P(q[0], q[1]));
      S("path", { d: "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L"), fill: "none", stroke: ink, "stroke-width": e.truss ? 1.2 : 2.5 }, g);
    }
    drawSupports(model, res, P, g, ink);
    const n = res.nodes[res.dnode], ux = res.u[3 * res.dnode], uy = res.u[3 * res.dnode + 1];
    const pp = P(n.x + ux * amp, n.y + uy * amp);
    S("circle", { cx: pp[0], cy: pp[1], r: 4, fill: red }, g);
    label(Math.min(Math.max(pp[0], 66), W - 66), pp[1] + 20, "δ máx ≈ " + (res.dmax * 1000).toFixed(0) + " mm", { "text-anchor": "middle", "font-weight": 600 });
    txt($("c-def"), "Deformada, dibujada " + Math.round(amp) + " veces mayor de lo real. " + (res.pre ? "Es lo que se mueve al llegar el tráfico: con el peso propio solo, los cables ya dejan recto el tablero. " : "") + "Flecha máxima del modelo ≈ " + (res.dmax * 1000).toFixed(0) + " mm.");
  }
}
function labelTop(res, ends, label, fmt, which, W) {
  const placed = [];
  const val = (e) => Math.abs(which === "M" ? e.Mmax : which === "T" ? e.Tmax : e.Nmax);
  const top = new Set(res.els.filter((e) => val(e) > 0).sort((a, b) => val(b) - val(a)).slice(0, 3).map((e) => e.id));
  for (const e of res.els) {
    if (!top.has(e.id)) continue;
    const [a, b] = ends(e);
    let mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (which !== "N") { const p = e.pts.reduce((m, q) => (Math.abs(q[which]) > Math.abs(m[which]) ? q : m)); mx = a[0] + (b[0] - a[0]) * p.x / e.L; my = a[1] + (b[1] - a[1]) * p.x / e.L; }
    const s2 = e.id + ": " + fmt(e), half = s2.length * 3.6 + 4;
    let x = Math.min(Math.max(mx, half + 4), W - half - 4), y = my - (which !== "N" ? 26 : 12);
    while (placed.some((p) => Math.abs(p[0] - x) < p[2] + half && Math.abs(p[1] - y) < 15)) y -= 16;
    placed.push([x, y, half]);
    const t = label(x, y, s2, { "text-anchor": "middle", "font-weight": 700, stroke: css("--fig"), "stroke-width": 4, "paint-order": "stroke" });
    t.setAttribute("fill", css("--ink"));
  }
}
function drawSupports(model, res, P, g, ink) {
  for (const ap of model.apoyos || []) {
    const i = res.idx.get(String(ap.nudo)); if (i === undefined) continue;
    const [x, y] = P(res.nodes[i].x, res.nodes[i].y);
    const t = String(ap.tipo || "").toLowerCase();
    if (t.startsWith("empotr")) {
      S("rect", { x: x - 9, y: y, width: 18, height: 9, fill: ink }, g);
    } else {
      S("path", { d: `M${x} ${y}L${x - 8} ${y + 12}L${x + 8} ${y + 12}Z`, fill: "none", stroke: ink, "stroke-width": 1.5 }, g);
      if (t.startsWith("desliz")) S("line", { x1: x - 10, y1: y + 16, x2: x + 10, y2: y + 16, stroke: ink, "stroke-width": 1.5 }, g);
    }
  }
}

window.Visor = { render, drawAll };
// Si cambia el tema, repintar
new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
