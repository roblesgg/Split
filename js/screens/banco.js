/* ============================================================
   split — pantallas: Del banco

   Lo que ha contado el banco y espera un sí o un no, y los ajustes de qué
   apps se leen. Un toque lo apunta; tocar la fila lo abre para cambiarle
   lo que quieras antes.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, esc = A.esc;
  var B = window.Banco, E = B.estado;

  function nombre(a, o) { return a.nota || (o && o.sabida ? S.catById(o.categoryId).name : a.entra ? "Un ingreso" : "Un gasto"); }
  function deId(id) { return E.cola.find(function (a) { return a.id === id; }); }

  /* Qué se sabe de uno: cómo quedaría y si ya lo tenías. */
  function mira(a, mapa) {
    var ya = S.yaApuntado(a), prog = ya ? null : S.programadoDe(a);
    return { a: a, o: S.propuestaDelBanco(a, mapa), ya: ya, prog: prog };
  }

  function tarjeta(m) {
    var a = m.a, o = m.o, tras = o.kind === "transfer", c = S.catById(o.categoryId);
    var sub = tras ? S.nombreCuenta(o.accountId) + " a " + S.nombreCuenta(o.toAccountId)
      : (o.sabida || a.entra ? c.name : "Sin categoría") + (S.cuentasVivas().length > 1 ? ", en " + S.nombreCuenta(o.accountId) : "");
    var pista = m.ya ? "Ya tienes «" + (m.ya.note || c.name) + "» por lo mismo, " + A.diaEnFrase(m.ya.date) + "."
      : m.prog ? "Parece «" + m.prog.nota + "», de tus programados." : "";
    var no = m.ya ? "Es el mismo" : m.prog ? "Es otro" : "Descartar";
    /* Sin saber dónde va, no se apunta a ciegas: se abre para decirlo. */
    var falta = !o.sabida && !a.entra && !m.ya && !m.prog;
    var si = m.prog ? "Sí, es ese" : m.ya ? "Apuntar otro" : falta ? "Completar" : "Apuntar";
    return P.panel(
      P.fila({ icono: tras ? "swap" : o.sabida ? S.catIcon(c) : a.entra ? "down" : "up", t: nombre(a, o),
               s: A.mayus(sub + ", " + A.diaEnFrase(a.fecha) + (a.hora ? " a las " + a.hora.replace(/^0/, "") : "")), larga: true,
               v: A.ui.oculto ? A.TAPA : (a.entra ? "+" : tras ? "" : "−") + A.dinero(a.importe), vc: a.entra ? "entra" : "",
               a: "bk-abre", dv: a.id }) +
      (pista ? '<p class="banco__p" data-k="p">' + esc(pista) + '</p>' : "") +
      '<div class="dos">' + P.boton(no, m.prog ? "bk-si" : "bk-no", a.id) + P.boton(si, m.prog ? "bk-prog" : falta ? "bk-abre" : "bk-si", a.id, "boton--cta") + '</div>',
      "banco", a.id).replace('data-k="', 'data-pliega data-nace="fila" data-k="');
  }

  /* El trozo del Inicio: el último, y los demás detrás de un enlace. */
  A.delBanco = function () {
    var n = E.cola.length;
    if (!n || !S.cuentasVivas().length) return "";
    return '<div data-k="banco" data-pliega data-nace="fila">' +
      P.h2("Del banco", n > 1 ? P.enlace("Ver los " + n, "ve", "delbanco") : "") + tarjeta(mira(E.cola[0], S.comercios())) + '</div>';
  };

  A.pagina("delbanco", {
    titulo: "Del banco",
    pinta: function () {
      var mapa = S.comercios(), l = S.cuentasVivas().length ? E.cola.map(function (a) { return mira(a, mapa); }) : [];
      var claros = l.filter(claro).length;
      return { d: P.cab("Del banco", P.red("ajustes", "Qué se lee", "ve", "banco")) +
        (l.length ? l.map(tarjeta).join("") : '<div style="margin-top:12px">' + P.nada("check", "Todo al día", "Cuando tu banco avise de un movimiento, te espera aquí.") + '</div>'),
        pie: claros > 1 ? P.cta("Apuntar los " + claros + " que están claros", "bk-todos") : "" };
    }
  });

  /* Se apuntan de golpe solo los que no dejan ninguna duda. */
  function claro(m) { return m.o && m.o.sabida && !m.ya && !m.prog; }

  /* ============================================================
     Los ajustes
     ============================================================ */

  function avisadas() { return Object.keys(E.apps); }

  A.pagina("banco", {
    titulo: "Avisos del banco",
    pinta: function () {
      if (!B.hay()) return P.cab("Avisos del banco") + '<div style="margin-top:12px">' +
        P.nada("bell", "Solo en el móvil", "Split lee los avisos de tu banco en Android. Desde un navegador no se puede.") + '</div>';
      var l = avisadas();
      return P.cab("Avisos del banco") +
        P.nota("Pagas, tu banco te avisa y Split te deja el gasto listo: tú solo dices que sí.") +
        P.h2("De qué apps") + P.panel(l.map(function (k) {
          var x = E.apps[k], c = S.cuentaPorId(x.cuenta) || S.cuentasVivas()[0];
          return P.fila({ icono: "wallet", t: x.nombre, s: c ? "Va a " + c.name : "", a: "bk-app", dv: k, k: k, chev: true, cls: "fila--baja" });
        }).join("") + P.fila({ icono: "plus", t: l.length ? "Añadir otra" : "Elegir mi banco", a: "bk-anade", k: "mas", cls: "fila--baja" }), "panel--0") +
        P.h2("Permiso") + P.panel(
          P.sw("Leer los avisos", E.permiso ? "Solo los de las apps de arriba" : "Se da en los ajustes de Android", E.permiso, "bk-permiso") +
          (E.permiso ? P.sw("Preguntarme al momento", "Con una notificación, sin abrir la app", E.alMomento, "bk-momento") : ""), "panel--0", "permiso") +
        (E.permiso ? "" : '<div data-k="ayuda" data-pliega>' + P.panel(
          '<div class="sw__t">¿Android no te deja?</div>' +
          '<p class="novedad__p">Si dice «Ajuste restringido», es porque Split no viene de la tienda. Intenta activarlo una vez, abre la ficha de Split, toca los tres puntos de arriba y elige «Permitir ajustes restringidos». Luego vuelve a activarlo.</p>' +
          P.enlace("Abrir la ficha de Split", "bk-ficha"), "panel--aire") + '</div>') +
        (E.cola.length ? P.panel(P.fila({ icono: "bell", t: A.cuantos(E.cola.length, "movimiento") + " por confirmar", a: "ve", dv: "delbanco", chev: true, cls: "fila--baja" }), "", "cola") : "") +
        P.nota("Los avisos de las demás apps no se miran, y nada sale de tu móvil. Si pagas con Google Wallet y también avisa tu banco, el pago sale una sola vez.");
    }
  });

  /* Las que parecen de dinero, delante. */
  var DINERO = /banc|bank|wallet|caixa|bbva|santander|\bing\b|sabadell|unicaja|imagin|revolut|n26|\bevo\b|kutxa|abanca|ibercaja|cajamar|cajasur|laboral|bizum|paypal|\bwise\b|bnext|trade ?republic|mediolanum|pibank|b100|bunq|vivid|spay|\bpay\b/i;

  A.pagina("banco-apps", {
    titulo: "Elige tu banco",
    nace: function () { return { apps: null, busca: "" }; },
    pinta: function (p, e) {
      if (!e.apps) {
        e.apps = [];
        B.instaladas().then(function (l) {
          e.apps = l.map(function (x) { return { app: x.app, nombre: x.nombre, din: DINERO.test(x.nombre + " " + x.app.replace(/[._]/g, " ")) }; })
            .sort(function (a, b) { return b.din - a.din || a.nombre.localeCompare(b.nombre, "es"); });
          A.repinta();
        }, function () { U.toast("No he podido ver tus apps"); });
      }
      var q = e.busca.trim().toLowerCase(), l = e.apps.filter(function (x) {
        return q ? x.nombre.toLowerCase().indexOf(q) >= 0 : x.din || E.apps[x.app];
      }).slice(0, 40);
      return P.cab("Elige tu banco") +
        P.panel(P.campo({ l: "Buscar entre tus apps", v: e.busca, i: "bk-busca", marca: "El nombre de tu banco" }), "panel--campo") +
        (l.length ? P.panel(l.map(function (x) {
          return P.fila({ icono: E.apps[x.app] ? "check" : "wallet", t: x.nombre, s: E.apps[x.app] ? "Ya la leo" : "", a: "bk-elige", dv: x.app, k: x.app, cls: "fila--baja" });
        }).join("")) : e.apps.length ? P.nota(q ? "No encuentro ninguna app con ese nombre." : "No he reconocido ningún banco. Búscalo por su nombre.") : "") +
        P.nota("Elige la app de tu banco y, si pagas con el móvil, también la que uses para pagar.");
    }
  });

  /* ============================================================ */

  function guarda(apps) { return B.guarda({ apps: apps }).then(function () {}, function () { U.toast("No he podido guardarlo"); }); }

  function eligeCuenta(k, x) {
    var l = S.cuentasVivas();
    var pon = function (id) {
      var apps = Object.assign({}, E.apps), nueva = !apps[k];
      apps[k] = { nombre: x.nombre, cuenta: id };
      guarda(apps);
      if (A.actual().id === "banco-apps") A.vuelve(); else A.repinta();
      U.toast(E.permiso || !nueva ? x.nombre + " va a " + S.nombreCuenta(id) : "Ahora dale permiso para leer los avisos", { duration: 4500 });
    };
    if (l.length < 2) { if (l[0]) pon(l[0].id); else U.toast("Crea antes una cuenta"); return; }
    A.elige({ titulo: "¿A qué cuenta va " + x.nombre + "?", valor: x.cuenta || "", opciones: l.map(function (c) {
      return { v: c.id, t: c.name, icono: c.icon || "wallet" };
    }).concat(E.apps[k] ? [{ v: "-", t: "Dejar de leerla", icono: "close" }] : []) }, function (id) {
      if (id !== "-") { pon(id); return; }
      var apps = Object.assign({}, E.apps);
      delete apps[k];
      guarda(apps);
      A.repinta();
      U.toast(x.nombre + ": ya no la leo");
    });
  }

  function tras(dice, deshacer) {
    var aviso = A.vigilarLimites();
    U.haptic("success");
    A.repinta();
    if (window.Widgets) window.Widgets.publicarLuego();
    U.toast(aviso || dice, { duration: 5000, actionLabel: "Deshacer", onAction: function () { deshacer(); A.vigilarLimites(); A.repinta(); } });
  }
  var LLENO = "No he podido guardarlo: el móvil no tiene sitio";

  /* La ficha de Apuntar llama aquí cuando se guarda uno retocado. */
  A.bancoHecho = function (id) { return B.quita(id); };
  A.bancoDevuelve = function (a) { return B.devuelve(a); };

  function abrir(a, desde) {
    var o = S.propuestaDelBanco(a);
    if (!o) return;
    A.abre("apuntar", { kind: o.kind, accountId: o.accountId, toAccountId: o.toAccountId, categoryId: o.sabida || o.kind !== "out" ? o.categoryId : "",
                        importe: A.importeDesde(a.importe), note: a.nota, date: a.fecha, time: a.hora, banco: a }, desde);
  }

  /* Desde la notificación: a la lista, con el suyo a la vista. */
  A.abrirBanco = function (id) {
    B.mira().then(function () {
      A.ve("inicio");
      A.repinta();
      var a = deId(id);
      if (a) {
        if (E.cola.length > 1) A.abre("delbanco", {});
        var m = mira(a);
        if (!m.ya && !m.prog) abrir(a);
      }
    });
  };

  function wire() {
    A.accion("bk-abre", function (id, n) { var a = deId(id); if (a) abrir(a, n.closest(".panel")); });
    A.accion("bk-no", function (id) {
      var a = deId(id);
      if (!a) return;
      B.quita(id);
      tras("Descartado", function () { B.devuelve(a); });
    });
    A.accion("bk-si", function (id) {
      var a = deId(id), t = a && S.apuntarDelBanco(a);
      if (!a) return;
      if (!t) { U.toast(LLENO, { duration: 5000 }); return; }
      B.quita(id);
      tras(t.note + ", " + A.dinero(t.amount), function () { S.deleteTx(t.id); B.devuelve(a); });
    });
    A.accion("bk-prog", function (id) {
      var a = deId(id), p = a && S.programadoDe(a), h = p && S.hacerTurno(p.q, a.importe);
      if (!h) { A.repinta(); return; }
      B.quita(id);
      A.sincronizarAvisos();
      tras(p.nota + ", " + A.dinero(a.importe), function () { h.deshacer(); B.devuelve(a); A.sincronizarAvisos(); });
    });
    A.accion("bk-todos", function () {
      var mapa = S.comercios(), hechos = [];
      E.cola.map(function (a) { return mira(a, mapa); }).filter(claro).forEach(function (m) {
        /* Se mira otra vez: el de antes puede haber gastado su programado. */
        var t = S.apuntarDelBanco(m.a, mapa);
        if (t) { hechos.push({ a: m.a, t: t }); B.quita(m.a.id); }
      });
      if (!hechos.length) { U.toast(LLENO, { duration: 5000 }); return; }
      tras("Apuntados " + hechos.length, function () { hechos.reverse().forEach(function (x) { S.deleteTx(x.t.id); B.devuelve(x.a); }); });
    });

    A.accion("bk-app", function (k) { eligeCuenta(k, E.apps[k]); });
    A.accion("bk-elige", function (k) {
      var x = A.actual().e.apps.find(function (y) { return y.app === k; });
      eligeCuenta(k, E.apps[k] || { nombre: x.nombre });
    });
    A.entrada("bk-busca", function (v) { A.actual().e.busca = v; A.repinta(); });
    /* Antes de ver tus apps o de pedir el permiso, se dice para qué es y se pide
       el sí. Una vez dado no se vuelve a preguntar. */
    A.accion("bk-anade", function () { conPermiso(function () { A.abre("banco-apps", {}); }); });
    A.accion("bk-permiso", function () {
      if (E.permiso) { alPermiso(); return; }
      conPermiso(function () { if (avisadas().length) alPermiso(); else A.abre("banco-apps", {}); });
    });
    function conPermiso(sigue) {
      if (S.ajuste("bancoVale")) { sigue(); return; }
      A.pregunta({ titulo: "Leer los avisos de tu banco", si: "Aceptar", no: "Ahora no",
        texto: "Para apuntar tus pagos, Split lee las notificaciones de las apps que elijas, también con la app cerrada: el importe, el sitio y la hora. " +
          "Antes verás la lista de apps de tu móvil para elegir cuáles. Ni los avisos ni la lista salen de tu móvil, y puedes quitarlo cuando quieras." },
        function () { S.setAjuste("bancoVale", true); sigue(); });
    }
    function alPermiso() {
      B.pedirPermiso().then(function () {}, function () { U.toast("Búscalo en los ajustes de Android, en «Acceso a notificaciones»", { duration: 6000 }); });
    }
    A.accion("bk-ficha", function () { B.ficha().then(function () {}, function () {}); });
    A.accion("bk-momento", function () { B.guarda({ alMomento: !E.alMomento }); U.haptic("light"); A.repinta(); if (E.alMomento) A.sincronizarAvisos({ pedir: true }); });
  }

  A.wire(wire);
})();
