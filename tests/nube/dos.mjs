/* Dos móviles de verdad —dos navegadores, cada uno con sus datos— y la nube
   de mentira por medio. Todo a toques, como lo haría una persona. */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FOTOS = path.join(path.dirname(fileURLToPath(import.meta.url)), "capturas");
fs.mkdirSync(FOTOS, { recursive: true });
const TIPO = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TIPO[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
}).listen(8123);

let bien = 0, mal = 0;
const es = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? bien++ : mal++; console.log(ok ? "    ok   " + n : "  FALLA  " + n + "\n           salió    " + JSON.stringify(a) + "\n           esperaba " + JSON.stringify(b)); };
const grupo = (t) => console.log("\n  " + t);

const nav = await chromium.launch();
async function movil(nombre) {
  const c = await nav.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await c.addInitScript(() => { window.NUBE_DE_PRUEBA = true; });
  const p = await c.newPage();
  p.fallos = []; p.nombre = nombre; p.ctx = c;
  p.on("pageerror", (e) => p.fallos.push(String(e)));
  await p.route("**/api.github.com/**", (r) => r.abort());
  await p.goto("http://127.0.0.1:8123/index.html");
  await p.waitForTimeout(400);
  await p.evaluate(() => { Store.reset(); Store.setAjuste("avisoCopia", false); });
  await p.reload();
  await p.waitForTimeout(1500);
  return p;
}
const espera = async (p, fn, arg, n = 15000) => { try { await p.waitForFunction(fn, arg, { timeout: n }); return true; } catch { return false; } };
const a = async (p, acc) => { await p.locator('[data-a="' + acc + '"]:visible').last().click(); await p.waitForTimeout(500); };
const pon = (p, i, v) => p.locator('[data-i="' + i + '"]:visible').last().fill(v);
const foto = (p, n) => p.screenshot({ path: path.join(FOTOS, n + ".png") });
const saldo = (p, n) => p.evaluate((x) => { const c = Store.state.accounts.find((y) => y.name === x && !y.vieja); return c ? Store.accountBalance(c.id) : null; }, n);
const hay = (p, t) => p.evaluate((x) => Store.state.transactions.filter((y) => y.note === x).length, t);
const apunta = (p, n, v, cta) => p.evaluate(([n, v, cta]) => { const c = Store.state.accounts.find((x) => x.name === cta); return Store.addTx({ kind: "out", amount: v, note: n, categoryId: "comida", accountId: c.id, date: Store.ymd(new Date()) }).id; }, [n, v, cta]);

async function crea(p, correo) {
  await a(p, "co-correo");
  await pon(p, "en-nombre", p.nombre);
  await pon(p, "en-correo", correo);
  await pon(p, "en-clave", "secreta1");
  await foto(p, "entrar-" + p.nombre);
  await a(p, "en-ok");
  return espera(p, () => !!Comp.yo() && App.actual().id !== "entrar");
}

const A = await movil("Ana"), B = await movil("Bea");
const CTA = await A.evaluate(() => Store.cuentasVivas()[0].name), otra = await A.evaluate(() => Store.cuentasVivas()[1].id);

grupo("compartir");
es("sin compartir nada no se carga Firebase", await A.evaluate(() => performance.getEntriesByType("resource").some((x) => /firebase/.test(x.name))), false);
await A.evaluate((n) => { App.abre("cuenta", { id: Store.state.accounts.find((x) => x.name === n).id }); }, CTA); await A.waitForTimeout(700);
await a(A, "ve-compartir"); await foto(A, "compartir-1");
es("Ana crea su usuario", await crea(A, "ana@ejemplo.com"), true);
await A.waitForTimeout(600); await foto(A, "compartir-2");
const antes = await saldo(A, CTA);
await a(A, "co-ya");
es("sale el código", await espera(A, () => !!document.querySelector(".codigo__n")), true);
await A.waitForTimeout(600); await foto(A, "codigo");
const codigo = (await A.locator(".codigo__n").textContent()).trim();
await A.evaluate(() => App.cierraHojas()); await A.waitForTimeout(500);
es("sube todo", await espera(A, () => { const c = Store.Compartir.compartidas()[0], r = Store.Compartir.porSubir(c.compartida); return r && !r.pon.length && !Comp.estado.subiendo[c.compartida]; }, null, 30000), true);

