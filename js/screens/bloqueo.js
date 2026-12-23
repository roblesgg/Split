/* ============================================================
   split — el bloqueo: ajustarlo y enseñarlo

   Es la puerta de la app, no una caja fuerte: los datos no van cifrados
   con el PIN. Por eso, y porque perder el PIN no puede costar los datos,
   el desbloqueo del propio móvil siempre sirve también.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, esc = A.esc;

  var sabe = { huella: false, desbloqueo: false };   /* lo que puede este móvil */
  var esperan = [];      /* lo que se pidió con la puerta cerrada */
  var fuera = 0;         /* cuándo se salió */
  var puesta = null;     /* la pantalla del PIN, si está delante */

  function plugin() {
    var X = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Sistema;
    return X && typeof X.huella === "function" ? X : null;
  }

  function averigua() {
    var X = plugin();
    if (!X) return Promise.resolve();
    return X.puede().then(function (r) {
      sabe = { huella: !!r.huella, desbloqueo: !!r.desbloqueo };
    }, function () {});
  }

  /* ============================================================
     Cuatro cifras a pantalla completa

     La misma para entrar y para poner el PIN: cambia lo que dice y lo que
     hace al llegar a la cuarta.
     ============================================================ */

  function pantalla(o) {
    var x = { o: o, pin: "", dice: o.dice, malo: false };
    x.nodo = U.el("div", { "class": "cerrojo", role: "dialog", "aria-modal": "true", "aria-label": o.titulo });
    $("#cerrojos").appendChild(x.nodo);
    x.pinta = function () {
      A.pinta(x.nodo,
        (o.cerrojo ? P.marca(76) : "") + '<h1 data-k="t">' + esc(o.titulo) + '</h1>' +
        '<p class="cerrojo__p" data-k="p" data-c aria-live="polite">' + esc(x.dice) + '</p>' +
        '<div class="cerrojo__puntos" data-k="n" aria-label="' + x.pin.length + ' de 4">' + [0, 1, 2, 3].map(function (i) {
          return '<i data-on="' + (i < x.pin.length) + '"></i>';
        }).join("") + '</div>' +
        (o.huella ? '<button type="button" class="cerrojo__huella cristal" data-k="h" data-a="cerrojo-huella" aria-label="Entrar con la huella">' +
          P.ico("huella", 52, 1.6) + '</button>' : "") +
        '<div class="cerrojo__pie" data-k="pie">' + P.teclas("cerrojo-tecla", true) +
          '<div style="height:52px;display:grid;place-items:center;margin-top:6px">' + (o.pie || "") + '</div></div>');
    };
    x.quita = function () {
      if (puesta === x) puesta = null;
      x.nodo.style.pointerEvents = "none";
      var a = A.anima(x.nodo, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(1.06)" }], 320);
      var fin = function () { if (x.nodo.parentNode) x.nodo.parentNode.removeChild(x.nodo); };
      if (a) { x.nodo.style.opacity = "0"; a.onfinish = a.oncancel = fin; } else fin();
    };
    x.error = function (dice) {
      x.pin = ""; x.dice = dice; x.pinta();
      U.haptic("error");
      A.anima(x.nodo.querySelector('.cerrojo__puntos'), [0, -10, 9, -6, 4, 0].map(function (n) { return { transform: "translateX(" + n + "px)" }; }), 360);
    };
    puesta = x;
    x.pinta();
    return x;
  }

  /* ---------- entrar ---------- */

  var fallos = 0, hasta = 0;

  function cerrar() {
    if (!S.ajuste("bloqueo") || !S.ajuste("pin") || cerrado()) return;
    A.cierraHojas();
    if (puesta) puesta.quita();
    var con = S.ajuste("huella") && sabe.huella;
    pantalla({
      cerrojo: true, titulo: "Split", huella: con,
      dice: con ? "Usa tu huella o escribe el PIN" : "Escribe tu PIN",
      pie: sabe.desbloqueo ? P.enlace("He olvidado el PIN", "cerrojo-olvido") : "",
      alTener: function (pin) {
        if (Date.now() < hasta) { puesta.error("Espera " + Math.ceil((hasta - Date.now()) / 1000) + " segundos"); return; }
        S.pinBueno(pin).then(function (ok) {
          if (ok) { abrir(); return; }
          fallos++;
          if (fallos >= 5) hasta = Date.now() + 30000;
          if (cerrado()) puesta.error(fallos >= 5 ? "Demasiados intentos. Espera 30 segundos" : "Ese no es. Prueba otra vez");
        });
      }
    });
    if (con) huella(false);
  }

  function huella(conDesbloqueo) {
    var X = plugin();
    if (!X || !cerrado()) return;
    X.huella({ titulo: "Abrir Split", desbloqueo: !!conDesbloqueo }).then(function (r) { if (r && r.ok) abrir(); }, function () {});
  }

  function abrir() {
    if (!cerrado()) return;
    fallos = 0; hasta = 0; fuera = 0;
    U.haptic("success");
    puesta.quita();
    A.repinta();
    var l = esperan; esperan = [];
    l.forEach(function (fn) { fn(); });
  }

  function cerrado() { return !!(puesta && puesta.o.cerrojo); }

  /* ---------- poner el PIN ---------- */

  function ponerPin(alAcabar) {
    var primero = "";
    pantalla({
      titulo: "Tu PIN", dice: "Escribe cuatro cifras", pie: P.enlace("Cancelar", "cerrojo-cancela"),
      alTener: function (pin) {
        if (!primero) {
          primero = pin;
          puesta.pin = ""; puesta.dice = "Escríbelas otra vez"; puesta.pinta();
          return;
        }
        if (pin !== primero) { primero = ""; puesta.error("No coinciden. Empieza de nuevo"); return; }
        S.ponerPin(pin).then(function () {
          U.haptic("success");
          puesta.quita();
          alAcabar();
        }, function (e) { puesta.quita(); U.toast(e.message); });
      }
    });
    A.anima(puesta.nodo, [{ opacity: 0, transform: "translateY(46px)" }, { opacity: 1, transform: "none" }], 340);
  }

  /* No enseñar los importes en la pantalla de aplicaciones recientes. */
  function taparRecientes() {
    var X = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Sistema;
    if (X && typeof X.tapar === "function") {
      X.tapar({ tapar: !!(S.ajuste("bloqueo") && S.ajuste("tapar")) }).then(function () {}, function () {});
    }
  }

  A.pagina("bloqueo", {
    titulo: "Bloqueo",
    nace: function () { return { abierto: null }; },
    pinta: function (p, e) {
      var on = S.ajuste("bloqueo"), n = S.ajuste("espera");
      var ops = [[0, "Al instante"], [1, "Tras 1 minuto"], [5, "Tras 5 minutos"]];
      return P.cab("Bloqueo") + '<div style="margin-top:12px">' + P.panel(
          P.sw("Bloquear Split", "Pide " + (sabe.huella ? "la huella o el PIN" : "el PIN") + " al abrirla", on, "bl-on", "", "on") +
          (on ? '<div data-k="mas" data-nace="abre" data-pliega><div>' +
            (sabe.huella ? P.sw("Usar la huella", "", S.ajuste("huella"), "bl-huella") : "") +
            P.desplegables([
              { k: "h", l: "Pedirlo", v: ops.filter(function (o) { return o[0] === n; })[0][1], a: "bl-espera",
                ops: ops.map(function (o) { return { t: o[1], v: String(o[0]), on: o[0] === n }; }) },
              { k: "pin", l: "Cambiar el PIN", v: "", toca: "bl-pin" }
            ], e.abierto) + '</div></div>' : "")) + '</div>' +
        P.h2("Lo que se ve") + P.panel(
          P.sw("Abrir con los importes ocultos", "Los enseñas tocando el ojo", S.ajuste("abrirOculto"), "bl-ajuste", "abrirOculto") +
          (on && plugin() ? P.sw("Tapar Split en las recientes", "No se ven tus cifras al cambiar de aplicación", S.ajuste("tapar"), "bl-ajuste", "tapar") : ""), "panel--0") +
        P.nota(!plugin() || sabe.desbloqueo
          ? "Si olvidas el PIN, entras con el desbloqueo de tu móvil. No pierdes ningún dato."
          : "Tu móvil no tiene puesto ningún bloqueo propio. Si olvidas el PIN no podrás entrar: ten una copia guardada.");
    }
  });

  function wire() {
    A.accion("cerrojo-tecla", function (k) {
      if (!puesta) return;
      if (k === "del") puesta.pin = puesta.pin.slice(0, -1);
      else if (puesta.pin.length < 4) puesta.pin += k; else return;
      U.haptic("light");
      puesta.pinta();
      if (puesta.pin.length === 4) puesta.o.alTener(puesta.pin);
    });
    A.accion("cerrojo-huella", function () { huella(false); });
    A.accion("cerrojo-olvido", function () { huella(true); });
    A.accion("cerrojo-cancela", function () { if (puesta && !cerrado()) puesta.quita(); });

    A.accion("bl-on", function () {
      if (S.ajuste("bloqueo")) {
        S.setAjuste("bloqueo", false); taparRecientes(); A.repinta(); return;
      }
      ponerPin(function () {
        S.setAjuste("bloqueo", true); taparRecientes(); A.repinta();
        U.toast("Split se abrirá con tu PIN");
      });
    });
    A.accion("bl-pin", function () { ponerPin(function () { U.toast("PIN cambiado"); }); });
    A.accion("bl-huella", function () { S.setAjuste("huella", !S.ajuste("huella")); U.haptic("light"); A.repinta(); });
    A.accion("bl-espera", function (n) { S.setAjuste("espera", +n); A.cambia({ abierto: null }); });
    A.accion("bl-ajuste", function (k) { S.setAjuste(k, !S.ajuste(k)); U.haptic("light"); taparRecientes(); A.repinta(); });

    /* Al volver, se pide según lo que haya pasado fuera. */
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") { fuera = Date.now(); return; }
      if (fuera && Date.now() - fuera >= S.ajuste("espera") * 60000) cerrar();
      fuera = 0;
    });
  }

  A.bloqueoAlArrancar = function () {
    cerrar();                         /* primero se tapa, luego se pregunta */
    averigua().then(function () {
      taparRecientes();
      if (!cerrado()) return;
      puesta.quita(); puesta = null;
      cerrar();
    });
  };
  A.hayHuella = function () { return sabe.huella; };
  A.cerrojoPuesto = cerrado;
  A.pinCancela = function () { if (puesta && !cerrado()) { puesta.quita(); return true; } return false; };
  A.alDesbloquear = function (fn) { if (cerrado()) esperan.push(fn); else fn(); };

  A.wire(wire);
})();
