/* ============================================================
   split — pantallas: Movimientos y uno por dentro

   La lista va por meses, con su buscador y sus filtros. Buscar mira en
   todos los meses a la vez: quien busca «gasolina» no sabe en cuál fue.

   Tocar uno lo abre para cambiarlo ahí mismo. No hay una ficha que se lee
   y otra que se edita: es la misma, y lo que se cambia se ve.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, esc = A.esc, ui = A.ui;

  /* ---------- qué movimientos salen ---------- */

  function coincide(t, q) {
    var c = S.catById(t.categoryId);
    var texto = [t.note, c.name, S.nombreLargo(t.categoryId), t.memo, S.nombreCuenta(t.accountId)]
      .concat((t.tags || []).map(function (id) { var g = S.tagById(id); return g ? g.name : ""; }))
      .join(" ").toLowerCase();
    if (texto.indexOf(q) >= 0) return true;
    /* «43,20» también se busca. */
    return /^[\d.,]+$/.test(q) && S.num2.format(t.amount).indexOf(q) >= 0;
  }

  function lista(e) {
    var q = e.q.trim().toLowerCase();
    var l = (q ? S.state.transactions : S.txDeCiclo(e.key)).map(function (t) { return { t: t }; });
    /* Lo que está por confirmar también se ve: si no, el sueldo del día 25
       no aparecería por ningún lado hasta decir cuánto fue. */
    S.pendientes().forEach(function (p) {
      if (q || S.cicloDeMov(p) === e.key) l.push({ t: p, espera: true });
    });
    return l.filter(function (x) {
      var t = x.t;
      if (e.tipo && t.kind !== e.tipo) return false;
      if (e.cuenta && t.accountId !== e.cuenta && t.toAccountId !== e.cuenta) return false;
      if (e.cat) {
        var r = S.raizDe(t.categoryId);
        if (t.kind === "transfer" || (t.categoryId !== e.cat && !(r && r.id === e.cat))) return false;
      }
      return !q || coincide(t, q);
    }).sort(function (a, b) {
      if (a.t.date !== b.t.date) return a.t.date < b.t.date ? 1 : -1;
      var x = a.t.time || "", y = b.t.time || "";
      if (x && y && x !== y) return x < y ? 1 : -1;
      return (b.t.createdAt || 0) - (a.t.createdAt || 0);
    });
  }

  /* En un ordenador, al lado de la lista: en qué se ha ido lo que se está
     viendo. Tocar una deja solo esa. */
  function enQueSeVa(l) {
    var por = {}, total = 0;
    l.forEach(function (x) {
      if (x.espera || x.t.kind !== "out" || x.t.tras) return;
      var r = S.raizDe(x.t.categoryId) || S.catById(x.t.categoryId);
      if (r.sistema) return;
      por[r.id] = (por[r.id] || 0) + x.t.amount;
      total += x.t.amount;
    });
    var ids = Object.keys(por).sort(function (a, b) { return por[b] - por[a]; }).slice(0, 7);
    if (ids.length < 2) return "";
    return '<div data-k="reparto">' + P.h2("En qué se va") + P.panel(ids.map(function (id) {
      return '<button type="button" class="ancho reparto" data-k="' + esc(id) + '"' + P.a("movs-cat", id) + '>' +
        '<span class="reparto__t"><span>' + esc(S.catById(id).name) + '</span><b data-c>' + esc(A.dinero(por[id])) + '</b></span>' +
        P.raya(por[id] / total * 100) + '</button>';
    }).join(""), "panel--0 panel--aire") + '</div>';
  }

  A.pagina("movs", {
    barra: true, ancha: true, titulo: "Movimientos",
    nace: function (p) {
      return { q: "", tipo: null, cuenta: p.cuenta || null, cat: p.cat || null,
               key: p.key || S.cicloEnCurso(), tope: 120 };
    },

    pinta: function (p, e) {
      var l = lista(e), q = e.q.trim();
      var t = S.totals(l.map(function (x) { return x.t; }));
      var dias = [], por = {};
      l.slice(0, e.tope).forEach(function (x) {
        if (!por[x.t.date]) { por[x.t.date] = []; dias.push(x.t.date); }
        por[x.t.date].push(x);
      });

      var filtros = [{ t: "Gastos", v: "out", on: e.tipo === "out" },
                     { t: "Ingresos", v: "in", on: e.tipo === "in" }];
      var chapas = P.fichas(filtros, "movs-tipo") +
        (e.cat ? P.fichas([{ t: S.catById(e.cat).name + "  ×", v: "", on: true, k: "cat" }], "movs-sincat") : "") +
        (S.state.accounts.length > 1
          ? P.fichas(S.state.accounts.map(function (a) {
              return { t: a.name, v: a.id, on: e.cuenta === a.id, k: a.id };
            }), "movs-cta") : "");

      return P.cab("Movimientos") + '<div class="movs"><div class="movs__lado">' +
        '<label class="buscar cristal">' + P.ico("search", 21) +
          '<input type="search" data-i="movs-q" id="movsQ" placeholder="Buscar" autocomplete="off" ' +
            'aria-label="Buscar movimientos" value="' + esc(e.q) + '">' +
          (e.q ? '<button type="button" class="red" style="width:40px;height:44px" data-a="movs-limpia" ' +
                 'data-k="x" aria-label="Borrar la búsqueda">' + P.ico("close", 17) + '</button>' : "") +
        '</label>' +
        P.tira(chapas, "filtros") +
        '<div class="mes" style="padding:8px 0 0 6px" data-k="mes"><div style="flex:1;min-width:0">' +
            '<b data-c style="display:block">' + esc(q ? "Resultados" : A.mayus(S.etiquetaCiclo(e.key))) + '</b>' +
            '<span class="fila__s" data-c>' + esc("Salen " + A.dinero(t.expense) + ", entran " + A.dinero(t.income)) +
            '</span></div>' +
          (q ? "" :
            '<button type="button" data-a="movs-mes" data-v="-1" aria-label="' + A.Periodo() + ' anterior">' +
              P.ico("back", 20, 2.2) + '</button>' +
            '<button type="button" data-a="movs-mes" data-v="1" aria-label="' + A.Periodo() + ' siguiente">' +
              P.ico("chevron", 20, 2.2) + '</button>') + '</div>' + (A.pc() ? enQueSeVa(l) : "") + '</div>' +
        '<div class="movs__lista" data-k="' + (q ? "busca" : e.key) + '">' +
          dias.map(function (d) {
            var neto = S.totals(por[d].map(function (x) { return x.t; })).net;
            return '<div data-k="' + d + '"><div class="dia-t"><h2>' + esc(A.diaDicho(d)) + '</h2>' +
              '<span data-c>' + (neto ? esc(A.signo(neto)) : "") + '</span></div>' +
              P.panel(por[d].map(function (x) {
                return x.espera ? P.pendiente(x.t) : P.movimiento(x.t, { cuenta: !e.cuenta, columnas: true });
              }).join(""), "panel--0") + '</div>';
          }).join("") +
          (l.length > e.tope ? P.enlace("Ver más", "movs-mas", "", "enlace--ancho") : "") +
          (l.length ? "" : '<div style="margin-top:16px">' +
            P.nada("search", q || e.tipo || e.cuenta || e.cat ? "Nada con ese filtro" : "Nada este " + A.periodo(), "",
              q || e.tipo || e.cuenta || e.cat ? P.enlace("Quitar filtros", "movs-todo") : "") + '</div>') +
        '</div></div>';
    }
  });

  /* ============================================================
     Un movimiento por dentro
     ============================================================ */

  function borrador(t) {
    return { kind: t.kind, amount: A.importeDesde(t.amount), categoryId: t.categoryId,
             accountId: t.accountId, toAccountId: t.toAccountId || null, note: t.note,
             memo: t.memo || "", date: t.date, time: t.time || "", ciclo: t.ciclo || "",
             tags: (t.tags || []).slice(), attachments: (t.attachments || []).slice(),
             /* null deja que lo decida la categoría; "" es «fuera a propósito» */
             apartadoId: t.apartadoId || (t.kind === "out" ? "" : null) };
  }

  A.pagina("mov", {
    titulo: "Movimiento",
    nace: function (p) {
      var t = S.state.transactions.find(function (x) { return x.id === p.id; });
      return { d: t ? borrador(t) : null, abierto: null };
    },

    pinta: function (p, e) {
      var t = S.state.transactions.find(function (x) { return x.id === p.id; });
      if (!t || !e.d) return null;
      var d = e.d, tras = d.kind === "transfer";
      /* El traspaso de otra persona toca una cuenta suya que aquí no se ve:
         se mira y ya. */
      if (t.tras && t.por) return P.cab("Traspaso") +
        '<div style="margin-top:18px">' + P.tecleada(A.textoImporte(d.amount), "€", 72) + '</div>' +
        '<p class="quien">' + esc((t.quien || "La otra persona") + (d.kind === "in" ? " lo metió" : " lo sacó") + " " + A.diaEnFrase(t.date)) + '</p>' +
        P.nota("Viene de otra cuenta de " + esc(t.quien || "la otra persona") + ". Solo quien lo hizo puede cambiarlo o borrarlo.");
      return {
        d: P.cab(tras ? "Traspaso" : d.kind === "in" ? "Ingreso" : "Gasto",
                 P.enlace("Borrar", "mov-borra", t.id, "enlace--malo")) +
          '<button type="button" class="ancho" data-a="mov-importe" aria-label="Cambiar importe" ' +
            'style="display:block;width:100%;margin-top:18px">' +
            P.tecleada(A.textoImporte(d.amount), "€", 72) + '</button>' +
          '<p class="quien">' + esc((t.fromRecurring ? "Salió de un programado" : t.por ? "Lo apuntó " + (t.quien || "la otra persona") : "Lo apuntaste tú") +
            (t.time ? " a las " + t.time : "")) + '</p>' +
          P.panel(P.campo({ l: "Nombre", v: d.note, i: "mov-nombre", marca: S.catById(d.categoryId).name }),
                  "panel--campo") +
          P.panel(P.desplegables(A.camposDeMovimiento(d, e.abierto), e.abierto)) +
          P.panel(P.campo({ l: "Nota", v: d.memo, i: "mov-memo", marca: "Añadir una nota", area: true }) +
                  A.fotosHtml(d), "panel--campo"),
        pie: P.cta("Guardar cambios", "mov-guarda", "", {
          apagado: !(A.valorImporte(d.amount) > 0) || (tras && d.accountId === d.toAccountId) })
      };
    },
    tras: function (sec, p, e) { if (e.d) A.cargarFotos(e.d); }
  });

  /* ============================================================ */

  function wire() {
    var e = function () { return A.actual().e; };
    A.accion("movs-tipo", function (v) { U.haptic("light"); A.cambia({ tipo: e().tipo === v ? null : v }); });
    A.accion("movs-cta", function (v) { U.haptic("light"); A.cambia({ cuenta: e().cuenta === v ? null : v }); });
    A.accion("movs-cat", function (v) { A.cambia({ cat: v }); });
    A.accion("movs-sincat", function () { A.cambia({ cat: null }); });
    A.accion("movs-todo", function () { A.cambia({ q: "", tipo: null, cuenta: null, cat: null }); $("#movsQ").value = ""; });
    A.accion("movs-limpia", function () { $("#movsQ").value = ""; A.cambia({ q: "" }); });
    A.accion("movs-mas", function () { A.cambia({ tope: e().tope + 200 }); });
    A.accion("movs-mes", function (v) { U.haptic("light"); A.cambia({ key: S.addMonths(e().key, +v), tope: 120 }); });
    var reloj = null;
    A.entrada("movs-q", function (v) {
      clearTimeout(reloj);
      reloj = setTimeout(function () { if (A.actual().id === "movs") A.cambia({ q: v, tope: 120 }); }, 140);
    });
    A.accion("movs-cuenta", function (id, n) { A.abre("movs", { cuenta: id }, n); });
    A.accion("movs-cat", function (id, n) {
      var h = A.actual();
      A.abre("movs", { cat: id, cuenta: h.id === "cuenta" ? h.p.id : null,
                       key: h.id === "analisis" ? A.cicloVisible() : null }, n);
    });

    A.entrada("mov-nombre", function (v) { e().d.note = v; });
    A.entrada("mov-memo", function (v) { e().d.memo = v; });
    A.accion("mov-importe", function () {
      var d = e().d;
      A.pideImporte({ titulo: "Importe", valor: d.amount }, function (t) { d.amount = t; A.repinta(); });
    });
    A.accion("mov-guarda", function () {
      var h = A.actual(), d = h.e.d;
      S.updateTx(h.p.id, A.datosDeMovimiento(d));
      A.vigilarLimites();
      U.haptic("success");
      A.vuelve();
      U.toast("Cambios guardados");
    });
    A.accion("mov-borra", function (id) {
      var t = S.deleteTx(id);
      if (!t) return;
      U.haptic("light");
      A.vuelve();
      U.toast(t.note + ", borrado", { actionLabel: "Deshacer", onAction: function () {
        S.restoreTx(t); A.repinta();
      } });
    });
  }

  A.wire(wire);
})();
