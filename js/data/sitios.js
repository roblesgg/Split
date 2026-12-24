/* ============================================================
   split — tus cuentas en todos tus dispositivos: qué sube y qué baja

   Es opcional. Si se enciende, lo que hay en este dispositivo y lo que hay
   en la nube se van igualando. Este archivo no habla con nadie: compara y
   decide. Quien lleva y trae es js/sitios.js.

   Los datos no cambian de forma. Siguen viviendo aquí, enteros, y la app
   funciona igual sin conexión: la nube es otra copia, no el sitio de donde
   se lee.

   Se compara cosa a cosa —cada movimiento, cada cuenta, cada límite— con
   cómo estaba la última vez que se vio en la nube (la `base`):

   - Si solo ha cambiado en un lado, vale ese.
   - Si ha cambiado en los dos, se juntan los campos; en un movimiento, vale
     el de aquí. Todos acaban viendo lo mismo.
   - Entre borrar y cambiar, gana cambiar.
   - Que algo falte aquí no es haberlo borrado. Solo cuenta lo que se ha
     quitado estando la app abierta. Un móvil que pierde los datos, o que
     recupera una copia vieja, no se los lleva por delante a los demás.
   - Una cuenta de la que cuelga algo nuevo no se borra.

   Cambiar los datos enteros —importar, vaciar, los de ejemplo— no se
   decide solo: se para y se pregunta cuál vale.

   Las fotos de los tickets se quedan donde se hicieron, y con qué cuenta se
   abre la app es de cada dispositivo.

   En la nube va en trozos, no en miles de fichas: así abrirla en un sitio
   nuevo son unas decenas de lecturas y no una por movimiento.

   OJO al subir la versión del esquema (js/data/state.js): lo que baje puede
   haberlo escrito una app anterior. Mientras los cambios sean campos nuevos
   con un valor por defecto no pasa nada; si no, hay que migrarlo aquí.
   ============================================================ */

