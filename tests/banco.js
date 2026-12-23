/* ============================================================
   split — lo que dice el banco

   Que proponga bien, que se dé cuenta de lo que ya tenías y que el mismo
   aviso no entre dos veces.
   ============================================================ */

var t = require("./ayuda");

module.exports = function () {
  var guardado = {}, cabe = true, G = global;
  G.localStorage = { getItem: function (k) { return k in guardado ? guardado[k] : null; },
                     setItem: function (k, v) { if (!cabe) throw new Error("lleno"); guardado[k] = String(v); },
                     removeItem: function (k) { delete guardado[k]; } };
  G.document = { documentElement: { setAttribute: function () {}, style: {} }, querySelector: function () { return null; } };
  var win = t.cargar(["core/base", "core/format", "core/dates", "data/ciclo", "data/catalog", "data/demo", "data/state", "data/tx",
    "data/accounts", "data/categories", "data/tags", "data/goals", "data/recurring", "data/pendientes", "data/turnos", "data/banco", "data/budget",
    "data/apartados", "data/objetivo", "data/limites", "data/paneles", "data/select", "data/prefs", "data/ajustes", "store"]
    .map(function (x) { return "js/" + x + ".js"; }), { localStorage: G.localStorage });
  var S = win.Store;
  S.load();
  var hoy = new Date();
  var dentro = function (n) { return S.ymd(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n)); };
  var banco = S.state.accounts[0].id, n = 0;
  var aviso = function (o) {
    return Object.assign({ id: "bx" + (++n), importe: 12.5, entra: false, cajero: false, nota: "Mercadona", fecha: dentro(0), hora: "10:15", cuenta: banco }, o);
  };
  var movs = function () { return S.state.transactions.length; };

  t.grupo("la categoría");
  t.es("un sitio conocido", S.categoriaDe("Mercadona Murcia"), "comida");
  t.es("con acentos y mayúsculas", S.categoriaDe("EL CORTE INGLÉS"), "compras");
  t.es("solo palabras enteras", S.categoriaDe("Barnices Pérez"), "");
  t.es("uno que no", S.categoriaDe("Zutano y Mengano"), "");
  S.addTx({ kind: "out", amount: 3, note: "Mercadona", categoryId: "hogar", accountId: banco, date: dentro(-40) });
  S.addTx({ kind: "out", amount: 9, note: "Zutano y Mengano", categoryId: "ocio", accountId: banco, date: dentro(-41) });
  t.es("manda lo que pusiste tú", S.categoriaDe("Mercadona Murcia"), "hogar");
  t.es("y aprende sitios nuevos", S.categoriaDe("ZUTANO Y MENGANO 2"), "ocio");

  t.grupo("apuntarlo");
  var a = aviso(), m0 = movs(), s0 = S.accountBalance(banco);
  var x = S.apuntarDelBanco(a);
  t.es("con su importe, su sitio y su hora", [x.kind, x.amount, x.note, x.time, x.date, x.categoryId], ["out", 12.5, "Mercadona", "10:15", dentro(0), "hogar"]);
  t.es("baja el saldo", Math.round((S.accountBalance(banco) - s0) * 100), -1250);
  S.apuntarDelBanco(a);
  t.es("dos veces es una", movs(), m0 + 1);
  t.es("queda guardado", JSON.parse(guardado["split.state.v1"]).transactions.some(function (y) { return y.id === a.id; }), true);
  var i = S.apuntarDelBanco(aviso({ entra: true, nota: "Bizum de Lucía", importe: 10 }));
  t.es("lo que entra, entra", [i.kind, i.categoryId], ["in", "ingreso"]);
  t.es("la nómina va a Sueldo", S.propuestaDelBanco(aviso({ entra: true, nota: "Nómina" })).categoryId, "nomina");
  t.es("sin saber el sitio, a Otros y lo dice", [S.propuestaDelBanco(aviso({ nota: "" })).categoryId, S.propuestaDelBanco(aviso({ nota: "" })).sabida], ["otros", false]);
  t.es("una cuenta que ya no está: la primera", S.propuestaDelBanco(aviso({ cuenta: "no-existe" })).accountId, S.cuentasVivas()[0].id);

  t.grupo("si no cabe, no se queda a medias");
  m0 = movs(); cabe = false;
  t.es("dice que no", S.apuntarDelBanco(aviso({ importe: 77 })), null);
  cabe = true;
  t.es("y no deja nada", movs(), m0);

  t.grupo("el cajero");
  t.es("sin cuenta de efectivo es un gasto", S.propuestaDelBanco(aviso({ cajero: true, nota: "Cajero" })).kind, "out");
  var ef = S.addAccount({ name: "Cartera", type: "Efectivo", opening: 0 });
  var tr = S.apuntarDelBanco(aviso({ cajero: true, nota: "Cajero", importe: 50 }));
  t.es("con ella, un traspaso", [tr.kind, tr.toAccountId, S.accountBalance(ef.id)], ["transfer", ef.id, 50]);

  t.grupo("lo que ya tenías");
  t.es("nada parecido", S.yaApuntado(aviso({ importe: 21.21 })), null);
  S.addTx({ kind: "out", amount: 21.21, note: "Compra", categoryId: "comida", accountId: banco, date: dentro(-1) });
  t.es("el mismo importe ayer", S.yaApuntado(aviso({ importe: 21.21 })).note, "Compra");
  t.es("pero no si entra", S.yaApuntado(aviso({ importe: 21.21, entra: true })), null);
  t.es("dos cafés iguales del banco son dos", S.yaApuntado(aviso()), null);

  t.grupo("los programados");
  var pone = function (o) {
    var r = S.addRecurring(Object.assign({ kind: "out", categoryId: "hogar", accountId: banco, freq: "mensual", cada: 1, day: 5, yaHecho: true }, o));
    S.empezarEn(r, o.prox);
    return r;
  };
  var gim = pone({ note: "Gimnasio", amount: 29.9, prox: dentro(2) });
  var luz = pone({ note: "Luz", amount: 43, confirmar: true, prox: dentro(3) });
  pone({ note: "Seguro", amount: 88, prox: dentro(20) });
  t.es("por el importe", S.programadoDe(aviso({ nota: "Fitness Park", importe: 29.9 })).nota, "Gimnasio");
  t.es("por el nombre, si varía", S.programadoDe(aviso({ nota: "Recibo luz", importe: 51.07 })).nota, "Luz");
  t.es("si no varía, el importe manda", S.programadoDe(aviso({ nota: "Gimnasio", importe: 5 })), null);
  t.es("lejos de su día, no", S.programadoDe(aviso({ nota: "Seguro", importe: 88 })), null);
  var p = S.programadoDe(aviso({ nota: "Recibo luz", importe: 51.07 }));
  var h = S.hacerTurno(p.q, 51.07);
  t.es("y la capa Android lo sabe", S.loQueYaTengo().map(function (x) { return x.nota; }).filter(function (x) { return x === "Gimnasio" || x === "Seguro"; }), ["Gimnasio"]);
  t.es("se da por hecho con lo que dice el banco", [h.mov.amount, h.mov.fromRecurring], [51.07, luz.id]);
  t.es("y ya no se propone", S.programadoDe(aviso({ nota: "Recibo luz", importe: 51.07 })), null);
  t.es("el otro sigue", !!S.programadoDe(aviso({ importe: gim.amount })), true);
};
