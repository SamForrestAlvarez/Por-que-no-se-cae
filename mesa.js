// Calculadora de cimentaciones: coloca los mandos en orden. Arriba, el tipo, el suelo y la estructura; debajo, la figura y, a su derecha, las cargas, las dimensiones y los resultados.
// El cálculo y los dibujos están en calc.js (zapata) y pilotes.js. Aquí solo se reparten sus piezas, igual en los dos.
window.Mesa = (() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), mk = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
  const caja = (cl, ...x) => { const d = mk("div", cl); d.append(...x.filter(Boolean)); return d; };
  const bloque = (n, t, ...x) => { const c = mk("h4"); c.append(mk("span", "pn", String(n)), mk("span", null, t)); return caja("pb pb" + n, c, ...x); };

  function monta(id, pre, dims, titulo) {
    const root = document.getElementById(id), sl = (k) => document.getElementById(pre + "-" + k).closest(".sl"), sec = root.closest("[data-tipo]"), out = $(".cout", root), rb = $(".rec", root), fig = $(".cfig>figure", root), pr = $(".pru", root), og = $(":scope>.msg", root), an = $(".ctiempo", root), otro = id === "calc" ? "pilotes" : "zapata";
    // recomendación: la medida, si es la recomendada o la elegida, y un aviso si conviene el otro tipo
    const est = mk("span", "pest"), med = mk("p", "pmed"), rec = caja("prec", caja("", est, med), rb), sug = mk("div", "psug"); med.setAttribute("aria-live", "polite"); sug.hidden = true;
    const chks = mk("div", "pchk"), din = mk("div"), tipo = bloque(1, "Tipo"), lado = caja("pl", mk("h4", null, "Prueba casos de fallo"), pr); $(".prt", pr).remove();
    if (an) { const d = mk("details", "pfat"); d.append(mk("summary", null, "Fatiga: ¿y si se repite miles de veces?"), an); lado.append(d); }
    const teo = $(":scope>.teo", sec); if (teo) lado.append(teo);
    const estado = () => { est.textContent = !rb.hidden ? "Elegido por ti" : /^Más/.test(med.textContent) ? "No basta ninguna zapata" : "Recomendado"; rec.classList.toggle("mio", !rb.hidden); };
    const reparte = () => { // los resultados se rehacen con cada cambio: cada parte va a su sitio
      const hijos = [...out.children]; if (!hijos.length) return; din.replaceChildren(); chks.replaceChildren(); sug.replaceChildren(); sug.hidden = true;
      for (const e of hijos) {
        if (e.matches(".cbig")) { med.textContent = e.textContent; continue; } if (e.matches(".chks")) { chks.append(e); continue; }
        if (e.dataset.conviene === otro) { const b = mk("button", "alt", "Probar con " + otro); b.type = "button"; b.onclick = () => { Pilotes.elige(otro, true); $("input[name=c-tipo]:checked").focus({ preventScroll: true }); }; sug.append(mk("span", null, $("b", e).textContent.trim()), b); sug.hidden = false; }
        din.append(e);
      }
      out.replaceChildren(); estado();
    };
    new MutationObserver(reparte).observe(out, { childList: true }); new MutationObserver(estado).observe(rb, { attributes: true, attributeFilter: ["hidden"] });
    const cap = $("figcaption", fig), inf = $(".informe", fig), agua = $(".cpan>.chk", root), suelo = $(".gs", root), estr = $(".gc", root), cede = $(".cede", fig);
    out.hidden = true; root.className = "mesa";
    root.replaceChildren(og, caja("pban", tipo, bloque(2, "Suelo", suelo), bloque(3, "Estructura que se apoya", estr)), fig, caja("pcol", bloque(4, "Cargas que llegan", sl("v"), sl("e")), bloque(5, titulo, rec, sug, ...dims.map(sl), agua), cede, chks), caja("pexp", caja("pq", mk("h4", null, "Qué está pasando"), inf, din, cap), lado), out);
    return { sec, tipo, reparte };
  }
  function crea() {
    const tipos = $("fieldset.tipos"); if (!tipos) return; const l = [monta("calc", "cz", ["b", "d"], "Dimensiones de la zapata"), monta("pilo", "pi", ["n", "d", "l", "r"], "Dimensiones de los pilotes")];
    // la elección del tipo es una sola: pasa a la calculadora que está a la vista
    const pon = () => { const c = l.find((x) => !x.sec.hidden), f = document.activeElement; if (!c || c.tipo.contains(tipos)) return; c.tipo.append(tipos); if (tipos.contains(f)) f.focus({ preventScroll: true }); };
    for (const c of l) { c.reparte(); new MutationObserver(pon).observe(c.sec, { attributes: true, attributeFilter: ["hidden"] }); } pon();
  }
  return { crea };
})();
