/* ============================================================
   split — pantallas: tus cuentas en todos tus dispositivos

   Se cuenta qué pasa con los datos antes de pedir nada, y encenderlo es un
   toque aparte: entrar no lo enciende solo.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, esc = A.esc;
  var N = window.Sitios, C = window.Comp;

  A.comoVaLaNube = function () {
    if (!N.encendida()) return "Sin activar";
    var t = N.comoVa();
    return t === "Al día" || t === "Subiendo" || t === "Conectando" ? t : t === "Poniéndose al día" ? "Conectando" : "Míralo";
  };

  function dice(e) {
    var c = (e && e.code) || "";
    if (c === "vieja") return "En la nube hay datos de una versión más nueva. Actualiza Split aquí y repite";
    if (c === "sitio") return "No queda sitio para guardar una copia. No he cambiado nada";
    if (/resource-exhausted/.test(c)) return "La nube está llena por hoy. Prueba mañana";
    return C.dice(e);
  }
  function espera(p, cual) {
    var h = A.actual();
    h.e.espera = cual;
    A.repinta();
    var fin = function () { h.e.espera = null; A.repinta(); };
    return p.then(function (r) { fin(); return r; }, function (e) { fin(); if (!C.callado(e)) U.toast(dice(e), { duration: 6000 }); throw e; });
  }
  function nada() {}

  function ultimo() { return S.state.transactions.reduce(function (m, t) { return t.date > m ? t.date : m; }, ""); }
  function resumen(r) {
    return A.cuantos(r.cuentas, "cuenta") + " y " + A.cuantos(r.movimientos, "movimiento") + (r.ultimo ? ". El último, " + A.diaEnFrase(r.ultimo) : "");
  }
  function opcion(titulo, r, cual, e) {
    return P.panel('<div class="fila__t">' + esc(titulo) + '</div><p class="novedad__p">' + esc(resumen(r)) + '</p>' +
      '<div style="margin-top:12px">' + P.boton(e.espera === cual ? "Un momento" : "Usar estos", "si-elige", cual, "boton--cta boton--b") + '</div>', "panel--aire", cual);
  }

  function eligiendo(e) {
    var r = S.resumenDeDatos(), nube = N.estado.eligiendo;
    if (!nube && !e.pido) {
      e.pido = true;
      N.mira().then(function (x) { N.estado.eligiendo = S.Sitios.cuenta(x.partes); A.repinta(); }, function () { e.pido = false; });
    }
    r.ultimo = ultimo();
    return P.cab("¿Qué datos valen?") +
      P.nota("Los de aquí y los de la nube son distintos. Elige con cuáles te quedas en todos tus dispositivos. De los otros se guarda una copia aquí, en Copia de seguridad.") +
      opcion("Los de " + window.Web.aqui(), r, "aqui", e) +
      (nube ? opcion("Los de la nube", nube, "nube", e) : P.nota("Mirando qué hay en la nube…")) +
      '<div style="margin-top:18px;text-align:center">' + P.enlace("Ahora no: dejarlo sin activar", "si-deja") + '</div>';
  }

  A.pagina("sitios", {
    titulo: "En todos tus dispositivos",
    nace: function () { return { espera: null, pido: false }; },
    pinta: function (p, e) {
      var y = C.yo(), on = N.encendida(), otro = on && y && !N.activa();
      if (y && !otro && (N.estado.eligiendo || S.Sitios.libro().elige)) return eligiendo(e);
      if (!on || otro) {
        return P.cab("En todos tus dispositivos") +
          '<div style="margin-top:12px">' + P.nada("nube", "Tus cuentas, iguales en todas partes", "Apuntas en el móvil y lo ves en el ordenador o en el iPhone. Y si pierdes el móvil, siguen ahí.") + '</div>' +
          (C.estado.mirando ? P.nota("Conectando…")
            : !y ? puertas(e)
            : '<div style="margin-top:14px">' + P.cta(e.espera ? "Un momento" : "Activar", "si-enciende", "", { apagado: !!e.espera, icono: "nube" }) + '</div>' + P.nota("Con " + esc(y.correo) + ".")) +
          P.h2("Qué debes saber") + P.panel(
            P.fila({ icono: "check", t: "Es opcional", s: "Sin activarlo, todo sigue solo en " + window.Web.aqui(), larga: true, cls: "fila--baja", k: "a" }) +
            P.fila({ icono: "nube", t: "Se guarda en la nube de Google", s: "Con tu usuario. Va cifrado por el camino, pero no con una clave que solo tengas tú", larga: true, cls: "fila--baja", k: "b" }) +
            P.fila({ icono: "foto", t: "Las fotos no suben", s: "Las de los tickets se quedan donde las hiciste", larga: true, cls: "fila--baja", k: "c" }), "panel--0") +
          '<div style="margin-top:12px;text-align:center">' + P.enlace("Política de privacidad", "privacidad") + '</div>';
      }
      var bien = N.comoVa();
      return P.cab("En todos tus dispositivos") +
        P.panel(P.fila({ icono: "nube", t: bien, s: y ? y.correo : S.Sitios.libro().uid ? "" : "", larga: true }), "", "va") +
        (!y && !C.estado.mirando ? puertas(e) : "") +
        P.nota("Entra en Split con este mismo correo en tus otros dispositivos y activa esto mismo. Lo que apuntes en uno sale en los demás; sin conexión, sube cuando vuelva.") +
        P.h2("Dejarlo") + P.panel(
          P.fila({ t: "Quitarlo solo de " + window.Web.aqui(), s: "Aquí se queda todo, y tus otros dispositivos siguen igual", a: "si-apaga", chev: true, larga: true, cls: "fila--baja", k: "x" }) +
          P.fila({ t: "Quitarlo de todos y borrar la nube", s: "Cada dispositivo se queda con lo que tiene", a: "si-borra", chev: true, larga: true, cls: "fila--baja", k: "y" }), "panel--0");
    }
  });
  function puertas(e) { return P.nota("Para saber que eres tú hace falta entrar. Es gratis.") + A.puertaNube(e); }

  /* ---------- lo que llega ---------- */

  var preguntado = false;
  N.alCambiar = function (q) {
    if (q.alDia) { if (A.ponerseAlDia()) A.vigilarLimites(); }
    else if (q.cambios) A.sincronizarAvisos();
    A.repinta();
    if (document.visibilityState !== "visible") return;
    if (q.elige && !preguntado) {
      preguntado = true;
      A.alDesbloquear(function () { if (A.actual().id !== "sitios") A.abre("sitios"); });
    }
    if (q.apagada) A.alDesbloquear(function () { U.toast("Has quitado tus cuentas de la nube desde otro dispositivo. Aquí sigue todo", { duration: 7000 }); });
  };

  function hecho(r) {
    if (r !== "lista") return;
    preguntado = false;
    U.haptic("success");
    A.sincronizarAvisos();
    U.toast("Listo. Entra con el mismo correo en tus otros dispositivos", { duration: 6000 });
  }

  function wire() {
    A.accion("si-enciende", function () { espera(N.enciende(), "enciende").then(hecho, nada); });
    A.accion("si-elige", function (cual) {
      if (A.actual().e.espera) return;
      var nube = cual === "nube";
      A.pregunta({ titulo: nube ? "¿Usar los de la nube?" : "¿Usar los de " + window.Web.aqui() + "?", si: "Usar estos",
        texto: nube ? "Sustituyen a los que tienes aquí. Antes guardo una copia de estos." : "Sustituyen a los de la nube y a los de tus otros dispositivos. Antes guardo aquí una copia de los de la nube." }, function () {
        espera(N.elige(cual), cual).then(hecho, nada);
      });
    });
    A.accion("si-deja", function () { N.apaga(false).then(function () { preguntado = false; A.repinta(); U.toast("Sin activar. Aquí sigue todo"); }); });
    A.accion("si-apaga", function () {
      A.pregunta({ titulo: "¿Quitarlo de " + window.Web.aqui() + "?", si: "Quitar", texto: "Tus cuentas se quedan aquí enteras, pero lo que apuntes ya no saldrá en los demás, ni al revés." }, function () {
        N.apaga(false).then(function () { A.repinta(); U.toast("Quitado. Aquí sigue todo"); });
      });
    });
    A.accion("si-borra", function () {
      A.pregunta({ titulo: "¿Borrar tus cuentas de la nube?", malo: true, si: "Borrar", texto: "Se borran de la nube y dejan de ir a la vez en tus dispositivos. Cada uno se queda con lo que tiene ahora. Las cuentas compartidas no cambian." }, function () {
        espera(N.apaga(true), "borra").then(function () { U.haptic("success"); U.toast("Borrado de la nube. Aquí sigue todo"); }, nada);
      });
    });
  }

  A.wire(wire);
})();
