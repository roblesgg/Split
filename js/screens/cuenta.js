/* ============================================================
   split — pantalla: una cuenta por dentro

   Arriba las tarjetas, una por cuenta: deslizar cambia de cuenta. Debajo
   los cuatro botones de siempre y, a partir de ahí, el panel: módulos que
   cada cuenta tiene a su manera y en el orden que quieras.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, $$ = A.$$, esc = A.esc, ui = A.ui;

  function con(a) { return a.compartida ? S.Compartir.conQuien(a, (S.Compartir.libro().yo || {}).uid) || "Compartida" : ""; }

  function naipe(a, activa) {
    var saldo = A.ui.oculto ? "••••••" : S.money(S.accountBalance(a.id));
    var aparte = S.reservadoDe(a.id);
    var obj = S.estadoDeObjetivo(a.id, S.cicloEnCurso());
    return '<button type="button" class="naipe tarjeta tono-' + (a.color || 1) + '" data-a="naipe" ' +
        'data-v="' + esc(a.id) + '" data-k="' + esc(a.id) + '" data-activa="' + activa + '" ' +
        'aria-label="' + esc(a.name) + '">' +
      '<span class="naipe__a"><span>' + P.ico(a.icon || "wallet", 22) + '<b>' + esc(a.name) + '</b></span>' +
        '<span>' + (a.compartida ? P.ico("gente", 17) + " " : "") + esc(con(a) || a.type) + '</span></span>' +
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

  /* ---------- el panel de módulos ---------- */

  function modulos(id) {
    var ctx = { accId: id, key: S.cicloEnCurso(), cuenta: S.cuentaPorId(id) };
    return S.panelDe(id).map(function (m) {
      var html = A.pintarModulo(m, ctx);
      /* Lo que no tiene nada que enseñar no ocupa sitio: seis huecos
         vacíos hacen que una app parezca rota. */
      return html ? '<div class="modulo" data-k="m-' + esc(m) + '">' + html + '</div>' : "";
    }).join("");
  }

  /* Colocando se ven todos, también los vacíos: si no, no habría forma de
     moverlos ni de quitarlos. */
  function colocando(id) {
    return P.nota("Arrastra por las tres rayas, o usa las flechas. Cada cuenta tiene los suyos.") +
      '<div id="colocarLista" data-cuenta="' + esc(id) + '">' +
      S.panelDe(id).filter(function (m) { return A.moduloSeColoca(m, id); }).map(function (m) {
        return '<div class="colocar cristal" data-k="c-' + esc(m) + '" data-modulo="' + esc(m) +
            '" data-pliega><div class="colocar__asa">' +
          '<span class="colocar__grip" data-arrastrar aria-hidden="true"><i></i><i></i><i></i></span>' +
          '<span class="colocar__n">' + esc(A.moduloNombre(m)) + '</span>' +
          '<button type="button" class="red" data-a="modulo-sube" data-v="' + esc(m) +
            '" aria-label="Subir">' + P.ico("chevUp", 19) + '</button>' +
          '<button type="button" class="red" data-a="modulo-baja" data-v="' + esc(m) +
            '" aria-label="Bajar">' + P.ico("chevDown", 19) + '</button>' +
          '<button type="button" class="red" data-a="modulo-quita" data-v="' + esc(m) +
            '" aria-label="Quitar">' + P.ico("close", 18) + '</button>' +
        '</div></div>';
      }).join("") + '</div>' +
      '<div class="dos" style="margin-top:14px" data-k="pie">' +
        P.boton("Añadir módulo", "modulos", "", "cristal", "plus") +
        P.boton("Listo", "colocar", "", "boton--cta") + '</div>' +
      (S.panelTocado(id) ? P.enlace("Volver a como estaba", "modulos-fabrica", "", "enlace--ancho") : "");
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
        (ui.panelOrdenando
          ? '<div data-k="colocando">' + colocando(a.id) + '</div>'
          : '<div class="modulos modulos--dos" data-k="panel">' + modulos(a.id) + '</div>' +
            '<div class="modulos-pie" data-k="modpie">' +
              P.boton("Añadir módulo", "modulos", "", "cristal boton--b", "plus") +
              P.boton("Colocar", "colocar", "", "cristal boton--b", "ajustes") + '</div>');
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
      if (ui.panelOrdenando) A.arrastrarModulos($("#colocarLista", sec), p.id);
    },

    atras: function () {
      if (!ui.panelOrdenando) return false;
      ui.panelOrdenando = false;
      A.repinta();
      return true;
    },
    muere: function () { ui.panelOrdenando = false; }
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

    A.accion("colocar", function () {
      ui.panelOrdenando = !ui.panelOrdenando;
      U.haptic("light");
      A.repinta();
    });
    A.accion("modulo-quita", function (m) { S.quitarBloque(deAqui(), m); U.haptic("light"); A.repinta(); });
    A.accion("modulo-sube", function (m) { S.moverBloque(deAqui(), m, -1); U.haptic("light"); A.repinta(); });
    A.accion("modulo-baja", function (m) { S.moverBloque(deAqui(), m, 1); U.haptic("light"); A.repinta(); });
    A.accion("modulos-fabrica", function () {
      var id = deAqui();
      A.pregunta({ titulo: "¿Volver a como estaba?",
                   texto: "Los módulos de esta cuenta vuelven a su orden de fábrica. No se borra ningún dato.",
                   si: "Volver" }, function () { S.resetPanel(id); A.repinta(); });
    });
    A.accion("modulos", function () { A.elegirModulo(deAqui()); });
  }

  A.wire(wire);
})();
