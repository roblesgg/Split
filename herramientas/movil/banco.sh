#!/usr/bin/env bash
# Los avisos del banco, de verdad: se da el permiso, se manda un aviso como lo
# mandaría un banco y se mira que Split lo entienda, pregunte y lo apunte. Va
# después de prueba.sh, con la app ya instalada y con datos de ejemplo; con un
# APK detrás, la instala y los pone ella.
set -u
adb() { timeout 40 "$(type -P adb)" "$@"; }
export -f adb
P=com.roblesgg.split; D="$(cd "$(dirname "$0")" && pwd)"; MAL=0
mkdir -p capturas
foto() { adb exec-out screencap -p > "capturas/$1.png"; echo "· $1"; }
conecta() {
  local pid; for _ in $(seq 1 30); do pid=$(adb shell pidof $P | tr -d '\r'); [ -n "$pid" ] && break; sleep 1; done
  adb forward --remove-all >/dev/null 2>&1; adb forward tcp:9222 "localabstract:webview_devtools_remote_$pid" >/dev/null
}
web() { node "$D/web.js" "$1"; }
avisa() { adb shell "cmd notification post -S bigtext -t '$1' $3 '$2'" >/dev/null; sleep 3; }
cola() { adb shell run-as $P cat shared_prefs/split.banco.xml | sed 's/&quot;/"/g' | grep -o 'name="cola">.*</string>'; }
dice() { if echo "$2" | grep -qE "$3"; then echo "  bien  $1"; else echo "  MAL   $1"; echo "        $2"; MAL=1; fi; }
boton() { # pulsa lo que ponga eso; con un segundo dato, tira de ello hacia abajo
  local MODO="${2:-}"; adb shell uiautomator dump /sdcard/u.xml >/dev/null
  local b; b=$(adb shell cat /sdcard/u.xml | tr '>' '\n' | grep -E "(text|content-desc)=\"$1\"" | head -1 | grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' '); set -- $b "$1"
  if [ $# -lt 5 ]; then echo "        no veo «${!#}»"; return; fi
  local x=$(( ($1+$3)/2 )) y=$(( ($2+$4)/2 ))
  if [ -n "$MODO" ]; then adb shell input swipe $x $y $x $((y+450)) 400; else adb shell input tap $x $y; fi
}

[ $# -gt 0 ] && timeout 180 "$(type -P adb)" install -r -g "$1"
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 8; conecta
[ $# -gt 0 ] && { web "Store.reset(); Store.setAjuste('avisoCopia',false); 0"; sleep 8; web "setTimeout(()=>location.reload(),200);0"; sleep 7; conecta; }
web "Store.setTheme('light');App.temaAlMovil();0"
dice "sin permiso lo dice" "$(web "Capacitor.Plugins.Banco.estado().then(r=>JSON.stringify(r))")" 'permiso.{1,4}:false'
dice "ve las apps del móvil" "$(web "Capacitor.Plugins.Banco.instaladas().then(r=>'hay '+r.apps.length)")" 'hay [1-9]'
adb shell cmd notification allow_listener $P/$P.BancoServicio; sleep 3
dice "y con permiso también" "$(web "Capacitor.Plugins.Banco.estado().then(r=>JSON.stringify(r))")" 'permiso.{1,4}:true'

adb shell input keyevent 3; sleep 1
avisa "BBVA" "Compra de 9,99 € en AMAZON" uno
dice "de una app sin elegir no guarda nada" "$(cola; echo fin)" '^fin$'
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 3; conecta
web "Banco.guarda({apps:{'com.android.shell':{nombre:'Mi Banco',cuenta:Store.state.accounts[0].id}}}).then(()=>Widgets.publicar()).then(()=>'ok')"; sleep 2
N0=$(web "Store.state.transactions.length" | grep -oE '[0-9]+' | tail -1)
adb shell input keyevent 3; sleep 1

# La barra limpia, para que el aviso salga solo y con sus botones a la vista.
adb shell cmd statusbar expand-notifications; sleep 2; boton "Clear all"; sleep 2; adb shell cmd statusbar collapse; sleep 1

avisa "BBVA" "Compra de 12,57 € en MERCADONA 0231 MURCIA. Saldo disponible: 1.234,56 €" dos
dice "entiende la compra" "$(cola)" '"cent":1257.*"nota":"Mercadona"'
avisa "BBVA" "Compra de 12,57 € en MERCADONA 0231 MURCIA. Saldo disponible: 1.234,56 €" dos
dice "el mismo aviso repetido no cuenta dos veces" "$(cola | grep -o '"id"' | wc -l)" '^1$'
avisa "BBVA" "Tu codigo es 445566 para la compra de 80,00 € en FNAC" tres
dice "un código no es un gasto" "$(cola | grep -o '"id"' | wc -l)" '^1$'
adb shell cmd statusbar expand-notifications; sleep 3; foto 30-pregunta
adb shell uiautomator dump /sdcard/u.xml >/dev/null
adb shell cat /sdcard/u.xml | grep -q 'text="Apuntar"' || { boton "Mercadona, 12.*" arrastra; sleep 2; foto 30b-abierta; }
boton "Apuntar"; sleep 2; foto 31-apuntado
dice "queda apuntado para la app" "$(adb shell run-as $P cat shared_prefs/split.cola.xml)" '1257.*comida'
boton "Deshacer"; sleep 2
dice "y se puede deshacer" "$(cola)" '"cent":1257'
dice "sin dejarlo apuntado" "$(adb shell run-as $P cat shared_prefs/split.cola.xml | grep -c 1257)" '^0'
adb shell cmd statusbar collapse; sleep 1
avisa "Bizum" "Has recibido un Bizum de 5,00 € de LUCIA P." cuatro
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 5; conecta; foto 32-inicio
web "App.abre('delbanco',{});0"; sleep 2; foto 33-lista
web "document.querySelectorAll('[data-a=bk-si]').forEach((b,i,l)=>{if(i===l.length-1)b.click()});0"; sleep 2; foto 34-tras
dice "desde la app se apunta uno" "$(web "'mas '+(Store.state.transactions.length-$N0)")" 'mas 1'
dice "y queda uno esperando" "$(cola | grep -o '"id"' | wc -l)" '^1$'
web "App.vuelve();App.abre('banco',{});0"; sleep 2; foto 35-ajustes
adb shell cmd notification disallow_listener $P/$P.BancoServicio
adb logcat -d | grep -E "FATAL|AndroidRuntime" | head -20
exit $MAL
