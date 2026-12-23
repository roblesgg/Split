/* ============================================================
   split — los avisos del banco, vistos desde la app
   Sin build: script clásico, expone window.Banco

   Es el puente con la capa Android, que es quien puede leer los avisos.
   Aquí queda la última foto de cómo está todo, para que las pantallas la
   pinten sin esperar. En un navegador no hay nada que leer.
   ============================================================ */

(function () {
  "use strict";

  var estado = { listo: false, permiso: false, apps: {}, alMomento: true, cola: [] };

  function plugin() {
    var P = window.Capacitor && window.Capacitor.Plugins, B = P && P.Banco;
    return (B && typeof B.estado === "function") ? B : null;
  }
  function hay() { return !!plugin(); }

  /* De céntimos a euros, y con la cuenta que le toca a su app. */
  function limpio(a) {
    var app = estado.apps[a.app] || {};
    return { id: a.id, app: a.app, banco: app.nombre || "", cuenta: app.cuenta || "",
             importe: (+a.cent || 0) / 100, entra: !!a.entra, cajero: !!a.cajero, nota: a.nota || "",
             texto: a.texto || "", fecha: a.fecha, hora: a.hora || "", crudo: a };
  }

  /* Vuelve a preguntar. Devuelve true si algo ha cambiado. */
  function mira() {
    var B = plugin();
    if (!B) return Promise.resolve(false);
    return B.estado().then(function (r) {
      var antes = JSON.stringify(estado);
      estado.listo = true;
      estado.permiso = !!r.permiso;
      estado.apps = r.apps || {};
      estado.alMomento = r.alMomento !== false;
      /* Lo que ya está apuntado —se contestó y no dio tiempo a quitarlo— no
         se vuelve a preguntar. */
      var S = window.Store;
      estado.cola = (r.cola || []).map(limpio).filter(function (a) {
        if (!S.state.transactions.some(function (t) { return t.id === a.id; })) return true;
        B.quitar({ id: a.id });
        return false;
      }).reverse();
      return JSON.stringify(estado) !== antes;
    }, function () { return false; });
  }

  function quita(id) {
    estado.cola = estado.cola.filter(function (a) { return a.id !== id; });
    var B = plugin();
    return B ? B.quitar({ id: id }).then(function () {}, function () {}) : Promise.resolve();
  }
  function devuelve(a) {
    var B = plugin();
    estado.cola = [a].concat(estado.cola.filter(function (x) { return x.id !== a.id; }));
    return B ? B.devolver({ aviso: a.crudo }).then(function () {}, function () {}) : Promise.resolve();
  }

  function guarda(o) {
    if (o.apps) estado.apps = o.apps;
    if (o.alMomento != null) estado.alMomento = o.alMomento;
    estado.cola = estado.cola.map(function (a) { return limpio(a.crudo); });
    var B = plugin();
    return B ? B.configurar(o) : Promise.resolve();
  }

  window.Banco = {
    hay: hay, estado: estado, mira: mira, quita: quita, devuelve: devuelve, guarda: guarda,
    instaladas: function () { return plugin().instaladas().then(function (r) { return r.apps || []; }); },
    pedirPermiso: function () { return plugin().pedirPermiso(); },
    ficha: function () { return plugin().ficha(); }
  };
})();
