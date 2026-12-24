/* Dos aparatos de la misma persona, con navegador de verdad y la nube de
   mentira por medio: encenderlo, elegir, estar a la vez, sin conexión y
   quitarlo. */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FOTOS = path.join(path.dirname(fileURLToPath(import.meta.url)), "capturas");
fs.mkdirSync(FOTOS, { recursive: true });
const TIPO = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png" };
const srv = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TIPO[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
}).listen(8124);

let bien = 0, mal = 0;
const es = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? bien++ : mal++; console.log(ok ? "    ok   " + n : "  FALLA  " + n + "\n           salió    " + JSON.stringify(a) + "\n           esperaba " + JSON.stringify(b)); };
const grupo = (t) => console.log("\n  " + t);
const nav = await chromium.launch();
async function aparato(nombre, conDatos, ancho = 390) {
  const c = await nav.newContext({ viewport: { width: ancho, height: 844 }, hasTouch: ancho < 700 });
  await c.addInitScript(() => { window.NUBE_DE_PRUEBA = true; });
  const p = await c.newPage();
  p.fallos = []; p.nombre = nombre; p.ctx = c;
  p.on("pageerror", (e) => p.fallos.push(String(e)));
  await p.route("**/api.github.com/**", (r) => r.abort());
  await p.goto("http://127.0.0.1:8124/index.html");
  await p.waitForTimeout(400);
  await p.evaluate((d) => { if (d) Store.reset(); Store.setAjuste("avisoCopia", false); Store.setAjuste("guiaAMedias", false); }, conDatos);
  await p.reload();
  await p.waitForTimeout(1500);
  return p;
}
const espera = async (p, fn, arg, n = 20000) => { try { await p.waitForFunction(fn, arg, { timeout: n }); return true; } catch { return false; } };
const a = async (p, acc, v) => { await p.locator('[data-a="' + acc + '"]' + (v ? '[data-v="' + v + '"]' : "") + ":visible").last().click(); await p.waitForTimeout(500); };
const pon = (p, i, v) => p.locator('[data-i="' + i + '"]:visible').last().fill(v);
const foto = async (p, n) => { await p.waitForTimeout(500); await p.screenshot({ path: path.join(FOTOS, "sitios-" + n + ".png") }); };
const texto = (p, r) => p.evaluate((x) => new RegExp(x).test(document.body.innerText), r);
const gasto = (p, n, v) => p.evaluate(([n, v]) => Store.addTx({ kind: "out", amount: v, note: n, categoryId: "comida", accountId: Store.state.accounts[0].id, date: Store.ymd(new Date()) }).id, [n, v]);
const hay = (p, n) => p.evaluate((x) => Store.state.transactions.filter((y) => y.note === x).length, n);
const llega = (p, n) => espera(p, (x) => Store.state.transactions.some((y) => y.note === x), n);
const alDia = (p) => espera(p, () => Sitios.comoVa() === "Al día" && !Store.Sitios.sucias().length);
/* Igual en los dos, sin mirar orden ni lo que es de cada aparato. */
const huella = (p) => p.evaluate(() => {
  const s = JSON.parse(Store.exportJson()), l = (x) => (x || []).slice().sort((m, n) => (m.id < n.id ? -1 : 1));
  const ord = (o) => Array.isArray(o) ? o.map(ord) : o && typeof o === "object" ? Object.fromEntries(Object.keys(o).filter((k) => k !== "attachments").sort().map((k) => [k, ord(o[k])])) : o;
  return JSON.stringify(ord([l(s.accounts), l(s.transactions), l(s.categories), l(s.limites), l(s.recurring), l(s.goals), l(s.apartados), l(s.pendientes), s.ciclo, s.income]));
});
async function entra(p, nuevo) {
  await a(p, "co-correo");
  if (!nuevo) await a(p, "en-modo", "entrar"); else await pon(p, "en-nombre", "Ana");
  await pon(p, "en-correo", "sitios@ejemplo.com");
  await pon(p, "en-clave", "secreta1");
  await a(p, "en-ok");
  return espera(p, () => !!Comp.yo() && App.actual().id === "sitios");
}

