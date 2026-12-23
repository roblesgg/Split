/* ============================================================
   split — la lente

   Un cristal gordo dobla lo que tiene detrás: en el centro casi nada, y
   mucho en el borde, donde se curva. Aquí se hace de verdad, y no con un
   brillo pintado: se dibuja un mapa del tamaño justo de la pieza que dice
   cuánto se mueve cada punto, y el navegador desplaza con él lo que pasa
   por debajo.

   Solo se pone donde hay algo pasando por debajo —la barra—. En un panel,
   que tiene detrás un degradado liso, costaría lo mismo y no se vería.

   Es lo más caro que dibuja la app. Si el móvil no llega, se quita solo y
   se queda el desenfoque de siempre.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var U = A.U, $ = A.$;

  var NS = "http://www.w3.org/2000/svg";
  var puesta = false, medida = "", renuncia = false;

  /* Si pintarla llegara a tumbar la app en algún móvil, que pase una vez y no
     cada vez que se abra: se deja una marca antes de ponerla y se quita a los
     ocho segundos de que todo siga en pie. Si al arrancar la marca sigue ahí,
     es que la última vez no se llegó. */
  var MARCA = "split.lente";
  function marca(v) {
    try { if (v) localStorage.setItem(MARCA, v); else localStorage.removeItem(MARCA); } catch (e) { /* sin marca */ }
  }
  function fallo() {
    try { return !!localStorage.getItem(MARCA); } catch (e) { return false; }
  }

  function puede() {
    if (renuncia || A.quieto()) return false;
    /* Que el navegador lo entienda no quiere decir que lo haga: solo
       Chromium desplaza lo de detrás, que es lo que lleva Android. */
    var m = /Chrom(?:e|ium)\/(\d+)/.exec(navigator.userAgent || "");
    return !!m && +m[1] >= 100;
  }

  /* Rojo mueve a lo ancho y verde a lo alto; 128 es quieto. */
  function mapa(w, h, r, borde) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var x = c.getContext("2d"), img = x.createImageData(w, h), d = img.data;
    r = Math.min(r, w / 2, h / 2);
    for (var j = 0; j < h; j++) {
      for (var i = 0; i < w; i++) {
        /* distancia al borde y hacia dónde mira, en un rectángulo redondeado */
        var px = i + 0.5 - w / 2, py = j + 0.5 - h / 2;
        var qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
        var ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.sqrt(ax * ax + ay * ay);
        var dist = r - l - Math.min(Math.max(qx, qy), 0);
        var nx = 0, ny = 0;
        if (l > 0) { nx = ax / l * (px < 0 ? -1 : 1); ny = ay / l * (py < 0 ? -1 : 1); }
        else if (qx > qy) nx = px < 0 ? -1 : 1; else ny = py < 0 ? -1 : 1;
        /* la curva de una lente: nada en el llano y todo en el canto */
        var t = Math.max(0, 1 - dist / borde), f = t * t * t;
        var k = (j * w + i) * 4;
        d[k] = 128 - nx * f * 127;
        d[k + 1] = 128 - ny * f * 127;
        d[k + 2] = 128;
        d[k + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  }

  function pon() {
    var n = $(".barra__nav");
    if (!n) return;
    if (!puesta && fallo()) { marca("no"); renuncia = true; }
    if (!puede()) { quita(); return; }
    var w = Math.round(n.offsetWidth), h = Math.round(n.offsetHeight);
    if (!w || !h) return;
    var m = w + "x" + h;
    if (puesta && m === medida) return;
    medida = m;
    var r = parseFloat(getComputedStyle(n).borderTopLeftRadius) || h / 2;
    var svg = $("#lentes");
    if (!svg) {
      svg = document.createElementNS(NS, "svg");
      svg.setAttribute("id", "lentes");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("style", "position:absolute;width:0;height:0");
      document.body.appendChild(svg);
    }
    svg.innerHTML = '<filter id="lente" x="0" y="0" width="' + w + '" height="' + h + '" filterUnits="userSpaceOnUse" ' +
      'primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">' +
      '<feImage href="' + mapa(w, h, r, Math.min(34, h * 0.44)) + '" x="0" y="0" width="' + w + '" height="' + h + '" result="m"/>' +
      '<feGaussianBlur in="SourceGraphic" stdDeviation="2.4" result="b"/>' +
      '<feDisplacementMap in="b" in2="m" scale="78" xChannelSelector="R" yChannelSelector="G"/></filter>';
    if (!puesta) {
      marca("probando");
      setTimeout(function () { marca(""); }, 8000);
      /* Salir de la app antes de los ocho segundos no es un fallo. */
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") marca("");
      }, { once: true });
    }
    n.style.webkitBackdropFilter = n.style.backdropFilter = "url(#lente) saturate(150%)";
    $("#app").setAttribute("data-lente", "true");
    puesta = true;
  }

  function quita() {
    var n = $(".barra__nav");
    if (n) n.style.webkitBackdropFilter = n.style.backdropFilter = "";
    $("#app").removeAttribute("data-lente");
    puesta = false;
  }

  /* Mientras se desplaza algo se cuentan los fotogramas. Dos desplazamientos
     seguidos a trompicones y se renuncia, para toda la sesión. */
  var contando = false, malos = 0;
  function vigila() {
    if (!puesta || contando) return;
    contando = true;
    var t0 = performance.now(), n = 0;
    (function sigue(t) {
      n++;
      if (t - t0 < 700) { requestAnimationFrame(sigue); return; }
      contando = false;
      malos = n / (t - t0) * 1000 < 38 ? malos + 1 : 0;
      if (malos >= 2) { renuncia = true; quita(); }
    })(t0);
  }

  A.wire(function () {
    document.addEventListener("scroll", vigila, { passive: true, capture: true });
    var reloj = null;
    window.addEventListener("resize", function () { clearTimeout(reloj); reloj = setTimeout(pon, 160); });
  });
  A.ponLente = pon;
})();
