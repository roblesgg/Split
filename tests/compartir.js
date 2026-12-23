/* ============================================================
   split — cuentas compartidas

   Dos móviles de mentira y una nube de mentira. Lo que se comprueba es que
   los dos acaben viendo lo mismo pase lo que pase por el medio, y sobre
   todo que nada de lo que haga uno le borre al otro lo que no toca.
   ============================================================ */

var t = require("./ayuda");
var ARCHIVOS = ["core/base", "core/format", "core/dates", "data/ciclo", "data/catalog", "data/demo", "data/state", "data/tx",
  "data/accounts", "data/categories", "data/tags", "data/goals", "data/recurring", "data/pendientes", "data/turnos", "data/banco", "data/budget",
  "data/apartados", "data/objetivo", "data/limites", "data/paneles", "data/select", "data/prefs", "data/ajustes", "data/compartir", "store"]
  .map(function (x) { return "js/" + x + ".js"; });

var reloj = 1800000000000;

function movil(uid) {
  var g = {}, ls = { getItem: function (k) { return k in g ? g[k] : null; }, setItem: function (k, v) { g[k] = String(v); }, removeItem: function (k) { delete g[k]; } };
  global.localStorage = ls;
  global.document = { documentElement: { setAttribute: function () {}, style: {} }, querySelector: function () { return null; } };
  var S = t.cargar(ARCHIVOS, { localStorage: ls }).Store;
  S.load();
  var m = { uid: uid, S: S, g: g };
  /* Cada móvil tiene su almacén: se pone el suyo antes de tocarlo. */
  m.en = function (fn) { global.localStorage = ls; return fn(S, S.Compartir); };
  return m;
}

function nube() {
  var n = { cuentas: {}, subidas: 0 };
  n.sube = function (m, cid) {
    return m.en(function (S, C) {
      var r = C.porSubir(cid), c = n.cuentas[cid];
      if (!r) return 0;
      r.pon.forEach(function (x) {
        var por = x.por || m.uid, hay = c.movs[x.id];
        /* Lo que harían las reglas de la nube. */
        if (hay && hay.d.por !== por) throw new Error("cambia de autor " + x.id);
        if (hay && hay.d.t && hay.d.por !== m.uid) throw new Error("toca un traspaso ajeno");
        c.movs[x.id] = { d: Object.assign({}, JSON.parse(JSON.stringify(x.d)), { por: por }), ts: ++reloj };
      });
      r.quita.forEach(function (id) { c.movs[id].d = Object.assign({}, c.movs[id].d, { borrado: true, n: "", m: "" }); c.movs[id].ts = ++reloj; });
      if (r.ini != null) c.ini = r.ini;
      C.subido(cid, r);
      n.subidas += r.pon.length + r.quita.length;
      return r.pon.length + r.quita.length;
    });
  };
  n.baja = function (m, cid) {
    return m.en(function (S, C) {
      var c = n.cuentas[cid], f = C.ficha(cid);
      C.bajarCuenta(cid, c);
      var l = Object.keys(c.movs).map(function (id) { return { id: id, d: c.movs[id].d, ts: c.movs[id].ts }; })
        .filter(function (x) { return x.ts > f.ultimo - 5; }).sort(function (a, b) { return a.ts - b.ts; });
      var r = C.bajar(cid, l, m.uid);
      if (r) { C.ficha(cid).listo = true; C.guardaLibro(); }
      return r;
    });
  };
  /* Subir y bajar los dos hasta que no quede nada que decir. */
  n.calma = function (cid, l) {
    for (var i = 0; i < 6; i++) {
      var s0 = n.subidas;
      l.forEach(function (m) { n.sube(m, cid); });
      l.forEach(function (m) { n.baja(m, cid); });
      if (n.subidas === s0) return i;
    }
    return -1;
  };
  return n;
}

