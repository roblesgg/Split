/* ============================================================
   split — tus cuentas en todos tus dispositivos: cuándo sube y cuándo baja
   Sin build: script clásico, expone window.Sitios

   js/data/sitios.js sabe qué ha cambiado y js/nube.js sabe llevarlo. Aquí
   se decide el momento. Está apagado hasta que alguien lo enciende en
   Ajustes, y entrar para compartir una cuenta no lo enciende.

   Una app guarda aquí y luego sube, nunca al revés. Sin conexión todo sigue
   igual y se pone al día cuando vuelve.
   ============================================================ */

(function () {
  "use strict";

  var S = window.Store, D = window.Datos, X = S.Sitios, N = window.Nube, C = window.Comp;
  var ESTADO = "c-estado";

  /* vieja: en la nube hay datos de una versión más nueva de la app. */
  var estado = { alDia: false, subiendo: false, atasco: "", vieja: false, eligiendo: null };
  var corta = null, reloj = null, turno = 0, desdeCuando = 0;

  function avisa(q) { if (window.Sitios.alCambiar) window.Sitios.alCambiar(q || {}); }
  function libro() { return X.libro(); }
  function encendida() { return !!libro().activa; }
  function yo() { return C.yo(); }
  /* Encendida y con quien la encendió dentro. */
  function activa() { return encendida() && !!yo() && yo().uid === libro().uid; }
  function sinRed() { return navigator.onLine === false; }
  function falla(code) { var e = new Error(code); e.code = code; return Promise.reject(e); }
  function conPrisa(p) {
    if (sinRed()) return falla("sin-red");
    return Promise.race([p, new Promise(function (r, no) { setTimeout(function () { var e = new Error("sin-red"); e.code = "sin-red"; no(e); }, 30000); })]);
  }

  function version() { return S.state.version; }
  function abre(j) { var o = JSON.parse(j); if (!o || typeof o !== "object" || Array.isArray(o)) throw new Error("trozo"); return o; }
  function cierra(o) { return { j: JSON.stringify(o), v: version() }; }
  function cual(d) { try { return d ? String(abre(d.j).id || "") : ""; } catch (e) { return ""; } }

  /* ============================================================
     Escuchar
     ============================================================ */

  function suelta() { if (corta) corta(); corta = null; estado.alDia = false; turno++; }

  function engancha() {
    if (corta || !activa() || libro().elige || estado.vieja) return;
    var mio = ++turno, todo = X.falta() || !libro().desde;
    desdeCuando = desdeCuando || Date.now();
    /* Dos minutos de repaso, por lo que se escribió a la vez en otro sitio. */
    corta = N.oyePartes(todo ? 0 : libro().desde - 120000, function (l) { if (mio === turno) llega(l); }, function () {
      if (mio !== turno) return;
      suelta(); avisa();
      setTimeout(revisa, 30000);
    });
  }

  function apagada() { suelta(); X.olvida(); avisa({ apagada: true }); }

  function llega(l) {
    var remotos = {}, ultimo = libro().desde || 0, n = 0;
    for (var i = 0; i < l.length; i++) {
      var x = l[i];
      if (x.v > version()) { suelta(); estado.vieja = true; avisa(); return; }
      if (x.p === ESTADO) { if (cual(x) !== libro().nube) { apagada(); return; } }
      else {
        /* Un trozo que no se entiende no se toca: ni aquí ni allí. */
        try { remotos[x.p] = abre(x.j); } catch (e) { estado.atasco = "trozo"; continue; }
      }
      if (x.ts > ultimo) ultimo = x.ts;
    }
    if (Object.keys(remotos).length) {
      var r = X.llega(remotos);
      if (!r) { estado.atasco = "sitio"; suelta(); avisa(); return; }
      n = r.cambios;
    }
    libro().desde = ultimo;
    X.guardaLibro();
    var estreno = !estado.alDia;
    estado.alDia = true;
    luego();
    if (n || estreno) avisa({ cambios: n, alDia: estreno });
  }

  /* ============================================================
     Subir
     ============================================================ */

  function luego(ms) { clearTimeout(reloj); reloj = setTimeout(empuja, ms || 500); }

  function empuja() {
    if (!activa() || libro().elige) { if (libro().elige) { suelta(); avisa({ elige: true }); } return; }
    engancha();
    if (!estado.alDia || estado.subiendo || sinRed()) return;
    var l = X.sucias();
    if (!l.length) { if (estado.atasco && estado.atasco !== "trozo") { estado.atasco = ""; avisa(); } return; }
    var mio = turno, pl = null, fin = "";
    estado.subiendo = true;
    avisa();
    N.tocaPartes([ESTADO].concat(l), function (hay) {
      pl = null; fin = "";
      if (cual(hay[ESTADO]) !== libro().nube) { fin = "apagada"; return null; }
      var remotos = {}, pon = {};
      for (var i = 0; i < l.length; i++) {
        var d = hay[l[i]];
        if (d && d.v > version()) { fin = "vieja"; return null; }
        remotos[l[i]] = d ? abre(d.j) : {};
      }
      pl = X.plan(remotos);
      Object.keys(pl.pon).forEach(function (p) { pon[p] = cierra(pl.pon[p]); });
      return pon;
    }).then(function () {
      estado.subiendo = false;
      if (mio !== turno || !activa()) return;
      if (fin === "apagada") { apagada(); return; }
      if (fin === "vieja") { suelta(); estado.vieja = true; avisa(); return; }
      var n = X.aplicar(pl, true);
      estado.atasco = n === null ? "sitio" : "";
      avisa({ cambios: n || 0 });
      if (n !== null) luego();
    }, function (e) {
      estado.subiendo = false;
      estado.atasco = /permission-denied|invalid-argument|resource-exhausted/.test((e && e.code) || "") || !(e && e.code) ? "nube" : "";
      avisa();
      luego(estado.atasco ? 120000 : 15000);
    });
  }

  function revisa() {
    if (!activa()) { if (corta) { suelta(); avisa(); } return; }
    if (libro().elige) { suelta(); avisa({ elige: true }); return; }
    engancha();
    luego();
  }

  /* ============================================================
     Encender, elegir y apagar
     ============================================================ */

  /* Todo lo que hay allí: { id, partes, version }, sin id si no hay nada. */
  function mira() {
    return conPrisa(N.partes()).then(function (l) {
      var r = { id: "", partes: {}, version: 0 };
      l.forEach(function (x) {
        r.version = Math.max(r.version, x.v || 0);
        if (x.p === ESTADO) r.id = cual(x); else r.partes[x.p] = abre(x.j);
      });
      if (r.version > version()) { var e = new Error("vieja"); e.code = "vieja"; throw e; }
      return r;
    });
  }

  function arranca(id, partes) {
    X.enciende(yo().uid, id);
    X.recuerda(partes);
    estado.vieja = false; estado.atasco = ""; estado.eligiendo = null;
    suelta();
    revisa();
    avisa();
    return "lista";
  }

  /* Lo de aquí, entero, a la nube. */
  function sube(id) {
    var e = null, otro = false;
    return conPrisa(N.tocaPartes([ESTADO].concat(X.partes()), function (hay) {
      var viejo = cual(hay[ESTADO]), remotos = {}, pon = {};
      otro = viejo !== id;                 /* otro dispositivo se ha adelantado */
      if (otro) return null;
      Object.keys(hay).forEach(function (p) { if (p !== ESTADO) remotos[p] = abre(hay[p].j); });
      e = X.entero(remotos);
      id = id || N.azar(12);
      Object.keys(e).forEach(function (p) { pon[p] = cierra(e[p]); });
      pon[ESTADO] = cierra({ id: id });
      return pon;
    })).then(function () { return otro ? enciende() : arranca(id, e); });
  }
  function baja(r) { return X.toma(r.partes, r.version) ? arranca(r.id, r.partes) : falla("sitio"); }

  /* "lista", o "elige" si hay datos distintos en los dos lados. */
  function enciende() {
    return mira().then(function (r) {
      if (!r.id) return sube("");
      if (X.iguales(r.partes)) return arranca(r.id, r.partes);
      if (X.vacio()) return baja(r);
      estado.eligiendo = X.cuenta(r.partes);
      avisa();
      return "elige";
    });
  }

  /* Vale lo de aquí o lo de la nube. De lo otro queda una copia. */
  function elige(cual) {
    return mira().then(function (r) {
      if (!r.id) return sube("");
      if (cual === "nube") return baja(r);
      if (!X.aparta(r.partes, r.version)) return falla("sitio");
      return sube(r.id);
    });
  }

  function apaga(deTodos) {
    var fuera = function () { suelta(); X.olvida(); estado.eligiendo = null; estado.vieja = false; estado.atasco = ""; avisa(); };
    if (!deTodos) { fuera(); return Promise.resolve(); }
    return conPrisa(N.borraPartes().then(function () {
      /* Queda dicho que ya no hay nada, para que tus otros dispositivos no
         lo vuelvan a subir. */
      return N.tocaPartes([], function () { var o = {}; o[ESTADO] = cierra({ id: "" }); return o; });
    })).then(fuera);
  }
  function borra() { return N.borraPartes().then(function () { suelta(); if (libro().uid === yo().uid) X.olvida(); }); }

  function comoVa() {
    if (!encendida()) return "Sin activar";
    if (!yo()) return C.estado.mirando ? "Conectando" : "Entra para seguir al día";
    if (!activa()) return "Va con otro correo";
    if (libro().elige) return "En pausa: di qué datos valen";
    if (estado.vieja) return "Actualiza Split en este dispositivo";
    if (estado.atasco === "sitio") return "No queda sitio en este dispositivo";
    if (sinRed()) return "Sin conexión. Subirá luego";
    if (estado.atasco) return "Algún cambio no ha podido subir";
    if (estado.subiendo) return "Subiendo";
    return estado.alDia ? "Al día" : "Poniéndose al día";
  }

  /* ---------- el momento ---------- */

  var alGuardar = D.alGuardar, enEspera = D.enEspera;
  D.alGuardar = function () { if (alGuardar) alGuardar(); if (activa()) luego(); };

  /* Los programados esperan a saber qué ha hecho ya otro dispositivo tuyo,
     pero poco: sin conexión, o si la nube tarda, se apuntan igual y como se
     llaman igual en todos no salen dos veces. */
  D.enEspera = function (r) {
    if (enEspera && enEspera(r)) return true;
    if (!encendida() || libro().elige || estado.vieja || sinRed() || estado.alDia) return false;
    if (yo() ? !activa() : !C.estado.mirando) return false;
    desdeCuando = desdeCuando || Date.now();
    return Date.now() - desdeCuando < 12000;
  };

  document.addEventListener("visibilitychange", function () { if (activa()) { if (document.visibilityState === "hidden") empuja(); else luego(); } });
  window.addEventListener("online", function () { if (activa()) { luego(); avisa(); } });
  window.addEventListener("offline", function () { if (encendida()) avisa(); });
  /* Si la nube no contesta, lo que esperaba deja de esperar. */
  setTimeout(function () { if (encendida() && !estado.alDia) avisa({ alDia: true }); }, 13000);

  window.Sitios = {
    estado: estado, encendida: encendida, activa: activa, comoVa: comoVa, revisa: revisa,
    enciende: enciende, elige: elige, apaga: apaga, borra: borra, mira: mira,
    alCambiar: null
  };
})();
