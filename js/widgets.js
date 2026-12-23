/* ============================================================
   split — los widgets de la pantalla de inicio
   Sin build: script clásico, expone window.Widgets

   Un widget de Android es una vista del sistema, no un trozo de la app:
   vive fuera del WebView y no puede leer localStorage, que es donde está
   todo. Así que la app le deja una foto en SharedPreferences y el widget
   pinta esa foto.

   La foto lleva CÉNTIMOS y no textos, porque desde el widget se puede
   apuntar un gasto con la app cerrada, y el total de al lado tiene que
   bajar en ese momento y no la próxima vez que abras.

   Y al revés: lo apuntado allí espera en una cola que la app recoge al
   abrirse. El widget nunca toca los datos; solo la app los escribe.
   ============================================================ */

(function () {
  "use strict";

  var S = window.Store;

  function plugin() {
    var P = window.Capacitor && window.Capacitor.Plugins;
    var W = P && P.Widgets;
    return (W && typeof W.publicar === "function") ? W : null;
  }

  function hay() { return !!plugin(); }

  function cent(v) { return Math.round((+v || 0) * 100); }

  /* Un icono, en trazos. El widget dibuja líneas y no sabe de SVG, así que
     un círculo o un rectángulo se le cuentan como lo que son: un camino. */
  function trazos(nombre) {
    var g = document.createElement("div"), l = [];
    g.innerHTML = window.UI.icon(nombre);
    Array.prototype.forEach.call(g.firstChild.children, function (n) {
      var v = function (a) { return parseFloat(n.getAttribute(a)) || 0; };
      var t = n.tagName.toLowerCase();
      if (t === "path") l.push(n.getAttribute("d"));
      else if (t === "circle" || t === "ellipse") {
        var rx = v("r") || v("rx"), ry = v("r") || v("ry");
        l.push("M" + (v("cx") - rx) + " " + v("cy") + "a" + rx + " " + ry + " 0 1 0 " + 2 * rx + " 0a" + rx + " " + ry + " 0 1 0 " + -2 * rx + " 0");
      } else if (t === "rect") {
        var r = Math.min(v("rx") || v("ry"), v("width") / 2, v("height") / 2), w = v("width") - 2 * r, h = v("height") - 2 * r;
        var c = function (x, y) { return "a" + r + " " + r + " 0 0 1 " + x * r + " " + y * r; };
        l.push("M" + (v("x") + r) + " " + v("y") + "h" + w + (r ? c(1, 1) : "") + "v" + h + (r ? c(-1, 1) : "") + "h" + -w + (r ? c(-1, -1) : "") + "v" + -h + (r ? c(1, -1) : "") + "z");
      } else if (t === "line") l.push("M" + v("x1") + " " + v("y1") + "L" + v("x2") + " " + v("y2"));
      else if (t === "polyline" || t === "polygon") {
        l.push("M" + String(n.getAttribute("points")).trim().replace(/\s+/g, " ") + (t === "polygon" ? "z" : ""));
      }
    });
    return l;
  }

  /* Qué categorías gastan un límite, ya resuelto: el widget no sabe de
     madres e hijas. */
  function catsDe(l) {
    var hoy = S.ymd(new Date()), ctas = l.accountIds || [];
    return S.state.categories.filter(function (c) {
      return c.kind === "out" && S.cuentaEnLimite(l, { kind: "out", categoryId: c.id, amount: 1, date: hoy,
                                                       accountId: ctas[0] || S.state.accounts[0].id });
    }).map(function (c) { return c.id; });
  }

  function foto() {
    var cuentas = S.cuentasVivas(), fav = S.cuentaDelPanel();
    var cta = S.cuentaPorId(fav);
    if (!cta || cta.archivada) cta = cuentas[0];
    var prox = null, cola = S.pendientesDeHoy()[0], t = null;
    if (cola) t = S.turnoDe({ pendiente: cola.id });
    else {
      var u = S.upcomingRecurring(1)[0];
      if (u) t = S.turnoDe({ rec: u.r.id });
    }
    if (t) {
      var esp = S.importeEsperado(t);
      prox = { titulo: t.note, dia: t.date, entra: t.kind === "in", importe: cent(esp),
               aprox: !!t.pendiente || !!(S.state.recurring.find(function (r) { return r.id === t.rec; }) || {}).confirmar,
               rec: t.rec || "", pendiente: t.pendiente || "" };
    }
    return {
      hay: cuentas.length > 0,
      oculto: !!S.ajuste("oculto"),
      total: cent(S.saldoTotal()),
      cuenta: cta ? { id: cta.id, nombre: cta.name } : null,
      cuentas: cuentas.map(function (a) {
        return { id: a.id, nombre: a.name, saldo: cent(S.accountBalance(a.id)), suma: !a.fueraDelTotal };
      }),
      limites: S.estadoDeLimites(S.cicloEnCurso()).filter(function (l) { return l.limite > 0; })
        .sort(function (a, b) { return b.ratio - a.ratio; }).slice(0, 8).map(function (l) {
          return { id: l.id, nombre: l.name, gastado: cent(l.gastado), tope: cent(l.limite), hasta: l.hasta || "",
                   cats: catsDe(S.limitePorId(l.id)), cuentas: l.accountIds || [] };
        }),
      prox: prox,
      frecuentes: S.gastosFrecuentes(3).map(function (g) {
        return { nota: g.nota, importe: cent(g.importe), cat: g.cat, cuenta: g.cuenta };
      }),
      /* Para preguntar «¿Lo apunto en Comida?» con la app cerrada. */
      comercios: S.comercios(),
      tengo: S.loQueYaTengo().map(function (x) { return { nota: x.nota, cent: cent(x.importe), entra: x.entra }; }),
      nombres: S.state.categories.filter(function (c) { return c.kind === "out"; }).map(function (c) { return { id: c.id, nombre: c.name }; }),
      cats: window.App.categoriasPorUso("out").slice(0, 12).map(function (c) {
        return { id: c.id, nombre: c.name, trazos: trazos(S.catIcon(c)) };
      })
    };
  }

  var ultima = null;   /* lo último que se mandó, para no repetirlo */
  var pendiente = null;

  function publicar() {
    var W = plugin();
    if (!W) return Promise.resolve(false);
    var f;
    try { f = foto(); } catch (e) { return Promise.resolve(false); }

    var firma = JSON.stringify(f);
    if (firma === ultima) return Promise.resolve(false);
    ultima = firma;
    return W.publicar({ foto: firma }).then(function () { return true; },
                                            function () { ultima = null; return false; });
  }

  /* Después de repintar se espera un poco: al teclear un importe se
     repinta en cada dígito, y lo que interesa es la cifra final. */
  function publicarLuego() {
    if (!hay()) return;
    clearTimeout(pendiente);
    pendiente = setTimeout(publicar, 700);
  }

  /* Trae lo apuntado desde el widget. Se guarda primero y se vacía la cola
     después: si algo se tuerce en medio, se vuelve a encontrar, y el id de
     cada gasto evita que entre dos veces. */
  function recoger() {
    var W = plugin();
    if (!W || typeof W.recoger !== "function") return Promise.resolve([]);
    return W.recoger().then(function (r) {
      var l = (r && r.gastos) || [];
      if (!l.length) return [];
      var puestos = S.recogerRapidos(l.map(function (g) {
        return { id: g.id, importe: g.importe / 100, cat: g.cat, cuenta: g.cuenta, nota: g.nota, fecha: g.fecha, hora: g.hora };
      }));
      if (!puestos) return [];
      ultima = null;
      return W.recogido({ ids: l.map(function (g) { return g.id; }) }).then(function () { publicar(); return puestos; },
                                                                         function () { return puestos; });
    }, function () { return []; });
  }

  /* Salir de la app es el momento en que el widget se va a ver, así que
     ahí no se espera: se manda ya. */
  function vigilar() {
    if (!hay()) return;
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        clearTimeout(pendiente);
        publicar();
      }
    });
    window.addEventListener("pagehide", function () {
      clearTimeout(pendiente);
      publicar();
    });
  }

  window.Widgets = {
    hay: hay, foto: foto, trazos: trazos, recoger: recoger,
    publicar: publicar, publicarLuego: publicarLuego, vigilar: vigilar
  };
})();
