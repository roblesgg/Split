<a href="https://dripdev.dev"><img src="docs/readme/dripdev.png" alt="Un producto de DripDev" width="100%"></a>

<p align="center">
  <img src="docs/readme/portada.png" alt="Split: todo tu dinero en una cifra, y lo que falta por pagar" width="100%">
</p>

<p align="center">
  <a href="https://github.com/roblesgg/split/releases/latest"><img src="https://img.shields.io/github/v/release/roblesgg/split?style=for-the-badge&label=descargar&color=E39162" alt="Descargar la última versión"></a>
  <img src="https://img.shields.io/badge/Android-APK-12151A?style=for-the-badge&logo=android&logoColor=E39162" alt="Android">
  <img src="https://img.shields.io/badge/sin_build-12151A?style=for-the-badge" alt="Sin build">
</p>

**Split** te dice en diez segundos cómo vas: todo tu dinero en una cifra, cuánto te queda de cada límite y qué falta por pagar.

**Tus cuentas viven en tu móvil.** Sin registro y sin anuncios. Solo sube algo si compartes una cuenta o si activas tenerlas en varios dispositivos.

<p align="center">
  <img src="docs/readme/capturas.png" alt="Inicio, límites, apuntar un gasto y una cuenta de noche" width="100%">
</p>

## Qué hace

**Apuntar es lo primero.** Tres toques desde la app, uno desde el widget. Gasto, ingreso o traspaso, con tus categorías y subcategorías, y la foto del ticket si quieres.

**Los límites son tuyos.** De un día a un año, con las categorías y las cuentas que elijas. Te avisa al 85 % y si te pasas, pero nunca bloquea nada.

**Los recibos se apuntan solos.** O te preguntan antes el importe, si cambia cada mes. Los puedes posponer, saltar o marcar como hechos antes de que toque.

**Tu banco avisa y Split lo deja listo.** Lee los avisos de las apps que elijas, entiende cuánto y dónde, y te pregunta si lo apunta. Todo pasa en tu móvil. Va en una descarga aparte.

**Una cuenta entre varios.** Mandas un código y apuntáis juntos, en tiempo real y sabiendo quién puso cada cosa. Compartís todo lo de esa cuenta: categorías, recibos, límites y apartados. De las demás no se ve nada, y sin conexión también se puede apuntar.

**En todos tus dispositivos, si quieres.** Lo activas y tus cuentas salen iguales en el móvil, el ordenador y el iPhone. Sin conexión se apunta igual.

**Tu mes empieza cuando cobras.** Si cobras el 25, la app entera cuenta del 25 al 24.

**Tus cifras, solo para ti.** Un ojo que las tapa todas, bloqueo con huella o PIN, y una copia que se guarda sola cada vez que cambias algo.

Y además: varias cuentas, apartados, metas de ahorro, cobros por horas, catorce pagas, etiquetas, y un análisis de en qué se va el dinero.

## En la pantalla de inicio

<p align="center">
  <img src="docs/readme/widgets.png" alt="Los widgets de Split y la ventana rápida para añadir un gasto" width="100%">
</p>

Cinco widgets de cristal que se estiran, se encogen y se dan la vuelta al tocarlos. Lo que apuntas desde ellos se puede deshacer en el momento.

## Descárgala

- **Android:** baja `split.apk` de la [última versión](https://github.com/roblesgg/split/releases/latest) y ábrelo. Para que lea los avisos del banco hace falta `avisos-split.apk`, que Google Play Protect suele bloquear al bajarlo con el navegador: su sistema antifraude no deja instalar así ninguna app que lea notificaciones. A partir de ahí, la app te avisa cuando hay otra nueva y se actualiza sin perder nada.
- **iPhone:** abre [split.dripdev.dev](https://split.dripdev.dev) en Safari, toca Compartir y «Añadir a pantalla de inicio». Hazlo antes de apuntar nada.
- **Ordenador:** abre [split.dripdev.dev](https://split.dripdev.dev). Puedes instalarla desde el propio navegador, y funciona sin conexión.

## Hecho con

HTML, CSS y JavaScript. **Sin build y sin npm.** El APK empaqueta la misma web. Las cuentas compartidas usan Firebase, que va dentro de la app y solo se carga si compartes algo.

<details>
<summary><b>Para desarrollar</b></summary>

<br>

Abre `index.html` en el navegador. Si bloquea el almacenamiento desde `file://`:

```bash
npx serve .
```

- Cómo está pensada cada pantalla y cada cálculo: [`docs/DISENO.md`](docs/DISENO.md)
- Las pruebas: `node tests/run.js`. En GitHub, además, se instala encima de la versión publicada en un Android emulado y se comprueba que los datos siguen igual
- Las cuentas compartidas se prueban aparte, con dos móviles a la vez y una nube de mentira: `cd tests/nube && npm install && npm run todo`
- Cómo se genera el APK: [`packaging/README.md`](packaging/README.md)
- Las capturas de arriba son de la app real con sus datos de ejemplo (`js/data/demo.js`).

</details>

---

<p align="center"><sub>Un producto de <a href="https://dripdev.dev"><b>DripDev</b></a> · hecho por Álvaro Robles</sub></p>
