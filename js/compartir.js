/* ============================================================
   split — cuentas compartidas: cuándo sube y cuándo baja
   Sin build: script clásico, expone window.Comp

   Une las dos mitades: js/data/compartir.js sabe qué ha cambiado y
   js/nube.js sabe llevarlo. Aquí se decide el momento: al guardar algo, al
   volver a la app y cuando la nube avisa de que hay algo nuevo.

   Nada de esto hace esperar a nadie. Se apunta en el móvil como siempre y,
   si no hay conexión, sube cuando la haya.
   ============================================================ */

(function () {
  "use strict";

  var S = window.Store, D = window.Datos, C = S.Compartir, N = window.Nube;

  /* fuera: cuentas a las que ya no te dejan entrar.
     atasco: hay algo que la nube no ha querido coger. */
  var estado = { yo: null, mirando: true, fuera: {}, subiendo: {}, atasco: {} };
  var ganchos = {}, malos = {}, creando = {}, acabando = {}, reloj = null, enganchado = null;

  function libro() { return C.libro(); }
  function yo() { return estado.yo; }
  function hay() { return N.hay(); }
  function avisa(q) { if (window.Comp.alCambiar) window.Comp.alCambiar(q || {}); }
  function sinRed() { return navigator.onLine === false; }

  /* ---------- lo que se dice cuando algo no va ---------- */

  var DICE = {
    "auth/invalid-credential": "El correo o la contraseña no son esos",
    "auth/wrong-password": "El correo o la contraseña no son esos",
    "auth/user-not-found": "El correo o la contraseña no son esos",
    "auth/invalid-email": "Ese correo no está bien escrito",
    "auth/email-already-in-use": "Ese correo ya tiene usuario. Entra con él",
    "auth/weak-password": "Pon una contraseña de 6 letras o más",
    "auth/too-many-requests": "Demasiados intentos. Prueba dentro de un rato",
    "auth/network-request-failed": "No hay conexión",
    "auth/requires-recent-login": "Por seguridad, sal, vuelve a entrar y repítelo",
    "auth/account-exists-with-different-credential": "Ese correo ya entra de otra manera",
    "google": "No he podido entrar con Google. Mira que haya una cuenta de Google en el móvil, o entra con tu correo",
    "auth/popup-blocked": "El navegador ha cortado la ventana de Google. Déjala abrirse y repite",
    "unavailable": "No hay conexión",
    "sin-red": "No hay conexión",
    "otro-usuario": "",
    "codigo": "Ese código no vale o ha caducado. Pide otro",
    "dentro": "Ya estás en esa cuenta"
  };
  function dice(e) {
    var c = (e && e.code) || "";
    if (c === "otro-usuario") return "Tus cuentas compartidas van con " + (libro().yo || {}).correo + ". Entra con ese correo";
    return DICE[c] || DICE[c.replace(/^firestore\//, "")] || "No ha podido ser. Prueba otra vez";
  }
  /* Si la persona ha cerrado la ventana de Google no hay nada que decir. */
  function callado(e) { return /cancel|popup-closed/i.test((e && e.code) || ""); }
  function falla(code) { var e = new Error(code); e.code = code; return Promise.reject(e); }

  /* Lo que pide esperar no puede esperar para siempre. */
  function conPrisa(p) {
    if (sinRed()) return falla("sin-red");
    return Promise.race([p, new Promise(function (r, no) { setTimeout(function () { var e = new Error("sin-red"); e.code = "sin-red"; no(e); }, 20000); })]);
  }

  /* ============================================================
     Escuchar
     ============================================================ */

  function suelta(cid) {
    if (ganchos[cid]) ganchos[cid].corta();
    delete ganchos[cid];
  }

  function engancha(cid) {
    var f = C.ficha(cid), g = ganchos[cid] = { alDia: false, corta: function () {} };
    var primera = !f.listo;
    /* Dos minutos de repaso: lo que se escribió a la vez desde otro móvil
       puede haber llegado con una hora un poco anterior. */
    g.corta = N.oye(cid, { movs: primera ? 0 : f.ultimo - 120000, cosas: f.cosasListo ? (f.ultimoCosas || 0) - 120000 : 0 }, function (c) {
      if (ganchos[cid] !== g) return;
      delete estado.fuera[cid];
      if (C.bajarCuenta(cid, c)) { avisa(); if (vencida(cid)) luego(); }
    }, function (lista, alDia) {
      if (ganchos[cid] !== g) return;
      var r = C.bajarCosas(cid, lista);
      if (!r) return;
      if (alDia && !g.cosas) { g.cosas = true; C.cosasListas(cid); }
      if (g.alDia) luego();
      if (r.cambios) avisa({ cosas: true });
    }, function (lista, alDia) {
      if (ganchos[cid] !== g) return;
      var r = C.bajar(cid, lista, yo().uid);
      if (!r) return;
      var estreno = !g.alDia;
      if (alDia && !g.alDia) {
        g.alDia = true;
        C.ficha(cid).listo = true;
        C.guardaLibro();
        luego();
      }
      if (r.cambios || estreno) avisa({ nuevos: primera && estreno ? [] : r.nuevos, alDia: estreno && g.alDia });
    }, function (e) {
      if (ganchos[cid] !== g) return;
      suelta(cid);
      if (vencida(cid)) { acaba(cid); return; }
      /* No dejarte entrar puede ser que te hayan sacado, o que la cuenta ya
         no exista. Lo tuyo se queda como está hasta que digas qué hacer. */
      if (/permission-denied|not-found/.test(e && e.code)) estado.fuera[cid] = true;
      avisa();
    });
  }

  function revisa() {
    if (!yo()) return;
    var vivas = {};
    C.compartidas().forEach(function (a) {
      var cid = a.compartida, g = ganchos[cid];
      vivas[cid] = 1;
      /* Quien manda en ella se pone antes al día: es quien cierra. */
      if (vencida(cid) && !creando[cid] && (C.ficha(cid).dueno !== yo().uid || estado.fuera[cid] || (g && g.alDia))) { acaba(cid); return; }
      if (creando[cid] || estado.fuera[cid]) return;
      if (g && g.alDia && !C.ficha(cid).listo) { suelta(cid); g = null; }   /* los datos han cambiado enteros */
      if (!g) engancha(cid);
    });
    Object.keys(ganchos).forEach(function (cid) { if (!vivas[cid]) suelta(cid); });
  }

  /* ============================================================
     Subir
     ============================================================ */

  function luego() { clearTimeout(reloj); reloj = setTimeout(empuja, 350); }

  function empuja() {
    if (!yo()) return;
    revisa();
    C.compartidas().forEach(function (a) { subeUna(a.compartida); });
  }

  function cuantos(r, k) { return r.pon.length + r.quita.length + (r.ini != null ? 1 : 0) + k.pon.length + k.quita.length; }

  function subeUna(cid) {
    var g = ganchos[cid];
    if (creando[cid] || estado.fuera[cid] || estado.subiendo[cid] || vencida(cid) || !g || !g.alDia) return;
    var r = C.porSubir(cid), k = C.porSubirCosas(cid) || { pon: [], quita: [] };
    if (!r) return;
    var f = C.ficha(cid), m = malos[cid] || {}, todos = cuantos(r, k);
    r.pon = r.pon.filter(function (x) { return m[x.id] !== x.h; });
    r.quita = r.quita.filter(function (id) { return m[id] !== "x"; });
    if (r.ini === m.ini) r.ini = null;
    k.pon = k.pon.filter(function (x) { return m[x.id] !== JSON.stringify(x.o); });
    k.quita = k.quita.filter(function (id) { return m[id] !== "x"; });
    /* Lo que no pasó y ya no hace falta que pase no es un atasco. */
    if (cuantos(r, k) === todos) delete estado.atasco[cid]; else estado.atasco[cid] = true;
    if (!r.pon.length && !r.quita.length && r.ini == null && !k.pon.length && !k.quita.length) return;
    r.pon.forEach(function (x) { x.por = f.sabidos[x.id] && x.por ? x.por : yo().uid; });

    estado.subiendo[cid] = true;
    C.enviando(cid, r);
    avisa();
    subeCosas(cid, k).then(function () { return N.sube(cid, r); }).then(function () { C.subido(cid, r); }, function (e) {
      if (!/permission-denied|not-found|invalid-argument|failed-precondition/.test(e && e.code)) throw e;
      return deUnoEnUno(cid, r);
    }).then(function () {
      delete estado.subiendo[cid];
      avisa();
      luego();
    }, function () {
      delete estado.subiendo[cid];
      avisa();
      setTimeout(luego, 15000);
    });
  }

  /* Antes que los movimientos, y las categorías antes que lo que las usa. */
  function subeCosas(cid, k) {
    var m = malos[cid] = malos[cid] || {}, n = 0;
    var tanda = function (l) {
      return Promise.all(l.map(function (x) {
        return N.subeCosa(cid, x, x.o ? function (doc) { return C.funde(x, doc); } : null).then(function (o) { n += C.cosaSubida(cid, x, o); }, function (e) {
          if (!/permission-denied|not-found|invalid-argument|failed-precondition/.test(e && e.code)) throw e;
          m[x.id] = x.o ? JSON.stringify(x.o) : "x";
        });
      }));
    };
    var cats = k.pon.filter(function (x) { return x.q === "cat"; });
    return tanda(cats).then(function () {
      return tanda(k.pon.filter(function (x) { return x.q !== "cat"; }).concat(k.quita.map(function (id) { return { id: id }; })));
    }).then(function () { if (n) avisa({ cosas: true }); });
  }

  /* Uno que no pasa no puede dejar en tierra a los demás. */
  function deUnoEnUno(cid, r) {
    var va = Promise.resolve(), m = malos[cid] = malos[cid] || {};
    var uno = function (x, id, h) {
      va = va.then(function () {
        return N.sube(cid, x).then(function () { C.subido(cid, x); }, function (e) {
          if (!/permission-denied|not-found|invalid-argument|failed-precondition/.test(e && e.code)) throw e;
          m[id] = h;
        });
      });
    };
    r.pon.forEach(function (x) { uno({ pon: [x], quita: [], ini: null }, x.id, x.h); });
    r.quita.forEach(function (id) { uno({ pon: [], quita: [id], ini: null }, id, "x"); });
    if (r.ini != null) uno({ pon: [], quita: [], ini: r.ini }, "ini", r.ini);
    return va;
  }

  /* ============================================================
     Entrar y salir
     ============================================================ */

  function escucharUsuario() {
    if (enganchado) return enganchado;
    enganchado = new Promise(function (si, no) {
      N.alCambiar(function (u) {
        /* El nombre recién puesto puede tardar un momento en llegar. */
        if (u && !u.nombre) u.nombre = (libro().yo && libro().yo.uid === u.uid && libro().yo.nombre) || u.correo.split("@")[0];
        if (u && otroUsuario(u)) { estado.yo = null; estado.mirando = false; si(); avisa({ alDia: true }); return; }
        estado.yo = u;
        estado.mirando = false;
        if (u) { libro().yo = { uid: u.uid, nombre: u.nombre, correo: u.correo }; C.guardaLibro(); revisa(); }
        else Object.keys(ganchos).forEach(suelta);
        si();
        avisa({ alDia: !u });
      }).catch(function (e) { enganchado = null; no(e); });
    });
    return enganchado;
  }

  /* Lo compartido va con quien lo compartió. Con otro usuario la nube diría
     que no a todo y parecería que te han echado. */
  function otroUsuario(u) { var l = libro().yo; return !!(l && l.uid !== u.uid && C.compartidas().length); }

  function queEntre(p) {
    return conPrisa(p).then(function (u) {
      if (otroUsuario(u)) return N.salir().then(function () { return falla("otro-usuario"); });
      return escucharUsuario().then(function () {
        if (!u.nombre) u.nombre = u.correo.split("@")[0];
        estado.yo = u;
        libro().yo = { uid: u.uid, nombre: u.nombre, correo: u.correo };
        C.guardaLibro();
        revisa();
        avisa();
        return u;
      });
    });
  }

  /* Al abrir la app. Quien no comparte nada no se conecta a nada. */
  function arranca() {
    if (!hay() || (!C.compartidas().length && !libro().yo && !N.vuelta())) { estado.mirando = false; if (C.compartidas().length) avisa({ alDia: true }); return; }
    escucharUsuario().catch(function () { estado.mirando = false; avisa({ alDia: true }); });
  }

  function salir() { return N.salir().then(function () { if (!C.compartidas().length) { delete libro().yo; C.guardaLibro(); } }); }

  function llamarse(n) {
    return conPrisa(N.llamarse(n)).then(function (u) {
      estado.yo = u; libro().yo = { uid: u.uid, nombre: u.nombre, correo: u.correo }; C.guardaLibro();
      return Promise.all(C.compartidas().map(function (a) { return N.nombre(a.compartida, n).catch(function () {}); }));
    });
  }

  function borrarme() {
    return conPrisa(N.mias()).then(function (l) {
      return l.reduce(function (va, x) { return va.then(function () { return dejaEn(x.cid); }); }, Promise.resolve());
    }).then(function () { return window.Sitios ? window.Sitios.borra() : null; })
      .then(function () { return N.borrarme(); }).then(function () { delete libro().yo; C.guardaLibro(); });
  }

  /* ============================================================
     Compartir, invitar, unirse y dejarlo
     ============================================================ */

  function comparte(id, desdeHoy, hasta) {
    if (sinRed()) return falla("sin-red");
    var cid = N.azar(20), a = S.cuentaPorId(id), g = {};
    g[yo().uid] = yo().nombre;
    creando[cid] = true;
    if (!C.empezar(id, cid, desdeHoy)) { delete creando[cid]; return falla("sitio"); }
    var f = C.ficha(cid);
    f.gente = g; f.dueno = yo().uid; f.hasta = hasta || 0;
    return conPrisa(N.creaCuenta(cid, { nombre: a.name, icono: a.icon || "wallet", color: a.color || 1, tipo: a.type || "Banco",
                                        ini: f.ini, dueno: yo().uid, uids: [yo().uid], gente: g, hasta: hasta || 0 })).then(function () {
      delete creando[cid];
      luego();
      return cid;
    }, function (e) {
      delete creando[cid];
      C.soltar(cid);
      throw e;
    });
  }

  /* El mismo código mientras valga: así se puede volver a mandar. */
  function invita(cid) {
    var f = C.ficha(cid), a = C.local(cid);
    if (f.inv && f.inv.caduca > Date.now() + 864e5) {
      return conPrisa(N.mira(f.inv.codigo)).then(function (x) { if (x) return f.inv; delete f.inv; return invita(cid); });
    }
    return conPrisa(N.invita(cid, a.name, yo().nombre)).then(function (i) { C.ficha(cid).inv = i; C.guardaLibro(); return i; });
  }

  function limpio(t) { return String(t || "").toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 10); }
  function mira(codigo) {
    codigo = limpio(codigo);
    if (codigo.length !== 10) return falla("codigo");
    return conPrisa(N.mira(codigo)).then(function (x) {
      if (!x) return falla("codigo");
      if (C.local(x.cid)) return falla("dentro");
      x.codigo = codigo;
      return x;
    });
  }
  function une(x) {
    return conPrisa(N.une(x.codigo, x.cid, yo().nombre)).then(function (c) { return trae(x.cid, c); });
  }
  function trae(cid, c) {
    delete estado.fuera[cid];
    var a = C.unir(cid, c);
    revisa();
    avisa();
    return a;
  }

  /* Las que son tuyas en la nube y no están en este móvil. */
  function otras() {
    return conPrisa(N.mias()).then(function (l) { return l.filter(function (x) { return !C.local(x.cid) && !(x.c.hasta && x.c.hasta <= Date.now()); }); });
  }

  function dejaEn(cid) {
    suelta(cid);
    creando[cid] = true;
    var fin = function () { delete creando[cid]; delete estado.fuera[cid]; delete estado.atasco[cid]; delete malos[cid]; };
    return conPrisa(N.deja(cid)).then(function () { fin(); return C.soltar(cid); }, function (e) {
      fin();
      if (/permission-denied|not-found/.test(e && e.code)) return C.soltar(cid);
      revisa();
      throw e;
    });
  }
  /* Lo último que apuntaste tiene que llegar antes de irte. */
  function deja(cid) {
    var r = !estado.fuera[cid] && ganchos[cid] && ganchos[cid].alDia ? C.porSubir(cid) : null;
    if (sinRed()) return falla("sin-red");
    if (!r || (!r.pon.length && !r.quita.length)) return dejaEn(cid);
    subeUna(cid);
    return new Promise(function (si) {
      var n = 0, mirar = function () { if (!estado.subiendo[cid] || ++n > 40) si(); else setTimeout(mirar, 250); };
      mirar();
    }).then(function () { return dejaEn(cid); });
  }
  /* ---------- hasta cuándo ---------- */

  function vencida(cid) { var h = C.ficha(cid).hasta; return !!h && Date.now() >= h; }

  function plazo(cid, hasta) {
    return conPrisa(N.plazo(cid, hasta)).then(function () { C.ficha(cid).hasta = hasta || 0; C.guardaLibro(); avisa(); });
  }

  /* Se ha acabado el plazo. Antes de hacer nada se pregunta a la nube, que
     puede que lo hayan alargado. Después cada uno se queda con la cuenta y
     con todo lo que había, y quien mandaba en ella la quita de la nube. */
  function acaba(cid) {
    if (acabando[cid] || sinRed()) return;
    acabando[cid] = true;
    var a = C.local(cid), n = a ? a.name : "", fin = function () { delete acabando[cid]; };
    var listo = function () { fin(); if (!C.local(cid)) avisa({ alDia: true, acabada: n }); };
    conPrisa(N.lee(cid)).then(function (c) {
      if (!c) { soloMia(cid); return; }
      C.bajarCuenta(cid, c);
      if (!vencida(cid)) { luego(); avisa(); return; }
      var otros = c.dueno === yo().uid ? c.uids.filter(function (u) { return u !== yo().uid; }) : [];
      return otros.reduce(function (va, u) { return va.then(function () { return conPrisa(N.echa(cid, u)); }); }, Promise.resolve())
        .then(function () { return dejaEn(cid); });
    }).then(listo, function (e) {
      if (/permission-denied|not-found/.test(e && e.code)) { soloMia(cid); listo(); } else fin();
    });
  }
  setInterval(function () {
    if (yo() && C.compartidas().some(function (a) { return vencida(a.compartida); })) revisa();
  }, 20000);

  /* Sin pasar por la nube: para cuando ya no estás en ella. */
  function soloMia(cid) { suelta(cid); delete estado.fuera[cid]; return C.soltar(cid); }

  function echa(cid, uid) { return conPrisa(N.echa(cid, uid)); }

  /* En una frase, cómo está una cuenta. */
  function comoVa(a) {
    var cid = a.compartida;
    if (!cid) return "";
    if (estado.fuera[cid]) return "Ya no tienes acceso";
    if (!yo()) return estado.mirando ? "Conectando" : "Entra para seguir al día";
    var g = ganchos[cid];
    if (vencida(cid)) return "Se ha acabado el plazo";
    if (sinRed()) return "Sin conexión. Lo que apuntes subirá luego";
    if (estado.subiendo[cid]) return "Subiendo";
    if (!g || !g.alDia) return "Poniéndose al día";
    return estado.atasco[cid] ? "Algún cambio no ha podido subir" : "Al día";
  }

  /* Los programados de una cuenta compartida esperan a saber qué han hecho
     los demás. Si no has entrado no hay a quién esperar. */
  D.enEspera = function (r) {
    var a = S.cuentaPorId(r.accountId), cid = a && a.compartida;
    if (!cid || estado.fuera[cid]) return false;
    return yo() ? !creando[cid] && !(ganchos[cid] && ganchos[cid].alDia) : estado.mirando;
  };

  /* ---------- el momento ---------- */

  D.alGuardar = function () { if (yo()) luego(); };

  var dormida = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") { dormida = Date.now(); if (yo()) empuja(); return; }
    if (!yo()) return;
    if (Date.now() - dormida > 60000) N.despierta().then(function () {}, function () {});
    luego();
  });
  window.addEventListener("online", function () { if (yo()) { luego(); avisa(); } });
  window.addEventListener("offline", function () { avisa(); });

  window.Comp = {
    estado: estado, hay: hay, arranca: arranca, dice: dice, callado: callado, comoVa: comoVa,
    yo: yo, hayGoogle: N.hayGoogle,
    google: function () { return queEntre(N.entrarGoogle()); },
    entrar: function (c, p) { return queEntre(N.entrar(c, p)); },
    crear: function (n, c, p) { return queEntre(N.crear(n, c, p)).then(function (u) { u.nombre = n; return u; }); },
    olvidada: function (c) { return conPrisa(N.olvidada(c)); },
    salir: salir, llamarse: llamarse, borrarme: borrarme,
    comparte: comparte, invita: invita, limpio: limpio, mira: mira, une: une, otras: otras, trae: trae, deja: deja, soloMia: soloMia, echa: echa, plazo: plazo,
    alCambiar: null
  };
})();
