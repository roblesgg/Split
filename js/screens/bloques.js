/* ============================================================
   split — los módulos de una cuenta

   El panel de una cuenta no es una lista fija: cada una tiene los
   módulos que quieras y en el orden que quieras. Aquí está el catálogo:
   cuáles existen, cómo se llaman y qué pintan. Todos reciben lo mismo y
   ninguno sabe nada de los demás:

     ctx.accId    la cuenta que estás mirando
     ctx.key      el mes en curso
     ctx.cuenta   su ficha
     ctx.arg      lo que va detrás de los dos puntos en «limite:lim-gas»

   Añadir uno es escribir una función aquí. Los nombres son los que ya
   estaban guardados en los paneles de cada uno, y no se cambian.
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
          esc(A.justo(Math.abs(l.queda)) + (mal ? " de más" : "")) + '</span></span>' +
      P.raya(l.pct, l.nivel) + '</button>';
  }

  /* Y uno a lo grande, con el ritmo que te queda por día. */
  function limiteGrande(l) {
    var mal = l.nivel === "pasado", dias = l.diasQuedan + 1;
    return '<button type="button" class="panel cristal panel--aire ancho" data-a="limite" data-v="' +
        esc(l.id) + '">' +
      '<span style="display:flex;justify-content:space-between;align-items:baseline;gap:12px">' +
        '<span class="fila__t">' + esc(l.name) + '</span>' +
        '<span class="azulejo__n" style="margin:0' + (mal ? ";color:var(--rojo)" : "") + '" data-c>' +
          esc(mal ? A.justo(-l.queda) + " de más" : "Quedan " + A.justo(l.queda)) + '</span></span>' +
      P.raya(l.pct, l.nivel) +
      '<span class="fila__s" style="margin-top:10px">' + esc(A.justo(l.gastado) + " de " +
        A.justo(l.limite) + (mal || l.porDia <= 0 ? "" : ", " + A.dinero(l.porDia) + " al día " +
          (dias === 1 ? "hoy" : "los " + dias + " que quedan"))) + '</span></button>';
  }

  /* ============================================================
     El catálogo
     ============================================================ */

  var BLOQUES = {};
  function bloque(id, def) { BLOQUES[id] = def; }

  /* Los botones van siempre arriba, bajo las tarjetas. El nombre se queda
     porque hay paneles guardados que lo llevan. */
  bloque("acciones", { nombre: "Botones rápidos", fijo: true, render: function () { return ""; } });

  bloque("kpis", {
    nombre: "Ingresos, gastos y ahorro",
    sub: "Las tres cifras del periodo, comparadas con el mes pasado",
    render: function (ctx) {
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
    }
  });

  bloque("limites", {
    nombre: "Tus límites",
    sub: "Una barra por límite, con lo que te queda",
    render: function (ctx) {
      var l = S.estadoDeLimites(ctx.key).filter(function (x) {
        return !x.accountIds.length || x.accountIds.indexOf(ctx.accId) >= 0;
      }).sort(function (a, b) { return b.ratio - a.ratio; });
      return P.h2("Límites", P.enlace("Nuevo", "limite-nuevo")) +
        (l.length
          ? P.panel('<div class="con-linea">' + l.map(limiteBreve).join("") + '</div>', "panel--0")
          : P.nada("lim", "Sin límites", "Un tope con nombre: cuánto y en qué. Avisa, nunca bloquea."));
    }
  });

  bloque("limite", {
    nombre: "Un límite",
    sub: "El que elijas, a lo grande",
    opciones: function () {
      return S.limites().map(function (l) {
        return { id: "limite:" + l.id, nombre: l.name, sub: "Límite, " + S.textoAmbitoCortoLimite(l) };
      });
    },
    nombreDe: function (arg) { var l = arg && S.limitePorId(arg); return l ? l.name : "Un límite"; },
    render: function (ctx) {
      var e = ctx.arg ? S.estadoDeLimite(ctx.arg, ctx.key) : null;
      return e ? limiteGrande(e) : "";
    }
  });

  bloque("apurado", {
    nombre: "El límite más apurado",
    sub: "Solo uno: el que está más cerca del tope",
    render: function (ctx) {
      var e = S.limiteMasApurado(ctx.key);
      return e ? limiteGrande(e) : "";
    }
  });

  bloque("objetivo", {
    nombre: "Tope de esta cuenta",
    sub: "Cuánto puedes sacar de aquí al mes",
    render: function (ctx) {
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
    }
  });

  bloque("apartados", {
    nombre: "Apartados",
    sub: "Lo que tienes reservado dentro de esta cuenta",
    render: function (ctx) {
      var l = S.apartadosDe(ctx.accId);
      return P.h2("Apartados", P.enlace("Nuevo", "apartado-nuevo", ctx.accId)) +
        (l.length
          ? P.panel('<div class="con-linea">' + l.map(function (ap) {
              var e = S.estadoDeApartado(ap.id);
              return '<div data-k="' + esc(ap.id) + '" style="padding:4px 0 15px">' +
                P.fila({ icono: ap.icon || "box", t: ap.name,
                  s: e.nivel === "pasado" ? "Te has pasado " + A.justo(-e.saldo)
                    : "Gastado " + A.justo(e.gastado) + " de " + A.justo(e.metido),
                  v: A.justo(e.saldo), vc: e.nivel === "pasado" ? "rojo" : "",
                  a: "apartado", dv: ap.id }) + P.raya(e.pct, e.nivel) + '</div>';
            }).join("") + '</div>', "panel--0")
          : P.nada("", "", "Separa dinero sin moverlo: 200 € para gasolina siguen en la cuenta, pero ya no cuentan como libres."));
    }
  });

  bloque("categorias", {
    nombre: "En qué se te va",
    sub: "Las categorías en las que más gastas este mes",
    render: function (ctx) {
      var todas = S.byCategory(ctx.key, "out", false, ctx.accId), l = todas.slice(0, 4);
      if (!l.length) return "";
      return P.h2("En qué se va", P.enlace("Análisis", "raiz", "analisis")) +
        P.panel(l.map(function (c) {
          return '<div data-k="' + esc(c.id) + '" style="padding-bottom:13px">' +
            P.fila({ icono: S.catIcon(S.catById(c.id)), t: c.name, v: A.dineroCorto(c.value),
                     a: "movs-cat", dv: c.id, cls: "fila--baja" }) +
            P.raya(c.value / l[0].value * 100) + '</div>';
        }).join(""), "panel--0");
    }
  });

  bloque("anillo", {
    nombre: "Gasto por categoría",
    sub: "El reparto del mes, de un vistazo",
    render: function (ctx) {
      var l = S.byCategory(ctx.key, "out", false, ctx.accId);
      return l.length ? P.h2("Gasto por categoría") +
        P.panel(grafico("rosco", l.slice(0, 8)), "panel--0 grafico") : "";
    }
  });

  bloque("evolucion", {
    nombre: "Mes a mes",
    sub: "Lo que ahorraste en los últimos seis meses",
    render: function (ctx) {
      var l = S.serieDeCiclos(6, ctx.accId);
      return l.some(function (m) { return m.income > 0 || m.expense > 0; })
        ? P.h2("Mes a mes") + P.panel(grafico("columnas", l), "panel--0 grafico") : "";
    }
  });

  bloque("calor", {
    nombre: "Día a día",
    sub: "Un cuadradito por día: cuanto más oscuro, más gastaste",
    render: function (ctx) {
      var l = S.dailySpend(ctx.key, ctx.accId);
      return l.some(function (d) { return d.value > 0; })
        ? P.h2("Día a día") + P.panel(grafico("calor", l), "panel--0 grafico") : "";
    }
  });

  bloque("comercios", {
    nombre: "Dónde más gastas",
    sub: "Los nombres que más suman",
    render: function (ctx) {
      var l = S.topMerchants(ctx.key, 5, ctx.accId);
      return l.length ? P.h2("Dónde más gastas") + P.panel(l.map(function (m) {
        return P.fila({ icono: S.catIcon(S.catById(m.categoryId)), t: m.name,
                        s: A.cuantos(m.count, "vez", "veces"), v: A.dineroCorto(m.value) });
      }).join(""), "panel--0") : "";
    }
  });

  bloque("recientes", {
    nombre: "Últimos movimientos",
    sub: "Lo último que has apuntado aquí",
    render: function (ctx) {
      var l = S.state.transactions.filter(function (t) {
        return t.accountId === ctx.accId || t.toAccountId === ctx.accId;
      }).slice(0, 5);
      return P.h2("Movimientos", l.length ? P.enlace("Ver todos", "movs-cuenta", ctx.accId) : "") +
        (l.length
          ? P.panel(l.map(function (t) { return P.movimiento(t, { dia: true }); }).join(""), "panel--0")
          : P.nada("up", "Todavía nada", "Lo que apuntes en esta cuenta saldrá aquí."));
    }
  });

  bloque("proximos", {
    nombre: "Lo que viene",
    sub: "Los próximos cobros y pagos de esta cuenta",
    render: function (ctx) {
      var l = S.upcomingRecurring(99).filter(function (u) {
        return u.r.accountId === ctx.accId || u.r.toAccountId === ctx.accId;
      }).slice(0, 4);
      return l.length ? P.h2("Lo que viene", P.enlace("Ver todos", "raiz", "programados")) +
        P.panel(l.map(function (u) { return A.filaDeProximo(u.r); }).join(""), "panel--0") : "";
    }
  });

  /* ---------- lo que necesita la pantalla de la cuenta ---------- */

  function base(id) { return String(id || "").split(":")[0]; }
  function arg(id) { var i = String(id || "").indexOf(":"); return i < 0 ? null : id.slice(i + 1); }

  function nombre(id) {
    var b = BLOQUES[base(id)];
    return !b ? id : b.nombreDe ? b.nombreDe(arg(id)) : b.nombre;
  }

  /* Devuelve "" si no existe —un panel guardado puede nombrar uno que ya
     no está— o si no tiene nada que enseñar. */
  function pintar(id, ctx) {
    var b = BLOQUES[base(id)];
    return b ? b.render({ accId: ctx.accId, key: ctx.key, cuenta: ctx.cuenta, arg: arg(id) }) || "" : "";
  }

  /* La lista de los que no están puestos. Se queda abierta al añadir: quien
     pone uno suele poner dos. */
  function elegir(accId) {
    A.hoja({
      etiqueta: "Añadir módulo",
      pinta: function () {
        var ya = S.panelDe(accId), l = [];
        Object.keys(BLOQUES).forEach(function (id) {
          var b = BLOQUES[id];
          if (b.fijo) return;
          (b.opciones ? b.opciones() : [{ id: id, nombre: b.nombre, sub: b.sub }]).forEach(function (o) {
            if (ya.indexOf(o.id) < 0) l.push(o);
          });
        });
        return '<p class="hoja__t" style="padding-bottom:6px">Añadir módulo</p>' +
          (l.length ? l.map(function (o) {
            return '<button type="button" class="opcion ancho" data-pliega data-k="' + esc(o.id) +
              '" data-a="modulo-pon" data-v="' + esc(o.id) + '"><span class="fila__x">' +
              '<span class="fila__t">' + esc(o.nombre) + '</span><span class="fila__s fila__s--larga">' +
              esc(o.sub) + '</span></span>' + P.ico("plus", 21) + '</button>';
          }).join("") : '<p class="hoja__s">Ya los tienes todos puestos.</p>') +
          P.cta("Listo", "hoja-cierra");
      },
      viva: true
    });
  }

  /* ============================================================
     Arrastrar

     Se arrastra por las tres rayas y no por el cuerpo: si no, no se podría
     desplazar la lista. Los vecinos se apartan a la vista, y al soltar se
     guarda el orden que hay en pantalla.
     ============================================================ */

  function arrastrar(lista, accId) {
    if (!lista || lista.oye) return;
    lista.oye = true;
    lista.addEventListener("pointerdown", function (e) {
      var asa = e.target.closest("[data-arrastrar]");
      if (!asa) return;
      var n = asa.closest(".colocar"), y0 = e.clientY, movido = false;
      asa.setPointerCapture(e.pointerId);
      e.preventDefault();

      function vecino(v, antes) {
        var arriba = v.getBoundingClientRect().top, mio = n.getBoundingClientRect().top;
        n.style.transform = "";
        var base0 = n.getBoundingClientRect().top;
        lista.insertBefore(n, antes ? v : v.nextSibling);
        y0 += n.getBoundingClientRect().top - base0;
        A.anima(v, [{ transform: "translateY(" + (arriba - v.getBoundingClientRect().top) + "px)" },
                    { transform: "none" }], 260);
        U.haptic("light");
        return mio;
      }
      function mueve(ev) {
        var dy = ev.clientY - y0;
        if (!movido && Math.abs(dy) < 5) return;
        movido = true;
        n.classList.add("colocar--vuela");
        n.style.transform = "translateY(" + dy + "px)";
        var r = n.getBoundingClientRect(), medio = r.top + r.height / 2;
        var a = n.previousElementSibling, b = n.nextElementSibling, ra = a && a.getBoundingClientRect(),
            rb = b && b.getBoundingClientRect();
        if (a && medio < ra.top + ra.height / 2) vecino(a, true);
        else if (b && medio > rb.top + rb.height / 2) vecino(b, false);
        n.style.transform = "translateY(" + (ev.clientY - y0) + "px)";
      }
      function suelta() {
        asa.removeEventListener("pointermove", mueve);
        asa.removeEventListener("pointerup", suelta);
        asa.removeEventListener("pointercancel", suelta);
        var era = n.style.transform;
        n.style.transform = "";
        n.classList.remove("colocar--vuela");
        if (era) A.anima(n, [{ transform: era }, { transform: "none" }], 240);
        if (!movido) return;
        /* Los fijos no se ven al colocar, pero siguen en su lista. */
        var fijos = S.panelDe(accId).filter(function (m) { return !seColoca(m); });
        S.setPanel(accId, fijos.concat($$(".colocar", lista).map(function (x) {
          return x.getAttribute("data-modulo");
        })));
      }
      asa.addEventListener("pointermove", mueve);
      asa.addEventListener("pointerup", suelta);
      asa.addEventListener("pointercancel", suelta);
    });
  }

  function seColoca(id) { var b = BLOQUES[base(id)]; return !!b && !b.fijo; }

  function wire() {
    A.accion("modulo-pon", function (id) {
      var accId = A.actual().p.id;
      S.ponerBloque(accId, id);
      U.haptic("light");
      A.repinta();
    });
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
  A.moduloNombre = nombre;
  A.moduloSeColoca = seColoca;
  A.elegirModulo = elegir;
  A.arrastrarModulos = arrastrar;

  A.wire(wire);
})();
