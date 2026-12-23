/* ============================================================
   split — pantalla: ponerla en la pantalla de inicio

   Solo en un navegador. En el iPhone hay que hacerlo a mano y desde
   Safari, así que se cuenta paso a paso; en el ordenador lo hace el botón.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App, W = window.Web;
  var S = A.S, U = A.U, P = A.P;

  function paso(n, t, s) {
    return P.fila({ insig: '<span class="insig" style="font-size:19px;font-weight:700">' + n + '</span>', t: t, s: s, larga: true, k: "p" + n });
  }

  A.pagina("instalar", {
    titulo: "Instalar Split",
    pinta: function (p) {
      var datos = S.state.transactions.length > 0 && !p.primera;
      return P.cab("Instalar Split") +
        '<div style="margin:22px 6px 4px">' + P.marca(76) + '</div>' +
        '<p class="nota" style="font-size:17px;margin:12px 8px 14px">' + (W.ios
          ? "Ponla en tu pantalla de inicio y se abre como una app más, a pantalla completa y sin conexión."
          : "Se abre en su propia ventana, sin pestañas, y funciona sin conexión.") + '</p>' +
        (W.ios
          ? P.panel(paso(1, "Toca Compartir", "El cuadrado con la flecha hacia arriba, en la barra de Safari") +
              paso(2, "Añadir a pantalla de inicio", "Si no la ves, baja un poco en la lista") +
              paso(3, "Abre Split desde el icono", "Y empieza ahí")) +
            P.nota("Hazlo antes de apuntar nada. Safari borra lo que guarda una página si pasas una semana sin abrirla, y a las instaladas no se lo hace.") +
            (datos ? P.nota("Lo que ya has apuntado aquí no pasa solo a la instalada. Guarda una copia y ábrela allí, en Ajustes, Copia de seguridad.") +
              '<div style="margin-top:12px">' + P.boton("Guardar una copia", "in-copia", "", "cristal boton--b") + '</div>' : "") +
            '<div style="margin-top:12px">' + P.enlace("Seguir en Safari", p.primera ? "in-sigue" : "volver", "", "enlace--ancho") + '</div>'
          : '<div style="margin-top:14px">' + P.cta("Instalar", "in-ya", "", { apagado: !W.sePuede() }) + '</div>' +
            (W.sePuede() ? "" : P.nota("Este navegador no lo ofrece. En Chrome o en Edge sale un icono a la derecha de la dirección.")));
    }
  });

  /* La tarjeta de Inicio, para quien ya la usa sin instalar en el iPhone. */
  A.tarjetaInstalar = function () {
    if (!W.hay || !W.ios || W.instalada()) return "";
    return P.panel('<div class="sw__t">Instala Split para no perder tus datos</div>' +
      '<p class="novedad__p">Safari borra lo que guarda una página si pasas una semana sin abrirla. En la pantalla de inicio no pasa.</p>' +
      '<div style="margin-top:12px">' + P.boton("Ver cómo", "ve", "instalar", "boton--cta boton--b") + '</div>', "panel--aire novedad", "instalar");
  };

  A.wire(function () {
    A.accion("in-ya", function () { W.instalar().then(function (ok) { if (ok) { U.toast("Instalada"); if (A.actual().id === "instalar") A.vuelve(); } }); });
    A.accion("in-copia", function () { A.guardarCopia(); });
    A.accion("in-sigue", function () { A.vuelve(); A.abrirGuia(); });
  });
})();
