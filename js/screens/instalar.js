/* ============================================================
   split — pantalla: ponerla en la pantalla de inicio

   Solo en un navegador. Chrome y Edge dejan que lo haga un botón. En el
   iPhone no: Apple solo lo permite desde el menú de compartir del propio
   navegador, y el que puede abrir una página no trae esa opción. Así que ahí
   se dice qué tocar y dónde, según con qué se haya abierto.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App, W = window.Web;
  var S = A.S, U = A.U, P = A.P;

  function paso(icono, t, s) { return P.fila({ icono: icono, t: t, s: s, larga: true, k: "p" + icono }); }

  var PRIMERO = {
    safari: ["more", "Toca ··· y luego Compartir", "Los tres puntos, abajo a la derecha. Si ya ves el cuadrado con la flecha, toca ese"],
    antiguo: ["compartir", "Toca Compartir", "El cuadrado con la flecha, abajo en el centro"],
    ipad: ["compartir", "Toca Compartir", "El cuadrado con la flecha, arriba a la derecha"],
    otro: ["compartir", "Toca Compartir", "El cuadrado con la flecha, junto a la dirección"]
  };

  function pasos(d) {
    if (d === "dentro") {
      return P.panel(paso("copia", "Copia la dirección", "Con el botón de aquí abajo") +
          paso("search", "Ábrela en Safari", "Pégala arriba o abajo, donde se escribe la dirección") +
          paso("check", "Y sigue los pasos de allí", "Son tres toques")) +
        P.nota("Has abierto Split dentro de otra app, y desde ahí el iPhone no deja instalarla.") +
        '<div style="margin-top:12px">' + P.cta("Copiar la dirección", "in-copia-dir") + '</div>';
    }
    var u = PRIMERO[d];
    return P.panel(paso(u[0], u[1], u[2]) +
        paso("plus", "Añadir a pantalla de inicio", "Si no la ves, baja por la lista") +
        paso("check", "Toca Añadir", "Y abre Split desde su icono")) +
      (d === "safari" ? '<div class="senala" aria-hidden="true"><span>Empieza aquí</span>' + P.ico("arrowDown", 22) + '</div>' : "");
  }

  A.pagina("instalar", {
    titulo: "Instalar Split",
    pinta: function (p) {
      var datos = S.state.transactions.length > 0 && !p.primera;
      return P.cab("Instalar Split") +
        '<div style="margin:22px 6px 4px">' + P.marca(76) + '</div>' +
        '<p class="nota" style="font-size:17px;margin:12px 8px 14px">' + (W.ios
          ? "Son tres toques y se abre como una app más, a pantalla completa y sin conexión."
          : "Se abre en su propia ventana, sin pestañas, y funciona sin conexión.") + '</p>' +
        (W.ios
          ? pasos(W.donde()) +
            P.nota("Hazlo antes de apuntar nada. Safari borra lo que guarda una página si pasas una semana sin abrirla, y a las instaladas no se lo hace.") +
            (datos ? P.nota("Lo que ya has apuntado aquí no pasa solo a la instalada. Guarda una copia y ábrela allí, en Ajustes, Copia de seguridad.") +
              '<div style="margin-top:12px">' + P.boton("Guardar una copia", "in-copia", "", "cristal boton--b") + '</div>' : "") +
            '<div class="sigue-aqui">' + P.enlace("Seguir sin instalar", p.primera ? "in-sigue" : "volver", "", "enlace--ancho") + '</div>'
          : '<div style="margin-top:14px">' + P.cta("Instalar", "in-ya", "", { apagado: !W.sePuede() }) + '</div>' +
            (W.sePuede() ? "" : P.nota("Este navegador no lo ofrece. En Chrome o en Edge sale un icono a la derecha de la dirección.")));
    }
  });

  /* La tarjeta de Inicio. En el iPhone no se puede callar: allí, sin
     instalar, los datos se pueden perder. En los demás es una sugerencia. */
  A.tarjetaInstalar = function () {
    if (!W.sePuede()) return "";
    if (W.ios) {
      return P.panel('<div class="sw__t">Instala Split para no perder tus datos</div>' +
        '<p class="novedad__p">Safari borra lo que guarda una página si pasas una semana sin abrirla. En la pantalla de inicio no pasa.</p>' +
        '<div style="margin-top:12px">' + P.boton("Instalar", "ve", "instalar", "boton--cta boton--b") + '</div>', "panel--aire novedad", "instalar");
    }
    if (S.ajuste("instalarLuego")) return "";
    return P.panel('<div class="sw__t">Pon Split como una app más</div>' +
      '<p class="novedad__p">Con su icono, a pantalla completa y sin conexión.</p>' +
      '<div class="dos">' + P.boton("Ahora no", "in-luego") + P.boton("Instalar", "in-ya", "", "boton--cta") + '</div>', "panel--aire novedad", "instalar");
  };

  A.wire(function () {
    A.accion("in-ya", function () { W.instalar().then(function (ok) { if (ok) { U.toast("Instalada"); if (A.actual().id === "instalar") A.vuelve(); } }); });
    A.accion("in-luego", function () { S.setAjuste("instalarLuego", true); A.repinta(); U.toast("La tienes en Ajustes, Instalar Split"); });
    A.accion("in-copia", function () { A.guardarCopia(); });
    A.accion("in-copia-dir", function () {
      var bien = function () { U.haptic("success"); U.toast("Copiada. Ahora pégala en Safari"); };
      var mal = function () { U.toast("Escribe en Safari: " + location.host, { duration: 9000 }); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.origin + "/").then(bien, mal); else mal();
    });
    A.accion("in-sigue", function () { A.vuelve(); A.abrirGuia(); });
  });
})();