grupo("unirse");
await B.evaluate(() => App.abre("compartidas")); await B.waitForTimeout(600); await foto(B, "compartidas-1");
es("Bea crea el suyo", await crea(B, "bea@ejemplo.com"), true);
await B.waitForTimeout(600);
await a(B, "co-codigo"); await pon(B, "hoja-texto", "MAL"); await a(B, "hoja-si"); await B.waitForTimeout(700);
es("un código malo lo dice", await B.evaluate(() => /código no vale/.test(document.body.innerText)), true);
await a(B, "co-codigo"); await pon(B, "hoja-texto", codigo.toLowerCase()); await a(B, "hoja-si");
es("pregunta antes de entrar", await espera(B, () => /Entrar en/.test((document.querySelector(".hoja__t") || {}).textContent || "")), true);
await B.waitForTimeout(500); await foto(B, "entrar-en");
await B.evaluate(() => { Store.state.accounts.forEach((x) => { x.vieja = true; }); });
await a(B, "hoja-si");
es("y ya la tiene", await espera(B, (n) => App.actual().id === "cuenta" && Store.state.accounts.some((x) => x.compartida && x.name === n), CTA), true);
es("con el mismo saldo", await espera(B, (v) => Math.abs(Store.accountBalance(Store.Compartir.compartidas()[0].id) - v) < 0.001, antes, 30000), true);
await B.waitForTimeout(1500); await foto(B, "cuenta-bea");
es("y nada de las otras cuentas", await B.evaluate((id) => Store.state.accounts.length === 1 + Store.state.accounts.filter((x) => x.vieja).length, otra), true);

grupo("a la vez");
let t0 = Date.now();
await apunta(B, "Pan de Bea", 2.5, CTA).catch(() => 0);
const idB = await B.evaluate(() => { const c = Store.Compartir.compartidas()[0]; return Store.addTx({ kind: "out", amount: 3.75, note: "Churros", categoryId: "comida", accountId: c.id, date: Store.ymd(new Date()) }).id; });
es("lo de Bea le llega a Ana", await espera(A, () => Store.state.transactions.some((x) => x.note === "Churros" && x.quien === "Bea")), true);
console.log("         en " + (Date.now() - t0) + " ms");
await A.waitForTimeout(500); await foto(A, "aviso");
es("y Ana lo ve en la pantalla", await A.evaluate(() => /Bea apuntó/.test(document.body.innerText)), true);
await A.evaluate((id) => App.abre("mov", { id }), idB); await A.waitForTimeout(700); await foto(A, "mov");
es("dice quién lo apuntó", await A.evaluate(() => /Lo apuntó Bea/.test(document.body.innerText)), true);
await a(A, "mov-borra");
es("Ana lo borra y a Bea se le va", await espera(B, () => !Store.state.transactions.some((x) => x.note === "Churros")), true);
await A.locator(".toast button").last().click();
es("y si deshace, vuelve", await espera(B, () => Store.state.transactions.some((x) => x.note === "Churros")), true);

grupo("lo que cuelga de la cuenta");
await A.evaluate(() => {
  const c = Store.Compartir.compartidas()[0].id;
  Store.addLimite({ name: "Caprichos", importe: 80, ambito: "solo", categoryIds: [Store.addCategory({ name: "Churrería", kind: "out", icon: "cup" }).id], accountIds: [c] });
  Store.addApartado({ name: "Fiestas", accountId: c, porCiclo: 20 });
  Store.addRecurring({ kind: "out", note: "Fibra", amount: 30, categoryId: "hogar", accountId: c, day: 1 });
  App.ponerseAlDia();
});
es("a Bea le llegan el límite, el apartado, el programado y la categoría", await espera(B, () => Store.limites().some((x) => x.name === "Caprichos" && x.categoryIds.length === 1 && Store.catById(x.categoryIds[0]).name === "Churrería") &&
  Store.state.apartados.some((x) => x.name === "Fiestas") && Store.state.recurring.some((x) => x.note === "Fibra")), true);
