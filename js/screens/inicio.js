/* ============================================================
   split — pantalla: Inicio

   Todo tu dinero, cuenta a cuenta, y las dos cosas que se quieren saber
   sin entrar en ninguna parte: qué límite aprieta más y qué toca pagar.
   Debajo, lo último. En una tablet lo mismo se reparte en columnas y
   caben además todos los límites y lo que viene.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, esc = A.esc, ui = A.ui, Up = A.Up;

  /* ---------- las cuentas ---------- */

  function filaDeCuenta(a) {
    var obj = S.estadoDeObjetivo(a.id, S.cicloEnCurso());
    var sub = obj
      ? (obj.nivel === "pasado" ? "Te has pasado " + A.justo(-obj.queda) + " de tu tope"
                                : "Quedan " + A.justo(obj.queda) + " de tu tope")
      : a.type;
    return P.fila({ icono: a.icon || "wallet", t: a.name, s: sub, k: a.id,
                    v: A.dinero(S.accountBalance(a.id)), vcls: "fila__v--g",
                    a: "cuenta", dv: a.id });
  }

  /* ---------- los dos azulejos ---------- */

  function azulejo(o) {
    return '<div class="azulejo cristal pulsa" role="button" tabindex="0"' + P.a(o.a, o.v) +
        ' data-k="' + o.k + '">' +
      '<div class="azulejo__l"><span>' + esc(o.l) + '</span>' + (o.l2 ? '<span>' + esc(o.l2) + '</span>' : "") + '</div>' +
      '<div class="azulejo__n" data-c' + (o.malo ? ' style="color:var(--rojo)"' : "") + '>' +
        esc(o.n) + '</div>' + (o.pie || "") + '</div>';
  }

  function azulejoLimite() {
    var l = S.limiteMasApurado(S.cicloEnCurso());
    if (!l) {
      return azulejo({ k: "lim", l: "Límites", n: "Ninguno", a: "limite-nuevo",
                       pie: '<div class="azulejo__e">Crear uno</div>' });
    }
    var mal = l.nivel === "pasado";
    return azulejo({ k: "lim", l: l.name, malo: mal,
                     n: A.justo(Math.abs(l.queda)), a: "raiz", v: "limites",
                     pie: '<div class="azulejo__q"><span>' + (mal ? "de más" : "quedan") + '</span>' + P.raya(l.pct, l.nivel) + '</div>' });
  }

  /* Lo que está esperando respuesta va por delante de lo que vendrá. */
  function azulejoTurno() {
    var cola = S.pendientesDeHoy();
    var t = null, verbo = "Confirmar", accion = "aviso-pendiente", v = "";
    if (cola.length) {
      t = S.turnoDe({ pendiente: cola[0].id });
      v = cola[0].id;
    } else {
      var prox = S.upcomingRecurring(1)[0];
      if (prox) {
        t = S.turnoDe({ rec: prox.r.id });
        v = prox.r.id;
        accion = "turno-ya";
        if (!prox.r.confirmar && !S.esAbierto(prox.r)) {
          verbo = prox.r.kind === "in" ? "Ya lo he cobrado" : "Ya está hecho";
        }
      }
    }
    if (!t) {
      return azulejo({ k: "tur", l: "Programados", n: "Ninguno", a: "programado-nuevo",
                       pie: '<div class="azulejo__e">Añadir uno</div>' });
    }
    var aprox = cola.length || verbo === "Confirmar";
    var media = S.importeEsperado(t);
    return azulejo({
      k: "tur",
      l: t.note, l2: ", " + (cola.length > 1 ? "y " + (cola.length - 1) + " más" : A.diaEnFrase(t.date).replace(/^el /, "")),
      n: media > 0 ? (aprox && !ui.oculto ? "~" : "") + A.justo(media) : "¿Cuánto?",
      a: "raiz", v: "programados",
      pie: '<button type="button" class="azulejo__e" data-a="' + accion + '" data-v="' + esc(v) +
           '">' + verbo + '</button>'
    });
  }

  /* ---------- hay una versión nueva ---------- */

  function novedad() {
    if (!ui.update) return "";
    var b = ui.bajando;
    return P.panel(
      '<div class="sw__t">Hay una versión nueva de Split</div>' +
      '<p class="novedad__p">La ' + esc(ui.update.version) + '. Tú tienes la ' + esc(Up.VERSION) +
        '. Tus datos se quedan como están.</p>' +
      (b != null
        ? P.raya(Math.max(3, b)) + '<p class="novedad__p" data-c>' +
            (b >= 100 ? "Abriendo el instalador" : "Descargando, " + b + " %") + '</p>'
        : '<div class="dos">' + P.boton("Ahora no", "novedad-luego") +
            P.boton("Actualizar", "novedad-ya", "", "boton--cta") + '</div>') +
      /* Un enlace de verdad: si la descarga se atragantara, tocarlo
         siempre acaba en el navegador del móvil. */
      '<a class="enlace" style="min-height:44px" target="_blank" rel="noopener" href="' +
        esc(ui.update.page || ui.update.url) + '">Bajarla desde el navegador</a>',
      "panel--aire novedad", "novedad");
  }

  /* ---------- las metas ---------- */

  function filaDeMeta(g) {
    var ratio = g.target > 0 ? g.saved / g.target : 0;
    var falta = Math.max(0, g.target - g.saved);
    var meses = g.monthly > 0 ? Math.ceil(falta / g.monthly) : 0;
    return '<div class="desp" data-k="' + esc(g.id) + '" style="padding:4px 0 14px">' +
      P.fila({ icono: "target", t: g.name,
               s: falta <= 0 ? "Conseguida"
                 : "Faltan " + A.justo(falta) + (meses ? ", " + A.cuantos(meses, "mes", "meses") : ""),
               v: A.justo(g.saved), a: "meta", dv: g.id }) +
      P.raya(ratio * 100) + '</div>';
  }

  function metas() {
    var l = S.state.goals;
    if (!l.length) return "";
    return P.h2("Metas", P.enlace("Nueva", "meta-nueva")) + P.panel(l.map(filaDeMeta).join(""), "panel--0");
  }

  /* ============================================================ */

  A.pagina("inicio", {
    raiz: true, barra: true, ancha: true, titulo: "Inicio",

    pinta: function () {
      var cuentas = S.cuentasVivas();
      var ancho = window.innerWidth >= 700;
      var ultimos = S.state.transactions.slice(0, ancho ? 7 : 5);
      var key = S.cicloEnCurso();

      var uno =
        '<div data-k="uno">' +
          P.panel(cuentas.map(filaDeCuenta).join("") ||
            P.fila({ icono: "plus", t: "Añade tu primera cuenta", a: "cuenta-nueva" }), "", "cuentas") +
          '<div class="dos dos--10" style="margin-top:10px">' + azulejoLimite() + azulejoTurno() + '</div>' +
        '</div>';

      var dos =
        '<div data-k="dos">' +
          P.h2("Movimientos", ultimos.length ? P.enlace("Ver todos", "movimientos") : "") +
          (ultimos.length
            ? P.panel(ultimos.map(function (t) {
                return P.movimiento(t, { dia: true, cuenta: true });
              }).join(""), "panel--0")
            : P.nada("up", "Todavía no hay nada apuntado",
                "Toca el botón + y apunta el primer gasto. Son dos toques.")) +
        '</div>';

      var limites = S.estadoDeLimites(key);
      var vienen = S.upcomingRecurring(5);
      var tres = '<div data-k="tres">' +
        (ancho && limites.length
          ? P.h2("Límites", P.enlace("Ver todos", "raiz", "limites")) +
            P.panel(limites.map(function (l) { return A.limiteBreve(l); }).join(""), "panel--0")
          : "") +
        (ancho && vienen.length
          ? P.h2("Lo que viene") + P.panel(vienen.map(function (u) {
              return A.filaDeProximo(u.r);
            }).join(""), "panel--0")
          : "") + metas() + '</div>';

      return '<header class="cab cab--casa"><h1 class="cab__t">Todo tu dinero</h1>' + P.ojo() +
          P.red("ajustes", "Ajustes", "ve", "ajustes") + '</header>' +
        P.gorda(A.ui.oculto ? "••••••" : S.money(S.saldoTotal())) +
        novedad() + A.tarjetaInstalar() + (A.delBanco ? A.delBanco() : "") +
        '<div class="rejilla rejilla--3">' + uno + dos + tres + '</div>';
    }
  });

  /* ============================================================
     Lo que se puede tocar aquí
     ============================================================ */

  A.filaDeMeta = filaDeMeta;

  function wire() {
    A.accion("ojo", function () {
      ui.oculto = !ui.oculto;
      S.setAjuste("oculto", ui.oculto);
      U.haptic("light");
      A.repinta();
    });
    A.accion("cuenta", function (id, n) {
      S.setCuentaDelPanel(id);
      A.abre("cuenta", { id: id }, n.closest(".fila") || n);
    });
    A.accion("movimientos", function (v, n) { A.abre("movs", {}, n.closest(".panel")); });
    A.accion("mov", function (id, n) { A.abre("mov", { id: id }, n); });

    A.accion("novedad-luego", function () {
      Up.dismiss(ui.update.version);
      ui.update = null;
      A.repinta();
    });
    A.accion("novedad-ya", function () { A.descargarActualizacion(); });

    /* Un azulejo es un <div>: con un teclado delante, Intro lo pulsa. */
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches &&
          e.target.matches('[role="button"][data-a]')) { e.preventDefault(); e.target.click(); }
    });
  }

  A.wire(wire);
})();
