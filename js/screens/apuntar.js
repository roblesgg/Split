/* ============================================================
   split — pantalla: Apuntar

   Importe, categoría y guardar. Todo lo demás viene ya puesto con algo
   sensato —hoy, ahora, tu cuenta de siempre— y se cambia tocándolo en la
   línea de debajo, sin salir de aquí. Lo que casi nunca hace falta vive
   en «Más».

   Los campos de un movimiento se definen aquí y los usa también la ficha
   de movs.js: así no pueden acabar ofreciendo cosas distintas.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, $ = A.$, esc = A.esc;

  function ahora() {
    var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
    return z(d.getHours()) + ":" + z(d.getMinutes());
  }

  /* El mes que se propone. Vacío es el de su fecha, que es como se guarda. */
  function cicloPropuesto(fecha) {
    var para = S.cicloSugerido(fecha);
    return para === S.ciclo(fecha) ? "" : para;
  }

  /* Las categorías, con las que más usas delante: apuntar un café no
     puede costar deslizar una tira hasta el final. */
  function madres(kind) {
    var uso = {}, desde = S.ymd(new Date(Date.now() - 75 * 86400000));
    S.state.transactions.forEach(function (t) {
      if (t.kind !== kind || t.date < desde) return;
      var r = S.raizDe(t.categoryId);
      if (r) uso[r.id] = (uso[r.id] || 0) + 1;
    });
    return S.categoriasMadre(kind).filter(function (c) { return !c.sistema; })
      .map(function (c, i) { return { c: c, u: uso[c.id] || 0, i: i }; })
      .sort(function (a, b) { return b.u - a.u || a.i - b.i; })
      .map(function (x) { return x.c; });
  }

  /* Ninguna puesta: la primera de la lista parecía elegida y se guardaban
     gastos en la que no era. Sin categorías no hay nada que elegir. */
  function primera(kind) {
    return kind === "transfer" || !madres(kind).length ? "otros" : "";
  }

  /* ============================================================
     Los campos de un movimiento
     ============================================================ */

  function opsCuenta(valor) {
    var l = S.cuentasVivas(), suya = S.cuentaPorId(valor);
    if (suya && l.indexOf(suya) < 0) l = l.concat([suya]);
    return l.map(function (a) { return { t: a.name, v: a.id, on: a.id === valor }; });
  }

  /* Para qué mes cuenta. Casi siempre es el de su fecha; está para el
     sueldo del 25 que paga el mes que entra. */
  function opsCiclo(d) {
    var suyo = S.ciclo(d.date), puesto = d.ciclo || suyo;
    return [S.addMonths(suyo, -1), suyo, S.addMonths(suyo, 1)].map(function (k) {
      return { t: A.mayus(S.nombreCiclo(k)), v: k, on: k === puesto };
    });
  }

  function apartadoDe(d) {
    if (d.kind !== "out") return null;
    return d.apartadoId ? S.apartadoById(d.apartadoId)
                        : S.apartadoParaGasto(d.accountId, d.categoryId);
  }

  function campos(d) {
    var tras = d.kind === "transfer", c = S.catById(d.categoryId);
    var madre = c.parentId ? S.catById(c.parentId) : c;
    var hijas = tras ? [] : S.hijasDe(madre.id);
    var aps = d.kind === "out" ? S.apartadosDe(d.accountId) : [], ap = apartadoDe(d);
    return [
      tras ? null : { k: "cat", l: "Categoría", v: madre.name, a: "d-cat",
        ops: madres(d.kind).concat(madre.sistema ? [madre] : []).map(function (x) {
          return { t: x.name, v: x.id, on: x.id === madre.id };
        }).concat([{ t: "Nueva", v: "", a: "d-cat-nueva", icono: "plus" }]) },
      tras ? null : { k: "sub", l: "Subcategoría", v: c.parentId ? c.name : "Ninguna", a: "d-sub",
        ops: hijas.map(function (x) { return { t: x.name, v: x.id, on: x.id === d.categoryId }; })
          .concat([{ t: "Nueva", v: "", a: "d-sub-nueva", icono: "plus" }]) },
      { k: "cta", l: tras ? "Sale de" : "Cuenta", v: S.nombreCuenta(d.accountId), a: "d-cta",
        ops: opsCuenta(d.accountId) },
      tras ? { k: "cta2", l: "Entra en", v: S.nombreCuenta(d.toAccountId), a: "d-cta2",
               ops: opsCuenta(d.toAccountId) } : null,
      { k: "dia", l: "Día", v: A.diaDicho(d.date), toca: "d-dia" },
      { k: "hora", l: "Hora", v: d.time || "Sin hora", toca: "d-hora" },
      tras ? null : { k: "mes", l: "Cuenta para", v: A.mayus(S.nombreCiclo(d.ciclo || S.ciclo(d.date))),
        a: "d-mes", ops: opsCiclo(d),
        pista: "El mes en el que suma. Un sueldo que cobras a final de mes puede contar para el siguiente." },
      aps.length ? { k: "ap", l: "Sale del apartado", v: d.apartadoId === "" || !ap ? "Ninguno" : ap.name,
        a: "d-ap", ops: [{ t: "Ninguno", v: "", on: d.apartadoId === "" || !ap }].concat(aps.map(function (x) {
          return { t: x.name, v: x.id, on: d.apartadoId !== "" && ap && ap.id === x.id };
        })) } : null,
      { k: "tag", l: "Etiquetas", a: "d-tag",
        v: (d.tags || []).map(function (id) { var g = S.tagById(id); return g ? g.name : ""; })
             .filter(Boolean).join(", ") || "Ninguna",
        ops: (S.state.tags || []).map(function (g) {
          return { t: g.name, v: g.id, on: d.tags.indexOf(g.id) >= 0 };
        }).concat([{ t: "Nueva", v: "", a: "d-tag-nueva", icono: "plus" }]) }
    ];
  }

  /* Lo que se guarda, con la misma forma para el nuevo y para el editado. */
  function datos(d) {
    var o = { kind: d.kind, amount: A.valorImporte(d.amount), categoryId: d.categoryId,
              accountId: d.accountId, toAccountId: d.kind === "transfer" ? d.toAccountId : null,
              note: String(d.note || "").trim() ||
                    (d.kind === "transfer" ? "Traspaso" : S.catById(d.categoryId).name),
              memo: d.memo, date: d.date, time: d.time, tags: d.tags,
              attachments: d.attachments, ciclo: d.ciclo || "" };
    if (d.apartadoId !== null && d.apartadoId !== undefined) o.apartadoId = d.apartadoId;
    return o;
  }

  /* ---------- fotos de los tickets ---------- */

  function fotosHtml(d) {
    if (!window.Attach || !window.Attach.supported()) return "";
    var f = d.fotos || [];
    return '<div data-k="fotos">' +
      '<button type="button" class="fila ancho" style="border-top:1px solid var(--linea);min-height:56px" data-a="d-foto">' +
        P.ico("foto", 22) + '<span class="fila__x"><span class="fila__t">' +
        (f.length ? "Añadir otra foto" : "Añadir foto del ticket") + '</span></span></button>' +
      (f.length ? '<div class="fotos">' + f.map(function (x) {
        return '<div class="foto" data-k="' + esc(x.id) + '"><button type="button" data-a="d-foto-ve" data-v="' +
          esc(x.id) + '" aria-label="Ver la foto" style="display:block;width:100%;height:100%"><img alt="" src="' +
          esc(x.dataUrl) + '"></button><button type="button" class="foto__x" data-a="d-foto-quita" data-v="' +
          esc(x.id) + '" aria-label="Quitar la foto">' + P.ico("close", 13, 2.6) + '</button></div>';
      }).join("") + '</div>' : "") + '</div>';
  }

  /* Viven en IndexedDB: se piden aparte y se pintan cuando llegan. */
  function cargarFotos(d) {
    if (d.fotos || !window.Attach) return;
    d.fotos = [];
    if (!d.attachments.length) return;
    window.Attach.getMany(d.attachments).then(function (l) { d.fotos = l; A.repinta(); }, function () {});
  }

  /* ============================================================
     La pantalla
     ============================================================ */

  var REPITE = [["", "No se repite"], ["semana", "Cada semana"], ["mes", "Cada mes"], ["ano", "Cada año"]];

  function openAdd(kind, _, opts) {
    opts = opts || {};
    var h = A.actual();
    if (h && h.id === "apuntar") A.vuelve();
    A.abre("apuntar", { kind: kind || "out", accountId: opts.accountId, categoryId: opts.categoryId,
                        importe: /^\d{1,7}(,\d{0,2})?$/.test(opts.importe || "") ? opts.importe : "" });
  }

  /* Solo se pone sola si no hay otra que elegir. */
  function segundaCuenta(id) {
    var l = S.cuentasVivas().filter(function (a) { return a.id !== id; });
    return l.length > 1 ? "" : l.length ? l[0].id : id;
  }

  /* A un ingreso siempre se le ofrece el mes; a un gasto, solo cuando es
     una pregunta de verdad: en los últimos días o si ya has cruzado. */
  function preguntaElMes(d) {
    if (d.kind === "in") return true;
    if (d.kind !== "out") return false;
    var suyo = S.ciclo(d.date);
    return !!d.ciclo || S.cicloSugerido(d.date) !== suyo ||
           S.diasDeCiclo(suyo) - S.diaDeCiclo(d.date, suyo) <= 7;
  }

  function suma(d) {
    return S.cuentasVivas().reduce(function (s, a) { return s + A.valorImporte(d.trozos[a.id]); }, 0);
  }
  function resto(d) { return Math.round((A.valorImporte(d.amount) - suma(d)) * 100) / 100; }

  function valido(d) {
    if (!(A.valorImporte(d.amount) > 0)) return false;
    if (d.kind === "transfer") return !!d.toAccountId && d.accountId !== d.toAccountId;
    return !!d.categoryId && (!d.reparto || Math.abs(resto(d)) < 0.005);
  }

  function seQueda(d) {
    var v = A.valorImporte(d.amount), a = d.accountId;
    if (d.kind === "transfer" && a === d.toAccountId) return "Elige dos cuentas distintas";
    if (v > 0 && d.kind === "transfer" && !d.toAccountId) return "Elige en qué cuenta entra";
    if (v > 0 && !d.categoryId) return "Elige la categoría";
    if (d.reparto) {
      var r = resto(d);
      return Math.abs(r) < 0.005 ? "Repartido entre tus cuentas"
           : r > 0 ? "Faltan " + S.money(r) + " por repartir" : "Te has pasado " + S.money(-r);
    }
    if (A.ui.oculto) return S.nombreCuenta(a);
    return S.nombreCuenta(a) + " se queda en " + S.money(S.accountBalance(a) + (d.kind === "in" ? v : -v));
  }

  function masHtml() {
    var h = A.actual(), d = h.e.d;
    var lista = campos(d).filter(function (c) {
      return c && ["hora", "mes", "ap", "tag"].indexOf(c.k) >= 0;
    });
    return '<p class="hoja__t" style="padding-bottom:8px">Más cosas</p>' +
      P.panel(P.desplegables(lista, h.e.abierto) + fotosHtml(d), "panel--0") +
      (d.kind === "in" && S.cuentasVivas().length > 1
        ? P.panel(P.sw("Repartir entre cuentas", "Una parte a cada una, sin hacer traspasos",
                       d.reparto, "ap-reparto") +
            (d.reparto
              ? '<div data-k="trozos" data-nace="abre" data-pliega>' + S.cuentasVivas().map(function (a) {
                  return P.fila({ t: a.name, v: (A.textoImporte(d.trozos[a.id] || "")) + " €",
                                  a: "ap-trozo", dv: a.id, k: "tr-" + a.id, cls: "fila--baja" });
                }).join("") + P.enlace("A partes iguales", "ap-iguales") +
                '<p class="sw__s" style="padding-bottom:12px">' + esc(seQueda(d)) + '</p></div>'
              : ""))
        : "") +
      P.cta("Listo", "hoja-cierra");
  }

  A.pagina("apuntar", {
    titulo: "Apuntar",
    nace: function (p) {
      var cta = S.cuentaPorId(p.accountId) ? p.accountId : S.cuentaDelPanel();
      var hoy = S.ymd(new Date()), kind = p.kind || "out", c = p.categoryId && S.catExacta(p.categoryId);
      return { ver: null, abierto: null, d: {
        kind: kind, amount: p.importe || "", categoryId: c && c.kind === kind ? c.id : primera(kind),
        accountId: cta, toAccountId: S.cuentaPorId(p.toAccountId) ? p.toAccountId : segundaCuenta(cta),
        note: p.note || "", memo: "", date: p.date || hoy, time: p.time || ahora(), ciclo: cicloPropuesto(p.date || hoy), tags: [], attachments: [], fotos: [], apartadoId: null,
        reparto: false, trozos: {}, repite: "" } };
    },

    pinta: function (p, e) {
      var d = e.d, tras = d.kind === "transfer", v = e.ver;
      var c = S.catExacta(d.categoryId) || { id: "", name: "" }, madre = c.parentId ? S.catById(c.parentId) : c;
      var zona;

      if (v === "nota") {
        zona = '<div class="escribe cristal" data-k="z-nota">' +
          P.campo({ l: "Nombre o nota", v: d.note, i: "ap-nota", marca: madre.name || "Ej. cena", id: "apNota" }) +
          P.boton("Listo", "ap-ver", "", "boton--cta boton--b") + '</div>';
      } else if (v || tras) {
        var t, ops;
        if (v === "dia") {
          var hoy = new Date();
          t = "¿Qué día fue?";
          ops = P.fichas([0, 1, 2].map(function (n) {
            var f = S.ymd(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - n));
            return { t: A.diaDicho(f), v: f, on: f === d.date };
          }), "ap-dia", "ficha--g") + P.fichas([{ t: "Otro día" }], "d-dia", "ficha--g");
        } else if (v === "rep") {
          t = "¿Se repite?";
          ops = P.fichas(REPITE.map(function (r) { return { t: r[1], v: r[0], on: d.repite === r[0] }; }),
                         "ap-repite", "ficha--g");
        } else if (v === "mes") {
          t = "¿Para qué mes cuenta?";
          ops = P.fichas(opsCiclo(d), "ap-mes", "ficha--g");
        } else {
          t = v === "cta" ? (tras ? "¿De qué cuenta sale?" : "¿En qué cuenta?") : "Entra en";
          ops = P.fichas(opsCuenta(v === "cta" ? d.accountId : d.toAccountId).filter(function (o) {
            return v === "cta" || o.v !== d.accountId;
          }), v === "cta" ? "ap-cta" : "ap-cta2", "ficha--g");
        }
        zona = '<div data-k="z-' + (v || "tras") + '"><p class="bajo" style="text-align:left;margin:4px 6px 10px">' +
          esc(t) + '</p>' + P.tira(ops, "ops", "tira--0") + '</div>';
      } else {
        zona = '<div data-k="z-cat">' +
          P.tira(P.fichas(madres(d.kind).map(function (x) {
            return { t: x.name, v: x.id, on: x.id === madre.id, k: x.id };
          }).concat([{ t: "Nueva", v: "", a: "d-cat-nueva", icono: "plus", k: "n" }]), "ap-cat", "ficha--g"),
            "cats", "tira--0") +
          (!madre.id ? "" : P.tira(P.fichas(S.hijasDe(madre.id).map(function (x) {
            return { t: x.name, v: x.id, on: x.id === d.categoryId, k: x.id };
          }).concat([{ t: "Subcategoría", v: "", a: "d-sub-nueva", icono: "plus", k: "n" }]), "ap-sub", "ficha--g"),
            "subs-" + madre.id)) + '</div>';
      }

      var linea = function (k, t, puesta) {
        return { t: t, v: k, on: v === k, puesta: puesta, k: "l-" + k };
      };
      return { lleno: true, d:
        '<div style="display:flex;gap:10px;align-items:center"><div style="flex:1;min-width:0">' +
          P.seg([["out", "Gasto"], ["in", "Ingreso"], ["transfer", "Traspaso"]], d.kind, "ap-tipo", "tipo", "seg--x") +
          '</div>' + P.red("close", "Cerrar", "volver") + '</div>' +
        '<div class="lleno__m">' + P.tecleada(A.textoImporte(d.amount), "€", 84, !d.amount) +
          '<p class="bajo" data-c>' + esc((p.banco && d.note ? d.note + ", " + A.diaEnFrase(d.date) + ". " : "") + (A.teclas() && !d.amount ? "Escribe el importe con el teclado" : seQueda(d))) + '</p></div>' +
        '<div class="apunta__zona">' + zona + '</div>' +
        '<div class="apunta__datos">' + P.fichas([
          linea("cta", S.nombreCuenta(d.accountId)),
          linea("dia", A.diaDicho(d.date)),
          linea("nota", d.note ? "Nota puesta" : "Nota", !!d.note),
          tras || !preguntaElMes(d) ? null
            : linea("mes", "Para " + S.nombreCiclo(d.ciclo || S.ciclo(d.date)), !!d.ciclo),
          linea("rep", d.repite ? REPITE.find(function (r) { return r[0] === d.repite; })[1] : "Repetir", !!d.repite)
        ].filter(Boolean), "ap-ver", "ficha--linea") +
          P.fichas([{ t: "Más", k: "l-mas" }], "ap-mas", "ficha--linea") + '</div>' +
        '<div style="margin-top:8px">' + P.teclas("ap-tecla") + '</div>' +
        '<div style="margin-top:12px">' +
          P.cta({ out: "Guardar gasto", "in": "Guardar ingreso", transfer: "Hacer traspaso" }[d.kind],
                "ap-guarda", "", { apagado: !valido(d) }) + '</div>' };
    }
  });

  /* ============================================================
     Guardar
     ============================================================ */

  function guarda(d) {
    if (!valido(d)) return;
    var puestos = [], rec = null, v = A.valorImporte(d.amount), banco = A.actual().p.banco;
    if (d.kind === "in" && d.reparto) {
      S.cuentasVivas().forEach(function (a) {
        var x = A.valorImporte(d.trozos[a.id]);
        if (!(x > 0)) return;
        var o = datos(d);
        o.amount = x; o.accountId = a.id;
        /* La foto va solo en el primero: repetirla ocuparía para nada. */
        if (puestos.length) o.attachments = [];
        puestos.push(S.addTx(o));
      });
    } else {
      var o = datos(d);
      puestos.push(S.addTx(o));
      if (d.repite) rec = programar(d, o);
    }
    /* Viene de un aviso del banco: se queda con su id, para que ese aviso
       no se pueda apuntar otra vez, y sale de la lista de espera. */
    if (banco && puestos.length) {
      puestos[0].id = banco.id;
      if (S.save()) A.bancoHecho(banco.id);
    }
    var aviso = A.vigilarLimites();
    U.haptic("success");
    A.vuelve();
    U.toast(aviso || ((d.kind === "in" ? "Ingreso" : d.kind === "transfer" ? "Traspaso" : "Gasto") +
        " de " + S.money(v) + (rec ? ", y se repetirá" : "")), {
      actionLabel: "Deshacer",
      onAction: function () {
        puestos.forEach(function (t) { S.deleteTx(t.id); });
        if (rec) { S.deleteRecurring(rec.id); A.sincronizarAvisos(); }
        if (banco) A.bancoDevuelve(banco);
        A.vigilarLimites();
        A.repinta();
      }
    });
  }

  /* El programado nace de lo que se acaba de apuntar, así que la primera
     vez que toca es la siguiente: si no, saldría dos veces. */
  function programar(d, o) {
    var f = S.parseYmd(d.date), semana = d.repite === "semana", cada = d.repite === "ano" ? 12 : 1;
    var r = S.addRecurring({ kind: d.kind, note: o.note, amount: o.amount, categoryId: d.categoryId,
      accountId: d.accountId, toAccountId: o.toAccountId, freq: semana ? "semanal" : "mensual",
      cada: cada, weekdays: [S.dowMon(f)], day: f.getDate(), hora: S.ajuste("hora") });
    if (semana) f.setDate(f.getDate() + 7);
    else {
      var k = S.addMonths(d.date.slice(0, 7), cada);
      f = new Date(+k.slice(0, 4), +k.slice(5) - 1, Math.min(f.getDate(), S.daysInMonth(k)));
    }
    var dia = r.day;
    S.empezarEn(r, S.ymd(f));
    if (!semana) S.updateRecurring(r.id, { day: dia });
    A.sincronizarAvisos();
    return r;
  }

  /* ============================================================ */

  function wire() {
    var e = function () { return A.actual().e; }, d = function () { return e().d; };
    var pon = function (o) { Object.keys(o).forEach(function (k) { d()[k] = o[k]; }); };
    var y = function (o) { pon(o); U.haptic("light"); A.repinta(); };
    var cierra = function (o) { pon(o); U.haptic("light"); A.cambia({ ver: null, abierto: null }); };

    A.accion("ap-tecla", function (k) { y({ amount: A.teclaImporte(d().amount, k) }); });
    A.accion("ap-tipo", function (k) {
      if (d().kind === k) return;
      e().ver = null;
      y({ kind: k, categoryId: primera(k), apartadoId: null, reparto: false });
    });
    A.accion("ap-ver", function (v) {
      U.haptic("light");
      A.cambia({ ver: !v || e().ver === v ? null : v });
      if (e().ver === "nota") { var c = $("#apNota"); if (c) c.focus(); }
    });
    A.accion("ap-mas", function () {
      e().abierto = null;
      A.hoja({ etiqueta: "Más cosas", viva: true, pinta: masHtml });
    });
    A.accion("ap-cat", function (id) { y({ categoryId: id, apartadoId: null }); });
    A.accion("ap-sub", function (id) {
      /* Volver a tocarla la suelta y se queda en su madre. */
      y({ categoryId: d().categoryId === id ? S.catById(id).parentId : id, apartadoId: null });
    });
    A.accion("ap-cta", function (id) {
      cierra({ accountId: id, apartadoId: null,
               toAccountId: d().toAccountId === id ? segundaCuenta(id) : d().toAccountId });
    });
    A.accion("ap-cta2", function (id) { y({ toAccountId: id }); });
    A.accion("ap-dia", function (f) { cambiaDia(f); });
    A.accion("ap-mes", function (k) { cierra({ ciclo: k === S.ciclo(d().date) ? "" : k }); });
    A.accion("ap-repite", function (v) { cierra({ repite: v || "" }); });
    A.entrada("ap-nota", function (v) { d().note = v; });
    A.accion("ap-guarda", function () { guarda(d()); });

    A.accion("ap-reparto", function () {
      var t = {};
      t[d().accountId] = d().amount;
      y({ reparto: !d().reparto, trozos: t });
    });
    A.accion("ap-trozo", function (id) {
      A.pideImporte({ titulo: S.nombreCuenta(id), valor: d().trozos[id] || "" }, function (t) {
        d().trozos[id] = t;
        A.repinta();
      });
    });
    A.accion("ap-iguales", function () {
      var l = S.cuentasVivas(), v = A.valorImporte(d().amount), t = {};
      var parte = Math.floor(v / l.length * 100) / 100;
      l.forEach(function (a, i) {
        t[a.id] = A.importeDesde(i === l.length - 1 ? v - parte * (l.length - 1) : parte);
      });
      y({ trozos: t });
    });

    /* ---------- los campos, aquí y en la ficha ---------- */

    function cambiaDia(f) {
      var x = d();
      if (x.ciclo === cicloPropuesto(x.date) && A.actual().id === "apuntar") x.ciclo = cicloPropuesto(f);
      else if (x.ciclo === S.ciclo(f)) x.ciclo = "";
      cierra({ date: f });
    }
    A.accion("d-dia", function () {
      A.pideDia({ valor: d().date, max: S.ymd(new Date()) > d().date ? S.ymd(new Date()) : d().date }, cambiaDia);
    });
    A.accion("d-hora", function () {
      A.pideHora({ valor: d().time || ahora(), titulo: "¿A qué hora fue?" }, function (h) { d().time = h; A.repinta(); });
    });
    A.accion("d-cat", function (id) { cierra({ categoryId: id, apartadoId: d().apartadoId === "" ? "" : null }); });
    A.accion("d-sub", function (id) {
      cierra({ categoryId: d().categoryId === id ? S.catById(id).parentId : id });
    });
    A.accion("d-cta", function (id) { cierra({ accountId: id, apartadoId: null }); });
    A.accion("d-cta2", function (id) { cierra({ toAccountId: id }); });
    A.accion("d-mes", function (k) { cierra({ ciclo: k === S.ciclo(d().date) ? "" : k }); });
    A.accion("d-ap", function (id) { cierra({ apartadoId: id || "" }); });
    A.accion("d-tag", function (id) {
      var l = d().tags, i = l.indexOf(id);
      if (i >= 0) l.splice(i, 1); else l.push(id);
      U.haptic("light");
      A.repinta();
    });
    A.accion("d-tag-nueva", function () {
      A.pideTexto({ titulo: "Nueva etiqueta", marca: "Ej. vacaciones", max: 24 }, function (t) {
        var g = S.addTag(t);
        if (g && d().tags.indexOf(g.id) < 0) d().tags.push(g.id);
        A.repinta();
      });
    });
    A.accion("d-cat-nueva", function () {
      A.pideTexto({ titulo: d().kind === "in" ? "Nueva categoría de ingreso" : "Nueva categoría de gasto",
                    marca: "Ej. mascotas", max: 24 }, function (t) {
        var c = S.addCategory({ name: t, kind: d().kind, color: S.state.categories.length * 5 % S.CAT_COLORS + 1 });
        cierra({ categoryId: c.id, apartadoId: null });
      });
    });
    A.accion("d-sub-nueva", function () {
      var c = S.catById(d().categoryId), m = c.parentId ? S.catById(c.parentId) : c;
      A.pideTexto({ titulo: "Nueva dentro de " + m.name, max: 24 }, function (t) {
        var n = S.addCategory({ name: t, kind: d().kind, parentId: m.id });
        cierra({ categoryId: n.id });
      });
    });

    /* El + de la barra. Desde una cuenta, apunta en esa cuenta. */
    A.accion("apuntar", function (v, n) {
      var h = A.actual(), k = /^(in|out|transfer)$/.test(v || "") ? v : "out";
      A.abre("apuntar", { kind: k, accountId: h.id === "cuenta" ? S.cuentaDelPanel() : undefined }, n);
    });
    A.accion("d-foto", function () { $("#fotoArchivo").click(); });
    $("#fotoArchivo").addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0], x = d();
      ev.target.value = "";
      if (!f || !x) return;
      window.Attach.put(f).then(function (rec) {
        x.fotos = (x.fotos || []).concat([rec]);
        x.attachments = x.attachments.concat([rec.id]);
        U.haptic("success");
        A.repinta();
      }, function (err) { U.toast(err && err.message ? err.message : "No he podido añadir la foto", { duration: 4500 }); });
    });
    /* Del disco se va en la limpieza del arranque: si se sale sin guardar,
       la foto de antes sigue donde estaba. */
    A.accion("d-foto-quita", function (id) {
      pon({ fotos: d().fotos.filter(function (x) { return x.id !== id; }),
            attachments: d().attachments.filter(function (x) { return x !== id; }) });
      A.repinta();
    });
    A.accion("d-foto-ve", function (id) {
      var f = d().fotos.find(function (x) { return x.id === id; });
      if (f) A.verFoto(f.dataUrl);
    });

    document.addEventListener("keydown", function (ev) {
      var h = A.actual();
      if (!h || h.id !== "apuntar" || A.hayHoja() || ev.ctrlKey || ev.metaKey) return;
      if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || "")) return;
      var k = /^[0-9]$/.test(ev.key) ? ev.key : ev.key === "," || ev.key === "." ? ","
            : ev.key === "Backspace" ? "del" : null;
      if (k) y({ amount: A.teclaImporte(d().amount, k) });
      else if (ev.key === "Enter" && document.activeElement.tagName !== "BUTTON") guarda(d());
    });
  }

  /* ============================================================
     Los límites, avisando

     Después de guardar se mira si alguno ha cambiado de escalón. Se dice
     una vez, al cruzarlo, y no en cada gasto de después.
     ============================================================ */

  var niveles = null;
  function vigilarLimites() {
    var ahora = {}, dice = "";
    S.estadoDeLimites(S.cicloEnCurso()).forEach(function (l) {
      ahora[l.id] = l.nivel;
      var antes = niveles && niveles[l.id];
      if (!niveles || antes === l.nivel) return;
      if (l.nivel === "pasado" && S.ajuste("avisoPasado")) {
        dice = "Te has pasado " + A.justo(-l.queda) + " en " + l.name;
      } else if (l.nivel === "cerca" && antes !== "pasado" && !dice && S.ajuste("avisoCerca")) {
        dice = l.name + ": quedan " + A.justo(l.queda);
      }
    });
    niveles = ahora;
    return dice;
  }

  /* --- lo que usan otros archivos --- */
  A.openAdd = openAdd;
  A.camposDeMovimiento = campos;
  A.datosDeMovimiento = datos;
  A.fotosHtml = fotosHtml;
  A.cargarFotos = cargarFotos;
  A.vigilarLimites = vigilarLimites;
  A.opsCuenta = opsCuenta;
  A.categoriasPorUso = madres;

  A.wire(wire);
})();