await B.evaluate(() => { App.ponerseAlDia(); Store.updateLimite(Store.limites().find((x) => x.name === "Caprichos").id, { importe: 95 }); Store.updateRecurring(Store.state.recurring.find((x) => x.note === "Fibra").id, { amount: 33 }); Store.updateAccount(Store.Compartir.compartidas()[0].id, { limite: 700 }); });
es("Bea los cambia y a Ana le cambian", await espera(A, () => Store.limites().some((x) => x.name === "Caprichos" && x.importe === 95) && Store.state.recurring.some((x) => x.note === "Fibra" && x.amount === 33) && Store.Compartir.compartidas()[0].limite === 700), true);
await A.waitForTimeout(1500);
es("la fibra está apuntada una vez en cada uno", [await hay(A, "Fibra"), await hay(B, "Fibra")], [1, 1]);
await Promise.all([A, B].map((p) => p.evaluate(() => Store.hacerTurno({ rec: Store.state.recurring.find((x) => x.note === "Fibra").id }, 33))));
await A.waitForTimeout(3500);
es("si los dos dicen a la vez que está pagada, es un pago", [await hay(A, "Fibra"), await hay(B, "Fibra")], [2, 2]);
es("y todo ha subido", await A.evaluate(() => Comp.comoVa(Store.Compartir.compartidas()[0])), "Al día");
es("también lo de Bea", await espera(B, () => Comp.comoVa(Store.Compartir.compartidas()[0]) === "Al día", null, 8000), true);
await B.evaluate(() => Store.deleteLimite(Store.limites().find((x) => x.name === "Caprichos").id));
es("Bea borra el límite y a Ana se le va", await espera(A, () => !Store.limites().some((x) => x.name === "Caprichos")), true);
await A.evaluate(() => App.repinta()); await foto(A, "cosas");

grupo("sin conexión");
await B.ctx.setOffline(true); await B.waitForTimeout(500);
await B.evaluate(() => { const c = Store.Compartir.compartidas()[0]; for (let i = 0; i < 5; i++) Store.addTx({ kind: "out", amount: 1 + i, note: "Metro " + i, categoryId: "ocio", accountId: c.id, date: Store.ymd(new Date()) }); });
await A.evaluate(() => { const c = Store.Compartir.compartidas()[0]; Store.addTx({ kind: "in", amount: 50, note: "Devolución", categoryId: "ingreso", accountId: c.id, date: Store.ymd(new Date()) }); });
await B.evaluate(() => App.abre("compartir", { id: Store.Compartir.compartidas()[0].id })); await B.waitForTimeout(700); await foto(B, "sin-red");
es("lo dice", await B.evaluate(() => /Sin conexión/.test(document.body.innerText)), true);
es("y no llega nada", await hay(A, "Metro 0"), 0);
await B.ctx.setOffline(false);
es("al volver, llega todo", await espera(A, () => Store.state.transactions.filter((x) => /^Metro/.test(x.note)).length === 5, null, 60000), true);
es("en los dos sentidos", await espera(B, () => Store.state.transactions.some((x) => x.note === "Devolución"), null, 60000), true);
const s = (p) => p.evaluate(() => Store.accountBalance(Store.Compartir.compartidas()[0].id));
es("y cuadran", await s(A), await s(B));

grupo("cerrar y abrir");
await A.evaluate(() => { const c = Store.Compartir.compartidas()[0]; Store.addTx({ kind: "out", amount: 8, note: "Justo antes", categoryId: "ocio", accountId: c.id, date: Store.ymd(new Date()) }); });
await A.reload();
es("lo apuntado justo antes de cerrar sube al abrir", await espera(B, () => Store.state.transactions.some((x) => x.note === "Justo antes"), null, 30000), true);
es("una sola vez", await hay(A, "Justo antes"), 1);
es("sigue dentro", await espera(A, () => !!Comp.yo()), true);

grupo("cambiar los datos enteros");
const cuantos = await B.evaluate(() => Store.state.transactions.length);
await A.evaluate(() => { const j = Store.exportJson(); Store.clearAll(); Store.importJson(j); App.repinta(); });
await A.waitForTimeout(4000);
es("a la otra no le falta nada", await B.evaluate(() => Store.state.transactions.length), cuantos);
es("y cuadran", await s(A), await s(B));

grupo("dejarlo");
await B.evaluate(() => App.repinta()); await foto(B, "quien-esta");
await a(B, "co-deja"); await foto(B, "dejar"); const fin = await s(B); await a(B, "hoja-si");
es("Bea se va", await espera(B, () => !Store.Compartir.compartidas().length), true);
es("y se queda con todo", await B.evaluate((n) => Store.accountBalance(Store.state.accounts.find((x) => x.name === n && !x.vieja).id), CTA), fin);
es("Ana se entera", await espera(A, () => Object.keys(Store.Compartir.ficha(Store.Compartir.compartidas()[0].compartida).gente).length === 1), true);
await A.evaluate(() => { const c = Store.Compartir.compartidas()[0]; Store.addTx({ kind: "out", amount: 8, note: "A solas", categoryId: "ocio", accountId: c.id, date: Store.ymd(new Date()) }); });
await B.waitForTimeout(2500);
es("lo de Ana ya no le llega", await hay(B, "A solas"), 0);

