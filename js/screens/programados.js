/* ============================================================
   split — pantallas: Programados, uno por dentro y cuando avisa
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, esc = A.esc, ui = A.ui;

  var DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

  /* ---------- cada cuánto, en palabras ---------- */

  function ritmo(r) {
    var n = S.cadaDe(r), quedan = S.cuotasQueQuedan(r), t;
    if (S.esDiario(r)) t = n === 1 ? "Cada día" : "Cada " + n + " días";
    else if (S.esSemanal(r)) {
      var l = S.diasDe(r).map(function (i) { return DIAS[i]; });
      t = l.length === 7 ? "Cada día"
        : "Cada " + (l.length > 1 ? l.slice(0, -1).join(", ") + " y " : "") + l[l.length - 1];
      if (n > 1) t = "Cada " + n + " semanas, " + l.join(" y ");
    } else t = n === 12 ? "Cada año" : n === 1 ? "Cada mes" : "Cada " + n + " meses";
    if (quedan != null) t += quedan ? ", quedan " + quedan : ", pagado del todo";
    return t;
  }

  function importeTxt(r, t) {
    var varia = r.confirmar || S.esAbierto(r), v = S.importeEsperado(t || { rec: r.id, amount: r.amount, tarifa: r.tarifa });
    if (!(v > 0)) return "¿?";
    if (ui.oculto) return A.TAPA;
    return (varia && !ui.oculto ? "~" : "") + (ui.oculto ? "" : r.kind === "in" ? "+" : r.kind === "out" ? "−" : "") + A.justo(v);
  }

  function insigFecha(f) {
    return '<span class="insig insig--fecha" aria-hidden="true"><b>' + f.getDate() + '</b><i>' +
      S.MONTHS_SHORT[f.getMonth()] + '</i></span>';
  }

  /* La fila corta, para el Inicio y los módulos. */
  function filaDeProximo(r) {
    var f = S.nextDue(r);
    return P.fila({ icono: r.kind === "transfer" ? "swap" : S.catIcon(S.catById(r.categoryId)),
                    t: r.note, s: A.diaDicho(f), v: importeTxt(r), vc: r.kind === "in" ? "entra" : "",
                    a: "programado", dv: r.id, k: r.id });
  }

  function hecho(r) { return r.kind === "in" ? "Ya lo he cobrado" : r.kind === "transfer" ? "Ya está hecho" : "Ya lo he pagado"; }

  function noHecho(t) { return t.kind === "in" ? "No lo he cobrado" : t.kind === "transfer" ? "No se ha hecho" : "No lo he pagado"; }

  /* ---------- lo que espera respuesta ---------- */

  function tarjetaPendiente(p) {
    var t = S.turnoDe({ pendiente: p.id }), v = S.importeEsperado(t);
    return '<div class="aviso-g tarjeta" data-k="p-' + esc(p.id) + '" data-pliega>' +
      '<div class="aviso-g__a"><span>' + esc(p.note + ", " + A.diaEnFrase(p.date)) + '</span><span>' +
        (t.tarifa ? "Por horas" : "Por confirmar") + '</span></div>' +
      '<div class="aviso-g__b"><span class="aviso-g__n" data-c>' +
        (v > 0 ? (ui.oculto ? "" : "~") + esc(A.justo(v)) : "¿Cuánto?") + '</span>' +
        P.boton("Confirmar", "aviso-pendiente", p.id, "boton--claro") + '</div>' +
      /* A la vista: escondido detrás de «Confirmar» nadie encuentra el no. */
      '<div class="aviso-g__c">' + P.enlace(noHecho(t), "turno-no", p.id) + P.enlace("Posponer", "turno-luego", p.id) + '</div></div>';
  }

  A.pagina("programados", {
    raiz: true, barra: true, ancha: true, titulo: "Programados",
    pinta: function () {
      var cola = S.pendientesDeHoy(), ids = cola.map(function (p) { return p.id; });
      var luego = S.pendientes().filter(function (p) { return ids.indexOf(p.id) < 0; });
      var l = (S.state.recurring || []).filter(function (r) { return r.active; })
        .map(function (r) { return { r: r, f: S.nextDue(r) }; }).sort(function (a, b) { return a.f - b.f; });
      var fuera = (S.state.recurring || []).filter(function (r) { return !r.active; });
      var m = S.recurringMonthly();

      return P.cabRaiz("Programados", P.red("plus", "Nuevo programado", "programado-nuevo")) +
        (l.length ? '<p class="nota" style="margin:0 8px" data-k="mes">' + esc("Al mes salen " + A.justo(Math.round(m.expense)) +
          " y entran " + A.justo(Math.round(m.income))) + '</p>' : "") +
        '<div data-k="cola">' + cola.map(tarjetaPendiente).join("") + '</div>' +
        (luego.length ? P.panel(luego.map(P.pendiente).join(""), "", "luego") : "") +
        (l.length
          ? P.panel('<div class="con-linea">' + l.map(function (x) {
              return '<div data-k="' + esc(x.r.id) + '" data-pliega>' +
                P.fila({ insig: insigFecha(x.f), t: x.r.note,
                  s: ritmo(x.r) + (x.r.avisar ? ", avisa" : "") +
                     (S.cuentasVivas().length > 1 ? ", " + S.nombreCuenta(x.r.accountId) : ""),
                  v: importeTxt(x.r), vc: x.r.kind === "in" ? "entra" : "", a: "programado", dv: x.r.id }) +
                '<div class="fila__pie" style="margin-left:65px">' + P.enlace(hecho(x.r), "turno-ya", x.r.id) + '</div></div>';
            }).join("") + '</div>', "", "lista")
          : P.nada("rep", "Nada programado", "La nómina, el alquiler, la luz. Lo que se repite se apunta solo.",
              P.enlace("Añadir el primero", "programado-nuevo"))) +
        (fuera.length ? '<div data-k="fuera">' + P.h2("En pausa") + P.panel(fuera.map(function (r) {
          return P.fila({ icono: "pause", t: r.note, s: ritmo(r), v: importeTxt(r), vc: "suave",
                          a: "programado", dv: r.id, k: r.id });
        }).join(""), "panel--0") + '</div>' : "");
    }
  });

  /* ============================================================
     Uno por dentro
     ============================================================ */

  var ANTES = [[0, "Ese día"], [1, "1 día"], [2, "2 días"], [7, "1 sem."]];

  function unidadDe(d) { return !d.freq ? "" : d.freq === "diario" ? "dia" : d.freq === "semanal" ? "semana" : +d.cada === 12 ? "ano" : "mes"; }

  /* Nace en blanco: lo que viene puesto parece elegido, y así se programaban
     cosas en la categoría o el día que no eran. Con una sola cuenta no hay nada
     que elegir. */
  function nuevo(kind) {
    var l = S.cuentasVivas();
    return { kind: kind || "out", note: "", amount: "", tarifa: "", modo: "fijo",
      categoryId: "", accountId: l.length === 1 ? l[0].id : "", toAccountId: "",
      freq: "", cada: 1, weekdays: [], prox: "", day: 1, pagas: 12, adelantado: false,
      avisar: false, antes: 1, hora: S.ajuste("hora"), confirmar: false, cuotas: "", active: true };
  }

  A.pagina("programado", {
    titulo: "Programado",
    nace: function (p) {
      var r = p.id && S.state.recurring.find(function (x) { return x.id === p.id; });
      if (!r) return { d: nuevo(p.kind), abierto: null };
      var f = S.ymd(S.nextDue(r));
      return { abierto: null, prox0: f, d: { kind: r.kind, note: r.note, amount: A.importeDesde(r.amount),
        tarifa: A.importeDesde(r.tarifa), modo: r.tarifa > 0 ? "hora" : "fijo",
        categoryId: r.categoryId, accountId: r.accountId,
        toAccountId: r.toAccountId || r.accountId, freq: r.freq, cada: S.cadaDe(r), weekdays: S.diasDe(r),
        prox: f, day: r.day, pagas: +r.pagas === 14 ? 14 : 12, adelantado: !!r.adelantado, avisar: !!r.avisar,
        antes: +r.antes || 0, hora: r.hora || "09:00", confirmar: !!(r.confirmar || r.importeAbierto),
        cuotas: r.cuotas ? String(r.cuotas) : "", active: r.active } };
    },

    pinta: function (p, e) {
      var d = e.d, r = p.id && S.state.recurring.find(function (x) { return x.id === p.id; });
      if (p.id && !r) return null;
      var tras = d.kind === "transfer", c = S.catExacta(d.categoryId) || { id: "", name: "" }, madre = c.parentId ? S.catById(c.parentId) : c;
      var hijas = tras || !c.id ? [] : S.hijasDe(madre.id), mensual = d.freq === "mensual" && +d.cada < 12;
      var u = unidadDe(d), n = u === "ano" ? 1 : d.cada, horas = d.kind === "in" && d.modo === "hora";
      var suyo = d.prox && S.ciclo(d.prox), sig = d.prox && S.cicloQueEmpieza(d.prox), fijo = !d.avisar && !d.confirmar;

      return { d:
        P.cab(r ? "Programado" : "Nuevo programado",
              r ? P.enlace("Borrar", "pr-borra", r.id, "enlace--malo") : "") +
        P.seg([["out", "Gasto"], ["in", "Ingreso"], ["transfer", "Traspaso"]], d.kind, "pr-tipo", "tipo") +
        P.panel('<div class="campos-2">' +
          P.campo({ l: "Nombre", v: d.note, i: "pr-nombre", max: 32,
                    marca: d.kind === "in" ? "Ej. nómina" : tras ? "Ej. ahorro" : "Ej. alquiler" }) +
          (horas ? P.campoImporte("Por hora, €", d.tarifa, "pr-tarifa")
                 : P.campoImporte(d.confirmar ? "Más o menos, €" : "Importe, €", d.amount, "pr-importe")) +
          '</div>', "panel--campo") +
        P.panel(P.desplegables([
          tras ? null : { k: "cat", l: "Categoría", v: madre.name, a: "pr-cat",
            ops: A.categoriasPorUso(d.kind).map(function (x) { return { t: x.name, v: x.id, on: x.id === madre.id }; }) },
          hijas.length ? { k: "sub", l: "Subcategoría", v: c.parentId ? c.name : "Ninguna", a: "pr-sub",
            ops: hijas.map(function (x) { return { t: x.name, v: x.id, on: x.id === d.categoryId }; }) } : null,
          { k: "cta", l: tras ? "Sale de" : "Cuenta", v: d.accountId && S.nombreCuenta(d.accountId), a: "pr-cta", ops: A.opsCuenta(d.accountId) },
          tras ? { k: "cta2", l: "Entra en", v: d.toAccountId && S.nombreCuenta(d.toAccountId), a: "pr-cta2", ops: A.opsCuenta(d.toAccountId) } : null,
          { k: "prox", l: "Día", v: d.prox && A.diaDicho(d.prox), toca: "pr-dia" }
        ], e.abierto)) +
        P.cada(n, u) +
        (d.freq === "semanal"
          ? '<div class="fichas--7" style="margin-top:10px" data-k="dias">' + P.fichas(DIAS.map(function (x, i) {
              return { t: S.DOW_SHORT[i], v: i, on: d.weekdays.indexOf(i) >= 0, etq: x };
            }), "pr-sem") + '</div>' : "") +
        P.panel(
          P.sw("Avisarme antes", d.avisar ? "A las " + d.hora.replace(/^0/, "")
              : d.confirmar ? "Ahora te lo pregunta al abrir la app" : "Se apuntará solo ese día", d.avisar, "pr-avisa") +
          (d.avisar
            ? '<div data-k="av" data-nace="abre" data-pliega><div class="fichas--4" style="padding-bottom:10px">' +
                P.fichas(ANTES.map(function (a) { return { t: a[1], v: a[0], on: +d.antes === a[0] }; }), "pr-antes") + '</div>' +
              P.desplegables([{ k: "hora", l: "A qué hora", v: d.hora.replace(/^0/, ""), toca: "pr-hora" }], e.abierto)
                .replace('class="desp"', 'class="desp" style="border-top:1px solid var(--linea)"') +
              '</div>'
            : "") +
          /* A la vista aunque no se pueda aún: si no, nadie sabe que existe. */
          (horas ? "" : P.sw("Importe variable", fijo ? "Activa antes «Avisarme antes»" : "Te preguntará la cantidad cada vez",
                             d.confirmar, "pr-varia", "", "varia", fijo)),
          "", "aviso") +
        (d.kind === "in" ? P.panel(
          P.sw("Cobro por horas", "Te pregunta cuántas has echado y hace la cuenta", horas, "pr-horas") +
          (mensual && d.prox ? P.sw("Cuenta para el mes siguiente", d.adelantado
              ? "Lo del " + A.diaEnFrase(d.prox).replace(/^el /, "") + " contará para " + S.nombreCiclo(sig)
              : "Ahora cuenta para " + S.nombreCiclo(suyo), d.adelantado, "pr-adelanta") : "") +
          (mensual && +d.cada === 1 ? P.sw("Catorce pagas", "Con extra en junio y en diciembre", +d.pagas === 14, "pr-pagas") : ""),
          "", "cobro") : "") +
        (d.kind === "out" ? P.panel(P.desplegables([{ k: "cuotas", l: "Cuántas veces", toca: "pr-cuotas",
            v: d.cuotas ? d.cuotas + (r && r.pagadas ? ", van " + r.pagadas : "") : "Siempre" }], null), "", "cuotas") : "") +
        (r ? '<div class="dos" style="margin-top:14px" data-k="fin">' +
              (r.active ? P.boton("Esta vez no", "turno-salta", r.id, "cristal") : '<span></span>') +
              P.boton(r.active ? "Poner en pausa" : "Reanudar", "pr-pausa", r.id, "cristal") + '</div>' : ""),
        pie: P.falta(faltan(d)) +
          P.cta(r ? "Guardar" : "Crear", "pr-guarda", "", { apagado: !vale(d) }) };
    }
  });

  /* Lo que queda por rellenar, en el orden en que se ve. */
  function faltan(d) {
    var tras = d.kind === "transfer", horas = d.kind === "in" && d.modo === "hora";
    return [!String(d.note).trim() && "el nombre",
      horas ? !(A.valorImporte(d.tarifa) > 0) && "cuánto te pagan la hora"
            : !(A.valorImporte(d.amount) > 0 || d.confirmar) && "el importe",
      !tras && !d.categoryId && "la categoría",
      !d.accountId && (tras ? "de dónde sale" : "la cuenta"),
      tras && (!d.toAccountId || d.toAccountId === d.accountId) && "dónde entra",
      !d.prox && "el día", !d.freq && "cada cuánto"].filter(Boolean);
  }
  function vale(d) { return !faltan(d).length; }

  function guarda(h) {
    var d = h.e.d, horas = d.kind === "in" && d.modo === "hora";
    if (!vale(d)) return;
    var varia = horas || d.confirmar;
    var o = { kind: d.kind, note: d.note, amount: horas ? 0 : A.valorImporte(d.amount),
      categoryId: d.kind === "transfer" ? "otros" : d.categoryId, accountId: d.accountId,
      toAccountId: d.kind === "transfer" ? d.toAccountId : null, freq: d.freq, cada: d.cada,
      weekdays: d.weekdays, pagas: d.kind === "in" && d.freq === "mensual" && +d.cada === 1 ? d.pagas : 12,
      adelantado: d.kind === "in" && d.freq === "mensual" && d.adelantado, confirmar: varia,
      importeAbierto: varia && (horas || !(A.valorImporte(d.amount) > 0)),
      tarifa: horas ? A.valorImporte(d.tarifa) : null, hora: d.hora, avisar: d.avisar, antes: d.antes,
      cuotas: d.kind === "out" && +d.cuotas > 0 ? +d.cuotas : null };
    var id = h.p.id, r = id ? S.updateRecurring(id, o) : S.addRecurring(o);
    /* Solo se recoloca si se ha tocado el calendario: hacerlo sin que
       nadie lo pida podría saltarse un turno o repetirlo. */
    if (!id || d.tocado) {
      S.empezarEn(r, d.prox);
      if (d.freq === "mensual") S.updateRecurring(r.id, { day: d.day });
    }
    S.runRecurring();
    A.sincronizarAvisos({ pedir: d.avisar });
    A.vigilarLimites();
    U.haptic("success");
    A.vuelve();
    U.toast(id ? "Guardado" : r.note + ", programado");
  }

  /* ============================================================
     Cuando avisa: ¿cuánto es?
     ============================================================ */

  var PLAZOS = [1, 2, 3, 7];

  function pregunta(t) {
    if (t.tarifa) return "¿Cuántas horas has echado?";
    return t.kind === "in" ? "¿Cuánto has cobrado?" : "¿Cuánto es?";
  }
  function cuando(t) {
    var hoy = S.ymd(new Date()), q = t.kind === "in" ? "se cobra" : t.kind === "transfer" ? "se pasa" : "se paga";
    return t.date < hoy ? "tocaba " + A.diaEnFrase(t.date) : q + " " + A.diaEnFrase(t.date);
  }

  function propone(e) {
    var t = S.turnoDe(e.q), v = t ? S.importeEsperado(t) : 0;
    e.txt = v > 0 ? A.importeDesde(t.tarifa ? Math.round(v / t.tarifa * 4) / 4 : v) : "";
    e.puesto = !!e.txt;
    e.media = !!(t && t.rec && S.mediaCobradaDe(t.rec) > 0);
    e.ciclo = undefined;
    e.posponer = false;
  }

  A.pagina("aviso", {
    titulo: "Confirmar",
    nace: function (p) {
      var e = { q: { pendiente: p.pendiente, rec: p.rec } };
      propone(e);
      e.posponer = !!p.posponer;
      return e;
    },
    pinta: function (p, e) {
      var t = S.turnoDe(e.q);
      if (!t) return null;
      var v = A.valorImporte(e.txt), total = t.tarifa ? Math.round(v * t.tarifa * 100) / 100 : v;
      var suyo = S.ciclo(t.pendiente ? t.date : S.ymd(new Date())), mes = e.ciclo !== undefined ? (e.ciclo || suyo) : (t.ciclo || suyo);
      var hoy = new Date();
      return { lleno: true, d:
        '<div style="display:flex;justify-content:flex-end">' + P.red("close", "Cerrar", "volver") + '</div>' +
        '<h1 class="hoja__t" style="font-size:clamp(20px,3.5vh,26px);line-height:1.2">' + esc(t.note) + " " + esc(cuando(t)) + '.<br>' +
          pregunta(t) + '</h1>' +
        '<div class="lleno__m">' + P.tecleada(A.textoImporte(e.txt), t.tarifa ? "h" : "€", 84, !e.txt) +
          '<p class="bajo" data-c>' + esc(t.tarifa ? "A " + S.money(t.tarifa) + " la hora, " + S.money(total)
            : e.puesto ? (e.media ? "La media de otras veces" : "Lo que tenías previsto") : S.nombreCuenta(t.accountId)) + '</p></div>' +
        (t.kind === "in" && !e.posponer
          ? P.tira(P.fichas([suyo, S.addMonths(suyo, 1)].map(function (k) {
              return { t: "Para " + S.nombreCiclo(k), v: k, on: k === mes };
            }), "av-mes"), "mes").replace("class=\"tira\"", 'class="tira" style="justify-content:center;margin-bottom:12px"') : "") +
        (e.posponer
          ? P.panel('<div class="con-linea">' + PLAZOS.map(function (n) {
              var f = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n);
              return P.fila({ t: n === 1 ? "Mañana" : n === 7 ? "En una semana" : "En " + n + " días",
                              v: n === 1 ? "" : A.diaDicho(f), vcls: "fila__v--s", a: "av-plazo", dv: n, cls: "fila--baja" });
            }).join("") + '</div>', "", "plazos")
          : '<div data-k="teclas">' + P.teclas("av-tecla") + '</div>') +
        '<div style="margin-top:12px">' + P.cta(total > 0 ? "Confirmar " + S.money(total) : "Confirmar", "av-ok", "",
            { apagado: !(total > 0) }) + '</div>' +
        '<div class="dos" style="margin-top:10px">' +
          P.boton(e.posponer ? "No posponer" : "Posponer", "av-posponer", "", "cristal") +
          P.boton(t.pendiente && t.date <= S.ymd(hoy) ? noHecho(t) : "Esta vez no", "av-no", "", "cristal boton--malo") + '</div>' };
    }
  });

  function abrirAviso(q) {
    if (!S.turnoDe(q)) { U.toast("Eso ya está contestado"); return; }
    A.abre("aviso", q);
  }

  /* Se van pasando de uno en uno: contestar tres seguidas es más fácil
     que una lista con tres casillas. */
  function sigue(h, r, dice) {
    A.sincronizarAvisos();
    var aviso = A.vigilarLimites(), e = h.e, otro = S.pendientesDeHoy()[0];
    U.haptic("success");
    if (otro && h.p.seguir) { e.q = { pendiente: otro.id }; propone(e); A.repinta(); }
    else A.vuelve();
    U.toast(aviso || dice, { actionLabel: "Deshacer", onAction: function () {
      r.deshacer(); A.sincronizarAvisos(); A.vigilarLimites(); A.repinta();
    } });
  }

  /* ============================================================ */

  function wire() {
    var h = function () { return A.actual(); }, d = function () { return A.actual().e.d; };
    var y = function (o) {
      Object.keys(o).forEach(function (k) { d()[k] = o[k]; });
      U.haptic("light");
      A.cambia({ abierto: null });
    };
    A.accion("programado", function (id, n) { A.abre("programado", { id: id }, n.closest(".fila") || n); });
    A.accion("programado-nuevo", function (v, n) { A.abre("programado", {}, n); });
    A.accion("aviso-pendiente", function (id) { A.abre("aviso", { pendiente: id, seguir: true }); });

    /* «Ya está hecho» desde la fila: si el importe cambia cada vez, se
       pregunta; si no, se apunta y se puede deshacer. */
    A.accion("turno-ya", function (id) {
      var r = S.state.recurring.find(function (x) { return x.id === id; });
      if (!r) return;
      if (r.confirmar || S.esAbierto(r) || !(r.amount > 0)) { A.abre("aviso", { rec: id }); return; }
      var x = S.hacerTurno({ rec: id });
      if (!x) return;
      sincroniza(x, r.note + ", apuntado");
    });
    A.accion("turno-luego", function (id) { A.abre("aviso", { pendiente: id, posponer: true }); });
    A.accion("turno-no", function (id) {
      var t = S.turnoDe({ pendiente: id }), x = t && t.pendiente === id && S.saltarTurno({ pendiente: id });
      if (x) sincroniza(x, t.note + ", quitado");
    });
    A.accion("turno-salta", function (id) {
      var r = S.state.recurring.find(function (x) { return x.id === id; }), cual = S.turnoDe({ rec: id });
      var x = S.saltarTurno({ rec: id });
      if (!x) return;
      A.vuelve();
      sincroniza(x, r.note + ", esta vez no" + (cual ? " (" + A.diaDicho(cual.date).toLowerCase() + ")" : ""));
    });
    function sincroniza(x, dice) {
      var aviso = A.vigilarLimites();
      A.sincronizarAvisos();
      U.haptic("success");
      A.repinta();
      U.toast(aviso || dice, { actionLabel: "Deshacer", onAction: function () {
        x.deshacer(); A.sincronizarAvisos(); A.vigilarLimites(); A.repinta();
      } });
    }

    /* ---------- el formulario ---------- */
    A.accion("pr-tipo", function (k) {
      if (k === d().kind) return;
      y({ kind: k, categoryId: k === "transfer" ? "otros" : "", modo: "fijo" });
    });
    A.entrada("pr-nombre", function (v) {
      var antes = !d().note.trim();
      d().note = v;
      if (antes !== !v.trim()) A.repinta();
    });
    A.accion("pr-importe", function () {
      A.pideImporte({ titulo: "Importe", valor: d().amount }, function (t) { d().amount = t; A.repinta(); });
    });
    A.accion("pr-tarifa", function () {
      A.pideImporte({ titulo: "Cuánto te pagan la hora", valor: d().tarifa }, function (t) { d().tarifa = t; A.repinta(); });
    });
    A.accion("pr-cat", function (id) { y({ categoryId: id }); });
    A.accion("pr-sub", function (id) { y({ categoryId: d().categoryId === id ? S.catById(id).parentId : id }); });
    A.accion("pr-cta", function (id) { y({ accountId: id }); });
    A.accion("pr-cta2", function (id) { y({ toAccountId: id }); });
    A.accion("pr-dia", function () {
      A.pideDia({ titulo: d().freq ? "¿Qué día toca la próxima vez?" : "¿Qué día?", valor: d().prox, min: S.ymd(new Date()) }, function (f) {
        var w = S.dowMon(S.parseYmd(f)), l = d().weekdays;
        y({ tocado: true, prox: f, day: +f.slice(8), weekdays: l.indexOf(w) >= 0 ? l : l.length > 1 ? l.concat([w]).sort() : [w] });
      });
    });
    A.accion("pr-sem", function (v) {
      var l = d().weekdays.slice(), i = l.indexOf(+v);
      if (i >= 0 && l.length > 1) l.splice(i, 1); else if (i < 0) l.push(+v);
      l.sort(function (a, b) { return a - b; });
      /* La próxima vez se va al primer día marcado que venga. */
      var f = S.parseYmd(S.ymd(new Date()));
      while (l.indexOf(S.dowMon(f)) < 0) f.setDate(f.getDate() + 1);
      y({ tocado: true, weekdays: l, prox: S.ymd(f) });
    });
    A.accion("pr-avisa", function () { y({ avisar: !d().avisar, confirmar: d().avisar ? false : d().confirmar }); });
    A.accion("pr-antes", function (v) { y({ antes: +v }); });
    A.accion("pr-varia", function () {
      if (!d().avisar && !d().confirmar) { U.haptic("light"); U.toast("Activa antes «Avisarme antes»"); return; }
      y({ confirmar: !d().confirmar });
    });
    A.accion("pr-hora", function () {
      A.pideHora({ valor: d().hora, titulo: "¿A qué hora te aviso?" }, function (t) { d().hora = t; A.repinta(); });
    });
    A.accion("pr-horas", function () { y({ modo: d().modo === "hora" ? "fijo" : "hora" }); });
    A.accion("pr-adelanta", function () { y({ adelantado: !d().adelantado }); });
    A.accion("pr-pagas", function () { y({ pagas: +d().pagas === 14 ? 12 : 14 }); });
    A.accion("pr-cuotas", function () {
      A.pideImporte({ titulo: "¿Cuántas veces en total?", unidad: "veces", entero: true, valor: d().cuotas,
                      pista: "Bórralo si no se acaba nunca" }, function (t) { d().cuotas = t; A.repinta(); });
    });
    A.accion("pr-guarda", function () { guarda(h()); });
    A.accion("pr-pausa", function (id) {
      var r = S.toggleRecurring(id);
      S.runRecurring();
      A.sincronizarAvisos();
      U.haptic("light");
      A.vuelve();
      U.toast(r.note + (r.active ? ", en marcha otra vez" : ", en pausa"));
    });
    A.accion("pr-borra", function (id) {
      var i = S.state.recurring.findIndex(function (x) { return x.id === id; }), r = S.state.recurring[i];
      S.deleteRecurring(id);
      A.sincronizarAvisos();
      A.vuelve();
      U.toast(r.note + ", borrado", { actionLabel: "Deshacer", onAction: function () {
        S.state.recurring.splice(i, 0, r); S.save(); A.sincronizarAvisos(); A.repinta();
      } });
    });

    /* ---------- «Cada N», aquí y en los límites ---------- */
    var TOPE = { dia: 365, semana: 52, mes: 11, ano: 1 };
    function periodo(n, u) {
      n = Math.max(1, Math.min(n, TOPE[u]));
      if (h().id === "programado") {
        var l = d().weekdays;
        if (!d().prox) { y({ tocado: true, freq: u === "dia" ? "diario" : u === "semana" ? "semanal" : "mensual", cada: u === "ano" ? 12 : n }); return; }
        var w = S.dowMon(S.parseYmd(d().prox));
        y({ tocado: true, freq: u === "dia" ? "diario" : u === "semana" ? "semanal" : "mensual",
            cada: u === "ano" ? 12 : n, weekdays: l.indexOf(w) >= 0 ? l : [w], day: d().freq === "mensual" ? d().day : +d().prox.slice(8) });
      } else y({ unidad: u, cada: n });
    }
    var U0 = function () { return h().id === "programado" ? unidadDe(d()) : d().unidad; };
    var N0 = function () { return U0() === "ano" ? 1 : +d().cada; };
    A.accion("cada-mas", function () { periodo(N0() + 1, U0()); });
    A.accion("cada-menos", function () { periodo(N0() - 1, U0()); });
    A.accion("cada-unidad", function (u) { periodo(N0(), u); });

    /* ---------- contestar ---------- */
    A.accion("av-tecla", function (k) {
      var e = h().e, txt = e.puesto && k !== "del" ? "" : e.txt;
      U.haptic("light");
      A.cambia({ txt: A.teclaImporte(txt, k), puesto: false });
    });
    A.accion("av-mes", function (k) { U.haptic("light"); A.cambia({ ciclo: k }); });
    A.accion("av-posponer", function () { U.haptic("light"); A.cambia({ posponer: !h().e.posponer }); });
    A.accion("av-ok", function () {
      var x = h(), t = S.turnoDe(x.e.q), v = A.valorImporte(x.e.txt);
      if (!t || !(v > 0)) return;
      var r = S.hacerTurno(x.e.q, t.tarifa ? Math.round(v * t.tarifa * 100) / 100 : v,
                           x.e.ciclo !== undefined ? x.e.ciclo : t.ciclo);
      if (r) sigue(x, r, t.note + ", " + S.money(r.mov.amount));
    });
    A.accion("av-plazo", function (n) {
      var x = h(), t = S.turnoDe(x.e.q), r = S.posponerTurno(x.e.q, +n);
      if (r) sigue(x, r, t.note + ", te pregunto " + A.diaEnFrase(r.hasta));
    });
    A.accion("av-no", function () {
      var x = h(), t = S.turnoDe(x.e.q), r = S.saltarTurno(x.e.q);
      if (r) sigue(x, r, t.note + ", esta vez no");
    });
  }

  /* ============================================================
     Las alarmas del móvil
     ============================================================ */

  /* `pedir` solo va cuando se acaba de guardar algo que quiere avisar: es
     el único momento en que pedir el permiso se entiende. */
  function sincronizarAvisos(opts) {
    var V = window.Avisos;
    if (!V || !V.hay()) return;
    var pedir = !!(opts && opts.pedir), quiere = V.lista(S).length > 0;
    if (!quiere) { V.sincronizar(S); return; }
    V.permitido().then(function (ok) {
      if (ok || !pedir) return ok;
      return V.pedirPermiso().then(function (dado) {
        if (!dado) U.toast("Sin permiso de notificaciones no puedo avisarte. Se da en los ajustes del móvil.", { duration: 6000 });
        return dado;
      });
    }).then(function (ok) {
      if (!ok) return;
      V.sincronizar(S);
      return V.alarmasExactas().then(function (a) {
        if (a.exactas || !a.sePuedePedir || ui.avisadoDeAlarmas || !pedir) return;
        ui.avisadoDeAlarmas = true;
        U.toast("El móvil puede retrasar los avisos", { duration: 9000, actionLabel: "Arreglarlo",
                                                         onAction: V.pedirAlarmasExactas });
      });
    });
  }

  /* --- lo que usan otros archivos --- */
  A.ritmoDe = ritmo;
  A.filaDeProximo = filaDeProximo;
  A.abrirAviso = abrirAviso;
  A.sincronizarAvisos = sincronizarAvisos;

  A.wire(wire);
})();
