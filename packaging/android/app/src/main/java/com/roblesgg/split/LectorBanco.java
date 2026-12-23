package com.roblesgg.split;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Entiende el aviso de un banco: cuánto, si entra o sale, y dónde ha sido.
 *
 * Java puro, sin nada de Android, para poder probarlo en un ordenador: lo
 * hace tests/lector.js. Cada banco escribe a su manera, así que no hay una
 * plantilla por banco, sino unas pocas reglas que valen para todos.
 *
 * Ante la duda, null: un gasto que falta se apunta a mano en dos toques; uno
 * inventado descuadra la cuenta sin que nadie se entere.
 */
final class LectorBanco {

    private LectorBanco() { }

    static final class Leido {
        long cent;
        boolean entra;
        boolean cajero;
        String nota = "";
    }

    private static Pattern p(String s) {
        return Pattern.compile(s, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    }

    /* 1.234,56 · 1,234.56 · 12.50 · 12 · 1 234,56 */
    private static final String CIFRA = "\\d{1,3}(?:[.,\\u00a0\\u202f ]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?";
    private static final Pattern DINERO = p(
            "(?:([+\\-\\u2212\\u2013])\\s?)?(?:(?:€|\\bEUR)\\s?([+\\-\\u2212\\u2013])?(" + CIFRA + ")(?!\\d)"
          + "|(?<![\\d.,])(" + CIFRA + ")\\s?(?:€|EUR(?:OS?)?\\b))");

    /* La cifra que viene detrás de esto no es lo que se ha pagado. */
    private static final Pattern NO_ES_ESTA = p(
            "(?:saldo|disponible|l[ií]mite|cr[eé]dito|balance|total del mes|acumulad[oa]|quedan?|comisi[oó]n)[^.;\\n€]{0,28}$");

    /* No ha pasado, o no ha pasado todavía, o es un código para que pase. */
    private static final Pattern DESCARTA = p(
            "\\bc[oó]digo\\b|\\bclave\\b|contrase[ñn]a|\\bOTP\\b|\\bPIN\\b|verification code"
          + "|rechazad|denegad|declined|no se ha podido|no hemos podido|fallid|cancelad|anulad|insuficiente"
          + "|se (?:te )?cargar[aá]|se (?:te )?cobrar[aá]|pr[oó]ximo (?:recibo|cargo|pago)|vence|recibir[aá]s"
          + "|autoriza(?:r|la|lo)?\\b(?! en)|confirma(?:r|la|lo)?\\b|firma(?:r)?\\b|solicit(?:a|ado|ud)|te (?:pide|ha pedido)"
          + "|sorteo|cons[ií]gue|\\bgana\\b|pr[eé]stamo|hasta [\\d.]+ ?€|descuento|promoci[oó]n|ll[eé]vate|preconcedid|cashback");

    private static final Pattern ENTRA = p(
            "has recibido|te ha (?:enviado|transferido|hecho|devuelto)|te han (?:enviado|transferido|hecho|devuelto|ingresado)|recibid[oa]"
          + "|\\babono\\b|\\babonad[oa]|\\bingres(?:o|ad[oa])\\b|n[oó]mina|devoluci[oó]n|reembols|a tu favor|received|refund|sent you");
    private static final Pattern SALE = p(
            "compra|\\bpago\\b|\\bpagad[oa]|\\bpagaste|has (?:pagado|enviado|gastado|hecho|transferido|sacado|retirado)|\\bcargo\\b|\\bcargad[oa]"
          + "|recibo|domicilia|adeudo|enviad[oa]|emitid[oa]|realizad[oa]|retirada|reintegro|disposici[oó]n|cajero"
          + "|\\bspent\\b|\\bpaid\\b|payment|purchase|\\bsent\\b");
    private static final Pattern RECIBO = p("\\brecibo\\b|domicilia");
    private static final Pattern CAJERO = p("cajero|reintegro|retirada de efectivo|disposici[oó]n de efectivo|has (?:sacado|retirado)|\\bATM\\b");
    private static final Pattern TARJETA = p("\\b(?:con|with)\\b.{0,30}(?:visa|master ?card|maestro|amex|american express|tarjeta|[•*·x]{2,} ?\\d{2,4})|(?:visa|master ?card).{0,14}\\d{4}");
    private static final Pattern BIZUM = p("\\bbizum\\b");

    /* Hasta dónde llega el nombre de un sitio. */
    private static final String FIN = "(?=\\s*(?:[.;:|\\n(]|,|$|\\s[-–—]\\s|\\s(?:con|por|el|a las|desde|hoy|ayer|tarjeta|mediante|with|on|using|en tu|de tu|a tu|saldo|importe|ref|concepto)\\b|\\s€?\\d+[.,]\\d{2}|\\s\\d{1,2}/\\d{1,2}))";
    private static final String NOMBRE = "([\\p{L}\\d][^\\n;|(]{0,60}?)";
    private static final Pattern[] SITIO = {
            p("(?:comercio|establecimiento|merchant)\\s*:?\\s+" + NOMBRE + FIN),
            p("(?:\\ben|\\bat)\\s+(?!(?:tu|la|el|su|una?)\\s+(?:cuenta|tarjeta|app|cajero)|cuenta\\b|efectivo\\b|cajero\\b|euros?\\b|\\d)" + NOMBRE + FIN)
    };
    private static final Pattern RECIBO_DE = p("(?:recibo|domiciliaci[oó]n|adeudo|cargo)(?:\\s+domiciliad[oa])?\\s+(?:de|a favor de|emitido por|:)\\s*(?!\\d|€|tu\\b)" + NOMBRE + FIN);
    private static final Pattern GENTE_DE = p("\\b(?:de|from)\\s+(?!\\d|€|EUR|tu\\b|la\\b|el\\b)" + NOMBRE + FIN);
    private static final Pattern GENTE_A = p("\\b(?:a|para|to)\\s+(?!\\d|€|tu\\b|la\\b|las\\b|el\\b|trav[eé]s)" + NOMBRE + FIN);
    private static final Pattern QUIEN_ENTRA = p("^\\W*" + NOMBRE + "\\s+(?:te ha|sent you)");

    /* Títulos que dicen qué es y no dónde. */
    private static final Pattern TITULO_SOSO = p(
            "compra|\\bpago|tarjeta|movimiento|\\bcargo|\\babono|ingreso|bizum|transferencia|recibo|n[oó]mina|aviso|alerta|notificaci|operaci"
          + "|cuenta|banc|bank|wallet|google|samsung|\\bpay\\b|payment|purchase|gasto|retirada|devoluci|reembolso|\\bnuev[oa]\\b"
          + "|bbva|caixa|santander|\\bing\\b|sabadell|unicaja|imagin|openbank|revolut|n26|evo|kutxa|abanca|ibercaja|cajamar|wise|paypal|split");

    static Leido leer(String titulo, String texto) {
        String t = limpio(titulo), x = limpio(texto);
        String todo = (t + "\n" + x).trim();
        if (todo.isEmpty() || DESCARTA.matcher(todo).find()) return null;

        /* La cifra: la primera que no sea un saldo ni un límite. */
        Leido r = new Leido();
        String signo = null;
        Matcher m = DINERO.matcher(todo);
        while (m.find()) {
            if (NO_ES_ESTA.matcher(todo.substring(Math.max(0, m.start() - 48), m.start())).find()) continue;
            long c = cent(m.group(3) != null ? m.group(3) : m.group(4));
            if (c <= 0) continue;
            r.cent = c;
            signo = m.group(1) != null ? m.group(1) : m.group(2);
            break;
        }
        if (r.cent <= 0) return null;

        /* Hacia dónde va. Si no se sabe, no se adivina. */
        boolean recibo = RECIBO.matcher(todo).find();
        boolean entra = ENTRA.matcher(todo).find();
        boolean sale = SALE.matcher(todo).find() || TARJETA.matcher(todo).find();
        if (recibo && !p("devoluci|devuelto").matcher(todo).find()) entra = false;
        if (entra) r.entra = true;
        else if (sale || recibo) r.entra = false;
        else if ("+".equals(signo)) r.entra = true;
        else if (signo != null) r.entra = false;
        else return null;

        r.cajero = !r.entra && CAJERO.matcher(todo).find();
        r.nota = r.cajero ? "Cajero" : nota(t, x, todo, r.entra, recibo);
        return r;
    }

    private static String nota(String t, String x, String todo, boolean entra, boolean recibo) {
        boolean bizum = BIZUM.matcher(todo).find();
        if (bizum || p("transferencia|transferido|te ha enviado|has enviado|sent you").matcher(todo).find()) {
            String q = null;
            if (entra) q = primero(QUIEN_ENTRA, x);
            if (q == null) q = primero(entra ? GENTE_DE : GENTE_A, x);
            String que = bizum ? "Bizum" : "Transferencia";
            q = bonito(q);
            return q.isEmpty() ? que : que + (entra ? " de " : " a ") + q;
        }
        String s = null;
        if (recibo) s = primero(RECIBO_DE, todo);
        for (int i = 0; s == null && i < SITIO.length; i++) s = primero(SITIO[i], x);
        for (int i = 0; s == null && i < SITIO.length; i++) s = primero(SITIO[i], t);
        /* Google Wallet y otras ponen el sitio de título, a secas. */
        if (s == null && !t.isEmpty() && !TITULO_SOSO.matcher(t).find() && !DINERO.matcher(t).find()) s = t;
        /* «Mercadona 12,50 €» o «Mercadona · 12,50 €» */
        if (s == null) {
            Matcher m = DINERO.matcher(x);
            if (m.find()) {
                String antes = x.substring(x.lastIndexOf('\n', m.start()) + 1, m.start()).replaceAll("[\\s:·,\\-–—]+$", "");
                if (antes.length() > 1 && antes.length() < 40 && !TITULO_SOSO.matcher(antes).find()
                        && !SALE.matcher(antes).find() && !ENTRA.matcher(antes).find()) s = antes;
            }
        }
        s = bonito(s);
        if (!s.isEmpty()) return s;
        return p("n[oó]mina").matcher(todo).find() ? "Nómina" : p("devoluci|reembols").matcher(todo).find() ? "Devolución" : "";
    }

    private static String primero(Pattern p, String s) {
        Matcher m = p.matcher(s);
        return m.find() ? m.group(1) : null;
    }

    private static String limpio(String s) {
        return s == null ? "" : s.replaceAll("[\\u200b-\\u200f\\u202a-\\u202e\\u2066-\\u2069\\ufeff]", "")
                .replaceAll("[ \\t\\u00a0\\u202f]+", " ").trim();
    }

    /* «PAYPAL *SPOTIFY 402935» → «Spotify»; «MERCADONA 0231 MURCIA» → «Mercadona». */
    static String bonito(String s) {
        if (s == null) return "";
        s = s.trim();
        Matcher m = p("^(?:paypal|sumup|sq|sp|zettle|izettle|stripe|mp|adyen)\\s*_?\\*+\\s*(.+)$").matcher(s);
        if (m.find()) s = m.group(1);
        s = s.replaceAll("\\s*\\*.*$", "").replaceAll("\\s+(?:n[ºo.]*\\s*)?\\d{3,}.*$", "").replaceAll("(?i)[,\\s]+s\\.?\\s?[la]\\.?(?:\\s?u\\.?)?$", "")
             .replaceAll("[\\s,.:;·*\\-–—]+$", "").replaceAll("\\s+", " ").trim();
        if (s.length() < 2) return "";
        /* A gritos no: solo se toca lo que viene todo en mayúsculas. */
        if (s.equals(s.toUpperCase(Locale.ROOT)) && s.length() > 4) {
            StringBuilder b = new StringBuilder();
            boolean ini = true;
            for (char c : s.toLowerCase(Locale.ROOT).toCharArray()) {
                b.append(ini ? Character.toUpperCase(c) : c);
                ini = !Character.isLetterOrDigit(c) && c != '\'' && c != '.' || c == '.' && b.length() < 3;
            }
            Matcher w = Pattern.compile("(?<= )(De|Del|La|Las|El|Los|Y|En)(?= )").matcher(b.toString());
            StringBuffer o = new StringBuffer();
            while (w.find()) w.appendReplacement(o, w.group().toLowerCase(Locale.ROOT));
            w.appendTail(o);
            s = o.toString();
        }
        return s.length() > 40 ? s.substring(0, 40).trim() : s;
    }

    /** «1.234,56», «1,234.56», «12.5», «1.234»: el último separador con una o dos cifras detrás son los céntimos. */
    static long cent(String s) {
        if (s == null) return 0;
        s = s.replaceAll("[\\s\\u00a0\\u202f]", "");
        int i = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
        String ent = s, dec = "";
        if (i >= 0 && s.length() - i - 1 <= 2) { ent = s.substring(0, i); dec = s.substring(i + 1); }
        ent = ent.replaceAll("[.,]", "");
        if (ent.isEmpty() || ent.length() > 9) return 0;
        while (dec.length() < 2) dec += "0";
        try { return Long.parseLong(ent) * 100 + Long.parseLong(dec); }
        catch (NumberFormatException e) { return 0; }
    }
}
