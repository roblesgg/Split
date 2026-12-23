/* ============================================================
   split — qué avisa, cuándo, y qué se ofrece en el widget
   ============================================================ */

var t = require("./ayuda");

module.exports = function () {
  var guardado = {}, G = global;
  G.localStorage = { getItem: function (k) { return k in guardado ? guardado[k] : null; },
                     setItem: function (k, v) { guardado[k] = String(v); }, removeItem: function (k) { delete guardado[k]; } };
  G.document = { documentElement: { setAttribute: function () {}, style: {} }, querySelector: function () { return null; } };
  var win = t.cargar(["core/base", "core/format", "core/dates", "data/ciclo", "data/catalog", "data/demo", "data/state", "data/tx",
    "data/accounts", "data/categories", "data/tags", "data/goals", "data/recurring", "data/pendientes", "data/turnos", "data/budget",
    "data/apartados", "data/objetivo", "data/limites", "data/paneles", "data/select", "data/prefs", "data/ajustes", "store", "avisos"]
    .map(function (x) { return "js/" + x + ".js"; }), { localStorage: G.localStorage });
  var S = win.Store, V = win.Avisos;
  S.load();

  var hoy = new Date();
  var dentro = function (n) { return S.ymd(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n)); };
  var pone = function (o) {
    var r = S.addRecurring(Object.assign({ kind: "out", note: "Luz", amount: 40, categoryId: "hogar",
      accountId: S.state.accounts[0].id, freq: "semanal", cada: 1, weekdays: [0], avisar: true, antes: 0, hora: "08:30", yaHecho: true }, o));
    S.empezarEn(r, o.prox || dentro(5));
    return r;
  };

  t.grupo("con antelación");
  var r = pone({ antes: 2, weekdays: [S.dowMon(S.parseYmd(dentro(5)))] });
  var l = V.lista(S), d = new Date(l[0].cuando);
  t.es("ocho por delante", l.length, 8);
  t.es("dos días antes del pago", S.ymd(d), dentro(3));
  t.es("a su hora", [d.getHours(), d.getMinutes()], [8, 30]);
  t.es("y dice cuándo es", l[0].titulo, "Luz, en 2 días");

  t.grupo("lo que ya no toca, no avisa");
  S.hacerTurno({ rec: r.id });
  t.es("hecho antes de tiempo: el siguiente", S.ymd(new Date(V.lista(S)[0].cuando)), dentro(10));
  S.setAjuste("avisoProgramados", false);
  t.es("apagados todos", V.lista(S).length, 0);
  S.setAjuste("avisoProgramados", true);
  S.updateRecurring(r.id, { avisar: false });
  t.es("apagado ese", V.lista(S).length, 0);

  t.grupo("lo pospuesto avisa aunque el programado no avise");
  var x = S.posponerTurno({ rec: r.id }, 3);
  l = V.lista(S);
  t.es("uno", l.length, 1);
  t.es("el día que dijiste", S.ymd(new Date(l[0].cuando)), x.hasta);

  t.grupo("con el ojo puesto, la notificación no dice cifras");
  S.updateRecurring(r.id, { avisar: true });
  S.setAjuste("oculto", true);
  t.es("sin importe", /\d+,\d\d/.test(V.lista(S).map(function (a) { return a.texto; }).join(" ")), false);
  S.setAjuste("oculto", false);

  t.grupo("los gastos de siempre");
  var gasto = function (nota, v, dias, mas) {
    var x = S.addTx({ kind: "out", amount: v, note: nota, categoryId: "comida", accountId: S.state.accounts[0].id, date: dentro(-dias) });
    Object.assign(x, mas || {});
  };
  gasto("Café", 1.5, 1); gasto("café", 1.5, 3); gasto("Café", 1.5, 9);
  gasto("Menú", 12, 2); gasto("Menú", 12, 8); gasto("Menú", 14, 9); gasto("Menú", 14, 10);
  gasto("Una vez", 30, 2);
  gasto("Viejo", 5, 200); gasto("Viejo", 5, 210);
  gasto("Netflix", 13, 5, { fromRecurring: "x" }); gasto("Netflix", 13, 35, { fromRecurring: "x" });
  t.es("los repetidos, el que más primero y cada uno una vez",
       S.gastosFrecuentes(3).map(function (g) { return [g.nota, g.importe]; }), [["Café", 1.5], ["Menú", 12]]);
};
