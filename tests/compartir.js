/* ============================================================
   split — cuentas compartidas

   Dos móviles de mentira y una nube de mentira. Lo que se comprueba es que
   los dos acaben viendo lo mismo pase lo que pase por el medio, y sobre
   todo que nada de lo que haga uno le borre al otro lo que no toca.
   ============================================================ */

var t = require("./ayuda");
var ARCHIVOS = ["core/base", "core/format", "core/dates", "data/ciclo", "data/catalog", "data/demo", "data/state", "data/tx",
  "data/accounts", "data/categories", "data/tags", "data/goals", "data/recurring", "data/pendientes", "data/turnos", "data/banco", "data/budget",
  "data/apartados", "data/objetivo", "data/limites", "data/paneles", "data/select", "data/prefs", "data/ajustes", "data/compartir", "data/juntos", "store"]
  .map(function (x) { return "js/" + x + ".js"; });

var reloj = 1800000000000;

function movil(uid) {
  var g = {}, ls = { getItem: function (k) { return k in g ? g[k] : null; }, setItem: function (k, v) { g[k] = String(v); }, removeItem: function (k) { delete g[k]; } };
  global.localStorage = ls;
  global.document = { documentElement: { setAttribute: function () {}, style: {} }, querySelector: function () { return null; } };
  var S = t.cargar(ARCHIVOS, { localStorage: ls }).Store;
  S.load();
  S.Compartir.libro().yo = { uid: uid, nombre: uid, correo: uid + "@x.es" };
  var m = { uid: uid, S: S, g: g };
  /* Cada móvil tiene su almacén: se pone el suyo antes de tocarlo. */
  m.en = function (fn) { global.localStorage = ls; return fn(S, S.Compartir); };
  return m;
}