grupo("encenderlo");
const A = await aparato("movil", true), B = await aparato("pc", false, 1280);
es("apagado no carga nada de Firebase", await A.evaluate(() => performance.getEntriesByType("resource").some((x) => /firebase/.test(x.name))), false);
await A.evaluate(() => App.ve("ajustes")); await foto(A, "ajustes");
await A.evaluate(() => App.abre("sitios")); await foto(A, "1-apagado");
es("se entra con el correo", await entra(A, true), true);
es("entrar no lo enciende", await A.evaluate(() => Sitios.encendida()), false);
await foto(A, "2-activar");
const antes = await huella(A);
await a(A, "si-enciende");
es("se enciende y sube todo", await alDia(A), true);
es("sin cambiar nada aquí", await huella(A) === antes, true);
await foto(A, "3-al-dia");
await B.evaluate(() => App.abre("sitios")); await foto(B, "pc-1");
es("en el ordenador, el mismo correo", await entra(B, false), true);
await a(B, "si-enciende");
const iguales = async (x, y) => { for (let i = 0; i < 40; i++) { if (await huella(x) === await huella(y)) return true; await x.waitForTimeout(250); } return false; };
es("y sale todo", [await alDia(B), await iguales(A, B)], [true, true]);
await B.evaluate(() => App.ve("inicio")); await foto(B, "pc-2");

grupo("a la vez");
let t0 = Date.now();
await gasto(A, "Churros", 3.5);
es("lo del móvil sale en el ordenador", await llega(B, "Churros"), true);
console.log("         en " + (Date.now() - t0) + " ms");
const id = await gasto(B, "Teclado", 40);
es("y al revés", await llega(A, "Teclado"), true);
await A.evaluate((i) => Store.deleteTx(i), id);
es("borrar, también", await espera(B, (i) => !Store.state.transactions.some((x) => x.id === i), id), true);
await B.evaluate(() => { Store.addLimite({ name: "Caprichos", importe: 80, ambito: "todo", categoryIds: [], accountIds: [] }); });
es("y los límites", await espera(A, () => Store.limites().some((x) => x.name === "Caprichos")), true);
await Promise.all([gasto(A, "Uno", 1), gasto(B, "Dos", 2)]);
es("los dos en el mismo instante", [await llega(A, "Dos"), await llega(B, "Uno")], [true, true]);

grupo("sin conexión y al volver");
await B.ctx.setOffline(true); await B.waitForTimeout(300);
await gasto(B, "En el tren", 5); await gasto(A, "En casa", 6);
await B.evaluate(() => App.abre("sitios")); 
es("lo dice", await espera(B, () => /Sin conexión/.test(Sitios.comoVa())), true);
await foto(B, "pc-sin-red");
await B.ctx.setOffline(false);
es("se junta lo de los dos", [await llega(A, "En el tren"), await llega(B, "En casa")], [true, true]);
await B.reload(); await B.waitForTimeout(1500);
es("cerrar y abrir sigue al día", await alDia(B), true);
await alDia(A);
es("y los dos iguales", await iguales(A, B), true);
const n = await A.evaluate(() => Store.state.transactions.length);
await B.evaluate(() => { localStorage.removeItem("split.state.v1"); });
await B.goto("about:blank"); await B.goto("http://127.0.0.1:8124/index.html");
es("si un navegador pierde los datos, vuelven", await espera(B, (x) => Store.state.transactions.length === x, n), true);
es("y nadie pierde nada", await A.evaluate(() => Store.state.transactions.length), n);

