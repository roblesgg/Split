/* ============================================================
   split — el armazón: pantallas, barra y botón atrás

   Las pantallas se apilan. Abajo del todo hay una de las cuatro raíces
   —Inicio, Programados, Límites y Análisis— y encima lo que se vaya
   abriendo: una cuenta, un movimiento, un ajuste. Volver es quitar la de
   arriba, y la de abajo sigue donde la dejaste porque nunca se fue.

   Cada pantalla se registra sola con A.pagina(nombre, {…}):

     nace(p)       su estado propio al abrirse (lo que se está tecleando)
     pinta(p, e)   su HTML; puede ser un texto o { d, pie, lleno }
     tras(s, p, e) lo que haya que montar después (gráficos, carruseles)
     raiz, barra, ancha   si es una de las cuatro, si enseña la barra de
                          abajo y si aprovecha el ancho en una tablet

   En un ordenador hay sitio para dos cosas a la vez: las pantallas anchas
   ocupan el centro y las demás se abren en un panel a la derecha, con lo de
   debajo a la vista y al día. El dibujo está en css/pc.css.

   Los botones no llevan manejador: llevan data-a="acción" y, si hace
   falta, data-v="valor". Un solo oyente en el documento reparte.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, $ = A.$, ui = A.ui;

  var paginas = {};
  var acciones = {};
  var entradas = {};

  var raices = {};        /* las cuatro de abajo, que no se tiran */
  var pila = [];          /* lo que hay abierto, de abajo arriba */
  var RAIZ = "inicio";
  var ORDEN = ["inicio", "programados", "limites", "analisis"];

  /* Desde aquí hay menú con nombres y panel a la derecha. */
  function pc() { return window.innerWidth >= 1100; }

  /* Que quepa no quiere decir que haya un teclado: un iPad tumbado es tan ancho
     como un portátil. Solo con ratón se esconden las teclas dibujadas. */
  var RATON = window.matchMedia ? matchMedia("(hover: hover) and (pointer: fine)") : null;
  function teclas() { return pc() && !!RATON && RATON.matches && !(window.Web && window.Web.ios); }
  function anotaRaton() { document.documentElement.setAttribute("data-raton", !!RATON && RATON.matches && !(window.Web && window.Web.ios)); }
  anotaRaton();
  if (RATON && RATON.addEventListener) RATON.addEventListener("change", anotaRaton);

  /* Lo que se ve de la pila: lo de arriba y, si es un panel, también la
     pantalla sobre la que se ha abierto. */
  function tapas() {
    var n = pila.length - 1, base = n;
    if (pc()) while (base > 0 && !pila[base].def.ancha) base--;
    pila.forEach(function (h, i) {
      if (i === n || i === base) h.sec.removeAttribute("data-tapada");
      else h.sec.setAttribute("data-tapada", "true");
    });
    return pila[base];
  }

  function pagina(id, def) { paginas[id] = def; }
  function accion(id, fn) { acciones[id] = fn; }
  function entrada(id, fn) { entradas[id] = fn; }

  function actual() { return pila[pila.length - 1] || null; }

  /* ============================================================
     Pintar una pantalla
     ============================================================ */

  function monta(id, p) {
    var def = paginas[id];
    var s = document.createElement("section");
    s.className = "pant";
    s.setAttribute("data-pag", id);
    s.setAttribute("data-barra", String(!!def.barra));
    s.setAttribute("data-ancha", String(!!def.ancha));
    s.setAttribute("aria-label", def.titulo || "");
    s.innerHTML = '<div class="pant__corre"><div class="pant__d cae"></div></div>' +
                  '<div class="pant__techo" aria-hidden="true"></div>' +
                  '<div class="pie" hidden></div>';
    var corre = s.firstChild;
    corre.addEventListener("scroll", function () {
      s.setAttribute("data-bajada", String(corre.scrollTop > 4));
    }, { passive: true });
    /* Tocar fuera del panel lo cierra entero. */
    s.addEventListener("click", function (e) {
      if (e.target !== s || !pc() || def.ancha) return;
      var b = tapas();
      if (b && b !== actual()) vuelve(b.id);
    });
    $("#marco").appendChild(s);
    return { id: id, def: def, p: p || {}, e: def.nace ? def.nace(p || {}) : {},
             sec: s, corre: corre, dentro: corre.firstChild, pie: s.lastChild };
  }

  function pintaHoja(h) {
    var r = h.def.pinta(h.p, h.e);
    if (r == null) return false;
    if (typeof r === "string") r = { d: r };
    h.dentro.className = (r.lleno ? "lleno" : "pant__d") + " cae";
    A.pinta(h.dentro, r.d);
    h.pie.hidden = !r.pie;
    h.sec.setAttribute("data-pie", String(!!r.pie));
    A.pinta(h.pie, r.pie || "");
    if (h.def.tras) h.def.tras(h.sec, h.p, h.e);
    return true;
  }

  /* Repinta lo que se está viendo. Es lo que se llama después de guardar
     cualquier cosa: se compara y solo cambia lo que ha cambiado. */
  function repinta() {
    var h = actual();
    if (h && !pintaHoja(h)) { vuelve(); return; }
    var b = h && tapas();
    if (b && b !== h) pintaHoja(b);
    estadoMarco();
    A.hojasRepinta();
    if (window.Widgets) window.Widgets.publicarLuego();
  }

  /* Cambia algo del estado de la pantalla de arriba y repinta. */
  function cambia(parche) {
    var h = actual();
    if (!h) return;
    Object.keys(parche || {}).forEach(function (k) { h.e[k] = parche[k]; });
    repinta();
  }

  /* La entrada en cascada dura un rato y luego se quita la marca: si se
     quedara puesta, cada repintado volvería a hacer subir los paneles. */
  function conEntrada(h) {
    h.sec.setAttribute("data-entra", "true");
    clearTimeout(h.reloj);
    h.reloj = setTimeout(function () { h.sec.removeAttribute("data-entra"); }, 1250);
  }

  /* ============================================================
     Ir, abrir y volver
     ============================================================ */

  function estadoMarco() {
    var h = actual();
    if (!h) return;
    var app = $("#app");
    app.setAttribute("data-barra", String(!!h.def.barra));
    app.setAttribute("data-pie", String(!h.pie.hidden));
    app.setAttribute("data-llena", String(h.dentro.classList.contains("lleno")));

    /* En el menú de ordenador, Movimientos y Ajustes cuentan como sitios. */
    var cur = pila[0].id, en = pila.length === 1 ? cur : null;
    if (pc()) en = pila[1] && $('[data-a="lado"][data-raiz="' + pila[1].id + '"]') ? pila[1].id : cur;
    var marca = $("#barraMarca"), puesto = null;
    A.$$("[data-raiz]").forEach(function (b) {
      var es = b.getAttribute("data-raiz") === en;
      if (es) { b.setAttribute("aria-current", "page"); puesto = b; }
      else b.removeAttribute("aria-current");
    });
    marca.style.opacity = puesto ? "1" : "0";
    if (puesto && puesto.offsetWidth) {
      marca.style.width = puesto.offsetWidth + "px";
      marca.style.transform = "translate(" + puesto.offsetLeft + "px," +
        (window.innerWidth >= 700 ? puesto.offsetTop : 0) + "px)";
    }
    ui.view = h.id;
  }

  function ve(id) {
    if (!paginas[id] || !paginas[id].raiz) id = RAIZ;
    var h = actual();

    /* La pestaña en la que ya estás lleva arriba del todo. */
    if (h && pila.length === 1 && h.id === id) {
      h.corre.scrollTo({ top: 0, behavior: A.quieto() ? "auto" : "smooth" });
      return;
    }

    while (pila.length > 1) tira(pila.pop());
    var antes = pila[0];
    if (antes) antes.sec.removeAttribute("data-tapada");
    if (antes && antes.id !== id) {
      antes.sec.setAttribute("data-tapada", "true");
      if (antes.def.sale) antes.def.sale(antes.p, antes.e);
    }

    var nueva = raices[id] || (raices[id] = monta(id, {}));
    pila = [nueva];
    nueva.sec.removeAttribute("data-tapada");
    pintaHoja(nueva);
    if (!antes || antes.id !== id) {
      conEntrada(nueva);
      if (antes) A.anima(nueva.sec, [{ opacity: 0 }, { opacity: 1 }], 220);
    }
    estadoMarco();
    if (window.Widgets) window.Widgets.publicarLuego();
  }

  /* La tarjeta que tocas crece hasta ser la pantalla. Si no se sabe de
     dónde sale —o ya no está a la vista—, sube desde abajo. */
  function recorte(nodo, radio) {
    if (!nodo || !nodo.isConnected) return null;
    var r = nodo.getBoundingClientRect(), m = $("#marco").getBoundingClientRect();
    if (!r.width || r.bottom < m.top || r.top > m.bottom) return null;
    return "inset(" + Math.max(0, r.top - m.top) + "px " +
           Math.max(0, m.right - r.right) + "px " +
           Math.max(0, m.bottom - r.bottom) + "px " +
           Math.max(0, r.left - m.left) + "px round " + (radio || 32) + "px)";
  }
  var ENTERA = "inset(0px 0px 0px 0px round 0px)";

  function abre(id, p, desde) {
    if (!paginas[id]) return null;
    var debajo = actual();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();

    var h = monta(id, p);
    h.desde = desde || null;
    pila.push(h);
    if (!pintaHoja(h)) { pila.pop(); tira(h); return null; }
    conEntrada(h);

    if (pc() && !h.def.ancha) {
      var ya = debajo && !debajo.def.ancha;
      if (!ya) A.anima(h.sec, [{ opacity: 0 }, { opacity: 1 }], 240);
      hijos(h).forEach(function (n) {
        A.anima(n, [{ transform: "translateX(" + (ya ? 28 : 90) + "px)", opacity: ya ? 0 : 1 }, { transform: "none", opacity: 1 }], ya ? 260 : 380);
      });
      tapas();
      estadoMarco();
      return h;
    }
    var r = recorte(desde);
    var a = r
      ? A.anima(h.sec, [{ clipPath: r, opacity: 0.55 }, { clipPath: ENTERA, opacity: 1 }], 400)
      : A.anima(h.sec, [{ transform: "translateY(46px)", opacity: 0 },
                        { transform: "none", opacity: 1 }], 380);
    if (debajo) {
      if (a) {
        A.anima(debajo.sec, [{ transform: "none" }, { transform: "scale(.965)" }], 400);
        a.onfinish = a.oncancel = function () {
          tapas();
        };
      } else tapas();
    }
    estadoMarco();
    U.haptic("light");
    return h;
  }

  function hijos(h) { return [h.corre, h.pie, h.sec.querySelector(".pant__techo")]; }

  function tira(h) {
    clearTimeout(h.reloj);
    if (h.def.muere) h.def.muere(h.p, h.e);
    if (h.sec.parentNode) h.sec.parentNode.removeChild(h.sec);
  }

  /* Vuelve a la de abajo. Con `hasta`, a esa en concreto. */
  function vuelve(hasta) {
    if (pila.length < 2) return false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var h = pila.pop();
    while (hasta && pila.length > 1 && actual().id !== hasta) tira(pila.pop());

    var b = actual();
    var base = tapas();
    pintaHoja(b);
    if (base !== b) pintaHoja(base);
    estadoMarco();
    if (window.Widgets) window.Widgets.publicarLuego();

    h.sec.style.pointerEvents = "none";
    if (pc() && !h.def.ancha) {
      var otro = !b.def.ancha;
      var s = otro ? null : A.anima(h.sec, [{ opacity: 1 }, { opacity: 0 }], 220);
      if (s) {
        hijos(h).forEach(function (n) { A.anima(n, [{ transform: "none" }, { transform: "translateX(70px)" }], 220); });
        s.onfinish = s.oncancel = function () { tira(h); };
        h.sec.style.opacity = "0";
      } else tira(h);
      return true;
    }
    var r = recorte(h.desde);
    var a = r
      ? A.anima(h.sec, [{ clipPath: ENTERA, opacity: 1 }, { clipPath: r, opacity: 0 }], 340)
      : A.anima(h.sec, [{ transform: "none", opacity: 1 },
                        { transform: "translateY(46px)", opacity: 0 }], 260);
    if (a) {
      A.anima(b.sec, [{ transform: "scale(.965)" }, { transform: "none" }], 340);
      a.onfinish = a.oncancel = function () { tira(h); };
      h.sec.style.opacity = "0";
    } else tira(h);
    return true;
  }

  /* ============================================================
     Botón atrás

     Primero se cierra lo que está encima —una hoja, la guía—, después la
     pantalla de arriba, después se vuelve al Inicio, y solo cuando no
     queda nada que cerrar se sale de la app. Devuelve true si ha hecho
     algo; con false, la capa Android cierra la aplicación.
     ============================================================ */

  function atras() {
    if (A.cerrojoPuesto && A.cerrojoPuesto()) return false;
    if (A.pinCancela && A.pinCancela()) return true;
    if (A.cierraHoja()) return true;
    if (A.guiaAtras && A.guiaAtras()) return true;
    var h = actual();
    if (h && h.def.atras && h.def.atras(h.p, h.e)) return true;
    if (vuelve()) return true;
    if (pila[0] && pila[0].id !== RAIZ) { ve(RAIZ); return true; }
    return false;
  }

  /* ============================================================
     Lo que se pide desde fuera de la app

     Un widget o una notificación abren la app pidiendo algo concreto. La
     capa Android llama a App.desdeFuera(…) cuando la página está lista.
     ============================================================ */

  function desdeFuera(que) {
    que = que || {};
    A.cierraHojas();
    var hacer = function () {
      if (que.abrir === "gasto" || que.abrir === "ingreso" || que.abrir === "traspaso") {
        ve(RAIZ);
        A.openAdd(que.abrir === "ingreso" ? "in" : que.abrir === "traspaso" ? "transfer" : "out",
                  null, { categoryId: que.cat || null, importe: que.importe || "" });
      } else if (que.abrir === "aviso") {
        ve("programados");
        A.abrirAviso({ pendiente: que.pendiente || null, rec: que.id || null,
                       posponer: !!que.posponer });
      } else if (que.abrir === "banco") A.abrirBanco(que.id);
      else if (que.abrir === "pagos") ve("programados");
      else if (que.abrir === "limites") ve("limites");
      else if (que.abrir === "cuenta") {
        ve(RAIZ);
        if (que.id && S.cuentaPorId(que.id)) abre("cuenta", { id: que.id });
      }
    };
    /* Con el bloqueo puesto, se hace al abrir y no por detrás. */
    if (A.alDesbloquear) A.alDesbloquear(hacer); else hacer();
  }

  /* ============================================================
     Cableado
     ============================================================ */

  function wire() {
    document.addEventListener("click", function (e) {
      var n = e.target.closest && e.target.closest("[data-a]");
      if (!n || n.disabled) return;
      var f = acciones[n.getAttribute("data-a")];
      if (f) f(n.getAttribute("data-v"), n, e);
    });

    document.addEventListener("input", function (e) {
      var n = e.target.closest && e.target.closest("[data-i]");
      if (!n) return;
      var f = entradas[n.getAttribute("data-i")];
      if (f) f(n.value, n, e);
    });

    accion("raiz", function (v) { U.haptic("light"); ve(v); });
    accion("volver", function () { atras(); });
    accion("ve", function (v, n) { abre(v, {}, n); });
    /* Los sitios que en el móvil cuelgan de otra pantalla y en el menú de
       ordenador van por su cuenta. */
    accion("lado", function (v) {
      if (pila.length === 2 && pila[1].id === v) { actual().corre.scrollTo({ top: 0, behavior: A.quieto() ? "auto" : "smooth" }); return; }
      if (pila[0].id !== RAIZ || pila.length > 1) ve(RAIZ);
      abre(v, {});
    });

    /* Un campo con opciones se abre y se cierra en el sitio. */
    accion("desplegar", function (v) {
      var h = actual();
      cambia({ abierto: h.e.abierto === v ? null : v });
      U.haptic("light");
    });

    var lastW = window.innerWidth;
    window.addEventListener("resize", function () {
      if (window.innerWidth === lastW) { estadoMarco(); return; }
      lastW = window.innerWidth;
      repinta();
      tapas();
    });

    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var cambiaTema = function () {
        if (S.getTheme() !== "auto") return;
        S.applyTheme("auto");
        A.temaAlMovil();
        repinta();
      };
      if (mq.addEventListener) mq.addEventListener("change", cambiaTema);
      else if (mq.addListener) mq.addListener(cambiaTema);
    }

    /* En el escritorio, Escape es el botón atrás. */
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (atras()) e.preventDefault();
    });

    /* Atajos de teclado: N apunta, / busca y los números van al menú. Solo
       si no se está escribiendo ni hay nada abierto por encima. */
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "")) return;
      if (A.hayHoja() || (A.cerrojoPuesto && A.cerrojoPuesto()) || actual().id === "apuntar") return;
      var k = e.key.toLowerCase(), menu = A.$$(".barra__nav [data-raiz]");
      if (k === "n") acciones.apuntar(null, null, e);
      else if (k === "/") {
        if (actual().id !== "movs") acciones.lado("movs");
        var q = $("#movsQ"); if (q) q.focus();
      } else if (/^[1-9]$/.test(k) && pc() && menu[k - 1]) menu[k - 1].click();
      else return;
      e.preventDefault();
    });
  }

  /* Los iconos de la hora y la batería tienen que leerse sobre el tema de
     la app, que no tiene por qué ser el del móvil. */
  function temaAlMovil() {
    var P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Sistema;
    if (P && typeof P.barras === "function") {
      P.barras({ oscuro: S.temaOscuro() }).then(function () {}, function () {});
    }
  }

  /* --- lo que usan otros archivos --- */
  A.ORDEN_RAICES = ORDEN;
  A.pagina = pagina;
  A.accion = accion;
  A.entrada = entrada;
  A.actual = actual;
  A.pc = pc;
  A.teclas = teclas;
  A.abre = abre;
  A.vuelve = vuelve;
  A.ve = ve;
  A.cambia = cambia;
  A.repinta = repinta;
  A.renderAll = repinta;
  A.temaAlMovil = temaAlMovil;

  /* Por aquí entra la capa Android. */
  A.atras = atras;
  A.desdeFuera = desdeFuera;

  A.wire(wire);
})();
