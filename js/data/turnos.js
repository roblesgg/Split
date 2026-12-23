/* ============================================================
   split — el turno de un programado

   Un turno es una vez concreta de algo que se repite: la luz de
   diciembre, la nómina de este mes. Le puede pasar una de tres cosas
   —se hace, se deja para más tarde o esta vez no— y le puede pasar
   cuando toca o antes de que toque.

   Da igual en cuál de los dos casos esté: aquí las tres funcionan igual,
   y las tres devuelven cómo deshacerlas. Un toque de más en una app de
   dinero tiene que costar otro toque, no una tarde cuadrando cuentas.
   ============================================================ */

(function () {
  "use strict";

  var D = window.Datos;

  function save() { return D.save.apply(null, arguments); }
  function sortTx() { return D.sortTx.apply(null, arguments); }
  function ymd() { return D.ymd.apply(null, arguments); }

  function copia(x) { return JSON.parse(JSON.stringify(x)); }

  function programado(id) {
    return (D.state.recurring || []).find(function (r) { return r.id === id; }) || null;
  }

  /* ---------- de qué turno se habla ---------- */

  /* { pendiente: id } es uno que ya ha llegado y espera respuesta;
     { rec: id } es la próxima vez de un programado. Si ese programado ya
     tiene uno esperando, es ese: contestar al siguiente dejando el de
     ahora colgado no es lo que quiere nadie. */
  function turnoDe(q) {
    q = q || {};
    var cola = D.pendientes(), p = null, r = null;

    if (q.pendiente) p = cola.find(function (x) { return x.id === q.pendiente; });
    if (!p && q.rec) {
      p = cola.find(function (x) { return x.fromRecurring === q.rec; }) || null;
    }
    if (p) {
      r = programado(p.fromRecurring);
      return { pendiente: p.id, rec: p.fromRecurring || null, kind: p.kind, note: p.note,
               amount: +p.amount || 0, date: p.date, categoryId: p.categoryId,
               accountId: p.accountId, toAccountId: p.toAccountId || null,
               tarifa: +p.tarifa > 0 ? +p.tarifa : 0, ciclo: p.ciclo || "",
               aplazadoHasta: p.aplazadoHasta || null };
    }

    r = programado(q.rec);
    if (!r || !D.sePuedeAdelantar(r)) return null;
    var due = D.nextDue(r);
    return { pendiente: null, rec: r.id, kind: r.kind, note: r.note,
             amount: +r.amount || 0, date: ymd(due), categoryId: r.categoryId,
             accountId: r.accountId, toAccountId: r.toAccountId || null,
             tarifa: +r.tarifa > 0 ? +r.tarifa : 0,
             ciclo: D.cicloDelMovimiento(r, due) || "", aplazadoHasta: null };
  }

  /* ---------- lo que hay que recordar para poder volver ---------- */

  function fotoDe(r) {
    return { lastPosted: r.lastPosted, lastDate: r.lastDate,
             pagadas: r.pagadas, active: r.active };
  }
  function volverA(recId, foto) {
    var r = programado(recId);
    if (!r) return;
    Object.keys(foto).forEach(function (k) { r[k] = foto[k]; });
  }

  /* Da por hecho el próximo turno de un programado sin apuntarlo. Las
     catorce pagas esconden aquí una trampa: en junio y en diciembre
     vienen dos cobros el mismo día, y adelantar el sueldo se llevaba por
     delante la extra. Se deja en la cola para el día que toca. */
  function gastarTurno(r) {
    var due = D.nextDue(r);
    var extra = null;
    if (r.cuotas) r.pagadas = (r.pagadas || 0) + 1;
    var mes = +ymd(due).slice(5, 7);
    if (r.kind === "in" && r.freq === "mensual" && D.cadaDe(r) === 1 && +r.pagas === 14 &&
        (mes === 6 || mes === 12)) {
      extra = D.movimientoDe(r, due, true);
      extra.aplazadoHasta = ymd(due);
      var para = D.cicloDelMovimiento(r, due);
      if (para) extra.ciclo = para;
      D.state.pendientes.push(extra);
    }
    D.anotarUltimo(r, due);
    if (r.cuotas && (r.pagadas || 0) >= r.cuotas) r.active = false;
    return extra;
  }

  function sacaDeLaCola(id) {
    D.state.pendientes = D.pendientes().filter(function (p) { return p.id !== id; });
  }

  /* ============================================================
     Las tres cosas que le pueden pasar
     ============================================================ */

  /* Ya está hecho, por este importe. Si aún no tocaba se apunta con la
     fecha de hoy, que es cuando se ha movido el dinero, y ese turno ya no
     vuelve a salir. */
  function hacerTurno(q, importe, ciclo) {
    var t = turnoDe(q);
    if (!t) return null;
    var v = importe != null && +importe > 0 ? Math.round(+importe * 100) / 100 : t.amount;
    if (!(v > 0)) return null;

    if (t.pendiente) {
      var i = D.pendientes().findIndex(function (x) { return x.id === t.pendiente; });
      var antes = copia(D.state.pendientes[i]);
      var mov = D.confirmarPendiente(t.pendiente, v, ciclo);
      if (!mov) return null;
      delete mov.aplazadoHasta;
      save();
      return { mov: mov, deshacer: function () {
        D.deleteTx(mov.id);
        D.state.pendientes.splice(Math.min(i, D.state.pendientes.length), 0, antes);
        save();
      } };
    }

    var r = programado(t.rec), foto = fotoDe(r);
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    var nuevo = D.movimientoDe(r, hoy, false, D.nextDue(r));
    nuevo.amount = v;
    nuevo.time = "";
    var para = ciclo !== undefined && ciclo !== null ? D.cicloValido(ciclo) : D.cicloValido(t.ciclo);
    if (para && para !== D.ciclo(nuevo.date)) nuevo.ciclo = para;
    var extra = gastarTurno(r);
    D.state.transactions.push(nuevo);
    sortTx();
    save();
    return { mov: nuevo, deshacer: function () {
      D.deleteTx(nuevo.id);
      if (extra) sacaDeLaCola(extra.id);
      volverA(r.id, foto);
      save();
    } };
  }

  /* Todavía no: que vuelva a preguntar dentro de unos días. Si aún no
     había llegado su día, pasa a la cola con la fecha que le tocaba. */
  function posponerTurno(q, dias) {
    var t = turnoDe(q);
    if (!t) return null;
    if (t.pendiente) {
      var p = D.pendientes().find(function (x) { return x.id === t.pendiente; });
      var antes = p.aplazadoHasta;
      D.aplazarPendiente(t.pendiente, dias);
      return { hasta: p.aplazadoHasta, deshacer: function () {
        if (antes) p.aplazadoHasta = antes; else delete p.aplazadoHasta;
        save();
      } };
    }

    var r = programado(t.rec), foto = fotoDe(r);
    var due = D.nextDue(r);
    var mov = D.movimientoDe(r, due, false);
    var para = D.cicloDelMovimiento(r, due);
    if (para) mov.ciclo = para;
    var extra = gastarTurno(r);
    D.state.pendientes.push(mov);
    D.aplazarPendiente(mov.id, dias);
    return { hasta: mov.aplazadoHasta, deshacer: function () {
      sacaDeLaCola(mov.id);
      if (extra) sacaDeLaCola(extra.id);
      volverA(r.id, foto);
      save();
    } };
  }

  /* Esta vez no. El programado sigue vivo y volverá a tocar cuando le
     toque: lo que se cae es solo este turno. */
  function saltarTurno(q) {
    var t = turnoDe(q);
    if (!t) return null;
    if (t.pendiente) {
      var i = D.pendientes().findIndex(function (x) { return x.id === t.pendiente; });
      var antes = copia(D.state.pendientes[i]);
      D.descartarPendiente(t.pendiente);
      return { deshacer: function () {
        D.state.pendientes.splice(Math.min(i, D.state.pendientes.length), 0, antes);
        save();
      } };
    }
    var r = programado(t.rec), foto = fotoDe(r);
    var pagadas = r.pagadas, activo = r.active;
    var extra = gastarTurno(r);
    /* Una letra que no se paga no es una letra pagada. */
    r.pagadas = pagadas;
    r.active = activo;
    save();
    return { deshacer: function () {
      if (extra) sacaDeLaCola(extra.id);
      volverA(r.id, foto);
      save();
    } };
  }

  /* ============================================================
     Los gastos apuntados desde la pantalla de inicio del móvil

     El widget no puede tocar los datos: se dibuja fuera de la app y con
     ella cerrada. Deja lo apuntado en una cola de la capa Android y la
     app lo recoge al abrirse. Cada uno trae su propio id, que se queda
     como id del movimiento: si la cola no se llegara a vaciar, la segunda
     vez se ve que ya está y no se apunta dos veces.
     ============================================================ */

  function recogerRapidos(lista) {
    var puestos = [];
    (lista || []).forEach(function (g) {
      if (!g || !g.id || !(+g.importe > 0)) return;
      if (D.state.transactions.some(function (t) { return t.id === g.id; })) return;
      var cuenta = D.cuentaPorId(g.cuenta) || (D.cuentasVivas()[0] || D.state.accounts[0]);
      var cat = D.catExacta(g.cat);
      if (!cuenta) return;
      var tx = D.addTx({
        kind: "out", amount: +g.importe, accountId: cuenta.id,
        categoryId: cat && cat.kind === "out" ? cat.id : "otros",
        note: g.nota || "", date: /^\d{4}-\d{2}-\d{2}$/.test(g.fecha) ? g.fecha : ymd(new Date()),
        time: g.hora || "",
        ciclo: D.cicloSugerido(/^\d{4}-\d{2}-\d{2}$/.test(g.fecha) ? g.fecha : ymd(new Date()))
      });
      tx.id = g.id;
      puestos.push(tx);
    });
    if (puestos.length && !save()) {
      /* No ha cabido: se quita de memoria y se queda en la cola. */
      var ids = puestos.map(function (t) { return t.id; });
      D.state.transactions = D.state.transactions.filter(function (t) {
        return ids.indexOf(t.id) < 0;
      });
      return null;
    }
    return puestos;
  }

  /* Los que más repites, para apuntarlos de un toque desde el widget: el
     mismo sitio con el mismo importe, dos veces por lo menos en los
     últimos tres meses. Lo programado no cuenta, que ya se apunta solo. */
  function gastosFrecuentes(n) {
    var desde = new Date();
    desde.setDate(desde.getDate() - 90);
    var d0 = ymd(desde), g = {};
    D.state.transactions.forEach(function (t) {
      if (t.kind !== "out" || t.fromRecurring || D.esAjuste(t) || t.date < d0) return;
      var a = D.cuentaPorId(t.accountId);
      if (!a || a.archivada) return;
      var nota = String(t.note || "").trim() || D.catById(t.categoryId).name;
      var k = nota.toLowerCase() + "|" + t.amount;
      var x = g[k] || (g[k] = { nota: nota, importe: t.amount, cat: t.categoryId, cuenta: t.accountId, veces: 0, ultimo: "" });
      x.veces++;
      if (t.date > x.ultimo) { x.ultimo = t.date; x.cat = t.categoryId; x.cuenta = t.accountId; }
    });
    var vistos = {};
    return Object.keys(g).map(function (k) { return g[k]; })
      .filter(function (x) { return x.veces > 1; })
      .sort(function (a, b) { return b.veces - a.veces || (a.ultimo < b.ultimo ? 1 : -1); })
      .filter(function (x) {
        var k = x.nota.toLowerCase();
        return vistos[k] ? false : (vistos[k] = true);
      }).slice(0, n || 3);
  }

  /* --- lo que se lleva el espacio común --- */
  D.gastosFrecuentes = gastosFrecuentes;
  D.turnoDe = turnoDe;
  D.hacerTurno = hacerTurno;
  D.posponerTurno = posponerTurno;
  D.saltarTurno = saltarTurno;
  D.recogerRapidos = recogerRapidos;
})();
