/* ============================================================
   split — pantallas: crear y editar una cuenta, corregir su saldo, y lo
   que cuelga de ella: apartados y metas
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, esc = A.esc;

  /* ============================================================
     Elegir un icono: los de siempre y, detrás, casi dos mil con buscador
     ============================================================ */

  var DE_CUENTA = ["wallet", "banco", "tarjeta", "cash", "piggy", "monedas", "home", "car", "avion", "sobre",
                   "movil", "briefcase", "gema", "paraguas", "cart", "gift", "heart", "target"];

  function iconos(puesto, lista) {
    var l = lista.indexOf(puesto) >= 0 ? lista : [puesto].concat(lista);
    return '<div class="iconos cristal" role="group" aria-label="Icono" style="margin-top:10px" data-k="iconos">' +
      l.map(function (n) {
        return '<button type="button" class="icono" data-a="icono" data-v="' + esc(n) + '" data-k="i-' + esc(n) +
          '" data-nace="nada" aria-pressed="' + (n === puesto) + '" aria-label="' + esc(n.replace(/-/g, " ")) + '">' + P.ico(n, 23) + '</button>';
      }).join("") +
      '<button type="button" class="icono" data-a="icono-mas" data-k="mas" aria-label="Buscar otro icono">' +
        P.ico("search", 22) + '</button></div>';
  }

  function buscador(alElegir) {
    U.cargarIconos().then(function (ok) {
      if (!ok) { U.toast("No he podido cargar los iconos"); return; }
      A.hoja({
        etiqueta: "Buscar un icono", e: { q: "" },
        pinta: function (e) {
          var q = e.q.trim().toLowerCase(), l = [];
          U.gruposDeIconos().forEach(function (g) { l = l.concat(g.iconos); });
          if (q) l = l.filter(function (n) { return U.palabrasDeIcono(n).indexOf(q) >= 0; });
          return '<label class="buscar cristal" style="margin:0">' + P.ico("search", 21) +
              '<input type="search" data-i="hoja-busca" placeholder="Gasolina, banco, avión…" autocomplete="off" aria-label="Buscar un icono"></label>' +
            '<div class="iconos" style="min-height:300px;align-content:start" data-k="res">' + l.slice(0, 90).map(function (n) {
              return '<button type="button" class="icono" data-a="hoja-opcion" data-v="' + esc(n) + '" data-k="' + esc(n) +
                '" data-nace="nada" aria-label="' + esc(n.replace(/-/g, " ")) + '">' + P.ico(n, 23) + '</button>';
            }).join("") + '</div>' +
            '<p class="hoja__s">' + (l.length ? l.length > 90 ? "Hay " + l.length + ". Escribe para afinar." : "" : "Nada con eso. Prueba con otra palabra.") + '</p>';
        },
        opcion: function (h, n) { h.cierra(); alElegir(n); }
      });
    });
  }

  function tonos(puesto) {
    var l = [];
    for (var i = 1; i <= S.CAT_COLORS; i++) l.push(i);
    return '<div class="tonos">' + l.map(function (n) {
      return '<button type="button" class="tono" data-a="tono" data-v="' + n + '" aria-pressed="' + (n === +puesto) +
        '" aria-label="Color ' + n + '" style="background:var(--cat-' + n + ')"></button>';
    }).join("") + '</div>';
  }

  /* ============================================================
     Una cuenta
     ============================================================ */

  var TIPOS = ["Banco", "Ahorro", "Efectivo", "Tarjeta"];

  A.pagina("cuentaForm", {
    titulo: "Cuenta",
    nace: function (p) {
      var a = S.cuentaPorId(p.id);
      return { abierto: null, d: a
        ? { name: a.name, type: a.type, icon: a.icon || "wallet", color: a.color || 1,
            limite: A.importeDesde(a.limite), fueraDelTotal: !!a.fueraDelTotal }
        : { name: "", type: "", icon: "wallet", color: S.state.accounts.length * 5 % S.CAT_COLORS + 1,
            saldo: "", limite: "", fueraDelTotal: false } };
    },
    pinta: function (p, e) {
      var a = p.id ? S.cuentaPorId(p.id) : null, d = e.d;
      if (p.id && !a) return null;
      var saldo = a ? S.money(S.accountBalance(a.id)) : S.money(A.valorImporte(d.saldo));
      return { d:
        P.cab(a ? "Editar cuenta" : "Nueva cuenta") +
        '<div class="naipe tarjeta tono-' + d.color + '" data-k="naipe" style="width:100%;margin-top:12px;min-height:170px">' +
          '<span class="naipe__a"><span>' + P.ico(d.icon, 23) + '<b>' + esc(d.name.trim() || "Sin nombre") + '</b></span><span>' +
            esc(d.type) + '</span></span><span class="naipe__n" data-c style="--n:' + saldo.length + '">' + esc(saldo) + '</span></div>' +
        P.panel(P.campo({ l: "Nombre", v: d.name, i: "cu-nombre", marca: "Ej. viajes", max: 28 }) +
          (a ? "" : P.campoImporte("Cuánto hay ahora, €", d.saldo, "cu-saldo")), "panel--campo") +
        P.panel(P.desplegables([
          { k: "tipo", l: "Tipo", v: d.type, a: "cu-tipo", ops: (d.type && TIPOS.indexOf(d.type) < 0 ? TIPOS.concat([d.type]) : TIPOS)
              .map(function (t) { return { t: t, v: t, on: t === d.type }; }) },
          { k: "tope", l: "Tope de gasto al " + A.periodo(), toca: "cu-tope", v: d.limite ? A.textoImporte(d.limite) + " €" : "Sin tope" },
          { k: "tono", l: "Color", v: "Cambiar", html: tonos(d.color) }
        ], e.abierto)) +
        iconos(d.icon, DE_CUENTA) +
        P.panel(P.sw("Sumar en el total", "Cuenta en «Todo tu dinero»", !d.fueraDelTotal, "cu-total")) +
        (a ? '<div class="dos" style="margin-top:14px" data-k="fin">' +
              P.boton(a.archivada ? "Volver a usarla" : "Archivar", "cu-archiva", a.id, "cristal") +
              P.boton("Borrar", "cu-borra", a.id, "cristal boton--malo") + '</div>' +
              P.nota("Archivar la quita de en medio y no borra nada.") : ""),
        pie: (d.name.trim() || d.type ? P.falta([!d.name.trim() && "el nombre", !d.type && "el tipo"].filter(Boolean)) : "") +
          P.cta(a ? "Guardar" : "Crear cuenta", "cu-guarda", "", { apagado: !d.name.trim() || !d.type }) };
    }
  });

  /* Lo que se iría con ella, con cifras: «tiene cosas dentro» no le sirve
     a nadie para decidir. */
  function loQueSeVa(u) {
    var l = [];
    if (u.transactions) l.push(A.cuantos(u.transactions, "movimiento"));
    if (u.recurring) l.push(A.cuantos(u.recurring, "programado"));
    if (u.apartados) l.push(A.cuantos(u.apartados, "apartado"));
    if (u.pendientes) l.push(A.cuantos(u.pendientes, "pago por confirmar", "pagos por confirmar"));
    return "Se van con ella " + l.join(", ") + "." +
      (u.traspasos ? " Hay " + A.cuantos(u.traspasos, "traspaso") + " con otras cuentas: su saldo también cambiará." : "") +
      " Si solo quieres quitarla de en medio, archívala.";
  }

  /* ============================================================
     Corregir el saldo
     ============================================================ */

  A.pagina("corregir", {
    titulo: "Corregir saldo",
    nace: function (p) { return { txt: A.importeDesde(S.accountBalance(p.id)), puesto: true }; },
    pinta: function (p, e) {
      var a = S.cuentaPorId(p.id);
      if (!a) return null;
      var hay = S.accountBalance(a.id), dif = Math.round(((e.menos ? -1 : 1) * A.valorImporte(e.txt) - hay) * 100) / 100;
      if (e.puesto) dif = 0;
      return { lleno: true, d: P.cab("Corregir saldo", P.enlace(e.menos ? "En positivo" : "En negativo", "co-signo")) +
        '<div class="lleno__m"><p class="bajo" style="margin-bottom:8px">¿Cuánto hay de verdad en ' + esc(a.name) + '?</p>' +
          P.tecleada((e.menos ? "−" : "") + A.textoImporte(e.txt), "€", 74, !e.txt) +
          '<p class="bajo">En Split tienes ' + esc(S.money(hay)) + '</p></div>' +
        P.panel('<div class="fila__t" data-c>' + esc(Math.abs(dif) < 0.005 ? "Ya cuadra, no se apunta nada"
            : "Se apuntará un " + (dif < 0 ? "gasto" : "ingreso") + " de " + S.money(Math.abs(dif))) + '</div>' +
          '<p class="sw__s">Con la categoría «Ajuste de saldo». No gasta tus límites ni cuenta en las estadísticas.</p>', "panel--aire") +
        '<div style="margin-top:14px">' + P.teclas("co-tecla") + '</div>' +
        '<div style="margin-top:12px">' + P.cta("Corregir", "co-ok", "", { apagado: e.txt === "" }) + '</div>' };
    }
  });

  /* ============================================================
     Apartados
     ============================================================ */

  A.pagina("apartado", {
    titulo: "Apartado",
    nace: function (p) {
      var ap = p.id && S.apartadoById(p.id);
      return { abierto: null, d: ap
        ? { name: ap.name, icon: ap.icon || "box", porCiclo: A.importeDesde(ap.porCiclo), categoryIds: (ap.categoryIds || []).slice(), color: ap.color }
        : { name: "", icon: "box", porCiclo: "", inicial: "", categoryIds: [], color: 16 } };
    },
    pinta: function (p, e) {
      var ap = p.id ? S.apartadoById(p.id) : null, d = e.d;
      if (p.id && !ap) return null;
      var est = ap && S.estadoDeApartado(ap.id);
      return { d: P.cab(ap ? "Apartado" : "Nuevo apartado", ap ? P.enlace("Borrar", "apa-borra", ap.id, "enlace--malo") : "") +
        (est ? '<div data-k="saldo">' + P.panel('<div class="azulejo__l">Quedan dentro</div><div class="aviso-g__n" data-c>' +
            esc(A.justo(est.saldo)) + '</div>' + P.raya(est.pct, est.nivel) + '<p class="sw__s" style="margin-top:10px">' +
            esc("Gastado " + A.justo(est.gastado) + " de " + A.justo(est.metido)) + '</p><div class="dos" style="margin-top:12px">' +
            P.boton("Meter más", "apa-mete") + P.boton("Sacar", "apa-saca") + '</div>', "panel--aire") + '</div>' : "") +
        P.panel(P.campo({ l: "Nombre", v: d.name, i: "apa-nombre", marca: "Ej. gasolina", max: 24 }), "panel--campo") +
        P.panel(P.desplegables([
          { k: "por", l: "Entra cada " + A.periodo(), toca: "apa-por", v: d.porCiclo ? A.textoImporte(d.porCiclo) + " €" : "Nada" },
          ap ? null : { k: "ini", l: "Metes ahora", toca: "apa-ini", v: (d.inicial || d.porCiclo) ? A.textoImporte(d.inicial || d.porCiclo) + " €" : "Nada" },
          { k: "cats", l: "Paga solo", a: "apa-cat", v: d.categoryIds.length ? A.cuantos(d.categoryIds.length, "categoría") : "Nada",
            ops: S.categoriasMadre("out").filter(function (c) { return !c.sistema; }).map(function (c) {
              return { t: c.name, v: c.id, on: d.categoryIds.indexOf(c.id) >= 0 };
            }), pista: "Un gasto de estas categorías pagado con esta cuenta sale de aquí sin decir nada." }
        ], e.abierto)) + iconos(d.icon, S.ICONOS_CAT) +
        P.nota("Está dentro de " + esc(S.nombreCuenta(ap ? ap.accountId : p.cuenta)) +
          ". Apartar no mueve el dinero de sitio: lo reserva. Lo que sobra se queda para el " + A.periodo() + " siguiente."),
        pie: P.cta(ap ? "Guardar" : "Crear apartado", "apa-guarda", "", { apagado: !d.name.trim() }) };
    }
  });

  /* ============================================================
     Metas
     ============================================================ */

  A.pagina("meta", {
    titulo: "Meta",
    nace: function (p) {
      var g = p.id && S.state.goals.find(function (x) { return x.id === p.id; });
      return { d: g ? { name: g.name, target: A.importeDesde(g.target), saved: A.importeDesde(g.saved), monthly: A.importeDesde(g.monthly) }
                    : { name: "", target: "", saved: "", monthly: "" } };
    },
    pinta: function (p, e) {
      var g = p.id ? S.state.goals.find(function (x) { return x.id === p.id; }) : null, d = e.d;
      if (p.id && !g) return null;
      return { d: P.cab(g ? "Meta" : "Nueva meta", g ? P.enlace("Borrar", "me-borra", g.id, "enlace--malo") : "") +
        (g ? '<div data-k="va">' + P.panel('<div class="azulejo__l">Llevas</div><div class="aviso-g__n" data-c>' + esc(A.justo(g.saved)) +
            '</div>' + P.raya(g.target > 0 ? g.saved / g.target * 100 : 0) + '<p class="sw__s" style="margin-top:10px">' +
            esc(g.saved >= g.target ? "Conseguida" : "Faltan " + A.justo(g.target - g.saved) + " de " + A.justo(g.target)) +
            '</p><div style="margin-top:12px">' + P.boton("Aportar", "me-aporta", "", "boton--cta") + '</div>', "panel--aire") + '</div>' : "") +
        P.panel(P.campo({ l: "Nombre", v: d.name, i: "me-nombre", marca: "Ej. colchón de emergencia", max: 32 }), "panel--campo") +
        P.panel(P.desplegables([
          { k: "t", l: "Quiero llegar a", toca: "me-n", dv: "target", v: d.target ? A.textoImporte(d.target) + " €" : "" },
          { k: "s", l: "Ya tengo", toca: "me-n", dv: "saved", v: d.saved ? A.textoImporte(d.saved) + " €" : "Nada" },
          { k: "m", l: "Aporto al mes", toca: "me-n", dv: "monthly", v: d.monthly ? A.textoImporte(d.monthly) + " €" : "Nada" }
        ], null)),
        pie: P.cta(g ? "Guardar" : "Crear meta", "me-guarda", "", { apagado: !d.name.trim() || !(A.valorImporte(d.target) > 0) }) };
    }
  });

  /* ============================================================ */

  function wire() {
    var e = function () { return A.actual().e; }, d = function () { return e().d; }, id = function () { return A.actual().p.id; };
    var y = function (o) { Object.keys(o).forEach(function (k) { d()[k] = o[k]; }); U.haptic("light"); A.repinta(); };
    var importe = function (t, k, op) {
      A.pideImporte(Object.assign({ titulo: t, valor: d()[k] || "" }, op || {}), function (v) { d()[k] = v; A.repinta(); });
    };
    var deshace = function (dice, fn) {
      U.toast(dice, { actionLabel: "Deshacer", onAction: function () { fn(); S.save(); A.repinta(); } });
    };

    A.accion("icono", function (n) { y({ icon: n }); });
    A.accion("icono-mas", function () { buscador(function (n) { y({ icon: n }); }); });
    A.accion("tono", function (n) { y({ color: +n }); });
    A.entrada("hoja-busca", function (v) { A.hojaDeArriba().cambia({ q: v }); });

    /* cuenta */
    A.entrada("cu-nombre", function (v) { d().name = v; A.repinta(); });
    A.accion("cu-saldo", function () { importe("Cuánto hay ahora", "saldo"); });
    A.accion("cu-tope", function () { importe("Tope de gasto al " + A.periodo(), "limite", { pista: "Bórralo si no quieres tope" }); });
    A.accion("cu-tipo", function (t) { d().type = t; A.cambia({ abierto: null }); });
    A.accion("cu-total", function () { y({ fueraDelTotal: !d().fueraDelTotal }); });
    A.accion("cu-guarda", function () {
      var x = d(), i = id();
      if (!x.name.trim() || !x.type) return;
      var o = { name: x.name, type: x.type, icon: x.icon, color: x.color, fueraDelTotal: x.fueraDelTotal,
                limite: A.valorImporte(x.limite) || "" };
      if (i) S.updateAccount(i, o); else { o.opening = A.valorImporte(x.saldo); S.addAccount(o); }
      U.haptic("success");
      A.vuelve();
      U.toast(i ? "Guardado" : x.name.trim() + ", creada");
    });
    A.accion("cu-archiva", function (i) {
      var a = S.cuentaPorId(i);
      if (!a.archivada && S.cuentasVivas().length < 2) { U.toast("Tiene que quedar al menos una cuenta"); return; }
      S.updateAccount(i, { archivada: !a.archivada });
      if (a.archivada) A.vuelve("inicio"); else A.vuelve();
      U.toast(a.name + (a.archivada ? ", archivada. No se borra nada" : ", en uso otra vez"), { actionLabel: "Deshacer",
        onAction: function () { S.updateAccount(i, { archivada: !a.archivada }); A.repinta(); } });
    });
    A.accion("cu-borra", function (i) {
      var a = S.cuentaPorId(i), u = S.accountUsage(i);
      if (a.compartida) {
        U.toast("La llevas con más gente. Deja de compartirla antes de borrarla", { duration: 6000, actionLabel: "Ver", onAction: function () { A.abre("compartir", { id: i }); } });
        return;
      }
      if (S.state.accounts.length < 2 || (!a.archivada && S.cuentasVivas().length < 2)) { U.toast("Tiene que quedar al menos una cuenta"); return; }
      A.pregunta({ titulo: "¿Borrar " + a.name + "?", malo: true, si: "Borrar",
                   texto: u.total ? loQueSeVa(u) : "Está vacía, no se pierde nada." }, function () {
        /* Borrar una cuenta toca media docena de listas: deshacerlo es
           volver a la copia entera de antes. */
        var foto = S.exportJson();
        var r = S.deleteAccount(i, { conTodo: true });
        if (!r.ok) { U.toast(r.reason); return; }
        A.sincronizarAvisos();
        A.vuelve("inicio");
        U.toast(a.name + ", borrada", { duration: 9000, actionLabel: "Deshacer", onAction: function () {
          S.volverAFoto(foto); A.sincronizarAvisos(); A.repinta();
        } });
      });
    });

    /* corregir */
    A.accion("co-tecla", function (k) {
      var txt = e().puesto && k !== "del" ? "" : e().txt;
      U.haptic("light");
      A.cambia({ txt: A.teclaImporte(txt, k), puesto: false });
    });
    A.accion("co-signo", function () { A.cambia({ menos: !e().menos, puesto: false }); });
    A.accion("co-ok", function () {
      var x = e(), i = id(), r = x.puesto ? { dif: 0 } : S.corregirSaldo(i, (x.menos ? -1 : 1) * A.valorImporte(x.txt));
      U.haptic("success");
      A.vuelve();
      if (!r || !r.tx) { U.toast("Ya cuadraba"); return; }
      deshace("Corregido, " + S.signed(r.dif), function () { S.deleteTx(r.tx.id); });
    });

    /* apartados */
    A.accion("apartado", function (i, n) { A.abre("apartado", { id: i }, n); });
    A.accion("apartado-nuevo", function (c, n) { A.abre("apartado", { cuenta: c }, n); });
    A.entrada("apa-nombre", function (v) { d().name = v; A.repinta(); });
    A.accion("apa-por", function () { importe("Entra cada " + A.periodo(), "porCiclo"); });
    A.accion("apa-ini", function () { importe("Metes ahora", "inicial"); });
    A.accion("apa-cat", function (c) {
      var l = d().categoryIds, i = l.indexOf(c);
      if (i >= 0) l.splice(i, 1); else l.push(c);
      y({});
    });
    ["mete", "saca"].forEach(function (q) {
      A.accion("apa-" + q, function () {
        var i = id(), txt = "";
        A.pideImporte({ titulo: q === "mete" ? "Cuánto metes" : "Cuánto sacas", ok: q === "mete" ? "Meter" : "Sacar",
          alCerrar: function () {
            var v = A.valorImporte(txt);
            if (!(v > 0)) return;
            S.aportar(i, q === "mete" ? v : -v);
            U.haptic("success");
            A.repinta();
          } }, function (t) { txt = t; });
      });
    });
    A.accion("apa-guarda", function () {
      var x = d(), i = id();
      var o = { name: x.name, icon: x.icon, porCiclo: A.valorImporte(x.porCiclo), categoryIds: x.categoryIds };
      if (i) S.updateApartado(i, o);
      else {
        o.accountId = A.actual().p.cuenta; o.color = x.color;
        o.inicial = A.valorImporte(x.inicial || x.porCiclo);
        S.addApartado(o);
      }
      U.haptic("success");
      A.vuelve();
      U.toast(i ? "Guardado" : x.name.trim() + ", creado");
    });
    A.accion("apa-borra", function (i) {
      var foto = S.exportJson(), ap = S.apartadoById(i), r = S.deleteApartado(i);
      A.vuelve();
      U.toast(ap.name + ", borrado" + (r.sueltos ? ". Sus gastos se quedan" : ""), { actionLabel: "Deshacer",
        onAction: function () { S.volverAFoto(foto); A.repinta(); } });
    });

    /* metas */
    A.accion("meta", function (i, n) { A.abre("meta", { id: i }, n); });
    A.accion("meta-nueva", function (v, n) { A.abre("meta", {}, n); });
    A.entrada("me-nombre", function (v) { d().name = v; A.repinta(); });
    A.accion("me-n", function (k) {
      importe({ target: "Quiero llegar a", saved: "Ya tengo", monthly: "Aporto al mes" }[k], k);
    });
    A.accion("me-aporta", function () {
      var i = id(), txt = "";
      A.pideImporte({ titulo: "Cuánto aportas", ok: "Aportar", alCerrar: function () {
        var v = A.valorImporte(txt);
        if (!(v > 0)) return;
        var g = S.addGoalSaving(i, v);
        d().saved = A.importeDesde(g.saved);
        U.haptic("success");
        A.repinta();
        U.toast("Aportados " + S.money(v), { actionLabel: "Deshacer", onAction: function () {
          S.addGoalSaving(i, -v);
          if (A.actual().id === "meta") d().saved = A.importeDesde(g.saved);
          A.repinta();
        } });
      } }, function (t) { txt = t; });
    });
    A.accion("me-guarda", function () {
      var x = d(), i = id();
      var o = { name: x.name, target: A.valorImporte(x.target), saved: A.valorImporte(x.saved), monthly: A.valorImporte(x.monthly) };
      if (i) S.updateGoal(i, o); else S.addGoal(o);
      U.haptic("success");
      A.vuelve();
      U.toast(i ? "Guardado" : x.name.trim() + ", creada");
    });
    A.accion("me-borra", function (i) {
      var k = S.state.goals.findIndex(function (g) { return g.id === i; }), g = S.state.goals[k];
      S.deleteGoal(i);
      A.vuelve();
      deshace(g.name + ", borrada", function () { S.state.goals.splice(k, 0, g); });
    });
  }

  A.iconosHtml = iconos;
  A.tonosHtml = tonos;
  A.wire(wire);
})();
