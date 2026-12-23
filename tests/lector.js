/* ============================================================
   split — leer el aviso de un banco

   El lector es de Android y está en Java, pero no usa nada de Android:
   aquí se compila y se le pasan avisos. Los textos están escritos como
   escriben los bancos, sin ser de ninguno en concreto; cuando uno de
   verdad se entienda mal, se añade aquí antes de arreglarlo.

   Sin Java en el ordenador no se puede probar, y se dice.
   ============================================================ */

var t = require("./ayuda");
var cp = require("child_process"), path = require("path"), fs = require("fs"), os = require("os");

/* [título, texto, lo que tiene que entender] */
var CASOS = [
  /* tarjeta */
  ["BBVA", "Compra de 12,50 € en MERCADONA con tu tarjeta terminada en 1234", "-1250|Mercadona"],
  ["Compra con tarjeta", "Has pagado 3,20€ en CAFE LA ESQUINA el 23/12 a las 10:15", "-320|Cafe la Esquina"],
  ["CaixaBank", "Compra 1.234,56 EUR en EL CORTE INGLES. Saldo disponible: 2.000,00 EUR", "-123456|El Corte Ingles"],
  ["Santander", "Saldo disponible 850,10 €. Compra de 9,99 € en AMAZON.", "-999|Amazon"],
  ["Mercadona", "12,50 € con Visa •••• 1234", "-1250|Mercadona"],
  ["Mercadona", "€12.50 with Visa •••• 1234", "-1250|Mercadona"],
  ["Mercadona Murcia", "12,50 € con Mastercard ••1234", "-1250|Mercadona Murcia"],
  ["Samsung Wallet", "Pago realizado\\nLidl 23,41 €", "-2341|Lidl"],
  ["Tarjeta", "PAYPAL *SPOTIFY 40293: pago de 10,99 € en PAYPAL *SPOTIFY 402935", "-1099|Spotify"],
  ["ING", "Has hecho una compra de 45 € en Zara Nueva Condomina.", "-4500|Zara Nueva Condomina"],
  ["Revolut", "Has gastado 7,80 € en Glovo", "-780|Glovo"],
  ["Compra", "MERCADONA 0231 MURCIA: compra de 20,00 € en MERCADONA 0231 MURCIA", "-2000|Mercadona"],
  ["Tarjeta", "Cargo de 1 200,00 € en IKEA", "-120000|IKEA"],
  ["Repsol", "-50,00 €", "-5000|Repsol"],
  ["Pago autorizado en Mercadona", "Importe: 8,05 €", "-805|Mercadona"],

  /* recibos */
  ["Recibo", "Recibo de IBERDROLA CLIENTES SAU por 43,18 € cargado en tu cuenta", "-4318|Iberdrola Clientes"],
  ["Cargo en cuenta", "Has recibido un recibo domiciliado de Vodafone por 30,00 €", "-3000|Vodafone"],

  /* gente */
  ["Bizum", "Has recibido un Bizum de 10,00 € de LUCIA P. por cena", "+1000|Bizum de Lucia P"],
  ["Bizum", "Has enviado un Bizum de 15 € a Marcos", "-1500|Bizum a Marcos"],
  ["Bizum recibido", "Marta G. te ha enviado 5,00 €", "+500|Bizum de Marta G"],
  ["Transferencia recibida", "Has recibido una transferencia de 120,00 € de ANA LOPEZ", "+12000|Transferencia de Ana Lopez"],
  ["Transferencia", "Has enviado una transferencia de 300,00 € a Juan Pérez", "-30000|Transferencia a Juan Pérez"],

  /* lo que entra */
  ["Nómina", "Te han ingresado la nómina: 1.250,00 €", "+125000|Nómina"],
  ["Abono en cuenta", "Abono de 18,00 € en tu cuenta. Saldo: 500,00 €", "+1800|"],
  ["Devolución", "Devolución de 25,95 € en ZARA", "+2595|ZARA"],
  ["Movimiento", "+40,00 €", "+4000|"],

  /* cajero */
  ["Retirada de efectivo", "Has sacado 50,00 € en el cajero de Gran Vía", "-5000|cajero|Cajero"],

  /* lo que no es un movimiento */
  ["Código de seguridad", "Tu código es 123456 para la compra de 45,00 € en AMAZON", "nada"],
  ["Confirma tu compra", "Entra en la app para confirmar el pago de 45,00 € en AMAZON", "nada"],
  ["Compra rechazada", "Compra de 45,00 € en AMAZON rechazada", "nada"],
  ["Operación denegada", "Pago de 5,00 € en Bar Pepe. Saldo insuficiente", "nada"],
  ["Mañana", "Mañana se cargará en tu cuenta un recibo de 43,18 € de Iberdrola", "nada"],
  ["Tu préstamo", "Tienes un préstamo preconcedido de 6.000 €", "nada"],
  ["Promoción", "Consigue 50 € si domicilias tu nómina", "nada"],
  ["Bizum", "Marta te ha pedido 5,00 € por Bizum", "nada"],
  ["Saldo", "Tu saldo es de 1.250,00 €", "nada"],
  ["Compra", "Compra de 10,00 USD en STEAM", "nada"],
  ["Hola", "Ya tienes tu extracto de diciembre", "nada"],
  ["", "", "nada"]
];

module.exports = function () {
  var raiz = path.join(__dirname, "..");
  var sale = fs.mkdtempSync(path.join(os.tmpdir(), "split-lector-"));
  var c = cp.spawnSync("javac", ["-encoding", "UTF-8", "-d", sale,
    path.join(raiz, "packaging/android/app/src/main/java/com/roblesgg/split/LectorBanco.java"),
    path.join(__dirname, "java/PruebaLector.java")], { encoding: "utf8" });
  if (c.error) { console.log("  (sin Java en este ordenador: no se ha probado)"); return; }
  t.es("el lector compila" + (c.status ? "\n" + c.stderr : ""), c.status, 0);
  if (c.status) return;
  var r = cp.spawnSync("java", ["-cp", sale, "com.roblesgg.split.PruebaLector"],
    { input: CASOS.map(function (x) { return x[0] + "\t" + x[1]; }).join("\n") + "\n", encoding: "utf8" });
  var l = String(r.stdout).replace(/\r/g, "").split("\n");
  CASOS.forEach(function (x, i) { t.es(((x[0] + ": ") + x[1]).slice(0, 74), l[i], x[2]); });
  fs.rmSync(sale, { recursive: true, force: true });
};
