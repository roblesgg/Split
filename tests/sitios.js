/* ============================================================
   split — tus cuentas en todos tus dispositivos

   Varios aparatos de la misma persona y una nube de mentira. Dos cosas se
   comprueban por encima de todo: que nada se pierda y que todos acaben
   viendo lo mismo.
   ============================================================ */

var t = require("./ayuda");
var ARCHIVOS = ["core/base", "core/format", "core/dates", "data/ciclo", "data/catalog", "data/demo", "data/state", "data/tx",
  "data/accounts", "data/categories", "data/tags", "data/goals", "data/recurring", "data/pendientes", "data/turnos", "data/banco", "data/budget",
  "data/apartados", "data/objetivo", "data/limites", "data/paneles", "data/select", "data/prefs", "data/ajustes", "data/compartir", "data/juntos", "data/sitios", "store"]
  .map(function (x) { return "js/" + x + ".js"; });

function aparato(g) {
  g = g || {};
  var ls = { lleno: false, getItem: function (k) { return k in g ? g[k] : null; }, setItem: function (k, v) { if (ls.lleno) throw new Error("lleno"); g[k] = String(v); }, removeItem: function (k) { delete g[k]; } };
  global.localStorage = ls;
  global.document = { documentElement: { setAttribute: function () {}, style: {} }, querySelector: function () { return null; } };
  var w = t.cargar(ARCHIVOS, { localStorage: ls });
  w.Store.load();
  var m = { S: w.Store, D: w.Datos, g: g, ls: ls, desde: 0 };
  m.en = function (fn) { global.localStorage = ls; global.window = w; return fn(w.Store, w.Store.Sitios); };
  return m;
}
function copia(o) { return JSON.parse(JSON.stringify(o)); }

function Nube() {
  var n = { p: {}, ts: {}, reloj: 0, escrituras: 0 };
  n.escribe = function (pon) { n.reloj++; Object.keys(pon).forEach(function (k) { n.p[k] = JSON.stringify(pon[k]); n.ts[k] = n.reloj; n.escrituras++; }); };
  n.lee = function (l) { var r = {}; l.forEach(function (k) { r[k] = n.p[k] ? JSON.parse(n.p[k]) : {}; }); return r; };
  n.todo = function () { return n.lee(Object.keys(n.p)); };
  n.enciende = function (m) {
    m.en(function (S, X) {
      X.enciende("yo", "n1");
      if (!Object.keys(n.p).length) { var e = X.entero(null); n.escribe(e); X.recuerda(copia(e)); }
      else { if (!X.toma(n.todo())) throw new Error("no toma"); X.recuerda(n.todo()); }
      m.desde = n.reloj;
    });
  };
  n.baja = function (m, todo) {
    m.en(function (S, X) {
      var l = Object.keys(n.p).filter(function (k) { return todo || n.ts[k] > m.desde; });
      if (l.length && X.llega(n.lee(l)) === null) return;
      m.desde = n.reloj;
    });
  };
  n.sube = function (m) {
    m.en(function (S, X) {
      var s = X.sucias();
      if (!s.length) return;
      var pl = X.plan(n.lee(s));
      n.escribe(copia(pl.pon));
      X.aplicar(pl, true);
    });
  };
  n.va = function () { var l = [].slice.call(arguments); for (var i = 0; i < 3; i++) l.forEach(function (m) { n.baja(m); n.sube(m); }); };
  return n;
}

/* Cómo está todo, sin mirar el orden ni lo que es de cada aparato. */
function resumen(m) {
  return m.en(function (S) {
    var s = copia(S.state), orden = function (l) { return (l || []).slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }); };
    delete s.panelActivo; delete s.createdAt; delete s.version;
    ["accounts", "transactions", "categories", "tags", "apartados", "limites", "recurring", "goals", "pendientes"].forEach(function (k) { s[k] = orden(s[k]); });
    var limpia = function (o) { if (Array.isArray(o)) return o.map(limpia); if (o && typeof o === "object") { var r = {}; Object.keys(o).sort().forEach(function (k) { if (k !== "attachments") r[k] = limpia(o[k]); }); return r; } return o; };
    return JSON.stringify(limpia(s));
  });
}
function gasto(m, nota, v, cta, extra) { return m.en(function (S) { return S.addTx(Object.assign({ kind: "out", amount: v, note: nota, categoryId: "comida", accountId: cta || S.state.accounts[0].id, date: S.ymd(new Date()) }, extra || {})).id; }); }
function hay(m, nota) { return m.en(function (S) { return S.state.transactions.filter(function (x) { return x.note === nota; }).length; }); }
function mov(m, id) { return m.en(function (S) { return S.state.transactions.find(function (x) { return x.id === id; }); }); }