module.exports = function () {
  var N = nube(), A = movil("ana"), B = movil("bea"), cid = "c1", hoy = A.S.ymd(new Date());
  var idA, idB;
  var gasto = function (m, id, v, nota, cat, mas) {
    return m.en(function (S) { return S.addTx(Object.assign({ kind: "out", amount: v, note: nota, categoryId: cat, accountId: id, date: hoy }, mas || {})).id; });
  };
  var saldo = function (m, id) { return m.en(function (S) { return S.accountBalance(id); }); };
  var de = function (m, txt) { return m.en(function (S) { return S.state.transactions.find(function (x) { return x.note === txt; }) || null; }); };

  t.grupo("compartirla y unirse");
  idA = A.en(function (S) {
    var a = S.addAccount({ name: "Casa", opening: 100 });
    S.addTx({ kind: "out", amount: 20, note: "Vieja", categoryId: "comida", accountId: a.id, date: hoy });
    S.Compartir.empezar(a.id, cid, false);
    return a.id;
  });
  N.cuentas[cid] = { nombre: "Casa", ini: 10000, uids: ["ana"], gente: { ana: "Ana", bea: "Bea" }, dueno: "ana", movs: {} };
  N.sube(A, cid);
  N.cuentas[cid].uids.push("bea");
  idB = B.en(function (S, C) { return C.unir(cid, N.cuentas[cid]).id; });
  t.es("hasta que no baja todo, no sube nada", B.en(function (S, C) { return C.porSubir(cid); }), null);
  N.baja(B, cid);
  t.es("el mismo saldo en los dos", [saldo(A, idA), saldo(B, idB)], [80, 80]);
  t.es("y se sabe quién apuntó cada cosa", de(B, "Vieja").quien, "Ana");
  t.es("a quien la apuntó no se le pone marca", "por" in de(A, "Vieja"), false);
  t.es("sin nada pendiente", N.calma(cid, [A, B]), 0);
  t.es("con quién", [A.en(function (S, C) { return C.conQuien(S.cuentaPorId(idA), "ana"); }), B.en(function (S, C) { return C.conQuien(S.cuentaPorId(idB), "bea"); })], ["Bea", "Ana"]);

  t.grupo("apuntar, cambiar y borrar");
  gasto(B, idB, 12.5, "Pan", "comida"); gasto(A, idA, 7, "Luz", "hogar");
  t.es("se enteran", N.calma(cid, [A, B]) >= 0 && [saldo(A, idA), saldo(B, idB)], [60.5, 60.5]);
  A.en(function (S) { S.updateTx(de(A, "Pan").id, { amount: 13 }); });
  N.calma(cid, [A, B]);
  t.es("uno corrige lo del otro", de(B, "Pan").amount, 13);
  t.es("y sigue siendo de quien lo puso", [de(A, "Pan").quien, "por" in de(B, "Pan")], ["Bea", false]);
  var bo = B.en(function (S) { return S.deleteTx(de(B, "Luz").id); });
  N.calma(cid, [A, B]);
  t.es("borrar borra en los dos", [de(A, "Luz"), saldo(A, idA)], [null, 67]);
  B.en(function (S) { S.restoreTx(bo); });
  N.calma(cid, [A, B]);
  t.es("y deshacer lo devuelve", [!!de(A, "Luz"), saldo(A, idA), saldo(B, idB)], [true, 60, 60]);

  t.grupo("sin cobertura");
  gasto(A, idA, 1, "Chicle", "comida"); gasto(B, idB, 2, "Agua", "comida");
  A.en(function (S) { S.updateTx(de(A, "Pan").id, { note: "Pan de Ana" }); });
  B.en(function (S) { S.updateTx(de(B, "Pan").id, { amount: 20 }); });
  N.calma(cid, [A, B]);
  t.es("los dos acaban iguales aunque cambien lo mismo", saldo(A, idA) === saldo(B, idB) && !!de(A, "Chicle") && !!de(B, "Chicle") && !!de(A, "Agua"), true);
  t.es("y se calla", N.calma(cid, [A, B]), 0);

  t.grupo("lo que es solo tuyo no sube");
  var priv = gasto(A, A.S.state.accounts[0].id, 500, "Secreto", "ocio");
  A.en(function (S) { S.updateTx(de(A, "Chicle").id, { tags: ["x"] }); });
  N.calma(cid, [A, B]);
  t.es("otra cuenta", [N.cuentas[cid].movs[priv], de(B, "Secreto")], [undefined, null]);
  t.es("ni etiquetas ni fotos", /tag|attach|apartado/.test(JSON.stringify(N.cuentas[cid].movs)), false);
  A.en(function (S) { S.addTx({ kind: "transfer", amount: 40, note: "Desde mi sueldo", accountId: S.state.accounts[0].id, toAccountId: idA, date: hoy }); });
  var antesTotal = [saldo(A, idA), saldo(B, idB)];
  N.calma(cid, [A, B]);
  t.es("un traspaso llega como dinero que entra", [saldo(B, idB) - antesTotal[1], saldo(A, idA) === saldo(B, idB)], [40, true]);
  t.es("sin decir de dónde", JSON.stringify(N.cuentas[cid].movs).indexOf("sueldo"), -1);
  var tr = B.en(function (S) { return S.state.transactions.find(function (x) { return x.tras; }); });
  t.es("no cuenta como ingreso", [tr.quien, B.en(function (S) { return S.state.categories.find(function (c) { return c.id === tr.categoryId; }).sistema; })], ["Ana", true]);
  t.es("y se calla", N.calma(cid, [A, B]), 0);

  t.grupo("las categorías de cada uno");
  var suya = A.en(function (S) { return S.addCategory({ name: "Mascotas", kind: "out", color: 4 }).id; });
  gasto(A, idA, 9, "Pienso", suya);
  N.calma(cid, [A, B]);
  var enB = de(B, "Pienso").categoryId;
  t.es("si no la tiene, se crea", B.en(function (S) { return S.catById(enB).name; }), "Mascotas");
  B.en(function (S) { S.updateCategory(enB, { name: "El perro" }); });
  t.es("cambiarle el nombre es cosa de cada uno", [N.calma(cid, [A, B]), A.en(function (S) { return S.catById(suya).name; })], [0, "Mascotas"]);
  gasto(B, idB, 3, "Correa", enB);
  N.calma(cid, [A, B]);
  t.es("y sigue siendo la misma", de(A, "Correa").categoryId, suya);

  t.grupo("corregir el saldo y el saldo inicial");
  B.en(function (S) { S.corregirSaldo(idB, 200); });
  N.calma(cid, [A, B]);
  t.es("corregirlo uno lo corrige en los dos", [saldo(A, idA), saldo(B, idB)], [200, 200]);
  A.en(function (S) { S.updateAccount(idA, { opening: 110 }); });
  N.calma(cid, [A, B]);
  t.es("y el inicial también", [saldo(A, idA), saldo(B, idB)], [210, 210]);

  t.grupo("lo que no puede pasar nunca: perder lo del otro");
  var copia = A.en(function (S) { return S.exportJson(); });
  gasto(B, idB, 10, "Después de la copia", "comida");
  A.en(function (S) { S.deleteTx(de(A, "Agua").id); });
  N.calma(cid, [A, B]);
  var bien = saldo(B, idB), cuantos = Object.keys(N.cuentas[cid].movs).length;
  A.en(function (S) { S.importJson(copia); });
  t.es("recuperar una copia vieja no sube nada de golpe", N.sube(A, cid), 0);
  N.baja(A, cid);
  t.es("se pone al día con la nube", [saldo(A, idA), !!de(A, "Después de la copia"), de(A, "Agua")], [bien, true, null]);
  t.es("y al otro no le cambia nada", [N.calma(cid, [A, B]), saldo(B, idB), Object.keys(N.cuentas[cid].movs).length], [0, bien, cuantos]);
  A.en(function (S) { S.clearAll(); });
  t.es("vaciar un móvil tampoco", [N.calma(cid, [A, B]), saldo(B, idB)], [0, bien]);
  A.en(function (S) { S.restaurarCopiaAntes(); });
  N.calma(cid, [A, B]);
  t.es("y al volver, cuadra", saldo(A, idA), bien);
  A.en(function (S) { S.state.transactions = S.state.transactions.filter(function (x) { return x.note !== "Pienso"; }); S.save(); });
  t.es("si aquí falta uno porque sí, allí se queda", [N.sube(A, cid), !!de(B, "Pienso")], [0, true]);
  t.es("no se puede borrar compartida", A.en(function (S) { return S.deleteAccount(idA, { conTodo: true }).ok; }), false);
  A.en(function (S, C) { C.volverAMirar(); });
  N.calma(cid, [A, B]);

  t.grupo("llevarse un gasto a otra cuenta, o borrar la otra cuenta");
  A.en(function (S) { S.updateTx(de(A, "Correa").id, { accountId: S.state.accounts[0].id }); });
  N.calma(cid, [A, B]);
  t.es("sale de la compartida y no se pierde", [de(B, "Correa"), !!de(A, "Correa"), saldo(A, idA) === saldo(B, idB)], [null, true, true]);
  var otra = A.en(function (S) { var x = S.addAccount({ name: "Hucha", opening: 50 }); S.addTx({ kind: "transfer", amount: 5, accountId: x.id, toAccountId: idA, date: hoy }); return x.id; });
  N.calma(cid, [A, B]);
  A.en(function (S) { S.deleteAccount(otra, { conTodo: true }); });
  N.calma(cid, [A, B]);
  t.es("al borrar la otra, los dos siguen cuadrando", saldo(A, idA) === saldo(B, idB), true);

  t.grupo("dejar de compartir");
  A.en(function (S, C) { C.soltar(cid); });
  var fin = saldo(A, idA);
  gasto(B, idB, 4, "Ya no lo ve", "comida"); N.sube(B, cid);
  t.es("te quedas con todo", [saldo(A, idA), !!de(A, "Pan de Ana") || !!de(A, "Pan"), A.en(function (S) { return S.cuentaPorId(idA).compartida; })], [fin, true, undefined]);
  t.es("y ya no te llega nada", de(A, "Ya no lo ve"), null);

  var idA2 = A.en(function (S, C) { return C.unir(cid, N.cuentas[cid]).id; });
  N.calma(cid, [A, B]);
  t.es("si vuelves a unirte, la copia que tenías no se toca", [idA2 === idA, saldo(A, idA), saldo(A, idA2) === saldo(B, idB)], [false, fin, true]);
  t.es("y se calla", N.calma(cid, [A, B]), 0);
  A.en(function (S) { S.deleteAccount(idA, { conTodo: true }); });
  N.calma(cid, [A, B]);
  t.es("borrar la copia vieja no borra lo compartido", [saldo(A, idA2), saldo(A, idA2) === saldo(B, idB)], [saldo(B, idB), true]);
  A.en(function (S) { S.load(); });
  t.es("cerrar y abrir la app no obliga a empezar de cero", A.en(function (S, C) { return C.ficha(cid).listo; }), true);
  var hecho = B.en(function (S) { return S.state.transactions.find(function (x) { return x.tras && x.por; }); });
  B.en(function (S) { S.updateTx(hecho.id, { amount: 1 }); });
  t.es("el traspaso de otro no se sube cambiado", B.en(function (S, C) { return C.porSubir(cid).pon.length; }), 0);

  t.grupo("compartir desde hoy, sin lo de antes");
  var C1 = movil("carla"), D1 = movil("dani"), c2 = "c2", idC = C1.en(function (S, C) {
    var a = S.addAccount({ name: "Viaje", opening: 300 });
    S.addTx({ kind: "out", amount: 100, note: "Antiguo", categoryId: "ocio", accountId: a.id, date: hoy }).createdAt -= 5000;
    C.empezar(a.id, c2, true);
    return a.id;
  });
  N.cuentas[c2] = { nombre: "Viaje", ini: C1.en(function (S, C) { return C.saldoInicial(S.cuentaPorId(idC)); }), uids: ["carla", "dani"], gente: { carla: "Carla", dani: "Dani" }, dueno: "carla", movs: {} };
  var idD = D1.en(function (S, C) { return C.unir(c2, N.cuentas[c2]).id; });
  gasto(C1, idC, 10, "Nuevo", "ocio", {});
  C1.en(function (S) { S.state.transactions[0].createdAt += 10; S.save(); });
  N.calma(c2, [C1, D1]);
  t.es("lo viejo no viaja", [de(D1, "Antiguo"), !!de(D1, "Nuevo")], [null, true]);
  t.es("y aun así cuadra", [saldo(C1, idC), saldo(D1, idD)], [190, 190]);
  C1.en(function (S) { S.updateTx(de(C1, "Antiguo").id, { amount: 90 }); });
  N.calma(c2, [C1, D1]);
  t.es("si lo corriges, también", [saldo(C1, idC), saldo(D1, idD)], [200, 200]);
};
