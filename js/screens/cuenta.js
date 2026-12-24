/* ============================================================
   split — pantalla: una cuenta por dentro

   Arriba las tarjetas, una por cuenta: deslizar cambia de cuenta. Debajo
   los cuatro botones de siempre y tres vistas: qué ha pasado, cuánto
   queda y cómo va. Ya viene ordenada: no hay nada que montar.

   Antes era un panel de módulos que cada uno ponía y colocaba. Eran
   quince, varios casi iguales, y dejaban el trabajo a quien la usa. Lo
   que cada uno tuviera puesto sigue guardado (js/data/paneles.js), pero
   ya no se mira.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, $$ = A.$$, esc = A.esc, ui = A.ui;

  function con(a) { var n = a.compartida && S.Compartir.conQuien(a, (S.Compartir.libro().yo || {}).uid);
    return n ? "Con " + n : a.compartida ? "Compartida" : ""; }

  function naipe(a, activa) {
    var saldo = A.ui.oculto ? "••••••" : S.money(S.accountBalance(a.id));
    var aparte = S.reservadoDe(a.id);
    var obj = S.estadoDeObjetivo(a.id, S.cicloEnCurso());
    return '<button type="button" class="naipe tarjeta tono-' + (a.color || 1) + '" data-a="naipe" ' +
        'data-v="' + esc(a.id) + '" data-k="' + esc(a.id) + '" data-activa="' + activa + '" ' +
        'aria-label="' + esc(a.name) + '">' +
      '<span class="naipe__a"><span>' + P.ico(a.icon || "wallet", 22) + '<b>' + esc(a.name) + '</b></span>' +
        '<span>' + esc(con(a) || a.type) + '</span></span>' +
      '<span><span class="naipe__n" data-c style="--n:' + saldo.length + ';display:block">' +
          esc(saldo) + '</span>' +
        (obj
          ? '<span class="naipe__p" style="display:block">' +
              (obj.nivel === "pasado" ? "Te has pasado " + esc(A.justo(-obj.queda))
                                      : "Quedan " + esc(A.justo(obj.queda))) +
              " de " + esc(A.justo(obj.limite)) + '</span>' + P.raya(obj.pct)
          : aparte > 0
            ? '<span class="naipe__p" style="display:block">Libres ' +
                esc(A.justo(S.accountBalance(a.id) - aparte)) + ', apartados ' +
                esc(A.justo(aparte)) + '</span>'
            : "") +
      '</span></button>';
  }

  function accion(icono, texto, a, v, cta) {
    return '<button type="button" class="accion"' + P.a(a, v) + '>' +
      '<span class="accion__r ' + (cta ? "accion__r--cta" : "cristal") + '">' + P.ico(icono, 25) +
      '</span>' + texto + '</button>';
  }

  /* ---------- las tres vistas ---------- */

  var VISTAS = [["movs", "Movimientos"], ["lim", "Límites"], ["res", "Resumen"]];
  var PIEZAS = { movs: ["proximos", "recientes"], lim: ["limites", "apartados"], res: ["kpis", "categorias", "evolucion"] };

  function vista(v, a) {
    var ctx = { accId: a.id, key: S.cicloEnCurso(), cuenta: a };
    var html = PIEZAS[v].map(function (m) {
      var x = A.pintarModulo(m, ctx);
      return x ? '<div class="modulo" data-k="m-' + m + '">' + x + '</div>' : "";
    }).join("");
    if (v === "lim") {
      html = (html || '<div class="modulo" data-k="m-nada">' + P.nada("lim", a.limite ? "Solo el tope de la cuenta" : "Sin límites en esta cuenta",
                "Limita lo que gastas en algo o separa dinero. Avisa, nunca bloquea.") + '</div>') +
        '<div class="modulos-pie" data-k="modpie">' + P.boton("Añadir", "cuenta-pon", a.id, "cristal boton--b", "plus") + '</div>';
    }
    return '<div class="modulos" data-k="v-' + v + '">' + html + '</div>';
  }

  A.pagina("cuenta", {
    barra: true, ancha: true, titulo: "Cuenta",

    pinta: function (p) {
      var a = S.cuentaPorId(p.id);
      if (!a) return null;
      var cuentas = S.cuentasVivas();
      if (cuentas.indexOf(a) < 0) cuentas = cuentas.concat([a]);

      return P.cab(a.name, P.ojo() + (window.Comp.hay() ? P.red("gente", "Compartir", "ve-compartir", a.id) : "") + P.red("lapiz", "Editar cuenta", "cuenta-edita", a.id)) +
        '<div class="naipes" id="naipes" data-k="naipes">' +
          cuentas.map(function (c) { return naipe(c, c.id === a.id); }).join("") +
          '<button type="button" class="naipe naipe--nueva cristal" data-a="cuenta-nueva" ' +
            'data-k="nueva" data-activa="true">' + P.ico("plus", 28, 2.2) + 'Otra cuenta</button>' +
        '</div>' +
        '<div class="acciones" data-k="acciones" style="margin-top:0">' +
          accion("up", "Gasto", "apunta-out", a.id, true) +
          accion("down", "Ingreso", "apunta-in", a.id) +
          accion("swap", "Traspaso", "apunta-transfer", a.id) +
          accion("bal", "Corregir", "corregir", a.id) +
        '</div>' +
        /* En un ordenador caben las tres a la vez. */
        (A.pc()
          ? '<div class="cuenta__dos" data-k="todo"><div data-k="izq">' + vista("movs", a) + '</div>' +
            '<div data-k="der">' + vista("lim", a) + vista("res", a) + '</div></div>'
          : P.seg(VISTAS, ui.vistaCuenta, "cuenta-ve", "ve") + vista(ui.vistaCuenta, a));
    },

    tras: function (sec, p, e) {
      A.graficos(sec);
      var n = $("#naipes", sec);
      if (!n) return;
      if (e.centrada !== p.id) {
        var c = $('[data-k="' + p.id + '"]', n);
        if (c) n.scrollTo({ left: c.offsetLeft - (n.clientWidth - c.offsetWidth) / 2,
                            behavior: e.centrada && !A.quieto() ? "smooth" : "auto" });
        e.centrada = p.id;
      }
      if (!e.oye) {
        e.oye = true;
        var reloj = null;
        /* Deslizar cambia de cuenta, pero cuando el carril se para:
           repintar en cada píxel dejaría el móvil de rodillas. */
        n.addEventListener("scroll", function () {
          clearTimeout(reloj);
          reloj = setTimeout(function () {
            var medio = n.scrollLeft + n.clientWidth / 2, mejor = null, d = 1e9;
            $$('[data-a="naipe"]', n).forEach(function (x) {
              var l = Math.abs(x.offsetLeft + x.offsetWidth / 2 - medio);
              if (l < d) { d = l; mejor = x; }
            });
            var fin = n.scrollLeft + n.clientWidth >= n.scrollWidth - 4 && d > 120;
            if (!mejor || fin || mejor.getAttribute("data-v") === p.id) return;
            p.id = e.centrada = mejor.getAttribute("data-v");
            S.setCuentaDelPanel(p.id);
            U.haptic("light");
            A.repinta();
          }, 130);
        }, { passive: true });
      }
    },
    muere: function () { ui.vistaCuenta = "movs"; }
  });

  function wire() {
    var deAqui = function () { return A.actual().p.id; };

    A.accion("naipe", function (id) {
      if (id === deAqui()) { A.abre("cuentaForm", { id: id }); return; }
      A.actual().p.id = id;
      S.setCuentaDelPanel(id);
      A.repinta();
    });
    A.accion("cuenta-edita", function (id, n) { A.abre("cuentaForm", { id: id }, n); });
    A.accion("cuenta-nueva", function (v, n) { A.abre("cuentaForm", {}, n); });
    ["out", "in", "transfer"].forEach(function (k) {
      A.accion("apunta-" + k, function (id) { A.openAdd(k, null, { accountId: id || null }); });
    });
    A.accion("corregir", function (id, n) { A.abre("corregir", { id: id }, n); });

    A.accion("cuenta-ve", function (v) { ui.vistaCuenta = v; U.haptic("light"); A.repinta(); });
    A.accion("cuenta-pon", function (id) {
      var a = S.cuentaPorId(id);
      A.elige({ titulo: "¿Qué quieres añadir?", opciones: [
        { v: "limite", t: "Un límite", s: "Cuánto gastar en algo: comida, ocio, gasolina" },
        { v: "apartado", t: "Un apartado", s: "Dinero reservado para algo, sin sacarlo de la cuenta" }
      ].concat(a && a.limite ? [] : [{ v: "tope", t: "Un tope para la cuenta", s: "Cuánto puede salir de aquí al " + A.periodo() }]) }, function (v) {
        if (v === "limite") A.abre("limite", { cuenta: id });
        else if (v === "apartado") A.abre("apartado", { cuenta: id });
        else {
          var txt = "";
          A.pideImporte({ titulo: "Tope de gasto al " + A.periodo(), pista: "Avisa, nunca bloquea", alCerrar: function () {
            if (!A.valorImporte(txt)) return;
            S.updateAccount(id, { limite: A.valorImporte(txt) });
            U.haptic("success");
            A.repinta();
          } }, function (t) { txt = t; });
        }
      });
    });
  }

  A.wire(wire);
})();
