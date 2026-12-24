/* ============================================================
   split — la primera vez

   Una pregunta por pantalla y casi todo a toques: cómo se llama tu cuenta,
   cuánto hay, cuándo empieza tu mes, cómo te gusta verla y dónde se guarda
   la copia. La tarjeta de tu cuenta va contigo de una pantalla a otra y se
   rellena según contestas, para que se vea para qué sirve cada cosa.

   Los cobros, las categorías y los límites no se preguntan: se ofrecen al
   final a quien quiera, y si no, se ponen sobre la marcha.

   Nada de tu dinero se guarda hasta el último botón, y «Saltar» no toca
   nada. Si se cierra a medias, la próxima vez vuelve a salir.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, esc = A.esc;

  var NOMBRES = [["Principal", "banco", "Banco"], ["Ahorros", "piggy", "Ahorro"], ["Efectivo", "cash", "Efectivo"]];
  var TONOS = [1, 5, 4, 9, 7, 11, 14, 16];
  var g = null;   /* { nodo, i, pasos, id, nombre, tono, icono, tipo, saldo, corte, cobro, copia, tema } */

  /* Con movimientos apuntados el saldo ya no es «lo que hay ahora»: esa
     pregunta sobra, y contestarla lo descuadraría. */
  function abrirGuia() {
    if (g) return;
    A.cierraHojas();
    var c = S.cuentasVivas()[0] || S.state.accounts[0], usada = S.state.transactions.length > 0, dia = S.diaDeCorte();
    g = { i: 0, usada: usada, id: c.id, antes: c.name, nombre: c.name, tono: c.color || 1, icono: !usada && c.name === "Principal" ? "banco" : c.icon || "wallet", tipo: null,
      saldo: usada ? "" : A.importeDesde(c.opening), corte: dia, cobro: dia > 1, copia: "", carpeta: "", tema: S.getTheme(), visto: false,
      pasos: ["hola", "nombre"].concat(usada ? [] : ["saldo"], ["mes", "tema", "copia", "listo"]) };
    g.nodo = U.el("div", { "class": "guia", role: "dialog", "aria-modal": "true", "aria-label": "Bienvenida" }, '<div class="guia__d"></div>');
    $("#capas").appendChild(g.nodo);
    A.anima(g.nodo, [{ opacity: 0 }, { opacity: 1 }], 300);
    pinta();
  }

  function cierraGuia() {
    if (!g) return;
    var n = g.nodo;
    g = null;
    S.setAjuste("guiaAMedias", false);
    n.style.pointerEvents = "none";
    var a = A.anima(n, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-30px)" }], 340);
    var fin = function () { if (n.parentNode) n.parentNode.removeChild(n); };
    if (a) { n.style.opacity = "0"; a.onfinish = a.oncancel = fin; } else fin();
  }

  function paso() { return g.pasos[g.i]; }
  function corte() { return g.cobro ? g.corte : 1; }
  function delMes() { return corte() === 1 ? "Del 1 al último día" : "Del " + corte() + " al " + (corte() - 1); }

  /* ---------- la tarjeta que se va rellenando ---------- */

  function naipe() {
    var n = g.usada ? S.accountBalance(g.id) : A.valorImporte(g.saldo), t = S.money(n), id = paso();
    return '<div class="naipe tarjeta guia__naipe tono-' + g.tono + '" data-k="naipe" data-paso="' + id + '">' +
      '<span class="naipe__a"><span>' + P.ico(g.icono, 23) + '<b>' + esc(g.nombre.trim() || g.antes) + '</b></span></span>' +
      '<span><span class="naipe__n" data-c style="--n:' + t.length + ';display:block">' + esc(t) + '</span>' +
      (id === "nombre" || id === "saldo" ? "" : '<span class="naipe__p" data-c style="display:block">' + esc(delMes()) + '</span>') + '</span></div>';
  }

  /* ---------- las preguntas ---------- */

  /* Una opción grande: se toca y se queda marcada. */
  function opcion(o) {
    return '<button type="button" class="guia__op cristal" data-a="' + o.a + '" data-v="' + esc(o.v) + '" data-k="o-' + esc(o.v) + '" data-nace="nada" aria-pressed="' + !!o.on + '">' +
      P.insig(o.icono, 23) + '<span class="fila__x"><span class="fila__t">' + esc(o.t) + '</span>' +
      '<span class="fila__s fila__s--larga" data-c>' + esc(o.s) + '</span></span><span class="guia__ok" aria-hidden="true">' + P.ico("check", 18, 3) + '</span></button>';
  }

  var QUE = {
    hola: function () {
      return { t: "Hola. Vamos a dejarla a tu gusto", s: (g.usada ? "Cuatro" : "Cinco") + " preguntas rápidas, y todo se puede cambiar luego.",
        h: '<p class="guia__fia">' + P.ico("lock", 18, 2.2) + '<span>Sin registro. Lo que apuntes se queda en ' + esc(window.Web.aqui()) + '.</span></p>',
        cta: "Empezar" };
    },
    nombre: function () {
      return { t: "¿Dónde tienes el dinero?", s: "Ponle nombre a tu cuenta principal. Luego puedes añadir más.",
        h: '<div class="fichas guia__c">' + P.fichas(NOMBRES.map(function (n) { return { t: n[0], v: n[0], icono: n[1], on: g.nombre.trim() === n[0] }; }), "gu-ficha", "ficha--g") + '</div>' +
          P.panel(P.campo({ l: "O escribe el tuyo", v: NOMBRES.some(function (n) { return n[0] === g.nombre.trim(); }) ? "" : g.nombre, i: "gu-nombre", marca: "Ej. la de casa", max: 28 }), "panel--campo") +
          '<div class="guia__tonos" role="group" aria-label="Color de la tarjeta">' + TONOS.map(function (n) {
            return '<button type="button" class="tono-' + n + '" data-a="gu-tono" data-v="' + n + '" aria-pressed="' + (n === g.tono) + '" aria-label="Color ' + n + '"></button>';
          }).join("") + '</div>' };
    },
    saldo: function () {
      return { t: "¿Cuánto hay ahora?", s: "Más o menos vale: se corrige cuando quieras.",
        h: P.teclas("gu-tecla"), cta: g.saldo ? "Seguir" : "Ahora no lo sé" };
    },
    mes: function () {
      var l = [];
      for (var i = 2; i <= S.CICLO_DIA_MAX; i++) l.push(i);
      return { t: "¿Cuándo empieza tu mes?", s: "Así sabes lo que llevas gastado desde que cobraste.",
        h: opcion({ a: "gu-mes", v: "uno", icono: "calendar", t: "El día 1", s: "Como el calendario", on: !g.cobro }) +
          opcion({ a: "gu-mes", v: "cobro", icono: "briefcase", t: "El día que cobro", s: g.cobro ? delMes() : "Tú me dices cuál", on: g.cobro }) +
          (g.cobro ? '<div data-k="dias" data-nace="abre" data-pliega><div>' + P.panel('<div class="guia__dias">' + l.map(function (n) {
            return '<button type="button" class="dia" data-a="gu-corte" data-v="' + n + '" aria-pressed="' + (n === g.corte) + '">' + n + '</button>';
          }).join("") + '</div>') + '</div></div>' : "") };
    },
    tema: function () {
      return { t: "¿Cómo te gusta más?", s: "Toca una y mírala.",
        h: '<div class="guia__temas">' + [["light", "Clara", "sun"], ["dark", "Oscura", "moon"], ["auto", "Automática", window.Web.hay ? "sliders" : "movil"]].map(function (x) {
          return '<button type="button" class="guia__tema" data-a="gu-tema" data-v="' + x[0] + '" aria-pressed="' + (S.getTheme() === x[0]) + '">' +
            '<span class="guia__mini" data-t="' + x[0] + '" aria-hidden="true"><i></i><i></i><i></i></span>' +
            '<span class="guia__tl">' + P.ico(x[2], 19) + esc(x[1]) + '</span></button>';
        }).join("") + '</div>' + P.nota("La automática cambia sola con " + (window.Web.hay ? "tu dispositivo." : "tu móvil.")) };
    },
    copia: function () {
      return { t: "Que no se pierda nada", s: "Tus cuentas viven dentro de Split. Elige dónde tener una copia fuera.",
        h: (window.Comp.hay() ? opcion({ a: "gu-copia", v: "nube", icono: "nube", t: "En la nube, con mi usuario", s: "Vuelven aunque pierdas " + (window.Web.hay ? "este dispositivo" : "el móvil") + ", y salen en todos los tuyos", on: g.copia === "nube" }) : "") +
          (plugin() ? opcion({ a: "gu-copia", v: "carpeta", icono: "copia", t: "En una carpeta del móvil", s: g.carpeta ? "En " + g.carpeta + ". Se guarda sola con cada cambio" : "Sigue ahí aunque desinstales Split", on: g.copia === "carpeta" }) : "") +
          opcion({ a: "gu-copia", v: "no", icono: "clock", t: "Más tarde", s: window.Web.hay ? "Si borras los datos del navegador, se pierde todo" : "Mientras tanto, si desinstalas Split se borra todo", on: g.copia === "no" }), apagado: !g.copia };
    },
    listo: function () {
      return { t: "Todo tuyo", s: "Ya puedes usarla. ¿Por dónde empezamos?",
        h: g.copia === "nube" ? opcion({ a: "gu-fin", v: "nube", icono: "nube", t: "Entrar con mi usuario", s: "Para guardar tus cuentas en la nube" })
          : opcion({ a: "gu-fin", v: "gasto", icono: "cart", t: "Apuntar un gasto", s: "El primero. Son dos toques" }) +
            opcion({ a: "gu-fin", v: "nomina", icono: "briefcase", t: "Añadir lo que cobro", s: "Tu nómina o lo que te entre, y se apunta solo" }) +
            opcion({ a: "gu-fin", v: "limite", icono: "lim", t: "Ponerme un límite", s: "Te aviso antes de pasarte" }),
        cta: g.copia === "nube" ? "Entrar" : "Ir al inicio" };
    }
  };

  function plugin() {
    var C = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Copia;
    return C && typeof C.elegirCarpeta === "function" ? C : null;
  }

  /* ---------- pintar ---------- */

  function pinta() {
    if (!g) return;
    var id = paso(), x = QUE[id](), ultimo = g.i === g.pasos.length - 1, conNaipe = id !== "hola" && id !== "tema" && id !== "copia";
    A.pinta(g.nodo.firstChild,
      '<div data-k="cab" class="guia__cab">' + (g.i ? P.red("back", "Atrás", "gu-atras") : '<span class="guia__hueco"></span>') +
        '<div class="guia__barra" role="progressbar" aria-label="Progreso" aria-valuemin="0" aria-valuemax="' + (g.pasos.length - 1) + '" aria-valuenow="' + g.i + '"><i style="width:' + Math.round(g.i / (g.pasos.length - 1) * 100) + '%"></i></div>' +
        (ultimo ? '<span class="guia__hueco"></span>' : P.enlace("Saltar", "gu-salta")) + '</div>' +
      '<div data-k="tit-' + id + '" class="guia__tit" data-nace="nada">' + (id === "hola" ? '<div class="guia__marca">' + P.marca(104) + '</div>' : "") +
        '<h1 tabindex="-1">' + esc(x.t) + '</h1><p class="guia__p">' + esc(x.s) + '</p></div>' +
      (conNaipe ? naipe() : "") +
      '<div data-k="cu-' + id + '" class="guia__cu" data-nace="nada">' + (x.h || "") + '</div>' +
      '<div data-k="pie" class="guia__pie">' + P.cta(x.cta || "Seguir", "gu-sigue", "", { apagado: x.apagado }) +
        (id === "hola" ? P.enlace("Ya usaba Split", "gu-vuelvo", "", "enlace--ancho") : "") + '</div>');
  }

  function pasa(n) {
    if (n < 0 || n >= g.pasos.length) return;
    var lado = n > g.i ? 1 : -1;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    g.i = n;
    pinta();
    g.nodo.scrollTop = 0;
    A.$$(".guia__tit, .guia__cu > *", g.nodo).forEach(function (x, i) {
      if (!x.animate) return;
      A.anima(x, [{ opacity: 0, transform: "translateX(" + 34 * lado + "px)" }, { opacity: 0, transform: "translateX(" + 34 * lado + "px)", offset: Math.min(0.5, i * 0.09) }, { opacity: 1, transform: "none" }], 420 + i * 45);
    });
    if (paso() === "listo") {
      A.anima($(".guia__naipe", g.nodo), [{ transform: "perspective(900px) rotateY(0) scale(1)" }, { transform: "perspective(900px) rotateY(18deg) scale(1.04)", offset: 0.35 }, { transform: "perspective(900px) rotateY(-9deg) scale(1.02)", offset: 0.7 }, { transform: "none" }], 900);
      U.haptic("success");
    } else U.haptic("light");
    var h = $("h1", g.nodo);
    if (h) h.focus({ preventScroll: true });
  }

  /* Aquí es donde por fin se escribe algo. Lo que no se ha contestado se
     queda como estaba. */
  function termina(que) {
    var n = g.nombre.trim(), x = { color: g.tono, icon: g.icono };
    if (n) x.name = n;
    if (g.tipo) x.type = g.tipo;
    if (!g.usada && g.tocado) x.opening = A.valorImporte(g.saldo);
    S.updateAccount(g.id, x);
    S.setDiaDeCorte(corte());
    cierraGuia();
    A.ve("inicio");
    A.repinta();
    U.haptic("success");
    if (que === "gasto") A.abre("apuntar", { kind: "out" });
    else if (que === "nomina") A.abre("programado", { kind: "in" });
    else if (que === "limite") A.abre("limite", {});
    else if (que === "nube") A.abre("sitios");
  }

  /* ---------- quien ya la tenía ---------- */

  function vuelvo() {
    var pregunta = function (copias) {
      var l = copias.slice(0, 3).map(function (c) { return { v: "c:" + c.id, icono: "copia", t: "La copia del " + S.fechaLarga(c.dia), s: c.donde }; });
      if (window.Comp.hay()) l.push({ v: "nube", icono: "nube", t: "Está en la nube", s: "Entra con el usuario que tenías" });
      l.push({ v: "archivo", icono: "caja2", t: "Tengo un archivo", s: "El que guardaste: empieza por split- y acaba en .json" });
      A.elige({ titulo: "¿Dónde están tus datos?", opciones: l }, function (v) {
        if (v === "nube") { cierraGuia(); A.abre("sitios"); }
        else if (v === "archivo") $("#importFile").click();
        else copias.forEach(function (c) { if ("c:" + c.id === v) A.recuperaCopia(c); });
      });
    };
    var C = plugin();
    if (!C) { pregunta([]); return; }
    C.listar().then(function (r) { pregunta((r.copias || []).filter(function (c) { return /^\d{4}-\d{2}-\d{2}$/.test(c.dia); })); }, function () { pregunta([]); });
  }

  /* ---------- cableado ---------- */

  function tecla(k) { g.saldo = A.teclaImporte(g.saldo, k); g.tocado = true; U.haptic("light"); pinta(); }
  function sigue() {
    if (QUE[paso()]().apagado) return;
    if (g.i === g.pasos.length - 1) termina(g.copia === "nube" ? "nube" : ""); else pasa(g.i + 1);
  }

  function wire() {
    A.accion("gu-sigue", sigue);
    A.accion("gu-atras", function () { pasa(g.i - 1); });
    A.accion("gu-salta", function () {
      if (S.getTheme() !== g.tema) { S.setTheme(g.tema); A.temaAlMovil(); }
      cierraGuia();
    });
    A.accion("gu-vuelvo", vuelvo);
    A.accion("gu-ficha", function (v) {
      NOMBRES.forEach(function (n) { if (n[0] === v) { g.nombre = v; g.icono = n[1]; g.tipo = n[2]; } });
      U.haptic("light");
      pinta();
    });
    /* Si se borra entero, vuelve la que tenía. */
    A.entrada("gu-nombre", function (v) { g.nombre = v.trim() ? v : g.antes; pinta(); });
    A.accion("gu-tono", function (v) { g.tono = +v; U.haptic("light"); pinta(); });
    A.accion("gu-tecla", tecla);
    A.accion("gu-mes", function (v) { g.cobro = v === "cobro"; if (g.cobro && g.corte < 2) g.corte = 25; U.haptic("light"); pinta();
      /* En un móvil bajo los días salen por debajo del botón: se suben. */
      if (g.cobro) setTimeout(function () { if (g) g.nodo.scrollTo({ top: g.nodo.scrollHeight, behavior: "smooth" }); }, 380);
    });
    A.accion("gu-corte", function (n) { g.corte = +n; U.haptic("light"); pinta(); });
    A.accion("gu-tema", function (t) { S.setTheme(t); A.temaAlMovil(); U.haptic("light"); pinta(); });
    A.accion("gu-copia", function (v) {
      if (v !== "carpeta") { g.copia = v; U.haptic("light"); pinta(); return; }
      plugin().elegirCarpeta().then(function (r) {
        if (!g || !r || !r.carpeta) return;
        g.copia = "carpeta"; g.carpeta = r.carpeta;
        S.setAjuste("copiaAuto", true);
        U.haptic("success");
        pinta();
      }, function () { U.toast("Este móvil no deja elegir carpeta"); });
    });
    A.accion("gu-fin", function (v) { termina(v); });

    /* Con teclado, Intro sigue y el importe se teclea. Va antes que los
       atajos de la app, que aquí no pintan nada. */
    document.addEventListener("keydown", function (e) {
      if (!g || A.hayHoja() || e.ctrlKey || e.metaKey || e.altKey || e.key === "Escape" || e.key === "Tab") return;
      var en = e.target || {}, boton = en.tagName === "BUTTON";
      if (e.key === "Enter" && !boton) { sigue(); e.preventDefault(); }
      if (en.tagName === "INPUT" || (boton && (e.key === "Enter" || e.key === " "))) return;
      var k = /^[0-9]$/.test(e.key) ? e.key : e.key === "," || e.key === "." ? "," : e.key === "Backspace" ? "del" : null;
      if (k && paso() === "saldo") { tecla(k); e.preventDefault(); }
      e.stopPropagation();
    }, true);
  }

  A.abrirGuia = abrirGuia;
  A.cierraGuia = cierraGuia;
  A.guiaAtras = function () {
    if (!g) return false;
    if (g.i) pasa(g.i - 1);
    /* La primera vez no hay nada detrás: salir es salir, y volverá a salir. */
    else if (S.ajuste("guiaAMedias")) return false;
    else cierraGuia();
    return true;
  };
  A.wire(wire);
})();
