/* ============================================================
   split — la guía del primer día

   Cinco pasos y nada obligatorio. Primero, dónde acaban los datos, que es
   lo que importa saber antes de escribir cuánto ganas. Luego dónde tienes
   el dinero, de dónde te entra y cuándo empieza tu mes. Lo demás —las
   categorías, los límites— se pone sobre la marcha.

   Nada se guarda hasta el último botón: se puede ir y volver sin dejar
   cuentas a medias, y «Saltar» de verdad no toca nada.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, esc = A.esc;

  var PASOS = ["datos", "cuentas", "cobros", "mes", "listo"];
  var SEMANA = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  var g = null;   /* la guía abierta: { nodo, i, cuentas, cobros, nuevo, corte } */

  function abrirGuia() {
    if (g) return;
    A.cierraHojas();
    g = { i: 0, nuevo: null, corte: S.diaDeCorte() > 1 ? S.diaDeCorte() : null, cobros: [],
      /* Las que ya existen se renombran y se ajustan, no se borran. */
      cuentas: S.cuentasVivas().map(function (a) { return { id: a.id, name: a.name, saldo: A.importeDesde(a.opening), antes: a.opening }; }) };
    g.nodo = U.el("div", { "class": "guia", role: "dialog", "aria-modal": "true", "aria-label": "Bienvenida" }, '<div class="guia__d"></div>');
    $("#capas").appendChild(g.nodo);
    A.anima(g.nodo, [{ opacity: 0 }, { opacity: 1 }], 300);
    pinta();
  }

  function cierraGuia() {
    var n = g.nodo;
    g = null;
    n.style.pointerEvents = "none";
    var a = A.anima(n, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-30px)" }], 340);
    var fin = function () { if (n.parentNode) n.parentNode.removeChild(n); };
    if (a) { n.style.opacity = "0"; a.onfinish = a.oncancel = fin; } else fin();
  }

  /* ---------- los pasos ---------- */

  function renglon(icono, t, s) { return P.fila({ icono: icono, t: t, s: s, larga: true }); }

  function datos() {
    return ["Tu dinero, en " + (window.Web.hay ? window.Web.aqui() : "tu móvil"), "Todo lo que apuntes se queda aquí dentro. No hay cuenta que crear ni nube.",
      P.panel(renglon("lock", "Sin registro", "Ni correo ni contraseña") + renglon("avion", "Sin conexión", "Funciona entera en modo avión") +
        renglon("copia", "La copia la guardas tú", "Desde Ajustes, donde quieras"))];
  }

  function cuentas() {
    return ["¿Dónde tienes el dinero?", "Una por cada sitio: el banco, la cartera, la hucha. Si no sabes cuánto hay, déjalo y lo corriges luego.",
      g.cuentas.map(function (c, i) {
        return '<div data-k="c' + i + '" data-nace="abre">' + P.panel('<div class="campos-2">' +
          P.campo({ l: "Nombre", v: c.name, i: "gu-cuenta-" + i, marca: "Ej. banco", max: 28 }) +
          P.campoImporte("Hay ahora, €", c.saldo, "gu-saldo", String(i)) + '</div>', "panel--campo") + '</div>';
      }).join("") + P.enlace("Añadir otra cuenta", "gu-cuenta-mas")];
  }

  function dice(t) {
    var cada = t.freq === "semanal" ? "cada " + ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"][t.weekday] : "el " + t.day + " de cada mes" + (t.pagas === 14 ? ", 14 pagas" : "");
    return (t.modo === "hora" ? S.money(A.valorImporte(t.tarifa)) + " la hora, " : t.modo === "varia" ? "Cambia cada vez, "
      : S.money(A.valorImporte(t.importe)) + ", ") + cada;
  }

  function cobros() {
    var t = g.nuevo;
    return ["¿De dónde te entra?", "Tu nómina, unas clases, lo que sea. Si prefieres dejarlo para luego, sigue adelante.",
      (g.cobros.length ? P.panel(g.cobros.map(function (x, i) {
        return '<div style="display:flex;align-items:center" data-k="t' + i + '" data-nace="fila">' + P.fila({ icono: "briefcase", t: x.nombre, s: A.mayus(dice(x)) }) +
          P.red("close", "Quitar " + x.nombre, "gu-cobro-quita", String(i)).replace(" cristal", "") + '</div>';
      }).join(""), "", "puestos") : "") +
      (t ? '<div data-k="nuevo" data-nace="abre" data-pliega><div>' +
          P.panel(P.campo({ l: "Nombre", v: t.nombre, i: "gu-cobro-nombre", marca: "Ej. nómina", max: 28 }) +
            (t.modo === "varia" ? "" : P.campoImporte(t.modo === "hora" ? "Te pagan la hora a, €" : "Cobras, €", t.modo === "hora" ? t.tarifa : t.importe, "gu-cobro-importe")), "panel--campo") +
          P.seg([["fijo", "Siempre igual"], ["hora", "Por horas"], ["varia", "Cambia"]], t.modo, "gu-cobro-modo", "modo") +
          P.seg([["mensual", "Cada mes"], ["semanal", "Cada semana"]], t.freq, "gu-cobro-freq", "freq", "seg--0") +
          (t.freq === "semanal"
            ? '<div data-k="sem" class="fichas" style="padding-top:10px">' + P.fichas(SEMANA.map(function (d, i) { return { t: d, v: String(i), on: t.weekday === i }; }), "gu-cobro-sem") + '</div>'
            : P.panel(P.desplegables([{ k: "dia", l: "Día del mes", v: String(t.day), toca: "gu-cobro-dia" },
                { k: "pag", l: "Pagas al año", v: String(t.pagas), toca: "gu-cobro-pagas" }], null), "", "men")) +
          (g.cuentas.length > 1 ? '<div data-k="cta" class="fichas" style="padding-top:10px">' + P.fichas(g.cuentas.map(function (c, i) {
            return { t: c.name || "Cuenta " + (i + 1), v: String(i), on: t.cuenta === i };
          }), "gu-cobro-cta") + '</div>' : "") +
          (t.modo === "fijo" ? "" : P.nota("El día que toque te avisa y te pregunta " + (t.modo === "hora" ? "cuántas horas has echado." : "cuánto ha sido."))) +
          '<div style="margin-top:12px">' + P.boton("Añadir", "gu-cobro-ok", "", "cristal").replace('class="boton', 'style="width:100%" class="boton') + '</div></div></div>'
        : P.enlace(g.cobros.length ? "Añadir otro" : "Añadir un cobro", "gu-cobro-mas"))];
  }

  /* Para casi todo el mundo el mes empieza el día que cobra: si lo ha
     dicho, se propone en vez de preguntar a secas. */
  function diaDeCobro() {
    var t = g.cobros.filter(function (x) { return x.freq === "mensual" && x.day > 1 && x.day <= S.CICLO_DIA_MAX; })[0];
    return t ? t.day : 1;
  }
  function corte() { return g.corte || diaDeCobro(); }

  function mes() {
    var l = [];
    for (var i = 1; i <= S.CICLO_DIA_MAX; i++) l.push(i);
    return ["¿Cuándo empieza tu mes?", "Si cobras el 25, tu mes de verdad va del 25 al 24, y lo gastado se cuenta así.",
      P.panel('<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;padding:8px 0">' + l.map(function (n) {
        return '<button type="button" class="dia" data-a="gu-corte" data-v="' + n + '" aria-pressed="' + (n === corte()) + '">' + n + '</button>';
      }).join("") + '</div>') + P.nota("Empezará el día " + corte() + ". Se cambia cuando quieras en Ajustes.")];
  }

  function listo() {
    return ["Todo listo", "Lo demás se pone sobre la marcha, y todo se puede cambiar.",
      P.panel(renglon("plus", "Apunta un gasto", window.Web.hay ? (A.teclas() ? "Con el botón Apuntar o la tecla N" : "Con el botón +") : "Con el botón + o desde el widget del móvil") +
        renglon("lim", "Ponte un límite", "Te aviso al 85 % y si te pasas") +
        renglon("rep", "Programa tus recibos", "Se apuntan solos el día que toca") +
        renglon("eye", "Oculta tus cifras", "Toca el ojo y se quedan tapadas"))];
  }

  function pinta() {
    if (!g) return;
    var id = PASOS[g.i], x = { datos: datos, cuentas: cuentas, cobros: cobros, mes: mes, listo: listo }[id]();
    A.pinta(g.nodo.firstChild,
      '<div data-k="cab" style="display:flex;align-items:center;min-height:52px"><div class="guia__puntos" aria-label="Paso ' + (g.i + 1) + ' de 5">' +
        PASOS.map(function (n, i) { return '<i data-on="' + (i === g.i) + '"></i>'; }).join("") + '</div>' +
        (g.i < PASOS.length - 1 ? P.enlace("Saltar", "gu-salta") : "") + '</div>' +
      '<div data-k="paso-' + id + '" class="cae">' + (g.i ? "" : '<div style="margin:26px 6px 0">' + P.marca(88) + '</div>') + '<h1>' + esc(x[0]) + '</h1><p class="guia__p">' + esc(x[1]) + '</p>' + x[2] + '</div>' +
      '<div data-k="pie" class="guia__pie">' + (g.i ? P.red("back", "Atrás", "gu-atras") : "") +
        P.cta(g.i === 0 ? "Empezar" : g.i === PASOS.length - 1 ? "Listo" : "Seguir", "gu-sigue") + '</div>');
  }

  function pasa(n) {
    g.i = n;
    pinta();
    g.nodo.scrollTop = 0;
    A.anima(A.$('[data-k^="paso-"]', g.nodo), [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], 380);
    U.haptic("light");
  }

  /* Un cobro a medio escribir se guarda al pasar de paso: haberlo
     rellenado y perderlo por no tocar «Añadir» da mucha rabia. */
  function guardaCobro(callado) {
    var t = g.nuevo;
    if (!t) return true;
    var v = t.modo === "varia" || A.valorImporte(t.modo === "hora" ? t.tarifa : t.importe) > 0;
    if (!t.nombre.trim() && !t.importe && !t.tarifa) { g.nuevo = null; return true; }
    if (!t.nombre.trim() || !v) {
      if (!callado || t.nombre.trim() || v) U.toast(!t.nombre.trim() ? "Ponle un nombre" : "Falta cuánto cobras");
      return false;
    }
    t.nombre = t.nombre.trim();
    g.cobros.push(t);
    g.nuevo = null;
    return true;
  }

  /* Aquí es donde por fin se escribe algo. */
  function termina() {
    S.setDiaDeCorte(corte());
    var ids = g.cuentas.map(function (c) {
      var n = c.name.trim(), o = A.valorImporte(c.saldo);
      if (c.id) {
        var x = n ? { name: n } : {};
        /* Un saldo negativo no se puede teclear aquí: si no se ha tocado,
           se queda como estaba. */
        if (c.tocado) x.opening = o;
        S.updateAccount(c.id, x);
        return c.id;
      }
      return n ? S.addAccount({ name: n, opening: o, color: S.state.accounts.length * 5 % S.CAT_COLORS + 1 }).id : null;
    });
    var primera = ids.filter(Boolean)[0] || S.state.accounts[0].id;
    g.cobros.forEach(function (t) {
      var abierto = t.modo !== "fijo";
      S.addRecurring({ kind: "in", note: t.nombre, amount: t.modo === "fijo" ? A.valorImporte(t.importe) : 0,
        categoryId: "nomina", accountId: ids[t.cuenta] || primera, freq: t.freq, day: t.day, weekdays: [t.weekday],
        pagas: t.freq === "mensual" ? t.pagas : 12, importeAbierto: abierto, tarifa: t.modo === "hora" ? A.valorImporte(t.tarifa) : null,
        confirmar: abierto, avisar: abierto, hora: S.ajuste("hora"), yaHecho: true });
    });
    var n = g.cobros.length;
    cierraGuia();
    A.ve("inicio");
    A.repinta();
    if (n) A.sincronizarAvisos({ pedir: true });
    U.haptic("success");
  }

  function wire() {
    var y = function (o) { Object.keys(o).forEach(function (k) { g.nuevo[k] = o[k]; }); U.haptic("light"); pinta(); };
    A.accion("gu-sigue", function () {
      if (PASOS[g.i] === "cobros" && !guardaCobro(true)) return;
      if (g.i === PASOS.length - 1) termina(); else pasa(g.i + 1);
    });
    A.accion("gu-atras", function () { pasa(g.i - 1); });
    A.accion("gu-salta", cierraGuia);
    for (var i = 0; i < 12; i++) (function (k) { A.entrada("gu-cuenta-" + k, function (v) { g.cuentas[k].name = v; }); })(i);
    A.accion("gu-saldo", function (k) {
      A.pideImporte({ titulo: "Cuánto hay ahora", valor: g.cuentas[k].saldo }, function (t) { g.cuentas[k].saldo = t; g.cuentas[k].tocado = true; pinta(); });
    });
    A.accion("gu-cuenta-mas", function () { if (g.cuentas.length < 12) g.cuentas.push({ name: "", saldo: "" }); pinta(); });
    A.accion("gu-cobro-mas", function () {
      g.nuevo = { nombre: "", modo: "fijo", importe: "", tarifa: "", freq: "mensual", pagas: 12, day: 1, weekday: 0, cuenta: 0 };
      pinta();
    });
    A.accion("gu-cobro-quita", function (k) { g.cobros.splice(+k, 1); pinta(); });
    A.entrada("gu-cobro-nombre", function (v) { g.nuevo.nombre = v; });
    A.accion("gu-cobro-importe", function () {
      var k = g.nuevo.modo === "hora" ? "tarifa" : "importe";
      A.pideImporte({ titulo: k === "tarifa" ? "Te pagan la hora a" : "Cuánto cobras", valor: g.nuevo[k] }, function (t) { g.nuevo[k] = t; pinta(); });
    });
    A.accion("gu-cobro-modo", function (v) { y({ modo: v }); });
    A.accion("gu-cobro-freq", function (v) { y({ freq: v }); });
    A.accion("gu-cobro-sem", function (v) { y({ weekday: +v }); });
    A.accion("gu-cobro-cta", function (v) { y({ cuenta: +v }); });
    A.accion("gu-cobro-pagas", function () { y({ pagas: g.nuevo.pagas === 14 ? 12 : 14 }); });
    A.accion("gu-cobro-dia", function () {
      var l = [];
      for (var i = 1; i <= 28; i++) l.push({ v: i, t: "Día " + i });
      A.elige({ titulo: "¿Qué día cobras?", valor: g.nuevo.day, opciones: l }, function (v) { y({ day: +v }); });
    });
    A.accion("gu-cobro-ok", function () { if (guardaCobro(false)) { U.haptic("success"); pinta(); } });
    A.accion("gu-corte", function (n) { g.corte = +n; U.haptic("light"); pinta(); });
  }

  A.abrirGuia = abrirGuia;
  A.guiaAtras = function () {
    if (!g) return false;
    if (g.i) pasa(g.i - 1); else cierraGuia();
    return true;
  };
  A.wire(wire);
})();