grupo("cambiar todo y elegir");
await B.evaluate(() => { Store.clearAll(); });
es("vaciar pregunta qué vale", await espera(B, () => App.actual().id === "sitios" && /Qué datos valen/.test(document.body.innerText)), true);
await espera(B, () => /Los de la nube/.test(document.body.innerText)); await foto(B, "pc-elige");
es("y mientras, no se borra nada en el otro", await A.evaluate(() => Store.state.transactions.length), n);
await a(B, "si-elige", "nube"); await a(B, "hoja-si");
es("los de la nube", await espera(B, (x) => Store.state.transactions.length === x, n), true);
const C = await aparato("otro", true);
await gasto(C, "Solo en este", 9);
await C.evaluate(() => App.abre("sitios")); await C.waitForTimeout(600); await entra(C, false); await a(C, "si-enciende");
es("con datos distintos pregunta", await espera(C, () => /Qué datos valen/.test(document.body.innerText) && /Los de la nube/.test(document.body.innerText)), true);
await foto(C, "4-elige");
es("y aún no ha tocado nada", [await hay(C, "Solo en este"), await hay(A, "Solo en este")], [1, 0]);
await a(C, "si-elige", "aqui"); await foto(C, "5-seguro"); await a(C, "hoja-si");
es("los de aquí pasan a los demás", [await llega(A, "Solo en este"), await llega(B, "Solo en este")], [true, true]);
es("y donde se eligió queda copia de lo de la nube", await C.evaluate(() => Store.hayCopiaAntes() && !JSON.parse(localStorage.getItem("split.state.v1.antes")).transactions.some((x) => x.note === "Solo en este")), true);
await alDia(A); await alDia(B); await alDia(C);
es("y los tres iguales", [await iguales(A, C), await iguales(B, C)], [true, true]);

grupo("quitarlo");
await C.evaluate(() => { while (App.vuelve()); App.abre("sitios"); }); await C.waitForTimeout(500);
await a(C, "si-apaga"); await a(C, "hoja-si");
es("solo de uno", [await C.evaluate(() => Sitios.encendida()), await A.evaluate(() => Sitios.encendida())], [false, true]);
const cuantos = await A.evaluate(() => Store.state.transactions.length);
await A.evaluate(() => { while (App.vuelve()); App.abre("sitios"); }); await A.waitForTimeout(500);
await a(A, "si-borra"); await a(A, "hoja-si");
es("de todos", await espera(B, () => !Sitios.encendida()), true);
es("y nadie pierde lo suyo", [await A.evaluate(() => Store.state.transactions.length), await B.evaluate(() => Store.state.transactions.length)], [cuantos, cuantos]);
await gasto(B, "Después", 1); await B.waitForTimeout(1500);
es("ya no sube nada", await A.evaluate(() => Sitios.mira().then((r) => [r.id, Object.keys(r.partes).length])), ["", 0]);
await a(A, "si-enciende");
es("se puede volver a encender", await alDia(A), true);

grupo("junto con una cuenta compartida");
await A.evaluate(() => Comp.comparte(Store.state.accounts[0].id, false, 0));
await A.waitForTimeout(2500);
await B.evaluate(() => { while (App.vuelve()); App.abre("sitios"); }); await B.waitForTimeout(500);
await a(B, "si-enciende"); await espera(B, () => /Los de la nube/.test(document.body.innerText)); await a(B, "si-elige", "nube"); await a(B, "hoja-si");
es("también viene, y compartida", await espera(B, () => Store.Compartir.compartidas().length === 1 && Comp.comoVa(Store.Compartir.compartidas()[0]) === "Al día"), true);
await gasto(A, "Compra común", 12); await gasto(B, "Pan común", 2);
es("lo apuntado llega", [await llega(B, "Compra común"), await llega(A, "Pan común")], [true, true]);
await A.waitForTimeout(3000);
es("una sola vez", [await hay(A, "Compra común"), await hay(B, "Compra común"), await hay(A, "Pan común"), await hay(B, "Pan común")], [1, 1, 1, 1]);
await alDia(A); await alDia(B);
es("y los dos iguales", await iguales(A, B), true);

es("sin errores", [A.fallos, B.fallos, C.fallos], [[], [], []]);
console.log("\n  " + bien + " bien" + (mal ? ", " + mal + " MAL" : ""));
await nav.close(); srv.close();
process.exit(mal ? 1 : 0);
