/* ============================================================
   split — recordatorios
   Sin build: script clásico, expone window.Avisos

   El aviso tiene que llegar con la app cerrada, así que lo lleva la capa
   Android; aquí solo se decide QUÉ avisos hacen falta y qué dicen.

   La lista se manda entera cada vez que cambia algo. Actualizar avisos
   sueltos daría un estado que hay que conciliar, y no merece la pena para
   un puñado de alarmas: recalcular es más corto y no deja restos de
   programados que ya se borraron.

   Cada aviso es un instante concreto. Los semanales iban antes por día de
   la semana y Android los repetía solo, pero así avisaban también de lo
   que ya habías marcado como hecho.
   ============================================================ */

(function () {
  "use strict";

  /* Cuántos turnos por delante se dejan puestos de cada programado. */
  var VUELTAS = 8;

  function plugin() {
    var P = window.Capacitor && window.Capacitor.Plugins;
    var R = P && P.Recordatorio;
    return (R && typeof R.programar === "function") ? R : null;
  }

  function hay() { return !!plugin(); }

  /* ¿Están permitidas las notificaciones ahora mismo? */
  function permitido() {
    var R = plugin();
    if (!R) return Promise.resolve(false);
    return R.disponible().then(function (r) { return !!(r && r.permitido); },
                               function () { return false; });
  }

  function pedirPermiso() {
    var R = plugin();
    if (!R || typeof R.pedirPermiso !== "function") return Promise.resolve(false);
    return R.pedirPermiso().then(function (r) { return !!(r && r.permitido); },
                                 function () { return false; });
  }

  /* Tener permiso para notificar no basta: desde Android 12 la alarma
     puede ser «inexacta» y el sistema correrla horas para ahorrar
     batería. En un aviso de «hoy cobras, dime cuánto» eso es la
     diferencia entre servir y no servir. */
  function alarmasExactas() {
    var R = plugin();
    if (!R || typeof R.alarmasExactas !== "function") {
      return Promise.resolve({ exactas: true, sePuedePedir: false });
    }
    return R.alarmasExactas().then(function (r) {
      return { exactas: !!(r && r.exactas), sePuedePedir: !!(r && r.sePuedePedir) };
    }, function () { return { exactas: true, sePuedePedir: false }; });
  }

  /* Lleva a la pantalla del sistema donde se conceden. No hay diálogo:
     Android obliga a pasar por ajustes. */
  function pedirAlarmasExactas() {
    var R = plugin();
    if (!R || typeof R.pedirAlarmasExactas !== "function") return Promise.resolve();
    return R.pedirAlarmasExactas().then(function () {}, function () {});
  }

  /* ---------- qué avisos hacen falta ---------- */

  var CUANDO = { 0: "hoy", 1: "mañana", 2: "en 2 días", 7: "en una semana" };

  function instante(dia, hora) {
    var h = String(hora || "09:00").split(":");
    return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), +h[0] || 0, +h[1] || 0).getTime();
  }

  /* Con el ojito puesto, la notificación tampoco cuenta cifras. */
  function texto(S, r) {
    var tapado = S.ajuste("oculto");
    if (r.tarifa > 0) return "Dime cuántas horas has echado y lo apunto.";
    if (r.confirmar || S.esAbierto(r)) {
      var v = S.mediaCobradaDe(r.id) || +r.amount || 0;
      return (r.kind === "in" ? "¿Cuánto has cobrado?" : "¿Cuánto es?") +
             (v > 0 && !tapado ? " Suele ser " + S.money(v) + "." : "");
    }
    var q = r.kind === "in" ? "Entra" : r.kind === "transfer" ? "Pasa" : "Sale";
    return q + (tapado ? "" : "n " + S.money(r.amount)) +
           (r.kind === "in" ? " en " : " de ") + S.nombreCuenta(r.accountId) + ".";
  }

  function lista(S, ahora) {
    ahora = ahora || Date.now();
    var l = [];
    if (S.ajuste("avisoProgramados")) {
      (S.state.recurring || []).forEach(function (r) {
        if (!r.active || !r.avisar) return;
        var antes = +r.antes || 0, quedan = r.cuotas ? r.cuotas - (r.pagadas || 0) : VUELTAS;
        S.proximasFechas(r, Math.min(VUELTAS, quedan)).forEach(function (f) {
          var dia = new Date(f.getFullYear(), f.getMonth(), f.getDate() - antes);
          var ts = instante(dia, r.hora);
          if (ts <= ahora) return;
          l.push({ rec: r.id, pendiente: "", cuando: ts, pregunta: !!(r.confirmar || S.esAbierto(r)),
                   titulo: r.note + ", " + (CUANDO[antes] || "en " + antes + " días"), texto: texto(S, r) });
        });
      });
    }
    /* Lo que dejaste para otro día avisa ese día, aunque el programado no
       tenga aviso: posponer es pedir que te lo recuerden. */
    S.pendientes().forEach(function (p) {
      if (!p.aplazadoHasta) return;
      var r = (S.state.recurring || []).find(function (x) { return x.id === p.fromRecurring; });
      var ts = instante(S.parseYmd(p.aplazadoHasta), (r && r.hora) || S.ajuste("hora"));
      if (ts <= ahora) return;
      l.push({ rec: p.fromRecurring || "", pendiente: p.id, cuando: ts, pregunta: true,
               titulo: p.note + ", pendiente", texto: "Lo dejaste para hoy. Confírmalo o pásalo a otro día." });
    });
    return l.sort(function (a, b) { return a.cuando - b.cuando; }).slice(0, 100);
  }

  /* Recalcula y manda la lista. Se llama al arrancar y cada vez que se
     toca un programado. */
  function sincronizar(S) {
    var R = plugin();
    if (!R) return Promise.resolve(0);
    return R.programar({ avisos: lista(S) }).then(function (res) {
      return (res && res.programados) || 0;
    }, function () { return 0; });
  }

  window.Avisos = {
    hay: hay,
    lista: lista,
    permitido: permitido,
    pedirPermiso: pedirPermiso,
    alarmasExactas: alarmasExactas,
    pedirAlarmasExactas: pedirAlarmasExactas,
    sincronizar: sincronizar
  };
})();
