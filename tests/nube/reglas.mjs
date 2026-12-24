/* Las reglas de firestore.rules contra una nube de mentira: qué puede hacer
   cada cual, y sobre todo qué no. */

import fs from "node:fs";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, writeBatch, collection, query, where, serverTimestamp, Timestamp, arrayUnion, arrayRemove, deleteField, setLogLevel } from "firebase/firestore";

setLogLevel("silent");
const env = await initializeTestEnvironment({ projectId: "reglas-split", firestore: { rules: fs.readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8"), host: "127.0.0.1", port: 8080 } });
const bd = (u) => (u ? env.authenticatedContext(u) : env.unauthenticatedContext()).firestore();
const ana = bd("ana"), bea = bd("bea"), eva = bd("eva"), nadie = bd(null);

let bien = 0, mal = 0;
const si = async (n, p) => { try { await assertSucceeds(p); bien++; console.log("    ok   " + n); } catch (e) { mal++; console.log("  FALLA  " + n + " → " + e.message.split("\n")[0]); } };
const no = async (n, p) => { try { await assertFails(p); bien++; console.log("    ok   " + n); } catch (e) { mal++; console.log("  FALLA  " + n + " → se ha dejado"); } };

const cuenta = (u, mas) => ({ nombre: "Casa", icono: "wallet", color: 3, tipo: "Banco", ini: -1050, dueno: u, uids: [u], gente: { [u]: "Ana" }, creada: serverTimestamp(), ...mas });
const mov = (por, mas) => ({ k: "out", v: 1250, f: "2026-12-01", h: "", n: "Pan", m: "", t: false, c: { k: "out:comida", n: "Comida", i: "cart", c: 3 }, por, borrado: false, ts: serverTimestamp(), ...mas });
const inv = (mas) => ({ cuenta: "c1", nombre: "Casa", de: "Ana", caduca: Timestamp.fromMillis(Date.now() + 7 * 864e5), ...mas });
const entra = (b, u, codigo, c = "c1", mas = {}) => { const w = writeBatch(b); w.update(doc(b, "cuentas", c), { uids: arrayUnion(u), ["gente." + u]: "X", inv: codigo, ...mas }); w.delete(doc(b, "invitaciones", codigo)); return w.commit(); };
const COD = "ABCDEFGH23", COD2 = "ABCDEFGH24", COD3 = "ABCDEFGH25";

console.log("\n  crear");
await no("sin entrar no se crea", setDoc(doc(nadie, "cuentas/c0"), cuenta("ana")));
await no("a nombre de otro tampoco", setDoc(doc(eva, "cuentas/c0"), cuenta("ana")));
await no("ni metiendo a otro sin invitarlo", setDoc(doc(ana, "cuentas/c0"), cuenta("ana", { uids: ["ana", "bea"], gente: { ana: "Ana", bea: "Bea" } })));
await no("ni con campos de más", setDoc(doc(ana, "cuentas/c0"), cuenta("ana", { raro: 1 })));
await si("la tuya sí", setDoc(doc(ana, "cuentas/c1"), cuenta("ana")));
await si("apuntar", setDoc(doc(ana, "cuentas/c1/movs/t1"), mov("ana")));
const tras = mov("ana", { t: true, n: "Traspaso" }); delete tras.c;
await si("un traspaso", setDoc(doc(ana, "cuentas/c1/movs/t2"), tras));

console.log("\n  quien no está no ve ni toca nada");
await no("ver la cuenta", getDoc(doc(eva, "cuentas/c1")));
await no("ver un movimiento", getDoc(doc(eva, "cuentas/c1/movs/t1")));
await no("ver la lista", getDocs(collection(eva, "cuentas/c1/movs")));
await no("listar todas las cuentas", getDocs(collection(eva, "cuentas")));
await no("apuntar", setDoc(doc(eva, "cuentas/c1/movs/t9"), mov("eva")));
await no("borrar", deleteDoc(doc(eva, "cuentas/c1/movs/t1")));
await no("sin entrar, tampoco", getDoc(doc(nadie, "cuentas/c1")));
await no("meterse por su cuenta", updateDoc(doc(eva, "cuentas/c1"), { uids: arrayUnion("eva"), "gente.eva": "Eva" }));
await no("con un código inventado", updateDoc(doc(eva, "cuentas/c1"), { uids: arrayUnion("eva"), "gente.eva": "Eva", inv: "ZZZZZZZZZZ" }));

console.log("\n  invitar");
await no("quien no está no invita", setDoc(doc(eva, "invitaciones", COD), inv()));
await no("ni con un código corto", setDoc(doc(ana, "invitaciones", "AB"), inv()));
await no("ni para siempre", setDoc(doc(ana, "invitaciones", COD), inv({ caduca: Timestamp.fromMillis(Date.now() + 90 * 864e5) })));
await si("quien está, sí", setDoc(doc(ana, "invitaciones", COD), inv()));
await no("la lista de códigos no se ve", getDocs(collection(eva, "invitaciones")));
await no("sin entrar no se mira", getDoc(doc(nadie, "invitaciones", COD)));
await si("con el código se mira", getDoc(doc(bea, "invitaciones", COD)));
await no("no se borra el código de otros", deleteDoc(doc(eva, "invitaciones", COD)));
await no("no se entra sin gastar el código", updateDoc(doc(bea, "cuentas/c1"), { uids: arrayUnion("bea"), "gente.bea": "Bea", inv: COD }));
await no("ni metiendo a otro", entra(bea, "eva", COD));
await no("ni cambiando de paso el dueño", entra(bea, "bea", COD, "c1", { dueno: "bea" }));
await no("ni el saldo", entra(bea, "bea", COD, "c1", { ini: 0 }));
await setDoc(doc(eva, "cuentas/c2"), cuenta("eva"));
await setDoc(doc(eva, "invitaciones", COD2), inv({ cuenta: "c2" }));
await no("un código de otra cuenta no vale", entra(bea, "bea", COD2));
await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "invitaciones", COD3), inv({ caduca: Timestamp.fromMillis(Date.now() - 1000) })));
await no("ni uno caducado", entra(bea, "bea", COD3));
await si("con el bueno se entra", entra(bea, "bea", COD));
await no("y ya no vale para nadie más", entra(eva, "eva", COD));

