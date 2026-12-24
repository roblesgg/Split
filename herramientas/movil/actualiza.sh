#!/usr/bin/env bash
# Lo único que no tiene segunda oportunidad: instala la versión publicada, le mete
# datos, instala encima la nueva y comprueba que sigue estando todo, igual.
set -u
VIEJA="$1"; NUEVA="$2"; P=com.roblesgg.split; D="$(cd "$(dirname "$0")" && pwd)"
adb() { timeout 60 "$(type -P adb)" "$@"; }
conecta() {
  local pid; for _ in $(seq 1 30); do pid=$(adb shell pidof $P | tr -d '\r'); [ -n "$pid" ] && break; sleep 1; done
  adb forward --remove-all >/dev/null 2>&1; adb forward tcp:9222 "localabstract:webview_devtools_remote_$pid" >/dev/null
}
web() { node "$D/web.js" "$1"; }
# Lo que tiene que quedarse igual: todo menos cuándo se guardó.
FOTO='(()=>{const s=JSON.parse(localStorage.getItem("split.state.v1"));let t="";const v=o=>{if(o&&typeof o==="object"){Object.keys(o).sort().forEach(k=>{t+=k+":";v(o[k])})}else t+=JSON.stringify(o)+";"};v(s);let h=0;for(const c of t)h=(h*31+c.charCodeAt(0))>>>0;return [h,t.length,s.transactions.length,s.accounts.map(a=>a.id+"="+Store.accountBalance(a.id)).join(" ")].join(" | ")})()'
adb uninstall $P >/dev/null 2>&1
adb install -r "$VIEJA"; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 9; conecta
echo "versión: $(web 'Updater.VERSION')"
web 'Store.reset();0' >/dev/null; sleep 1; web 'Store.runRecurring();Store.save();0' >/dev/null; sleep 9
# Los datos de ejemplo nacen con un esquema viejo y la propia versión publicada los
# pone al día al reabrirse. Se reabre, que es como los tiene quien la usa.
adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 10; conecta
ANTES="$(web "$FOTO")"; echo "antes:   $ANTES"
adb install -r "$NUEVA"; adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 10; conecta
echo "versión: $(web 'Updater.VERSION')"
LUEGO="$(web "$FOTO")"; echo "después: $LUEGO"
if [ "${3:-}" = sin-avisos ]; then
  B="$(web '[Banco.hay(),(App.ve("ajustes"),document.body.innerText.includes("Avisos del banco")),Updater.apkFrom({assets:[{name:"avisos-split.apk",browser_download_url:"a"},{name:"split.apk",browser_download_url:"n"}]})].join(" ")')"
  echo "banco: $B"; [ "$B" = '"false false n"' ] || { echo "::error::La versión normal enseña cosas del banco"; exit 1; }
fi
if [ "${3:-}" = tienda ]; then
  B="$(web '[Updater.deTienda(),Banco.hay(),(App.ve("ajustes"),document.body.innerText.includes("Buscar actualizaciones"))].join(" ")')"
  echo "tienda: $B"; [ "$B" = '"true true false"' ] || { echo "::error::La versión de la tienda no es como debe"; exit 1; }
fi
adb uninstall $P >/dev/null 2>&1
[ -n "$ANTES" ] && [ "$ANTES" = "$LUEGO" ] && echo "LOS DATOS SON LOS MISMOS" || { echo "::error::Los datos han cambiado al actualizar"; exit 1; }
