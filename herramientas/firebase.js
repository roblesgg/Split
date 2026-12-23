/* Trae Firebase a vendor/firebase/, para que la app no dependa de ningún
   servidor de Google para cargar su código:

     npm pack firebase@13.5.1 && tar -xf firebase-*.tgz
     node herramientas/firebase.js ./package

   Solo se copian los tres módulos que usa Split y se cambia de dónde sacan
   el primero: de gstatic.com a la carpeta de al lado. No se toca nada más.
   No corre nunca al abrir la app ni al compilar. */

const fs = require("fs"), path = require("path");
const de = process.argv[2];
if (!de) { console.error("Falta la carpeta del paquete"); process.exit(1); }
const a = path.join(__dirname, "..", "vendor", "firebase");
fs.mkdirSync(a, { recursive: true });
["app", "auth", "firestore"].forEach((m) => {
  let s = fs.readFileSync(path.join(de, "firebase-" + m + ".js"), "utf8");
  s = s.replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-app\.js/g, "./firebase-app.js")
       .replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "\n");
  if (/from\s*"https?:/.test(s)) throw new Error("Queda un import de fuera en " + m);
  fs.writeFileSync(path.join(a, "firebase-" + m + ".js"), s);
});
console.log("Firebase " + require(path.resolve(de, "package.json")).version + " en vendor/firebase");
