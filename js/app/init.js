/* ============================================================
   split — arranque

   Se carga el último. Engancha el cableado que cada archivo ha ido
   registrando, carga los datos y enseña la primera pantalla.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, Up = A.Up, ui = A.ui;

  /* Lo que ha podido pasar desde la última vez: un programado que ha
     vencido, un ciclo nuevo, un gasto apuntado desde el widget. Se mira al
     arrancar y cada vez que se vuelve a la app. */
  function ponerseAlDia() {
    var hechos = S.runRecurring();
    S.rellenarApartados();
    A.sincronizarAvisos();
    return hechos;
  }

  A.ponerseAlDia = ponerseAlDia;

  function recogerDelWidget() {
    if (!window.Widgets) return;
    window.Widgets.recoger().then(function (l) {
      mirarBanco();
      if (!l.length) return;
      var aviso = A.vigilarLimites();
      A.repinta();
      A.alDesbloquear(function () {
        U.toast(aviso || (l.length === 1 ? "Añadido: " + (l[0].note || S.catById(l[0].categoryId).name) + ", " + A.dinero(l[0].amount)
                                         : "Añadidos " + l.length + " gastos"), { duration: 4500 });
      });
    });
  }

  /* Lo que haya contado el banco. Después de lo del widget, que puede traer
     ya apuntado uno de los que esperaban. */
  function mirarBanco() {
    if (window.Banco) window.Banco.mira().then(function (cambia) { if (cambia) A.repinta(); });
  }

  /* El tamaño de letra del móvil agranda el texto sin agrandar la caja.
     Se mide una vez y las cifras gordas se encogen lo justo. */
  function medirLetra() {
    var n = U.el("div", { style: "position:absolute;visibility:hidden;font-size:100px;line-height:1;white-space:nowrap" }, "0");
    document.body.appendChild(n);
    var z = n.offsetHeight / 100;
    document.body.removeChild(n);
    document.documentElement.style.setProperty("--zoom", String(z > 1 ? z : 1));
  }

  function init() {
    var primera = !S.hasSavedState();
    S.load();
    /* A medias, y sin nada apuntado: sigue siendo la primera vez. */
    if (primera) S.setAjuste("guiaAMedias", true);
    else if (S.ajuste("guiaAMedias")) {
      primera = !S.state.transactions.length;
      if (!primera) S.setAjuste("guiaAMedias", false);
    }
    S.applyTheme(S.getTheme());
    ui.oculto = S.ajuste("abrirOculto") || S.ajuste("oculto");
    medirLetra();
    U.vigilarTeclado();
    A.wireAll();
    A.temaAlMovil();

    A.bloqueoAlArrancar();
    A.vigilarLimites();              /* cómo estaban, antes de apuntar nada */
    var hechos = ponerseAlDia();
    A.ve("inicio");
    var aviso = A.vigilarLimites();

    if (window.Widgets) { window.Widgets.vigilar(); window.Widgets.publicar(); }
    recogerDelWidget();

    /* Si algo lleva un icono que no es de los de casa, hace falta la
       librería para dibujarlo. Quien no los use no la descarga nunca. */
    var conIcono = [].concat(S.state.accounts, S.state.categories || [], S.state.apartados || [], S.state.limites || []);
    if (conIcono.some(function (a) { return a && a.icon && !U.tieneIcono(a.icon); })) {
      U.cargarIconos().then(function (ok) { if (ok) A.repinta(); });
    }

    if (hechos || aviso) {
      setTimeout(function () {
        A.alDesbloquear(function () {
          U.toast(aviso || "Apuntado solo: " + A.cuantos(hechos, "movimiento programado", "movimientos programados"), { duration: 4500 });
        });
      }, 700);
    }

    /* Fotos de tickets que ya no cuelgan de ningún movimiento: ocuparían
       sitio para siempre, así que se barren al arrancar. */
    if (window.Attach && window.Attach.supported()) {
      var vivos = [];
      S.state.transactions.forEach(function (t) {
        if (Array.isArray(t.attachments)) vivos = vivos.concat(t.attachments);
      });
      window.Attach.sweep(vivos);
    }

    A.ponLente();
    window.Comp.arranca();
    window.Web.arranca();
    asegurarHuecos();
    A.vigilarCopias();

    /* La guía manda: la primera vez, el aviso de versión espera. */
    /* Si faltan los datos pero están en la nube, no es la primera vez. */
    if (primera && window.Sitios.encendida()) S.setAjuste("guiaAMedias", false);   /* vuelven solos */
    else if (primera) setTimeout(function () {
      if (window.Web.hay && window.Web.ios && !window.Web.instalada()) A.abre("instalar", { primera: true });
      else A.abrirGuia();
    }, 500);
    else {
      if (!window.Web.hay) buscarVersion();      /* la web se pone al día sola */
      setTimeout(avisarDeCopia, 3000);
    }

    var dia = S.ymd(new Date());
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible") return;
      var hoy = S.ymd(new Date());
      if (hoy !== dia) { dia = hoy; if (ponerseAlDia()) A.vigilarLimites(); }
      A.repinta();
      recogerDelWidget();
    });
  }

  /* Los datos viven solo en el móvil, y perderlo sin copia es perderlo
     todo. Una vez al día como mucho y solo si hay algo que perder. */
  function avisarDeCopia() {
    if (!S.ajuste("avisoCopia") || A.hayHoja() || !S.avisoDeCopia()) return;
    A.alDesbloquear(function () {
      S.marcarAvisoDeCopia();
      var d = S.diasSinCopia();
      U.toast(d === null ? "Aún no tienes ninguna copia de tus datos" : "Llevas " + d + " días sin copia",
              { duration: 9000, actionLabel: "Guardar", onAction: A.guardarCopia });
    });
  }

  /* El hueco de las barras del sistema lo manda la capa Android, con la
     medida real de ese móvil. Si no llegara, un mínimo prudente. */
  function asegurarHuecos() {
    if (!window.Capacitor || (window.Capacitor.getPlatform && window.Capacitor.getPlatform() === "web")) return;
    setTimeout(function () {
      var st = document.documentElement.style;
      if (!st.getPropertyValue("--safe-b-native")) st.setProperty("--safe-b-native", "24px");
      if (!st.getPropertyValue("--safe-t-native")) st.setProperty("--safe-t-native", "28px");
    }, 1500);
  }

  /* Baja la versión nueva sin salir de la app cuando se puede. */
  function descargarActualizacion() {
    var u = ui.update;
    if (!u || ui.bajando != null) return;
    if (!Up.hayDescargaNativa()) { Up.open(u.url); U.toast("Descargando", { duration: 4500 }); return; }
    ui.bajando = 0;
    A.repinta();
    Up.descargarEInstalar(u.url, function (ev) {
      ui.bajando = Math.min(99, (ev && ev.pct) || 0);
      if (A.actual().id === "inicio") A.repinta();
    }).then(function (res) {
      if (res === "instalando") {
        ui.bajando = 100;
        A.repinta();
        setTimeout(function () { ui.bajando = null; A.repinta(); }, 8000);
        return;
      }
      ui.bajando = null;
      A.repinta();
      if (res === "sin-permiso") {
        U.toast("Android necesita tu permiso para instalar. Te llevo a los ajustes.", { duration: 5500 });
        Up.pedirPermisoInstalar();
      } else if (res === "sin-plugin") Up.open(u.url);
      else U.toast("No se ha podido descargar. Prueba desde el navegador.", { duration: 5000 });
    });
  }

  function buscarVersion() {
    Up.check(false).then(function (r) {
      if (r.status !== "update" || Up.isDismissed(r.version)) return;
      ui.update = r;
      A.repinta();
    });
  }

  A.descargarActualizacion = descargarActualizacion;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
