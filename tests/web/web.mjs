/* La web publicada, tal como sale de herramientas/web.js: en un ordenador
   con ratón y teclado, en un iPhone y sin conexión. */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as pw from "playwright";

const AQUI = path.dirname(fileURLToPath(import.meta.url)), SITIO = path.resolve(AQUI, "../../sitio"), FOTOS = path.join(AQUI, "capturas");
fs.mkdirSync(FOTOS, { recursive: true });
const TIPO = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => {
  let f = path.join(SITIO, decodeURIComponent(q.url.split("?")[0]));
  if (f.endsWith(path.sep)) f += "index.html";
  if (!f.startsWith(SITIO) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { "content-type": TIPO[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
  fs.createReadStream(f).pipe(r);
}).listen(8124);
const URL_ = "http://localhost:8124/";

let bien = 0, mal = 0;
const es = (n, a, b = true) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? bien++ : mal++; console.log(ok ? "    ok   " + n : "  FALLA  " + n + "\n           salió    " + JSON.stringify(a) + "\n           esperaba " + JSON.stringify(b)); };
const grupo = (t) => console.log("\n  " + t);
const cual = (process.argv[2] || "chromium,webkit").split(",");

async function abre(nav, o, muestra = true) {
  const c = await nav.newContext(o), p = await c.newPage();
  p.fallos = []; p.ctx = c;
  p.on("pageerror", (e) => p.fallos.push(String(e)));
  await p.goto(URL_); await p.waitForTimeout(1200);
  if (muestra) { await p.evaluate(() => { Store.reset(); Store.setAjuste("avisoCopia", false); }); await p.reload(); await p.waitForTimeout(1600); }
  return p;
}
const pag = (p) => p.evaluate(() => App.actual().id);
const ancho = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

for (const motor of cual) {
  const nav = await pw[motor].launch();

  grupo(motor + ": ordenador, con ratón y teclado");
  let p = await abre(nav, { viewport: { width: 1440, height: 900 } });
  const pulsa = async (s) => { await p.locator(s).last().click(); await p.waitForTimeout(500); };
  await p.screenshot({ path: path.join(FOTOS, motor + "-pc-inicio.png") });
  await pulsa('[data-raiz="movs"]');
  es("Movimientos está en el menú", [await pag(p), await p.evaluate(() => document.querySelector('[data-raiz="movs"]').getAttribute("aria-current"))], ["movs", "page"]);
  const filas = await p.locator(".movs__lista [data-a='mov']").count();
  await p.locator(".movs__lista [data-a='mov']").first().click(); await p.waitForTimeout(600);
  es("un movimiento se abre al lado y la lista sigue a la vista", [await pag(p), await p.locator(".movs__lista").isVisible()], ["mov", true]);
  await p.screenshot({ path: path.join(FOTOS, motor + "-pc-mov.png") });
  await p.locator(".pant[data-pag='mov'] input").first().fill("Cambiado aquí");
  await pulsa(".pant[data-pag='mov'] .cta");
  es("al guardar, la lista lo dice", await p.locator(".movs__lista").innerText().then((t) => t.includes("Cambiado aquí")));
  if (await pag(p) === "mov") await p.keyboard.press("Escape");
  await p.waitForTimeout(400);
  await p.locator(".movs__lista [data-a='mov']").nth(1).click(); await p.waitForTimeout(600);
  await p.mouse.click(700, 50); await p.waitForTimeout(500);
  es("pinchar fuera cierra el panel", await pag(p), "movs");
  es("y no se ha perdido ninguna fila", await p.locator(".movs__lista [data-a='mov']").count(), filas);
  await p.keyboard.press("n"); await p.waitForTimeout(500);
  es("la N apunta", await pag(p), "apuntar");
  await p.keyboard.type("12,5"); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(FOTOS, motor + "-pc-apuntar.png") });
  const antes = await p.evaluate(() => Store.state.transactions.length);
  await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  es("sin categoría no se guarda, y lo dice", await p.evaluate(() => [App.actual().id, document.body.innerText.includes("Elige la categoría")]), ["apuntar", true]);
  await p.locator('[data-a="ap-cat"]').first().focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press("Enter"); await p.waitForTimeout(700);
  es("se escribe y se guarda sin tocar el ratón", await p.evaluate(() => [Store.state.transactions.length, Store.state.transactions.some((t) => t.amount === 12.5)]), [antes + 1, true]);
  es("y sale en la lista", await p.locator(".movs__lista [data-a='mov']").count(), filas + 1);
  await p.keyboard.press("/"); await p.keyboard.type("cambiado"); await p.waitForTimeout(400);
  es("la barra busca", await p.locator(".movs__lista [data-a='mov']").count(), 1);
  await p.locator("#movsQ").fill(""); await p.locator("#movsQ").blur();
  await p.keyboard.press("5"); await p.waitForTimeout(500);
  es("los números van al menú", await pag(p), "analisis");
  await pulsa('[data-raiz="ajustes"]'); await pulsa('[data-v="categorias"]'); await pulsa('.pant[data-pag="categorias"] [data-a]:not([data-a="volver"]) >> nth=3');
  await p.keyboard.press("Escape"); await p.waitForTimeout(300); await p.keyboard.press("Escape"); await p.waitForTimeout(300); await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  es("Escape va cerrando", ["ajustes", "inicio"].includes(await pag(p)));
  for (const [w, h] of [[1920, 1080], [1280, 720], [1100, 700], [1024, 768], [768, 1024], [390, 844], [320, 640]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
    let ok = true;
    for (const r of ["inicio", "programados", "limites", "analisis"]) { await p.evaluate((x) => App.ve(x), r); await p.waitForTimeout(250); ok = ok && await ancho(p); }
    await p.evaluate(() => { App.ve("inicio"); App.abre("movs"); }); await p.waitForTimeout(300); ok = ok && await ancho(p);
    es("cabe en " + w + " × " + h, ok);
  }
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(300);
  await p.evaluate(() => { App.ve("inicio"); App.abre("movs"); App.abre("mov", { id: Store.state.transactions[0].id }); }); await p.waitForTimeout(500);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
  es("al estrechar, el detalle tapa la lista", await p.locator(".movs__lista").isVisible(), false);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(400);
  es("y al ensanchar, vuelve", await p.locator(".movs__lista").isVisible());
  es("sin errores", p.fallos, []);
  await p.ctx.close();

  grupo(motor + ": iPhone");
  const { defaultBrowserType, ...iphone } = pw.devices["iPhone 14"];
  p = await abre(nav, iphone, false);
  es("lo primero, instalarla", await pag(p), "instalar");
  await p.screenshot({ path: path.join(FOTOS, motor + "-iphone-instalar.png") });
  await p.locator('[data-a="in-sigue"]').tap(); await p.waitForTimeout(900);
  es("o seguir en Safari, con la guía", await p.locator(".guia").count(), 1);
  await p.locator('[data-a="gu-salta"]').tap(); await p.waitForTimeout(600);
  es("saltarla no cambia nada", await p.evaluate(() => [Store.state.accounts[0].name, Store.diaDeCorte(), Store.ajuste("guiaAMedias")]), ["Principal", 1, false]);
  await p.ctx.close();

  grupo(motor + ": instalarla, según dónde se abra");
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ";
  for (const [que, ua, primero, flecha] of [
    ["Safari de ahora", "Version/27.0 Mobile/15E148 Safari/604.1", "Toca ··· y luego Compartir", 1],
    ["Safari de antes", "Version/17.5 Mobile/15E148 Safari/604.1", "Toca Compartir", 0],
    ["Chrome", "CriOS/150.0.0.0 Mobile/15E148 Safari/604.1", "Toca Compartir", 0],
    ["dentro de Instagram", "Mobile/15E148 Instagram 400.0.0.0", "Copia la dirección", 0]]) {
    p = await abre(nav, { ...iphone, userAgent: IPHONE + ua }, false);
    es(que, [await p.locator('.pant[data-pag="instalar"] .fila__t').first().innerText(), await p.locator(".senala").count(), await ancho(p)], [primero, flecha, true]);
    if (flecha) es("la flecha cae abajo a la derecha", await p.evaluate(() => { const r = document.querySelector(".senala").getBoundingClientRect(); return innerWidth - r.right < 30 && innerHeight - r.bottom < 40; }));
    es("sin errores", p.fallos, []);
    await p.ctx.close();
  }
  p = await abre(nav, { viewport: { width: 390, height: 844 }, hasTouch: true });
  es("si el navegador no deja, no se ofrece", await p.locator('[data-a="in-ya"]').count(), 0);
  const ofrece = () => p.evaluate(() => { const e = new Event("beforeinstallprompt"); window.pedidas = 0; e.prompt = () => { window.pedidas++; }; e.userChoice = Promise.resolve({ outcome: "accepted" }); dispatchEvent(e); });
  await ofrece(); await p.waitForTimeout(600);
  await p.locator('[data-a="in-ya"]').tap(); await p.waitForTimeout(700);
  es("si deja, un botón y ya", [await p.evaluate(() => window.pedidas), await p.locator('[data-a="in-ya"]').count()], [1, 0]);
  await ofrece(); await p.waitForTimeout(600);
  await p.locator('[data-a="in-luego"]').tap(); await p.waitForTimeout(700);
  es("«Ahora no» se recuerda", [await p.locator('[data-a="in-ya"]').count(), await p.evaluate(() => Store.ajuste("instalarLuego"))], [0, true]);
  es("sin errores", p.fallos, []);
  await p.ctx.close();

  grupo(motor + ": la bienvenida");
  p = await abre(nav, { viewport: { width: 390, height: 844 }, hasTouch: true }, false);
  const gu = async (a, v) => { await p.locator('.guia [data-a="gu-' + a + '"]' + (v ? '[data-v="' + v + '"]' : "")).tap(); await p.waitForTimeout(450); };
  const titulo = () => p.locator(".guia h1").innerText();
  es("sale sola la primera vez", await p.locator(".guia").count(), 1);
  await gu("sigue"); es("viene puesta «Principal»", await p.locator('.guia .ficha[aria-pressed="true"]').innerText(), "Principal");
  await gu("ficha", "Ahorros"); await gu("tono", "4");
  es("la tarjeta se rellena al contestar", (await p.locator(".guia__naipe").innerText()).split("\n")[0], "Ahorros");
  es("y aún no se ha guardado nada", await p.evaluate(() => Store.state.accounts[0].name), "Principal");
  await p.reload(); await p.waitForTimeout(1600);
  es("si se cierra a medias, vuelve a salir", await p.locator(".guia").count(), 1);
  await gu("sigue"); await p.locator('[data-i="gu-nombre"]').fill("La de casa"); await gu("sigue");
  es("sin saldo, el botón lo dice", await p.locator(".guia .cta").innerText(), "Ahora no lo sé");
  for (const t of ["8", "0", ",", "5"]) await gu("tecla", t);
  await gu("sigue"); await gu("mes", "cobro"); await p.waitForTimeout(900); await gu("corte", "27"); await gu("sigue");
  await gu("tema", "dark"); es("el tema se ve al tocarlo", await p.evaluate(() => document.documentElement.dataset.tema), "oscuro");
  await gu("sigue"); es("la copia no se pasa sin contestar", await p.locator(".guia .cta").isDisabled());
  await gu("copia", "no"); await gu("sigue"); es("y termina", await titulo(), "Todo tuyo");
  await p.screenshot({ path: path.join(FOTOS, motor + "-bienvenida.png") });
  await gu("fin", "gasto"); await p.waitForTimeout(500);
  es("lo contestado queda puesto", await p.evaluate(() => [Store.state.accounts[0].name, Store.state.accounts[0].opening, Store.diaDeCorte(), Store.getTheme(), App.actual().id]), ["La de casa", 80.5, 27, "dark", "apuntar"]);
  const saldos = await p.evaluate(() => { Store.reset(); return Store.state.accounts.map((a) => [a.name, a.opening, Store.accountBalance(a.id)]); });
  await p.evaluate(() => { App.ve("inicio"); App.abrirGuia(); }); await p.waitForTimeout(600);
  await gu("sigue"); await gu("sigue"); es("con movimientos apuntados no pregunta el saldo", await titulo(), "¿Cuándo empieza tu mes?");
  await gu("sigue"); await gu("sigue"); await gu("copia", "no"); await gu("sigue"); await gu("sigue"); await p.waitForTimeout(500);
  es("y volver a pasarla no toca ni un saldo", await p.evaluate(() => Store.state.accounts.map((a) => [a.name, a.opening, Store.accountBalance(a.id)])), saldos);
  const guardada = await p.evaluate(() => { const t = Store.exportJson(); localStorage.clear(); return t; });
  await p.reload(); await p.waitForTimeout(1600);
  await gu("vuelvo"); await p.waitForTimeout(400);
  const [elige] = await Promise.all([p.waitForEvent("filechooser"), p.locator('.opcion[data-v="archivo"]').tap()]);
  await elige.setFiles({ name: "split-2026-12-24.json", mimeType: "application/json", buffer: Buffer.from(guardada) }); await p.waitForTimeout(700);
  await p.locator('[data-a="hoja-si"]').tap(); await p.waitForTimeout(900);
  es("quien ya la usaba recupera lo suyo desde ahí", await p.evaluate(() => [document.querySelectorAll(".guia").length, Store.state.accounts.map((a) => [a.name, a.opening, Store.accountBalance(a.id)])]), [0, saldos]);
  es("sin errores", p.fallos, []);
  await p.ctx.close();
  p = await abre(nav, iphone);
  await p.screenshot({ path: path.join(FOTOS, motor + "-iphone-inicio.png") });
  es("si ya la usa, se lo recuerda", await p.evaluate(() => document.body.innerText.includes("Instala Split para no perder")));
  es("cabe", await ancho(p));
  await p.locator(".barra__mas").tap(); await p.waitForTimeout(700);
  for (const t of ["7", ",", "5"]) await p.locator('.tecla[data-v="' + t + '"]').tap();
  await p.locator('[data-a="ap-cat"]').first().tap(); await p.waitForTimeout(300);
  await p.locator('[data-a="ap-guarda"]').tap(); await p.waitForTimeout(700);
  es("se apunta con el dedo", await p.evaluate(() => Store.state.transactions.some((t) => t.amount === 7.5)));
  const cta = await p.evaluate(() => { const id = Store.cuentasVivas()[0].id; Store.setPanel(id, ["calor", "anillo", "limite:nada"]); App.ve("inicio"); App.abre("cuenta", { id }); return id; });
  await p.waitForTimeout(700);
  const ve = async (v) => { await p.locator('[data-a="cuenta-ve"][data-v="' + v + '"]').tap(); await p.waitForTimeout(500); };
  es("la cuenta abre en Movimientos, sin nada que montar", await p.evaluate(() => [document.querySelector('[data-a="cuenta-ve"][aria-pressed="true"]').dataset.v, document.querySelectorAll('.pant[data-pag="cuenta"] [data-a="mov"]').length > 5, /módulo|Colocar/.test(document.body.innerText)]), ["movs", true, false]);
  await ve("res"); es("Resumen trae las cifras", await p.locator(".trio").count(), 1);
  await ve("lim"); await p.locator('[data-a="cuenta-pon"]').tap(); await p.waitForTimeout(600);
  await p.locator('.opcion[data-v="tope"]').tap(); await p.waitForTimeout(600);
  for (const t of ["9", "0"]) await p.locator('[data-a="hoja-tecla"][data-v="' + t + '"]').tap();
  await p.locator('[data-a="hoja-cierra"]').last().tap(); await p.waitForTimeout(700);
  es("el tope se pone desde ahí y sale en la tarjeta", await p.evaluate((id) => [Store.cuentaPorId(id).limite, /de 90 €/.test(document.querySelector('.naipe[data-v="' + id + '"]').innerText.replace(/\s/g, " "))], cta), [90, true]);
  await p.locator('[data-a="cuenta-pon"]').tap(); await p.waitForTimeout(600);
  es("y ya no se ofrece", await p.locator('.opcion[data-v="tope"]').count(), 0);
  await p.locator('.opcion[data-v="limite"]').tap(); await p.waitForTimeout(700);
  es("un límite nuevo nace mirando esta cuenta", await p.evaluate(() => [App.actual().id, App.actual().e.d.accountIds.length]), ["limite", 1]);
  es("lo que tuviera colocado sigue guardado", await p.evaluate((id) => Store.panelDe(id), cta), ["calor", "anillo", "limite:nada"]);
  await p.evaluate(() => { App.ve("limites"); App.abre("limite", {}); }); await p.waitForTimeout(700);
  es("un límite nuevo nace en blanco", await p.locator('.pant[data-pag="limite"] [data-a="cada-unidad"][aria-pressed="true"], .pant[data-pag="limite"] [data-a="li-ambito"][aria-pressed="true"]').count(), 0);
  await p.locator('[data-i="li-nombre"]').fill("Todo"); await p.locator('[data-a="cada-unidad"][data-v="mes"]').tap(); await p.waitForTimeout(300);
  es("y dice lo que falta", await p.locator(".falta").innerText(), "Falta el tope y qué gastos cuentan");
  await p.evaluate(() => { App.ve("inicio"); App.abre("cuentaForm", {}); }); await p.waitForTimeout(700);
  await p.locator('[data-i="cu-nombre"]').fill("Otra"); await p.waitForTimeout(300);
  es("una cuenta nueva pide el tipo", [await p.locator('[data-a="cu-guarda"]').isDisabled(), await p.locator(".falta").innerText()], [true, "Falta el tipo"]);
  await p.evaluate(() => { App.ve("programados"); App.abre("programado", {}); }); await p.waitForTimeout(700);
  const vacios = () => p.locator('.pant[data-pag="programado"] .desp__v[data-vacio]').count();
  es("un programado nuevo nace en blanco", [await vacios(), await p.locator('[data-a="cada-unidad"][aria-pressed="true"]').count()], [4, 0]);
  await p.locator('[data-a="pr-varia"]').tap({ force: true }); await p.waitForTimeout(300);
  es("el importe variable se ve, pero bloqueado", await p.evaluate(() => { const b = document.querySelector('[data-a="pr-varia"]'); return [b.getAttribute("aria-disabled"), b.getAttribute("aria-checked")]; }), ["true", "false"]);
  await p.locator('[data-a="pr-avisa"]').tap(); await p.waitForTimeout(400);
  await p.locator('[data-a="pr-varia"]').tap(); await p.waitForTimeout(400);
  es("y se abre al pedir el aviso", await p.locator('[data-a="pr-varia"][aria-checked="true"]:not([aria-disabled])').count(), 1);
  await p.locator('[data-i="pr-nombre"]').fill("Luz");
  await p.locator('[data-a="desplegar"][data-v="cat"]').tap(); await p.waitForTimeout(400); await p.locator('[data-a="pr-cat"]').first().tap(); await p.waitForTimeout(400);
  await p.locator('[data-a="desplegar"][data-v="cta"]').tap(); await p.waitForTimeout(400); await p.locator('[data-a="pr-cta"]').first().tap(); await p.waitForTimeout(400);
  es("dice lo que falta", await p.locator(".falta").innerText(), "Falta el día y cada cuánto");
  await p.locator('[data-a="cada-unidad"][data-v="mes"]').tap(); await p.waitForTimeout(300);
  es("sin día no se crea", await p.locator('[data-a="pr-guarda"]').isDisabled());
  await p.locator('[data-a="pr-dia"]').tap(); await p.waitForTimeout(600); await p.locator('[data-a="hoja-mes"][data-v="1"]').tap(); await p.waitForTimeout(400);
  await p.locator('[data-a="hoja-dia"][data-v$="-15"]').tap(); await p.waitForTimeout(600);
  await p.locator('[data-a="pr-guarda"]').tap(); await p.waitForTimeout(700);
  es("y queda para ese día", await p.evaluate(() => { const r = Store.state.recurring.find((x) => x.note === "Luz"), h = new Date(), s = new Date(h.getFullYear(), h.getMonth() + 1, 15); return [r.day, r.freq, r.cada, r.confirmar, Store.ymd(Store.nextDue(r)) === Store.ymd(s)]; }), [15, "mensual", 1, true, true]);
  /* Lo que no ha llegado se dice en la propia tarjeta. */
  await p.evaluate(() => {
    const h = new Date(); h.setDate(h.getDate() - 1);
    Store.state.pendientes = [{ id: "no-ha-llegado", date: Store.ymd(h), time: "", kind: "in", note: "Paga extra", amount: 1200, categoryId: "nomina", accountId: Store.state.accounts[0].id, tags: [], attachments: [] }];
    Store.save(); App.ve("programados"); App.repinta();
  }); await p.waitForTimeout(800);
  const no = p.locator('.aviso-g [data-a="turno-no"]'), movs = await p.evaluate(() => Store.state.transactions.length);
  es("la tarjeta deja decir que no", [await no.innerText(), await ancho(p)], ["No lo he cobrado", true]);
  await p.locator('.aviso-g [data-a="turno-luego"]').tap(); await p.waitForTimeout(700);
  es("posponer enseña los plazos", await p.locator('[data-a="av-plazo"]').count(), 4);
  await p.evaluate(() => App.vuelve()); await p.waitForTimeout(700);
  await no.tap(); await p.waitForTimeout(900);
  es("se quita sin apuntar nada", await p.evaluate((n) => [Store.pendientes().length, Store.state.transactions.length - n, document.querySelectorAll(".aviso-g").length], movs), [0, 0, 0]);
  await p.getByText("Deshacer", { exact: true }).last().tap(); await p.waitForTimeout(800);
  es("y se puede deshacer", [await p.evaluate(() => Store.pendientes().length), await no.count()], [1, 1]);
  await p.evaluate(() => App.abre("copia")); await p.waitForTimeout(500);
  const baja = p.waitForEvent("download", { timeout: 6000 }).then((d) => d.suggestedFilename(), () => null);
  await p.evaluate(() => App.guardarCopia());
  es("la copia se descarga", /\.json$/.test(await baja || ""));
  es("sin errores", p.fallos, []);
  await p.ctx.close();

  grupo(motor + ": iPad tumbado, ancho pero sin teclado");
  { const { defaultBrowserType: _, ...ipad } = pw.devices["iPad Pro 11 landscape"]; p = await abre(nav, ipad); }
  await p.locator(".barra__mas").tap(); await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(FOTOS, motor + "-ipad-apuntar.png") });
  es("están las teclas del importe", await p.locator('.tecla[data-v="7"]').isVisible());
  es("y el botón de guardar cabe entero", await p.evaluate(() => { const b = document.querySelector('[data-a="ap-guarda"]').getBoundingClientRect(); return b.bottom <= innerHeight - 24; }));
  for (const t of ["8", ",", "2"]) await p.locator('.tecla[data-v="' + t + '"]').tap();
  await p.locator('[data-a="ap-cat"]').first().tap(); await p.waitForTimeout(300);
  await p.locator('[data-a="ap-guarda"]').tap(); await p.waitForTimeout(700);
  es("y se apunta", await p.evaluate(() => Store.state.transactions.some((t) => t.amount === 8.2)));
  es("sin errores", p.fallos, []);
  await p.ctx.close();

  if (motor === "chromium") {
    grupo("sin conexión y al día");
    p = await abre(nav, { viewport: { width: 1280, height: 800 } });
    es("guarda la app entera", await p.evaluate(() => navigator.serviceWorker.ready.then(() => caches.keys()).then((k) => k.length)), 1);
    const n = await p.evaluate(() => Store.state.transactions.length);
    await p.reload(); await p.waitForTimeout(900);
    await p.ctx.setOffline(true); srv.closeAllConnections?.();
    await p.reload(); await p.waitForTimeout(1200);
    es("abre sin conexión, con sus datos", await p.evaluate(() => [App.actual().id, Store.state.transactions.length]), ["inicio", n]);
    es("y Firebase también está guardado", await p.evaluate(() => Nube.cargar().then(() => true, () => false)));
    await p.ctx.setOffline(false);
    const sw = path.join(SITIO, "sw.js"), viejo = fs.readFileSync(sw, "utf8");
    fs.writeFileSync(sw, viejo.replace(/split-[\d.]+-\w+/, "split-9.9.9-prueba"));
    await p.reload(); await p.waitForTimeout(4500);
    es("una versión nueva entra sola al abrir", await p.evaluate(() => caches.keys()), ["split-9.9.9-prueba"]);
    es("sin tocar los datos", await p.evaluate(() => Store.state.transactions.length), n);
    fs.writeFileSync(sw, viejo);
    const m = JSON.parse(fs.readFileSync(path.join(SITIO, "manifest.webmanifest")));
    es("los iconos existen", m.icons.every((i) => fs.existsSync(path.join(SITIO, i.src))));
    es("sin errores", p.fallos, []);
    await p.ctx.close();
  }
  await nav.close();
}
console.log("\n  " + bien + " comprobaciones bien" + (mal ? ", " + mal + " MAL" : ""));
srv.close(); process.exit(mal ? 1 : 0);
