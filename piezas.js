// "Esfuerzos en cada elemento": una ficha por elemento del puente, con sus diagramas apilados, su sección
// acotada y la comprobación de tensiones. Usa S, mk, txt, clear, rich, css, tagEl, fmtF, fmtM de app.js.
(function () {
  const $ = (id) => document.getElementById(id);
  const Emat = { acero: 2.1e8, mixto: 2.1e8, cable: 1.95e8, hormigon: 3.5e7 }; // kN/m²
  const N_HORM = 6; // el acero es unas 6 veces más rígido que el hormigón
  const num = (v) => { const x = Number(v); return isFinite(x) && x > 0 ? x : 0; };
  const es = (v, d) => v.toLocaleString("es-ES", { maximumFractionDigits: d == null ? 2 : d, useGrouping: "min2" });
  const key = (s) => String(s || "").trim().toLowerCase();

  // Área, inercia y distancias a las fibras extremas, calculadas de la geometría (una pieza × n).
  function props(sec) {
    if (!sec) return null;
    const n = num(sec.n_piezas) || 1, b = num(sec.b_m), h = num(sec.h_m), t = num(sec.t_m), D = num(sec.d_m);
    const out = (A, I, ys, yi) => (A > 0 ? { A: A * n, I: I * n, ys, yi: yi == null ? ys : yi, n } : null);
    switch (sec.forma) {
      case "cordones": return out((num(sec.n_cordones) || 0) * 150e-6, 0, 0);
      case "circular": return out((Math.PI * D * D) / 4, (Math.PI * D ** 4) / 64, D / 2);
      case "tubo": { const d = D - 2 * t; return d > 0 ? out((Math.PI * (D * D - d * d)) / 4, (Math.PI * (D ** 4 - d ** 4)) / 64, D / 2) : null; }
      case "rectangulo": return out(b * h, (b * h ** 3) / 12, h / 2);
      case "cajon": { const bi = b - 2 * t, hi = h - 2 * t; return bi > 0 && hi > 0 ? out(b * h - bi * hi, (b * h ** 3 - bi * hi ** 3) / 12, h / 2) : null; }
      case "celosia": { const a = num(sec.a_cordon_cm2) / 1e4; return a && h ? out(4 * a, a * h * h, h / 2) : null; } // cuatro cordones en las esquinas
      case "doble_t": { const ta = num(sec.t_ala_m) || t, tw = num(sec.t_alma_m) || t, hi = h - 2 * ta; return hi > 0 ? out(b * h - (b - tw) * hi, (b * h ** 3 - (b - tw) * hi ** 3) / 12, h / 2) : null; }
      case "cajon_losa": { // losa de hormigón pasada a acero equivalente (entre 6) + cajón de acero
        const tl = num(sec.t_losa_m), bc = num(sec.b_cajon_m), ta = num(sec.t_ala_m) || 0.014, tw = num(sec.t_alma_m) || 0.015, hc = h - tl;
        if (!(b && tl && bc && hc > 2 * ta)) return null;
        const p = [[b / N_HORM, tl, tl / 2], [bc, ta, tl + ta / 2], [2 * tw, hc - 2 * ta, tl + hc / 2], [bc, ta, h - ta / 2]];
        const A = p.reduce((s, q) => s + q[0] * q[1], 0), y = p.reduce((s, q) => s + q[0] * q[1] * q[2], 0) / A;
        return out(A, p.reduce((s, q) => s + (q[0] * q[1] ** 3) / 12 + q[0] * q[1] * (q[2] - y) ** 2, 0), y, h - y);
      }
    }
    return null;
  }

  // El modelo usa la misma sección que se dibuja: EA y EI salen de su geometría si son creíbles.
  function applySections(model, piezas) {
    if (!model || !Array.isArray(model.barras)) return model;
    const by = new Map((piezas || []).map((p) => [key(p.elemento), props(p.seccion)]));
    return { ...model, barras: model.barras.map((b) => {
      const p = by.get(key(b.elemento)), E = Emat[key(b.material)]; if (!p || !E) return b;
      const near = (v, ref) => !num(ref) || (v / ref > 0.2 && v / ref < 5);
      const o = { ...b }; if (near(E * p.A, b.EA_kN)) o.EA_kN = E * p.A; if (p.I && near(E * p.I, b.EI_kNm2)) o.EI_kNm2 = E * p.I; return o;
    }) };
  }

  // Cadena de barras seguidas del mismo elemento que contiene la barra dada, de izquierda a derecha.
  function chain(els, crit) {
    const adj = new Map(); for (const e of els) for (const n of [e.i, e.j]) adj.set(n, [...(adj.get(n) || []), e]);
    const walk = (from, e0) => { const out = []; let e = e0, n = from; while (e) { out.push(e); n = e.i === n ? e.j : e.i; const nx = adj.get(n).filter((q) => !out.includes(q)); if (nx.length !== 1 || adj.get(n).length !== 2) break; e = nx[0]; } return out; };
    if ([...adj.values()].some((a) => a.length > 2)) return [crit];
    const a = walk(crit.i, crit), b = walk(crit.j, crit);
    return [...b.slice(1).reverse(), ...a];
  }

  // Leyes a lo largo de la cadena: s (m), N, T, M con el criterio de signos de los apuntes.
  function laws(ch, nodes) {
    let list = ch, start = ch[0].i;
    if (ch.length > 1) { const e = ch[0], f = ch[1]; start = [f.i, f.j].includes(e.i) ? e.j : e.i; }
    const last = ch.reduce((n, e) => (e.i === n ? e.j : e.i), start), A = nodes[start], B = nodes[last];
    const rev = B.x < A.x - 1e-9 || (Math.abs(B.x - A.x) <= 1e-9 && B.y < A.y);
    let n = start; if (rev) { list = [...ch].reverse(); n = last; }
    const first = n, pts = [], joints = [{ s: 0, n }]; let s0 = 0;
    for (const e of list) {
      const fwd = e.i === n, dir = (fwd ? 1 : -1) * e.o, ps = fwd ? e.pts : [...e.pts].reverse();
      for (const p of ps) pts.push({ s: s0 + (fwd ? p.x : e.L - p.x), N: p.N, T: p.T, M: dir * p.M, e });
      s0 += e.L; n = fwd ? e.j : e.i; joints.push({ s: s0, n });
    }
    return { pts, joints, L: s0, first, last: n, list };
  }

  const sigma = (p, q) => { if (!q) return null; const n = p.N / q.A / 1000, k = q.I ? p.M / q.I / 1000 : 0; return { n, ms: -k * q.ys, mi: k * q.yi, sup: n - k * q.ys, inf: n + k * q.yi }; };
  const worst = (g) => Math.max(Math.abs(g.sup), Math.abs(g.inf));

  let state = null;
  function render(model, res, r2) {
    const root = $("partes"); clear(root); state = { model, res, cards: [], uses: [] };
    const info = new Map((r2.piezas || []).map((p) => [key(p.elemento), p])), groups = new Map();
    for (const e of res.els) { const k = key(e.bar.elemento) || e.bar.tipo; groups.set(k, [...(groups.get(k) || []), e]); }
    const Nm = Math.max(...res.els.map((e) => Math.abs(e.Nmax))), Mm = Math.max(1e-9, ...res.els.map((e) => Math.abs(e.Mmax)));
    const order = [...groups.keys()].sort((a, b) => { const o = (r2.piezas || []).map((p) => key(p.elemento)), i = o.indexOf(a), j = o.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
    for (const k of order) {
      const els = groups.get(k), inf = info.get(k) || {}, truss = els.every((e) => e.truss);
      const mat = key(els[0].bar.material) || (truss ? "cable" : "acero"), geo = props(inf.seccion);
      const E = Emat[mat] || 2.1e8, pr = geo || { A: num(els[0].bar.EA_kN) / E, I: truss ? 0 : num(els[0].bar.EI_kNm2) / E, ys: 0, yi: 0, n: 1 };
      const sc = (e, p) => (truss ? Math.abs(p.N) : geo ? worst(sigma(p, pr)) : Math.abs(p.N) / Nm + Math.abs(p.M) / Mm);
      let crit = els[0], best = -1; for (const e of els) for (const p of e.pts) { const v = sc(e, p); if (v > best) { best = v; crit = e; } }
      const lw = laws(chain(els, crit), res.nodes); let cp = lw.pts[0]; best = -1; for (const p of lw.pts) { const v = sc(p.e, p); if (v > best * 1.0001) { best = v; cp = p; } }
      const sg = sigma(cp, pr), mx = (q) => Math.max(...lw.pts.map((p) => Math.abs(p[q])));
      const sM = pr.I && geo ? Math.max(...lw.pts.map((p) => Math.max(Math.abs(sigma(p, pr).ms), Math.abs(sigma(p, pr).mi)))) : null;
      const sN = mx("N") / pr.A / 1000, showM = !truss && (sM != null ? sM > 0.05 * (sM + sN) : mx("M") > 0.03 * Mm), showN = sM != null ? sN > 0.03 * (sM + sN) : mx("N") > 0.02 * Nm;
      card(root, { k, els, inf, truss, mat, geo, pr, lw, cp, sg, sM, showM, showN: showN || !showM });
    }
    entera($("s-esf"));
  }

  function row(tb, a, b, strong) { const tr = mk("tr", strong ? "sum" : null); tr.append(mk("td", null, a)); const td = mk("td"); td.append(...[].concat(b)); tr.append(td); tb.append(tr); }
  function mpa(v) { const a = Math.abs(v); return (v < 0 ? "−" : "") + es(a, a < 10 ? 1 : 0) + " MPa"; }

  function card(root, c) {
    const { inf, els, lw, cp, sg, pr, geo, truss, mat } = c, art = mk("article", "pz");
    art.append(mk("h3", null, inf.titulo || c.k.charAt(0).toUpperCase() + c.k.slice(1)));
    const p = mk("div", "que"); rich(p, inf.como_trabaja || (truss ? "Solo trabaja a axil." : "Trabaja a axil y flexión.")); art.append(p);

    // Fila 1: dónde está + diagramas
    const r1 = mk("div", "pz1"), loc = mk("figure"), dia = mk("figure");
    const sL = S("svg", { role: "img", "aria-label": "Dónde está esta pieza en la estructura" }), sD = S("svg", { role: "img", "aria-label": "Diagramas de esfuerzos de la pieza" });
    const many = truss && els.length > 2, dentro = dentroDe(cp, lw);
    loc.append(sL); { const f = mk("figcaption"); f.append(mk("b", null, "Dónde está. "), document.createTextNode(els.length > 1 ? (truss ? "En rojo, todas; en grueso, la " + cp.e.id + ", la más cargada." : "En rojo, la pieza entera; " + (c.showM ? "A es la sección más solicitada." : "el punto marca la sección más cargada.")) : "En rojo.")); loc.append(f); }
    const rel = [c.showN && "axil", c.showM && "cortante", c.showM && "flector"].filter(Boolean);
    dia.append(sD); { const f = mk("figcaption"); f.append(mk("b", null, "Diagramas" + (truss && els.length > 1 ? " de la barra " + cp.e.id : "") + ". ")); let t = "La pieza se dibuja en horizontal" + (lw.list.length > 1 ? ", con sus " + lw.list.length + " tramos seguidos" : "") + ". ";
      if (!c.showM) t += truss || Math.max(...lw.pts.map((q) => Math.abs(q.M))) < 1 ? (mat === "cable" ? "Un cable solo resiste tracción: no tiene cortante ni flector." : "En el modelo está articulada en los extremos y sin carga en medio: solo tiene axil.") : "Solo se dibuja el axil: el flector añade apenas " + (c.sM != null ? mpa(c.sM) : fmtM(Math.max(...lw.pts.map((q) => Math.abs(q.M))))) + ".";
      else t += "La línea A marca la sección más solicitada" + (dentro ? "." : ", en el extremo " + (cp.s < lw.L / 2 ? "izquierdo." : "derecho."));
      f.append(document.createTextNode(t)); dia.append(f); }
    r1.append(loc, dia); art.append(r1);
    state.cards.push([sL, () => locator(sL, c)], [sD, () => stacked(sD, c)]);
    if (many && inf.explica_reparto) reparto(art, c); else if (many) { const f = mk("figure", "cmp"), s = S("svg", { role: "img", "aria-label": "Axil de cada barra" }); f.append(s); const fc = mk("figcaption"); fc.append(mk("b", null, "Todas a tracción, con axiles distintos. "), document.createTextNode("Axil de cada una.")); f.append(fc); art.append(f); state.cards.push([s, () => compare(s, c)]); }

    // Fila 2: sección, tensiones y números. Con axil y flector a la vez, la sección A tiene su propio bloque
    const r2 = mk("div", "pz2"), junto = geo && c.showM && pr.I && inf.seccion.forma === "cajon_losa";
    if (junto) {
      const signo = (v) => (v < 0 ? "comprime" : "tracciona"), lugar = dentro ? "" : ", en el extremo " + (cp.s < lw.L / 2 ? "izquierdo" : "derecho") + " de los diagramas", nh = mat === "mixto" ? N_HORM : 1, peor = Math.abs(sg.sup / nh) > Math.abs(sg.inf) ? ["superior", sg.sup / nh] : ["inferior", sg.inf];
      const b = mk("div", "secA"), f = mk("figure"), s = S("svg", { role: "img", "aria-label": "Sección A del tablero y, a la misma altura, las tensiones del axil, del flector y su suma" }), fc = mk("figcaption");
      const vecino = dentro ? "" : endName(cp.s < lw.L / 2 ? lw.first : lw.last, c), donde = vecino ? " Está en el extremo del " + (inf.titulo || c.k).toLowerCase() + (/^(torre|pila|viga)/i.test(vecino) ? ", junto a la " : ", junto al ") + vecino + "." : "";
      const cab = mk("div", "cabA"), ct = mk("div"), lo = S("svg", { role: "img", "aria-label": "Situación de la sección A en el puente" }), p1 = mk("p"); p1.append(mk("b", null, "Dónde está. "), document.createTextNode("Es la sección con mayor tensión de toda la pieza." + donde + " " + (inf.nota_critica || ""))); ct.append(mk("h4", null, "Tensiones en la sección A, la más solicitada"), p1, mk("p", null, "Se corta por ahí para calcular qué tensión produce cada esfuerzo a cada altura. Después se suman: es el principio de superposición.")); cab.append(ct, lo); state.cards.push([lo, () => locator(lo, c)]);
      c.vt = { N: false, M: false, S: true }; art.append(b); b.append(cab, botones([["N", "Axil, N/A"], ["M", "Flector, −M·y/I"], ["S", "Suma"]], c.vt, () => corteA(s, c)), f);
      f.append(s, fc); fc.append(mk("b", null, "Sección A, vista de frente, y sus tensiones. "), document.createTextNode("Las líneas discontinuas unen cada altura de la sección con su tensión: fibra superior, fibra neutra del flector y fibra inferior. La altura está ampliada respecto al ancho para que se lea mejor. Al activar el flector, el trozo curvado azul señala las fibras que se estiran y el rojo, las que se acortan. ")); richInline(fc, (inf.nota_seccion || "") + " "); state.cards.push([s, () => corteA(s, c)]);
      const tx = mk("div", "lee"), li = (t, x) => { const p = mk("p"); p.append(mk("b", null, t), document.createTextNode(x)); tx.append(p); };
      li("Axil. ", (cp.N < 0 ? "Comprime" : "Tracciona") + " toda la sección" + (nh > 1 ? ". La losa y el cajón están unidos y se " + (cp.N < 0 ? "acortan" : "alargan") + " lo mismo, pero el hormigón es unas " + nh + " veces menos rígido (n = Ea/Ec = " + nh + "), así que su tensión es " + nh + " veces menor: " + mpa(sg.n) + " en el acero y " + mpa(sg.n / nh) + " en la losa." : ": σ = N/A = " + mpa(sg.n) + ".")); if (nh > 1) li("La diferencia no se debe al área. ", "La tensión de cada material es σ = E · ε, con la misma deformación ε en los dos. Una losa más grande se llevaría más fuerza y bajaría la tensión en ambos, pero la del acero seguiría siendo " + nh + " veces mayor. En σ = N/A, A es la sección homogeneizada: la del acero más la de la losa dividida entre " + nh + "."); li("Flector. ", "Es " + (cp.M < 0 ? "negativo" : "positivo") + ": " + signo(sg.ms) + " la parte de arriba (" + mpa(sg.ms / nh) + (nh > 1 ? " en la losa" : "") + ") y " + signo(sg.mi) + " la de abajo (" + mpa(sg.mi) + "). En la fibra neutra vale cero." + (Math.abs(pr.ys - pr.yi) > 0.05 * (pr.ys + pr.yi) ? " El centro de gravedad de la sección queda a " + es(pr.ys) + " m de la cara superior y a " + es(pr.yi) + " m de la inferior." : ""));
      li("Suma. ", (sg.sup * sg.inf > 0 ? "Toda la sección queda " + (sg.sup < 0 ? "comprimida" : "traccionada") + ". " : "") + "La fibra más solicitada es la " + peor[0] + ", con " + mpa(peor[1]) + "."); if (nh > 1) li("Losa y acero. ", "Por esa diferencia de rigidez, el diagrama da un salto en la unión: la deformación es la misma a los dos lados, pero la tensión no."); r2.append(tx);
    }
    if (geo && !junto) { const f = mk("figure", inf.seccion.forma === "cajon_losa" ? "wide" : null), s = S("svg", { role: "img", "aria-label": "Sección acotada" }); f.append(s); const fc = mk("figcaption"); fc.append(mk("b", null, "Sección, cortada y vista de frente. ")); richInline(fc, (inf.nota_seccion || "") + " "); if (inf.etiqueta && !/\[(Fuente|Estimado|Visible)/i.test(inf.nota_seccion || "")) fc.append(tagEl(String(inf.etiqueta))); f.append(fc); r2.append(f); state.cards.push([s, () => section(s, c)]); }
    if (geo && c.showM && pr.I && !junto) { const f = mk("figure", null), s = S("svg", { role: "img", "aria-label": "Tensiones del axil, del flector y su suma" }); f.append(s); const fc = mk("figcaption"); fc.append(mk("b", null, "Tensiones en la sección más cargada. "), document.createTextNode("Las del axil y las del flector se suman (superposición). Cada cajita dice qué esfuerzo crea esas tensiones; en la suma están los dos." + (mat === "mixto" ? " Dibujadas como si todo fuera acero; en la losa de hormigón son unas " + N_HORM + " veces menores." : ""))); f.append(fc); r2.append(f); state.cards.push([s, () => stress(s, c)]); }
    const box = mk("div", "num"), t = mk("table"), tb = mk("tbody"); t.append(tb);
    if (c.showN) row(tb, "Axil N", fmtF(cp.N) + (cp.N >= 0 ? " (tracción)" : " (compresión)"));
    if (c.showM) { row(tb, "Flector M", fmtM(cp.M) + (cp.M < 0 ? ", tracción arriba" : ", tracción abajo")); row(tb, "Cortante máximo", fmtF(Math.max(...lw.pts.map((q) => Math.abs(q.T))))); }
    row(tb, "Área A", (pr.A < 0.1 ? es(pr.A * 1e4, 0) + " cm²" : es(pr.A) + " m²") + (pr.n > 1 ? " (las " + pr.n + " juntas)" : "") + (mat === "mixto" ? " de acero equivalente" : ""));
    if (c.showM && pr.I) row(tb, "Inercia I", pr.I < 0.01 ? es(pr.I * 1e8, 0) + " cm⁴" : es(pr.I) + " m⁴");
    let lim = num(inf.limite_MPa), used = null, sTop = null;
    if (!c.showM) { row(tb, "Tensión σ = N/A", mpa(sg.n), true); if (lim) used = Math.abs(sg.n) / lim; }
    else if (geo) {
      sTop = mat === "mixto" ? sg.sup / N_HORM : sg.sup; const lt = mat === "mixto" ? num(inf.limite_sup_MPa) : lim;
      row(tb, "Tensión arriba" + (mat === "mixto" ? " (hormigón)" : ""), mpa(sTop) + (lt ? " de " + es(lt, 0) : ""), true); row(tb, "Tensión abajo" + (mat === "mixto" ? " (acero)" : ""), mpa(sg.inf) + (lim ? " de " + es(lim, 0) : ""), true);
      if (lim) used = Math.max(Math.abs(sg.inf) / lim, lt ? Math.abs(sTop) / lt : 0);
    }
    if (lim) row(tb, "Límite en servicio", mpa(lim) + (inf.limite_texto ? " (" + inf.limite_texto + ")" : ""));
    if (lim && !c.showM) { const A = Math.abs(cp.N) / lim / 1000; row(tb, "Sección mínima N/\u2060σ", A < 0.1 ? es(A * 1e4, 0) + " cm²" : es(A) + " m²"); }
    if (!truss && !c.showM && cp.N < 0 && pr.I) { const P = (Math.PI ** 2 * (Emat[mat] || 2.1e8) * pr.I) / lw.L ** 2; row(tb, "Pandeo (Euler, L = " + es(lw.L, 0) + " m)", fmtF(P) + ": " + es(P / Math.abs(cp.N), 0) + " veces N, en este plano"); }
    box.append(t);
    if (used != null) { state.uses.push({ n: inf.titulo || c.k, used, d: c.showM ? "Axil " + fmtF(cp.N) + " · flector " + fmtM(cp.M) : (cp.N >= 0 ? "Tracción " : "Compresión ") + fmtF(Math.abs(cp.N)) + " · " + mpa(Math.abs(sg.n)) }); const m = mk("div", "meter"), i = mk("i"); i.style.width = Math.min(100, used * 100) + "%"; if (used > 1) i.className = "over"; m.append(i); box.append(m, mk("div", "meta", used > 1 ? "Sale un " + es(used * 100, 0) + " % del límite: la sección estimada es insuficiente o el modelo exagera." : "Usa un " + es(used * 100, 0) + " % del límite de servicio.")); }
    r2.append(box); art.append(r2);
    const dl = mk("dl", "facts"); for (const [a, b] of [["Material", inf.material], ["Por qué esa sección", inf.por_que_seccion], ["Limitaciones", inf.no_incluye]]) if (b) { const dd = mk("dd"); richInline(dd, b); dl.append(mk("dt", null, a), dd); }
    if (dl.firstChild) art.append(dl);
    if (geo && inf.seccion.forma === "cordones" && Math.abs(lim - 837) < 60) { // qué significa el límite del 45 %
      const f = mk("div", "fat"), fig = mk("figure"), s = S("svg", { role: "img", "aria-label": "Tensión del cable en el tiempo, frente al límite y a la rotura" }), tx = mk("div"), P = (html) => { const q = mk("p"); q.append(...html); tx.append(q); }, B = (t) => mk("b", null, t);
      fig.append(s); fig.append(mk("figcaption", null, "Esquema: el rango de tensión es orientativo, no está calculado.")); 
      P([B("La rotura "), "es la tensión a la que el cordón rompe en un ensayo de tracción: unos 1860 MPa. El límite es menos de la mitad: 0,45 · 1860 ≈ 837 MPa."]);
      P([B("La fatiga "), "es la rotura por cargas repetidas, como la de un clip que se dobla muchas veces. En un tirante, cada camión y cada racha de viento hacen variar un poco su tensión, millones de veces, y eso puede iniciar grietas pequeñas, sobre todo en los anclajes."]);
      const a = mk("a", null, "Astiz, 2021"); a.href = "https://hormigonyacero.com/index.php/ache/article/download/3064/255"; a.target = "_blank"; a.rel = "noopener";
      P([B("Por eso el límite es tan bajo. "), "El daño depende sobre todo del rango de tensión, que con un límite bajo también es pequeño. Los cables se ensayan en esas condiciones: con el 45 % como tensión máxima, un rango de 200 MPa y unos 2 millones de repeticiones (", a, ")."]);
      const l = mk("a", null, "La fatiga, en general"); l.href = "#fatiga"; P([l]);
      f.append(fig, tx); const pl = mk("details", "todo"); pl.append(mk("summary", null, "¿Qué significa «45 % de la rotura, por fatiga»?"), f); art.append(pl); state.cards.push([s, () => fatigue(s, c)]);
    }
    root.append(art); art.querySelectorAll("svg").forEach((s) => ro2.observe(s));
  }

  // ---------- Dibujo ----------
  function pen(svg, H) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const W = svg.clientWidth || 600; svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const C = Object.fromEntries([...["ink", "mut", "red", "blue", "redt", "bluet", "fig", "steel", "conc"].map((k) => [k, css("--" + k)]), ["tr", css("--trac")], ["co", css("--comp")], ["trt", css("--tract")], ["cot", css("--compt")]]);
    return lapiz(svg, W, C);
  }
  function lapiz(svg, W, C) {
    const ln = (x1, y1, x2, y2, c = C.ink, w = 1.4, o = {}) => S("line", { x1, y1, x2, y2, stroke: c, "stroke-width": w, "stroke-linecap": "round", ...o }, svg);
    const path = (d, c = C.ink, w = 1.4, fill = "none", o = {}) => S("path", { d, stroke: c, "stroke-width": w, fill, "stroke-linejoin": "round", ...o }, svg);
    const head = (x, y, a, c, s = 7) => path(`M${x} ${y}L${x + s * Math.cos(a + 2.7)} ${y + s * Math.sin(a + 2.7)}L${x + s * Math.cos(a - 2.7)} ${y + s * Math.sin(a - 2.7)}Z`, c, 1, c);
    const arrow = (x1, y1, x2, y2, c = C.ink, w = 1.6, s = 7) => { ln(x1, y1, x2, y2, c, w); head(x2, y2, Math.atan2(y2 - y1, x2 - x1), c, s); };
    const text = (x, y, s, o = {}) => { const t = S("text", { x, y, fill: o.c || C.ink, "font-size": o.size || 12.5, "font-weight": o.w || 400, "text-anchor": o.a || "middle", "font-family": o.serif ? "Literata,Georgia,serif" : "Overpass,system-ui,sans-serif", ...(o.serif ? { "font-style": "italic" } : {}), stroke: C.fig, "stroke-width": 4, "paint-order": "stroke" }, svg); t.textContent = s; return t; };
    const dimH = (x1, x2, y, s) => { ln(x1, y - 4, x1, y + 4, C.mut, 1); ln(x2, y - 4, x2, y + 4, C.mut, 1); ln(x1, y, x2, y, C.mut, 1); if (x2 - x1 > 24) { head(x2, y, 0, C.mut, 5); head(x1, y, Math.PI, C.mut, 5); } text((x1 + x2) / 2, y + 16, s, { w: 600 }); };
    const dimV = (x, y1, y2, s, a = "start") => { ln(x - 4, y1, x + 4, y1, C.mut, 1); ln(x - 4, y2, x + 4, y2, C.mut, 1); ln(x, y1, x, y2, C.mut, 1); if (y2 - y1 > 24) { head(x, y2, Math.PI / 2, C.mut, 5); head(x, y1, -Math.PI / 2, C.mut, 5); } text(x + (a === "start" ? 8 : -8), (y1 + y2) / 2 + 4, s, { a, w: 600 }); };
    return { svg, W, C, ln, path, head, arrow, text, dimH, dimV };
  }

  // Esfuerzos superpuestos: cada uno con su trama (axil, rayas a lo largo; cortante, rayas de través; flector, color liso), azul si es positivo y rojo si es negativo
  const ESF = { N: "Axil", T: "Cortante", M: "Flector" };
  function trama(g, k, pos, giro = 0) {
    const { C, svg } = g, col = pos ? C.tr : C.co; if (k === "M") return pos ? C.trt : C.cot; const id = "tr" + (trama.n = (trama.n || 0) + 1);
    const p = S("pattern", { id, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: `rotate(${giro + (k === "T" ? 90 : 0)})` }, svg); S("path", { d: "M0 3H6", stroke: col, "stroke-width": 1.3, opacity: 0.6 }, p); return `url(#${id})`;
  }
  // Rótulo con el símbolo del esfuerzo y su valor, colocado donde no pise a otro
  function rotulos(g, l, x0, x1, y1) {
    const { C, svg, text } = g, z = 0.55, sitios = [], nar = g.W < 560; for (const o of l) {
      const q = nar && o.k ? { ...o, k: null, t: o.k + " " + o.t } : o; // en pantallas estrechas, la letra del esfuerzo en vez del símbolo
      const hw = q.k ? HALF[q.k][0] * z : 0, an = q.t.length * 7.4 + (q.k ? 2 * hw + 7 : 0), al = 22; let ok = null;
      for (const [dx, dy] of [[((q.h || 0) * an) / 2, 0], [an / 2 + 8, 0], [-an / 2 - 8, 0], [0, 1], [an / 2 + 8, 1], [-an / 2 - 8, 1], [an / 2 + 8, 2], [-an / 2 - 8, 2], [0, 2], [an, 0], [-an, 0], [an, 1], [1.5 * an, 0], [2 * an, 0], [an, 3], [0, 3], [0, 4]]) {
        const x = Math.min(Math.max(q.x + dx, x0 + an / 2), x1 - an / 2), y = Math.min(Math.max(q.y + (q.d || 1) * (16 + dy * 22), 14), y1 - 12), b = [x - an / 2 - 3, y - al / 2, x + an / 2 + 3, y + al / 2]; if (!ok) ok = [x, y, b];
        if (!sitios.some((s) => b[0] < s[2] && b[2] > s[0] && b[1] < s[3] && b[3] > s[1])) { ok = [x, y, b]; break; }
      }
      const [x, y, b] = ok; sitios.push(b); if (Math.hypot(x - q.x, y - q.y) > 1.6 * an + 20) g.ln(q.x, q.y, Math.abs(x - q.x) > an / 2 ? x - Math.sign(x - q.x) * (an / 2 + 2) : x, Math.abs(x - q.x) > an / 2 ? y : y - Math.sign(y - q.y) * 10, C.mut, 1);
      if (q.k) symbol(g, q.k, q.pos, x - an / 2 + hw, y, z); text(x + (q.k ? hw + 3.5 : 0), y + 4.5, q.t, { w: 700, size: 13.5, c: q.c || (q.pos ? C.tr : C.co) });
    }
  }
  // Botones que muestran u ocultan cada esfuerzo
  function botones(l, ver, pinta) {
    const w = mk("div", "ver"); w.setAttribute("role", "group"); w.setAttribute("aria-label", "Esfuerzos que se muestran"); for (const [k, n] of l) { const b = mk("button"), i = mk("i", "t" + k); b.type = "button"; b.append(i, document.createTextNode(n)); b.setAttribute("aria-pressed", String(ver[k])); b.onclick = () => { ver[k] = !ver[k]; b.setAttribute("aria-pressed", String(ver[k])); pinta(); }; w.append(b); }
    return w;
  }

  // El puente entero, con sus esfuerzos superpuestos
  function entera(root) {
    if (!root) return; clear(root); const ver = { N: true, T: false, M: true }, f = mk("figure"), s = S("svg", { role: "img", "aria-label": "La estructura entera con sus esfuerzos: axil, cortante y flector" }), fc = mk("figcaption"), pinta = () => {
      dibujaEntera(s, ver); clear(fc); fc.append(mk("b", null, "Esfuerzos en la estructura entera. "), document.createTextNode([ver.N && "Axil: cada barra en azul si está traccionada o en rojo si está comprimida; más gruesa, más fuerza.", ver.T && "Cortante: diagrama rayado junto al tablero.", ver.M && "Flector: diagrama de color liso junto al tablero, dibujado en el lado comprimido."].filter(Boolean).join(" ") || "Pulsa un botón para ver un esfuerzo."));
    };
    f.append(s, fc); root.append(botones(Object.entries(ESF), ver, pinta), f); state.cards.push([s, pinta]); ro2.observe(s);
  }
  function dibujaEntera(svg, ver) {
    const { res, model } = state, ns = res.nodes, W0 = svg.clientWidth || 600, nar = W0 < 620, xs = ns.map((n) => n.x), ys = ns.map((n) => n.y), ax = Math.min(...xs), ay = Math.min(...ys), sx = Math.max(...xs) - ax || 1, sy = Math.max(...ys) - ay || 1, my = nar ? 58 : 96, mt = 30, k = Math.min((W0 - (nar ? 28 : 96)) / sx, 430 / sy), H = Math.round(sy * k + mt + my), g = pen(svg, H), { W, C, ln, path } = g;
    const P = (x, y) => [(W - sx * k) / 2 + (x - ax) * k, mt + sy * k - (y - ay) * k], ends = (e) => [P(ns[e.i].x, ns[e.i].y), P(ns[e.j].x, ns[e.j].y)], mx = (q) => Math.max(1e-9, ...res.els.map((e) => Math.abs(e[q + "max"]))), Nm = mx("N"), rot = [];
    const amp = { M: nar ? 34 : 62, T: nar ? 26 : 46 };
    for (const q of ["M", "T"]) if (ver[q]) {
      const m = mx(q); let hi = null, lo = null; const vigas = res.els.filter((e) => !e.truss && Math.abs(e[q + "max"]) > 0.02 * m);
      for (const e of vigas) {
        const n1 = ns[e.i], b = (p) => P(n1.x + e.c * p.x, n1.y + e.s * p.x), n = [-e.s * e.o, -e.c * e.o], pt = (p) => { const [x, y] = b(p); return [x + (n[0] * p[q] * amp[q]) / m, y + (n[1] * p[q] * amp[q]) / m]; }, giro = (-Math.atan2(e.s, e.c) * 180) / Math.PI;
        let tr = []; const cierra = () => { if (tr.length > 1) { const v = tr.reduce((a, p) => a + p[q], 0) > 0, d = tr.map((p) => pt(p).map((z) => z.toFixed(1)).join(" ")); path("M" + b(tr[0]).join(" ") + "L" + d.join("L") + "L" + b(tr.at(-1)).join(" ") + "Z", "none", 0, trama(g, q, v, giro)); path("M" + d.join("L"), v ? C.tr : C.co, 1.6); } tr = []; };
        e.pts.forEach((p, i) => { const a = e.pts[i - 1]; if (a && a[q] * p[q] < 0) { const c = { x: a.x + ((p.x - a.x) * a[q]) / (a[q] - p[q]), [q]: 0 }; tr.push(c); cierra(); tr.push(c); } tr.push(p); const w = pt(p); if (!hi || p[q] > hi.v) hi = { v: p[q], w, b: b(p)[1] }; if (!lo || p[q] < lo.v) lo = { v: p[q], w, b: b(p)[1] }; }); cierra();
      }
      for (const u of [hi, lo]) if (u && Math.abs(u.v) > 0.15 * m) rot.push({ k: q, pos: u.v > 0, x: u.w[0], y: u.v > 0 ? Math.max(u.w[1], u.b) : u.w[1], ...(q === "T" && u.v > 0 ? { y: u.w[1], d: -1, h: 0.9 } : { d: 1 }), t: q === "M" ? fmtM(u.v) : (u.v > 0 ? "+" : "") + fmtF(u.v) });
    }
    for (const e of [...res.els].sort((a, b) => Math.abs(a.Nmax) - Math.abs(b.Nmax))) { const [a, b] = ends(e), r = Math.abs(e.Nmax) / Nm; ver.N && r > 0.01 ? ln(...a, ...b, e.Nmax > 0 ? C.tr : C.co, (nar ? 1.2 : 1.6) + (nar ? 5 : 8.5) * r) : ln(...a, ...b, e.truss ? C.mut : C.ink, e.truss ? 1.1 : 3); }
    for (const a of model.apoyos || []) { const n = res.idx.get(String(a.nudo)); if (n == null) continue; const [x, y] = P(ns[n].x, ns[n].y); if (key(a.tipo).startsWith("empotr")) path(`M${x - 11} ${y + 1}h22v8h-22Z`, C.ink, 1, C.ink); else { path(`M${x} ${y + 3}l-8 12h16Z`, C.ink, 1.6, C.fig); ln(x - 11, y + 18, x + 11, y + 18, C.ink, 1.4); } }
    if (ver.N) { const gr = new Map(); for (const e of res.els) { const q = key(e.bar.elemento) || e.id; if (!gr.has(q) || Math.abs(e.Nmax) > Math.abs(gr.get(q).Nmax)) gr.set(q, e); } for (const e of gr.values()) if (Math.abs(e.Nmax) > 0.03 * Nm) { const [a, b] = ends(e), pl = Math.abs(a[1] - b[1]) < 4; if (pl) { rot.push({ k: "N", pos: e.Nmax > 0, x: (a[0] + b[0]) / 2 + (nar ? 34 : 0), y: a[1] + 3, h: 0, d: 1, t: (e.Nmax > 0 ? "+" : "") + fmtF(e.Nmax) }); continue; }
      // en una barra inclinada, el símbolo y su valor van en línea, paralelos a ella y pegados a un lado: fuera del abanico y, en el pilono, por el lado de la retenida
      const [p, q] = a[0] < b[0] ? [a, b] : [b, a]; const an = Math.atan2(q[1] - p[1], q[0] - p[0]), py = /pilono|torre/i.test(e.bar.elemento), t = py ? (nar ? 0.46 : 0.64) : 0.5, z = nar ? 0.62 : 0.85, s = (e.Nmax > 0 ? "+" : "") + fmtF(e.Nmax), sz = nar ? 13 : 15, wt = s.length * sz * 0.56, hw = HALF.N[0] * z, l = 2 * hw + 7 + wt, gr2 = (nar ? 1.2 : 1.6) + (nar ? 5 : 8.5) * (Math.abs(e.Nmax) / Nm), of = gr2 / 2 + (nar ? 10 : 14), sg = py ? 1 : -1, G = S("g", { transform: `translate(${(p[0] + (q[0] - p[0]) * t - Math.sin(an) * of * sg).toFixed(1)} ${(p[1] + (q[1] - p[1]) * t + Math.cos(an) * of * sg).toFixed(1)}) rotate(${((an * 180) / Math.PI).toFixed(1)})` }, svg), gg = lapiz(G, W, C);
      symbol(gg, "N", e.Nmax > 0, -l / 2 + hw, 0, z); gg.text(l / 2 - wt / 2, sz * 0.35, s, { w: 700, size: sz, c: e.Nmax > 0 ? C.tr : C.co }); } }
    rotulos(g, rot, 4, W - 4, H);
  }

  const dentroDe = (cp, lw) => cp.s > 1e-6 * lw.L && cp.s < lw.L * (1 - 1e-6);
  // Sección A: el mismo distintivo en el localizador, en los diagramas y en el corte
  function marcaA({ C, svg }, x, y) { S("circle", { cx: x, cy: y, r: 9.5, fill: C.ink, stroke: C.fig, "stroke-width": 2 }, svg); const t = S("text", { x, y: y + 4.6, fill: C.fig, "font-size": 13, "font-weight": 700, "text-anchor": "middle", "font-family": "Overpass,system-ui,sans-serif" }, svg); t.textContent = "A"; }

  function locator(svg, c) {
    const H = 170, { W, C, ln } = pen(svg, H), ns = state.res.nodes, xs = ns.map((n) => n.x), ys = ns.map((n) => n.y);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), sx = Math.max(...xs) - x0 || 1, sy = Math.max(...ys) - y0 || 1, k = Math.min((W - 32) / sx, (H - 40) / sy);
    const P = (n) => [(W - sx * k) / 2 + (n.x - x0) * k, H / 2 + (sy * k) / 2 - (n.y - y0) * k];
    for (const on of [false, true]) for (const e of state.res.els) { const mine = c.els.includes(e); if (mine !== on) continue; const a = P(ns[e.i]), b = P(ns[e.j]), hot = mine && c.truss && e === c.cp.e; ln(...a, ...b, mine ? C.red : C.mut, hot ? 4 : mine ? (c.truss ? 1.2 : 4) : 0.9, mine ? {} : { opacity: 0.55 }); }
    if (!c.truss) { const e = c.cp.e, a = ns[e.i], b = ns[e.j], p = e.pts.reduce((m, q) => (Math.abs(q.N - c.cp.N) + Math.abs(q.T - c.cp.T) < Math.abs(m.N - c.cp.N) + Math.abs(m.T - c.cp.T) ? q : m)).x / e.L, q = P({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p }); if (c.showM) marcaA({ C, svg }, q[0], q[1]); else S("circle", { cx: q[0], cy: q[1], r: 6, fill: C.fig, stroke: C.ink, "stroke-width": 2 }, svg); }
  }

  function endName(n, c) {
    const sup = (state.model.apoyos || []).find((a) => state.res.idx.get(String(a.nudo)) === n);
    const o = [...new Set(state.res.els.filter((e) => (e.i === n || e.j === n) && !c.els.includes(e)).map((e) => String(e.bar.elemento || e.bar.tipo)))];
    const other = o.find((s) => /pilono|torre|pila|arco|tablero|viga/i.test(s));
    return sup && !other ? "apoyo" : other ? other : sup ? "apoyo" : o[0] || "extremo libre";
  }

  // Símbolo de signo de los apuntes (rebanada con sus fuerzas o momentos), centrado en x, y con
  // escala z. Va dentro de la zona de color del diagrama.
  const HALF = { N: [39, 12], T: [22, 16], M: [24, 17], MT: [46, 15] };
  function symbol(g, k, pos, x, y, z) {
    const { C, svg } = g, n0 = svg.childNodes.length, col = pos ? C.tr : C.co, q = Math.PI / 4, d = pos ? 1 : -1;
    const arc = (a0, a1, ccw) => { const r = 20, at = (a) => [r * Math.cos(a), r * Math.sin(a)], b = at(a1); g.path(`M${at(a0).join(" ")}A${r} ${r} 0 0 ${ccw ? 0 : 1} ${b.join(" ")}`, C.ink, 1.8); g.head(...b, ccw ? a1 - Math.PI / 2 : a1 + Math.PI / 2, C.ink); };
    const c = k === "N" ? col : C.ink;
    S("rect", { x: -11, y: -11, width: 22, height: 22, fill: C.fig, stroke: c, "stroke-width": 1.8 }, svg); if (k !== "M" && k !== "T") g.text(0, 5, pos ? "+" : "−", { w: 700, size: 15, c }).setAttribute("stroke", "none"); // flectores y cortantes, sin signo dentro, como en los apuntes
    if (k === "N") for (const s of [-1, 1]) pos ? g.arrow(s * 13, 0, s * 38, 0, c, 1.8) : g.arrow(s * 39, 0, s * 14, 0, c, 1.8);
    else if (k === "MT") for (const s of [-1, 1]) { // doble flecha hacia fuera si es positivo y, por la regla de la mano derecha, el giro visto por delante
      const [a, b] = pos ? [13, 45] : [45, 13], e = s * d, xg = s * (pos ? 23 : 35), o = s * (pos ? 1 : -1); g.arrow(s * a, 0, s * b, 0, C.ink, 1.8); g.head(s * b - o * 7, 0, o > 0 ? 0 : Math.PI, C.ink);
      const D = `M${xg + 2} ${-13 * e}A5 13 0 0 ${e > 0 ? 0 : 1} ${xg + 2} ${13 * e}`; g.path(D, C.fig, 4.5); g.path(D, C.ink, 1.6); g.head(xg + 3, 13 * e, (e * Math.PI) / 2 - e * 0.5, C.ink);
    }
    else if (k === "T") { g.arrow(-18, 15 * d, -18, -15 * d, C.ink, 1.8); g.arrow(18, -15 * d, 18, 15 * d, C.ink, 1.8); }
    else if (pos) { arc(3 * q, 5 * q, false); arc(q, -q, true); } else { arc(5 * q, 3 * q, true); arc(-q, q, false); }
    const own = [...svg.childNodes].slice(n0), G = S("g", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${z})` }, svg); G.append(...own);
  }

  // Mayor escala a la que el símbolo cabe dentro de una zona (P: contorno en píxeles; y0: eje).
  function fit(P, y0, k) {
    const [hw, hh] = HALF[k], a = P[0][0], b = P.at(-1)[0];
    const at = (x) => { let m = Infinity; for (let i = 1; i < P.length; i++) { const [x1, v1] = P[i - 1], [x2, v2] = P[i]; if (x < x1 - 1e-6 || x > x2 + 1e-6) continue; const t = x2 - x1 > 1e-6 ? (x - x1) / (x2 - x1) : null; m = Math.min(m, t == null ? Math.min(Math.abs(v1 - y0), Math.abs(v2 - y0)) : Math.abs(v1 + (v2 - v1) * t - y0)); } return m === Infinity ? 0 : m; };
    for (let z = 1; z >= 0.499; z -= 0.05) {
      const w = hw * z + 3; let best = null;
      for (let x = a + w; x <= b - w + 1e-6; x += 1.5) { let m = Infinity; for (let u = -1; u <= 1.001; u += 0.2) m = Math.min(m, at(x + u * w)); if (m >= 2 * hh * z + 4 && (!best || m > best.m + 0.5 || (m > best.m - 0.5 && Math.abs(x - (a + b) / 2) < Math.abs(best.x - (a + b) / 2)))) best = { x, m, z }; }
      if (best) return best;
    }
    return null;
  }

  // Trozos seguidos del diagrama con el mismo signo, cortados donde la ley pasa por cero.
  function regions(pts, k) {
    const out = []; let cur = null; const push = (s, v, sg) => { if (!cur || cur.sg !== sg) { if (cur) out.push(cur); cur = { sg, p: [] }; } cur.p.push([s, v]); };
    pts.forEach((p, i) => {
      const v = p[k], a = pts[i - 1];
      if (a && a[k] * v < 0) { const s0 = a.s + ((p.s - a.s) * a[k]) / (a[k] - v); push(s0, 0, Math.sign(a[k])); push(s0, 0, Math.sign(v)); }
      if (v) push(p.s, v, Math.sign(v)); else if (cur) push(p.s, 0, cur.sg);
    });
    if (cur) out.push(cur); return out;
  }

  function stacked(svg, c) {
    const { lw, cp } = c, W0 = svg.clientWidth || 600, nar = W0 < 560, only = c.truss || !c.showM;
    const rows = [c.showN && ["N", "Axil", fmtF], c.showM && ["T", "Cortante", fmtF], c.showM && ["M", "Flector", fmtM]].filter(Boolean).map(([k, name, fmt]) => {
      const v = lw.pts.map((p) => p[k]), mx = Math.max(...v, 0), mn = Math.min(...v, 0), ref = Math.max(mx, -mn), sg = [mx > 0.08 * ref, mn < -0.08 * ref];
      return { k, name, fmt, mx, mn, ref, sg };
    });
    const W1 = W0, xa = nar ? 58 : 142, xb = W1 - (nar ? (only ? 58 : 30) : 74), X = (s) => xa + ((xb - xa) * s) / lw.L, y = only ? 52 : 66;
    const zonesOf = (k, y0, sc) => regions(lw.pts, k).map((q) => ({ sg: q.sg, P: q.p.map(([s, v]) => [X(s), y0 - v * sc]) }));
    // alturas: primero se busca sitio para cada símbolo y luego se reparte el espacio
    let yt = only ? 92 : 146;
    for (const q of rows) {
      const two = q.sg[0] && q.sg[1], h = two ? (nar ? 136 : 172) : 64, zs = zonesOf(q.k, 0, (q.sc = h / (q.mx - q.mn || 1)));
      q.place = [1, -1].map((s, i) => { if (!q.sg[i]) return null; const own = zs.filter((z) => z.sg === s); let best = null; for (const z of own) { const f = fit(z.P, 0, q.k); if (f && (!best || f.z > best.z + 1e-6 || (f.z > best.z - 1e-6 && f.m > best.m + 0.5))) best = f; } if (best) return best; const t = own.flatMap((z) => z.P).reduce((m, a) => (Math.abs(a[1]) > Math.abs(m[1]) ? a : m)); const z = own.find((v) => v.P.includes(t)); return { x: (z.P[0][0] + 2 * t[0] + z.P.at(-1)[0]) / 4, h: Math.abs(t[1]) }; });
      yt += (nar ? 40 : 22) + (q.place[0] && !q.place[0].z ? 12 : 0); q.y0 = yt + Math.max(0, q.mx) * q.sc; yt += h + 24 + (q.place[1] && !q.place[1].z ? 10 : 0);
    }
    const H = yt + (c.showM ? 26 : 0), g = pen(svg, H), { W, C, ln, path, arrow, text } = g;
    const val = (x, yy, s, o = {}) => text(x, yy, s, { w: 700, size: 13, ...o });
    const e0 = lw.list[0], steep = lw.list.length === 1 && Math.abs(e0.s) > 0.7 && !c.truss, up = (n) => state.res.nodes[n].y;
    const nm = (n) => (steep ? (up(n) >= Math.max(up(lw.first), up(lw.last)) ? "cabeza" : "base") : endName(n, c));
    text(xa, 16, nm(lw.first), { a: only ? "middle" : "start", c: C.mut }); text(xb, 16, nm(lw.last), { a: only ? "middle" : "end", c: C.mut });
    // guías: la barra y sus diagramas miden lo mismo
    for (const x of [xa, xb]) ln(x, y + 12, x, yt - 8, C.mut, 0.8, { "stroke-dasharray": "2 4" });
    // fuerza axil en un extremo: la flecha queda por fuera de la barra
    const end = (N, right) => { const d = right ? 1 : -1, x = right ? xb : xa, col = N >= 0 ? C.tr : C.co, o = only ? 2 : 9; N >= 0 ? arrow(x + d * o, y, x + d * (o + 38), y, col, 2.4, 9) : arrow(x + d * (o + 38), y, x + d * o, y, col, 2.4, 9); val(x + d * (o + 21), y - 12, fmtF(Math.abs(N)), { c: col }); };
    if (only) {
      path(`M${xa} ${y - 7}H${xb}V${y + 7}H${xa}Z`, C.ink, 1.4, C.fig); end(lw.pts[0].N, false); end(lw.pts.at(-1).N, true);
    } else {
      ln(xa, y, xb, y, C.ink, 5, { "stroke-linecap": "butt" });
      const q = (state.model.cargas || []).filter((l) => (l.barras || []).map(String).includes(cp.e.id)).reduce((s, l) => s + (Number(l.q_kN_m) || 0), 0);
      if (q) { ln(xa, y - 22, xb, y - 22, C.red, 1); const n = Math.max(6, Math.round((xb - xa) / 26)); for (let i = 0; i <= n; i++) arrow(xa + ((xb - xa) * i) / n, y - 22, xa + ((xb - xa) * i) / n, y - 4, C.red, 1, 5); val((xa + xb) / 2, y - 29, "q = " + es(Math.abs(q), 0) + " kN/m", { c: C.red }); }
      const Nr = Math.max(...lw.pts.map((p) => Math.abs(p.N))); if (c.showN) { if (Math.abs(lw.pts[0].N) > 0.05 * Nr) end(lw.pts[0].N, false); if (!nar && Math.abs(lw.pts.at(-1).N) > 0.05 * Nr) end(lw.pts.at(-1).N, true); }
      // fuerzas verticales en los nudos: el salto del cortante (solo si la pieza es recta)
      const straight = lw.list.every((e) => Math.abs(Math.abs(e.c) - Math.abs(e0.c)) < 1e-3 && Math.abs(e.s) < 0.2), eps = 1e-6 * lw.L, f = [];
      lw.joints.forEach((j, i) => {
        const x = X(j.s), sup = (state.model.apoyos || []).find((a) => state.res.idx.get(String(a.nudo)) === j.n), at = lw.pts.filter((p) => Math.abs(p.s - j.s) < eps);
        if (sup) { const t = key(sup.tipo); if (t.startsWith("empotr")) S("rect", { x: x - 5, y: y - 12, width: 10, height: 24, fill: C.ink }, svg); else { path(`M${x} ${y + 3}l-7 11h14Z`, C.ink, 1.4); ln(x - 10, y + 17, x + 10, y + 17, C.ink, 1.2); if (t.startsWith("desliz")) ln(x - 10, y + 20, x + 10, y + 20, C.ink, 1.2); } }
        if (straight && at.length) f.push({ x, sup, R: i === 0 ? at[0].T : i === lw.joints.length - 1 ? -at.at(-1).T : at.at(-1).T - at[0].T });
      });
      const Fm = Math.max(0, ...f.map((q2) => Math.abs(q2.R))), big = Fm >= 1000, gap = (xb - xa) / Math.max(1, f.length - 1);
      if (Fm) {
        for (const r of f) { if (Math.abs(r.R) < 0.02 * Fm) continue; const a = y + (r.sup && !(r.x === xa) ? 23 : r.x === xa ? 14 : 5), b = y + 40; r.R > 0 ? arrow(r.x, b, r.x, a, C.steel, 1.8, 6) : arrow(r.x, a, r.x, b, C.steel, 1.8, 6); if (gap > 24) val(r.x, b + 14, big ? nf(Math.abs(r.R) / 1000, 1) : nf(Math.abs(r.R), 0), { c: C.steel, size: nar ? 11.5 : 13 }); }
        const cab = lw.joints.some((j) => state.res.els.some((e) => e.truss && !c.els.includes(e) && (e.i === j.n || e.j === j.n)));
        text((xa + xb) / 2, y + 70, (cab ? (nar ? "tirón vertical de cada cable y apoyos, en " : "parte vertical del tirón de cada cable, y reacciones en los extremos, en ") : "fuerzas en apoyos y nudos, en ") + (big ? "MN" : "kN"), { c: C.steel, size: nar ? 11 : 11.5 });
      }
    }
    const NOTE = { N: ["tracción", "compresión"], T: ["", ""], M: ["tracción abajo", "tracción arriba"] };
    for (const { k, name, fmt, mx, mn, ref, sg, y0, sc, place } of rows) {
      const notes = NOTE[k].map((t, i2) => [t, i2]).filter(([t, i2]) => t && sg[i2]), col2 = (i2) => (i2 ? C.co : C.tr);
      if (nar) { const yh = y0 - mx * sc - (place[0] && !place[0].z ? 38 : 26); text(8, yh, name, { a: "start", w: 700 }); notes.forEach(([t, i2], m) => text(notes.length > 1 ? 74 + m * 112 : 48, yh, (i2 ? "− " : "+ ") + t, { a: "start", size: 11.5, c: col2(i2) })); }
      else { const ym = y0 - ((mx + mn) / 2) * sc - notes.length * 7; text(8, ym + 4, name, { a: "start", w: 700 }); notes.forEach(([t, i2], m) => text(8, ym + 20 + m * 15, (i2 ? "− " : "+ ") + t, { a: "start", size: 11.5, c: col2(i2) })); }
      const zones = zonesOf(k, y0, sc);
      for (const { P, sg: s } of zones) path(`M${P[0][0].toFixed(1)} ${y0}` + P.map((q) => `L${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("") + `L${P.at(-1)[0].toFixed(1)} ${y0}Z`, s > 0 ? C.tr : C.co, 1.2, s > 0 ? C.trt : C.cot);
      ln(xa, y0, xb, y0, C.ink, 1.2); val(xa - 14, y0 + 5, k, { size: 15 });
      const lab = (v, on, above) => { if (!on) return; const ps = lw.pts.filter((p) => Math.abs(p[k] - v) < 1e-6 * ref), p = ps[Math.floor((ps.length - 1) / 2)], s = (v > 0 && k !== "M" ? "+" : "") + fmt(v), half = s.length * 3.8; val(Math.min(Math.max(X(p.s), xa + half + 3), xb - half), above ? y0 - v * sc - 6 : y0 - v * sc + 15, s); };
      lab(mx, sg[0], true); lab(mn, sg[1], false);
      place.forEach((q, i2) => {
        if (!q) return; const d = i2 ? 1 : -1;
        if (q.z) return symbol(g, k, !i2, q.x, y0 + (d * q.m) / 2, q.z);
        const yy = y0 - (i2 ? mn : mx) * sc + d * 12, xx = Math.min(q.x + (k === "M" ? 90 : 74), xb - 20); ln(q.x, y0 + d * q.h * 0.4, xx - 21, yy - d * 6, C.mut, 1); symbol(g, k, !i2, xx, yy, 0.8); // no cabe: al lado, con una línea
      });
    }
    if (c.showM) { // sección A: línea, su valor en cada diagrama y distintivo
      const x = X(cp.s), fin = cp.s > lw.L * 0.6; const tr = (a, b) => ln(x, a, x, b, C.ink, 1.6, { "stroke-dasharray": "6 4" }); if (nar) { for (const q of rows) tr(q.y0 - Math.max(0, q.mx) * q.sc, q.y0 - Math.min(0, q.mn) * q.sc); tr(yt - 10, H - 24); } else tr(y + (dentroDe(cp, lw) ? 80 : 62), H - 24); // en pantallas estrechas no cruza los rótulos
      for (const q of rows) S("circle", { cx: x, cy: q.y0 - cp[q.k] * q.sc, r: 4.2, fill: C.ink, stroke: C.fig, "stroke-width": 1.4 }, svg);
      marcaA(g, x, H - 13); text(x + (fin ? -16 : 16), H - 8.5, "sección más solicitada", { a: fin ? "end" : "start", w: 700 });
    }
  }

  // Fatiga: tensión que sube y baja con el tráfico, muy por debajo de la rotura.
  function fatigue(svg, c) {
    const H = 190, { W, C, ln, path, arrow, text } = pen(svg, H), x0 = 34, x1 = W - 12, yb = 160, Y = (s) => yb - (s / 1860) * 128, lim = num(c.inf.limite_MPa) || 837, s = Math.abs(c.sg.n);
    arrow(x0, yb, x0, 12, C.ink, 1.4); arrow(x0, yb, x1, yb, C.ink, 1.4); text(x0 - 14, 20, "σ", { serif: true, w: 700, size: 16 }); text(x1, yb + 18, "tiempo", { a: "end", c: C.mut });
    ln(x0, Y(1860), x1 - 6, Y(1860), C.red, 1.8); text(x1 - 6, Y(1860) - 6, "rotura a tracción: 1860 MPa", { a: "end", c: C.red, w: 700 });
    ln(x0, Y(lim), x1 - 6, Y(lim), C.blue, 1.6, { "stroke-dasharray": "5 4" }); text(x1 - 6, Y(lim) - 6, "límite en servicio: " + es(lim, 0) + " MPa (45 %)", { a: "end", c: C.blue, w: 700 });
    let d = ""; for (let i = 0; i <= 200; i++) { const t = i / 200; d += (i ? "L" : "M") + (x0 + t * (x1 - x0 - 8)).toFixed(1) + " " + Y(s - 45 + 45 * Math.sin(t * 75) * (0.7 + 0.3 * Math.sin(t * 17))).toFixed(1); }
    path(d, C.ink, 1.6); text((x0 + x1) / 2, Y(s) + 34, "este tirante: hasta " + es(s, 0) + " MPa, subiendo y bajando", { size: 12 });
  }

  // Por qué la fuerza sube y baja de un tirante al siguiente: peso de tablero que sujeta cada uno e inclinación del cable
  function reparto(art, c) {
    const NU = { get: (i) => state.res.nodes[i] }, tab = state.res.els.filter((e) => /tablero/i.test(e.bar.elemento || "")).sort((a, b) => NU.get(a.i).x - NU.get(b.i).x), q = state.model.cargas.reduce((s, l) => s + (l.barras && l.barras.includes(tab.at(-1).id) ? Math.abs(Number(l.q_kN_m)) : 0), 0);
    const T = c.els.map((e) => { const [ip, ih] = [e.i, e.j].sort((a, b) => NU.get(a).y - NU.get(b).y), p = NU.get(ip), h = NU.get(ih), L = Math.hypot(h.x - p.x, h.y - p.y), sen = (h.y - p.y) / L, iz = tab.find((t) => t.i === ip || t.j === ip), de = tab.find((t) => t !== iz && (t.i === ip || t.j === ip)); return { id: e.id, N: e.Nmax / 1000, V: (e.Nmax * sen) / 1000, H: (e.Nmax * Math.sqrt(1 - sen * sen)) / 1000, ang: (Math.asin(sen) * 180) / Math.PI, x: p.x, h, a: iz.L, b: de.L, justo: (q * (iz.L + de.L)) / 2000 }; });
    const box = mk("div", "rep"), sel = mk("div", "rsel"), f1 = mk("figure"), s1 = S("svg", { role: "img", "aria-label": "Puente con el peso que sujeta cada tirante y la fuerza con la que tira" }), out = mk("figcaption", "rout"), f2 = mk("figure", "rcon"), s2 = S("svg", { role: "img", "aria-label": "Forma del tablero junto al pilono, con la flecha ampliada" }), c2 = mk("figcaption"); let k = T.length - 1; out.setAttribute("aria-live", "polite");
    box.append(mk("h4", null, "Análisis del axil de cada tirante")); { const p = mk("p", null, "El axil de cada tirante depende de dos variables: "); p.append(mk("b", null, "el peso de tablero que sostiene"), " y ", mk("b", null, "su inclinación"), ". Elige un cable y compáralo con los de al lado."); box.append(p); }
    T.forEach((t, i) => { const b = mk("button", "alt", t.id); b.type = "button"; b.onclick = () => { k = i; pinta(); }; sel.append(b); }); f1.append(s1, out); f2.append(s2, c2); box.append(sel, f1, f2);
    c2.append(mk("b", null, "El tablero junto al pilono, con su propio peso y la flecha ampliada. "), "Es una sola viga continua. El primer tramo, el doble de largo, se deforma hacia abajo y su primer apoyo, " + T[0].id + ", recibe más carga. Al otro lado de ese apoyo, el tablero tiende a levantarse, y por eso " + T[1].id + " sostiene menos. En el otro extremo ocurre lo mismo con " + T.at(-1).id + " y " + T.at(-2).id + ".");
    box.append(mk("p", "meta", "Son fuerzas calculadas por este modelo, no datos publicados del puente. Supone que los cables se tesan (se tira de ellos con gatos) hasta que cada anclaje queda en su sitio con el peso propio. En la obra real, quien proyecta elige cuánto tirar de cada uno y puede repartirlo de forma más uniforme.")); art.append(box);
    const un = (v) => es(v, 1), lapiz = (svg, H) => { const g = pen(svg, H); return { W: g.W, C: g.C, ln: (x1, y1, x2, y2, o) => S("line", { x1, y1, x2, y2, "stroke-linecap": "round", ...o }, svg), path: (d, o) => S("path", { d, "stroke-linejoin": "round", ...o }, svg), text: (x, y, t, o) => g.text(x, y, t, { a: o.a, w: o.w, size: o.s, c: o.f }) }; };
    function pinta() {
      const t = T[k]; sel.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === k)); clear(out); let y = t.a + t.b > 20 ? "Sostiene más que los demás, porque " + (t.a > t.b ? "entre él y el pilono hay un tramo de " + es(t.a, 0) : "el tramo siguiente es de " + es(t.b, 0)) + " m y el resto son de 9." : "";
      if (t.a + t.b <= 20) y = t.V < t.justo - 0.15 ? "Sostiene menos que los demás, porque su vecino " + T[k < T.length / 2 ? k - 1 : k + 1].id + " recibe parte de su carga." : t.V > t.justo + 0.1 ? "Sostiene un poco más, para compensar a " + T[k < T.length / 2 ? k - 1 : k + 1].id + ", que sostiene menos." : "Tiene 9 m de tablero a cada lado, como la mayoría.";
      out.append(mk("b", null, t.id + " sostiene " + un(t.V) + " MN de tablero, con un axil de " + un(t.N) + ". "), y + " El cable forma " + es(t.ang, 0) + "° con el tablero" + (t.ang < 30 ? ". Está cerca de la horizontal: la mayor parte de su fuerza empuja el tablero hacia el pilono y solo el " + es((100 * t.V) / t.N, 0) + " % sostiene." : t.ang > 45 ? ", así que el " + es((100 * t.V) / t.N, 0) + " % de su fuerza se emplea en sostener." : " y el " + es((100 * t.V) / t.N, 0) + " % de su fuerza sostiene. El resto empuja el tablero hacia el pilono.")); puente(); viga();
    }
    function puente() {
      const W0 = s1.clientWidth || 600, m = W0 < 520, h1 = m ? 46 : 54, h2 = m ? 84 : 86, xm = -33, e = (W0 - 16) / (tab.at(-1).L + NU.get(tab.at(-1).i).x - xm + 2), yd = 40 * e + 22, r1 = yd + (m ? 46 : 34) + h1 + 16, r2 = r1 + (m ? 46 : 40) + h2 + 14, { W, C, ln, path, text } = lapiz(s1, r2 + 26), X = (x) => 8 + (x - xm) * e, Y = (y) => yd - y * e, t = T[k], top = T[0].h, mN = Math.max(...T.map((u) => u.N)), w = Math.min(34, 5.2 * e), fs = m ? 12 : 15;
      S("rect", { x: X(t.x - t.a / 2), y: yd, width: ((t.a + t.b) / 2) * e, height: r2 - yd, fill: css("--soft") }, s1);
      path(`M${X(1.6)} ${yd}L${X(top.x) - 0.9 * e} ${Y(top.y + 1.5)}h${2 * e}L${X(5.6)} ${yd}Z`, { fill: css("--fig"), stroke: C.ink, "stroke-width": 1.4 }); ln(X(-16.2), yd, X(top.x), Y(top.y), { stroke: C.tr, "stroke-width": m ? 2 : 3.2, opacity: 0.4 });
      T.forEach((u, i) => { ln(X(u.x), yd, X(top.x), Y(top.y), { stroke: C.tr, "stroke-width": (i === k ? 1.4 : 1) * (m ? 1.4 : 2.2), opacity: i === k ? 1 : 0.4 }); const g = S("rect", { x: X(u.x) - 4.5 * e, y: yd, width: 9 * e, height: r2 - yd, fill: "transparent" }, s1); g.style.cursor = "pointer"; g.addEventListener("click", () => { k = i; pinta(); }); });
      S("rect", { x: X(-30), y: yd - 1, width: 132 * e, height: Math.max(4, 1.2 * e), fill: C.conc, stroke: C.ink, "stroke-width": 1.2 }, s1); S("rect", { x: X(t.x - t.a / 2), y: yd - 1, width: ((t.a + t.b) / 2) * e, height: Math.max(4, 1.2 * e), fill: C.ink }, s1);
      if (!m) { // la fuerza del cable, partida en lo que sostiene y lo que empuja
        const z = Math.min((46 * e) / mN, (19 * e) / Math.max(...T.map((u) => u.V))), bx = X(99), by = Y(20), ax = bx - t.H * z, ay = by - t.V * z, pu = (x1, y1, x2, y2, c1, g) => { const a = Math.atan2(y2 - y1, x2 - x1), l = 12; ln(x1, y1, x2 - Math.cos(a) * 8, y2 - Math.sin(a) * 8, { stroke: c1, "stroke-width": g }); path(`M${x2} ${y2}L${x2 - l * Math.cos(a - 0.42)} ${y2 - l * Math.sin(a - 0.42)}L${x2 - l * Math.cos(a + 0.42)} ${y2 - l * Math.sin(a + 0.42)}Z`, { fill: c1, stroke: "none" }); };
        pu(bx, by, bx, ay, C.ink, 3); ln(bx, ay, ax, ay, { stroke: C.mut, "stroke-width": 1.6, "stroke-dasharray": "5 4" }); pu(bx, by, ax, ay, C.tr, 4); text(bx + 8, (by + ay) / 2 + 5, un(t.V), { a: "start", w: 700, s: 15 }); text((ax + bx) / 2 - 10, (ay + by) / 2 + 20, un(t.N) + " MN", { a: "end", w: 700, s: 15, f: C.tr });
      }
      const fila = (y0, h, v, max, col, tit) => { text(8, y0 - h - (m ? 26 : 20), tit, { a: "start", w: 700, s: m ? 13 : 15 }); ln(X(0), y0, X(102), y0, { stroke: C.rule || C.mut, "stroke-width": 1 }); T.forEach((u, i) => { const H = (h * v(u)) / max; S("rect", { x: X(u.x) - w / 2, y: y0 - H, width: w, height: H, rx: 2, fill: col, opacity: i === k ? 1 : 0.45, "pointer-events": "none" }, s1); text(X(u.x), y0 - H - 5, un(v(u)), { w: i === k ? 800 : 500, s: fs }); }); };
      fila(r1, h1, (u) => u.V, Math.max(...T.map((u) => u.V)), C.ink, "Peso que sostiene, en MN"); fila(r2, h2, (u) => u.N, mN, C.tr, "Fuerza del cable, en MN"); T.forEach((u, i) => text(X(u.x), r2 + 18, m ? u.id.slice(2) : u.id, { w: i === k ? 800 : 500, s: fs }));
    }
    function viga() { // deformada de los primeros tramos, integrando el flector del modelo con los anclajes quietos
      const H = 116, { W, C, ln, path, text } = lapiz(s2, H), per = Solver.solve({ ...state.model, cargas: state.model.cargas.filter((l) => l.tipo !== "variable") }), tr = per.els.filter((b) => tab.some((t) => t.id === b.id)).sort((a, b) => NU.get(a.i).x - NU.get(b.i).x).slice(0, 4), xf = NU.get(tr.at(-1).i).x + tr.at(-1).L, e = (W - 60) / xf, X = (x) => 34 + x * e, y0 = 52, P = [];
      let mx = 0; for (const b of tr) { const n = 60, dx = b.L / n, M = (x) => { const i = Math.max(1, b.pts.findIndex((p) => p.x >= x - 1e-9)), p = b.pts[i - 1], r = b.pts[i]; return p.M + ((r.M - p.M) * (x - p.x)) / (r.x - p.x || 1); }; let g = 0, v = 0; const vs = [0]; for (let i = 0; i < n; i++) { g += M((i + 0.5) * dx) * dx; v += g * dx; vs.push(v); } vs.forEach((u, i) => { const d = u - (v * i) / n; mx = Math.max(mx, Math.abs(d)); P.push([NU.get(b.i).x + i * dx, d]); }); }
      ln(X(0), y0, X(xf), y0, { stroke: C.mut, "stroke-width": 1, "stroke-dasharray": "5 5" }); const d = "M" + P.map(([x, v]) => X(x).toFixed(1) + " " + (y0 - (v / mx) * 17).toFixed(1)).join("L"); path(d, { stroke: C.ink, "stroke-width": 11, "stroke-linejoin": "round", fill: "none" }); path(d, { stroke: C.conc, "stroke-width": 8, "stroke-linejoin": "round", fill: "none" }); S("rect", { x: X(0) - 20, y: y0 - 34, width: 20, height: 66, fill: css("--fig"), stroke: C.ink, "stroke-width": 1.4 }, s2); text(X(0) - 26, 102, "estribo", { a: "start", s: 13 });
      T.slice(0, 3).forEach((u) => { const x = X(u.x), g = u.V * 2.3; ln(x, y0 - 8 - u.V * 4, x, y0 - 6, { stroke: C.red, "stroke-width": g }); path(`M${x - g * 1.3 - 3} ${y0 - 7 - u.V * 4}h${2 * g * 1.3 + 6}L${x} ${y0 - 20 - u.V * 5.5}Z`, { fill: C.red, stroke: "none" }); text(x, y0 + 50, u.id, { w: 700, s: 14 }); });
    }
    state.cards.push([s1, pinta]);
  }

  function compare(svg, c) {
    const els = c.els, H = els.length * 22 + 16, { W, C, text } = pen(svg, H), mx = Math.max(...els.map((e) => Math.abs(e.Nmax))), x0 = 52, w = W - x0 - 84;
    els.forEach((e, i) => { const y = 10 + i * 22, hot = e === c.cp.e; text(12, y + 12, e.id, { a: "start", w: hot ? 700 : 400 }); S("rect", { x: x0, y, width: Math.max(1, (w * Math.abs(e.Nmax)) / mx), height: 15, rx: 2, fill: e.Nmax >= 0 ? C.tr : C.co, opacity: hot ? 1 : 0.45 }, svg); text(x0 + (w * Math.abs(e.Nmax)) / mx + 8, y + 12, fmtF(e.Nmax), { a: "start", w: hot ? 700 : 400 }); });
  }

  function section(svg, c) {
    const s = c.inf.seccion, H = 200, g = pen(svg, H), { W, C, ln, path, text, dimH, dimV } = g, n = Math.min(c.pr.n, 2), cm = (v) => (v < 1 ? es(v * 100, v < 0.1 ? 1 : 0) + " cm" : es(v) + " m");
    const R = (x, y, w, h, f, st = C.ink) => S("rect", { x, y, width: w, height: h, fill: f, stroke: st, "stroke-width": 1.2 }, svg), isC = c.mat === "hormigon", fill = isC ? C.conc : C.steel;
    if (s.forma === "cajon_losa") {
      const k = Math.min((W - 100) / s.b_m, 60 / s.h_m), x0 = Math.max(24, (W - 60 - s.b_m * k) / 2), y0 = 74, tl = s.t_losa_m * k, h = s.h_m * k, bc = s.b_cajon_m * k, xm = x0 + (s.b_m * k) / 2, xc = xm - bc / 2;
      for (const d of [-1, 1]) path(`M${xm + d * bc / 2} ${y0 + h - 1}L${xm + d * s.b_m * k * 0.47} ${y0 + tl}`, C.steel, 2);
      R(xc, y0 + tl, bc, h - tl, C.fig, C.steel).setAttribute("stroke-width", 3); R(x0, y0, s.b_m * k, tl, C.conc);
      ln(x0, y0 - 28, x0, y0 - 2, C.mut, 0.8); dimH(x0, x0 + s.b_m * k, y0 - 44, "ancho total " + cm(s.b_m)); dimH(xc, xc + bc, y0 + h + 16, "ancho del cajón " + cm(s.b_cajon_m)); dimV(x0 + s.b_m * k + 12, y0, y0 + h, cm(s.h_m)); if (W > 520) { text(xm, y0 + tl + (h - tl) / 2 + 4, "cajón de acero", { size: 12 }); text(xm + bc / 2 + (s.b_m * k - bc) / 4 + 4, y0 + h - 2, "costilla", { size: 11.5, c: C.mut, a: "start" }); }
      text(x0, y0 - 8, "losa de hormigón, " + cm(s.t_losa_m) + " de espesor", { a: "start", size: 11.5, c: C.mut }); text(x0 + s.b_m * k + 4, y0 - 10, "altura", { a: "start", size: 11.5, c: C.mut }); text(xm, H - 8, "A escala: ancho y muy plano", { size: 11.5, c: C.mut }); return;
    }
    const cx = n === 2 ? [W * 0.3, W * 0.68] : [W / 2];
    const max = 112, D = num(s.d_m), bw = s.forma === "cordones" ? 1 : D || s.b_m, hh = s.forma === "cordones" ? 1 : D || s.h_m, k = Math.min(max / hh, (W / (n === 2 ? 3.4 : 2)) / bw), y0 = 24, w = bw * k, h = hh * k;
    if (!D && n === 2) { const f = 84 + w / 2 - cx[0]; if (f > 0) { cx[0] += f; cx[1] += f / 2; } }
    cx.forEach((x, i) => {
      if (s.forma === "cordones") {
        const N = Math.round(num(s.n_cordones)), r = 50, y = y0 + r, pts = []; for (let q = -6; q <= 6; q++) for (let p = -6; p <= 6; p++) pts.push([q + p / 2, (p * Math.sqrt(3)) / 2]); pts.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
        const use = pts.slice(0, Math.min(N, pts.length)), far = Math.hypot(...use.at(-1)) + 0.5, d = (r - 6) / far; S("circle", { cx: x, cy: y, r, fill: C.fig, stroke: C.red, "stroke-width": 4 }, svg); for (const q of use) S("circle", { cx: x + q[0] * d, cy: y + q[1] * d, r: d * 0.46, fill: C.steel }, svg);
        if (!i) { dimH(x - r, x + r, y + r + 14, D ? "Ø " + cm(D) : ""); } return;
      }
      if (s.forma === "circular") S("circle", { cx: x, cy: y0 + h / 2, r: w / 2, fill, stroke: C.ink }, svg);
      else if (s.forma === "tubo") { S("circle", { cx: x, cy: y0 + h / 2, r: w / 2 - Math.max(2, s.t_m * k) / 2, fill: C.fig, stroke: fill, "stroke-width": Math.max(2, s.t_m * k) }, svg); }
      else if (s.forma === "rectangulo") R(x - w / 2, y0, w, h, fill);
      else if (s.forma === "celosia") { const q = Math.max(7, Math.sqrt(num(s.a_cordon_cm2)) / 100 * k); S("rect", { x: x - w / 2, y: y0, width: w, height: h, fill: "none", stroke: C.mut, "stroke-width": 1.2, "stroke-dasharray": "5 4" }, svg); for (const a of [x - w / 2, x + w / 2 - q]) for (const b of [y0, y0 + h - q]) R(a, b, q, q, fill, fill); }
      else if (s.forma === "cajon") { const t = Math.max(2.5, s.t_m * k); R(x - w / 2, y0, w, h, fill, fill); R(x - w / 2 + t, y0 + t, w - 2 * t, h - 2 * t, C.fig, fill); }
      else { const ta = Math.max(2.5, (num(s.t_ala_m) || s.t_m) * k), tw = Math.max(2.5, (num(s.t_alma_m) || s.t_m) * k); R(x - w / 2, y0, w, ta, fill, fill); R(x - w / 2, y0 + h - ta, w, ta, fill, fill); R(x - tw / 2, y0, tw, h, fill, fill); }
      if (!i) { dimH(x - w / 2, x + w / 2, y0 + h + 14, (D ? "Ø " : "b = ") + cm(bw)); if (!D) dimV(x - w / 2 - 14, y0, y0 + h, "h = " + cm(hh), "end"); }
    });
    text(W / 2, H - 8, [c.pr.n > 1 ? c.pr.n + " piezas iguales" : "", s.forma === "cordones" ? Math.round(num(s.n_cordones)) + " cordones de 15,7 mm" + (n > 1 ? " cada una" : "") : s.forma === "celosia" ? "cuatro cordones de " + es(num(s.a_cordon_cm2), 0) + " cm²" : num(s.t_m) && !["rectangulo", "circular"].includes(s.forma) ? "chapa de " + cm(num(s.t_m)) : ""].filter(Boolean).join(" · "), { size: 12, c: C.mut });
  }

  function stress(svg, c) {
    const g = pen(svg, 226); tensiones(g, c, 0, g.W, 42, 132, ["N/A", "−M·y/I", "suma"]);
  }

  // Sección A a la izquierda y sus tensiones a la derecha, con la misma escala vertical; en pantallas estrechas, una encima de la otra
  function corteA(svg, c) {
    const W0 = svg.clientWidth || 600, nar = W0 < 720, s = c.inf.seccion, h = nar ? 112 : 150, y0 = 84, y2 = nar ? y0 + h + 128 : y0, g = pen(svg, y2 + h + (nar ? 128 : 62)), { W, C, ln, path, text, dimH, dimV } = g, cm = (v) => (v < 1 ? es(v * 100, 0) + " cm" : es(v) + " m");
    const xa = nar ? 10 : 112, xb = nar ? W - 66 : W * 0.5 - 40, kx = (xb - xa) / s.b_m, ky = h / s.h_m, xm = (xa + xb) / 2, bc = s.b_cajon_m * kx, tl = s.t_losa_m * ky, yn = y0 + c.pr.ys * ky, xd = nar ? 0 : W * 0.5 + 24, R = (x, y, w, q, f, st, sw) => S("rect", { x, y, width: w, height: q, fill: f, stroke: st, "stroke-width": sw }, svg);
    for (const d of [-1, 1]) path(`M${xm + (d * bc) / 2} ${y0 + h - 2}L${xm + d * (xb - xa) * 0.47} ${y0 + tl}`, C.steel, 2.4); R(xm - bc / 2, y0 + tl, bc, h - tl - 1.5, C.fig, C.steel, 3.4); R(xa, y0, xb - xa, tl, C.conc, C.ink, 1.2);
    const niveles = (a, b, y) => { for (const [v, w] of [[y, 1], [y + c.pr.ys * ky, 1.5], [y + h, 1]]) ln(a, v, b, v, w > 1 ? C.ink : C.mut, w, { "stroke-dasharray": w > 1 ? "6 4" : "3 4" }); }; niveles(nar ? 4 : 100, nar ? W - 4 : W - 6, y0); if (nar) niveles(4, W - 4, y2);
    dimH(xa, xb, y0 - 42, "ancho total " + cm(s.b_m)); dimH(xm - bc / 2, xm + bc / 2, y0 + h + 16, "ancho del cajón " + cm(s.b_cajon_m)); dimV(xb + 13, y0, y0 + h, ""); text(xb + 21, y0 + h - 14, cm(s.h_m), { a: "start", w: 600 }); text(xa, y0 - 8, "losa de hormigón, " + cm(s.t_losa_m), { a: "start", size: 12, c: C.mut }); text(xm, y0 + h * 0.72, "cajón de acero", { size: 12.5 }); if (!nar) text(xm - bc / 2 - 14, y0 + h - 5, "costilla", { a: "end", size: 12, c: C.mut });
    if (nar) text(xm, yn + 15, "fibra neutra", { size: 12 }); else for (const [y, t] of [[y0, ["fibra", "superior"]], [yn, ["fibra neutra", "del flector"]], [y0 + h, ["fibra", "inferior"]]]) t.forEach((v, i) => text(94, y - 3 + i * 14, v, { a: "end", size: 12.5, w: 600 }));
    marcaA(g, nar ? W - 24 : 20, 18); if (!nar) text(36, 22.5, "sección", { a: "start", w: 700 });
juntas(g, c, xd + (nar ? 6 : 16), W - (nar ? 6 : 24), y2, h);
    // nota junto a la fibra neutra: vale para el flector solo; con el axil sumado, la fibra de tensión nula cambia de sitio
    const { vt, sg, pr } = c, cerca = pr.ys < 0.95 * pr.yi ? (c.mat === "mixto" ? "de la losa" : "de arriba") : pr.yi < 0.95 * pr.ys ? "de abajo" : "", nota = vt.M ? ["Fibra neutra del flector (σ = 0):", "pasa por el centro de gravedad.", ...(cerca ? ["Está más cerca " + cerca + ", por", "eso no es simétrico."] : [])] : vt.S && sg.sup * sg.inf > 0 ? ["Al sumar el axil, toda la sección", "queda " + (sg.sup < 0 ? "comprimida" : "traccionada") + ": ninguna", "fibra tiene σ = 0."] : [];
    if (vt.M) { const xf = nar ? 12 : xb + 62, yf = (nar ? y2 : y0) - (nar ? 60 : 44); symbol(g, "M", c.cp.M > 0, xf + HALF.M[0], yf, 1); text(xf + 2 * HALF.M[0] + 8, yf + 5, "M = " + fmtM(c.cp.M), { a: "start", w: 700 }); }
    nota.forEach((t, i) => (nar ? text(12, y2 + h + 66 + i * 16, t, { a: "start", size: 12.5, w: i || !vt.M ? 400 : 700 }) : text(xb + 62, yn + 19 + i * 16, t, { a: "start", size: 12.5, w: i || !vt.M ? 400 : 700 })));
  }

  // Trozo de pieza curvado por el flector: resalta la mitad de arriba o la de abajo, con flechas de estirar o de acortar.
  // Flector positivo: tracción abajo, centro de curvatura arriba; negativo, al revés.
  function curvada(g, x, y, z, pos, arriba, trac) {
    const { C, svg } = g, G = S("g", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${z})` }, svg), q = lapiz(G, g.W, C), u = pos ? -1 : 1, A = 0.44, rm = 48, e = 9, col = trac ? C.tr : C.co;
    const p = (r, a) => [r * Math.sin(a), u * (rm - 3 - r * Math.cos(a))], sec = (r1, r2) => `M${p(r1, -A).join(" ")}A${r1} ${r1} 0 0 ${pos ? 0 : 1} ${p(r1, A).join(" ")}L${p(r2, A).join(" ")}A${r2} ${r2} 0 0 ${pos ? 1 : 0} ${p(r2, -A).join(" ")}Z`;
    S("rect", { x: -41, y: -17, width: 82, height: 34, rx: 8, fill: C.fig, opacity: 0.88 }, G);
    const fuera = arriba !== pos, r = fuera ? [rm, rm + e] : [rm - e, rm]; q.path(sec(rm - e, rm + e), C.ink, 1.6, C.fig); q.path(sec(...r), col, 1.8, trac ? C.trt : C.cot);
    const rf = fuera ? rm + e * 0.55 : rm - e * 0.55; for (const d of [-1, 1]) { const [px, py] = p(rf, d * A), tx = d * Math.cos(A), ty = u * Math.sin(A), a = [px + tx * 3, py + ty * 3], b = [px + tx * 18, py + ty * 18]; trac ? q.arrow(...a, ...b, col, 1.8) : q.arrow(...b, ...a, col, 1.8); }
  }

  // Tensiones superpuestas sobre un mismo eje: axil, flector y suma
  // Diagramas de tensiones junto a la sección vista de lado. En una sección mixta la losa se dibuja aparte: con la misma
  // deformación, la tensión del hormigón es n = Ea/Ec veces menor, y en la unión con el acero el diagrama da un salto.
  function juntas(g, c, x0, x1, y0, h) {
    const { C, ln, path, svg, text } = g, { sg, vt } = c, mix = c.mat === "mixto", n = mix ? N_HORM : 1, tl = mix ? (h * c.inf.seccion.t_losa_m) / c.inf.seccion.h_m : 0, w = 16;
    const l = [["M", "flector", sg.ms, sg.mi], ["N", "axil", sg.n, sg.n], ["S", "suma", sg.sup, sg.inf]].map(([q, t, a, b]) => ({ q, t, tr: (mix ? [[0, a / n, tl, (a + ((b - a) * tl) / h) / n]] : []).concat([[tl, a + ((b - a) * tl) / h, h, b]]) })), v = l.flatMap((q) => q.tr.flatMap((z) => [z[1], z[3]]));
    const a = Math.min(0, ...v), b = Math.max(0, ...v), zs = x1 - x0 < 420 ? 0.72 : 1, hs = 41 * zs, mg = [a < 0 ? 62 : 12, 2 * hs + 22 + (mix ? 76 : 12)], k = (x1 - x0 - mg[0] - mg[1] - w) / (b - a || 1), xe = x0 + mg[0] - a * k, X = (z) => xe + z * k, xs = X(b) + 2 * hs + 22, sola = !vt.M && !vt.N, rs = [], ri = [];
    for (const { q, t, tr } of l) if (vt[q]) {
      const parte = (y1, v1, y2, v2) => { const pos = v1 + v2 > 0, D = `M${X(0)} ${y0 + y1}L${X(v1)} ${y0 + y1}L${X(v2)} ${y0 + y2}L${X(0)} ${y0 + y2}Z`; path(D, pos ? C.tr : C.co, q === "S" ? 3.2 : 1.5, q === "S" ? (sola ? (pos ? C.trt : C.cot) : "none") : trama(g, q, pos)); };
      for (const [y1, v1, y2, v2] of tr) if (v1 * v2 < 0) { const ym = y1 + ((y2 - y1) * v1) / (v1 - v2); parte(y1, v1, ym, 0); parte(ym, 0, y2, v2); } else parte(y1, v1, y2, v2);
      for (const [z, r] of [[tr[0][1], rs], [tr.at(-1)[3], ri]]) r.push({ x: X(z), v: z, t: t + " " + (z > 0 ? "+" : "") + mpa(z), pos: z > 0 });
    }
    ln(xe, y0 - 5, xe, y0 + h + 5, C.ink, 1.8);
    // en cada zona del flector, un trozo de la pieza ya curvado con sus fibras estiradas o acortadas
    if (vt.M && sg.ms * sg.mi < 0) {
      const ym = (h * sg.ms) / (sg.ms - sg.mi); S("circle", { cx: xe, cy: y0 + ym, r: 4, fill: C.fig, stroke: C.ink, "stroke-width": 1.8 }, svg); text(xe + 8, y0 + ym + 16, "σ = 0", { a: "start", size: 12.5, w: 700 }); // solo el flector se anula en la fibra neutra
      for (const [arriba, v, y] of [[true, sg.ms, ym / 2], [false, sg.mi, h - 20 * zs - 5]]) { const an = Math.abs(v * k * (arriba ? 1 - y / ym : (y - 15 * zs - ym) / (h - ym))), dentro = !vt.N && !vt.S && an > 2 * hs + 10; curvada(g, X(0) + (dentro ? (Math.sign(v) * an) / 2 : 0) + (dentro ? 0 : v > 0 ? X(b) - xe + hs + 8 : hs + 8), y0 + y, zs, c.cp.M > 0, arriba, v > 0); }
    }
    const R = (y, q, f) => S("rect", { x: xs, y, width: w, height: q, fill: f, stroke: C.ink, "stroke-width": 1.6 }, svg); if (mix) { R(y0, tl, C.conc); R(y0 + tl, h - tl, C.steel); const xt = xs + w + 8; text(xt, y0 + tl / 2 + 5, "hormigón", { a: "start", size: 12.5, w: 700 }); text(xt, y0 + tl + (h - tl) / 2 + 4, "acero", { a: "start", size: 12.5, w: 700, c: C.steel }); } else R(y0, h, C.steel);
    rotulos(g, rs.map((q) => ({ ...q, y: y0, d: -1 })), x0 - 10, x1 + 6, y0 + h); rotulos(g, ri.map((q) => ({ ...q, y: y0 + h, d: 1 })), x0 - 10, x1 + 6, y0 + h + 70);
  }

  // Diagramas de tensiones del axil, del flector y su suma entre x0 y x0 + ancho; y0 es la fibra superior y h el canto
  function tensiones(g, c, xi, ancho, y0, h, nombres) {
    const { W, C, ln, path, text, svg } = g, { sg, pr, cp } = c, yn = y0 + (h * pr.ys) / (pr.ys + pr.yi), col = ancho / 3, mx = Math.max(Math.abs(sg.n), Math.abs(sg.ms), Math.abs(sg.mi), Math.abs(sg.sup), Math.abs(sg.inf)) || 1, k = (col * 0.42) / mx;
    if (!xi && ancho === W) ln(8, yn, W - 8, yn, C.mut, 1, { "stroke-dasharray": "3 4" }); // fibra neutra, por detrás de las cajitas
    const bN = ["N", cp.N >= 0], bM = ["M", cp.M >= 0];
    [[nombres[0], sg.n, sg.n, [bN]], [nombres[1], sg.ms, sg.mi, [bM]], [nombres[2], sg.sup, sg.inf, [bN, bM]]].forEach(([n, a, b, boxes], i) => {
      const x = xi + col * (i + 0.5), part = (y1, v1, y2, v2) => path(`M${x} ${y1}L${x + v1 * k} ${y1}L${x + v2 * k} ${y2}L${x} ${y2}Z`, v1 + v2 > 0 ? C.tr : C.co, 1.3, v1 + v2 > 0 ? C.trt : C.cot);
      if (a * b < 0) { const ym = y0 + (h * a) / (a - b); part(y0, a, ym, 0); part(ym, 0, y0 + h, b); } else part(y0, a, y0 + h, b);
      ln(x, y0 - 5, x, y0 + h + 5, C.ink, 1.8); text(x, y0 - 28, n, { w: 700 }); text(x + (a > 0 ? 1 : -1) * 4, y0 - 9, mpa(a), { size: 11.5, a: a > 0 ? "start" : "end", c: a > 0 ? C.tr : C.co }); text(x + (b > 0 ? 1 : -1) * 4, y0 + h + 18, mpa(b), { size: 11.5, a: b > 0 ? "start" : "end", c: b > 0 ? C.tr : C.co });
      if (i < 2) text(xi + col * (i + 1), y0 + h / 2 + 5, i ? "=" : "+", { size: 18, w: 700 });
      // cajitas de los esfuerzos: dentro de la zona de color si caben; si no, justo al lado del eje
      const v = (y) => (a + ((b - a) * (y - y0)) / h) * k, side = Math.abs(a) > Math.abs(b) ? Math.sign(a) : Math.sign(b);
      const room = (y, hw, hh) => { const p1 = v(y - hh), p2 = v(y + hh); return y - hh < y0 + 2 || y + hh > y0 + h - 2 || p1 * p2 <= 0 || Math.min(Math.abs(p1), Math.abs(p2)) < 2 * hw + 6 ? 0 : Math.sign(p1) * Math.min(Math.abs(p1), Math.abs(p2)); };
      const ys = []; for (let y = y0; y <= y0 + h; y += 2) ys.push(y);
      let put = null;
      for (let z = 0.95; z >= 0.499 && !put; z -= 0.05) {
        const [q, r] = boxes.map(([s]) => HALF[s].map((d) => d * z)), opt = [];
        for (const y1 of ys) { const w1 = room(y1, ...q); if (!w1) continue; if (!r) opt.push([[y1, w1]]); else for (const y2 of ys) { const w2 = room(y2, ...r); if (w2 && Math.abs(y2 - y1) >= q[1] + r[1] + 5) opt.push([[y1, w1], [y2, w2]]); } }
        if (opt.length) { const mid = y0 + h / 2, far = (o) => o.reduce((s, [y]) => s + Math.abs(y - mid), 0); put = { z, at: opt.reduce((m, o) => (far(o) < far(m) ? o : m)) }; }
      }
      boxes.forEach(([s, pos], m) => { if (put) { const [y, w] = put.at[m]; symbol(g, s, pos, x + w / 2, y, put.z); } else { const z = col < 200 ? 0.62 : 0.8; symbol(g, s, pos, x - side * (HALF.N[0] * z + 9), boxes.length > 1 ? y0 + h * (m ? 0.72 : 0.42) : y0 + h * 0.7, z); } });
    });
    text(xi + ancho / 2, y0 + h + 46, "rojo, compresión · azul, tracción · a trazos, eje neutro", { size: 11, c: C.mut });
  }

  const drawAll = () => { if (state) state.cards.forEach(([, f]) => f()); };
  const ro2 = new ResizeObserver((list) => { if (!state) return; for (const en of list) { const w = Math.round(en.contentRect.width), s = en.target; if (s._w === w) continue; s._w = w; const c = state.cards.find((q) => q[0] === s); if (c) c[1](); } });
  new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const uses = () => (state ? [...state.uses].sort((a, b) => b.used - a.used) : []);
  // Aumento con la rueda o pellizcando en el panel táctil: zoom(factor, evento). La rueda sola mueve la página, salvo después de hacer clic en la figura y hasta que el ratón sale de ella
  function rueda(el, ampliada, zoom) {
    let activa = false, g = 1; el.addEventListener("pointerdown", (e) => { activa = e.pointerType === "mouse"; }); el.addEventListener("pointerleave", () => { activa = false; });
    el.addEventListener("wheel", (e) => { if (!e.ctrlKey && (!activa || (e.deltaY > 0 && !ampliada()))) return; e.preventDefault(); const d = e.deltaY * (e.deltaMode ? 30 : 1); zoom(Math.exp(-Math.max(-0.3, Math.min(0.3, d * (e.ctrlKey ? 0.01 : 0.0025)))), e); }, { passive: false });
    el.addEventListener("gesturestart", (e) => { e.preventDefault(); g = 1; }); el.addEventListener("gesturechange", (e) => { e.preventDefault(); zoom(e.scale / g, e); g = e.scale; }); // Safari
  }
  window.Piezas = { uses, render, applySections, props, lapiz, trama, symbol, botones, rueda, HALF };
})();
