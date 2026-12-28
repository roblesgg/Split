/* ============================================================
   split — cuando se abre en un navegador
   Sin build: script clásico, expone window.Web

   La misma app, sin Android alrededor. Aquí va lo que cambia: instalarla,
   que funcione sin conexión y que el navegador no tire los datos.

   En un iPhone instalarla no es un capricho. Safari borra lo que guarda una
   página si pasan siete días sin abrirla, y a las que están en la pantalla
   de inicio no se lo hace. Además, lo guardado en Safari y lo guardado en la
   instalada son cosas distintas: por eso se propone antes de empezar.
   ============================================================ */

(function () {
  "use strict";

  var hay = !window.Capacitor && /^https?:$/.test(location.protocol);
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
            (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var pide = null;

  function instalada() {
    return navigator.standalone === true ||
           !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  }

  /* Cómo se llama el sitio donde están tus datos. */
  function aqui() { return !hay ? "este móvil" : ios ? "este iPhone" : /Android/.test(navigator.userAgent) ? "este móvil" : "este ordenador"; }

  /* La misma web contesta también en las direcciones que pone Firebase, y lo
     guardado en una no se ve en la otra: que nadie empiece en la que no es. */
  if (hay && /^split-f3853\.(web\.app|firebaseapp\.com)$/.test(location.hostname)) location.replace("https://split.dripdev.dev/");

  /* En qué se ha abierto un iPhone o un iPad: el botón de compartir cambia de
     sitio, y desde dentro de otra app no hay ninguno que sirva. */
  var ipad = ios && !/iPhone|iPod/.test(navigator.userAgent);
  function donde() {
    var u = navigator.userAgent, v = +(u.match(/Version\/(\d+)/) || [])[1] || 0;
    if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Brave/.test(u)) return "otro";
    if (/FBAN|FBAV|Instagram|GSA\/|Line\/|Twitter|LinkedInApp|musical_ly|TikTok|Snapchat|Pinterest/.test(u) || !/Safari\//.test(u)) return "dentro";
    return ipad ? "ipad" : v >= 26 ? "safari" : "antiguo";
  }

  function repinta() { if (window.App && window.App.actual && window.App.actual()) window.App.repinta(); }

  /* Chrome y Edge avisan de que se puede instalar; Safari no, se explica. */
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); pide = e; repinta(); });
  window.addEventListener("appinstalled", function () { pide = null; repinta(); });

  function instalar() {
    if (!pide) return Promise.resolve(false);
    var p = pide;
    pide = null;
    p.prompt();
    return p.userChoice.then(function (r) { repinta(); return r.outcome === "accepted"; });
  }

  /* La copia sin conexión solo existe en la web publicada: la monta
     herramientas/web.js y lo dice en una etiqueta de la cabecera. */
  function arranca() {
    if (!hay) return;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function () {}, function () {});
    if (!document.querySelector('meta[name="split-web"]') || !navigator.serviceWorker) return;

    var desde = Date.now(), yendo = false, habia = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!habia || yendo) return;      /* la primera vez no hay nada que cambiar */
      yendo = true;
      location.reload();
    });
    navigator.serviceWorker.register("sw.js").then(function (r) {
      var lista = function (w) {
        if (!w || !habia) return;
        var pon = function () { w.postMessage("ya"); };
        /* Recién abierta se cambia sin preguntar; si ya estás en ello, no. */
        if (Date.now() - desde < 4000) pon();
        else window.UI.toast("Hay una versión nueva de Split", { duration: 9000, actionLabel: "Actualizar", onAction: pon });
      };
      if (r.waiting) lista(r.waiting);
      r.addEventListener("updatefound", function () {
        var w = r.installing;
        w.addEventListener("statechange", function () { if (w.state === "installed") lista(w); });
      });
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") r.update().catch(function () {}); });
    }, function () {});
  }

  window.Web = {
    hay: hay, ios: ios, aqui: aqui, instalada: instalada, instalar: instalar, donde: donde, arranca: arranca,
    sePuede: function () { return hay && !instalada() && (ios || !!pide); }
  };
})();
