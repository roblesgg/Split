/* ============================================================
   split — base de la interfaz

   El sitio común de todas las pantallas: lo que se está mirando, el
   ojito y los ayudantes que usa más de un archivo. Se carga el primero y
   cuelga window.App; a partir de ahí cada pantalla se registra sola, así
   que añadir una no obliga a tocar la navegación ni el arranque.
   ============================================================ */

window.App = (function () {
  "use strict";

  var S = window.Store, U = window.UI, C = window.Charts, Up = window.Updater;
  var $ = U.$, $$ = U.$$, esc = U.esc;

  /* ---------- lo que se está mirando ----------
     Lo que vive aquí dura lo que dura la sesión. Lo que hay que recordar
     de una vez para otra está en el estado o en los ajustes. */

  var ui = {
    view: "inicio",
    oculto: false,           /* el ojito: los importes, tapados */
    cicloOffset: 0,          /* qué ciclo mira Análisis */
    anView: "ahorro",        /* qué muestra el gráfico de Historial */
    range: 12,               /* meses de histórico que se dibujan */
    update: null,            /* { version, name, url } si hay una nueva */
    vistaCuenta: "movs",     /* qué se mira de una cuenta: movs, lim o res */
    avisadoDeAlarmas: false  /* «las alarmas llegan tarde», una sola vez */
  };

  /* ---------- importes ----------
     Todo lo que se enseña pasa por aquí y no por S.money directamente:
     es la única forma de que el ojito los tape todos, y no todos menos
     el que se le olvidó a alguien. */

  var TAPA = "••••";

  function dinero(v) { return ui.oculto ? TAPA : S.money(v); }
  function dineroCorto(v) { return ui.oculto ? TAPA : S.moneyShort(v); }
  /* Sin céntimos cuando no los hay: «120 €» y «43,20 €». */
  function justo(v) {
    if (ui.oculto) return TAPA;
    return Math.round(v * 100) % 100 === 0 ? S.num0.format(v).replace("-", "−") + " €"
                                           : S.money(v);
  }
  function signo(v) { return ui.oculto ? TAPA : S.signed(v); }

  /* El importe de un movimiento, con su signo. Un traspaso no lleva: no
     has ganado ni perdido nada, solo lo has cambiado de sitio. */
  function importeDe(t) {
    if (ui.oculto) return TAPA;
    return (t.kind === "in" ? "+" : t.kind === "out" ? "−" : "") + S.money(t.amount);
  }

  /* ---------- meses ---------- */

  function cicloVisible() { return S.addMonths(S.cicloActual(), -ui.cicloOffset); }

  /* Cómo llamar al periodo. Si el mes del usuario es el del calendario,
     «mes»; si lo ha movido al 25, «ciclo»: llamarle mes a algo que va del
     25 al 24 confunde más de lo que aclara. */
  function periodo() { return S.esMesNatural() ? "mes" : "ciclo"; }
  function periodos() { return S.esMesNatural() ? "meses" : "ciclos"; }
  function Periodo() { return S.esMesNatural() ? "Mes" : "Ciclo"; }

  function mayus(t) {
    t = String(t || "");
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /* «3 movimientos», «1 movimiento». */
  function cuantos(n, uno, varios) { return n + " " + (n === 1 ? uno : (varios || uno + "s")); }

  /* «Hoy», «Mañana», «Lunes 28», «2 ene»: un día dicho como se dice. */
  function diaDicho(fecha) {
    var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    var d = typeof fecha === "string" ? S.parseYmd(fecha) : new Date(fecha);
    d.setHours(0, 0, 0, 0);
    var n = Math.round((d - hoy) / 86400000);
    if (n === 0) return "Hoy";
    if (n === 1) return "Mañana";
    if (n === -1) return "Ayer";
    var sem = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    if (n > -7 && n < 8) return sem[d.getDay()] + " " + d.getDate();
    return d.getDate() + " " + S.MONTHS_SHORT[d.getMonth()] +
           (d.getFullYear() !== hoy.getFullYear() && Math.abs(n) > 180 ? " " + d.getFullYear() : "");
  }
  /* La misma, para ir en mitad de una frase. */
  function diaEnFrase(fecha) {
    var t = diaDicho(fecha);
    return /^\d/.test(t) ? "el " + t : t.charAt(0).toLowerCase() + t.slice(1);
  }

  /* ---------- arranque ----------
     Cada archivo apunta aquí su cableado al cargarse y el arranque lo
     engancha de una vez, en el orden en que están los <script>. */
  var wires = [];
  function wire(fn) { wires.push(fn); }
  function wireAll() { wires.forEach(function (fn) { fn(); }); }

  return {
    S: S, U: U, C: C, Up: Up,
    $: $, $$: $$, esc: esc, icon: U.icon,
    ui: ui,
    wire: wire, wireAll: wireAll,

    TAPA: TAPA,
    dinero: dinero, money: dinero, dineroCorto: dineroCorto, justo: justo,
    signo: signo, importeDe: importeDe,

    cicloVisible: cicloVisible,
    periodo: periodo, periodos: periodos, Periodo: Periodo,
    mayus: mayus, cuantos: cuantos,
    diaDicho: diaDicho, diaEnFrase: diaEnFrase
  };
})();
