/* ============================================================
   split — lo que se añade en la 2.0

   Límites que van de un día a un año y miran solo unas cuentas, cuentas
   archivadas o fuera del total, y avisos con antelación. Todo son campos
   que solo existen cuando se usan: lo primero que se comprueba es que
   quien no los use tenga los mismos datos que tenía.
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

var win = t.cargar(
  ["js/core/dates.js", "js/data/ciclo.js", "js/data/catalog.js",
   "js/data/accounts.js", "js/data/categories.js", "js/data/apartados.js",
   "js/data/limites.js", "js/data/tx.js", "js/data/recurring.js",
   "js/data/pendientes.js", "js/data/select.js", "js/data/budget.js",
   "js/data/objetivo.js", "js/data/paneles.js"],
  { Datos: { MONTHS: MESES, MONTHS_SHORT: CORTOS, state: null,
             save: function () { return true; },
             eur: { format: function (v) { return v + " €"; } } } });
var D = win.Datos;

function limpio() {
  D.state = {
    ciclo: { dia: 1 },
    categories: D.DEFAULT_CATEGORIES.slice(),
    accounts: [{ id: "banco", name: "Banco", opening: 100 },
               { id: "hucha", name: "Hucha", opening: 50 }],
    apartados: [], transactions: [], pendientes: [],
    recurring: [], goals: [], tags: [], limites: [],
    income: { mode: "auto", manual: 0, months: 3 }
  };
}


function gasto(fecha, importe, extra) {
  return D.addTx(Object.assign({ date: fecha, amount: importe, kind: "out",
                                 categoryId: "comida", accountId: "banco" }, extra || {}));
}
function gastado(l) { return D.estadoDeLimite(l.id).gastado; }

module.exports = function () {
  t.grupo("un límite normal no lleva ni un campo de más");
  limpio();
  var l = D.addLimite({ name: "Comida", importe: 200, unidad: "mes", cada: 1, accountIds: [] });
  t.es("los de siempre", Object.keys(l),
       ["id", "name", "emoji", "icon", "color", "importe", "ambito", "categoryIds"]);
  gasto("2026-11-30", 99); gasto("2026-12-01", 10); gasto("2026-12-23", 5);
  t.es("y cuenta el mes, como siempre", gastado(l), 15);
  t.es("dicho como se dice", D.textoPeriodoLimite(l), "cada mes");

  t.grupo("por días y por semanas");
  D.updateLimite(l.id, { unidad: "dia", cada: 1 });
  t.es("cada día: solo hoy", gastado(l), 5);
  D.updateLimite(l.id, { unidad: "semana", cada: 1 });
  gasto("2026-12-21", 7); gasto("2026-12-20", 1000);
  t.es("cada semana: de lunes a domingo", gastado(l), 12);
  t.es("y quedan cinco días con hoy", D.estadoDeLimite(l.id).diasQuedan, 4);
  D.updateLimite(l.id, { unidad: "dia", cada: 3 });
  t.es("cada tres días, contando desde hoy",
       [D.estadoDeLimite(l.id).desde, D.estadoDeLimite(l.id).hasta], ["2026-12-23", "2026-12-25"]);
  congelar("2026-12-27T12:00:00");
  t.es("y se renueva solo",
       [D.estadoDeLimite(l.id).desde, gastado(l)], ["2026-12-26", 0]);
  congelar("2026-12-23T12:00:00");

  t.grupo("por meses y por años");
  D.updateLimite(l.id, { unidad: "mes", cada: 2 });
  t.es("cada dos meses empieza en este",
       [D.estadoDeLimite(l.id).desde, D.estadoDeLimite(l.id).hasta], ["2026-12-01", "2027-01-31"]);
  D.updateLimite(l.id, { unidad: "ano", cada: 9 });
  t.es("un año es un año", l.cada, 1);
  gasto("2026-01-03", 1); gasto("2025-12-31", 500);
  t.es("del 1 de enero al 31 de diciembre", gastado(l), 1 + 99 + 10 + 5 + 7 + 1000);
  D.updateLimite(l.id, { unidad: "mes", cada: 1 });
  t.es("volver a mensual quita los campos", [l.unidad, l.cada, l.ancla], [undefined, undefined, undefined]);

  t.grupo("con el mes empezando el 25");
  limpio();
  D.state.ciclo.dia = 25;
  l = D.addLimite({ name: "Todo", importe: 100 });
  gasto("2026-11-24", 50); gasto("2026-11-25", 3); gasto("2026-12-23", 4);
  t.es("va de cobro a cobro", gastado(l), 7);

  t.grupo("solo algunas cuentas");
  limpio();
  l = D.addLimite({ name: "Banco", importe: 100, accountIds: ["banco"] });
  gasto("2026-12-10", 20); gasto("2026-12-10", 30, { accountId: "hucha" });
  t.es("lo de la otra no cuenta", gastado(l), 20);
  D.updateLimite(l.id, { accountIds: [] });
  t.es("sin elegir ninguna, todas", gastado(l), 50);
  D.updateLimite(l.id, { accountIds: ["hucha"] });
  D.deleteAccount("hucha", { conTodo: true });
  t.es("si se borra la única que miraba, mira todas", [l.accountIds, gastado(l)], [undefined, 20]);

  t.grupo("corregir un saldo no es gastar");
  limpio();
  l = D.addLimite({ name: "Todo", importe: 100 });
  D.corregirSaldo("banco", 40);
  t.es("el saldo cambia", D.accountBalance("banco"), 40);
  t.es("el límite no", gastado(l), 0);
  t.es("ni los totales del mes", D.totals(D.txDeCiclo("2026-12")).expense, 0);

  t.grupo("dos límites con el mismo nombre son dos");
  t.es("con ids distintos", D.addLimite({ name: "Banco", importe: 1 }).id === l.id, false);

  t.grupo("archivar y sacar del total");
  limpio();
  t.es("de entrada suman todas", D.saldoTotal(), 150);
  D.updateAccount("hucha", { fueraDelTotal: true });
  t.es("fuera del total no suma", D.saldoTotal(), 100);
  t.es("pero sigue en la lista", D.cuentasVivas().length, 2);
  D.updateAccount("hucha", { fueraDelTotal: false, archivada: true });
  t.es("archivada ni suma ni sale", [D.saldoTotal(), D.cuentasVivas().length], [100, 1]);
  t.es("y su saldo sigue ahí", D.accountBalance("hucha"), 50);
  D.state.panelActivo = "hucha";
  t.es("el panel no se queda en una archivada", D.cuentaDelPanel(), "banco");
  D.updateAccount("hucha", { archivada: false });
  t.es("al recuperarla no queda rastro", Object.keys(D.cuentaPorId("hucha")), ["id", "name", "opening"]);

  t.grupo("programados: avisar antes y empezar un día concreto");
  limpio();
  var r = D.addRecurring({ note: "Luz", amount: 50, day: 3, antes: 7, avisar: true });
  t.es("una semana antes", r.antes, 7);
  D.updateRecurring(r.id, { antes: -4 });
  t.es("nunca después", r.antes, 0);
  D.empezarEn(r, "2027-01-15");
  t.es("el mensual toca ese día", D.ymd(D.nextDue(r)), "2027-01-15");
  D.runRecurring();
  t.es("y no apunta nada por el camino", D.state.transactions.length, 0);
  r = D.addRecurring({ note: "Lentillas", amount: 30, freq: "diario", cada: 90 });
  D.empezarEn(r, "2026-12-30");
  t.es("cada noventa días, desde el que digas",
       D.proximasFechas(r, 2).map(D.ymd), ["2026-12-30", "2027-03-30"]);
  r = D.addRecurring({ note: "Seguro", amount: 300, freq: "mensual", cada: 12, day: 1 });
  D.empezarEn(r, "2027-05-02");
  t.es("y uno anual", D.proximasFechas(r, 2).map(D.ymd), ["2027-05-02", "2028-05-02"]);

  global.Date = REAL;
};