(function () {
  "use strict";

  var D = window.Datos;
  var CLAVE = "split.sitios";
  var LISTAS = ["accounts", "categories", "tags", "apartados", "limites", "recurring", "goals", "pendientes", "transactions"];
  var DE_AQUI = { version: 1, createdAt: 1, panelActivo: 1 };
  var CUBOS = 32;

  /* ---------- lo que se sabe de la nube ---------- */

  var libro = null;
  function nuevoLibro() { return { activa: false, uid: "", nube: "", desde: 0, base: {}, borrados: {}, elige: "" }; }
  function lee() {
    if (libro) return libro;
    try { libro = JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { libro = null; }
    if (!libro || typeof libro !== "object" || !libro.base || !libro.borrados) libro = nuevoLibro();
    return libro;
  }
  function guardaLibro() {
    try { localStorage.setItem(CLAVE, JSON.stringify(lee())); return true; } catch (e) { return false; }
  }
  function olvida() { libro = nuevoLibro(); try { localStorage.removeItem(CLAVE); } catch (e) { /* sin sitio, nada que quitar */ } }

  /* ---------- cada cosa, en una línea que se pueda comparar ---------- */

  function canon(v) {
    if (Array.isArray(v)) return "[" + v.map(function (x) { return canon(x === undefined ? null : x); }).join(",") + "]";
    if (v && typeof v === "object") {
      return "{" + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort()
        .map(function (k) { return JSON.stringify(k) + ":" + canon(v[k]); }).join(",") + "}";
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  function sinFotos(o) {
    if (!o || typeof o !== "object" || !("attachments" in o)) return o;
    var c = Object.assign({}, o); delete c.attachments; return c;
  }
  function numero(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; }
  function esMov(p) { return p.charAt(0) === "t"; }
  function parteDe(lista, id) { return lista === "transactions" ? "t-" + (numero(id) % CUBOS) : "c-" + lista; }
  function listaDe(p) { return esMov(p) ? "transactions" : p.slice(2); }
  function todas() {
    var l = LISTAS.slice(0, -1).map(function (x) { return "c-" + x; }).concat("c-otros");
    for (var i = 0; i < CUBOS; i++) l.push("t-" + i);
    return l;
  }
  /* De un movimiento basta con saber si ha cambiado; de lo demás, en qué. */
  function apunte(p, j) { return esMov(p) ? D.Compartir.huella(j) : j; }

  /* Una instalación nueva nace con la forma de una versión anterior y no se
     pone al día hasta que se vuelve a abrir. Antes de comparar, se pone. */
  var esquema = 0;
  function version() {
    if (!esquema) esquema = D.migrate(D.freshState()).version;
    return esquema;
  }
  function alEsquema() {
    if (D.state.version >= version()) return;
    var antes = D.state;
    D.state = D.migrate(D.state);
    if (mio === antes) mio = D.state;
    D.invalidateCats();
    D.save();
  }

  /* Todo lo de aquí: { parte: { id: { o, j } } } */
  function indice() {
    var r = {};
    todas().forEach(function (p) { r[p] = {}; });
    LISTAS.forEach(function (n) {
      (D.state[n] || []).forEach(function (o) {
        if (!o || typeof o.id !== "string" || !o.id) return;
        r[parteDe(n, o.id)][o.id] = { o: o, j: canon(sinFotos(o)) };
      });
    });
    Object.keys(D.state).forEach(function (k) {
      if (DE_AQUI[k] || LISTAS.indexOf(k) >= 0 || D.state[k] === undefined) return;
      r["c-otros"][k] = { o: D.state[k], j: canon(D.state[k]) };
    });
    return r;
  }

  /* ============================================================
     Decidir
     ============================================================ */

  function campoACampo(base, mio, suyo) {
    var b = {}, m = JSON.parse(mio), s = JSON.parse(suyo);
    try { b = JSON.parse(base); } catch (e) { b = {}; }
    if (!m || !s || typeof m !== "object" || typeof s !== "object" || Array.isArray(m) || Array.isArray(s)) return mio;
    b = b && typeof b === "object" ? b : {};
    var o = {};
    Object.keys(Object.assign({}, s, m)).forEach(function (k) {
      var v = canon(m[k]) !== canon(b[k]) ? m[k] : s[k];
      if (v !== undefined) o[k] = v;
    });
    return canon(o);
  }

  /* remotos: { parte: { id: objeto, o null si se borró } }, solo las que se
     han mirado. Devuelve qué cambiar aquí, qué escribir allí y qué recordar. */
  function plan(remotos) {
    alEsquema();
    var l = lee(), aqui = indice(), aplica = [], base = {}, pon = {}, queda = {};

    Object.keys(remotos).forEach(function (p) {
      if (!aqui[p]) return;
      var R = remotos[p] || {}, B = l.base[p] || {}, L = aqui[p], q = queda[p] = {};
      Object.keys(Object.assign({}, R, B, L)).forEach(function (id) {
        var r = !(id in R) ? undefined : R[id] === null ? null : canon(R[id]);
        var m = L[id] ? L[id].j : undefined, b = B[id];
        var perdido = m === undefined && b !== undefined && b !== "x" && !l.borrados[p + "/" + id];
        var yo = m === undefined ? b !== undefined && b !== "x" && !perdido : b === undefined || b === "x" || b !== apunte(p, m);
        var ella = r === undefined ? false : r === null ? b !== "x" : b === undefined || b === "x" || b !== apunte(p, r);
        var v;                                         /* lo que vale: texto, o null si no está */
        if (m === r) v = m;
        else if (m === undefined && (r === null || r === undefined)) v = null;
        else if (r === undefined) v = perdido ? null : m === undefined ? null : m;
        else if (perdido) v = r;
        else if (yo && !ella) v = m === undefined ? null : m;
        else if (!yo) v = r;
        else if (b === undefined) v = r;               /* dos que nacen con el mismo nombre: el mismo turno de un programado */
        else if (m === undefined) v = r;               /* yo lo borré y ella lo cambió */
        else if (r === null) v = m;                    /* al revés */
        else v = esMov(p) || b === "x" ? m : campoACampo(b, m, r);
        q[id] = { v: v, r: r, m: m };
      });
    });

    /* Una cuenta de la que cuelga algo no se va, ni aquí ni allí. */
    var usa = {}, llegan = {}, ido = {};
    var cuentas = function (t, a) { if (t.accountId) a[t.accountId] = 1; if (t.kind === "transfer" && t.toAccountId) a[t.toAccountId] = 1; };
    Object.keys(queda).filter(esMov).forEach(function (p) {
      Object.keys(queda[p]).forEach(function (id) {
        var x = queda[p][id];
        ido[id] = 1;
        if (!x.v) return;
        cuentas(JSON.parse(x.v), usa);
        if (x.v !== x.m) cuentas(JSON.parse(x.v), llegan);
      });
    });
    D.state.transactions.forEach(function (t) { if (!ido[t.id]) cuentas(t, usa); });
    var P = "c-accounts", c = queda[P] || {};
    Object.keys(usa).forEach(function (id) {
      var x = c[id];
      if (x ? x.v || !(x.m || x.r || llegan[id]) : aqui[P][id] || !llegan[id]) return;
      var b = (l.base[P] || {})[id], v = (x && (x.m || x.r)) || (b && b !== "x" ? b : null) ||
        canon({ id: id, name: "Cuenta recuperada", type: "Banco", icon: "wallet", color: 1, opening: 0 });
      if (!queda[P]) queda[P] = {};
      queda[P][id] = { v: v, r: x ? x.r : undefined, m: x ? x.m : undefined, suelta: !remotos[P] };
    });

    Object.keys(queda).forEach(function (p) {
      var q = queda[p], cambia = false, todo = {};
      base[p] = {};
      Object.keys(q).forEach(function (id) {
        var x = q[id], v = x.v === undefined ? null : x.v, r = x.r === undefined ? null : x.r;
        if ((x.m === undefined ? null : x.m) !== v) aplica.push({ p: p, id: id, v: v, era: x.m });
        if (x.suelta) return;
        if (v !== r) cambia = true;
        if (v !== null || x.r !== undefined || r !== null) todo[id] = v === null ? null : JSON.parse(v);
        base[p][id] = v === null ? "x" : apunte(p, v);
      });
      if (cambia) pon[p] = todo;
    });
    return { aplica: aplica, pon: pon, base: base, mirado: Object.keys(remotos) };
  }

  /* Lo de aquí que la nube todavía no tiene. */
  function sucias() {
    alEsquema();
    var l = lee(), aqui = indice();
    return Object.keys(aqui).filter(function (p) {
      var B = l.base[p] || {}, L = aqui[p];
      return Object.keys(L).some(function (id) { return B[id] === undefined || B[id] === "x" || B[id] !== apunte(p, L[id].j); }) ||
        Object.keys(B).some(function (id) { return B[id] !== "x" && !L[id] && l.borrados[p + "/" + id]; });
    });
  }

  /* Falta algo que nadie ha borrado: hay que volver a mirarlo todo. */
  function falta() {
    var l = lee(), aqui = indice();
    return Object.keys(l.base).some(function (p) {
      return Object.keys(l.base[p]).some(function (id) { return l.base[p][id] !== "x" && !(aqui[p] || {})[id] && !l.borrados[p + "/" + id]; });
    });
  }

  /* ============================================================
     Hacerlo
     ============================================================ */

  function pon(p, id, v) {
    var o = v === null ? null : JSON.parse(v), n = listaDe(p);
    if (n === "otros") { if (o === null) delete D.state[id]; else D.state[id] = o; return; }
    var l = Array.isArray(D.state[n]) ? D.state[n] : (D.state[n] = []);
    var i = l.findIndex(function (x) { return x && x.id === id; });
    if (o === null) { if (i >= 0) D.state[n] = l.filter(function (x, k) { return k !== i; }); return; }
    o.id = id;
    if (n === "transactions" || n === "pendientes") o.attachments = i >= 0 && Array.isArray(l[i].attachments) ? l[i].attachments : [];
    if (i < 0) { l.push(o); return; }
    /* El mismo objeto: puede haber una pantalla abierta que lo tenga cogido. */
    Object.keys(l[i]).forEach(function (k) { if (!(k in o)) delete l[i][k]; });
    Object.assign(l[i], o);
  }

  /* Devuelve cuántas cosas han cambiado aquí, o null si no se ha podido
     guardar: entonces no se recuerda nada y se repite la próxima vez.
     `escrito` dice si lo del plan ha llegado a la nube. */
  function aplicar(pl, escrito) {
    var l = lee(), aqui = indice(), n = 0, quita = 0;
    var va = pl.aplica.filter(function (x) {
      /* Si lo has tocado mientras se hablaba con la nube, lo tuyo va detrás. */
      var a = (aqui[x.p] || {})[x.id];
      if ((a ? a.j : undefined) !== x.era) return false;
      if (x.v === null && esMov(x.p)) quita++;
      return true;
    });
    /* Si desde otro sitio se quita mucho de golpe, antes se aparta lo que hay. */
    if (quita > 20 || (quita > 4 && quita > D.state.transactions.length * 0.3)) { if (!D.guardarCopiaAntes()) return null; }
    va.forEach(function (x) { pon(x.p, x.id, x.v); n++; });
    if (n) {
      D.invalidateCats(); D.sortTx();
      mirando = true;
      var ok = D.save();
      mirando = false;
      vistos = ids();
      if (!ok) return null;
    }
    pl.mirado.forEach(function (p) {
      if (!escrito && pl.pon[p]) {
        /* Solo se ha leído: se recuerda lo que hay allí, no lo que va a haber.
           Lo de aquí queda distinto, y por eso subirá. */
        var B = l.base[p] || {}, R = pl.leido[p] || {};
        Object.keys(R).forEach(function (id) { B[id] = R[id] === null ? "x" : apunte(p, canon(R[id])); });
        l.base[p] = B;
      } else l.base[p] = pl.base[p];
      Object.keys(l.borrados).forEach(function (k) {
        if (k.indexOf(p + "/") === 0 && l.base[p][k.slice(p.length + 1)] === "x") delete l.borrados[k];
      });
    });
    guardaLibro();
    return n;
  }

  /* Lo que llega sin haberlo pedido. Lo que haya que contestar queda sucio. */
  function llega(remotos) {
    var pl = plan(remotos);
    pl.leido = remotos;
    var n = aplicar(pl, false);
    return n === null ? null : { cambios: n, sube: Object.keys(pl.pon).length > 0 || sucias().length > 0 };
  }

  /* ============================================================
     Empezar: qué hay en cada lado
     ============================================================ */

  function vacio() {
    var s = D.state;
    return !s.transactions.length && !(s.recurring || []).length && !(s.limites || []).length && !(s.apartados || []).length && !(s.goals || []).length;
  }

  function enciende(uid, nube) {
    alEsquema();
    libro = nuevoLibro();
    libro.activa = true; libro.uid = uid; libro.nube = nube;
    vistos = ids(); mio = D.state;
  }

  /* Todo lo de aquí, para subirlo entero. Lo que hubiera allí y aquí no, se
     da por borrado: es lo que se ha elegido. */
  function entero(remotos) {
    alEsquema();
    var aqui = indice(), r = {};
    todas().forEach(function (p) {
      var o = {};
      Object.keys((remotos || {})[p] || {}).forEach(function (id) { o[id] = null; });
      Object.keys(aqui[p]).forEach(function (id) { o[id] = JSON.parse(aqui[p][id].j); });
      if (Object.keys(o).length) r[p] = o;
    });
    return r;
  }
  function recuerda(partes) {
    var l = lee();
    l.base = {}; l.borrados = {}; l.elige = "";
    Object.keys(partes).forEach(function (p) {
      l.base[p] = {};
      Object.keys(partes[p]).forEach(function (id) { l.base[p][id] = partes[p][id] === null ? "x" : apunte(p, canon(partes[p][id])); });
    });
    guardaLibro();
  }

  /* Los trozos de la nube, montados como si fueran los datos de aquí. */
  function monta(partes, v) {
    var fotos = {}, s = { version: v || version(), createdAt: D.state.createdAt, panelActivo: null };
    D.state.transactions.forEach(function (t) { if ((t.attachments || []).length) fotos[t.id] = t.attachments; });
    LISTAS.forEach(function (n) { s[n] = []; });
    Object.keys(partes).forEach(function (p) {
      var n = listaDe(p);
      Object.keys(partes[p]).forEach(function (id) {
        var o = partes[p][id];
        if (o === null) return;
        o = JSON.parse(JSON.stringify(o));
        if (n === "otros") { if (!DE_AQUI[id]) s[id] = o; return; }
        if (LISTAS.indexOf(n) < 0) return;
        if (n === "transactions" || n === "pendientes") o.attachments = fotos[id] || [];
        s[n].push(o);
      });
    });
    return s;
  }

  /* Lo de la nube en lugar de lo de aquí. Antes se aparta lo que hay, y si
     no se puede apartar o guardar, no se toca nada. */
  function toma(partes, version) {
    var antes = D.state, nuevo = monta(partes, version);
    if (!nuevo.accounts.length) return false;
    try { nuevo = D.migrate(nuevo); } catch (e) { return false; }
    if (!D.guardarCopiaAntes()) return false;
    D.state = nuevo;
    D.invalidateCats(); D.sortTx();
    mirando = true;
    var ok = D.save();
    mirando = false;
    if (!ok) { D.state = antes; D.invalidateCats(); return false; }
    vistos = ids(); mio = D.state;
    return true;
  }

  /* Al revés: va a valer lo de aquí, y lo de la nube se queda apartado. */
  function aparta(partes, version) {
    var s = monta(partes, version);
    if (!s.transactions.length) return true;
    try { localStorage.setItem(D.KEY + ".antes", JSON.stringify(s)); return true; } catch (e) { return false; }
  }

  /* Para decirle a quien elige qué hay en la nube. */
  function cuenta(partes) {
    var s = monta(partes);
    return { cuentas: s.accounts.length, movimientos: s.transactions.length, ultimo: s.transactions.reduce(function (m, t) { return t.date > m ? t.date : m; }, "") };
  }

  /* ¿Es lo mismo aquí que allí? Entonces no hay nada que elegir. */
  function iguales(partes) {
    alEsquema();
    var a = entero(null), limpia = function (o) {
      var r = {};
      Object.keys(o || {}).forEach(function (id) { if (o[id] !== null) r[id] = o[id]; });
      return canon(r);
    };
    return todas().every(function (p) { return limpia(a[p]) === limpia(partes[p]); });
  }

  /* ============================================================
     Enterarse de lo que se borra y de lo que se cambia entero
     ============================================================ */

  var vistos = null, mio = null, mirando = false;
  function ids() {
    var r = {};
    LISTAS.forEach(function (n) { (D.state[n] || []).forEach(function (o) { if (o && o.id) r[parteDe(n, o.id) + "/" + o.id] = 1; }); });
    return r;
  }

  var carga = D.load, guarda = D.save;
  D.load = function () { var r = carga.apply(null, arguments); mio = D.state; vistos = lee().activa ? ids() : null; return r; };

  D.save = function () {
    if (lee().activa && !mirando) {
      var ahora = ids(), l = lee(), n = 0;
      if (vistos && mio === D.state) {
        Object.keys(vistos).forEach(function (k) { if (!ahora[k] && !l.borrados[k]) { l.borrados[k] = 1; n++; } });
      }
      Object.keys(l.borrados).forEach(function (k) { if (ahora[k]) { delete l.borrados[k]; n++; } });
      vistos = ahora; mio = D.state;
      var r = guarda.apply(null, arguments);
      if (n && r) guardaLibro();
      return r;
    }
    return guarda.apply(null, arguments);
  };

  ["reset", "clearAll", "restaurarCopiaAntes", "importJson"].forEach(function (k) {
    var antes = D[k];
    D[k] = function () {
      var era = D.state, r = antes.apply(null, arguments);
      if (lee().activa && D.state !== era) {
        lee().elige = k === "clearAll" ? "vaciar" : "cambiar";
        vistos = ids(); mio = D.state;
        guardaLibro();
        if (D.alGuardar) D.alGuardar();
      }
      return r;
    };
  });

  /* Deshacer vuelve a una foto de hace un momento: lo que vuelve ya no está
     borrado, y lo demás sigue como estaba. */
  var foto = D.volverAFoto;
  D.volverAFoto = function () {
    var r = foto.apply(null, arguments);
    if (r && lee().activa) {
      var l = lee();
      vistos = ids(); mio = D.state;
      Object.keys(l.borrados).forEach(function (k) { if (vistos[k]) delete l.borrados[k]; });
      guardaLibro();
      if (D.alGuardar) D.alGuardar();
    }
    return r;
  };

  /* El turno de un programado se llama igual en todos tus dispositivos: si
     dos lo apuntan sin conexión, es un solo pago. */
  var deTurno = D.idDeTurno;
  D.idDeTurno = function (r, fecha, extra) {
    var id = deTurno ? deTurno.apply(null, arguments) : null;
    if (id || !lee().activa) return id;
    var dia = D.ymd(fecha);
    return "m" + D.Compartir.huella(r.id + "|" + (D.esDiario(r) || D.esSemanal(r) ? dia : dia.slice(0, 7)) + (extra ? "|extra" : ""));
  };

  /* --- lo que se lleva el espacio común --- */
  D.Sitios = {
    version: version, libro: lee, guardaLibro: guardaLibro, olvida: olvida, plan: plan, aplicar: aplicar, llega: llega, sucias: sucias, falta: falta,
    vacio: vacio, enciende: enciende, entero: entero, recuerda: recuerda, toma: toma, aparta: aparta, cuenta: cuenta, iguales: iguales, partes: todas,
    suelta: function () { libro = null; }
  };
})();
