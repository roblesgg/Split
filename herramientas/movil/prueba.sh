#!/usr/bin/env bash
# Recorre la app en un emulador y deja capturas en capturas/. La usa el
# workflow «Probar en el móvil»; a mano también vale, con un emulador puesto.
set -u
adb() { timeout 40 "$(type -P adb)" "$@"; }
export -f adb
APK="$1"; P=com.roblesgg.split; D="$(cd "$(dirname "$0")" && pwd)"
mkdir -p capturas
foto() { adb get-state >/dev/null 2>&1 || { echo "EL EMULADOR SE HA CAÍDO antes de $1"; exit 1; }; adb exec-out screencap -p > "capturas/$1.png"; echo "· $1"; }
conecta() {
  local pid; for _ in $(seq 1 30); do pid=$(adb shell pidof $P | tr -d '\r'); [ -n "$pid" ] && break; sleep 1; done
  adb forward --remove-all >/dev/null 2>&1; adb forward tcp:9222 "localabstract:webview_devtools_remote_$pid" >/dev/null
}
web() { node "$D/web.js" "$1"; }
toca() { adb shell input tap "$1" "$2"; }
dp() { echo $(( $1 * DENS / 160 )); }
DENS=$(adb shell wm density | grep -oE '[0-9]+' | tail -1)
adb logcat -c
timeout 180 "$(type -P adb)" install -r -g "$APK"
adb shell appops set $P SCHEDULE_EXACT_ALARM allow || true
adb shell appwidget grantbind --package $P --user 0 || true

adb shell am start -W -n $P/.MainActivity; sleep 3; foto 01-arranque; sleep 5; conecta
foto 02-guia
# La bienvenida entera, a toques y en el WebView de verdad.
web "(async()=>{const w=n=>new Promise(r=>setTimeout(r,n)),t=async(a,v)=>{const b=document.querySelector('.guia [data-a=\"gu-'+a+'\"]'+(v?'[data-v=\"'+v+'\"]':''));if(!b)throw Error('no veo '+a+' '+v);b.click();await w(500)};await t('sigue');await t('ficha','Ahorros');await t('sigue');await t('tecla','9');await t('sigue');await t('mes','cobro');await t('corte','25');await t('sigue');await t('sigue');return [...document.querySelectorAll('.guia__op')].map(x=>x.dataset.v).join()})()"
sleep 1; foto 02a-guia-copia
web "(async()=>{const w=n=>new Promise(r=>setTimeout(r,n)),t=async(a,v)=>{document.querySelector('.guia [data-a=\"gu-'+a+'\"]'+(v?'[data-v=\"'+v+'\"]':'')).click();await w(700)};await t('copia','no');await t('sigue');await t('sigue');const t0=Date.now();while(document.querySelector('.guia')&&Date.now()-t0<12000)await w(100);const ms=Date.now()-t0,c=Store.state.accounts[0],r=[c.name,c.opening,Store.diaDeCorte(),document.querySelectorAll('.guia').length];return JSON.stringify(r)==='[\"Ahorros\",9,25,0]'?'BIENVENIDA BIEN, se quita en '+ms+' ms':'BIENVENIDA MAL '+JSON.stringify(r)})()"
foto 02b-guia-hecha
web "Store.reset(); Store.setAjuste('avisoCopia',false); localStorage.getItem('split.state.v1').length"
# El WebView tarda unos segundos en bajar los datos al disco.
sleep 8; web "setTimeout(()=>location.reload(),200)"; sleep 7; conecta
foto 03-inicio
web "JSON.stringify({t:getComputedStyle(document.documentElement).getPropertyValue('--safe-t-native'),b:getComputedStyle(document.documentElement).getPropertyValue('--safe-b-native'),w:innerWidth,h:innerHeight,ua:navigator.userAgent})"
web "Capacitor.Plugins.Sistema.puede()"
web "(async()=>{let c=Capacitor.Plugins.Copia;let g=await c.guardar({dia:'2026-12-23',fuera:true,texto:Store.exportJson()});let l=await c.listar();let t=await c.leer({id:l.copias[0].id});return [g,l,t.texto.length===Store.exportJson().length||t.texto.length]})()"
web "Widgets.publicar()"; sleep 1
adb shell am start -n $P/.PruebaWidgets; sleep 4; foto 10-widgets
toca $(dp 72) $(dp 212); sleep 0.15; foto 11-pulsando; sleep 1.5; foto 12-apuntado; sleep 9; foto 13-vuelve
toca $(dp 160) $(dp 212); sleep 2; toca $(dp 160) $(dp 200); sleep 1.2; foto 13a-deshecho; adb shell run-as $P cat shared_prefs/split.cola.xml
toca $(dp 258) $(dp 513); sleep 3; foto 13b-ojo; toca $(dp 258) $(dp 513); sleep 2
adb shell am start -n $P/.PruebaWidgets --es otros si --activity-clear-task; sleep 12; foto 14-otros
adb shell cmd uimode night yes; sleep 3
adb shell am start -n $P/.PruebaWidgets --activity-clear-task; sleep 12; foto 16-noche
toca $(dp 170) $(dp 135); sleep 2; foto 17-rapido-noche
adb shell cmd uimode night no; sleep 3
adb shell am start -n $P/.PruebaWidgets --activity-clear-task; sleep 8
W=$(adb shell wm size | grep -oE '[0-9]+x' | tr -d x | tail -1)
# En un emulador lento la ventana tarda: se toca otra vez solo si no está.
for _ in 1 2 3 4; do
  toca $(dp 170) $(dp 135); sleep 4
  adb shell rm -f /sdcard/u.xml; adb shell uiautomator dump /sdcard/u.xml >/dev/null
  adb shell cat /sdcard/u.xml 2>/dev/null | grep -q "Guardar en" && break
  echo "la ventana del widget aún no está. Se ve:"
  adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -3
  adb shell cat /sdcard/u.xml 2>/dev/null | grep -oE '(text|content-desc)="[^"]+"' | head -6
  adb logcat -d | grep -E "START u0|ANR in|Reason:|Displayed com.robles|Force removing|has died|FATAL" | tail -14
  # Lo que haya tapado el escritorio de mentira se quita y se vuelve a abrir.
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1
  adb shell am start -n $P/.PruebaWidgets --activity-clear-task >/dev/null; sleep 10
