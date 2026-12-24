/* ============================================================
   split — pantallas: Compartir una cuenta

   Tres pasos y ninguno a ciegas: entrar, elegir qué se comparte y mandar el
   código. El resto es la lista de quién está y cómo va.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, esc = A.esc;
  var X = window.Comp, C = S.Compartir;

  function falla(e) { if (!X.callado(e)) U.toast(X.dice(e), { duration: 5500 }); }
  function yoUid() { return (X.yo() || C.libro().yo || {}).uid; }

  /* Mientras se espera a la nube el botón lo dice y no se puede repetir. */
  function espera(p, cual) {
    var h = A.actual();
    h.e.espera = cual || true;
    A.repinta();
    var fin = function () { h.e.espera = null; if (A.actual() === h) A.repinta(); };
    return p.then(function (r) { fin(); return r; }, function (e) { fin(); falla(e); throw e; });
  }
  function nada() {}

  /* ============================================================
     Entrar
     ============================================================ */

  function puerta(e) {
    return (X.hayGoogle() ? '<div style="margin-top:14px">' + P.cta(e.espera === "google" ? "Entrando" : "Entrar con Google", "co-google", "", { apagado: !!e.espera, icono: "user" }) + '</div>' +
        '<div style="margin-top:12px" data-k="correo">' + P.boton("Con mi correo", "co-correo", "", "cristal boton--b") + '</div>'
      : '<div style="margin-top:14px">' + P.cta("Entrar con mi correo", "co-correo") + '</div>');
  }

  A.puertaNube = puerta;

  A.pagina("entrar", {
    titulo: "Entrar",
    nace: function () { return { modo: "crear", nombre: "", correo: "", clave: "", ver: false }; },
    pinta: function (p, e) {
      var nuevo = e.modo === "crear", ok = /\S+@\S+\.\S+/.test(e.correo) && e.clave.length >= 6 && (!nuevo || e.nombre.trim());
      return { d: P.cab(nuevo ? "Crea tu usuario" : "Entrar") +
        P.seg([["crear", "Soy nuevo"], ["entrar", "Ya tengo"]], e.modo, "en-modo", "modo") +
        P.panel(
          (nuevo ? P.campo({ l: "Cómo te llamas", v: e.nombre, i: "en-nombre", k: "n", marca: "Para que se sepa quién apunta", max: 30, auto: "given-name" }) : "") +
          P.campo({ l: "Correo", v: e.correo, i: "en-correo", k: "c", tipo: "email", max: 100, marca: "nombre@correo.com", auto: "email" }) +
          P.campo({ l: "Contraseña", v: e.clave, i: "en-clave", k: "p", tipo: e.ver ? "text" : "password", max: 60, marca: nuevo ? "6 letras o más" : "", auto: nuevo ? "new-password" : "current-password" }),
          "panel--campo") +
        '<div style="display:flex;justify-content:space-between;gap:16px;margin:6px 8px 0">' + P.enlace(e.ver ? "Ocultar contraseña" : "Ver contraseña", "en-ver") +
          (nuevo ? "" : P.enlace("La he olvidado", "en-olvido")) + '</div>' +
        P.nota("Hace falta para compartir cuentas y para tener las tuyas en varios dispositivos. El resto de Split funciona sin usuario."),
        pie: P.cta(e.espera ? "Un momento" : nuevo ? "Crear y entrar" : "Entrar", "en-ok", "", { apagado: !ok || !!e.espera }) };
    }
  });

  /* ============================================================
     Hasta cuándo
     ============================================================ */

  /* Vale el día entero: se acaba al empezar el siguiente. */
  function finDe(f) { var d = S.parseYmd(f); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); }
  function diaDe(ms) { return S.ymd(new Date(ms - 1)); }
  function dentroDe(dias, meses) {
    var d = new Date(), n = new Date(d.getFullYear(), d.getMonth() + (meses || 0), 1);
    return S.ymd(new Date(n.getFullYear(), n.getMonth(), Math.min(d.getDate(), S.daysInMonth(S.ymd(n).slice(0, 7))) + (dias || 0)));
  }
  function plazos() { return [["", "Sin límite"], [dentroDe(7), "1 semana"], [dentroDe(0, 1), "1 mes"], [dentroDe(0, 3), "3 meses"]]; }
  /* Con el año cuando no es evidente. */
  function dia(f) { return S.fechaLarga(f) + (f > dentroDe(0, 11) ? " de " + f.slice(0, 4) : ""); }
  function hastaTxt(ms) { return ms ? "Hasta el " + dia(diaDe(ms)) : "Sin límite"; }
  function pideFin(valor, fn) { A.pideDia({ titulo: "¿Hasta qué día?", valor: valor || dentroDe(7), min: S.ymd(new Date()) }, fn); }

  function cuantoTiempo(hasta) {
    var l = plazos(), otro = !!hasta && !l.some(function (x) { return x[0] === hasta; });
    return P.h2("Cuánto tiempo") + '<div class="varias">' + P.fichas(l.map(function (x) { return { t: x[1], v: x[0] || "no", on: (hasta || "") === x[0], k: "h" + x[1] }; })
      .concat([{ t: otro ? dia(hasta) : "Otro día", v: "otro", on: otro, k: "hotro" }]), "co-hasta") + '</div>' +
      P.nota(hasta ? "Se comparte hasta el " + esc(dia(hasta)) + ". Después cada uno se queda con su copia y deja de ver lo que apunten los demás. Lo puedes cambiar cuando quieras."
                   : "Hasta que alguno lo deje. Lo puedes cambiar cuando quieras.");
  }

  /* ============================================================
     Una cuenta: compartirla, quién está y cómo va
     ============================================================ */

  function filaPersona(uid, f, cid) {
    var soy = uid === yoUid(), manda = f.dueno === yoUid();
    return P.fila({ icono: "user", t: f.gente[uid] + (soy ? " (tú)" : ""), s: uid === f.dueno ? "La creó" : "", k: uid, cls: "fila--baja",
                    a: manda && !soy ? "co-persona" : "", dv: cid + "|" + uid, chev: manda && !soy });
  }

  A.pagina("compartir", {
    titulo: "Compartir",
    nace: function () { return { todo: "si", hasta: "", espera: null }; },
    pinta: function (p, e) {
      var a = S.cuentaPorId(p.id);
      if (!a) return null;
      var cid = a.compartida;

      if (!cid) {
        var n = S.accountUsage(a.id).transactions;
        return P.cab("Compartir " + a.name) +
          P.panel('<div class="fila__t">Una cuenta, varias personas</div><p class="novedad__p">Todos apuntan, corrigen y ven lo mismo al momento: gastos, categorías, programados, límites y apartados. Solo se comparte ' +
            esc(a.name) + ': el resto de tus cuentas no sale de ' + window.Web.aqui() + '.</p>', "panel--aire") +
          (X.yo()
            ? (n ? P.h2("Qué verán") + P.seg([["si", "Todo lo apuntado"], ["no", "Desde hoy"]], e.todo, "co-todo", "todo", "seg--0") +
                P.nota(e.todo === "si" ? "Verán " + (n === 1 ? "el movimiento que ya hay" : "los " + n + " movimientos que ya hay") + " y los que vengan." : "Verán el saldo de ahora y lo que se apunte a partir de hoy. Lo de antes lo sigues viendo tú.") : "") +
              cuantoTiempo(e.hasta) +
              '<div style="margin-top:14px">' + P.cta(e.espera ? "Preparando" : "Compartir e invitar", "co-ya", a.id, { apagado: !!e.espera, icono: "gente" }) + '</div>' +
              P.nota("Entras como " + esc(X.yo().nombre) + ".")
            : X.estado.mirando ? P.nota("Conectando…")
            : P.nota("Para saber quién es quién hace falta entrar. Es gratis y solo se usa para esto.") + puerta(e));
      }

      var f = C.ficha(cid), fuera = X.estado.fuera[cid], gente = Object.keys(f.gente);
      return P.cab(a.name) +
        P.panel(P.fila({ icono: fuera ? "warning" : "gente", t: X.comoVa(a), s: fuera ? "Lo que hay aquí se queda contigo" : "Compartida" + (C.conQuien(a, yoUid()) ? " con " + C.conQuien(a, yoUid()) : ""), larga: true }), "", "va") +
        (fuera ? '<div style="margin-top:14px">' + P.boton("Dejarla solo para mí", "co-sola", cid, "boton--cta boton--b") + '</div>'
        : !X.yo() && !X.estado.mirando ? puerta(e)
        : P.h2("Quién está") + P.panel(gente.map(function (u) { return filaPersona(u, f, cid); }).join("") +
            P.fila({ icono: "plus", t: e.espera === "invita" ? "Preparando el código" : "Invitar a alguien", a: "co-invita", dv: cid, k: "mas", cls: "fila--baja" }), "panel--0") +
          P.h2("Cuánto tiempo") + P.panel(P.fila({ icono: "calendar", t: hastaTxt(f.hasta), k: "hasta", larga: true, cls: "fila--baja",
            s: f.dueno === yoUid() ? "" : "Lo decide " + (f.gente[f.dueno] || "quien la creó"),
            a: f.dueno === yoUid() ? "co-plazo" : "", dv: cid, chev: f.dueno === yoUid() }), "panel--0") +
          P.nota("Todos podéis apuntar, corregir y borrar, y compartís las categorías que uséis aquí, los programados, los límites y los apartados de esta cuenta. Las etiquetas y las fotos son de cada uno, y los traspasos se ven sin decir de qué cuenta vienen.") +
          '<div style="margin-top:14px">' + P.boton(e.espera === "deja" ? "Un momento" : "Dejar de compartir", "co-deja", cid, "cristal boton--malo boton--b") + '</div>');
    }
  });

  /* ============================================================
     Todas, desde Ajustes
     ============================================================ */

  A.comoVanCompartidas = function () {
    var l = C.compartidas();
    if (l.some(function (a) { return X.estado.fuera[a.compartida]; })) return "Mira una";
    return l.length ? String(l.length) : "Ninguna";
  };

  A.pagina("compartidas", {
    titulo: "Cuentas compartidas",
    nace: function () { return { otras: null, espera: null }; },
    pinta: function (p, e) {
      var l = C.compartidas(), y = X.yo();
      if (y && e.otras === null) {
        e.otras = [];
        X.otras().then(function (o) { e.otras = o; A.repinta(); }, nada);
      }
      var fuera = (e.otras || []).filter(function (x) { return !C.local(x.cid); });
      return P.cab("Cuentas compartidas") +
        (l.length ? P.panel(l.map(function (a) {
          return P.fila({ icono: a.icon || "wallet", t: a.name, s: X.comoVa(a), a: "ve-compartir", dv: a.id, k: a.id, chev: true, cls: "fila--baja" });
        }).join("")) : '<div style="margin-top:12px">' + P.nada("gente", "Llevad una cuenta entre varios", "El piso, el viaje o la compra: todos apuntáis y todos lo veis al momento.") + '</div>') +
        (fuera.length ? P.h2("No están en " + window.Web.aqui()) + P.panel(fuera.map(function (x) {
          return P.fila({ icono: "download", t: x.c.nombre, s: "Traerla aquí", a: "co-trae", dv: x.cid, k: x.cid, cls: "fila--baja" });
        }).join(""), "panel--0") : "") +
        (y ? P.panel(
            (S.cuentasVivas().some(function (a) { return !a.compartida; }) ? P.fila({ icono: "plus", t: "Compartir una cuenta", a: "co-cual", k: "una", cls: "fila--baja" }) : "") +
            P.fila({ icono: "check", t: "Unirme con un código", a: "co-codigo", k: "cod", cls: "fila--baja" })) +
          P.h2("Tu usuario") + P.panel(
            P.fila({ icono: "user", t: y.nombre, s: y.correo, a: "co-nombre", k: "yo", chev: true }) , "panel--0") +
          '<div style="display:flex;justify-content:space-between;gap:16px;margin:10px 8px 0">' + P.enlace("Salir", "co-salir") + P.enlace("Borrar mi usuario", "co-borrarme", "", "enlace--malo") + '</div>'
        : X.estado.mirando ? P.nota("Conectando…")
        : P.nota("Entra para compartir una cuenta o para unirte a la de otra persona. Es gratis y solo se usa para esto.") + puerta(e));
    }
  });

  /* ---------- el código ---------- */

  function enTrozos(c) { return c.slice(0, 5) + " " + c.slice(5); }

  function manda(texto) {
    var K = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Entrar;
    if (K && typeof K.mandar === "function") return K.mandar({ texto: texto });
    if (navigator.share) return navigator.share({ text: texto });
    return Promise.reject(new Error("no"));
  }
  function copia(t) {
    var a = U.el("textarea", { style: "position:fixed;opacity:0" }); a.value = t;
    document.body.appendChild(a); a.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(a);
    return ok;
  }

  function muestra(a, i) {
    var tope = S.fechaLarga(S.ymd(new Date(i.caduca)));
    A.hoja({
      etiqueta: "Código para invitar",
      e: { txt: "Te invito a llevar «" + a.name + "» conmigo en Split. En Split, entra en Ajustes, Cuentas compartidas, Unirme con un código, y pon: " + i.codigo, codigo: i.codigo },
      pinta: function () {
        return '<div class="codigo cristal"><p class="azulejo__l">Código para entrar en ' + esc(a.name) + '</p>' +
          '<p class="codigo__n">' + enTrozos(i.codigo) + '</p>' +
          '<p class="sw__s">Sirve para una persona, hasta el ' + esc(tope) + '.</p>' +
          '<div class="dos" style="margin-top:16px">' + P.boton("Copiar", "co-copia") + P.boton("Enviar", "co-manda", "", "boton--cta") + '</div></div>';
      }
    });
  }

  function invita(cid) {
    espera(X.invita(cid), "invita").then(function (i) { var a = C.local(cid); if (a) muestra(a, i); }, nada);
  }

  function pideCodigo() {
    A.pideTexto({ titulo: "El código que te han mandado", marca: "ABCDE FGH23", max: 14, ok: "Seguir" }, function (t) {
      espera(X.mira(t)).then(function (x) {
        A.pregunta({ titulo: "¿Entrar en «" + x.nombre + "»?", si: "Entrar", no: "Ahora no",
          texto: x.de + " te invita. Verás lo que hay en esa cuenta y lo que apuntéis todos. De tus cuentas no verá nada." }, function () {
          espera(X.une(x)).then(function (a) {
            U.haptic("success");
            A.ve("inicio");
            A.abre("cuenta", { id: a.id });
            U.toast("Ya estás en " + a.name + (C.ficha(x.cid).hasta ? ", hasta el " + dia(diaDe(C.ficha(x.cid).hasta)) : ""));
          }, nada);
        });
      }, nada);
    });
  }

  /* ============================================================
     Lo que llega
     ============================================================ */

  X.alCambiar = function (q) {
    window.Sitios.revisa();
    var l = q.nuevos || [];
    if (q.alDia) A.ponerseAlDia(); else if (q.cosas) A.sincronizarAvisos();
    var aviso = l.length ? A.vigilarLimites() : null;
    A.repinta();
    if (q.acabada && document.visibilityState === "visible") A.alDesbloquear(function () {
      U.toast(q.acabada + " ya no se comparte: se ha acabado el plazo. Te la quedas con todo lo apuntado", { duration: 7000 });
    });
    if (!l.length || document.visibilityState !== "visible") return;
    var t = l[0], quien = t.quien || "Alguien";
    A.alDesbloquear(function () {
      U.toast(aviso || (l.length > 1 ? A.cuantos(l.length, "movimiento nuevo", "movimientos nuevos") + " de " + quien
        : quien + (t.tras ? (t.kind === "in" ? " metió " : " sacó ") + A.dinero(t.amount) : " apuntó " + t.note + ", " + A.dinero(t.amount))), { duration: 4500 });
    });
  };

  /* ============================================================ */

  function wire() {
    var e = function () { return A.actual().e; };
    A.accion("ve-compartir", function (id, n) { A.abre("compartir", { id: id }, n); });
    A.accion("co-google", function () { espera(X.google(), "google").then(function () { U.haptic("success"); }, nada); });
    A.accion("co-correo", function (v, n) { A.abre("entrar", {}, n); });

    A.accion("en-modo", function (m) { U.haptic("light"); A.cambia({ modo: m }); });
    ["nombre", "correo", "clave"].forEach(function (k) { A.entrada("en-" + k, function (v) { e()[k] = v; A.repinta(); }); });
    A.accion("en-ver", function () { A.cambia({ ver: !e().ver }); });
    A.accion("en-olvido", function () {
      var c = e().correo.trim();
      if (!/\S+@\S+\.\S+/.test(c)) { U.toast("Escribe antes tu correo"); return; }
      espera(X.olvidada(c)).then(function () { U.toast("Te he mandado un correo para poner otra. Mira también en no deseado", { duration: 6500 }); }, nada);
    });
    A.accion("en-ok", function () {
      var x = e(), c = x.correo.trim();
      espera(x.modo === "crear" ? X.crear(x.nombre.trim(), c, x.clave) : X.entrar(c, x.clave)).then(function () {
        U.haptic("success");
        if (A.actual().id === "entrar") A.vuelve();
      }, nada);
    });

    A.accion("co-todo", function (v) { U.haptic("light"); A.cambia({ todo: v }); });
    A.accion("co-hasta", function (v) {
      U.haptic("light");
      if (v === "otro") pideFin(e().hasta, function (d) { A.cambia({ hasta: d }); });
      else A.cambia({ hasta: v === "no" ? "" : v });
    });
    A.accion("co-plazo", function (cid) {
      var h = C.ficha(cid).hasta, ahora = h ? diaDe(h) : "";
      var pon = function (d) { espera(X.plazo(cid, d ? finDe(d) : 0)).then(function () { U.haptic("success"); U.toast(d ? "Se comparte hasta el " + dia(d) : "Se comparte sin límite de tiempo"); }, nada); };
      A.elige({ titulo: "¿Cuánto tiempo?", valor: ahora || "no", opciones: plazos().map(function (x) { return { v: x[0] || "no", t: x[1] }; }).concat([{ v: "otro", t: "Otro día" }]) },
        function (v) { if (v === "otro") pideFin(ahora, pon); else pon(v === "no" ? "" : v); });
    });
    A.accion("co-ya", function (id) {
      espera(X.comparte(id, e().todo === "no", e().hasta ? finDe(e().hasta) : 0)).then(function (cid) { U.haptic("success"); invita(cid); }, nada);
    });
    A.accion("co-invita", invita);
    A.accion("co-copia", function () { U.toast(copia(A.hojaDeArriba().e.codigo) ? "Copiado" : "No he podido copiarlo"); });
    A.accion("co-manda", function () {
      var t = A.hojaDeArriba().e.txt;
      manda(t).then(nada, function (er) { if (er && er.name === "AbortError") return; U.toast(copia(t) ? "Copiado: pégalo donde quieras" : "No he podido enviarlo"); });
    });
    A.accion("co-codigo", pideCodigo);
    A.accion("co-cual", function () {
      A.elige({ titulo: "¿Cuál quieres compartir?", valor: "", opciones: S.cuentasVivas().filter(function (a) { return !a.compartida; }).map(function (a) {
        return { v: a.id, t: a.name, icono: a.icon || "wallet" };
      }) }, function (id) { A.abre("compartir", { id: id }); });
    });
    A.accion("co-trae", function (cid) {
      var x = e().otras.find(function (o) { return o.cid === cid; });
      if (!x) return;
      X.trae(cid, x.c);
      U.haptic("success");
      U.toast(x.c.nombre + ", en " + window.Web.aqui());
    });

    A.accion("co-persona", function (v) {
      var p = v.split("|"), n = C.ficha(p[0]).gente[p[1]];
      A.pregunta({ titulo: "¿Sacar a " + n + "?", malo: true, si: "Sacar",
        texto: "Se queda con una copia de lo que hay hasta ahora y deja de ver lo que venga. Lo que apuntó sigue aquí." }, function () {
        espera(X.echa(p[0], p[1])).then(function () { U.toast(n + " ya no está"); }, nada);
      });
    });
    A.accion("co-deja", function (cid) {
      var a = C.local(cid), solo = Object.keys(C.ficha(cid).gente).length < 2;
      A.pregunta({ titulo: "¿Dejar de compartir " + a.name + "?", malo: true, si: "Dejar",
        texto: solo ? "Se borra de la nube y se queda aquí, contigo, con todos sus movimientos."
          : "Te quedas con la cuenta y con todo lo apuntado hasta ahora. Los demás siguen con ella, pero ya no os llega lo que apunte cada uno." }, function () {
        espera(X.deja(cid), "deja").then(function () { U.haptic("success"); U.toast(a.name + " es solo tuya otra vez"); }, nada);
      });
    });
    A.accion("co-sola", function (cid) { var a = X.soloMia(cid); A.repinta(); U.toast((a ? a.name : "La cuenta") + " es solo tuya"); });

    A.accion("co-nombre", function () {
      A.pideTexto({ titulo: "Cómo te ven los demás", valor: X.yo().nombre, max: 30 }, function (n) { espera(X.llamarse(n)).then(nada, nada); });
    });
    A.accion("co-salir", function () {
      A.pregunta({ titulo: "¿Salir?", si: "Salir", texto: window.Sitios.encendida() ? "Todo se queda aquí, pero lo que apuntes no llegará a tus otros dispositivos hasta que vuelvas a entrar." : C.compartidas().length ? "Tus cuentas se quedan aquí. Lo que cambie cada uno no os llegará hasta que vuelvas a entrar." : "Puedes volver a entrar cuando quieras." },
        function () { espera(X.salir()).then(nada, nada); });
    });
    A.accion("co-borrarme", function () {
      A.pregunta({ titulo: "¿Borrar tu usuario?", malo: true, si: "Borrar", texto: "Sales de todas las cuentas compartidas y se borra de la nube todo lo que solo era tuyo. Lo que tienes aquí no se toca." },
        function () { espera(X.borrarme()).then(function () { U.toast("Borrado"); }, nada); });
    });
  }

  A.wire(wire);
})();
