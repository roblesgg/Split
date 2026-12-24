/* ============================================================
   split — las piezas de una cuenta

   Lo que se ve dentro de una cuenta, pieza a pieza. Cuáles salen y en qué
   orden lo dice js/screens/cuenta.js. Todas reciben lo mismo y ninguna
   sabe nada de las demás:

     ctx.accId    la cuenta que estás mirando
     ctx.key      el mes en curso
     ctx.cuenta   su ficha

   La que no tiene nada que enseñar devuelve "" y no ocupa sitio.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, C = A.C, P = A.P, $$ = A.$$, esc = A.esc;

  /* ---------- gráficos ----------
     Se montan después de escribir el HTML, porque miden su hueco. Llevan
     una firma con sus datos: si no cambia, el gráfico no se rehace. */

  function grafico(tipo, datos, opts) {
    var firma = tipo + JSON.stringify(datos) + JSON.stringify(opts || {}) +
                A.ui.oculto + S.temaOscuro() + (window.innerWidth >= 700);
    return '<div class="chart-box" data-graf="' + tipo + '" data-fijo="' + esc(firma) + '" ' +
           'data-datos="' + esc(JSON.stringify(datos)) + '" ' +
           'data-opts="' + esc(JSON.stringify(opts || {})) + '"></div>';
  }

  function graficos(sec) {
    $$("[data-graf]", sec).forEach(function (n) {
      var firma = n.getAttribute("data-fijo");
      if (n.montado === firma) return;
      n.montado = firma;
      C.destroyChartsIn(n);
      n.innerHTML = "";
      var tipo = n.getAttribute("data-graf");
      var d = JSON.parse(n.getAttribute("data-datos"));
      var o = JSON.parse(n.getAttribute("data-opts"));
      if (tipo === "chispa") C.sparkline(n, d, { height: 24 });
      else if (tipo === "rosco") {
        C.donut(n, d, { format: A.dineroCorto, label: "Gastado", size: o.size || 190,
                        leyenda: o.leyenda, ariaLabel: "Reparto del gasto por categoría" });
      } else if (tipo === "columnas") {
        C.divergingColumns(n, { data: d.map(function (m) {
          return { label: m.label, labelFull: m.labelFull, value: m.net };
        }), format: A.signo, height: o.alto || 140, ariaLabel: "Ahorro mes a mes" });
      } else if (tipo === "calor") C.heatmap(n, d, { format: A.dinero });
      else if (tipo === "reparto") C.stackedBreakdown(n, d, { format: A.dinero });
      else if (tipo === "lineas") {
        C.lineChart(n, { data: d, series: o.series, format: A.dinero, smooth: true, gradient: true,
                         limpio: true, ultimoAbierto: true, thick: 3, height: o.alto || 160,
                         ariaLabel: o.etiqueta });
      }
    });
  }

  /* ---------- piezas que salen también fuera de aquí ---------- */

  /* Un límite en una línea: nombre, lo que queda y su barra. */
  function limiteBreve(l) {
    var mal = l.nivel === "pasado";
    return '<button type="button" class="ancho" data-a="limite" data-v="' + esc(l.id) + '" ' +
        'data-k="' + esc(l.id) + '" style="display:block;width:100%;padding:13px 0 16px">' +
      '<span style="display:flex;justify-content:space-between;align-items:baseline;gap:12px">' +
        '<span class="fila__t">' + esc(l.name) + '</span>' +
        '<span class="fila__v fila__v--g" data-c="' + (mal ? "rojo" : "") + '">' +
          (mal ? esc(A.justo(-l.queda) + " de más") : '<i class="ancha-solo">Quedan </i>' + esc(A.justo(l.queda))) + '</span></span>' +
      P.raya(l.pct, l.nivel) + '</button>';
  }

  /* ============================================================
     Las piezas
     ============================================================ */

  var BLOQUES = {};
  function bloque(id, pinta) { BLOQUES[id] = pinta; }

  bloque("kpis", function (ctx) {
    var serie = S.serieDeCiclos(12, ctx.accId);
    var r = S.totalesResumen(ctx.accId), antes = S.totalesResumenAnterior(ctx.accId);
    var una = function (l, k, buenoSubir) {
      var d = antes && antes[k] ? (r[k] - antes[k]) / Math.abs(antes[k]) * 100 : null;
      var sube = d > 0.5, baja = d < -0.5;
      return '<div><div class="trio__l">' + l + '</div>' +
        '<div class="trio__n" data-c>' + esc(A.justo(r[k])) + '</div>' +
        '<div class="trio__d"' + (sube || baja
            ? ' data-d="' + ((buenoSubir ? sube : baja) ? "bien" : "mal") + '" title="Frente al mismo día del mes pasado"'
            : "") + '>' +
          (sube || baja ? P.ico(sube ? "up" : "down", 13, 2.4) + Math.abs(Math.round(d)) + " %"
                        : "&nbsp;") + '</div>' +
        '<div class="trio__c">' + grafico("chispa", serie.map(function (m) { return m[k]; })) + '</div></div>';
    };
    return P.h2("En números", P.enlace(S.etiquetaResumen(), "periodo")) +
      '<div class="panel cristal panel--0 trio">' + una("Entra", "income", true) +
        una("Sale", "expense", false) + una("Ahorras", "net", true) + '</div>';
  });

  bloque("limites", function (ctx) {
    var l = S.estadoDeLimites(ctx.key).filter(function (x) {
      return !x.accountIds.length || x.accountIds.indexOf(ctx.accId) >= 0;
    }).sort(function (a, b) { return b.ratio - a.ratio; });
    return l.length ? P.h2("Límites") +
      P.panel('<div class="con-linea">' + l.map(limiteBreve).join("") + '</div>', "panel--0") : "";
  });

  bloque("objetivo", function (ctx) {
    var e = S.estadoDeObjetivo(ctx.accId, ctx.key);
    if (!e) return "";
    var mal = e.nivel === "pasado";
    return '<button type="button" class="panel cristal panel--aire ancho" data-a="cuenta-edita" data-v="' +
        esc(ctx.accId) + '"><span style="display:flex;justify-content:space-between;align-items:baseline;gap:12px">' +
      '<span class="fila__t">Tope de la cuenta</span><span class="azulejo__n" style="margin:0' +
        (mal ? ";color:var(--rojo)" : "") + '" data-c>' +
        esc(mal ? A.justo(-e.queda) + " de más" : "Quedan " + A.justo(e.queda)) + '</span></span>' +
      P.raya(e.pct, e.nivel) + '<span class="fila__s" style="margin-top:10px">' +
        esc(A.justo(e.gastado) + " de " + A.justo(e.limite)) + '</span></button>';
  });

  bloque("apartados", function (ctx) {
    var l = S.apartadosDe(ctx.accId);
    return l.length ? P.h2("Apartados") + P.panel('<div class="con-linea">' + l.map(function (ap) {
            var e = S.estadoDeApartado(ap.id);
            return '<div data-k="' + esc(ap.id) + '" style="padding:4px 0 15px">' +
              P.fila({ icono: ap.icon || "box", t: ap.name,
                s: e.nivel === "pasado" ? "Te has pasado " + A.justo(-e.saldo)
                  : "Gastado " + A.justo(e.gastado) + " de " + A.justo(e.metido),
                v: A.justo(e.saldo), vc: e.nivel === "pasado" ? "rojo" : "",
                a: "apartado", dv: ap.id }) + P.raya(e.pct, e.nivel) + '</div>';
          }).join("") + '</div>', "panel--0") : "";
  });

  bloque("categorias", function (ctx) {
    var todas = S.byCategory(ctx.key, "out", false, ctx.accId), l = todas.slice(0, 4);
    if (!l.length) return "";
    return P.h2("En qué se va", P.enlace("Análisis", "raiz", "analisis")) +
      P.panel(l.map(function (c) {
        return '<div data-k="' + esc(c.id) + '" style="padding-bottom:13px">' +
          P.fila({ icono: S.catIcon(S.catById(c.id)), t: c.name, v: A.dineroCorto(c.value),
                   a: "movs-cat", dv: c.id, cls: "fila--baja" }) +
          P.raya(c.value / l[0].value * 100) + '</div>';
      }).join(""), "panel--0");
  });

  bloque("evolucion", function (ctx) {
    var l = S.serieDeCiclos(6, ctx.accId);
    return l.some(function (m) { return m.income > 0 || m.expense > 0; })
      ? P.h2("Mes a mes") + P.panel(grafico("columnas", l), "panel--0 grafico") : "";
  });

  bloque("recientes", function (ctx) {
    var l = S.state.transactions.filter(function (t) {
      return t.accountId === ctx.accId || t.toAccountId === ctx.accId;
    }).slice(0, 12);
    return P.h2("Últimos movimientos", l.length ? P.enlace("Ver todos", "movs-cuenta", ctx.accId) : "") +
      (l.length
        ? P.panel(l.map(function (t) { return P.movimiento(t, { dia: true }); }).join(""), "panel--0")
        : P.nada("up", "Todavía nada", "Lo que apuntes en esta cuenta saldrá aquí."));
  });

  bloque("proximos", function (ctx) {
    var l = S.upcomingRecurring(99).filter(function (u) {
      return u.r.accountId === ctx.accId || u.r.toAccountId === ctx.accId;
    }).slice(0, 2);
    return l.length ? P.h2("Lo que viene", P.enlace("Ver todos", "raiz", "programados")) +
      P.panel(l.map(function (u) { return A.filaDeProximo(u.r); }).join(""), "panel--0") : "";
  });

  function pintar(id, ctx) { return BLOQUES[id] ? BLOQUES[id](ctx) || "" : ""; }

  function wire() {
    /* De cuándo son las tres cifras. */
    A.accion("periodo", function () {
      var c = S.resumenCfg();
      A.elige({ titulo: "¿De cuándo son estas cifras?",
        valor: c.periodo === "dias" ? "d" + c.dias : c.periodo,
        opciones: [{ v: "mes", t: "Este " + A.periodo() }, { v: "d7", t: "Los últimos 7 días" },
                   { v: "d30", t: "Los últimos 30 días" }, { v: "d90", t: "Los últimos 90 días" },
                   { v: "ano", t: "Este año" }, { v: "todo", t: "Desde el principio" },
                   { v: "otro", t: "Otros días", s: "Escribe cuántos" }] },
        function (v) {
          if (v === "otro") {
            var n = "";
            A.pideImporte({ titulo: "¿Cuántos días?", unidad: "días", entero: true, max: 4,
              valor: String(c.dias), alCerrar: function () {
                if (+n > 0) { S.setResumen({ periodo: "dias", dias: +n }); A.repinta(); }
              } }, function (t) { n = t; });
            return;
          }
          S.setResumen(v.charAt(0) === "d" ? { periodo: "dias", dias: +v.slice(1) } : { periodo: v });
          A.repinta();
        });
    });
  }

  /* --- lo que usan otros archivos --- */
  A.grafico = grafico;
  A.graficos = graficos;
  A.limiteBreve = limiteBreve;
  A.pintarModulo = pintar;

  A.wire(wire);
})();
