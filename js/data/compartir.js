/* ============================================================
   split — cuentas compartidas: qué sube y qué baja

   Una cuenta compartida es una cuenta como las demás, guardada aquí como
   siempre, con una marca que dice con qué cuenta de la nube va. Este
   archivo no habla con nadie: compara lo que hay en el móvil con lo que se
   sabe de la nube y dice qué falta por subir, y al revés, mete en el móvil
   lo que baja. Quien lleva y trae es js/compartir.js.

   Tres reglas mandan sobre todo lo demás:

   - Nada se borra en la nube porque falte aquí. Solo si lo borras tú: un
     móvil que recupera una copia vieja, o que se vacía, no se lleva por
     delante lo que ha apuntado la otra persona.
   - Después de cambiar los datos enteros manda la nube, no el móvil.
   - Lo que es solo tuyo no sube: etiquetas, fotos, de qué otra cuenta viene
     un traspaso, y ninguna cuenta que no compartas.

   Aquí van la cuenta y sus movimientos. Lo demás que es de ella
   —categorías, programados, límites, apartados— va en js/data/juntos.js.

   En los datos deja tres marcas y solo cuando hacen falta: `compartida` y
   `compartidaDesde` en la cuenta, y `por`, `quien` y `tras` en los
   movimientos que ha puesto otra persona. Lo que se sabe de la nube vive
   aparte, en su propia clave, y se puede perder sin perder nada: se vuelve
   a preguntar.
   ============================================================ */

