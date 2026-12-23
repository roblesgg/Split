#!/usr/bin/env bash
# Las cuentas compartidas dentro del Android de verdad: que Firebase cargue en
# el WebView, que quien no comparte no lo cargue y que las piezas de Android
# contesten. No entra con ningún usuario ni escribe nada en la nube.
set -u
adb() { timeout 40 "$(type -P adb)" "$@"; }
P=com.roblesgg.split; D="$(cd "$(dirname "$0")" && pwd)"; MAL=0
mkdir -p capturas
web() { node "$D/web.js" "$1"; }
dice() { if echo "$2" | grep -qE "$3"; then echo "  bien  $1"; else echo "  MAL   $1"; echo "        $2"; MAL=1; fi; }
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 5
pid=$(adb shell pidof $P | tr -d '\r'); adb forward --remove-all >/dev/null 2>&1
adb forward tcp:9222 "localabstract:webview_devtools_remote_$pid" >/dev/null
dice "quien no comparte no carga nada" "$(web "performance.getEntriesByType('resource').filter(x=>/firebase/.test(x.name)).length")" '^0$'
dice "la nube carga dentro de la app" "$(web "Nube.cargar().then(()=>'cargada',e=>'no: '+e)")" 'cargada'
dice "y dice que no hay nadie dentro" "$(web "new Promise(r=>Nube.alCambiar(u=>r(u?'hay alguien':'nadie')))")" 'nadie'
dice "Google contesta sin tumbar la app" "$(web "Capacitor.Plugins.Entrar.google({}).then(()=>'raro',e=>'contesta: '+e.code)")" 'contesta: sin-cliente'
dice "la pantalla se abre" "$(web "App.abre('compartidas'),new Promise(r=>setTimeout(()=>r(App.actual().id+' '+/Con mi correo|Entrar con mi correo/.test(document.body.innerText)),1500))")" 'compartidas true'
adb exec-out screencap -p > capturas/40-compartidas.png
exit $MAL
