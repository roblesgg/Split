/* ============================================================
   split — las hojas que suben desde abajo

   El teclado de importes, el calendario, las ruedas de la hora, las
   preguntas de sí o no y las listas para elegir. Android trae los suyos
   y no se usa ninguno: aquí están todos, con la misma cara que el resto.

   Se apilan. El botón atrás cierra la de encima y no todas, y tocar
   fuera o arrastrar el asa hacia abajo es lo mismo que atrás.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, $ = A.$, $$ = A.$$, esc = A.esc, P = A.P;

  var abiertas = [];

  function marca() {
    $("#app").setAttribute("data-hoja", String(abiertas.length > 0));
  }

  /* ---------- abrir y cerrar ---------- */

  /* def: { pinta(e), e, etiqueta, tras(nodo, e), alCerrar(e) } */
  function hoja(def) {
    var h = { def: def, e: def.e || {}, foco: document.activeElement };
    if (h.foco && h.foco.blur) h.foco.blur();

    var velo = U.el("button", { type: "button", "class": "velo", "aria-label": "Cerrar" });
    var caja = U.el("div", { "class": "hoja", role: "dialog", "aria-modal": "true",
                             "aria-label": def.etiqueta || "" });
    caja.innerHTML = '<div class="hoja__asa" aria-hidden="true"></div><div class="hoja__c"></div>';
    h.velo = velo; h.caja = caja; h.dentro = caja.lastChild;

    velo.addEventListener("click", function () { cierra(h); });
    arrastre(h);

    $("#capas").appendChild(velo);
    $("#capas").appendChild(caja);
    abiertas.push(h);
    marca();
    h.repinta = function () {
      A.pinta(h.dentro, def.pinta(h.e));
      if (def.tras) def.tras(h.dentro, h.e, h);
    };
    h.cambia = function (o) {
      Object.keys(o).forEach(function (k) { h.e[k] = o[k]; });
      h.repinta();
    };
    h.cierra = function () { cierra(h); };
    h.repinta();

    A.anima(velo, [{ opacity: 0 }, { opacity: 1 }], 300);
    A.anima(caja, [{ transform: "translateY(105%)" }, { transform: "none" }], 460,
            "cubic-bezier(.2,.9,.2,1)");
    U.haptic("light");
    return h;
  }

  function cierra(h, desdeY) {
    var i = abiertas.indexOf(h);
    if (i < 0) return;
    abiertas.splice(i, 1);
    marca();
    var quitar = function () {
      if (h.velo.parentNode) h.velo.parentNode.removeChild(h.velo);
      if (h.caja.parentNode) h.caja.parentNode.removeChild(h.caja);
    };
    h.caja.style.pointerEvents = h.velo.style.pointerEvents = "none";
    var a = A.anima(h.caja, [{ transform: "translateY(" + (desdeY || 0) + "px)" },
                             { transform: "translateY(110%)" }], 280);
    if (a) {
      A.anima(h.velo, [{ opacity: 1 }, { opacity: 0 }], 280);
      h.velo.style.opacity = "0";
      a.onfinish = a.oncancel = quitar;
      h.caja.style.transform = "translateY(110%)";
    } else quitar();
    if (h.def.alCerrar) h.def.alCerrar(h.e);
  }

  function cierraHoja() {
    var h = abiertas[abiertas.length - 1];
    if (!h) return false;
    cierra(h);
    return true;
  }
  function cierraHojas() { while (cierraHoja()) { /* la siguiente */ } }
  function hojasRepinta() {
    abiertas.forEach(function (h) { if (h.def.viva) h.repinta(); });
  }

  /* El asa sigue al dedo. Se cierra si se ha bajado un tercio o si se ha
     soltado con impulso; si no, vuelve a su sitio. */
  function arrastre(h) {
    var asa = h.caja.firstChild, y0 = 0, y = 0, t = 0, v = 0, vivo = false;
    asa.addEventListener("pointerdown", function (e) {
      vivo = true; y0 = y = e.clientY; t = performance.now(); v = 0;
      asa.setPointerCapture(e.pointerId);
    });
    asa.addEventListener("pointermove", function (e) {
      if (!vivo) return;
      var ahora = performance.now();
      v = (e.clientY - y) / Math.max(1, ahora - t);
      y = e.clientY; t = ahora;
      var dy = Math.max(0, y - y0);
      h.caja.style.transform = "translateY(" + dy + "px)";
      h.velo.style.opacity = String(Math.max(0.1, 1 - dy / h.caja.offsetHeight));
    });
    var suelta = function () {
      if (!vivo) return;
      vivo = false;
      var dy = Math.max(0, y - y0);
      if (dy > h.caja.offsetHeight * 0.3 || v > 0.5) { cierra(h, dy); return; }
      h.caja.style.transform = "";
      h.velo.style.opacity = "";
      A.anima(h.caja, [{ transform: "translateY(" + dy + "px)" }, { transform: "none" }], 260);
    };
    asa.addEventListener("pointerup", suelta);
    asa.addEventListener("pointercancel", suelta);
  }

  function deArriba() { return abiertas[abiertas.length - 1] || null; }

  /* ============================================================
     Un importe

     Cada tecla llega ya a quien lo pidió: el número de detrás cambia a la
     vez, y cerrar de cualquier manera se queda con lo que ves.
     ============================================================ */

  function pideImporte(o, alCambiar) {
    hoja({
      etiqueta: o.titulo,
      e: { txt: o.valor || "", puesto: !!o.valor },
      pinta: function (e) {
        return '<p class="hoja__s" style="padding-top:0">' + esc(o.titulo) + '</p>' +
          P.tecleada(A.textoImporte(e.txt), o.unidad, 64, !e.txt) +
          (o.pista ? '<p class="bajo">' + esc(o.pista) + '</p>' : "") +
          '<div style="margin-top:10px">' + P.teclas("hoja-tecla", o.entero) + '</div>' +
          P.cta(o.ok || "Listo", "hoja-cierra");
      },
      tecla: function (h, k) {
        /* Con una cifra ya puesta, la primera tecla empieza de cero, como
           cuando un campo viene seleccionado. Borrar sí borra de ella. */
        if (h.e.puesto && k !== "del") h.e.txt = "";
        h.e.puesto = false;
        if (o.entero && h.e.txt.length >= (o.max || 3) && k !== "del") return;
        h.cambia({ txt: A.teclaImporte(h.e.txt, k) });
        alCambiar(h.e.txt);
      },
      alCerrar: o.alCerrar
    });
  }

  /* ============================================================
     Un día
     ============================================================ */

  var CABECERA = '<div class="semana" aria-hidden="true">' + "LMXJVSD".split("").map(function (d) {
    return "<span>" + d + "</span>";
  }).join("") + "</div>";

  function pideDia(o, alElegir) {
    var hoy = S.ymd(new Date());
    hoja({
      etiqueta: o.titulo || "Elegir día",
      e: { mes: String(o.valor || hoy).slice(0, 7) },
      pinta: function (e) {
        var p = e.mes.split("-"), n = S.daysInMonth(e.mes);
        var hueco = S.dowMon(new Date(+p[0], +p[1] - 1, 1));
        var celdas = "";
        for (var i = 0; i < hueco; i++) celdas += "<span></span>";
        for (var d = 1; d <= n; d++) {
          var f = e.mes + "-" + (d < 10 ? "0" : "") + d;
          var no = (o.max && f > o.max) || (o.min && f < o.min);
          celdas += '<button type="button" class="dia" data-a="hoja-dia" data-v="' + f + '"' +
            ' aria-pressed="' + (f === o.valor) + '" data-hoy="' + (f === hoy) + '"' +
            ' aria-label="' + d + " de " + S.MONTHS[+p[1] - 1] + '"' +
            (no ? " disabled" : "") + '>' + d + '</button>';
        }
        return (o.titulo ? '<p class="hoja__t" style="padding-bottom:8px">' + esc(o.titulo) + '</p>' : "") +
          '<div class="mes"><b data-c>' + esc(A.mayus(S.monthLabel(e.mes))) + '</b>' +
            '<button type="button" data-a="hoja-mes" data-v="-1" aria-label="Mes anterior">' +
              P.ico("back", 20, 2.2) + '</button>' +
            '<button type="button" data-a="hoja-mes" data-v="1" aria-label="Mes siguiente">' +
              P.ico("chevron", 20, 2.2) + '</button></div>' + CABECERA +
          '<div class="dias" data-k="' + e.mes + '">' + celdas + '</div>';
      },
      mes: function (h, n) { h.cambia({ mes: S.addMonths(h.e.mes, n) }); },
      dia: function (h, f) { cierra(h); alElegir(f); }
    });
  }

  /* ============================================================
     Una hora: dos ruedas que se paran solas en su sitio
     ============================================================ */

  function pideHora(o, alCambiar) {
    var hm = String(o.valor || "09:00").split(":");
    var H = Math.min(23, +hm[0] || 0), M = Math.round((+hm[1] || 0) / 5) * 5 % 60;
    var dos = function (n) { return (n < 10 ? "0" : "") + n; };
    var rueda = function (nombre, lista, valor) {
      return '<div class="rueda" data-rueda="' + nombre + '" role="group" aria-label="' +
          (nombre === "h" ? "Hora" : "Minuto") + '" data-fijo="si">' +
        lista.map(function (n) {
          return '<button type="button" data-n="' + n + '" aria-pressed="' + (n === valor) + '">' +
            (nombre === "h" ? n : dos(n)) + '</button>';
        }).join("") + '</div>';
    };
    var horas = [], minutos = [];
    for (var i = 0; i < 24; i++) horas.push(i);
    for (i = 0; i < 60; i += 5) minutos.push(i);

    var montada = false;
    hoja({
      etiqueta: "Elegir hora",
      e: { h: H, m: M },
      pinta: function () {
        return '<p class="hoja__t">' + esc(o.titulo || "¿A qué hora?") + '</p>' +
          '<div class="ruedas" data-fijo="ruedas">' + rueda("h", horas, H) + rueda("m", minutos, M) +
          '</div>' + P.cta("Listo", "hoja-cierra");
      },
      tras: function (nodo, e) {
        if (montada) return;
        montada = true;
        $$(".rueda", nodo).forEach(function (r) {
          var k = r.getAttribute("data-rueda"), paso = k === "h" ? 1 : 5, reloj = null;
          var pon = function (n) {
            if (e[k] === n) return;
            e[k] = n;
            $$("button", r).forEach(function (b) {
              b.setAttribute("aria-pressed", String(+b.getAttribute("data-n") === n));
            });
            U.haptic("light");
            alCambiar(dos(e.h) + ":" + dos(e.m));
          };
          r.scrollTop = e[k] / paso * 56;
          r.addEventListener("scroll", function () {
            pon(Math.max(0, Math.min((k === "h" ? 23 : 11), Math.round(r.scrollTop / 56))) * paso);
            clearTimeout(reloj);
          }, { passive: true });
          r.addEventListener("click", function (ev) {
            var b = ev.target.closest("[data-n]");
            if (b) r.scrollTo({ top: +b.getAttribute("data-n") / paso * 56, behavior: "smooth" });
          });
        });
      }
    });
  }

  /* ============================================================
     Preguntar, escribir y elegir
     ============================================================ */

  /* { titulo, texto, si, no, malo } → alSi() */
  function pregunta(o, alSi) {
    hoja({
      etiqueta: o.titulo,
      pinta: function () {
        return '<p class="hoja__t">' + esc(o.titulo) + '</p>' +
          (o.texto ? '<p class="hoja__s">' + (o.html ? o.texto : esc(o.texto)) + '</p>' : "") +
          '<div class="dos">' +
            P.boton(o.no || "Cancelar", "hoja-cierra") +
            P.boton(o.si || "Sí", "hoja-si", "", o.malo ? "boton--ficha boton--malo" : "boton--cta") +
          '</div>';
      },
      si: function (h) { cierra(h); alSi(); }
    });
  }

  function pideTexto(o, alListo) {
    hoja({
      etiqueta: o.titulo,
      e: { txt: o.valor || "" },
      pinta: function (e) {
        return '<div class="escribe cristal">' +
            P.campo({ l: o.titulo, v: e.txt, i: "hoja-texto", marca: o.marca || "Escribe aquí",
                      max: o.max || 40, id: "hojaTexto" }) +
            P.boton(o.ok || "Listo", "hoja-si", "", "boton--cta boton--b") + '</div>';
      },
      tras: function (nodo) {
        var c = $("#hojaTexto", nodo);
        if (c && document.activeElement !== c) setTimeout(function () { c.focus(); }, 60);
      },
      intro: true,
      si: function (h) {
        var t = h.e.txt.trim();
        cierra(h);
        if (t) alListo(t);
      }
    });
  }

  /* opciones: [{ v, t, s, icono }] */
  function elige(o, alElegir) {
    hoja({
      etiqueta: o.titulo,
      pinta: function () {
        return '<p class="hoja__t" style="padding-bottom:6px">' + esc(o.titulo) + '</p>' +
          o.opciones.map(function (x) {
            return '<button type="button" class="opcion ancho" data-a="hoja-opcion" data-v="' +
                esc(x.v) + '" aria-pressed="' + (String(x.v) === String(o.valor)) + '">' +
              (x.icono ? P.insig(x.icono) : "") +
              '<span class="fila__x"><span class="fila__t">' + esc(x.t) + '</span>' +
                (x.s ? '<span class="fila__s fila__s--larga">' + esc(x.s) + '</span>' : "") + '</span>' +
              (String(x.v) === String(o.valor) ? P.ico("check", 22, 2.4) : "") + '</button>';
          }).join("");
      },
      opcion: function (h, v) { cierra(h); alElegir(v); }
    });
  }

  /* ============================================================
     Cableado
     ============================================================ */

  function wire() {
    A.accion("hoja-cierra", function () { cierraHoja(); });
    A.accion("hoja-si", function () { var h = deArriba(); if (h && h.def.si) h.def.si(h); });
    A.accion("hoja-opcion", function (v) { var h = deArriba(); if (h && h.def.opcion) h.def.opcion(h, v); });
    A.accion("hoja-dia", function (v) { var h = deArriba(); if (h && h.def.dia) h.def.dia(h, v); });
    A.accion("hoja-mes", function (v) { var h = deArriba(); if (h && h.def.mes) h.def.mes(h, +v); });
    A.accion("hoja-tecla", function (v) {
      var h = deArriba();
      if (h && h.def.tecla) { h.def.tecla(h, v); U.haptic("light"); }
    });
    A.entrada("hoja-texto", function (v) { var h = deArriba(); if (h) h.e.txt = v; });

    /* Con un teclado de verdad delante, teclear es teclear. */
    document.addEventListener("keydown", function (e) {
      var h = deArriba();
      if (!h) return;
      var escribiendo = /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || "");
      if (e.key === "Enter" && (h.def.intro || !escribiendo)) {
        if (h.def.si) { h.def.si(h); e.preventDefault(); }
        else if (h.def.tecla) { cierra(h); e.preventDefault(); }
        return;
      }
      if (!h.def.tecla || escribiendo) return;
      var k = /^[0-9]$/.test(e.key) ? e.key : e.key === "," || e.key === "." ? ","
            : e.key === "Backspace" ? "del" : null;
      if (k) { h.def.tecla(h, k); e.preventDefault(); }
    });
  }

  /* Una foto a pantalla completa, para leer el ticket sin salir. */
  function verFoto(url) {
    var h = { def: {}, e: {} };
    h.velo = U.el("span");
    h.caja = U.el("div", { "class": "visor", role: "dialog", "aria-label": "Foto del ticket" },
      '<img alt="Foto del ticket" src="' + esc(url) + '">' + P.red("close", "Cerrar", "hoja-cierra").replace(" cristal", ""));
    $("#capas").appendChild(h.caja);
    abiertas.push(h);
    marca();
    A.anima(h.caja, [{ opacity: 0 }, { opacity: 1 }], 240);
  }

  /* --- lo que usan otros archivos --- */
  A.verFoto = verFoto;
  A.hoja = hoja;
  A.cierraHoja = cierraHoja;
  A.cierraHojas = cierraHojas;
  A.hojasRepinta = hojasRepinta;
  A.hojaDeArriba = deArriba;
  A.hayHoja = function () { return abiertas.length > 0; };
  A.pideImporte = pideImporte;
  A.pideDia = pideDia;
  A.pideHora = pideHora;
  A.pregunta = pregunta;
  A.pideTexto = pideTexto;
  A.elige = elige;

  A.wire(wire);
})();