function nube() {
  var n = { cuentas: {}, subidas: 0, negadas: 0 };
  n.sube = function (m, cid) {
    return m.en(function (S, C) {
      var r = C.porSubir(cid), c = n.cuentas[cid], k = C.porSubirCosas(cid);
      if (!r) return 0;
      c.cosas = c.cosas || {};
      if (k) {
        k.pon.forEach(function (x) {
          var o = C.funde(x, c.cosas[x.id] && c.cosas[x.id].d);
          c.cosas[x.id] = { d: { q: x.q, j: JSON.stringify(o), borrado: false }, ts: ++reloj };
          C.cosaSubida(cid, x, JSON.parse(JSON.stringify(o)));
        });
        k.quita.forEach(function (id) { c.cosas[id] = { d: { q: c.cosas[id].d.q, j: "{}", borrado: true }, ts: ++reloj }; C.cosaSubida(cid, { id: id }, null); });
        n.subidas += k.pon.length + k.quita.length;
      }
      C.enviando(cid, r);
      r.pon = r.pon.filter(function (x) {
        var por = x.por || m.uid, hay = c.movs[x.id];
        /* Lo que harían las reglas de la nube. */
        if (hay && hay.d.t && hay.d.por !== m.uid) throw new Error("toca un traspaso ajeno");
        /* Dos móviles han apuntado el mismo turno: el segundo no entra. */
        if (hay && hay.d.por !== por) { if (!/^r/.test(x.id)) throw new Error("cambia de autor " + x.id); n.negadas++; return false; }
        c.movs[x.id] = { d: Object.assign({}, JSON.parse(JSON.stringify(x.d)), { por: por }), ts: ++reloj };
        return true;
      });
      r.quita.forEach(function (id) { c.movs[id].d = Object.assign({}, c.movs[id].d, { borrado: true, n: "", m: "" }); c.movs[id].ts = ++reloj; });
      if (r.ini != null) c.ini = r.ini;
      C.subido(cid, r);
      n.subidas += r.pon.length + r.quita.length;
      return r.pon.length + r.quita.length + (k ? k.pon.length + k.quita.length : 0);
    });
  };
  n.baja = function (m, cid) {
    return m.en(function (S, C) {
      var c = n.cuentas[cid], f = C.ficha(cid);
      C.bajarCuenta(cid, c);
      C.bajarCosas(cid, Object.keys(c.cosas || {}).map(function (id) { return { id: id, d: c.cosas[id].d, ts: c.cosas[id].ts }; })
        .filter(function (x) { return x.ts > (f.ultimoCosas || 0) - 5; }).sort(function (a, b) { return a.ts - b.ts; }));
      C.cosasListas(cid);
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
      if (n.subidas === s0 && !l.some(function (m) { return m.en(function (S, C) {
        var r = C.porSubir(cid), k = C.porSubirCosas(cid);
        return r && k && r.pon.length + r.quita.length + k.pon.length + k.quita.length;
      }); })) return i;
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

  t.grupo("las categorías que se usan son de todos");
  var suya = A.en(function (S) { return S.addCategory({ name: "Mascotas", kind: "out", color: 4 }).id; });
  gasto(A, idA, 9, "Pienso", suya);
  N.calma(cid, [A, B]);
  var enB = de(B, "Pienso").categoryId;
  t.es("si no la tiene, se crea", B.en(function (S) { return S.catById(enB).name; }), "Mascotas");
  B.en(function (S) { S.updateCategory(enB, { name: "El perro" }); });
  t.es("cambiarle el nombre se lo cambia a todos", [N.calma(cid, [A, B]) >= 0, A.en(function (S) { return S.catById(suya).name; })], [true, "El perro"]);
  A.en(function (S) { S.addCategory({ name: "Sorpresa para Bea", kind: "out" }); });
  N.calma(cid, [A, B]);
  t.es("la que no se usa aquí no se le cuenta a nadie", [JSON.stringify(N.cuentas[cid]).indexOf("Sorpresa"), B.en(function (S) { return S.state.categories.some(function (c) { return /Sorpresa/.test(c.name); }); })], [-1, false]);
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

  tres();
};

/* Tres personas en la misma cuenta, y todo lo que cuelga de ella. */
function tres() {
  var N = nube(), A = movil("ana"), B = movil("bea"), C3 = movil("carlos"), L = [A, B, C3], c = "piso", id = {};
  var hoy = A.S.ymd(new Date()), mes = hoy.slice(0, 7);
  A.S.state.accounts.length;
  id.ana = A.en(function (S, C) {
    var a = S.addAccount({ name: "Piso", opening: 1000 });
    S.addRecurring({ kind: "out", note: "Alquiler", amount: 600, categoryId: "hogar", accountId: a.id, day: 1, freq: "mensual" });
    S.addLimite({ name: "Súper", importe: 300, ambito: "solo", categoryIds: ["comida"], accountIds: [a.id] });
    S.addLimite({ name: "Mío", importe: 50, ambito: "todas" });
    S.addApartado({ name: "Vacaciones", accountId: a.id, porCiclo: 40, categoryIds: ["ocio"] });
    C.empezar(a.id, c, false);
    return a.id;
  });
  N.cuentas[c] = { nombre: "Piso", ini: 100000, uids: ["ana", "bea", "carlos"], gente: { ana: "Ana", bea: "Bea", carlos: "Carlos" }, dueno: "ana", movs: {}, cosas: {} };
  N.sube(A, c);
  [B, C3].forEach(function (m) { id[m.uid] = m.en(function (S, C) { return C.unir(c, N.cuentas[c]).id; }); });
  t.grupo("tres en la misma cuenta");
  t.es("se quedan tranquilos", N.calma(c, L) >= 0, true);
  var de = function (m, que, n) { return m.en(function (S) { return (S.state[que] || []).filter(function (x) { return (x.name || x.note) === n; }); }); };
  /* Todo lo de la cuenta, dicho sin los nombres internos de cada móvil. */
  var foto = function (m) {
    return m.en(function (S, C) {
      var a = C.local(c), cat = function (x) { var k = S.catById(x), p = k.parentId && S.catById(k.parentId); return (p ? p.name + "/" : "") + k.name + k.color + S.catIcon(k); };
      var o = { n: a.name, l: a.limite || 0, s: S.accountBalance(a.id) };
      o.t = S.state.transactions.filter(function (x) { return x.accountId === a.id; }).map(function (x) {
        var ap = x.apartadoId && S.apartadoById(x.apartadoId);
        return [x.date, x.kind, x.amount, x.note, cat(x.categoryId), ap ? ap.name : "", x.ciclo || ""].join("|"); }).sort();
      o.r = S.state.recurring.filter(function (x) { return x.accountId === a.id && x.kind !== "transfer"; }).map(function (x) { return [x.note, x.amount, x.day, x.active, x.lastPosted, x.confirmar, x.pagadas || 0, cat(x.categoryId)].join("|"); }).sort();
      o.p = S.pendientes().filter(function (x) { return x.accountId === a.id; }).map(function (x) { return [x.note, x.amount, x.date, x.aplazadoHasta || ""].join("|"); }).sort();
      o.li = S.limites().filter(function (x) { return x.accountIds && x.accountIds.length === 1 && x.accountIds[0] === a.id; }).map(function (x) { return [x.name, x.importe, x.ambito, x.unidad || "", x.categoryIds.map(cat).sort()].join("|"); }).sort();
      o.ap = S.apartadosDe(a.id).map(function (x) { return [x.name, x.porCiclo, S.estadoDeApartado(x.id).saldo, x.categoryIds.map(cat).sort()].join("|"); }).sort();
      return JSON.stringify(o);
    });
  };
  var iguales = function () { var f = L.map(foto); if (f[0] !== f[1] || f[0] !== f[2]) console.log(f.join("\n")); return f[0] === f[1] && f[0] === f[2]; };
  t.es("a todos les llega el programado, el límite y el apartado", [B, C3].map(function (m) { return [de(m, "recurring", "Alquiler").length, de(m, "limites", "Súper").length, de(m, "apartados", "Vacaciones").length]; }), [[1, 1, 1], [1, 1, 1]]);
  t.es("pero no el límite que es de todas tus cuentas", [de(B, "limites", "Mío").length, JSON.stringify(N.cuentas[c]).indexOf("Mío")], [0, -1]);
  t.es("y ven lo mismo", iguales(), true);

  t.grupo("un programado no se apunta dos veces");
  L.forEach(function (m) { m.en(function (S) { S.runRecurring(); S.rellenarApartados(); }); });
  N.calma(c, L);
  t.es("cada móvil lo apunta por su cuenta y hay uno", L.map(function (m) { return de(m, "transactions", "Alquiler").length; }), [1, 1, 1]);
  t.es("y cuadra", L.map(function (m) { return m.en(function (S) { return S.accountBalance(id[m.uid]); }); }), [400, 400, 400]);
  C3.en(function (S) { S.updateRecurring(de(C3, "recurring", "Alquiler")[0].id, { amount: 650 }); });
  A.en(function (S) { S.updateRecurring(de(A, "recurring", "Alquiler")[0].id, { day: 5 }); });
  N.calma(c, L);
  t.es("si uno cambia el importe y otro el día, valen los dos", L.map(function (m) { var r = de(m, "recurring", "Alquiler")[0]; return [r.amount, r.day]; }), [[650, 5], [650, 5], [650, 5]]);
  [A, B].forEach(function (m) { m.en(function (S) { S.hacerTurno({ rec: de(m, "recurring", "Alquiler")[0].id }, 650); }); });
  N.calma(c, L);
  t.es("si dos dicen a la vez que ya está pagado, es un pago", L.map(function (m) { return de(m, "transactions", "Alquiler").length; }), [2, 2, 2]);
  t.es("y ven lo mismo", iguales(), true);

  t.grupo("lo que espera respuesta");
  B.en(function (S) { S.addRecurring({ kind: "out", note: "Luz", amount: 60, categoryId: "hogar", accountId: id.bea, day: 1, freq: "mensual", confirmar: true }); });
  N.calma(c, L);
  L.forEach(function (m) { m.en(function (S) { S.runRecurring(); }); });
  N.calma(c, L);
  t.es("se pregunta a todos, una vez", L.map(function (m) { return de(m, "pendientes", "Luz").length; }), [1, 1, 1]);
  C3.en(function (S) { S.aplazarPendiente(de(C3, "pendientes", "Luz")[0].id, 3); });
  N.calma(c, L);
  t.es("posponerlo lo pospone para todos", [!!de(A, "pendientes", "Luz")[0].aplazadoHasta, iguales()], [true, true]);
  A.en(function (S) { S.confirmarPendiente(de(A, "pendientes", "Luz")[0].id, 72.5); });
  N.calma(c, L);
  t.es("contestar contesta por todos", L.map(function (m) { return [de(m, "pendientes", "Luz").length, de(m, "transactions", "Luz").length]; }), [[0, 1], [0, 1], [0, 1]]);

  t.grupo("límites, apartados y la cuenta");
  B.en(function (S) { S.updateLimite(de(B, "limites", "Súper")[0].id, { importe: 350 }); S.aportar(de(B, "apartados", "Vacaciones")[0].id, 25); });
  C3.en(function (S) { S.aportar(de(C3, "apartados", "Vacaciones")[0].id, 10); });
  N.calma(c, L);
  t.es("si dos meten dinero en un apartado, están los dos", L.map(function (m) { return m.en(function (S) { return S.estadoDeApartado(de(m, "apartados", "Vacaciones")[0].id).metido; }); }), [75, 75, 75]);
  C3.en(function (S) { S.addTx({ kind: "out", amount: 15, note: "Cine", categoryId: "ocio", accountId: id.carlos, date: hoy }); });
  N.calma(c, L);
  t.es("y lo gastado sale del mismo apartado", L.map(function (m) { return m.en(function (S) { return S.estadoDeApartado(de(m, "apartados", "Vacaciones")[0].id).saldo; }); }), [60, 60, 60]);
  C3.en(function (S) { S.updateAccount(id.carlos, { name: "El piso", limite: 900 }); });
  N.calma(c, L);
  t.es("el nombre y el tope también son de todos", [A.S.cuentaPorId(id.ana).name, A.S.cuentaPorId(id.ana).limite, iguales()], ["El piso", 900, true]);
  B.en(function (S) { S.deleteLimite(de(B, "limites", "Súper")[0].id); S.deleteApartado(de(B, "apartados", "Vacaciones")[0].id); });
  N.calma(c, L);
  t.es("borrar borra para todos", L.map(function (m) { return [de(m, "limites", "Súper").length, de(m, "apartados", "Vacaciones").length]; }).concat([[iguales()]]), [[0, 0], [0, 0], [0, 0], [true]]);
  t.es("sin tocar el que era solo tuyo", de(A, "limites", "Mío").length, 1);

  t.grupo("una copia vieja no deshace lo de los demás");
  var copia = B.en(function (S) { return S.exportJson(); });
  A.en(function (S) { S.updateRecurring(de(A, "recurring", "Alquiler")[0].id, { amount: 700 }); S.deleteRecurring(de(A, "recurring", "Luz")[0].id); });
  N.calma(c, L);
  B.en(function (S) { S.importJson(copia); });
  t.es("no sube nada de golpe", N.sube(B, c), 0);
  N.calma(c, L);
  t.es("y manda la nube", [de(B, "recurring", "Alquiler")[0].amount, de(B, "recurring", "Luz").length, iguales()], [700, 0, true]);
  A.en(function (S) { S.clearAll(); });
  N.calma(c, [B, C3]);
  t.es("vaciar un móvil no borra nada a los demás", [de(B, "recurring", "Alquiler").length, de(C3, "recurring", "Alquiler").length], [1, 1]);
  A.en(function (S) { S.restaurarCopiaAntes(); });
  N.calma(c, L);
  t.es("y al volver, igual", iguales(), true);

  t.grupo("dejarla y volver");
  C3.en(function (S, C) { C.soltar(c); });
  t.es("te quedas con el programado", de(C3, "recurring", "Alquiler").length, 1);
  C3.en(function (S, C) { C.unir(c, N.cuentas[c]); });
  N.calma(c, L);
  t.es("y al volver, tu copia y la compartida no se mezclan", [de(C3, "recurring", "Alquiler").length, de(A, "recurring", "Alquiler").length, iguales()], [2, 1, true]);
  t.es("se calla", N.calma(c, L), 0);

  t.grupo("a lo bruto: cambios al azar en los tres, a ratos sin cobertura");
  var s = 7, azar = function (n) { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor(s / 2147483648 * n); };
  var malas = 0, sinCalma = 0, vuelta, puestos = {};
  for (vuelta = 0; vuelta < 60; vuelta++) {
    for (var i = 0; i < 8; i++) {
      var m = L[azar(3)];
      m.en(function (S, C) {
        var a = C.local(c), uno = function (l) { return l.length ? l[azar(l.length)] : null; }, x;
        var T = S.state.transactions.filter(function (y) { return y.accountId === a.id && y.kind !== "transfer"; });
        var R = S.state.recurring.filter(function (y) { return y.accountId === a.id; }), P = S.pendientes().filter(function (y) { return y.accountId === a.id; });
        var LI = S.limites().filter(function (y) { return y.accountIds && y.accountIds[0] === a.id; }), AP = S.apartadosDe(a.id);
        var K = S.categoriesOf("out").filter(function (y) { return !y.sistema; });
        switch (azar(17)) {
          case 0: case 1: case 2: puestos["g" + vuelta + "-" + i] = 1; S.addTx({ kind: "out", amount: 1 + azar(5000) / 100, note: "g" + vuelta + "-" + i, categoryId: uno(K).id, accountId: a.id, date: hoy }); break;
          case 3: if ((x = uno(T))) S.updateTx(x.id, { amount: 1 + azar(900) }); break;
          case 4: if ((x = uno(T))) { delete puestos[x.note]; S.deleteTx(x.id); } break;
          case 5: S.corregirSaldo(a.id, azar(3000)); break;
          case 6: x = azar(3) ? "out" : "in"; S.addRecurring({ kind: x, note: "p" + azar(6), amount: 1 + azar(200), categoryId: x === "in" ? "ingreso" : uno(K).id, accountId: a.id, day: 1 + azar(5), confirmar: !azar(2) }); S.runRecurring(); break;
          case 7: if ((x = uno(R))) S.updateRecurring(x.id, azar(2) ? { amount: 1 + azar(500) } : { note: "n" + azar(9) }); break;
          case 8: if ((x = uno(R)) && azar(2)) S.deleteRecurring(x.id); break;
          case 9: if ((x = uno(R)) && S.sePuedeAdelantar(x)) S.hacerTurno({ rec: x.id }, 5); break;
          case 10: if ((x = uno(P))) (azar(2) ? S.confirmarPendiente(x.id, 9) : S.descartarPendiente(x.id)); break;
          case 11: S.addLimite({ name: "l" + azar(5), importe: azar(400), ambito: "salvo", categoryIds: [uno(K).id], accountIds: [a.id] }); break;
          case 12: if ((x = uno(LI))) (azar(3) ? S.updateLimite(x.id, { importe: azar(400) }) : S.deleteLimite(x.id)); break;
          case 13: S.addApartado({ name: "a" + azar(5), porCiclo: azar(50), accountId: a.id, categoryIds: [uno(K).id] }); break;
          case 14: if ((x = uno(AP))) (azar(3) ? S.aportar(x.id, 1 + azar(20)) : S.deleteApartado(x.id)); break;
          case 15: S.updateCategory(uno(K).id, { name: "c" + azar(40), color: 1 + azar(15) }); break;
          case 16: S.addCategory({ name: "h" + azar(40), kind: "out", parentId: azar(2) ? (uno(K.filter(function (y) { return !y.parentId; })) || {}).id : null }); break;
        }
      });
      if (!azar(3)) N.sube(L[azar(3)], c);
      if (!azar(3)) N.baja(L[azar(3)], c);
    }
    if (N.calma(c, L) < 0) sinCalma++;
    if (!iguales()) { malas++; if (malas > 1) break; }
  }
  t.es("60 vueltas y siempre acaban iguales", [vuelta, malas, sinCalma], [60, 0, 0]);
  t.es("sin perder ni repetir un solo gasto", L.map(function (m) {
    var g = m.S.state.transactions.filter(function (y) { return /^g\d+-/.test(y.note); }).map(function (y) { return y.note; });
    var falta = Object.keys(puestos).filter(function (k) { return g.indexOf(k) < 0; }).length;
    return [falta, g.length - g.filter(function (k, i) { return g.indexOf(k) === i; }).length];
  }), L.map(function () { return [0, 0]; }));
}
