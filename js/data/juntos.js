/* ============================================================
   split — cuentas compartidas: lo que es de la cuenta y no es un movimiento

   Las categorías que se usan en ella, sus programados, lo que espera
   respuesta, sus límites, sus apartados, y cómo se llama. Todo eso es de
   todos los que estén: lo cambia cualquiera y les cambia a todos.

   Aquí cada cosa se guarda como siempre. Lo que viaja es una ficha con sus
   datos, y se junta campo a campo: si uno le cambia el importe al alquiler
   y otro el día, valen los dos cambios. Para saber qué ha cambiado cada uno
   se recuerda cómo estaba la ficha la última vez que se vio en la nube.

   Se quedan fuera, porque tocan algo que los demás no ven: los traspasos
   programados y los límites que miran más de una cuenta.

   Un turno de un programado compartido lleva un nombre que sale del
   programado y de la fecha. Así, si dos móviles apuntan el mismo alquiler,
   es el mismo movimiento y no dos.
   ============================================================ */

(function () {
  "use strict";

  var D = window.Datos, C = D.Compartir;

  function texto(v) { return JSON.stringify(v === undefined ? null : v); }
  function lista(q) {
    var s = D.state;
    return (q === "pro" ? s.recurring : q === "lim" ? s.limites : q === "apa" ? s.apartados : q === "pen" ? s.pendientes : null) || [];
  }

  /* ---------- qué campos viajan, y de qué clase son ---------- */

  var CAMPOS = {
    cat: { name: "t", icon: "t", color: "c" },
    cta: { name: "t", icon: "t", color: "c", type: "t", limite: "n" },
    apa: { name: "t", emoji: "t", icon: "t", color: "c", porCiclo: "n" },
    lim: { name: "t", emoji: "t", icon: "t", color: "c", importe: "n", ambito: "e", unidad: "e", cada: "n", ancla: "d" },
    pro: { kind: "e", note: "t", amount: "n", day: "n", freq: "e", cada: "n", weekdays: "s", pagas: "n", adelantado: "b", confirmar: "b",
           importeAbierto: "b", tarifa: "n", hora: "h", avisar: "b", antes: "n", cuotas: "n", pagadas: "n", active: "b",
           lastPosted: "m", lastDate: "d", ancla: "d" },
    pen: { kind: "e", amount: "n", date: "d", time: "h", note: "t", memo: "t", tarifa: "n", ciclo: "m", aplazadoHasta: "d" }
  };
  var ORDEN = ["cat", "cta", "apa", "lim", "pro", "pen"];

  /* Lo que llega lo ha escrito otro móvil: solo pasa lo que tiene sentido. */
  function limpia(clase, v) {
    if (v === undefined || v === null) return undefined;
    if (clase === "t") return String(v).slice(0, 200);
    if (clase === "b") return !!v;
    if (clase === "c") return D.normalizeColor(v);
    if (clase === "n") return isFinite(+v) && +v >= 0 && +v < 1e10 ? Math.round(+v * 100) / 100 : undefined;
    if (clase === "h") return D.normalizeTime(v);
    if (clase === "s") return Array.isArray(v) ? v.map(Number).filter(function (n) { return n >= 0 && n <= 6 && n % 1 === 0; }) : undefined;
    return (clase === "d" ? /^\d{4}-\d{2}-\d{2}$/ : clase === "m" ? /^\d{4}-\d{2}$/ : /^[a-z]{1,12}$/).test(v) ? v : undefined;
  }

  /* ---------- el nombre de cada cosa ----------
     Dentro de un móvil basta con «rec-alquiler». Entre varios, no: tú mismo
     puedes crear uno en el móvil y otro en el ordenador. Lo de una cuenta
     compartida lleva detrás algo que no se repite, y ese es su nombre en
     todas partes. */

  var DONDE = { pro: "recurring", lim: "limites", apa: "apartados", pen: "pendientes" };

  function unico(x) { return x.id.indexOf("~") > 0; }
  function idFuera(q, id) { return q === "pen" ? "p-" + id : id; }
  function idCat(k) { return "cat-" + C.huella(k); }
  function esSuya(q, x, a) {
    if (q === "lim") return Array.isArray(x.accountIds) && x.accountIds.length === 1 && x.accountIds[0] === a.id;
    return x.accountId === a.id && x.kind !== "transfer";
  }
  function aqui(q, fuera, a) {
    return lista(q).find(function (x) { return idFuera(q, x.id) === fuera && esSuya(q, x, a); }) || null;
  }

  /* Le cambia el nombre, aquí y en lo que habla de él. */
  function llama(q, x, id) {
    var era = x.id;
    x.id = id;
    if (q === "pro" || q === "apa") D.state.transactions.concat(lista("pen")).forEach(function (t) {
      if (q === "pro" && t.fromRecurring === era) t.fromRecurring = id;
      if (q === "apa" && t.apartadoId === era) t.apartadoId = id;
    });
  }
  function azar() { return (Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 9)); }
  function nombra(q, x) {
    if (q === "pen" || unico(x)) return x;
    llama(q, x, x.id.slice(0, 40) + "~" + azar());
    return x;
  }
  /* Todo lo que cuelgue de la cuenta. Dice si ha tocado algo. */
  function nombraTodo(a) {
    var n = 0;
    ["pro", "lim", "apa"].forEach(function (q) {
      lista(q).forEach(function (x) { if (esSuya(q, x, a) && !unico(x)) { nombra(q, x); n++; } });
    });
    return n;
  }

  function ficha(cid) {
    var f = C.ficha(cid);
    if (!f.cosas) f.cosas = {};
    if (!f.cosasFuera) f.cosasFuera = [];
    return f;
  }
  function sabida(f, id) { return f.cosas[id] && f.cosas[id] !== "x" ? JSON.parse(f.cosas[id]) : null; }

  /* ---------- las categorías, por su clave ---------- */

  function clave(f, id, kind) { return C.catASubir(f, id, kind).k; }
  function claves(f, ids) {
    return (ids || []).filter(function (id) { return D.catExacta(id); }).map(function (id) { return clave(f, id, D.catExacta(id).kind); }).sort();
  }
  function tipoDe(k) { return String(k).slice(0, 3) === "in:" ? "in" : "out"; }
  function deClave(f, k) {
    if (!k) return null;
    if (/:ajuste$/.test(k)) return C.catABajar(f, { k: k }, tipoDe(k));
    var c = D.catExacta(f.cats[k]);
    if (c) return c.id;
    var s = sabida(f, idCat(k));
    return s ? C.catABajar(f, { k: k, n: s.name, i: s.icon, c: s.color, m: s.m ? { k: s.m, n: (sabida(f, idCat(s.m)) || {}).name } : null }, tipoDe(k)) : null;
  }

  /* ============================================================
     De aquí a la ficha, y de la ficha a aquí
     ============================================================ */

  /* Si solo se comparte desde hoy, los demás no ven lo que ya salió de un
     apartado: les llega descontado. */
  function gastadoAntes(ap, a) {
    var n = 0;
    if (a.compartidaDesde) D.state.transactions.forEach(function (t) {
      if (t.kind === "out" && t.apartadoId === ap.id && C.antiguo(t, a)) n += t.amount;
    });
    return Math.round(n * 100) / 100;
  }
  function unAporte(x) {
    var v = Math.round((+x.importe || 0) * 100) / 100;
    if (!v || !/^\d{4}-\d{2}$/.test(x.ciclo || "")) return null;
    return { ciclo: x.ciclo, importe: v, auto: !!x.auto };
  }

  function aFicha(q, x, a, f) {
    var o = {};
    Object.keys(CAMPOS[q]).forEach(function (k) {
      var v = limpia(CAMPOS[q][k], k === "weekdays" ? D.diasDe(x) : q === "cat" && k === "icon" ? D.catIcon(x) : x[k]);
      if (v !== undefined) o[k] = v;
    });
    if (q === "pro" || q === "pen") o.c = clave(f, x.categoryId, x.kind);
    if (q === "pen" && x.fromRecurring) o.r = x.fromRecurring;
    if (q === "lim" || q === "apa") o.cs = claves(f, x.categoryIds);
    if (q === "apa") {
      o.aportes = (x.aportes || []).map(unAporte).filter(Boolean);
      var antes = gastadoAntes(x, a);
      if (antes) o.aportes.unshift({ ciclo: "0000-00", importe: -antes, auto: false });
    }
    return o;
  }

  function deFicha(q, x, o, a, f) {
    Object.keys(CAMPOS[q]).forEach(function (k) {
      var v = limpia(CAMPOS[q][k], o[k]);
      if (v !== undefined) x[k] = v; else delete x[k];
    });
    if (q === "pro" || q === "pen") {
      x.kind = o.kind === "in" ? "in" : "out";
      x.accountId = a.id;
      x.toAccountId = null;
      x.categoryId = deClave(f, o.c) || (x.kind === "in" ? "ingreso" : "otros");
      x.note = x.note || "Programado";
      x.amount = x.amount || 0;
    }
    if (q === "pen") {
      x.tags = x.tags || []; x.attachments = x.attachments || []; x.memo = x.memo || ""; x.createdAt = x.createdAt || Date.now();
      if (o.r) x.fromRecurring = String(o.r).slice(0, 80);
    }
    if (q === "lim" || q === "apa") {
      x.name = x.name || (q === "lim" ? "Límite" : "Apartado");
      x.categoryIds = (Array.isArray(o.cs) ? o.cs : []).map(function (k) { return deClave(f, k); }).filter(Boolean);
    }
    if (q === "lim") { x.accountIds = [a.id]; x.importe = x.importe || 0; x.ambito = x.ambito || "todas"; }
    if (q === "apa") {
      x.accountId = a.id;
      x.porCiclo = x.porCiclo || 0;
      x.aportes = (Array.isArray(o.aportes) ? o.aportes : []).map(unAporte)
        .filter(function (y) { return y && !(a.compartidaDesde && y.ciclo === "0000-00"); });
    }
  }

  /* ============================================================
     Juntar
     ============================================================ */

  /* Los apuntes de un apartado se suman: si los dos han metido dinero,
     están los dos. El relleno de cada mes es uno, lo ponga quien lo ponga. */
  function juntaAportes(l, m) {
    var hay = {}, van = {}, meses = {}, out = [];
    l.forEach(function (x) { var k = texto(x); hay[k] = (hay[k] || 0) + 1; });
    m.forEach(function (x) { var k = texto(x); van[k] = (van[k] || 0) + 1; if (van[k] > (hay[k] || 0)) l = l.concat([x]); });
    l.forEach(function (x) {
      if (x.auto) { if (meses[x.ciclo]) return; meses[x.ciclo] = 1; }
      out.push(x);
    });
    return out.sort(function (x, y) { return x.ciclo < y.ciclo ? -1 : x.ciclo > y.ciclo ? 1 : 0; });
  }

  /* Lo que solo ha cambiado uno, como lo ha dejado. Lo que han cambiado los
     dos: la cuenta de por dónde va un programado, lo más adelantado, y en lo
     demás lo mío, que es lo último en llegar. Sin saber cómo estaba, la nube. */
  function junta(base, mio, suyo) {
    if (!suyo) return mio;
    if (!mio) return suyo;
    var o = {}, k = {};
    [mio, suyo].forEach(function (x) { Object.keys(x).forEach(function (n) { k[n] = 1; }); });
    Object.keys(k).forEach(function (n) {
      var m = texto(mio[n]), s = texto(suyo[n]), b = base ? texto(base[n]) : m, v;
      if (m === s || m === b) v = suyo[n];
      else if (s === b) v = mio[n];
      else if (n === "aportes") v = juntaAportes(suyo[n] || [], mio[n] || []);
      else if (n === "lastPosted" || n === "lastDate" || n === "pagadas") v = !suyo[n] || mio[n] > suyo[n] ? mio[n] : suyo[n];
      else v = mio[n];
      if (v !== undefined) o[n] = v;
    });
    return o;
  }

  /* Deja en el móvil lo que resulte y se apunta cómo está en la nube. */
  function coloca(q, id, suyo, base, a, f) {
    var x, mio;
    if (q === "cat") {
      if (typeof suyo.k !== "string" || idCat(suyo.k) !== id) return 0;
      var nueva = !D.catExacta(f.cats[suyo.k]), antes = f.cosas[id];
      if (nueva && antes && antes !== "x") return 0;     /* la borraste: no vuelve sola */
      f.cosas[id] = texto(suyo);
      x = D.catExacta(deClave(f, suyo.k));
      if (!x) { if (antes) f.cosas[id] = antes; else delete f.cosas[id]; return 0; }
    } else if (q === "cta") x = a;
    else x = aqui(q, id, a);

    if (x) mio = q === "cat" ? deCategoria(x, suyo.k, f) : aFicha(q, x, a, f);
    var o = junta(base, mio, suyo), cambia = !mio || texto(orden(o)) !== texto(orden(mio));
    if (cambia) {
      if (q === "cat") {
        /* Primero la madre: al entrar en ella coge su cara. */
        if ((o.m || "") !== (mio.m || "")) D.updateCategory(x.id, { parentId: deClave(f, o.m) });
        D.updateCategory(x.id, { name: limpia("t", o.name), icon: limpia("t", o.icon), color: o.color });
      } else {
        if (!x) {
          x = { id: q === "pen" ? id.slice(2) : id };
          if (lista(q).some(function (y) { return y.id === x.id; })) return 0;
          if (q === "pen" && D.state.transactions.some(function (t) { return t.id === x.id; })) return 0;
          var donde = DONDE[q];
          if (!Array.isArray(D.state[donde])) D.state[donde] = [];
          D.state[donde].push(x);
        }
        if (q === "cta") {
          ["name", "icon", "type", "limite"].forEach(function (k) {
            var v = limpia(CAMPOS.cta[k], o[k]);
            if (v) a[k] = v; else if (k === "limite") delete a[k];
          });
          if (o.color) a.color = D.normalizeColor(o.color);
        } else deFicha(q, x, o, a, f);
      }
    }
    /* Lo que aquí no se ha podido poner igual no es un cambio mío. Lo que he
       cambiado yo y no ha subido, sí. */
    var ahora = q === "cat" ? deCategoria(x, suyo.k, f) : aFicha(q, x, a, f), b = {};
    Object.keys(Object.assign({}, suyo, ahora)).forEach(function (n) {
      var v = texto(o[n]) === texto(suyo[n]) ? ahora[n] : suyo[n];
      if (v !== undefined) b[n] = v;
    });
    f.cosas[id] = texto(orden(b));
    return cambia ? 1 : 0;
  }
  function orden(o) { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = o[k]; }); return r; }
  function deCategoria(c, k, f) {
    var o = aFicha("cat", c, null, f), m = c.parentId ? D.catExacta(c.parentId) : null;
    o.k = k;
    if (m) o.m = clave(f, m.id, m.kind);
    return o;
  }

  function quitaDeAqui(q, id, a) {
    var x = q === "cat" || q === "cta" ? null : aqui(q, id, a);
    if (!x) return 0;
    if (q === "apa") D.state.transactions.forEach(function (t) { if (t.apartadoId === x.id) delete t.apartadoId; });
    var donde = DONDE[q];
    D.state[donde] = D.state[donde].filter(function (y) { return y !== x; });
    return 1;
  }

  /* ============================================================
     Lo que falta por subir
     ============================================================ */

  /* Va después de porSubir: los movimientos dicen qué categorías se usan. */
  function porSubirCosas(cid) {
    C.atento();
    var a = C.local(cid), f = ficha(cid);
    if (!a || !f.cosasListo) return null;
    if (nombraTodo(a)) D.save();
    var pon = [], quita = [], hay = {}, otra = {};
    var mira = function (q, id, o) {
      o = orden(o); hay[id] = 1;
      if (f.cosas[id] !== texto(o)) pon.push({ id: id, q: q, o: o, base: sabida(f, id) });
    };
    mira("cta", "cta", aFicha("cta", a, a, f));
    ["apa", "lim", "pro", "pen"].forEach(function (q) {
      lista(q).forEach(function (x) {
        var id = idFuera(q, x.id);
        if (esSuya(q, x, a)) mira(q, id, aFicha(q, x, a, f)); else otra[id] = 1;
      });
    });
    Object.keys(f.cats).forEach(function (k) {
      var c = D.catExacta(f.cats[k]);
      if (c && !c.sistema) mira("cat", idCat(k), deCategoria(c, k, f));
    });
    /* Una madre puede salir al mirar a su hija. */
    Object.keys(f.cats).forEach(function (k) {
      var c = D.catExacta(f.cats[k]);
      if (c && !c.sistema && !hay[idCat(k)]) mira("cat", idCat(k), deCategoria(c, k, f));
    });
    Object.keys(f.cosas).forEach(function (id) {
      if (f.cosas[id] === "x" || hay[id] || id === "cta" || id.slice(0, 4) === "cat-") return;
      /* Lo que esperaba respuesta y ya no está es que se ha contestado. Lo
         demás, solo si lo borraste o te lo llevaste a otra cuenta. */
      if (id.slice(0, 2) === "p-" || otra[id] || f.cosasFuera.indexOf(id) >= 0) quita.push(id);
    });
    pon.sort(function (x, y) { return ORDEN.indexOf(x.q) - ORDEN.indexOf(y.q); });
    return { pon: pon, quita: quita };
  }

  /* Qué se escribe, sabiendo lo que hay en la nube en ese momento. */
  function funde(x, doc) {
    var suyo = null;
    if (doc && !doc.borrado) { try { suyo = JSON.parse(doc.j); } catch (e) { suyo = null; } }
    return orden(junta(x.base, x.o, suyo));
  }

  function cosaSubida(cid, x, escrito) {
    var a = C.local(cid), f = ficha(cid), n = 0;
    if (!a) return 0;
    if (escrito) n = coloca(x.q, x.id, escrito, x.o, a, f);
    else { f.cosas[x.id] = "x"; f.cosasFuera = f.cosasFuera.filter(function (id) { return id !== x.id; }); }
    if (n) D.save();
    C.guardaLibro();
    return n;
  }

  /* ============================================================
     Lo que baja
     ============================================================ */

  /* l: [{ id, d: { q, j, borrado }, ts }] */
  function bajarCosas(cid, l) {
    C.atento();
    var a = C.local(cid), f = ficha(cid), n = 0;
    if (!a) return null;
    var va = [];
    l.forEach(function (x) {
      var d = x.d || {}, o = null;
      if (x.ts > (f.ultimoCosas || 0)) f.ultimoCosas = x.ts;
      if (!CAMPOS[d.q]) return;
      if (d.borrado) {
        n += quitaDeAqui(d.q, x.id, a);
        f.cosas[x.id] = "x";
        f.cosasFuera = f.cosasFuera.filter(function (id) { return id !== x.id; });
        return;
      }
      try { o = JSON.parse(d.j); } catch (e) { return; }
      if (o && typeof o === "object" && !Array.isArray(o)) va.push({ id: x.id, q: d.q, o: o });
    });
    /* Las madres antes que las hijas, y las categorías antes que nada. */
    va.sort(function (x, y) { return ORDEN.indexOf(x.q) - ORDEN.indexOf(y.q) || (x.o.m ? 1 : 0) - (y.o.m ? 1 : 0); });
    va.forEach(function (x) {
      /* Acabo de borrarla y aún no ha subido: que no vuelva por el camino. */
      if (f.cosasListo && f.cosasFuera.indexOf(x.id) >= 0 && !aqui(x.q, x.id, a)) return;
      if (f.cosasListo && x.q === "pen" && f.cosas[x.id] === texto(orden(x.o)) && !aqui("pen", x.id, a)) return;
      n += coloca(x.q, x.id, x.o, sabida(f, x.id), a, f);
    });
    if (n && !D.save()) return null;
    C.guardaLibro();
    return { cambios: n };
  }

  /* ============================================================
     El turno de un programado, igual en todos los móviles
     ============================================================ */

  D.idDeTurno = function (r, fecha, extra) {
    var a = D.cuentaPorId(r.accountId);
    if (!a || !a.compartida || r.kind === "transfer") return null;
    var dia = D.ymd(fecha);
    return "r" + C.huella(nombra("pro", r).id + "|" + (D.esDiario(r) || D.esSemanal(r) ? dia : dia.slice(0, 7)) + (extra ? "|extra" : ""));
  };

  /* ============================================================
     Enterarse de lo que se borra
     ============================================================ */

  function anota(q, x) {
    var ids = q === "lim" ? x.accountIds || [] : [x.accountId];
    ids.forEach(function (id) {
      var a = D.cuentaPorId(id);
      if (!a || !a.compartida || !esSuya(q, x, a)) return;
      var f = ficha(a.compartida), fuera = idFuera(q, x.id);
      if (f.cosasFuera.indexOf(fuera) < 0) f.cosasFuera.push(fuera);
      C.guardaLibro();
    });
  }
  [["deleteRecurring", "pro"], ["deleteLimite", "lim"], ["deleteApartado", "apa"]].forEach(function (p) {
    var antes = D[p[0]];
    D[p[0]] = function (id) {
      var x = lista(p[1]).find(function (y) { return y.id === id; });
      if (x) anota(p[1], x);
      return antes.apply(null, arguments);
    };
  });
  var vacia = D.vaciarLimites;
  D.vaciarLimites = function () { lista("lim").forEach(function (x) { anota("lim", x); }); return vacia.apply(null, arguments); };

  /* Lo que nace en una cuenta compartida nace con su nombre bueno. */
  [["addRecurring", "pro"], ["addLimite", "lim"], ["addApartado", "apa"]].forEach(function (p) {
    var antes = D[p[0]];
    D[p[0]] = function () {
      var x = antes.apply(null, arguments);
      if (x && C.compartidas().some(function (a) { return esSuya(p[1], x, a); })) { nombra(p[1], x); D.save(); }
      return x;
    };
  });
  var empieza = C.empezar;
  C.empezar = function (id) { var a = D.cuentaPorId(id); if (a) nombraTodo(a); return empieza.apply(null, arguments); };

  /* Al dejarla, lo que cuelga de ella se queda, con nombre nuevo: si algún
     día vuelves a entrar, lo que baje no se confunde con tu copia. */
  var suelta = C.soltar;
  C.soltar = function (cid) {
    var a = C.local(cid);
    if (a) ["pro", "lim", "apa"].forEach(function (q) {
      lista(q).forEach(function (x) { if (esSuya(q, x, a)) llama(q, x, x.id.replace(/[~_].*$/, "") + "_" + azar()); });
    });
    return suelta.apply(null, arguments);
  };

  /* --- lo que se lleva el espacio común --- */
  C.cosasListas = function (cid) { ficha(cid).cosasListo = true; C.guardaLibro(); };
  C.porSubirCosas = porSubirCosas;
  C.funde = funde;
  C.cosaSubida = cosaSubida;
  C.bajarCosas = bajarCosas;
  C.aqui = aqui;
})();
