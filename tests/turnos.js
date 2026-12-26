/* ============================================================
   split — hacer, posponer y saltar un turno

   Lo que se comprueba aquí es que ninguna de las tres cosas apunte dos
   veces, que ninguna se coma nada por el camino y que «Deshacer» deje
   todo exactamente como estaba. Exactamente: se compara el estado entero.
   ============================================================ */

var t = require("./ayuda");

var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
             "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
var CORTOS = ["ene", "feb", "mar", "abr", "may", "jun",
              "jul", "ago", "sep", "oct", "nov", "dic"];

var REAL = Date;
function congelar(iso) {
  var F = REAL.parse(iso);
  function D2() {
    if (arguments.length === 0) return new REAL(F);
    return new (Function.prototype.bind.apply(REAL, [null].concat([].slice.call(arguments))))();
  }
  D2.prototype = REAL.prototype;
  D2.now = function () { return F; };
  D2.parse = REAL.parse;
  D2.UTC = REAL.UTC;
  global.Date = D2;
}
congelar("2026-12-23T12:00:00");

var cabe = true;
var win = t.cargar(
  ["js/core/dates.js", "js/data/ciclo.js", "js/data/catalog.js",
   "js/data/accounts.js", "js/data/categories.js", "js/data/apartados.js",
   "js/data/limites.js", "js/data/tx.js", "js/data/recurring.js",
   "js/data/pendientes.js", "js/data/select.js", "js/data/budget.js",
   "js/data/turnos.js"],
  { Datos: { MONTHS: MESES, MONTHS_SHORT: CORTOS, state: null,
             save: function () { return cabe; },
             eur: { format: function (v) { return v + " €"; } } } });
var D = win.Datos;

function limpio() {
  D.state = {
    ciclo: { dia: 1 },
    categories: D.DEFAULT_CATEGORIES.slice(),
    accounts: [{ id: "banco", name: "Banco", opening: 0 }],
    apartados: [], transactions: [], pendientes: [],
    recurring: [], goals: [], tags: [], limites: [],
    income: { mode: "auto", manual: 0, months: 3 }
  };
}
function foto() { return JSON.stringify(D.state); }

function luz(extra) {
  return D.addRecurring(Object.assign({
    note: "Luz", amount: 54, day: 24, freq: "mensual",
    categoryId: "hogar", accountId: "banco"
  }, extra || {}));
}

