/* ============================================================
   split — las piezas

   Los trozos de HTML que se repiten en todas las pantallas, con el mismo
   nombre que su clase en css/piezas.css. Ninguno guarda nada: reciben lo
   que tienen que enseñar y devuelven texto.
   ============================================================ */

(function () {
  "use strict";

  var A = window.App;
  var S = A.S, U = A.U, esc = A.esc, ui = A.ui;

  function ico(n, s, g) { return U.icon(n, s || 23, g || 2); }

  function a(accion, v) {
    return accion ? ' data-a="' + accion + '"' +
      (v == null || v === "" ? "" : ' data-v="' + esc(v) + '"') : "";
  }

  /* ---------- cabeceras y botones ---------- */

  function red(icono, etiqueta, accion, v, extra) {
    return '<button type="button" class="red cristal"' + a(accion, v) +
           ' aria-label="' + esc(etiqueta) + '"' + (extra || "") + '>' + ico(icono) + '</button>';
  }

  /* El ojito tapa todos los importes de la app, y se queda como lo dejes. */
  function ojo() {
    return red(ui.oculto ? "eyeoff" : "eye", ui.oculto ? "Enseñar importes" : "Ocultar importes",
               "ojo", "", ' aria-pressed="' + ui.oculto + '"');
  }

  function cab(titulo, der) {
    return '<header class="cab">' + red("back", "Volver", "volver") +
      '<h1 class="cab__t">' + esc(titulo) + '</h1>' + (der || "") + '</header>';
  }
  function cabRaiz(titulo, der) {
    return '<header class="cab cab--raiz"><h1 class="cab__t">' + esc(titulo) + '</h1>' +
      (der || "") + '</header>';
  }

  function enlace(texto, accion, v, cls) {
    return '<button type="button" class="enlace' + (cls ? " " + cls : "") + '"' +
           a(accion, v) + '>' + esc(texto) + '</button>';
  }

  function h2(titulo, der) {
    return '<div class="h2"><h2>' + esc(titulo) + '</h2>' + (der || "") + '</div>';
  }

  function nota(texto) { return '<p class="nota">' + texto + '</p>'; }

  function cta(texto, accion, v, opts) {
    opts = opts || {};
    return '<button type="button" class="cta" data-k="cta"' + a(accion, v) +
      (opts.apagado ? " disabled" : "") + '>' +
      (opts.icono ? ico(opts.icono, 22, 2.2) : "") + '<span>' + esc(texto) + '</span></button>';
  }

  function boton(texto, accion, v, cls, icono) {
    return '<button type="button" class="boton ' + (cls || "boton--ficha") + '"' +
      a(accion, v) + '>' + (icono ? ico(icono, 20) : "") + esc(texto) + '</button>';
  }

  /* ---------- paneles y filas ---------- */

  function panel(html, cls, k) {
    return '<div class="panel cristal' + (cls ? " " + cls : "") + '"' +
      (k ? ' data-k="' + esc(k) + '"' : "") + '>' + html + '</div>';
  }

  function insig(icono, s) {
    return '<span class="insig" aria-hidden="true">' + ico(icono, s || 22) + '</span>';
  }

  /* Una fila: icono, dos líneas y a la derecha la cifra.
     { icono | insig, t, s, v, vc, a, dv, k, chev, cls, vcls } */
  function fila(o) {
    var etq = o.a ? "button" : "div";
    return '<' + etq + (o.a ? ' type="button"' : "") + ' class="fila ancho' +
        (o.cls ? " " + o.cls : "") + '"' + a(o.a, o.dv) +
        (o.k ? ' data-k="' + esc(o.k) + '" data-pliega' : "") +
        (o.k ? ' data-nace="fila"' : "") + '>' +
      (o.insig || (o.icono ? insig(o.icono) : "")) +
      '<span class="fila__x"><span class="fila__t">' + esc(o.t) + '</span>' +
        (o.s ? '<span class="fila__s' + (o.larga ? " fila__s--larga" : "") + '">' +
               esc(o.s) + '</span>' : "") +
      '</span>' +
      /* Solo se ven en un ordenador, donde hay sitio para una tabla. */
      (o.cols ? o.cols.map(function (c) { return '<span class="fila__col">' + esc(c || "") + '</span>'; }).join("") : "") +
      (o.v != null && o.v !== ""
        ? '<span class="fila__v' + (o.vcls ? " " + o.vcls : "") +
          '" data-c="' + (o.vc || "") + '">' + esc(o.v) + '</span>'
        : "") +
      (o.chev ? '<span class="chevron" aria-hidden="true">' + ico("chevron", 17) + '</span>' : "") +
    '</' + etq + '>';
  }

  /* ---------- fichas, segmentos e interruptores ---------- */

  /* [{ t, v, on, a, icono }] */
  function fichas(lista, accion, cls) {
    return lista.map(function (o) {
      return '<button type="button" class="ficha' + (cls ? " " + cls : "") + '"' +
        a(o.a || accion, o.v) + ' aria-pressed="' + !!o.on + '"' +
        (o.puesta ? ' data-puesta="true"' : "") +
        (o.k ? ' data-k="' + esc(o.k) + '"' : "") +
        (o.etq ? ' aria-label="' + esc(o.etq) + '"' : "") + '>' +
        (o.icono ? ico(o.icono, 19) : "") + esc(o.t) + '</button>';
    }).join("");
  }

  function tira(html, k, cls) {
    return '<div class="tira' + (cls ? " " + cls : "") + '"' +
      (k ? ' data-k="' + esc(k) + '"' : "") + '>' + html + '</div>';
  }

  /* [[valor, texto], …] */
  function seg(lista, valor, accion, k, cls) {
    var i = -1;
    lista.forEach(function (o, j) { if (String(o[0]) === String(valor)) i = j; });
    return '<div class="seg cristal' + (cls ? " " + cls : "") + '" role="group"' +
      (k ? ' data-k="' + esc(k) + '"' : "") +
      ' style="--n:' + lista.length + ';--i:' + Math.max(0, i) + '"' + (i < 0 ? ' data-vacio="true"' : "") + '>' +
      '<i class="seg__m" aria-hidden="true"></i>' +
      lista.map(function (o, j) {
        return '<button type="button"' + a(accion, o[0]) + ' aria-pressed="' + (i === j) + '">' +
          esc(o[1]) + '</button>';
      }).join("") + '</div>';
  }

  function sw(texto, sub, on, accion, v, k, fijo) {
    return '<button type="button" class="sw" role="switch" aria-checked="' + !!on + '"' +
      (fijo ? ' aria-disabled="true"' : "") + a(accion, v) + (k ? ' data-k="' + esc(k) + '"' : "") + '>' +
      '<span class="sw__x"><span class="sw__t">' + (fijo ? ico("lock", 17, 2) : "") + esc(texto) + '</span>' +
        (sub ? '<span class="sw__s">' + esc(sub) + '</span>' : "") + '</span>' +
      '<span class="sw__v" aria-hidden="true"><i></i></span></button>';
  }

  /* ---------- campos ---------- */

  /* Un campo de texto. Lo tecleado llega a A.entrada(i). */
  function campo(o) {
    return '<label class="campo"' + (o.k ? ' data-k="' + esc(o.k) + '"' : "") + '>' + esc(o.l) +
      (o.area
        ? '<textarea class="campo__e" rows="' + (o.filas || 2) + '" data-i="' + o.i + '" ' +
          'maxlength="' + (o.max || 500) + '" placeholder="' + esc(o.marca || "") + '">' +
          esc(o.v || "") + '</textarea>'
        : '<input class="campo__e' + (o.p ? " campo__e--p" : "") + '" type="' + (o.tipo || "text") + '" ' +
          'data-i="' + o.i + '" maxlength="' + (o.max || 40) + '" autocomplete="' + (o.auto || "off") + '" ' + (o.mayus ? 'autocapitalize="characters" spellcheck="false" ' : "") +
          (o.id ? 'id="' + o.id + '" ' : "") +
          'placeholder="' + esc(o.marca || "") + '" value="' + esc(o.v || "") + '">') +
      '</label>';
  }

  /* Uno que no se escribe con el teclado del móvil: abre el nuestro. */
  function campoImporte(l, txt, accion, v, unidad) {
    return '<button type="button" class="campo ancho"' + a(accion, v) + '>' + esc(l) +
      '<span class="campo__e" data-vacio="' + !txt + '" data-c>' +
        esc(txt ? A.textoImporte(txt) + (unidad ? " " + unidad : "") : "0") + '</span></button>';
  }

  /* Las líneas «Categoría … Comida ›» de un formulario. Las que llevan
     opciones se abren debajo, en el sitio; las que llevan acción abren su
     propia hoja. `abierto` es cuál está abierta ahora.
     Sin valor dice «Elegir», en flojo.
     [{ k, l, v, ops: [{t, v, on}], a, toca, dv, html }] */
  function desplegables(lista, abierto) {
    return lista.filter(Boolean).map(function (o) {
      var on = (o.ops || o.html) && abierto === o.k;
      return '<div class="desp" data-k="d-' + o.k + '">' +
        '<button type="button" class="desp__b"' +
          (o.ops || o.html ? a("desplegar", o.k) : a(o.toca, o.dv)) +
          (o.ops || o.html ? ' aria-expanded="' + !!on + '"' : "") + '>' +
          '<span class="desp__l">' + esc(o.l) + '</span>' +
          '<span class="desp__v"' + (o.v ? "" : ' data-vacio="true"') + '><span data-c>' + esc(o.v || "Elegir") + '</span>' +
            '<span class="chevron" aria-hidden="true">' + ico("chevron", 17) + '</span></span>' +
        '</button>' +
        (on
          ? '<div class="desp__c" data-k="c" data-nace="abre" data-pliega><div>' +
              (o.html || '<div class="fichas">' + fichas(o.ops, o.a) + '</div>') +
              (o.pista ? '<p class="sw__s" style="margin-top:10px">' + esc(o.pista) + '</p>' : "") +
            '</div></div>'
          : "") +
      '</div>';
    }).join("");
  }

  /* «Cada 2 semanas»: un contador y cuatro palabras. */
  var UNIDADES = [["dia", "día", "días"], ["semana", "semana", "semanas"],
                  ["mes", "mes", "meses"], ["ano", "año", "años"]];

  function cada(n, unidad) {
    return panel(
      '<div class="paso"><span class="sw__t">Cada</span>' +
        (!unidad ? '<span class="desp__v" data-vacio="true"><span>Elegir</span></span></div>' : '<span class="paso__n">' +
          '<button type="button" data-a="cada-menos" aria-label="Menos">−</button>' +
          '<b data-c>' + n + '</b>' +
          '<button type="button" data-a="cada-mas" aria-label="Más">+</button>' +
        '</span></div>') +
      '<div class="fichas--4" style="margin-top:10px">' +
        fichas(UNIDADES.map(function (u) {
          return { t: n > 1 ? u[2] : u[1], v: u[0], on: unidad === u[0] };
        }), "cada-unidad") +
      '</div>', "panel--aire", "cada");
  }

  /* Encima del botón, lo que queda por rellenar. Con el formulario en blanco no
     se dice nada: ya se ve. `lista` trae solo lo que falta. */
  function falta(lista) {
    var n = lista.length;
    if (!n || n > 3) return "";
    return '<p class="bajo falta" data-k="falta" data-c>' + esc("Falta " +
      (n > 1 ? lista.slice(0, -1).join(", ") + " y " + lista[n - 1] : lista[0])) + '</p>';
  }

  /* ---------- cifras ---------- */

  /* Cada cifra en su sitio, para que la que entra entre sola. */
  function cifras(txt) {
    return String(txt).split("").map(function (c, i) {
      return '<i data-k="c' + i + c + '" data-nace="cifra">' + esc(c) + '</i>';
    }).join("");
  }

  function tecleada(txt, unidad, alto, vacia) {
    var t = String(txt);
    return '<div class="tecleada" style="--n:' + t.length + ";--alto:" + (alto || 84) + 'px" ' +
      'data-vacia="' + !!vacia + '" aria-live="polite">' + cifras(t) +
      '<span class="tecleada__u" data-k="u">' + (unidad || "€") + '</span></div>';
  }

  function gorda(txt) {
    return '<div class="gorda" data-c style="--n:' + String(txt).length + '">' + esc(txt) + '</div>';
  }

  function teclas(accion, sinComa) {
    return '<div class="teclas cristal">' +
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "del"].map(function (k) {
        if (k === "," && sinComa) return '<span></span>';
        return '<button type="button" class="tecla" data-a="' + accion + '" data-v="' + k + '" ' +
          'aria-label="' + (k === "del" ? "Borrar" : k === "," ? "Coma" : k) + '">' +
          (k === "del" ? ico("backspace", 26, 1.9) : k) + '</button>';
      }).join("") + '</div>';
  }

  /* ---------- barras y aros ---------- */

  function raya(pct, nivel) {
    return '<div class="raya"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%"' +
      (nivel && nivel !== "ok" ? ' data-n="' + nivel + '"' : "") + '></i></div>';
  }

  var VUELTA = 2 * Math.PI * 38;
  function aro(pct, nivel, texto) {
    var largo = Math.max(0, Math.min(100, pct)) / 100 * VUELTA;
    return '<span class="aro"><svg aria-hidden="true" width="84" height="84" viewBox="0 0 84 84">' +
      '<circle cx="42" cy="42" r="38"></circle>' +
      '<circle class="aro__c" cx="42" cy="42" r="38" transform="rotate(-90 42 42)"' +
        (nivel && nivel !== "ok" ? ' data-n="' + nivel + '"' : "") +
        ' style="stroke-dasharray:' + (pct > 0 ? Math.max(0.1, largo).toFixed(1) : "0") + ' 240' +
        (pct > 0 ? "" : ";stroke-linecap:butt") + '"></circle></svg>' +
      '<b data-c>' + esc(texto) + '</b></span>';
  }

  /* La marca, en el cristal del tema que haya puesto. */
  function marca(lado) {
    return '<img class="marca" alt="" width="' + lado + '" height="' + lado + '" src="img/marca-' +
      (S.temaOscuro() ? "oscuro" : "claro") + '.png">';
  }

  /* ---------- cuando no hay nada ---------- */

  function nada(icono, titulo, texto, boton) {
    return '<div class="nada cristal" data-k="nada">' +
      (icono ? '<span class="insig nada__i">' + ico(icono, 22) + '</span>' : "") +
      '<p class="nada__t">' + esc(titulo) + '</p>' +
      (texto ? '<p class="nada__s">' + esc(texto) + '</p>' : "") + (boton || "") + '</div>';
  }

  /* ---------- un movimiento en una lista ----------
     La misma fila en el Inicio, en la cuenta y en Movimientos. */

  function movimiento(t, opts) {
    opts = opts || {};
    var cat = S.catById(t.categoryId);
    var tras = t.kind === "transfer";
    var sub = t.quien ? [t.quien] : [];
    if (t.tras) {
      if (opts.cuenta) sub.push("en " + S.nombreCuenta(t.accountId));
    } else if (tras) {
      sub.push(S.nombreCuenta(t.accountId) + " a " + S.nombreCuenta(t.toAccountId));
    } else {
      var n = cat.name;
      if (n.toLowerCase() !== String(t.note || "").toLowerCase()) sub.push(n);
      if (opts.cuenta && S.cuentasVivas().length > 1) sub.push("en " + S.nombreCuenta(t.accountId));
    }
    if (opts.dia) sub.push(A.diaEnFrase(t.date));
    return fila({
      icono: tras || t.tras ? "swap" : S.catIcon(cat),
      t: t.note || cat.name, s: A.mayus(sub.join(", ")),
      v: A.importeDe(t), vc: t.kind === "in" ? "entra" : "",
      cols: opts.columnas ? [t.tras || tras ? "Traspaso" : S.nombreLargo(t.categoryId),
        tras ? S.nombreCuenta(t.accountId) + " a " + S.nombreCuenta(t.toAccountId) : S.nombreCuenta(t.accountId), t.quien || ""] : null,
      a: "mov", dv: t.id, k: t.id
    });
  }

  /* Lo que falta por confirmar, que todavía no es un movimiento. */
  function pendiente(p) {
    var cat = S.catById(p.categoryId);
    var v = +p.amount > 0 ? (A.ui.oculto ? A.TAPA : "~" + A.justo(p.amount)) : "¿?";
    return fila({
      icono: S.catIcon(cat), t: p.note || cat.name,
      s: p.aplazadoHasta ? "Aplazado hasta " + A.diaEnFrase(p.aplazadoHasta) : "Por confirmar",
      v: v, vc: "suave", a: "aviso-pendiente", dv: p.id, k: p.id
    });
  }

  A.P = {
    ico: ico, a: a, red: red, ojo: ojo, cab: cab, cabRaiz: cabRaiz, enlace: enlace, h2: h2,
    nota: nota, cta: cta, boton: boton, panel: panel, insig: insig, fila: fila,
    fichas: fichas, tira: tira, seg: seg, sw: sw, campo: campo, campoImporte: campoImporte,
    desplegables: desplegables, cada: cada, falta: falta, UNIDADES: UNIDADES,
    cifras: cifras, tecleada: tecleada, gorda: gorda, teclas: teclas,
    raya: raya, aro: aro, marca: marca, nada: nada, movimiento: movimiento, pendiente: pendiente
  };
})();
