/* Qué APK se baja cada uno al actualizar. */

var t = require("./ayuda");

module.exports = function () {
  var dos = [{ name: "avisos-split.apk", browser_download_url: "avisos" }, { name: "split.apk", browser_download_url: "normal" }];
  var sale = function (plugins, l) {
    return t.cargar(["js/update.js"], { Capacitor: { Plugins: plugins } }).Updater.apkFrom({ assets: l });
  };
  t.grupo("cada uno sigue con su versión");
  t.es("la normal baja la normal", sale({}, dos), "normal");
  t.es("la que lee avisos sigue leyéndolos", sale({ Banco: {} }, dos), "avisos");
  t.es("en cualquier orden", sale({}, dos.slice().reverse()), "normal");
  t.es("si solo hay una, esa", sale({ Banco: {} }, [dos[1]]), "normal");
  t.es("y si no hay ninguna, nada", sale({}, [{ name: "notas.txt" }]), null);
};