console.log("\n  dentro");
await si("ver", getDocs(query(collection(bea, "cuentas/c1/movs"), where("ts", ">", Timestamp.fromMillis(0)))));
await si("tus cuentas", getDocs(query(collection(bea, "cuentas"), where("uids", "array-contains", "bea"))));
await si("apuntar", setDoc(doc(bea, "cuentas/c1/movs/t3"), mov("bea")));
await no("a nombre de otro, no", setDoc(doc(bea, "cuentas/c1/movs/t4"), mov("ana")));
await si("corregir lo del otro", setDoc(doc(bea, "cuentas/c1/movs/t1"), mov("ana", { v: 1300 })));
await no("quedarse con lo del otro, no", setDoc(doc(bea, "cuentas/c1/movs/t1"), mov("bea", { v: 1300 })));
await no("tocar su traspaso, no", updateDoc(doc(bea, "cuentas/c1/movs/t2"), { v: 1, ts: serverTimestamp() }));
await no("borrarlo, tampoco", updateDoc(doc(bea, "cuentas/c1/movs/t2"), { borrado: true, ts: serverTimestamp() }));
await si("borrar lo del otro", updateDoc(doc(bea, "cuentas/c1/movs/t1"), { borrado: true, n: "", m: "", ts: serverTimestamp() }));
await no("quitarlo del todo, no", deleteDoc(doc(bea, "cuentas/c1/movs/t1")));
await no("poner la hora a mano", setDoc(doc(bea, "cuentas/c1/movs/t5"), mov("bea", { ts: Timestamp.fromMillis(5) })));
await no("importes con decimales", setDoc(doc(bea, "cuentas/c1/movs/t5"), mov("bea", { v: 1.5 })));
await no("negativos", setDoc(doc(bea, "cuentas/c1/movs/t5"), mov("bea", { v: -5 })));
await no("campos de más", setDoc(doc(bea, "cuentas/c1/movs/t5"), mov("bea", { etiquetas: ["x"] })));
await no("textos enormes", setDoc(doc(bea, "cuentas/c1/movs/t5"), mov("bea", { m: "x".repeat(501) })));
await si("cambiar el saldo inicial", updateDoc(doc(bea, "cuentas/c1"), { ini: 0 }));
await si("cambiarse el nombre", updateDoc(doc(bea, "cuentas/c1"), { "gente.bea": "Beatriz" }));
await no("cambiárselo a otro", updateDoc(doc(bea, "cuentas/c1"), { "gente.ana": "Tonta" }));
await no("hacerse dueña", updateDoc(doc(bea, "cuentas/c1"), { dueno: "bea" }));
await no("sacar al dueño", updateDoc(doc(bea, "cuentas/c1"), { uids: arrayRemove("ana"), "gente.ana": deleteField() }));
await no("borrar la cuenta", deleteDoc(doc(bea, "cuentas/c1")));

