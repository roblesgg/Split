/* ============================================================
   split — pantallas: Ajustes y todo lo que cuelga de ahí

   Categorías, tu mes, avisos y copias. El bloqueo vive aparte, en
   bloqueo.js, porque además de ajustarse hay que enseñarlo.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, Up = A.Up, $ = A.$, esc = A.esc, ui = A.ui;

  function linea(icono, t, v, a, dv) {
    return '<button type="button" class="fila fila--baja ancho"' + P.a(a, dv) + (dv ? ' data-k="' + esc(dv) + '"' : "") + '>' + P.ico(icono, 22) +
      '<span class="fila__x"><span class="fila__t">' + esc(t) + '</span></span>' +
      (v ? '<span class="fila__v fila__v--s" data-c="">' + esc(v) + '</span>' : "") +
      '<span class="chevron" aria-hidden="true">' + P.ico("chevron", 17) + '</span></button>';
  }

  function haceCopia() {
    var d = S.diasSinCopia();
    return d === null ? "Ninguna todavía" : d === 0 ? "Hoy" : d === 1 ? "Ayer" : "Hace " + d + " días";
  }

  A.pagina("ajustes", {
    ancha: true, titulo: "Ajustes",
    pinta: function () {
      var viejas = S.cuentasArchivadas();
      return P.cab("Ajustes") + '<div class="ajus"><div>' +
        P.h2("Cuentas") + P.panel(S.cuentasVivas().map(function (a) {
          return linea(a.icon || "wallet", a.name, A.dinero(S.accountBalance(a.id)), "cuenta-edita", a.id);
        }).join("") + linea("plus", "Nueva cuenta", "", "cuenta-nueva"), "panel--0") +
        (viejas.length ? P.h2("Archivadas") + P.panel(viejas.map(function (a) {
          return linea(a.icon || "wallet", a.name, A.dinero(S.accountBalance(a.id)), "cuenta-edita", a.id);
        }).join(""), "panel--0") : "") +
        (window.Comp.hay() ? P.panel(linea("gente", "Cuentas compartidas", A.comoVanCompartidas(), "ve", "compartidas") +
          linea("nube", "Tus dispositivos", A.comoVaLaNube(), "ve", "sitios")) : "") +
        '</div><div>' + P.h2("A tu manera") + P.panel(
          linea("cuadros", "Categorías", String(S.categoriasMadre("out").length + S.categoriasMadre("in").length), "ve", "categorias") +
          linea("calendar", "Tu mes", "Empieza el " + S.diaDeCorte(), "ve", "tumes") +
          linea("target", "Metas", String(S.state.goals.length), "ve", "metas") +
          linea("bell", "Avisos", "A las " + S.ajuste("hora").replace(/^0/, ""), "ve", "avisos") +
          (window.Banco && window.Banco.hay() ? linea("wallet", "Avisos del banco", window.Banco.estado.permiso && Object.keys(window.Banco.estado.apps).length ? "Leyendo" : "Sin poner", "ve", "banco") : ""), "panel--0") +
        P.seg([["light", "Claro"], ["dark", "Oscuro"], ["auto", window.Web.hay && !window.Web.ios ? "Automático" : "Como el móvil"]], S.getTheme(), "tema", "tema") +
        '</div><div>' + P.h2("Seguridad") + P.panel(
          linea("lock", "Bloqueo", S.ajuste("bloqueo") ? (S.ajuste("huella") && A.hayHuella() ? "Huella y PIN" : "PIN") : "Sin bloqueo", "ve", "bloqueo") +
          linea("copia", "Copia de seguridad", haceCopia(), "ve", "copia"), "panel--0") +
        P.h2("Split") + P.panel(
          (window.Web.hay ? (window.Web.instalada() ? "" : linea("download", "Instalar Split", "", "ve", "instalar"))
            : Up.deTienda() ? "" : linea("download", "Buscar actualizaciones", Up.VERSION, "busca-version")) +
          linea("sparkle", "Volver a la bienvenida", "", "guia") +
          linea("info", "Privacidad", "", "privacidad"), "panel--0") +
        P.nota((window.Web.hay || Up.deTienda() ? "Versión " + Up.VERSION + ". " : "") + "Todo se guarda en " + window.Web.aqui() + ". " + (window.Sitios.encendida() ? "Y también en la nube, con tu usuario, para que lo tengas en tus otros dispositivos." : S.Compartir.compartidas().length ? "Solo sube lo de las cuentas que compartes, para que lo vea quien las lleva contigo."
          : window.Web.hay ? "Nada sale de aquí: lo que apuntes no pasa por ningún servidor."
          : Up.deTienda() ? "Nada sale de aquí: lo que apuntes no pasa por ningún servidor."
          : "No hay servidor y nada sale de aquí: Split solo se conecta a GitHub para mirar si hay una versión nueva.") +
          (A.teclas() ? " Con el teclado: N apunta, / busca, Escape cierra y los números van al menú." : "")) + '</div></div>';
    }
  });

  /* ============================================================
     Categorías
     ============================================================ */

  A.pagina("categorias", {
    titulo: "Categorías",
    nace: function () { return { k: "out", ab: null }; },
    pinta: function (p, e) {
      return P.cab("Categorías", P.red("plus", "Nueva categoría", "ct-nueva")) +
        P.seg([["out", "Gastos"], ["in", "Ingresos"]], e.k, "ct-tipo", "tipo") +
        P.panel(S.categoriasMadre(e.k).filter(function (c) { return !c.sistema; }).map(function (c) {
          var l = S.hijasDe(c.id), on = e.ab === c.id;
          return '<div class="desp" data-k="' + esc(c.id) + '" data-pliega>' +
            '<button type="button" class="fila fila--baja ancho" data-a="ct-abre" data-v="' + esc(c.id) + '" aria-expanded="' + on + '">' +
              P.insig(S.catIcon(c)) + '<span class="fila__x"><span class="fila__t">' + esc(c.name) + '</span></span>' +
              '<span class="fila__v fila__v--s">' + (l.length || "") + '</span></button>' +
            (on ? '<div data-k="c" data-nace="abre" data-pliega><div style="padding:0 0 12px 59px">' + l.map(function (h) {
                return '<div data-k="' + esc(h.id) + '" data-pliega data-nace="fila" style="display:flex;align-items:center;min-height:48px">' +
                  '<span style="flex:1;min-width:0">' + esc(h.name) + '</span>' + P.enlace("Cambiar", "categoria", h.id) + '</div>';
              }).join("") +
              '<div style="display:flex;gap:20px;flex-wrap:wrap">' + P.enlace("Añadir dentro", "ct-dentro", c.id) + P.enlace("Editar " + c.name, "categoria", c.id) + '</div></div></div>' : "") +
          '</div>';
        }).join(""), "", "cats-" + e.k);
    }
  });

  A.pagina("categoria", {
    titulo: "Categoría",
    nace: function (p) {
      var c = S.catExacta(p.id);
      return { abierto: null, d: c ? { name: c.name, icon: S.catIcon(c), color: c.color, parentId: c.parentId || "", kind: c.kind } : null };
    },
    pinta: function (p, e) {
      var c = S.catExacta(p.id), d = e.d;
      if (!c || !d) return null;
      var hijas = S.hijasDe(c.id).length, u = S.categoryUsage(c.id);
      return { d: P.cab(d.parentId ? "Subcategoría" : "Categoría", P.enlace("Borrar", "ct-borra", c.id, "enlace--malo")) +
        P.panel(P.campo({ l: "Nombre", v: d.name, i: "ct-nombre", max: 24, marca: "Ej. comida" }), "panel--campo") +
        P.panel(P.desplegables([
          hijas ? null : { k: "madre", l: "Dentro de", v: d.parentId ? S.catById(d.parentId).name : "Ninguna", a: "ct-madre",
            ops: [{ t: "Ninguna", v: "", on: !d.parentId }].concat(S.categoriasMadre(c.kind).filter(function (x) {
              return x.id !== c.id && !x.sistema;
            }).map(function (x) { return { t: x.name, v: x.id, on: x.id === d.parentId }; })) },
          d.parentId ? null : { k: "tono", l: "Color en los gráficos", v: "Cambiar", html: A.tonosHtml(d.color) }
        ], e.abierto) || '<p class="fila__s" style="padding:14px 0">Tiene ' + A.cuantos(hijas, "subcategoría") + '</p>') +
        (d.parentId ? "" : A.iconosHtml(d.icon, S.ICONOS_CAT)) +
        P.nota(u.transactions ? "Tiene " + A.cuantos(u.transactions, "movimiento") + "." : "Todavía no tiene movimientos."),
        pie: P.cta("Guardar", "ct-guarda", "", { apagado: !d.name.trim() }) };
    }
  });

  /* ============================================================
     Tu mes, y con cuánto cuentas
     ============================================================ */

  A.pagina("tumes", {
    titulo: "Tu mes",
    nace: function () { return { dia: S.diaDeCorte(), abierto: null }; },
    pinta: function (p, e) {
      var C = window.Datos.Ciclo, r = C.rango(C.de(S.ymd(new Date()), e.dia), e.dia), dias = [];
      for (var i = 1; i <= S.CICLO_DIA_MAX; i++) dias.push(i);
      var inc = S.state.income || {}, modo = inc.mode || "auto";
      return { d: P.cab("Tu mes") +
        '<p class="cab__t" style="margin:18px 8px 0;font-size:24px" data-c>Empieza el día ' + e.dia + '</p>' +
        '<p class="nota" style="margin-top:6px" data-c>' + esc("Ahora vas del " + S.fechaLarga(r.desde) + " al " + S.fechaLarga(r.hasta)) + '</p>' +
        '<div class="panel cristal" style="padding:12px;border-radius:36px;margin-top:16px;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px">' +
          dias.map(function (n) {
            return '<button type="button" class="dia" data-a="mes-dia" data-v="' + n + '" aria-pressed="' + (n === e.dia) + '">' + n + '</button>';
          }).join("") + '</div>' +
        P.nota("Pon el día en que cobras. Los límites de cada mes y la lista de movimientos irán de cobro a cobro.") +
        P.h2("Con cuánto cuentas") +
        P.seg([["auto", "La media"], ["trabajos", "Lo programado"], ["manual", "A mano"]], modo, "inc-modo", "inc", "seg--0") +
        P.panel('<div class="desp"><button type="button" class="desp__b"' + P.a(modo === "manual" ? "inc-manual" : modo === "auto" ? "inc-meses" : "raiz", modo === "trabajos" ? "programados" : "") + '>' +
          '<span class="desp__l">' + (modo === "manual" ? "Al mes" : modo === "auto" ? "Media de " + A.cuantos(inc.months || 3, "mes", "meses") : "Tus cobros programados") +
          '</span><span class="desp__v"><span data-c>' + esc(A.dinero(S.plannedIncome())) + '</span><span class="chevron">' + P.ico("chevron", 17) + '</span></span></button></div>'),
        pie: e.dia === S.diaDeCorte() ? "" : P.cta("Empezar el día " + e.dia, "mes-guarda") };
    }
  });

  A.pagina("metas", {
    titulo: "Metas",
    pinta: function () {
      var l = S.state.goals;
      return P.cab("Metas", P.red("plus", "Nueva meta", "meta-nueva")) +
        (l.length ? P.panel(l.map(A.filaDeMeta).join("")) : '<div style="margin-top:12px">' +
          P.nada("target", "Ahorra con rumbo", "Un colchón, un viaje, un coche. Dices cuánto y vas viendo lo que falta.", P.enlace("Crear la primera", "meta-nueva")) + '</div>');
    }
  });

  /* ============================================================
     Avisos
     ============================================================ */

  A.pagina("avisos", {
    titulo: "Avisos",
    pinta: function () {
      var t = function (k, a, b) { return P.sw(a, b, S.ajuste(k), "av-ajuste", k); };
      return P.cab("Avisos") +
        P.h2("Límites") + P.panel(t("avisoCerca", "Cuando llegue al 85 %", "Para que te dé tiempo a frenar") +
          t("avisoPasado", "Cuando me pase", "Avisa, pero nunca bloquea"), "panel--0") +
        P.h2("Programados") + P.panel(t("avisoProgramados", "Antes de cada cobro o pago", "Solo los que tengan el aviso activado") +
          P.desplegables([{ k: "h", l: "Hora para los nuevos", v: S.ajuste("hora").replace(/^0/, ""), toca: "av-hora" }], null)
            .replace('class="desp"', 'class="desp" style="border-top:1px solid var(--linea)"'), "panel--0") +
        P.h2("Tus datos") + P.panel(t("avisoCopia", "Si llevas 14 días sin copia", ""), "panel--0");
    }
  });

  /* ============================================================
     Copia de seguridad
     ============================================================ */

  function plugin() {
    var C = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Copia;
    return C && typeof C.guardar === "function" ? C : null;
  }

  function nombreCopia() { return "split-" + S.ymd(new Date()) + ".json"; }

  A.pagina("copia", {
    titulo: "Copia de seguridad",
    nace: function () { return { lista: null, carpeta: "" }; },
    pinta: function (p, e) {
      var r = S.resumenDeDatos();
      if (e.lista === null) { e.lista = []; leeCopias(e); }
      return P.cab("Copia de seguridad") +
        '<div class="tarjeta" style="margin-top:12px;border-radius:38px;padding:24px 26px"><div>Última copia</div>' +
          '<div class="aviso-g__n" style="font-size:clamp(28px,9.6vw,38px);margin-top:4px" data-c>' + esc(haceCopia()) + '</div>' +
          '<div style="font-size:15px;margin-top:8px">' + esc(A.cuantos(r.cuentas, "cuenta") + " y " + A.cuantos(r.movimientos, "movimiento")) + '</div>' +
          '<div style="margin-top:20px">' + P.boton("Guardar copia ahora", "export", "", "boton--claro").replace('class="boton', 'style="width:100%" class="boton') + '</div></div>' +
        (plugin() ? P.panel(P.sw("Copia automática", "Cada vez que cambias algo. " + (e.carpeta ? "En este móvil y en " + e.carpeta : "En este móvil: elige una carpeta para tenerla también fuera"), S.ajuste("copiaAuto"), "copia-auto") +
          (S.ajuste("copiaAuto") ? P.desplegables([{ k: "c", l: "Carpeta", v: e.carpeta || "Elegir", toca: "copia-carpeta" }], null)
            .replace('class="desp"', 'class="desp" style="border-top:1px solid var(--linea)"') : ""), "", "auto") : "") +
        P.h2("Recuperar") + P.panel(
          (S.hayCopiaAntes() ? P.fila({ t: "Lo que tenías antes", s: "Antes de la última vez que cambiaste todo", a: "antes", chev: true, cls: "fila--baja", k: "antes" }) : "") +
          e.lista.map(function (c) {
            return P.fila({ t: A.mayus(S.fechaLarga(c.dia)), s: c.donde, a: "copia-ve", dv: c.id, chev: true, cls: "fila--baja", k: c.id });
          }).join("") +
          P.fila({ t: "Desde un archivo", s: "El que guardaste en Drive, el correo…", a: "import", chev: true, cls: "fila--baja", k: "archivo" }) +
          (S.hayRescate() ? P.fila({ t: "Copia de rescate", s: "Datos que un día no se pudieron leer", a: "rescate", chev: true, cls: "fila--baja", k: "rescate" }) : ""), "panel--0") +
        P.nota("Las copias son tuyas y no pasan por ningún servidor. No llevan las fotos de los tickets. Guarda una fuera de " + window.Web.aqui() + " por si acaso.") +
        '<div class="dos" style="margin-top:18px">' + P.boton("Datos de ejemplo", "reset", "", "cristal") + P.boton("Vaciar todo", "clear", "", "cristal boton--malo") + '</div>';
    }
  });

  function leeCopias(e) {
    var C = plugin();
    if (!C) return;
    C.listar().then(function (r) {
      e.lista = (r.copias || []).filter(function (c) { return /^\d{4}-\d{2}-\d{2}$/.test(c.dia); });
      e.carpeta = r.carpeta || "";
      if (A.actual().id === "copia") A.repinta();
    }, function () {});
  }

  /* El menú de compartir de Android en el móvil; en un navegador, una
     descarga de las de siempre. */
  function guardarCopia() {
    var C = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Copia;
    if (C && typeof C.compartir === "function") {
      C.compartir({ nombre: nombreCopia(), texto: S.exportJson() }).then(function () {
        S.marcarCopia();
        A.repinta();
        U.toast("Elige dónde guardarla", { duration: 4500 });
      }, function () { U.toast("No he podido preparar la copia. Prueba otra vez."); });
      return;
    }
    descargar(nombreCopia(), S.exportJson());
    S.marcarCopia();
    A.repinta();
    U.toast("Copia descargada");
  }

  function descargar(nombre, texto) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
    a.download = nombre;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  /* La copia que va sola. No va por reloj sino por cambios: se mira cada
     poco si los datos son otros y, si lo son, se guarda. Dentro del móvil,
     en el momento; en tu carpeta, al salir de la app o cada cinco minutos,
     que si es de Drive cada escritura es una subida.

     Hay una por día y se va pisando: la de ayer siempre está entera. */
  var copiado = { dentro: null, fuera: null, cuando: 0 }, copiando = false;
  function crudo() { try { return localStorage.getItem(window.Datos.KEY); } catch (e) { return null; } }

  function copiaSola(saliendo) {
    var C = plugin(), ahora = crudo();
    if (!C || copiando || !ahora || !S.ajuste("copiaAuto") || !S.state.transactions.length) return;
    var fuera = ahora !== copiado.fuera && (saliendo || Date.now() - copiado.cuando > 300000);
    if (ahora === copiado.dentro && !fuera) return;
    copiando = true;
    C.guardar({ dia: S.ymd(new Date()), texto: S.exportJson(), fuera: fuera }).then(function (r) {
      copiando = false;
      copiado.dentro = ahora;
      if (fuera) { copiado.fuera = ahora; copiado.cuando = Date.now(); }
      /* Solo la de fuera cuenta como copia: la de dentro se va con el móvil. */
      if (r && r.fuera) S.marcarCopia();
    }, function () { copiando = false; });
  }

  function vigilarCopias() {
    if (!plugin()) return;
    setTimeout(copiaSola, 5000);
    setInterval(function () { if (document.visibilityState === "visible") copiaSola(); }, 20000);
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") copiaSola(true); });
  }

  /* Enseña qué trae una copia antes de cambiar nada. */
  function proponer(texto, titulo) {
    var trae;
    try { trae = S.inspeccionarJson(texto); } catch (err) { U.toast(err.message, { duration: 5000 }); return; }
    var dif = trae.movimientos - S.resumenDeDatos().movimientos;
    A.pregunta({ titulo: titulo, si: "Recuperar", no: "Ahora no",
      texto: "Tiene " + A.cuantos(trae.movimientos, "movimiento") + (dif ? ", " + Math.abs(dif) + (dif < 0 ? " menos" : " más") + " que ahora" : ", los mismos que ahora") +
        ". Antes de cambiar nada guardo lo que tienes hoy." }, function () {
      try { S.importJson(texto); } catch (err) { U.toast(err.message, { duration: 5000 }); return; }
      trasCambiarTodo("Recuperado");
    });
  }

  function recuperaCopia(c) {
    plugin().leer({ id: c.id }).then(function (r) { proponer(r.texto, "¿Volver al " + S.fechaLarga(c.dia) + "?"); },
      function () { U.toast("No he podido leer esa copia"); });
  }

  function trasCambiarTodo(dice) {
    A.cierraGuia();                 /* si los ha recuperado desde la bienvenida */
    A.sincronizarAvisos();
    A.vigilarLimites();
    A.ve("inicio");
    A.repinta();
    U.toast(dice, { duration: 12000, actionLabel: "Deshacer", onAction: volverAntes });
  }
  function volverAntes() {
    try { S.restaurarCopiaAntes(); } catch (err) { U.toast(err.message, { duration: 5000 }); return; }
    trasCambiarTodo("Como estaba antes");
  }

  /* ============================================================ */

  function wire() {
    var e = function () { return A.actual().e; };
    A.accion("tema", function (t) { S.setTheme(t); A.temaAlMovil(); U.haptic("light"); A.repinta(); });
    A.accion("guia", function () { A.abrirGuia(); });
    A.accion("privacidad", function () { Up.open("https://www.dripdev.dev/split/privacidad"); });
    A.accion("busca-version", function () {
      U.toast("Buscando…");
      Up.check(true).then(function (r) {
        if (r.status === "update") { ui.update = r; A.ve("inicio"); A.repinta(); return; }
        U.toast(r.status !== "offline" ? "Ya tienes la última"
          : { limite: "GitHub ha cortado por muchas consultas. Prueba en un rato.", tardanza: "GitHub ha tardado demasiado. Prueba otra vez.",
              red: "No he podido llegar a GitHub. ¿Tienes conexión?" }[r.clase] || "No he podido comprobarlo. Prueba otra vez.", { duration: 5000 });
      });
    });

    /* categorías */
    A.accion("ct-tipo", function (k) { A.cambia({ k: k, ab: null }); });
    A.accion("ct-abre", function (id) { U.haptic("light"); A.cambia({ ab: e().ab === id ? null : id }); });
    A.accion("ct-nueva", function () {
      var k = e().k;
      A.pideTexto({ titulo: "Nueva categoría", max: 24, marca: k === "in" ? "Ej. clases" : "Ej. mascotas" }, function (t) {
        var c = S.addCategory({ name: t, kind: k, color: S.state.categories.length * 5 % S.CAT_COLORS + 1 });
        A.cambia({ ab: c.id });
        U.toast(c.name + ", creada");
      });
    });
    A.accion("ct-dentro", function (id) {
      A.pideTexto({ titulo: "Nueva dentro de " + S.catById(id).name, max: 24 }, function (t) {
        S.addCategory({ name: t, kind: S.catById(id).kind, parentId: id });
        A.repinta();
      });
    });
    A.accion("categoria", function (id, n) { A.abre("categoria", { id: id }, n); });
    A.entrada("ct-nombre", function (v) { var a = !e().d.name.trim(); e().d.name = v; if (a !== !v.trim()) A.repinta(); });
    A.accion("ct-madre", function (id) { e().d.parentId = id || ""; A.cambia({ abierto: null }); });
    A.accion("ct-guarda", function () { S.updateCategory(A.actual().p.id, e().d); A.vuelve(); U.toast("Guardado"); });
    A.accion("ct-borra", function (id) {
      var foto = S.exportJson(), c = S.catById(id), r = S.deleteCategory(id);
      if (!r.ok) { U.toast(r.reason, { duration: 5500 }); return; }
      A.vuelve();
      U.toast(c.name + ", borrada", { actionLabel: "Deshacer", onAction: function () { S.volverAFoto(foto); A.repinta(); } });
    });

    /* tu mes */
    A.accion("mes-dia", function (n) { U.haptic("light"); A.cambia({ dia: +n }); });
    A.accion("mes-guarda", function () { S.setDiaDeCorte(e().dia); A.vigilarLimites(); A.vuelve(); U.toast("Tu mes empieza el día " + S.diaDeCorte()); });
    A.accion("inc-modo", function (m) { S.setIncome({ mode: m }); U.haptic("light"); A.repinta(); });
    A.accion("inc-manual", function () {
      A.pideImporte({ titulo: "Con cuánto cuentas al mes", valor: A.importeDesde(S.state.income.manual) }, function (t) {
        S.setIncome({ manual: A.valorImporte(t) }); A.repinta();
      });
    });
    A.accion("inc-meses", function () {
      A.elige({ titulo: "¿La media de cuántos meses?", valor: S.state.income.months,
                opciones: [3, 6, 12].map(function (n) { return { v: n, t: n + " meses" }; }) }, function (n) { S.setIncome({ months: +n }); A.repinta(); });
    });

    /* avisos */
    A.accion("av-ajuste", function (k) { S.setAjuste(k, !S.ajuste(k)); U.haptic("light"); A.sincronizarAvisos({ pedir: S.ajuste(k) }); A.repinta(); });
    A.accion("av-hora", function () {
      A.pideHora({ valor: S.ajuste("hora"), titulo: "¿A qué hora te aviso?" }, function (h) { S.setAjuste("hora", h); A.repinta(); });
    });

    /* copias */
    A.accion("export", guardarCopia);
    A.accion("copia-auto", function () { S.setAjuste("copiaAuto", !S.ajuste("copiaAuto")); U.haptic("light"); A.repinta(); copiaSola(true); });
    A.accion("copia-carpeta", function () {
      var x = e();
      plugin().elegirCarpeta().then(function (r) {
        if (!r || !r.carpeta) return;
        /* La primera se hace ya: así se ve que la carpeta vale. */
        copiado.fuera = null;
        copiaSola(true);
        setTimeout(function () { leeCopias(x); }, 900);
        U.toast("Las copias irán a " + r.carpeta);
      }, function () {});
    });
    A.accion("copia-ve", function (id) {
      recuperaCopia(e().lista.find(function (x) { return x.id === id; }));
    });
    A.accion("import", function () { $("#importFile").click(); });
    $("#importFile").addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0];
      ev.target.value = "";
      if (!f) return;
      var r = new FileReader();
      r.onload = function () { proponer(String(r.result), "¿Recuperar este archivo?"); };
      r.readAsText(f);
    });
    A.accion("antes", function () {
      A.pregunta({ titulo: "¿Volver a lo de antes?", texto: "Lo de ahora se queda guardado: podrás volver a ello igual.", si: "Volver" }, volverAntes);
    });
    A.accion("rescate", function () { descargar("split-rescate-" + S.ymd(new Date()) + ".json", S.rescateJson()); U.toast("Archivo descargado"); });
    A.accion("reset", function () {
      A.pregunta({ titulo: "¿Cargar los datos de ejemplo?", texto: "Sustituyen a los tuyos. Los guardo antes, y puedes volver desde «Lo que tenías antes».", si: "Cargar", malo: true }, function () {
        if (!S.reset()) { U.toast("No hay sitio para guardar una copia. No he tocado nada."); return; }
        trasCambiarTodo("Datos de ejemplo");
      });
    });
    A.accion("clear", function () {
      A.pregunta({ titulo: "¿Vaciar todo?", texto: "Se van tus movimientos, límites y programados. Los guardo antes, y puedes volver desde «Lo que tenías antes».", si: "Vaciar", malo: true }, function () {
        if (!S.clearAll()) { U.toast("No hay sitio para guardar una copia. No he tocado nada."); return; }
        trasCambiarTodo("Todo vacío");
      });
    });
  }

  A.guardarCopia = guardarCopia;
  A.recuperaCopia = recuperaCopia;
  A.vigilarCopias = vigilarCopias;
  A.wire(wire);
})();
