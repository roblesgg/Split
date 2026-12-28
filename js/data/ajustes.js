/* ============================================================
   split — los ajustes de este móvil

   Cómo se comporta la app aquí: si los importes salen tapados, a qué
   hora avisa, si pide la huella. No es dinero, así que vive en su propia
   clave, FUERA del estado: no entra en las copias, no pasa por la
   migración y no cambia la forma de los datos. Una copia llevada a otro
   móvil no le impone a nadie una hora de aviso ni un PIN.
   ============================================================ */

(function () {
  "use strict";

  var D = window.Datos;

  var CLAVE = "split.ajustes";

  var DE_FABRICA = {
    oculto: false,            /* el ojito, como lo dejaste */
    abrirOculto: false,       /* empezar siempre con los importes tapados */

    hora: "09:00",            /* a qué hora avisa lo programado */
    avisoCerca: true,         /* un límite llega al 85 % */
    avisoPasado: true,        /* y cuando se pasa */
    avisoProgramados: true,   /* antes de cada cobro o pago */
    avisoCopia: true,         /* llevas 14 días sin copia */

    copiaAuto: true,          /* una copia sola con cada cambio */

    bloqueo: false,           /* pedir huella o PIN al abrir */
    huella: true,
    espera: 1,                /* minutos fuera antes de volver a pedirlo */
    tapar: true,              /* no enseñar la app en las recientes */
    pin: null,                /* { sal, resumen }: el PIN no se guarda */

    instalarLuego: false,     /* en un navegador: ahora no quiere instalarla */
    guiaAMedias: false,       /* se cerró la app sin acabar la bienvenida */

    bancoVale: false          /* ya ha dicho que sí a que se lean los avisos */
  };

  var leidos = null;

  function ajustes() {
    if (!leidos) {
      var g = {};
      try { g = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { g = {}; }
      leidos = {};
      Object.keys(DE_FABRICA).forEach(function (k) {
        leidos[k] = g[k] === undefined ? DE_FABRICA[k] : g[k];
      });
    }
    return leidos;
  }

  function ajuste(k) { return ajustes()[k]; }

  function setAjuste(k, v) {
    ajustes()[k] = v;
    try { localStorage.setItem(CLAVE, JSON.stringify(leidos)); return true; }
    catch (e) { return false; }
  }

  /* ---------- el PIN ----------
     Se guarda un resumen con sal, no el PIN. No es una caja fuerte —los
     datos del móvil no van cifrados con él—: es la puerta de la app, para
     quien te coja el móvil desbloqueado. */

  function aHex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) {
      return (b < 16 ? "0" : "") + b.toString(16);
    }).join("");
  }

  function resumir(pin, sal) {
    var c = window.crypto && window.crypto.subtle;
    if (!c) return Promise.reject(new Error("Este navegador no puede guardar un PIN."));
    var enc = new TextEncoder();
    return c.importKey("raw", enc.encode(String(pin)), "PBKDF2", false, ["deriveBits"])
      .then(function (k) {
        return c.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 60000,
                              salt: enc.encode("split:" + sal) }, k, 256);
      }).then(aHex);
  }

  function ponerPin(pin) {
    var sal = aHex(window.crypto.getRandomValues(new Uint8Array(12)));
    return resumir(pin, sal).then(function (r) {
      return setAjuste("pin", { sal: sal, resumen: r });
    });
  }

  function pinBueno(pin) {
    var p = ajuste("pin");
    if (!p) return Promise.resolve(false);
    return resumir(pin, p.sal).then(function (r) { return r === p.resumen; });
  }

  /* --- lo que se lleva el espacio común --- */
  D.ajuste = ajuste;
  D.setAjuste = setAjuste;
  D.ponerPin = ponerPin;
  D.pinBueno = pinBueno;
})();
