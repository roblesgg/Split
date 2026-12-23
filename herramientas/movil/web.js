/* Habla con la app que está corriendo en el emulador: `node web.js "código"`
   ejecuta ese JavaScript dentro del WebView y escribe lo que devuelve. Solo
   sirve con la compilación de prueba, que es la que se deja depurar. */
const codigo = process.argv[2];
setTimeout(() => { console.log("SIN RESPUESTA: " + codigo.slice(0, 80)); process.exit(1); }, 25000);
(async () => {
  let paginas = [];
  for (let i = 0; i < 40 && !paginas.length; i++) {
    try { paginas = (await (await fetch("http://127.0.0.1:9222/json")).json()).filter(p => p.webSocketDebuggerUrl); }
    catch (e) { /* todavía no */ }
    if (!paginas.length) await new Promise(r => setTimeout(r, 500));
  }
  if (!paginas.length) { console.error("No encuentro la app"); process.exit(1); }
  const ws = new WebSocket(paginas[0].webSocketDebuggerUrl);
  ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate",
    params: { expression: codigo, awaitPromise: true, returnByValue: true } }));
  ws.onmessage = m => {
    const r = JSON.parse(m.data);
    if (r.id !== 1) return;
    const x = r.result.exceptionDetails;
    console.log(x ? "ERROR " + JSON.stringify(x).slice(0, 600) : JSON.stringify(r.result.result.value));
    process.exit(x ? 1 : 0);
  };
})();
