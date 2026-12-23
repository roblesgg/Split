<a href="https://dripdev.dev"><img src="docs/readme/dripdev.png" alt="Un producto de DripDev" width="100%"></a>

<p align="center">
  <img src="docs/readme/portada.png" alt="split: reparte tu sueldo y mira qué pasa con tu dinero" width="100%">
</p>

<p align="center">
  <a href="https://github.com/roblesgg/split/releases/latest"><img src="https://img.shields.io/github/v/release/roblesgg/split?style=for-the-badge&label=descargar&color=00B8A0" alt="Descargar la última versión"></a>
  <img src="https://img.shields.io/badge/Android-APK-12151A?style=for-the-badge&logo=android&logoColor=00E699" alt="Android">
  <img src="https://img.shields.io/badge/dependencias-0-12151A?style=for-the-badge" alt="Sin dependencias">
</p>

**Split** te dice en diez segundos cómo vas. Todo tu dinero en una cifra, cuenta a cuenta, y lo que falta por pagar.

**Nada sale de tu móvil.** Sin cuentas, sin servidores, sin anuncios.

<p align="center">
  <img src="docs/readme/capturas.png" alt="Inicio, límites, apuntar un gasto y una cuenta de noche" width="100%">
</p>

## Qué puedes hacer

| | |
|---|---|
| **Apuntar en tres toques** | Gasto, ingreso o traspaso. O de uno, desde el widget. |
| **Límites a tu medida** | De un día a un año, con las categorías y las cuentas que elijas. Avisan, no bloquean. |
| **Pagos programados** | Se apuntan solos o te preguntan el importe. Se posponen, se saltan o se marcan antes. |
| **Tu mes empieza cuando cobras** | Si cobras el 25, la app entera cuenta del 25 al 24. |
| **Varias cuentas** | Banco, hucha, efectivo, con traspasos, apartados y metas. |
| **Un ojo que lo tapa todo** | Y bloqueo con huella o PIN. |
| **Análisis** | Tu ahorro mes a mes, en qué se va y la proyección del mes. |
| **Widgets de cristal** | Añadir gasto, tu dinero, tus límites y lo próximo. |

## Descárgala

- **Android:** baja `split.apk` de la [última versión](https://github.com/roblesgg/split/releases/latest) y ábrelo. La app te avisa cuando hay otra nueva.
- **Ordenador:** descarga el repositorio y abre `index.html`. Ya está.

## Hecho con

HTML, CSS y JavaScript. **Sin build, sin npm, sin dependencias.** El APK empaqueta la misma web.

<details>
<summary><b>Para desarrollar</b></summary>

<br>

Abre `index.html` en el navegador. Si bloquea el almacenamiento desde `file://`:

```bash
npx serve .
```

- Cómo está pensada cada pantalla y cada cálculo: [`docs/DISENO.md`](docs/DISENO.md)
- Cómo se genera el APK: [`packaging/README.md`](packaging/README.md)
- Las capturas de arriba son de la app real con sus datos de ejemplo (`js/data/demo.js`).

</details>

---

<p align="center"><sub>Un producto de <a href="https://dripdev.dev"><b>DripDev</b></a> · hecho por Álvaro Robles</sub></p>