done
foto 18-rapido
pulsa() { local b; b=$(adb shell cat /sdcard/u.xml | tr '>' '\n' | grep -E "(text|content-desc)=\"$1\"" | head -1 | grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' '); set -- $b; [ $# -ge 4 ] && toca $(( ($1+$3)/2 )) $(( ($2+$4)/2 )) || echo "no veo eso"; }
pulsa 1; pulsa 2; pulsa ,; pulsa 5; sleep 0.6; foto 19-rapido-125
# Sin categoría no se guarda.
pulsa "Guardar en .*"; sleep 0.8
adb shell run-as $P cat shared_prefs/split.cola.xml 2>/dev/null | grep -q 1250 && { echo "::error::El widget guarda sin categoría"; exit 1; }
pulsa "Comida"; sleep 0.6; pulsa "Guardar en .*"; sleep 1.2; foto 20-guardado
adb shell run-as $P cat shared_prefs/split.cola.xml | tee /tmp/cola.txt
grep -q 1250 /tmp/cola.txt || { echo "::error::El widget no guarda con la categoría puesta"; exit 1; }
adb shell am start -W -n $P/.MainActivity; sleep 4; conecta; foto 21-recogido
web "JSON.stringify(Store.state.transactions.slice(0,3).map(t=>[t.id,t.amount,t.note,t.categoryId,t.accountId,t.date,t.time]))"
adb shell run-as $P cat shared_prefs/split.cola.xml
web "Capacitor.Plugins.Recordatorio.programar({avisos:[{rec:Store.state.recurring[0].id,pendiente:'',cuando:Date.now()+9000,pregunta:true,titulo:'Luz, mañana',texto:'¿Cuánto es? Suele ser 43,00 €.'}]})"
adb shell input keyevent 3; sleep 14
adb shell cmd statusbar expand-notifications; sleep 2; foto 22-aviso
adb shell cmd statusbar collapse; adb shell am start -W -n $P/.MainActivity; sleep 3
web "App.desdeFuera({abrir:'aviso',id:Store.state.recurring[0].id,posponer:'si'});0"; sleep 2; foto 23-posponer
adb shell input keyevent 4; sleep 1; adb shell input keyevent 4; sleep 1
web "App.abre('programado',{});0"; sleep 1; web "document.querySelector('[data-i=pr-nombre]').focus()"; sleep 0.5
T=$(adb shell dumpsys input_method | grep -c "mInputShown=true"); toca $(dp 80) $(dp 215); sleep 2; foto 24-teclado; echo "teclado: $T"
adb shell input keyevent 4; sleep 1
web "Store.setTheme('dark');App.temaAlMovil();while(App.vuelve());App.ve('inicio');App.repinta();0"; sleep 5; foto 25-oscuro
for i in 1 2 3 4; do adb shell input keyevent 4; sleep 0.8; done; foto 26-atras-sale
adb shell am start -n $P/.PruebaWidgets --es vistas si --activity-clear-task; sleep 3
adb pull /sdcard/Android/data/$P/files/ capturas/vistas || true
adb logcat -d | grep -E "PRUEBA|AndroidRuntime: |FATAL|RemoteViews|Capacitor/Console| W Split|AppWidget" | tail -120 > capturas/registro.txt
grep -E "FATAL|AndroidRuntime" capturas/registro.txt | head -40 || true
exit 0
