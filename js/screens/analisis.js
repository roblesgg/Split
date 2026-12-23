/* ============================================================
   split — pantalla: Análisis

   Lo mismo que hacía, con el traje nuevo: el historial, el ahorro mes a
   mes, en qué se va, el ritmo y lo que dicen tus números.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, esc = A.esc, ui = A.ui;

  A.pagina("analisis", {
    raiz: true, barra: true, ancha: true, titulo: "Análisis",

    pinta: function () {
      var key = A.cicloVisible();
      /* La serie acaba en el ciclo que se mira, no en el de hoy. */
      var serie = S.serieDeCiclos(ui.range + ui.cicloOffset).slice(0, ui.range);
      var cats = S.byCategory(key, "out"), t = S.totals(S.txDeCiclo(key)), rate = S.savingsRate(key);
      var dias = S.dailySpend(key), sitios = S.topMerchants(key, 5), gastos = ui.anView === "gastos";
      var rayas = serie.map(function (m) { return { label: m.label, labelFull: m.labelFull, net: m.net, income: m.income, expense: m.expense }; });

      var uno = '<div data-k="uno">' + P.h2("Historial") +
          P.seg([["ahorro", "Ahorro"], ["gastos", "Gastos"]], ui.anView, "an-ve", "ve", "seg--0") +
          P.seg([["3", "3 " + A.periodos()], ["6", "6"], ["12", "12"], ["24", "24"]], String(ui.range), "an-rango", "rango", "seg--0") +
          P.panel(A.grafico("lineas", rayas, { alto: 170,
            etiqueta: gastos ? "Ingresos y gastos" : "Ahorro",
            series: gastos ? [{ key: "expense", name: "Gastos", color: "var(--chart-ink)" }, { key: "income", name: "Ingresos", color: "var(--deemphasis)" }]
                           : [{ key: "net", name: "Ahorro", color: "var(--chart-ink)" }] }) +
            (gastos ? '<div class="legend"><span class="legend__item"><span class="legend__key" style="background:var(--chart-ink)"></span>Gastos</span>' +
              '<span class="legend__item"><span class="legend__key" style="background:var(--deemphasis)"></span>Ingresos</span></div>' : "") +
            tabla("flujo", [A.Periodo(), "Ingresos", "Gastos", "Ahorro"], serie.map(function (m) {
              return [m.labelFull, A.dinero(m.income), A.dinero(m.expense), A.signo(m.net)];
            })), "panel--0 grafico", "g1") +
          P.h2("Ahorro por " + A.periodo()) + P.panel(A.grafico("columnas", rayas), "panel--0 grafico", "g2") +
          P.h2("Día a día") + P.panel(A.grafico("calor", dias) + tabla("calor", ["Día", "Gastado"],
            dias.filter(function (d) { return d.value > 0; }).map(function (d) { return [String(d.day), A.dinero(d.value)]; })), "panel--0 grafico", "g3") +
        '</div>';

      var dos = '<div data-k="dos">' + P.h2("En qué se va") +
          (cats.length ? P.panel(A.grafico("rosco", cats, { leyenda: false }) + A.grafico("reparto", cats) +
            tabla("cats", ["Categoría", "Importe", "Peso"], cats.map(function (c) {
              return [c.name, A.dinero(c.value), t.expense ? Math.round(c.value / t.expense * 100) + " %" : "0 %"];
            })), "panel--0 grafico", "g4") : P.nada("est", "Sin gastos este " + A.periodo(), "")) +
          (sitios.length ? P.h2("Dónde más gastas") + P.panel(sitios.map(function (m) {
            return '<div class="desp" data-k="s-' + esc(m.name) + '" style="padding:2px 0 14px">' + P.fila({ icono: S.catIcon(S.catById(m.categoryId)), t: m.name,
              s: A.cuantos(m.count, "vez", "veces"), v: A.dinero(m.value) }) + P.raya(m.value / sitios[0].value * 100) + '</div>';
          }).join(""), "panel--0") : "") +
        '</div>';

      var tres = '<div data-k="tres">' + P.h2("De lo que entra") + P.panel(tasa(rate, t), "panel--aire", "tasa") +
          P.h2("Lo que dicen tus números") + P.panel(lecturas(key, t, cats, rate), "panel--0") + '</div>';

      return P.cabRaiz("Análisis", P.ojo()) +
        P.panel('<div style="display:flex;align-items:center;gap:6px">' +
          P.red("back", A.Periodo() + " anterior", "an-mes", "1").replace(" cristal", "") +
          '<div style="flex:1;text-align:center;min-width:0"><div class="sw__t" data-c>' + esc(A.mayus(S.etiquetaCiclo(key))) + '</div>' +
            '<div class="sw__s" data-c>' + esc(A.dinero(t.expense)) + ' gastados</div></div>' +
          P.red("chevron", A.Periodo() + " siguiente", "an-mes", "-1", ui.cicloOffset ? "" : " disabled").replace(" cristal", "") + '</div>', "", "mes") +
        '<div class="rejilla rejilla--3">' + uno + dos + tres + '</div>';
    },
    tras: function (sec) { A.graficos(sec); }
  });

  /* La tabla con las cifras de un gráfico: lo que no se ve a ojo, o no se
     ve en absoluto, se lee. */
  function tabla(id, cols, filas) {
    var on = !!ui["tabla-" + id];
    if (!filas.length) return "";
    return P.enlace(on ? "Esconder los datos" : "Ver los datos", "an-tabla", id) +
      (on ? '<div data-k="t-' + id + '" data-nace="abre" data-pliega><div><table class="tabla"><thead><tr>' + cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join("") +
        '</tr></thead><tbody>' + filas.map(function (f) {
          return '<tr>' + f.map(function (c, i) { return i ? '<td>' + esc(c) + '</td>' : '<th scope="row">' + esc(c) + '</th>'; }).join("") + '</tr>';
        }).join("") + '</tbody></table></div></div>' : "");
  }

  function tasa(rate, t) {
    var meta = 20;
    var dice = !t.income && !t.expense ? "Todavía no hay nada apuntado."
      : rate < 0 ? "Ha salido más de lo que ha entrado."
      : rate >= meta ? "Por encima del 20 % que se suele recomendar."
      : "Al 20 % recomendado le faltan " + Math.round(meta - rate) + " puntos.";
    return '<div style="display:flex;align-items:center;gap:18px">' +
      P.aro(rate / 40 * 100, rate < 0 ? "pasado" : rate < 10 ? "cerca" : "ok", (rate < 0 ? "−" : "") + Math.abs(Math.round(rate)) + " %") +
      '<div><div class="sw__t">Lo que ahorras</div><p class="sw__s" data-c>' + esc(dice) + '</p></div></div>';
  }

  function lecturas(key, t, cats, rate) {
    var l = [], media = S.averageExpense(6), prev = S.projectedExpense(key);
    var van = key === S.cicloActual() ? S.diasCorridos(key) : 0, per = A.periodo();
    if (van >= 5 && media > 0) {
      var dif = Math.round((prev - media) / media * 100);
      l.push([Math.abs(dif) < 8 ? "info" : dif > 0 ? "warning" : "check", "Vas camino de cerrar el " + per + " en " + A.dineroCorto(prev),
        (Math.abs(dif) < 8 ? "Como tu media de los últimos 6 " + A.periodos() : "Un " + Math.abs(dif) + " % por " + (dif > 0 ? "encima" : "debajo") + " de tu media de 6 " + A.periodos()) +
          " (" + A.dineroCorto(media) + "). Sale de lo que sueles llevar gastado a estas alturas."]);
    }
    if (cats.length && t.expense > 0) {
      var parte = Math.round(cats[0].value / t.expense * 100);
      l.push([S.catIcon(S.catById(cats[0].id)) || "est", cats[0].name + " se lleva el " + parte + " % de tus gastos",
        A.dineroCorto(cats[0].value) + " de " + A.dineroCorto(t.expense) + "." + (parte > 45 ? " Es donde más margen tienes para recortar." : "")]);
    }
    if (t.income || t.expense) {
      l.push(rate < 0 ? ["warning", A.Periodo() + " en números rojos", "Has gastado " + A.dineroCorto(Math.abs(t.net)) + " más de lo que entró."]
        : [rate >= 20 ? "check" : "info", "Ahorras el " + Math.round(rate) + " % de lo que ingresas",
           rate >= 20 ? "Estás por encima de lo que se suele recomendar." : "Llegar al 20 % serían " + A.dineroCorto(t.income * 0.2) + " este " + per + "."]);
    }
    var mal = S.estadoDeLimites(S.cicloEnCurso()).filter(function (e) { return e.nivel === "pasado"; }).map(function (e) { return e.name; });
    if (mal.length) l.push(["lim", mal.length === 1 ? "Te has pasado en " + mal[0] : "Te has pasado en " + mal.length + " límites", mal.join(", ") + "."]);
    return (l.length ? l : [["info", "Aún no hay bastante", "Cuando lleves unos días apuntando, aquí te cuento lo que veo."]]).map(function (x) {
      return '<div class="lectura">' + P.insig(x[0], 20) + '<div><b>' + esc(x[1]) + '</b><span>' + esc(x[2]) + '</span></div></div>';
    }).join("");
  }

  A.wire(function () {
    A.accion("an-ve", function (v) { ui.anView = v; U.haptic("light"); A.repinta(); });
    A.accion("an-rango", function (v) { ui.range = +v; U.haptic("light"); A.repinta(); });
    A.accion("an-mes", function (v) { ui.cicloOffset = Math.max(0, ui.cicloOffset + +v); U.haptic("light"); A.repinta(); });
    A.accion("an-tabla", function (id) { ui["tabla-" + id] = !ui["tabla-" + id]; A.repinta(); });
  });
})();