console.log("\n  lo que es de la cuenta");
const cosa = (por, mas) => ({ q: "lim", j: '{"name":"Súper"}', borrado: false, por, ts: serverTimestamp(), ...mas });
await si("un límite", setDoc(doc(ana, "cuentas/c1/cosas/lim-1"), cosa("ana")));
await si("lo cambia cualquiera que esté", setDoc(doc(bea, "cuentas/c1/cosas/lim-1"), cosa("bea", { j: '{"name":"Compra"}' })));
await si("y lo borra", setDoc(doc(bea, "cuentas/c1/cosas/lim-1"), cosa("bea", { borrado: true, j: "{}" })));
await si("se ven", getDocs(query(collection(bea, "cuentas/c1/cosas"), where("ts", ">", Timestamp.fromMillis(0)))));
await no("quien no está, ni verlos", getDocs(collection(eva, "cuentas/c1/cosas")));
await no("ni tocarlos", setDoc(doc(eva, "cuentas/c1/cosas/lim-1"), cosa("eva")));
await no("a nombre de otro, no", setDoc(doc(bea, "cuentas/c1/cosas/lim-2"), cosa("ana")));
await no("ni cosas que no existen", setDoc(doc(bea, "cuentas/c1/cosas/x-1"), cosa("bea", { q: "raro" })));
await no("ni cambiar una por otra", setDoc(doc(bea, "cuentas/c1/cosas/lim-1"), cosa("bea", { q: "pro" })));
await no("ni enormes", setDoc(doc(bea, "cuentas/c1/cosas/lim-3"), cosa("bea", { j: "x".repeat(60001) })));
await no("ni quitarlas del todo", deleteDoc(doc(bea, "cuentas/c1/cosas/lim-1")));
await si("un gasto con su apartado, su mes y su programado", setDoc(doc(bea, "cuentas/c1/movs/t7"), mov("bea", { a: "ap-1~abc", z: "2026-12", r: "rec-1~abc" })));

console.log("\n  hasta cuándo");
const en = (ms) => Timestamp.fromMillis(Date.now() + ms);
await no("solo lo dice quien manda", updateDoc(doc(bea, "cuentas/c1"), { hasta: en(864e5) }));
await si("quien manda, sí", updateDoc(doc(ana, "cuentas/c1"), { hasta: en(864e5) }));
await no("no vale un día pasado", updateDoc(doc(ana, "cuentas/c1"), { hasta: en(-1000) }));
await no("ni algo que no es un día", updateDoc(doc(ana, "cuentas/c1"), { hasta: "mañana" }));
await si("dentro del plazo todo sigue igual", setDoc(doc(bea, "cuentas/c1/movs/t8"), mov("bea")));
const fuerza = (v) => env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), "cuentas/c1"), { hasta: v }));
/* Un minuto y no un segundo: el reloj del emulador puede ir algo por detrás. */
await fuerza(en(-60000));
for (let i = 1; i <= 10; i++) await no("acabado el plazo no se ven los movimientos, vez " + i, getDocs(collection(bea, "cuentas/c1/movs")));
await no("ni los límites", getDocs(collection(bea, "cuentas/c1/cosas")));
await no("ni se apunta", setDoc(doc(bea, "cuentas/c1/movs/t9"), mov("bea")));
await no("ni se cambia la cuenta", updateDoc(doc(bea, "cuentas/c1"), { ini: 5 }));
await no("ni se invita", setDoc(doc(bea, "invitaciones", "ABCDEFGH27"), inv()));
await si("pero se ve que se acabó", getDoc(doc(bea, "cuentas/c1")));
await si("quien manda sigue viéndolo", getDocs(collection(ana, "cuentas/c1/movs")));
await si("invita", setDoc(doc(ana, "invitaciones", "ABCDEFGH28"), inv()));
await no("pero nadie entra", entra(eva, "eva", "ABCDEFGH28"));
await si("y puede quitar el límite", updateDoc(doc(ana, "cuentas/c1"), { hasta: deleteField() }));
await si("y entonces vuelve a verse", getDocs(collection(bea, "cuentas/c1/movs")));