(function () {
  "use strict";

  var D = window.Datos;
  var CLAVE = "split.compartir";

  function cent(v) { return Math.round((+v || 0) * 100) || 0; }
  function llano(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }
  function huella(s) {
    var h = 5381, g = 52711;
    for (var i = 0; i < s.length; i++) { h = (h * 33) ^ s.charCodeAt(i); g = (g * 31) ^ s.charCodeAt(i); }
    return (h >>> 0).toString(36) + (g >>> 0).toString(36);
  }

  /* ---------- lo que se sabe de la nube ---------- */

  var libro = null;
  function leeLibro() {
    if (libro) return libro;
    try { libro = JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { libro = null; }
    if (!libro || typeof libro !== "object") libro = {};
    if (!libro.cuentas) libro.cuentas = {};
    return libro;
  }
  function guardaLibro() {
    try { localStorage.setItem(CLAVE, JSON.stringify(leeLibro())); return true; } catch (e) { return false; }
  }

  function local(cid) {
    return (D.state.accounts || []).find(function (a) { return a.compartida === cid; }) || null;
  }
  function ficha(cid) {
    var l = leeLibro();
    return l.cuentas[cid] || (l.cuentas[cid] = { listo: false, ultimo: 0, sabidos: {}, borrados: [], gente: {}, dueno: "", cats: {} });
  }
  function quien(uid) {
    var l = leeLibro(), n = "";
    Object.keys(l.cuentas).forEach(function (c) { n = n || l.cuentas[c].gente[uid] || ""; });
    return n;
  }

  /* ---------- las categorías ----------
     Viaja una clave con su nombre, y cada móvil se acuerda de a cuál de las
     suyas corresponde. Las que se usan en la cuenta son de todos; las que
     no, siguen siendo solo tuyas. */

  function claveDe(c) {
    var m = c.parentId ? D.catExacta(c.parentId) : null;
    return c.kind + ":" + (m ? llano(m.name) + "/" : "") + llano(c.name);
  }
  function catASubir(f, id, kind) {
    var c = D.catExacta(id);
    if (!c || c.kind !== kind) c = D.catExacta(kind === "in" ? "ingreso" : "otros") || D.categoriasMadre(kind)[0];
    if (!c) return { k: kind + ":otros", n: "Otros", i: "dots", c: 16 };
    if (c.sistema) return { k: kind + ":ajuste", n: c.name, i: c.icon || "scale", c: c.color || 8 };
    var k = Object.keys(f.cats).find(function (x) { return f.cats[x] === c.id; });
    if (!k) { k = claveDe(c); if (f.cats[k] && f.cats[k] !== c.id) k += "~" + c.id; f.cats[k] = c.id; }
    var o = { k: k, n: c.name, i: D.catIcon(c), c: c.color || 16 };
    var m = c.parentId ? D.catExacta(c.parentId) : null;
    if (m) o.m = catASubir(f, m.id, kind);
    return o;
  }
  function catABajar(f, cat, kind) {
    if (!cat || !cat.k) return kind === "in" ? "ingreso" : "otros";
    if (cat.k === kind + ":ajuste") return kind === "in" ? "ajusteIn" : "ajuste";
    var c = D.catExacta(f.cats[cat.k]);
    if (c && c.kind === kind) return c.id;
    /* Si le han cambiado el nombre después, el bueno es el de ahora. */
    var s = null;
    try { s = JSON.parse((f.cosas || {})["cat-" + huella(cat.k)] || "null"); } catch (e) { s = null; }
    if (s && s.name) cat = { k: cat.k, n: s.name, i: s.icon, c: s.color, m: cat.m };
    var madre = cat.m && cat.m.k ? catABajar(f, cat.m, kind) : null, n = llano(cat.n);
    var cogida = {};
    Object.keys(f.cats).forEach(function (k) { cogida[f.cats[k]] = 1; });
    var vale = function (x) { return llano(x.name) === n && !x.sistema && !cogida[x.id]; };
    c = D.categoriesOf(kind).find(function (x) { return vale(x) && (x.parentId || null) === madre; }) ||
        D.categoriesOf(kind).find(function (x) { return vale(x) && !(madre && D.hijasDe(x.id).length); }) ||
        D.addCategory({ name: String(cat.n || "Categoría").slice(0, 24), kind: kind, icon: cat.i, color: cat.c, parentId: madre });
    f.cats[cat.k] = c.id;
    return c.id;
  }

  /* ---------- un movimiento, de aquí a la nube y al revés ---------- */

  function toca(t, id) { return t.accountId === id || (t.kind === "transfer" && t.toAccountId === id); }

  /* El otro no conoce tus demás cuentas: un traspaso le llega como dinero
     que entra o sale, sin decir de dónde. */
  function aNube(t, a, f) {
    var tras = t.kind === "transfer" || !!t.tras;
    var k = t.kind === "transfer" ? (t.toAccountId === a.id ? "in" : "out") : t.kind;
    var d = { k: k, v: cent(t.amount), f: t.date, h: t.time || "", n: tras && t.kind === "transfer" ? "Traspaso" : String(t.note || "").slice(0, 120),
              m: tras && t.kind === "transfer" ? "" : String(t.memo || "").slice(0, 500), t: tras };
    if (!tras) {
      d.c = catASubir(f, t.categoryId, k);
      /* De qué apartado sale, para qué mes cuenta y de qué programado viene. */
      var ap = t.apartadoId && D.apartadoById(t.apartadoId);
      if (ap && ap.accountId === a.id && ap.id.indexOf("~") > 0) d.a = ap.id;
      if (t.ciclo) d.z = t.ciclo;
      if (t.fromRecurring && t.fromRecurring.indexOf("~") > 0) d.r = t.fromRecurring;
    }
    return d;
  }
  function firma(d) {
    var l = [d.k, d.v, d.f, d.h || "", d.n || "", d.m || "", !!d.t, d.t ? "" : (d.c || {}).k || ""];
    if (d.a || d.z || d.r) l.push(d.a || "", d.z || "", d.r || "");
    return huella(JSON.stringify(l));
  }
  /* Un traspaso ajeno puede tocar dos cuentas compartidas: aquí son dos
     apuntes, y cada uno lleva detrás de cuál es. */
  function idNube(t, cid) {
    var cola = "." + cid;
    return t.id.length > cola.length && t.id.slice(-cola.length) === cola ? t.id.slice(0, -cola.length) : t.id;
  }

  /* Lo de antes de empezar a compartir, si se dijo «desde hoy». */
  function antiguo(t, a) { return !!a.compartidaDesde && !t.por && (t.createdAt || 0) < a.compartidaDesde; }

  function saldoInicial(a) {
    var v = cent(a.opening);
    if (a.compartidaDesde) D.state.transactions.forEach(function (t) {
      if (!toca(t, a.id) || !antiguo(t, a)) return;
      v += (t.kind === "in" || (t.kind === "transfer" && t.toAccountId === a.id) ? 1 : -1) * cent(t.amount);
    });
    return v;
  }

  /* ============================================================
     Lo que falta por subir
     ============================================================ */

  function porSubir(cid) {
    atento();
    var a = local(cid), f = ficha(cid);
    if (!a || !f.listo) return null;
    var pon = [], quita = [], aqui = {}, visto = {};
    D.state.transactions.forEach(function (t) {
      visto[idNube(t, cid)] = 1;
      if (!toca(t, a.id) || antiguo(t, a)) return;
      if (t.tras && t.por) { aqui[idNube(t, cid)] = 1; return; }   /* solo lo toca quien lo hizo */
      var id = idNube(t, cid), d = aNube(t, a, f), h = firma(d);
      aqui[id] = 1;
      if (!(d.v > 0)) return;                                      /* un cero no es un movimiento para nadie más */
      if (f.sabidos[id] !== h) pon.push({ id: id, d: d, por: t.por || (f.autor || {})[id] || "", h: h });
    });
    /* Fuera de la nube, solo lo que borraste tú o lo que te has llevado a
       otra cuenta. Lo que simplemente no está, no. */
    f.borrados.forEach(function (id) { if (!aqui[id] && f.sabidos[id] && f.sabidos[id] !== "x") quita.push(id); });
    Object.keys(f.sabidos).forEach(function (id) {
      if (f.sabidos[id] !== "x" && !aqui[id] && visto[id] && quita.indexOf(id) < 0) quita.push(id);
    });
    var ini = saldoInicial(a);
    return { pon: pon, quita: quita, ini: f.ini === ini ? null : ini };
  }

  /* Se apunta lo que va de camino. Si baja algo de lo mismo antes de saber
     que llegó, hay con qué compararlo; y si la app se cierra por el medio,
     también. */
  function enviando(cid, r) {
    var f = ficha(cid);
    f.vuelo = {};
    r.pon.forEach(function (x) { f.vuelo[x.id] = x.h; });
    guardaLibro();
  }

  function subido(cid, r) {
    var f = ficha(cid), vuelo = f.vuelo;
    /* Lo que ha bajado entre medias ya dejó apuntado lo último que hay. */
    (r.pon || []).forEach(function (x) { if (!vuelo || vuelo[x.id]) f.sabidos[x.id] = x.h; });
    (r.quita || []).forEach(function (id) { f.sabidos[id] = "x"; });
    delete f.vuelo;
    f.borrados = f.borrados.filter(function (id) { return f.sabidos[id] && f.sabidos[id] !== "x"; });
    if (r.ini != null) f.ini = r.ini;
    guardaLibro();
  }

  /* ============================================================
     Lo que baja
     ============================================================ */

  /* lista: [{ id, d, ts }]. Devuelve lo que es nuevo y de otra persona. */
  function bajar(cid, lista, yo) {
    atento();
    var a = local(cid), f = ficha(cid), nuevos = [], cambios = 0;
    if (!a) return null;
    lista.forEach(function (x) {
      var d = x.d || {};
      if (x.ts > f.ultimo) f.ultimo = x.ts;
      var otroId = x.id + "." + cid;
      var t = D.state.transactions.find(function (y) { return (y.id === x.id || y.id === otroId) && toca(y, a.id); });
      var suelto = t ? null : D.state.transactions.find(function (y) { return y.id === x.id; });
      /* El mismo, pero en la cuenta que dejaste de compartir: esa copia es
         tuya y se queda. El que baja lleva su propio nombre. */
      var viejo = !!suelto && suelto.accountId === (leeLibro().antes || {})[cid];
      if (suelto && !viejo && !d.t) t = suelto;
      if (d.por && d.por !== yo) { f.autor = f.autor || {}; if (d.borrado) f.autor[x.id] = d.por; else delete f.autor[x.id]; }
      if (d.borrado) {
        if (f.sabidos[x.id] === "x" && !t) return;
        f.sabidos[x.id] = "x";
        if (t && toca(t, a.id)) { D.state.transactions = D.state.transactions.filter(function (y) { return y !== t; }); cambios++; }
        return;
      }
      if (!(d.v > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(d.f || "") || (d.k !== "in" && d.k !== "out")) return;
      var h = firma(d), sab = f.sabidos[x.id] || (f.vuelo || {})[x.id], ajeno = !!d.por && d.por !== yo;
      if (f.vuelo) delete f.vuelo[x.id];
      if (t && toca(t, a.id) && ajeno === !!t.por && firma(aNube(t, a, f)) === h) { f.sabidos[x.id] = h; return; }
      if (f.sabidos[x.id] === h && t && toca(t, a.id)) return;
      if (f.sabidos[x.id] === h && !t && f.borrados.indexOf(x.id) >= 0) return;   /* lo acabo de borrar */
      if (f.sabidos[x.id] === h && t && !toca(t, a.id)) return;                   /* o de llevármelo a otra cuenta */
      f.borrados = f.borrados.filter(function (id) { return id !== x.id; });
      /* Tengo un cambio sin subir de este mismo: el mío va detrás y manda. */
      if (t && f.listo && sab && toca(t, a.id) && !(t.tras && t.por) && firma(aNube(t, a, f)) !== sab) { f.sabidos[x.id] = h; return; }

      /* Si estaba esperando respuesta, ya la tiene. */
      if (D.pendientes().some(function (p) { return p.id === x.id; })) {
        D.state.pendientes = D.pendientes().filter(function (p) { return p.id !== x.id; });
        cambios++;
      }
      var mio = t && t.kind === "transfer" && d.t;
      if (!mio) {
        var nuevo = !t;
        if (nuevo) {
          t = { id: d.t || viejo ? otroId : x.id, createdAt: x.ts || Date.now(), tags: [], attachments: [] };
          D.state.transactions.push(t);
        }
        t.kind = d.k;
        t.amount = d.v / 100;
        t.date = d.f;
        t.time = d.h || "";
        t.note = d.n || "";
        t.memo = d.m || "";
        t.accountId = a.id;
        t.toAccountId = null;
        t.categoryId = d.t ? (d.k === "in" ? "ajusteIn" : "ajuste") : catABajar(f, d.c, d.k);
        if (!t.note) t.note = D.catById(t.categoryId).name;
        if (d.t) t.tras = true; else delete t.tras;
        if (d.por && d.por !== yo) { t.por = d.por; t.quien = f.gente[d.por] || quien(d.por) || t.quien || ""; }
        else { delete t.por; delete t.quien; }
        var X = D.Compartir, ap = d.a && t.kind === "out" ? X.aqui("apa", d.a, a) : null;
        if (ap) t.apartadoId = ap.id; else delete t.apartadoId;
        if (/^\d{4}-\d{2}$/.test(d.z || "")) t.ciclo = d.z; else delete t.ciclo;
        if (typeof d.r === "string") t.fromRecurring = d.r.slice(0, 80);
        cambios++;
        if (nuevo && t.por) nuevos.push(t);
      }
      f.sabidos[x.id] = firma(aNube(t, a, f));
    });
    if (cambios) { D.sortTx(); if (!D.save()) return null; }
    guardaLibro();
    return { nuevos: nuevos, cambios: cambios };
  }

  /* La ficha de la cuenta: quién está y con cuánto empezó. */
  function bajarCuenta(cid, c) {
    var a = local(cid), f = ficha(cid), antes = JSON.stringify([f.gente, f.dueno, f.ini, f.hasta || 0]);
    f.gente = {};
    (c.uids || []).forEach(function (u) { f.gente[u] = String((c.gente || {})[u] || "Alguien").slice(0, 40); });
    f.dueno = c.dueno || "";
    f.hasta = c.hasta || 0;
    if (a && typeof c.ini === "number" && c.ini !== f.ini) {
      /* Si aquí se ha tocado y no ha subido todavía, manda lo de aquí. */
      if (f.ini == null || saldoInicial(a) === f.ini) {
        var dif = c.ini - saldoInicial(a);
        if (dif) { a.opening = Math.round(cent(a.opening) + dif) / 100; D.save(); }
      }
      f.ini = c.ini;
    }
    guardaLibro();
    return JSON.stringify([f.gente, f.dueno, f.ini, f.hasta]) !== antes;
  }

  /* ============================================================
     Empezar, unirse y dejarlo
     ============================================================ */

  function empezar(id, cid, desdeHoy) {
    var a = D.cuentaPorId(id);
    if (!a) return null;
    a.compartida = cid;
    if (desdeHoy) a.compartidaDesde = Date.now(); else delete a.compartidaDesde;
    delete leeLibro().cuentas[cid];
    var f = ficha(cid);
    f.listo = f.cosasListo = true;
    f.ini = saldoInicial(a);
    if (!D.save()) { delete a.compartida; delete a.compartidaDesde; return null; }
    guardaLibro();
    return a;
  }

  function unir(cid, c) {
    var a = local(cid);
    if (!a) {
      a = D.addAccount({ name: String(c.nombre || "Compartida").slice(0, 28), type: c.tipo || "Banco", icon: c.icono || "wallet",
                         color: c.color, opening: (c.ini || 0) / 100 });
      a.compartida = cid;
      D.save();
    }
    delete leeLibro().cuentas[cid];
    var f = ficha(cid);
    f.ini = saldoInicial(a);
    bajarCuenta(cid, c);
    return a;
  }

  /* Deja de estar compartida y se queda todo como está: los movimientos,
     los nombres de quien los puso y el saldo. */
  function soltar(cid) {
    var a = local(cid), l = leeLibro();
    if (a) {
      l.antes = l.antes || {};
      l.antes[cid] = a.id;
      delete a.compartida; delete a.compartidaDesde;
      D.save();
    }
    delete l.cuentas[cid];
    guardaLibro();
    return a;
  }

  /* Los datos han cambiado enteros. Se olvida lo sabido y se vuelve a
     preguntar: hasta entonces no sube nada. */
  function volverAMirar(solo) {
    var l = leeLibro();
    Object.keys(l.cuentas).forEach(function (cid) {
      if (solo && cid !== solo) return;
      var f = l.cuentas[cid];
      delete f.vuelo;
      f.listo = false; f.ultimo = 0; f.sabidos = {}; f.borrados = [];
      f.cosasListo = false; f.ultimoCosas = 0; f.cosas = {}; f.cosasFuera = [];
    });
    guardaLibro();
  }

  /* Importar, vaciar o deshacer cambian el estado por otro. Se nota porque
     es otro objeto, venga de donde venga, y se vuelve a mirar todo. */
  var estado = null;
  function atento() {
    if (estado && estado !== D.state) volverAMirar();
    estado = D.state;
  }

  function compartidas() { return (D.state.accounts || []).filter(function (a) { return a.compartida; }); }

  /* Con quién, en palabras: «Lucía» o «Lucía y 2 más». */
  function conQuien(a, yo) {
    var f = a && a.compartida && leeLibro().cuentas[a.compartida];
    if (!f) return "";
    var l = Object.keys(f.gente).filter(function (u) { return u !== yo; }).map(function (u) { return f.gente[u]; });
    return l.length > 2 ? l[0] + " y " + (l.length - 1) + " más" : l.join(" y ");
  }

  /* ============================================================
     Enterarse de lo que se borra y se cambia
     ============================================================ */

  var guarda = D.save, borra = D.deleteTx, borraCuenta = D.deleteAccount;

  /* Al cargar no cambia nada: es lo mismo de antes de cerrar la app. */
  var carga = D.load;
  D.load = function () { estado = null; var r = carga.apply(null, arguments); estado = D.state; return r; };
  ["reset", "clearAll", "volverAFoto", "restaurarCopiaAntes"].forEach(function (k) {
    var antes = D[k];
    D[k] = function () { var r = antes.apply(null, arguments); atento(); return r; };
  });

  D.save = function () {
    var r = guarda.apply(null, arguments);
    if (estado) atento();
    if (D.alGuardar) D.alGuardar();
    return r;
  };

  function anotaBorrado(t) {
    compartidas().forEach(function (a) {
      if (!toca(t, a.id) || (t.tras && t.por)) return;
      var f = ficha(a.compartida), id = idNube(t, a.compartida);
      if (f.borrados.indexOf(id) < 0) f.borrados.push(id);
    });
    guardaLibro();
  }
  D.deleteTx = function (id) {
    var t = D.state.transactions.find(function (x) { return x.id === id; });
    if (t && compartidas().length) anotaBorrado(t);
    return borra.apply(null, arguments);
  };

  D.deleteAccount = function (id, opciones) {
    var a = D.cuentaPorId(id);
    if (a && a.compartida) return { ok: false, compartida: true, reason: "Esta cuenta está compartida. Deja de compartirla antes de borrarla." };
    var hay = compartidas(), antes = hay.length ? D.state.transactions.slice() : [];
    var r = borraCuenta.apply(null, arguments);
    /* Con ella se van sus traspasos, y alguno puede ser con una compartida. */
    if (r.ok && hay.length) antes.forEach(function (t) { if (D.state.transactions.indexOf(t) < 0) anotaBorrado(t); });
    return r;
  };

  /* --- lo que se lleva el espacio común --- */
  D.Compartir = {
    libro: leeLibro, guardaLibro: guardaLibro, ficha: ficha, local: local, compartidas: compartidas, quien: quien, conQuien: conQuien,
    porSubir: porSubir, enviando: enviando, subido: subido, bajar: bajar, bajarCuenta: bajarCuenta,
    empezar: empezar, unir: unir, soltar: soltar, volverAMirar: volverAMirar, saldoInicial: saldoInicial,
    huella: huella, atento: atento, antiguo: antiguo, catASubir: catASubir, catABajar: catABajar,
    olvida: function () { libro = null; }
  };
})();
