/* ============================================================
   split — lo que dice el banco

   El móvil lee el aviso y saca cuánto, si entra o sale, y dónde. Aquí se
   decide lo que falta: en qué categoría va, si ya lo tenías apuntado y si
   es uno de tus programados. Nada se apunta sin que lo digas tú.

   Lo que espera respuesta vive en la capa Android y no en tus datos: hasta
   que lo confirmas no es un movimiento, y tirarlo no deja rastro.
   ============================================================ */

(function () {
  "use strict";

  var D = window.Datos;

  function ymd() { return D.ymd.apply(null, arguments); }

  /* Sitios que van casi siempre al mismo cajón, por si aún no has apuntado
     ninguno. En cuanto lo haces, manda lo tuyo. */
  var SABIDOS = {
    comida: "mercadona,lidl,aldi,carrefour,consum,eroski,alcampo,hipercor,supercor,ahorramas,masymas,dia supermercado,supermercados dia,burger king,mcdonalds,mcdonald s,kfc,telepizza,dominos pizza,domino s pizza,glovo,uber eats,just eat,starbucks,restaurante,cafeteria,panaderia,supermercado,bar",
    gasolina: "repsol,cepsa,moeve,bp,shell,galp,petronor,plenoil,ballenoil,petroprix,gasolinera,e s",
    transp: "renfe,uber,cabify,bolt,alsa,blablacar,parking,aparcamiento,metro,iryo,ouigo,vueling,ryanair,iberia,taxi",
    subs: "netflix,spotify,hbo,hbo max,disney,disney plus,amazon prime,prime video,dazn,youtube,icloud,apple com bill,google one,openai,chatgpt,anthropic,claude ai",
    ocio: "cinesa,yelmo,neocine,cines,steam,steamgames,playstation,xbox,nintendo,ticketmaster",
    compras: "amazon,zara,ikea,el corte ingles,decathlon,primark,mediamarkt,media markt,aliexpress,temu,shein,pccomponentes,bershka,pull bear,h m",
    salud: "farmacia,clinica,dental,optica",
    hogar: "iberdrola,endesa,naturgy,leroy merlin,vodafone,movistar,orange,digi,comunidad de propietarios"
  };

  /* «Café Pepe, S.L.» y «CAFE PEPE SL» son el mismo sitio. */
  function llano(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  /* De cada sitio, la categoría que le pusiste la última vez. */
  function comercios() {
    var m = {};
    Object.keys(SABIDOS).forEach(function (id) {
      var c = D.catExacta(id);
      if (c && c.kind === "out") SABIDOS[id].split(",").forEach(function (k) { m[k] = id; });
    });
    var desde = new Date();
    desde.setFullYear(desde.getFullYear() - 1);
    var d0 = ymd(desde), vistos = {}, n = 0;
    D.state.transactions.forEach(function (t) {            /* de nuevo a viejo */
      if (t.kind !== "out" || t.date < d0 || D.esAjuste(t) || n >= 300) return;
      var k = llano(t.note), c = D.catExacta(t.categoryId);
      if (k.length < 3 || vistos[k] || !c || c.id === "otros" || k === llano(c.name)) return;
      vistos[k] = 1; n++;
      m[k] = t.categoryId;
    });
    return m;
  }

  /* El sitio conocido más largo que aparezca entero dentro del nombre. Lo
     mismo hace la capa Android en AvisosBanco.categoria. */
  function categoriaDe(nota, mapa) {
    var s = " " + llano(nota) + " ", mejor = "";
    mapa = mapa || comercios();
    Object.keys(mapa).forEach(function (k) {
      if (k.length > mejor.length && s.indexOf(" " + k + " ") >= 0) mejor = k;
    });
    return mejor ? mapa[mejor] : "";
  }

  function tipo(a) { return a.entra ? "in" : "out"; }
  function dias(a, b) { return Math.abs(Math.round((D.parseYmd(a) - D.parseYmd(b)) / 86400000)); }

  /* ¿Lo habías apuntado ya a mano, o lo apuntó solo un programado? */
  function yaApuntado(a) {
    return D.state.transactions.find(function (t) {
      return t.kind === tipo(a) && !D.esAjuste(t) && Math.abs(t.amount - a.importe) < 0.005 &&
             dias(t.date, a.fecha) <= 2 && !/^b[0-9a-z]/.test(t.id);
    }) || null;
  }

  /* ¿Es uno de los que tienes programados y toca por estos días? Vale el
     mismo importe, o el mismo nombre si el importe es de los que varían. */
  function programadoDe(a) {
    var s = " " + llano(a.nota) + " ", mejor = null;
    var mira = function (q, r, fecha) {
      if (!r || r.kind !== tipo(a) || dias(fecha, a.fecha) > 5) return;
      var igual = +r.amount > 0 && Math.abs(r.amount - a.importe) < 0.005;
      var k = llano(r.note), nombre = k.length > 2 && s.indexOf(" " + k + " ") >= 0;
      if (!igual && !(nombre && (r.confirmar || r.importeAbierto))) return;
      var p = (nombre ? 2 : 0) + (igual ? 1 : 0);
      if (!mejor || p > mejor.p) mejor = { q: q, nota: r.note, p: p };
    };
    var de = function (id) { return (D.state.recurring || []).find(function (r) { return r.id === id; }); };
    D.pendientes().forEach(function (p) { mira({ pendiente: p.id }, de(p.fromRecurring) || p, p.date); });
    (D.state.recurring || []).forEach(function (r) {
      if (r.active && D.sePuedeAdelantar(r) && !D.pendientes().some(function (p) { return p.fromRecurring === r.id; })) {
        mira({ rec: r.id }, r, ymd(D.nextDue(r)));
      }
    });
    return mejor;
  }

  /* Lo de estos días y lo que está al caer, para que el aviso que sale con
     la app cerrada no te ofrezca apuntar dos veces lo mismo. */
  function loQueYaTengo() {
    var hoy = ymd(new Date()), l = [];
    D.state.transactions.forEach(function (t) {
      if (t.kind === "transfer" || D.esAjuste(t) || dias(t.date, hoy) > 2 || /^b[0-9a-z]/.test(t.id)) return;
      l.push({ nota: t.note, importe: t.amount, entra: t.kind === "in" });
    });
    (D.state.recurring || []).forEach(function (r) {
      if (!r.active || r.kind === "transfer" || !(+r.amount > 0) || dias(ymd(D.nextDue(r)), hoy) > 5) return;
      l.push({ nota: r.note, importe: +r.amount, entra: r.kind === "in" });
    });
    return l.slice(0, 60);
  }

  /* Sacar dinero del cajero no es gastarlo, si llevas cuenta del efectivo. */
  function efectivo(menos) {
    return D.cuentasVivas().find(function (a) { return a.id !== menos && /efectivo/i.test(a.type || "") ; }) || null;
  }

  /* Cómo quedaría: { kind, amount, categoryId, accountId, toAccountId, note, date, time } */
  function propuesta(a, mapa) {
    var cta = D.cuentaPorId(a.cuenta);
    if (!cta || cta.archivada) cta = D.cuentasVivas()[0];
    if (!cta) return null;
    var ef = a.cajero ? efectivo(cta.id) : null, sabe = "";
    if (!ef) sabe = a.entra ? (/n[oó]mina/i.test(a.nota) && D.catExacta("nomina") ? "nomina" : "") : categoriaDe(a.nota, mapa);
    var c = D.catExacta(sabe), hay = c && c.kind === tipo(a) ? c.id : "";
    var resto = D.catExacta(a.entra ? "ingreso" : "otros");
    return { kind: ef ? "transfer" : tipo(a), amount: a.importe, sabida: !!(ef || hay),
             categoryId: ef ? "otros" : hay || (resto ? resto.id : (D.categoriasMadre(tipo(a))[0] || { id: "otros" }).id),
             accountId: cta.id, toAccountId: ef ? ef.id : null, note: a.nota || "", date: a.fecha, time: a.hora || "" };
  }

  /* Lo apunta. El id del aviso se queda de id del movimiento, así que el
     mismo aviso no se puede apuntar dos veces. null si no ha cabido. */
  function apuntarDelBanco(a, mapa) {
    var ya = D.state.transactions.find(function (t) { return t.id === a.id; });
    if (ya) return ya;
    var o = propuesta(a, mapa);
    if (!o || !(o.amount > 0)) return null;
    delete o.sabida;
    o.ciclo = D.cicloSugerido(o.date);
    var tx = D.addTx(o);
    tx.id = a.id;
    if (!D.save()) {
      D.state.transactions = D.state.transactions.filter(function (t) { return t !== tx; });
      return null;
    }
    return tx;
  }

  /* --- lo que se lleva el espacio común --- */
  D.comercios = comercios;
  D.categoriaDe = categoriaDe;
  D.yaApuntado = yaApuntado;
  D.programadoDe = programadoDe;
  D.loQueYaTengo = loQueYaTengo;
  D.propuestaDelBanco = propuesta;
  D.apuntarDelBanco = apuntarDelBanco;
})();