module.exports = function () {
  t.grupo("la luz, el día antes de que toque");
  limpio();
  var r = luz();
  var antes = foto();
  t.es("el turno es el de mañana", D.turnoDe({ rec: r.id }).date, "2026-12-24");

  var h = D.hacerTurno({ rec: r.id }, 61.2);
  t.es("se apunta lo que se ha dicho", D.state.transactions[0].amount, 61.2);
  t.es("con la fecha de hoy", D.state.transactions[0].date, "2026-12-23");
  t.es("lo siguiente ya es enero", D.ymd(D.nextDue(r)), "2027-01-24");
  congelar("2026-12-24T12:00:00");
  D.runRecurring();
  t.es("y mañana no vuelve a salir", D.state.transactions.length, 1);
  congelar("2026-12-23T12:00:00");
  h.deshacer();
  t.es("deshacer lo deja como estaba", foto(), antes);

  t.grupo("esta vez no");
  h = D.saltarTurno({ rec: r.id });
  t.es("no se apunta nada", D.state.transactions.length + D.state.pendientes.length, 0);
  t.es("y sigue vivo para enero", D.ymd(D.nextDue(r)), "2027-01-24");
  h.deshacer();
  t.es("deshacer lo deja como estaba", foto(), antes);

  t.grupo("posponerla antes de que llegue");
  h = D.posponerTurno({ rec: r.id }, 3);
  t.es("pasa a la cola con el día que le tocaba", D.state.pendientes[0].date, "2026-12-24");
  t.es("y no molesta hasta el 26", h.hasta, "2026-12-26");
  t.es("hoy no se pregunta", D.pendientesDeHoy().length, 0);
  congelar("2026-12-26T12:00:00");
  D.runRecurring();
  t.es("el 26 sí, y es la misma y no otra", D.pendientesDeHoy().length, 1);
  t.es("nadie la ha apuntado sola", D.state.transactions.length, 0);
  congelar("2026-12-23T12:00:00");
  h.deshacer();
  t.es("deshacer lo deja como estaba", foto(), antes);

  t.grupo("con uno esperando, el turno es ese");
  limpio();
  r = luz({ day: 20, confirmar: true });
  D.runRecurring();
  t.es("la cola lo tiene", D.state.pendientes.length, 1);
  t.es("y es del que se habla", D.turnoDe({ rec: r.id }).pendiente, D.state.pendientes[0].id);
  antes = foto();
  h = D.hacerTurno({ rec: r.id }, 48);
  t.es("sale de la cola", D.state.pendientes.length, 0);
  t.es("y se apunta con su fecha", D.state.transactions[0].date, "2026-12-20");
  h.deshacer();
  t.es("deshacer lo devuelve a la cola", foto(), antes);
  h = D.saltarTurno({ rec: r.id });
  t.es("descartarlo también se deshace", (h.deshacer(), foto()), antes);
  h = D.posponerTurno({ rec: r.id }, 1);
  t.es("y posponerlo", (h.deshacer(), foto()), antes);

  t.grupo("uno de cada semana no se apunta dos veces");
  limpio();
  r = D.addRecurring({ note: "Clase", amount: 20, freq: "semanal", weekdays: [4],
                       categoryId: "ocio", accountId: "banco" });
  t.es("toca el viernes", D.ymd(D.nextDue(r)), "2026-12-25");
  D.hacerTurno({ rec: r.id });
  t.es("dado por hecho, el siguiente es el otro viernes", D.ymd(D.nextDue(r)), "2027-01-01");
  congelar("2026-12-26T12:00:00");
  D.runRecurring();
  t.es("y el viernes no lo repite", D.state.transactions.length, 1);
  congelar("2026-12-23T12:00:00");

  t.grupo("adelantar la nómina de diciembre no se come la extra");
  limpio();
  r = D.addRecurring({ kind: "in", note: "Nómina", amount: 1500, day: 28, freq: "mensual",
                       pagas: 14, categoryId: "nomina", accountId: "banco" });
  antes = foto();
  h = D.hacerTurno({ rec: r.id }, 1500);
  t.es("se apunta la normal", D.state.transactions.length, 1);
  t.es("y la extra espera a su día",
       D.state.pendientes.map(function (p) { return [p.note, p.aplazadoHasta]; }),
       [["Nómina (paga extra)", "2026-12-28"]]);
  h.deshacer();
  t.es("deshacer quita las dos", foto(), antes);

  t.grupo("no he cobrado la extra");
  limpio();
  r = D.addRecurring({ kind: "in", note: "Nómina", amount: 1500, day: 22, freq: "mensual", confirmar: true,
                       pagas: 14, categoryId: "nomina", accountId: "banco" });
  D.runRecurring();
  t.es("esperan la nómina y la extra", D.state.pendientes.length, 2);
  antes = foto();
  h = D.saltarTurno({ pendiente: D.state.pendientes.find(function (p) { return /extra/.test(p.note); }).id });
  t.es("se quita solo la extra", D.state.pendientes.map(function (p) { return p.note; }), ["Nómina"]);
  t.es("sin apuntar dinero", D.state.transactions.length, 0);
  D.runRecurring();
  t.es("y no vuelve al abrir la app", D.state.pendientes.length, 1);
  t.es("el programado sigue en marcha", [r.active, D.ymd(D.nextDue(r))], [true, "2027-01-22"]);
  h.deshacer();
  t.es("deshacer la devuelve", foto(), antes);

  t.grupo("las letras se cuentan bien");
  limpio();
  r = luz({ note: "Coche", cuotas: 2 });
  D.hacerTurno({ rec: r.id });
  t.es("una pagada", r.pagadas, 1);
  D.saltarTurno({ rec: r.id });
  t.es("saltarse una no la da por pagada", r.pagadas, 1);
  h = D.hacerTurno({ rec: r.id });
  t.es("con la última se apaga", r.active, false);
  h.deshacer();
  t.es("y deshacer la enciende otra vez", [r.active, r.pagadas], [true, 1]);

  t.grupo("sin importe no se apunta nada");
  limpio();
  r = luz({ amount: 0, importeAbierto: true });
  t.es("hay que decir cuánto", D.hacerTurno({ rec: r.id }, 0), null);
  t.es("y no se ha gastado el turno", D.ymd(D.nextDue(r)), "2026-12-24");

  t.grupo("los gastos del widget");
  limpio();
  var cola = [{ id: "w1", importe: 3.2, cat: "comida", cuenta: "banco", nota: "Café",
                fecha: "2026-12-22", hora: "09:10" },
              { id: "w2", importe: 40, cat: "no-existe", cuenta: "tampoco" },
              { id: "w3", importe: 0, cat: "comida", cuenta: "banco" }];
  t.es("entran los que tienen importe", D.recogerRapidos(cola).length, 2);
  t.es("con el día en que se apuntaron",
       D.state.transactions.find(function (x) { return x.id === "w1"; }).date, "2026-12-22");
  t.es("lo que ya no existe cae en su sitio de reserva",
       (function (x) { return [x.categoryId, x.accountId]; })(
         D.state.transactions.find(function (y) { return y.id === "w2"; })), ["otros", "banco"]);
  t.es("recogerlos otra vez no los repite", D.recogerRapidos(cola).length, 0);
  t.es("siguen siendo dos", D.state.transactions.length, 2);
  cabe = false;
  t.es("si no se pueden guardar, se dice", D.recogerRapidos([{ id: "w9", importe: 5 }]), null);
  t.es("y no se quedan a medias", D.state.transactions.length, 2);
  cabe = true;

  global.Date = REAL;
};