module.exports = function () {
  t.grupo("encenderlo y abrirlo en otro sitio");
  var n = Nube(), A = aparato(), B = aparato(), id, r;
  A.en(function (S) { S.reset(); S.runRecurring(); }); A = aparato(A.g);
  var movs = A.S.state.transactions.length, eraA = resumen(A);
  n.enciende(A);
  t.es("encenderlo no cambia nada aquí", resumen(A) === eraA, true);
  t.es("y no queda nada por subir", A.en(function (S, X) { return X.sucias(); }), []);
  t.es("sube en unos pocos trozos", Object.keys(n.p).length <= 41, true);
  t.es("uno recién instalado está vacío", B.en(function (S, X) { return X.vacio(); }), true);
  n.enciende(B);
  t.es("en el otro sale todo igual", resumen(B) === resumen(A), true);
  t.es("con los mismos movimientos", B.S.state.transactions.length, movs);
  t.es("y se da cuenta de que es lo mismo", B.en(function (S, X) { return X.iguales(n.todo()); }), true);

  t.grupo("el día a día");
  id = gasto(A, "Pan", 1.2); n.va(A, B);
  t.es("lo de uno llega al otro", hay(B, "Pan"), 1);
  var w = n.escrituras; n.va(A, B);
  t.es("y si no hay nada nuevo no se escribe nada", n.escrituras, w);
  gasto(A, "Leche", 1); w = n.escrituras; n.sube(A);
  t.es("un gasto es una sola escritura", n.escrituras - w, 1);
  n.va(A, B);
  B.en(function (S) { S.updateTx(id, { amount: 2.5 }); }); n.va(A, B);
  t.es("cambiarlo allí lo cambia aquí", mov(A, id).amount, 2.5);
  A.en(function (S) { S.deleteTx(id); }); n.va(A, B);
  t.es("borrarlo aquí lo borra allí", hay(B, "Pan"), 0);
  t.es("y no resucita", [hay(A, "Pan"), resumen(A) === resumen(B)], [0, true]);
  A.en(function (S) { S.updateAccount(S.state.accounts[0].id, { name: "Nómina" }); S.setDiaDeCorte(25); S.addLimite({ name: "Bares", importe: 90, ambito: "todo", categoryIds: [], accountIds: [] }); S.addTag("viaje"); });
  n.va(A, B);
  t.es("también cuentas, límites, etiquetas y ajustes del mes", B.en(function (S) { return [S.state.accounts[0].name, S.diaDeCorte(), S.limites().some(function (l) { return l.name === "Bares"; }), resumen(A) === resumen(B)]; }), ["Nómina", 25, true, true]);
  var idx = A.S.state.accounts[1].id;
  A.en(function (S) { S.setCuentaDelPanel(idx); S.save(); }); n.va(A, B);
  t.es("con qué cuenta se abre es de cada uno", B.S.state.panelActivo === idx, false);

  t.grupo("los dos sin conexión");
  id = gasto(A, "Cena", 30); n.va(A, B);
  gasto(A, "Solo A", 1); gasto(B, "Solo B", 2); n.va(A, B);
  t.es("no se pierde lo de ninguno", [hay(A, "Solo B"), hay(B, "Solo A"), resumen(A) === resumen(B)], [1, 1, true]);
  A.en(function (S) { S.updateTx(id, { amount: 31 }); }); B.en(function (S) { S.updateTx(id, { amount: 32 }); }); n.va(A, B);
  t.es("si cambian lo mismo, acaban viendo lo mismo", [mov(A, id).amount === mov(B, id).amount, mov(A, id).amount > 30], [true, true]);
  A.en(function (S) { S.deleteTx(id); }); B.en(function (S) { S.updateTx(id, { amount: 40 }); }); n.va(A, B);
  t.es("entre borrar y cambiar, gana cambiar", [mov(A, id) && mov(A, id).amount, mov(B, id) && mov(B, id).amount], [40, 40]);
  B.en(function (S) { S.updateTx(id, { amount: 41 }); }); A.en(function (S) { S.deleteTx(id); }); n.sube(A); n.va(B, A);
  t.es("da igual quién llegue antes", [!!mov(A, id), !!mov(B, id)], [true, true]);
  var cta = A.S.state.accounts[0].id;
  A.en(function (S) { S.updateAccount(cta, { name: "La buena" }); }); B.en(function (S) { S.updateAccount(cta, { icon: "piggy" }); }); n.va(A, B);
  t.es("dos cambios en la misma cuenta valen los dos", A.en(function (S) { var c = S.cuentaPorId(cta); return [c.name, c.icon]; }), ["La buena", "piggy"]);
  var rec = A.en(function (S) { return S.addRecurring({ kind: "out", note: "Fibra", amount: 30, categoryId: "hogar", accountId: cta, day: 1 }); }); n.va(A, B);
  A.en(function (S) { S.updateRecurring(rec.id, { lastPosted: "2020-01" }); S.state.recurring.find(function (x) { return x.id === rec.id; }).lastPosted = null; S.save(); });
  n.va(A, B);
  var antes = [hay(A, "Fibra"), hay(B, "Fibra")];
  [A, B].forEach(function (m) { m.en(function (S) { var x = S.state.recurring.find(function (y) { return y.id === rec.id; }); x.lastPosted = m.D.addMonths(m.D.monthKey(m.D.ymd(new Date())), -1); S.save(); S.runRecurring(); }); });
  n.va(A, B);
  t.es("el mismo recibo apuntado en los dos es uno", [hay(A, "Fibra") - antes[0], hay(B, "Fibra") - antes[1]], [hay(A, "Fibra") - antes[0], hay(A, "Fibra") - antes[0]]);
  t.es("y como mucho uno más", hay(A, "Fibra") - antes[0] <= 1, true);

  t.grupo("borrar una cuenta");
  var nc = A.en(function (S) { return S.addAccount({ name: "Vieja", type: "Banco" }).id; });
  gasto(A, "En la vieja", 5, nc); n.va(A, B);
  A.en(function (S) { S.deleteAccount(nc, { conMovimientos: true, movimientos: true }); });
  if (A.S.cuentaPorId(nc)) A.en(function (S) { S.state.transactions = S.state.transactions.filter(function (x) { return x.accountId !== nc; }); S.state.accounts = S.state.accounts.filter(function (x) { return x.id !== nc; }); S.save(); });
  gasto(B, "Tarde", 7, nc); n.va(A, B);
  t.es("si otro apuntó algo en ella, vuelve con eso", [!!A.S.cuentaPorId(nc), !!B.S.cuentaPorId(nc), hay(A, "Tarde"), hay(A, "En la vieja")], [true, true, 1, 0]);
  t.es("con su nombre", A.S.cuentaPorId(nc).name, "Vieja");
  t.es("y los dos igual", resumen(A) === resumen(B), true);
  var foto = A.en(function (S) { return S.exportJson(); }), cuantos = A.S.state.transactions.length;
  A.en(function (S) { S.state.transactions = S.state.transactions.filter(function (x) { return x.accountId !== cta; }); S.state.accounts = S.state.accounts.filter(function (x) { return x.id !== cta; }); S.save(); });
  n.va(A, B);
  t.es("borrar una grande llega", B.S.cuentaPorId(cta) == null || !B.S.state.accounts.some(function (x) { return x.id === cta; }), true);
  t.es("y antes se aparta una copia", B.en(function (S) { return S.hayCopiaAntes(); }), true);
  A.en(function (S) { S.volverAFoto(foto); }); n.va(A, B);
  t.es("deshacerlo la devuelve en todos", [A.S.state.transactions.length, B.S.state.transactions.length], [cuantos, cuantos]);

  t.grupo("que no se pierda nada");
  var total = B.S.state.transactions.length;
  A.g["split.state.v1"] = "{roto";
  A = aparato(A.g); n.baja(A, true); n.sube(A); n.va(A, B);
  t.es("un móvil con los datos rotos no borra nada fuera", B.S.state.transactions.length, total);
  t.es("y recupera los suyos", A.S.state.transactions.length, total);
  delete A.g["split.state.v1"]; A = aparato(A.g);
  t.es("si se han ido del todo, se sabe que faltan", A.en(function (S, X) { return X.falta(); }), true);
  n.baja(A, true); n.va(A, B);
  t.es("y vuelven", [A.S.state.transactions.length, B.S.state.transactions.length], [total, total]);
  t.es("aunque nazca con la forma de antes, se pone al día", A.en(function (S, X) { return S.state.version === X.version(); }), true);
  A.en(function (S) { S.clearAll(); });
  t.es("vaciar no decide solo por los demás", A.en(function (S, X) { return X.libro().elige; }), "vaciar");
  A.en(function (S) { S.restaurarCopiaAntes(); }); A.en(function (S, X) { X.libro().elige = ""; }); n.va(A, B);
  t.es("y volver atrás lo deja todo", [A.S.state.transactions.length, B.S.state.transactions.length], [total, total]);
  B.ls.lleno = true; gasto(A, "Sin sitio", 3); n.sube(A); n.baja(B); B.ls.lleno = false;
  n.va(A, B);
  t.es("si no cabe, no se da por recibido", hay(B, "Sin sitio"), 1);
  A.en(function (S, X) {
    var s = X.sucias; gasto(A, "Antes", 1);
    var pl = X.plan(n.lee(X.sucias())); n.escribe(copia(pl.pon));
    var q = S.state.transactions.find(function (x) { return x.note === "Antes"; }); S.updateTx(q.id, { amount: 9 });
    X.aplicar(pl, true);
    t.es("lo que cambias mientras sube no se pisa", [q.amount, X.sucias().length], [9, 1]);
  });
  n.va(A, B);
  t.es("y sube después", B.S.state.transactions.find(function (x) { return x.note === "Antes"; }).amount, 9);

  t.grupo("fotos");
  id = gasto(A, "Con foto", 4, null, { attachments: ["foto-de-prueba"] }); n.va(A, B);
  t.es("la foto no sube", [JSON.stringify(n.p).indexOf("foto-de-prueba") < 0, mov(B, id).attachments], [true, []]);
  B.en(function (S) { S.updateTx(id, { amount: 5 }); }); n.va(A, B);
  t.es("y donde se hizo sigue estando", [mov(A, id).amount, mov(A, id).attachments], [5, ["foto-de-prueba"]]);

  t.grupo("elegir");
  var C = aparato(); C.en(function (S) { S.reset(); }); C = aparato(C.g); gasto(C, "De C", 8);
  t.es("con datos distintos no son iguales", C.en(function (S, X) { return X.iguales(n.todo()); }), false);
  t.es("los de la nube", C.en(function (S, X) { return X.toma(n.todo()); }), true);
  t.es("dejan una copia de los de aquí", C.en(function (S) { S.restaurarCopiaAntes(); return S.state.transactions.some(function (x) { return x.note === "De C"; }); }), true);
  C.en(function (S, X) { X.enciende("yo", "n1"); var e = X.entero(n.todo()); n.escribe(e); X.recuerda(copia(e)); C.desde = n.reloj; });
  n.va(C, A, B);
  t.es("los de aquí pasan a todos", [resumen(A) === resumen(C), resumen(B) === resumen(C), hay(A, "De C")], [true, true, 1]);
  t.es("y allí queda copia de lo que había", A.en(function (S) { return S.hayCopiaAntes(); }), true);
  C.ls.lleno = true; var eraC = resumen(C);
  t.es("si no se puede guardar, no se toca", [C.en(function (S, X) { return X.toma(n.todo()); }), resumen(C) === eraC], [false, true]);
  C.ls.lleno = false;

  t.grupo("a lo loco");
  var semilla = 7, azar = function (k) { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor(semilla / 2147483648 * k); };
  var N = Nube(), l = [aparato(), aparato(), aparato()], malos = 0, nacidos = {}, muertos = {};
  l[0].en(function (S) { S.reset(); }); l[0] = aparato(l[0].g); l.forEach(N.enciende);
  for (var v = 0; v < 60; v++) {
    for (var k = 0; k < 4; k++) {
      var m = l[azar(3)], que = azar(9), s = m.S.state, x = s.transactions[azar(s.transactions.length)], c = s.accounts[azar(s.accounts.length)];
      if (que < 3) nacidos[gasto(m, "g" + v + k, 1 + azar(50), c && c.id)] = 1;
      else if (que < 5 && x) m.en(function (S) { S.updateTx(x.id, { amount: 1 + azar(90) }); });
      else if (que === 5 && x) { m.en(function (S) { S.deleteTx(x.id); }); muertos[x.id] = 1; }
      else if (que === 6 && c) m.en(function (S) { S.updateAccount(c.id, { name: "c" + v }); });
      else if (que === 7) m.en(function (S) { S.addLimite({ name: "l" + v + k, importe: 5 + azar(50), ambito: "todo", categoryIds: [], accountIds: [] }); });
      else m.en(function (S) { S.runRecurring(); });
      if (azar(3) === 0) { N.baja(l[azar(3)]); }
      if (azar(3) === 0) { N.sube(l[azar(3)]); }
    }
    if (azar(4) === 0) { N.va(l[0], l[1], l[2]); if (resumen(l[0]) !== resumen(l[1]) || resumen(l[1]) !== resumen(l[2])) malos++; }
  }
  N.va(l[0], l[1], l[2]);
  t.es("tres aparatos y 240 cambios revueltos acaban iguales", [malos, resumen(l[0]) === resumen(l[1]), resumen(l[1]) === resumen(l[2])], [0, true, true]);
  t.es("y no falta ninguno que nadie borrara", Object.keys(nacidos).filter(function (i) { return !muertos[i] && !mov(l[2], i); }), []);
};
