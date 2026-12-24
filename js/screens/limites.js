/* ============================================================
   split — pantallas: Límites y uno por dentro
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, P = A.P, esc = A.esc;

  function junta(l) { return l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1]; }

  /* «Solo Gasolina y Taller, en Corriente». */
  function sobreQue(d) {
    var n = (d.categoryIds || []).map(function (id) { return S.catExacta(id); }).filter(Boolean)
      .map(function (c) { return c.name; });
    if (n.length > 3) n = n.slice(0, 2).concat([(n.length - 2) + " más"]);
    var t = d.ambito === "todas" || !n.length ? "Todos los gastos"
          : (d.ambito === "solo" ? "Solo " : "Todo menos ") + junta(n);
    var c = (d.accountIds || []).map(S.nombreCuenta);
    return t + (c.length ? ", en " + junta(c) : "");
  }

  function tarjeta(l) {
    var mal = l.nivel === "pasado";
    var n = mal ? A.justo(-l.queda) + " de más" : "Quedan " + A.justo(l.queda);
    return '<button type="button" class="panel cristal ancho" data-a="limite" data-v="' + esc(l.id) + '" ' +
        'data-k="' + esc(l.id) + '" data-pliega style="padding:15px 20px;border-radius:34px;display:flex;align-items:center;gap:18px">' +
      P.aro(l.pct, l.nivel, Math.round(l.ratio * 100) + " %") +
      '<span class="fila__x"><span class="fila__t">' + esc(l.name) + '</span>' +
        '<span class="azulejo__n" data-c style="display:block;margin:0;line-height:1.2;font-size:min(30px,calc((min(100vw,620px) - 182px) / (' + n.length + ' * 0.56) / var(--zoom, 1)))' +
          (mal ? ";color:var(--rojo)" : "") + '">' + esc(n) + '</span>' +
        '<span class="fila__s fila__s--larga">' + esc(A.justo(l.gastado) + " de " + A.justo(l.limite) + ", " + l.periodo) + '</span>' +
        '<span class="fila__s fila__s--larga">' + esc(sobreQue(l)) + '</span></span></button>';
  }

  A.pagina("limites", {
    raiz: true, barra: true, ancha: true, titulo: "Límites",
    pinta: function () {
      var l = S.estadoDeLimites(S.cicloEnCurso());
      return P.cabRaiz("Límites", P.red("plus", "Nuevo límite", "limite-nuevo")) +
        (l.length ? '<div class="losas">' + l.map(tarjeta).join("") + '</div>'
          : '<div style="margin-top:12px">' + P.nada("lim", "Ponte un límite",
              "Cuánto y en qué. Te aviso al 85 % y si te pasas, pero nunca bloquea nada.",
              P.enlace("Crear el primero", "limite-nuevo")) + '</div>');
    }
  });

  A.pagina("limite", {
    titulo: "Límite",
    nace: function (p) {
      var l = p.id && S.limitePorId(p.id), e = l && S.estadoDeLimite(l);
      return { abierto: null, d: l
        ? { name: l.name, importe: A.importeDesde(l.importe), ambito: l.ambito, categoryIds: l.categoryIds.slice(),
            unidad: e.unidad, cada: e.cada, accountIds: e.accountIds }
        : { name: "", importe: "", ambito: "", categoryIds: [], unidad: "", cada: 1, accountIds: p.cuenta ? [p.cuenta] : [] } };
    },
    pinta: function (p, e) {
      var d = e.d;
      if (p.id && !S.limitePorId(p.id)) return null;
      var marcada = function (c) {
        return d.categoryIds.indexOf(c.id) >= 0 || (c.parentId && d.categoryIds.indexOf(c.parentId) >= 0);
      };
      /* Las madres y, detrás de cada una que tenga, las de dentro. */
      var cats = [];
      S.categoriasMadre("out").forEach(function (c) {
        if (c.sistema) return;
        cats.push(c);
        cats = cats.concat(S.hijasDe(c.id));
      });
      var per = d.unidad && S.textoPeriodoLimite(d);
      return { d:
        P.cab(p.id ? "Límite" : "Nuevo límite", p.id ? P.enlace("Borrar", "li-borra", p.id, "enlace--malo") : "") +
        P.panel('<div class="campos-2">' + P.campo({ l: "Nombre", v: d.name, i: "li-nombre", max: 28, marca: "Ej. gastos del mes" }) +
          P.campoImporte("Tope, €", d.importe, "li-importe") + '</div>', "panel--campo") +
        P.cada(d.cada, d.unidad) +
        P.h2("Qué gastos cuentan") +
        P.seg([["todas", "Todos"], ["solo", "Solo estos"], ["salvo", "Menos estos"]], d.ambito, "li-ambito", "amb", "seg--0") +
        (!d.ambito || d.ambito === "todas" ? "" :
          '<div data-k="cats" data-nace="abre" data-pliega><div class="fichas" style="padding-top:12px">' +
            P.fichas(cats.map(function (c) {
              return { t: c.name, v: c.id, on: marcada(c), k: c.id };
            }), "li-cat") + '</div></div>') +
        (!d.ambito || !d.unidad ? "" : '<p class="nota" data-k="frase" data-c>' + esc(sobreQue(d) + ". Vuelve a cero " + per + ".") + '</p>') +
        P.panel(P.desplegables([{ k: "cta", l: "Cuentas", a: "li-cta",
          v: d.accountIds.length ? junta(d.accountIds.map(S.nombreCuenta)) : "Todas",
          ops: [{ t: "Todas", v: "", on: !d.accountIds.length }].concat(S.cuentasVivas().map(function (a) {
            return { t: a.name, v: a.id, on: d.accountIds.indexOf(a.id) >= 0 };
          })) }], e.abierto), "", "ctas"),
        pie: P.falta(faltan(d)) + P.cta("Guardar límite", "li-guarda", "", { apagado: !vale(d) }) };
    }
  });

  function faltan(d) {
    return [!d.name.trim() && "el nombre", !(A.valorImporte(d.importe) > 0) && "el tope", !d.unidad && "cada cuánto",
      !d.ambito ? "qué gastos cuentan" : d.ambito === "solo" && !d.categoryIds.length && "elegir alguna categoría"].filter(Boolean);
  }
  function vale(d) { return !faltan(d).length; }

  function wire() {
    var d = function () { return A.actual().e.d; };
    var y = function (o) { Object.keys(o).forEach(function (k) { d()[k] = o[k]; }); U.haptic("light"); A.repinta(); };
    A.accion("limite", function (id, n) { A.abre("limite", { id: id }, n); });
    A.accion("limite-nuevo", function (v, n) { A.abre("limite", {}, n); });
    A.entrada("li-nombre", function (v) { var a = !d().name.trim(); d().name = v; if (a !== !v.trim()) A.repinta(); });
    A.accion("li-importe", function () {
      A.pideImporte({ titulo: "Tope", valor: d().importe }, function (t) { d().importe = t; A.repinta(); });
    });
    A.accion("li-ambito", function (v) { y({ ambito: v }); });
    A.accion("li-cat", function (id) {
      var l = d().categoryIds.slice(), c = S.catById(id), i = l.indexOf(id);
      if (i >= 0) l.splice(i, 1);
      else if (c.parentId && l.indexOf(c.parentId) >= 0) {
        /* La madre las traía a todas: quitar una deja a las demás. */
        l.splice(l.indexOf(c.parentId), 1);
        S.hijasDe(c.parentId).forEach(function (h) { if (h.id !== id) l.push(h.id); });
      } else {
        l = l.filter(function (x) { return S.catById(x).parentId !== id; });
        l.push(id);
      }
      y({ categoryIds: l });
    });
    A.accion("li-cta", function (id) {
      var l = d().accountIds.slice(), i = l.indexOf(id);
      if (!id) l = []; else if (i >= 0) l.splice(i, 1); else l.push(id);
      y({ accountIds: l.length === S.cuentasVivas().length ? [] : l });
    });
    A.accion("li-guarda", function () {
      var x = d(), id = A.actual().p.id;
      if (!vale(x)) return;
      var o = { name: x.name, importe: A.valorImporte(x.importe), ambito: x.ambito, categoryIds: x.categoryIds,
                unidad: x.unidad, cada: x.cada, accountIds: x.accountIds };
      if (id) S.updateLimite(id, o); else S.addLimite(o);
      A.vigilarLimites();
      U.haptic("success");
      A.vuelve();
      U.toast(id ? "Guardado" : x.name.trim() + ", creado");
    });
    A.accion("li-borra", function (id) {
      var i = S.state.limites.findIndex(function (l) { return l.id === id; }), l = S.state.limites[i];
      S.deleteLimite(id);
      A.vuelve();
      U.toast(l.name + ", borrado", { actionLabel: "Deshacer", onAction: function () {
        S.state.limites.splice(i, 0, l); S.save(); A.repinta();
      } });
    });
  }

  A.wire(wire);
})();
