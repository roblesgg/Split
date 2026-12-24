/* ============================================================
   split — la nube
   Sin build: script clásico, expone window.Nube

   Todo lo que sabe hablar con Firebase, y nada más: entrar, y llevar y
   traer lo de las cuentas compartidas. Qué se lleva lo decide
   js/data/compartir.js; cuándo, js/compartir.js.

   El código de Firebase pesa casi un mega y vive en vendor/firebase. Solo se
   carga si compartes algo: quien no lo use, ni lo carga ni se conecta.

   La clave de aquí abajo no es un secreto: dice a qué proyecto se llama, y va
   dentro de cualquier app que use Firebase. Lo que protege las cuentas son
   las reglas de firestore.rules.
   ============================================================ */

(function () {
  "use strict";

  var CONFIG = {
    apiKey: "AIzaSyCTe_20NODTWlzynva_MLDABG1_Xa8G6rk",
    authDomain: "split-f3853.firebaseapp.com",
    projectId: "split-f3853",
    storageBucket: "split-f3853.firebasestorage.app",
    messagingSenderId: "217348067079",
    appId: "1:217348067079:web:5cb27342193d7372f93fa2"
  };
  /* En su propia web se entra sin salir de ella: hace falta en el iPhone, que
     no deja pasar nada de una dirección a otra. */
  var CASA = "split.dripdev.dev";
  if (location.hostname === CASA) CONFIG.authDomain = CASA;

  /* A quién va dirigido el permiso que da Google en el móvil. */
  var CLIENTE_GOOGLE = "217348067079-grfjfi74f9tsreirfcco6mn3531mk1n4.apps.googleusercontent.com";

  var VUELTA = "split.entrando";

  var F = null, au = null, bd = null, cargando = null;

  function hay() { return /^https?:$/.test(location.protocol); }

  function cargar() {
    if (cargando) return cargando;
    var de = "../vendor/firebase/firebase-";
    cargando = Promise.all([import(de + "app.js"), import(de + "auth.js"), import(de + "firestore.js")]).then(function (m) {
      F = Object.assign({}, m[1], m[2]);
      m[0].setLogLevel("silent");
      var app = m[0].initializeApp(CONFIG);
      au = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence] });
      au.languageCode = "es";
      bd = F.getFirestore(app);
      /* Las pruebas apuntan a una nube de mentira, en la misma máquina. */
      if (window.NUBE_DE_PRUEBA) {
        F.connectAuthEmulator(au, "http://127.0.0.1:9099", { disableWarnings: true });
        F.connectFirestoreEmulator(bd, "127.0.0.1", 8080);
      }
    }).catch(function (e) { cargando = null; throw e; });
    return cargando;
  }

  /* ---------- entrar ---------- */

  function plugin() {
    var P = window.Capacitor && window.Capacitor.Plugins, E = P && P.Entrar;
    return E && typeof E.google === "function" ? E : null;
  }
  function hayGoogle() { return !!CLIENTE_GOOGLE; }

  function entrarGoogle() {
    var E = plugin();
    return cargar().then(function () {
      if (E) return E.google({ cliente: CLIENTE_GOOGLE }).then(function (r) {
        return F.signInWithCredential(au, F.GoogleAuthProvider.credential(r.token));
      });
      /* Instalada en un iPhone, la ventana de Google no sabe volver a la app:
         se va y se vuelve en la misma. Solo funciona si la web vive en la
         dirección que Google conoce. */
      if (window.Web.ios && window.Web.instalada() && location.hostname === CONFIG.authDomain) {
        try { localStorage.setItem(VUELTA, "1"); } catch (e) { /* sin sitio, no hay vuelta que recordar */ }
        return F.signInWithRedirect(au, new F.GoogleAuthProvider(), F.browserPopupRedirectResolver).then(function () { return new Promise(function () {}); });
      }
      return F.signInWithPopup(au, new F.GoogleAuthProvider(), F.browserPopupRedirectResolver);
    }).then(function (r) { return persona(r.user); });
  }
  /* De vuelta de Google. */
  function vuelta() { try { return localStorage.getItem(VUELTA) === "1"; } catch (e) { return false; } }
  function recogeVuelta() {
    if (!vuelta()) return Promise.resolve();
    localStorage.removeItem(VUELTA);
    return F.getRedirectResult(au, F.browserPopupRedirectResolver).then(function () {}, function () {});
  }
  function persona(u) { return u ? { uid: u.uid, nombre: u.displayName || "", correo: u.email || "" } : null; }

  function alCambiar(fn) { return cargar().then(recogeVuelta).then(function () { return F.onAuthStateChanged(au, function (u) { fn(persona(u)); }); }); }
  function entrar(correo, clave) {
    return cargar().then(function () { return F.signInWithEmailAndPassword(au, correo, clave); }).then(function (r) { return persona(r.user); });
  }
  function crear(nombre, correo, clave) {
    return cargar().then(function () { return F.createUserWithEmailAndPassword(au, correo, clave); }).then(function (r) {
      return F.updateProfile(r.user, { displayName: nombre }).then(function () { return persona(r.user); });
    });
  }
  function llamarse(nombre) { return F.updateProfile(au.currentUser, { displayName: nombre }).then(function () { return persona(au.currentUser); }); }
  function olvidada(correo) { return cargar().then(function () { return F.sendPasswordResetEmail(au, correo); }); }
  function salir() { return F.signOut(au); }
  function borrarme() { return F.deleteUser(au.currentUser); }

  /* ---------- las cuentas ---------- */

  function cu(cid) { return F.doc(bd, "cuentas", cid); }
  function mo(cid, id) { return F.doc(bd, "cuentas", cid, "movs", id); }
  function co(cid, id) { return F.doc(bd, "cuentas", cid, "cosas", id); }
  function inv(codigo) { return F.doc(bd, "invitaciones", codigo); }
  function uid() { return au.currentUser.uid; }

  /* Un identificador que no se repite ni se adivina. */
  function azar(n) {
    var abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = new Uint8Array(n), s = "";
    crypto.getRandomValues(b);
    for (var i = 0; i < n; i++) s += abc[b[i] % 32];
    return s;
  }

  /* `hasta` es un momento en milisegundos, o nada si es para siempre. */
  function deCuenta(d) { var c = d.data(); c.hasta = c.hasta ? c.hasta.toMillis() : null; return c; }
  function creaCuenta(cid, c) {
    c = Object.assign({ creada: F.serverTimestamp() }, c);
    if (c.hasta) c.hasta = F.Timestamp.fromMillis(c.hasta); else delete c.hasta;
    return F.setDoc(cu(cid), c);
  }
  function plazo(cid, hasta) { return F.updateDoc(cu(cid), { hasta: hasta ? F.Timestamp.fromMillis(hasta) : F.deleteField() }); }
  function lee(cid) { return F.getDocFromServer(cu(cid)).then(function (d) { return d.exists() ? deCuenta(d) : null; }); }
  function mias() {
    return F.getDocsFromServer(F.query(F.collection(bd, "cuentas"), F.where("uids", "array-contains", uid()))).then(function (s) {
      return s.docs.map(function (d) { return { cid: d.id, c: deCuenta(d) }; });
    });
  }

  function escribe(b, cid, x) {
    b.set(mo(cid, x.id), Object.assign({}, x.d, { por: x.por, borrado: false, ts: F.serverTimestamp() }));
  }
  /* Todo o nada, de cuatrocientos en cuatrocientos. */
  function sube(cid, r) {
    var tareas = r.pon.map(function (x) { return function (b) { escribe(b, cid, x); }; })
      .concat(r.quita.map(function (id) {
        /* Se queda la señal, no lo que era. */
        return function (b) { b.update(mo(cid, id), { borrado: true, n: "", m: "", ts: F.serverTimestamp() }); };
      }));
    if (r.ini != null) tareas.push(function (b) { b.update(cu(cid), { ini: r.ini }); });
    var va = Promise.resolve();
    for (var i = 0; i < tareas.length; i += 400) (function (trozo) {
      va = va.then(function () { var b = F.writeBatch(bd); trozo.forEach(function (f) { f(b); }); return b.commit(); });
    })(tareas.slice(i, i + 400));
    return va;
  }

  /* Lo que es de la cuenta y no es un movimiento, de uno en uno: se lee cómo
     está, se junta con lo mío y se escribe, sin que nadie se cuele en medio.
     `funde(doc)` dice qué queda. Devuelve lo escrito, o nada si se quita. */
  function subeCosa(cid, x, funde) {
    return F.runTransaction(bd, function (t) {
      return t.get(co(cid, x.id)).then(function (d) {
        var hay = d.exists() ? d.data() : null;
        if (!funde) {
          if (hay && !hay.borrado) t.set(co(cid, x.id), { q: hay.q, j: "{}", borrado: true, por: uid(), ts: F.serverTimestamp() });
          return null;
        }
        var o = funde(hay);
        t.set(co(cid, x.id), { q: x.q, j: JSON.stringify(o), borrado: false, por: uid(), ts: F.serverTimestamp() });
        if (x.q === "cta") t.update(cu(cid), { nombre: String(o.name || "Compartida").slice(0, 40), icono: String(o.icon || "wallet").slice(0, 60), color: o.color || 1, tipo: String(o.type || "").slice(0, 40) });
        return o;
      });
    });
  }

  function trasDe(cid, que, desde, al, alFallo) {
    var q = F.query(F.collection(bd, "cuentas", cid, que), F.where("ts", ">", F.Timestamp.fromMillis(Math.max(0, desde))), F.orderBy("ts"));
    return F.onSnapshot(q, { includeMetadataChanges: true }, function (s) {
      var l = [];
      s.docChanges({ includeMetadataChanges: true }).forEach(function (x) {
        if (x.type === "removed" || x.doc.metadata.hasPendingWrites) return;
        var d = x.doc.data();
        l.push({ id: x.doc.id, d: d, ts: d.ts ? d.ts.toMillis() : 0 });
      });
      al(l, !s.metadata.fromCache);
    }, alFallo);
  }

  /* Tres oídos por cuenta: su ficha, sus cosas y sus movimientos, cada uno
     desde donde se quedó. Los movimientos van los últimos, porque hablan de
     las categorías y los apartados. `al…(lista, alDia)`: alDia dice si eso
     ya es lo último de la nube. */
  function oye(cid, desde, alCuenta, alCosas, alMov, alFallo) {
    var cortes = [], cortado = false, movs = false;
    var losMovs = function () {
      if (movs || cortado) return;
      movs = true;
      cortes.push(trasDe(cid, "movs", desde.movs, alMov, alFallo));
    };
    cortes.push(F.onSnapshot(cu(cid), function (d) { if (d.exists() && !d.metadata.hasPendingWrites) alCuenta(deCuenta(d)); }, alFallo));
    cortes.push(trasDe(cid, "cosas", desde.cosas, function (l, alDia) { alCosas(l, alDia); if (alDia) losMovs(); },
      function (e) { if (/permission-denied/.test(e && e.code)) losMovs(); else alFallo(e); }));
    return function () { cortado = true; cortes.forEach(function (c) { c(); }); };
  }

  /* ---------- la gente ---------- */

  function invita(cid, nombre, de) {
    var codigo = azar(10), caduca = Date.now() + 7 * 864e5;
    return F.setDoc(inv(codigo), { cuenta: cid, nombre: nombre, de: de, caduca: F.Timestamp.fromMillis(caduca) })
      .then(function () { return { codigo: codigo, caduca: caduca }; });
  }
  function mira(codigo) {
    return F.getDocFromServer(inv(codigo)).then(function (d) {
      if (!d.exists() || d.data().caduca.toMillis() < Date.now()) return null;
      var x = d.data();
      return { cid: x.cuenta, nombre: x.nombre, de: x.de };
    });
  }
  function une(codigo, cid, nombre) {
    var b = F.writeBatch(bd), o = { uids: F.arrayUnion(uid()), inv: codigo };
    o["gente." + uid()] = nombre;
    b.update(cu(cid), o);
    b.delete(inv(codigo));
    return b.commit().then(function () { return lee(cid); });
  }
  function nombre(cid, n) { var o = {}; o["gente." + uid()] = n; return F.updateDoc(cu(cid), o); }

  function echa(cid, quien) {
    var o = { uids: F.arrayRemove(quien) };
    o["gente." + quien] = F.deleteField();
    return F.updateDoc(cu(cid), o);
  }
  /* Si eres el último no queda nada en la nube. Si no, la cuenta sigue para
     los demás y, si era tuya, pasa a otro. */
  function deja(cid) {
    return lee(cid).then(function (c) {
      if (!c) return;
      var otros = c.uids.filter(function (u) { return u !== uid(); });
      if (otros.length) {
        var o = { uids: F.arrayRemove(uid()) };
        o["gente." + uid()] = F.deleteField();
        if (c.dueno === uid()) o.dueno = otros[0];
        return F.updateDoc(cu(cid), o);
      }
      var ramas = ["cosas", "movs"];
      var tira = function () {
        return F.getDocsFromServer(F.query(F.collection(bd, "cuentas", cid, ramas[0]), F.limit(400))).then(function (s) {
          if (s.empty) { ramas.shift(); return ramas.length ? tira() : F.deleteDoc(cu(cid)); }
          var b = F.writeBatch(bd);
          s.docs.forEach(function (d) { b.delete(d.ref); });
          return b.commit().then(tira);
        });
      };
      return tira();
    });
  }

  /* ---------- lo tuyo, para tenerlo en todos tus dispositivos ----------
     En trozos, dentro de un sitio al que solo entras tú. */

  function pa(p) { return F.doc(bd, "nubes", uid(), "partes", p); }
  function pas() { return F.collection(bd, "nubes", uid(), "partes"); }
  function deParte(d) { var x = d.data(); return { p: d.id, j: x.j, v: x.v, ts: x.ts ? x.ts.toMillis() : 0 }; }
  function partes() { return F.getDocsFromServer(pas()).then(function (s) { return s.docs.map(deParte); }); }
  /* Lo primero puede salir de lo que ya se había leído. Se guarda, y no se
     da por bueno hasta que la nube confirma que no hay más. */
  function oyePartes(desde, al, fallo) {
    var va = {}, primera = true;
    return F.onSnapshot(F.query(pas(), F.where("ts", ">", F.Timestamp.fromMillis(desde))), { includeMetadataChanges: true }, function (s) {
      s.docChanges().forEach(function (c) { if (c.type !== "removed") va[c.doc.id] = deParte(c.doc); });
      /* De cada trozo solo lo último: lo ya leído puede estar pasado. */
      var l = Object.keys(va).map(function (p) { return va[p]; });
      if (s.metadata.fromCache || (!l.length && !primera)) return;
      va = {}; primera = false;
      al(l);
    }, fallo);
  }
  /* Lee unos trozos y escribe otros de una vez: o entra todo o no entra
     nada, y si alguien los cambia por el medio, se repite. `fn` recibe
     { parte: { j, v } } y devuelve { parte: { j, v } }, o nada. */
  function tocaPartes(l, fn) {
    return F.runTransaction(bd, function (t) {
      return Promise.all(l.map(function (p) { return t.get(pa(p)); })).then(function (ds) {
        var hay = {};
        ds.forEach(function (d) { if (d.exists()) hay[d.id] = deParte(d); });
        var pon = fn(hay) || {};
        Object.keys(pon).forEach(function (p) { t.set(pa(p), { j: pon[p].j, v: pon[p].v, ts: F.serverTimestamp() }); });
      });
    });
  }
  function borraPartes() {
    return F.getDocsFromServer(pas()).then(function (s) {
      var b = F.writeBatch(bd);
      s.docs.forEach(function (d) { b.delete(d.ref); });
      return b.commit();
    });
  }

  /* Después de un rato dormido el móvil corta la conexión sin decirlo. */
  function despierta() { return bd ? F.disableNetwork(bd).then(function () { return F.enableNetwork(bd); }) : Promise.resolve(); }

  window.Nube = {
    hay: hay, vuelta: vuelta, cargar: cargar, hayGoogle: hayGoogle, entrarGoogle: entrarGoogle, alCambiar: alCambiar, entrar: entrar, crear: crear,
    llamarse: llamarse, olvidada: olvidada, salir: salir, borrarme: borrarme, azar: azar,
    partes: partes, oyePartes: oyePartes, tocaPartes: tocaPartes, borraPartes: borraPartes,
    creaCuenta: creaCuenta, plazo: plazo, lee: lee, mias: mias, sube: sube, subeCosa: subeCosa, oye: oye, invita: invita, mira: mira, une: une, nombre: nombre,
    echa: echa, deja: deja, despierta: despierta
  };
})();
