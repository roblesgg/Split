/* ============================================================
   split — pintar sin borrar

   Cada pantalla es una función que devuelve su HTML entero. Volcarlo con
   innerHTML funcionaba, pero tiraba lo que había y ponía otro igual: un
   interruptor no se deslizaba, aparecía al otro lado; una barra no
   crecía, era otra barra; y un campo a medio escribir perdía el foco.

   Aquí se compara lo que hay con lo que tendría que haber y se toca solo
   la diferencia. El botón sigue siendo el mismo botón, así que el CSS
   puede moverlo de un sitio a otro. Todo lo que se anima en la app sale
   de esta idea.

   Lo que se necesita saber para escribir una pantalla:

     data-k="algo"    identifica una fila aunque cambie de sitio
     data-fijo="x"    no mirar dentro mientras el valor sea el mismo
                      (gráficos, campos que se rellenan aparte)
     data-pliega      al desaparecer se pliega en vez de cortarse
     data-nace="…"    cómo entra: fila, abre, cifra, o nada
     data-c           si cambia el texto de dentro, sube un poco
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;

  var SUELTA = "cubic-bezier(.2,.8,.2,1)";

  /* Quien pide menos movimiento en su móvil lo tiene en toda la app. */
  function quieto() {
    return !!(window.matchMedia &&
              window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function anima(nodo, pasos, ms, curva) {
    if (!nodo || !nodo.animate || quieto() || document.hidden) return null;
    return nodo.animate(pasos, { duration: ms, easing: curva || SUELTA });
  }

  /* ---------- cómo entra lo nuevo ---------- */

  function abrir(nodo) {
    var alto = nodo.scrollHeight;
    if (!alto) return;
    var a = anima(nodo, [{ height: "0px", opacity: 0 },
                         { height: alto + "px", opacity: 1 }], 360);
    if (a) nodo.style.overflow = "hidden";
    if (a) a.onfinish = a.oncancel = function () { nodo.style.overflow = ""; };
  }

  function nace(nodo) {
    if (nodo.nodeType !== 1) return;
    var como = nodo.getAttribute("data-nace");
    if (como === "nada") return;
    if (como === "cifra") {
      anima(nodo, [{ opacity: 0, transform: "translateY(.28em) scale(.8)" },
                   { opacity: 1, transform: "none" }], 260, "cubic-bezier(.2,1.3,.4,1)");
      return;
    }
    if (como === "abre" || como === "fila") { abrir(nodo); return; }
    anima(nodo, [{ opacity: 0, transform: "translateY(10px)" },
                 { opacity: 1, transform: "none" }], 360);
  }

  /* ---------- y cómo se va ---------- */

  function quita(nodo) {
    if (nodo.nodeType !== 1 || !nodo.hasAttribute("data-pliega") ||
        quieto() || !nodo.animate || !nodo.offsetHeight) {
      if (nodo.parentNode) nodo.parentNode.removeChild(nodo);
      return;
    }
    nodo.seVa = true;
    nodo.style.overflow = "hidden";
    nodo.style.pointerEvents = "none";
    var e = getComputedStyle(nodo);
    var a = nodo.animate([
      { height: nodo.offsetHeight + "px", opacity: 1, marginTop: e.marginTop,
        paddingTop: e.paddingTop, paddingBottom: e.paddingBottom, minHeight: "0px" },
      { height: "0px", opacity: 0, marginTop: "0px",
        paddingTop: "0px", paddingBottom: "0px", minHeight: "0px" }
    ], { duration: 420, easing: SUELTA });
    a.onfinish = a.oncancel = function () {
      if (nodo.parentNode) nodo.parentNode.removeChild(nodo);
    };
  }

  /* ---------- la comparación ---------- */

  function clave(n) {
    return n.nodeType === 1 ? (n.getAttribute("data-k") || n.id || "") : "";
  }

  function atributos(viejo, nuevo) {
    var i, a;
    for (i = nuevo.attributes.length - 1; i >= 0; i--) {
      a = nuevo.attributes[i];
      if (viejo.getAttribute(a.name) !== a.value) viejo.setAttribute(a.name, a.value);
    }
    for (i = viejo.attributes.length - 1; i >= 0; i--) {
      a = viejo.attributes[i];
      if (!nuevo.hasAttribute(a.name)) viejo.removeAttribute(a.name);
    }
  }

  function nodo(viejo, nuevo) {
    if (viejo.nodeType !== 1) {
      if (viejo.nodeValue === nuevo.nodeValue) return;
      viejo.nodeValue = nuevo.nodeValue;
      var padre = viejo.parentNode;
      if (padre && padre.nodeType === 1 && padre.hasAttribute("data-c")) {
        anima(padre, [{ opacity: 0, transform: "translateY(10px)" },
                      { opacity: 1, transform: "none" }], 360);
      }
      return;
    }

    var fijo = nuevo.getAttribute("data-fijo");
    if (fijo !== null && viejo.getAttribute("data-fijo") === fijo) return;

    var esCampo = viejo.nodeName === "INPUT" || viejo.nodeName === "TEXTAREA";
    atributos(viejo, nuevo);
    if (esCampo) {
      /* A quien está escribiendo no se le corrige el texto bajo el dedo:
         lo que teclea ya ha llegado al borrador antes que aquí. */
      if (viejo.type === "file") return;
      var quiere = viejo.nodeName === "TEXTAREA" ? nuevo.textContent
                                                 : (nuevo.getAttribute("value") || "");
      if (document.activeElement !== viejo && viejo.value !== quiere) viejo.value = quiere;
      return;
    }
    hijos(viejo, nuevo);
  }

  function siguienteVivo(n) {
    while (n && n.seVa) n = n.nextSibling;
    return n;
  }

  function hijos(viejo, nuevo) {
    var porClave = {}, v, n, k;
    for (v = viejo.firstChild; v; v = v.nextSibling) {
      if (!v.seVa && (k = clave(v))) porClave[k] = v;
    }

    v = siguienteVivo(viejo.firstChild);
    n = nuevo.firstChild;
    while (n) {
      var despues = n.nextSibling;
      var mio = null;
      k = clave(n);

      if (k) {
        if (porClave[k] && porClave[k].nodeName === n.nodeName) {
          mio = porClave[k];
          delete porClave[k];
          if (mio === v) v = siguienteVivo(v.nextSibling);
          else viejo.insertBefore(mio, v);
        }
      } else {
        /* Sin nombre se empareja por orden, saltándose lo que tiene
           nombre propio: eso ya encontrará a su pareja. */
        var c = v;
        while (c && (c.seVa || clave(c))) c = c.nextSibling;
        if (c && c.nodeType === n.nodeType && c.nodeName === n.nodeName) {
          mio = c;
          if (mio === v) v = siguienteVivo(v.nextSibling);
          else viejo.insertBefore(mio, v);
        }
      }

      if (mio) nodo(mio, n);
      else { viejo.insertBefore(n, v); nace(n); }
      n = despues;
    }

    while (v) {
      var s = siguienteVivo(v.nextSibling);
      quita(v);
      v = s;
    }
  }

  /* Deja `raiz` como dice `html`. La primera vez no hay nada que comparar
     y se vuelca tal cual: ahí manda la entrada en cascada de la pantalla. */
  function pinta(raiz, html) {
    if (!raiz.firstChild) { raiz.innerHTML = html; return; }
    var molde = document.createElement("template");
    molde.innerHTML = html;
    hijos(raiz, molde.content);
  }

  /* --- lo que usan otros archivos --- */
  A.pinta = pinta;
  A.anima = anima;
  A.quieto = quieto;
  A.SUELTA = SUELTA;
})();