grupo("un móvil nuevo");
const C = await movil("Ana");
await C.evaluate(() => { Store.clearAll(); App.abre("compartidas"); }); await C.waitForTimeout(600);
await a(C, "co-correo"); await C.locator('[data-a="en-modo"][data-v="entrar"]').click(); await C.waitForTimeout(500); await pon(C, "en-correo", "ana@ejemplo.com"); await pon(C, "en-clave", "mala-mala"); await a(C, "en-ok");
es("una contraseña mala lo dice", await espera(C, () => /no son esos/.test(document.body.innerText)), true);
/* El campo lleva el cursor al final al tocarlo: se vacía antes. */
await C.locator('[data-i="en-clave"]').click(); await C.keyboard.press("Control+a"); await C.keyboard.type("secreta1"); await a(C, "en-ok");
es("entra y le ofrece la suya", await espera(C, () => /Traerla aquí/.test(document.body.innerText)), true);
await C.waitForTimeout(500); await foto(C, "movil-nuevo");
if (mal) console.log(JSON.stringify(await C.evaluate(async () => ({ pag: App.actual().id, e: App.actual().e, yo: Comp.yo(), t: document.body.innerText.slice(-600), o: await new Promise((r) => r(Comp.otras())).then((x) => x.length, (x) => String(x.code) + x.message) }))), C.fallos);
await a(C, "co-trae");
const objetivo = await s(A);
es("con todo", await espera(C, (v) => { const c = Store.Compartir.compartidas()[0]; return c && Math.abs(Store.accountBalance(c.id) - v) < 0.001; }, objetivo, 30000), true);

grupo("compartir hasta un día");
const cidA = await A.evaluate(() => Store.Compartir.compartidas()[0].compartida);
const cod = await A.evaluate((c) => Comp.invita(c).then((i) => i.codigo), cidA);
await B.evaluate((c) => Comp.mira(c).then((x) => Comp.une(x)).then(() => 1), cod);
es("Bea vuelve a entrar", await espera(B, () => Store.Compartir.compartidas().length === 1 && Comp.comoVa(Store.Compartir.compartidas()[0]) === "Al día", null, 30000), true);
es("Bea no puede cambiar el plazo", await B.evaluate((c) => Comp.plazo(c, Date.now() + 9e7).then(() => "sí", (e) => String(e.code).replace("firestore/", "")), cidA), "permission-denied");
await A.evaluate((c) => Comp.plazo(c, Date.now() + 9e7), cidA);
es("Ana sí, y a Bea le llega", await espera(B, () => !!Store.Compartir.ficha(Store.Compartir.compartidas()[0].compartida).hasta), true);
await B.evaluate(() => { App.ve("inicio"); App.abre("compartir", { id: Store.Compartir.compartidas()[0].id }); }); await B.waitForTimeout(700); await foto(B, "plazo-bea");
await apunta(A, "Antes de acabar", 6, CTA);
es("sigue llegando todo", await espera(B, () => Store.state.transactions.some((x) => x.note === "Antes de acabar")), true);
const total = await s(A), idCta = await B.evaluate(() => Store.Compartir.compartidas()[0].id);
await A.evaluate((c) => Comp.plazo(c, Date.now() + 5000), cidA);
const acabado = (p) => espera(p, () => !Store.Compartir.compartidas().length, null, 70000);
es("al acabar se suelta sola en los tres", [await acabado(A), await acabado(B), await acabado(C)], [true, true, true]);
es("y cada uno se queda con todo", [await saldo(A, CTA), await B.evaluate((i) => Store.accountBalance(i), idCta)], [total, total]);
es("en la nube no queda nada", await A.evaluate(() => Comp.otras().then((l) => l.length)), 0);
await A.waitForTimeout(400); await foto(A, "acabada");

grupo("sin errores");
es("Ana", A.fallos, []); es("Bea", B.fallos, []); es("móvil nuevo", C.fallos, []);

console.log("\n  " + bien + " comprobaciones bien" + (mal ? ", " + mal + " MAL" : ""));
await nav.close(); srv.close();
process.exit(mal ? 1 : 0);