console.log("\n  irse");
await si("el dueño saca a alguien", updateDoc(doc(ana, "cuentas/c1"), { uids: arrayRemove("bea"), "gente.bea": deleteField() }));
await no("y deja de ver", getDoc(doc(bea, "cuentas/c1")));
await si("se la vuelve a invitar", setDoc(doc(ana, "invitaciones", COD), inv()));
await si("y vuelve", entra(bea, "bea", COD));
await no("el dueño no se va sin dejar a otro", updateDoc(doc(ana, "cuentas/c1"), { uids: arrayRemove("ana"), "gente.ana": deleteField() }));
await si("dejándola a otro, sí", updateDoc(doc(ana, "cuentas/c1"), { uids: arrayRemove("ana"), "gente.ana": deleteField(), dueno: "bea" }));
await no("y ya no ve nada", getDocs(collection(ana, "cuentas/c1/movs")));
await si("la última borra lo que queda", deleteDoc(doc(bea, "cuentas/c1/movs/t1")));
await si("y la cuenta", deleteDoc(doc(bea, "cuentas/c1")));
console.log("\n  lo tuyo, en todos tus dispositivos");
const parte = (x) => Object.assign({ j: '{"a":{"id":"a"}}', v: 19, ts: serverTimestamp() }, x || {});
await si("guardas lo tuyo", setDoc(doc(ana, "nubes/ana/partes/t-3"), parte()));
await si("y lo lees", getDocs(collection(ana, "nubes/ana/partes")));
await no("nadie más lo lee", getDoc(doc(bea, "nubes/ana/partes/t-3")));
await no("ni la lista", getDocs(collection(bea, "nubes/ana/partes")));
await no("ni lo cambia", setDoc(doc(bea, "nubes/ana/partes/t-3"), parte()));
await no("ni lo borra", deleteDoc(doc(bea, "nubes/ana/partes/t-3")));
await no("sin entrar, tampoco", getDoc(doc(env.unauthenticatedContext().firestore(), "nubes/ana/partes/t-3")));
await no("ni trozos inventados", setDoc(doc(ana, "nubes/ana/partes/otra"), parte()));
await no("ni con cosas de más", setDoc(doc(ana, "nubes/ana/partes/t-4"), parte({ x: 1 })));
await no("ni con otra hora", setDoc(doc(ana, "nubes/ana/partes/t-4"), parte({ ts: Timestamp.fromMillis(5) })));
await no("ni enormes", setDoc(doc(ana, "nubes/ana/partes/t-4"), parte({ j: "x".repeat(900001) })));
await no("ni colgar algo del dueño", setDoc(doc(ana, "nubes/ana"), { a: 1 }));
await si("y lo borras", deleteDoc(doc(ana, "nubes/ana/partes/t-3")));

await no("otras rutas, cerradas", setDoc(doc(ana, "otra/x"), { a: 1 }));

await env.cleanup();
console.log("\n  " + bien + " reglas bien" + (mal ? ", " + mal + " MAL" : ""));
process.exit(mal ? 1 : 0);
