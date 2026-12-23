/* Monta la web en `sitio/`: la misma app más lo que un navegador necesita
   para instalarla y abrirla sin conexión.

     node herramientas/web.js

   No compila nada. Copia los archivos tal cual, añade cuatro etiquetas a la
   cabecera y escribe la lista de lo que hay que guardar. */

const fs = require("fs"), path = require("path"), crypto = require("crypto");
const RAIZ = path.resolve(__dirname, ".."), SITIO = path.join(RAIZ, "sitio");

fs.rmSync(SITIO, { recursive: true, force: true });
fs.mkdirSync(SITIO, { recursive: true });
["css", "js", "fonts", "img", "vendor"].forEach((c) => fs.cpSync(path.join(RAIZ, c), path.join(SITIO, c), { recursive: true }));
fs.cpSync(path.join(RAIZ, "web", "iconos"), path.join(SITIO, "iconos"), { recursive: true });
fs.copyFileSync(path.join(RAIZ, "web", "manifest.webmanifest"), path.join(SITIO, "manifest.webmanifest"));

const CABEZA = `  <meta name="split-web" content="1">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="apple-touch-icon" href="iconos/apple.png">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Split">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
</head>`;
const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
if (!html.includes("</head>")) throw new Error("index.html sin cabecera");
fs.writeFileSync(path.join(SITIO, "index.html"), html.replace("</head>", CABEZA));

const lista = [];
(function mira(dir) {
  fs.readdirSync(dir).sort().forEach((n) => {
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) return mira(p);
    if (!/\.md$/.test(n)) lista.push(path.relative(SITIO, p).split(path.sep).join("/"));
  });
})(SITIO);
const h = crypto.createHash("sha256");
lista.forEach((f) => h.update(f).update(fs.readFileSync(path.join(SITIO, f))));
const version = (fs.readFileSync(path.join(RAIZ, "js", "update.js"), "utf8").match(/VERSION = "([\d.]+)"/) || [])[1];
const sw = fs.readFileSync(path.join(RAIZ, "web", "sw.js"), "utf8")
  .replace("__VERSION__", "split-" + version + "-" + h.digest("hex").slice(0, 10))
  .replace("__ARCHIVOS__", JSON.stringify(lista));
fs.writeFileSync(path.join(SITIO, "sw.js"), sw);
console.log("Web " + version + " en sitio/: " + lista.length + " archivos");
