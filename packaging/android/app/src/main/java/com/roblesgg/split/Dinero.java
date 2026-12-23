package com.roblesgg.split;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Calendar;
import java.util.Locale;

/**
 * Cómo se escriben un importe y un día en los widgets. Es lo mismo que hace
 * la app en js/core/format.js y js/app/base.js: si cambia allí, aquí también.
 */
final class Dinero {

    private Dinero() { }

    static final String TAPA = "••••";
    private static final String[] MES = {"ene", "feb", "mar", "abr", "may", "jun",
            "jul", "ago", "sep", "oct", "nov", "dic"};

    private static String formato(long cent, String patron) {
        DecimalFormatSymbols s = new DecimalFormatSymbols(new Locale("es", "ES"));
        s.setGroupingSeparator('.');
        s.setDecimalSeparator(',');
        String n = new DecimalFormat(patron, s).format(Math.abs(cent) / 100.0);
        return (cent < 0 ? "\u2212" : "") + n + "\u00a0\u20ac";
    }

    /** «1.240,00 €». */
    static String entero(long cent) { return formato(cent, "#,##0.00"); }

    /** «120 €» y «43,20 €»: sin céntimos cuando no los hay. */
    static String justo(long cent) { return formato(cent, cent % 100 == 0 ? "#,##0" : "#,##0.00"); }

    static String hoy() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR),
                c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static String hora() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }

    /** «hoy», «mañana» o «3 ene». */
    static String dia(String ymd) {
        try {
            String hoy = hoy();
            if (ymd.compareTo(hoy) <= 0) return "hoy";
            Calendar m = Calendar.getInstance();
            m.add(Calendar.DAY_OF_YEAR, 1);
            int d = Integer.parseInt(ymd.substring(8, 10)), mes = Integer.parseInt(ymd.substring(5, 7));
            if (m.get(Calendar.DAY_OF_MONTH) == d && m.get(Calendar.MONTH) + 1 == mes
                    && ymd.startsWith(String.valueOf(m.get(Calendar.YEAR)))) return "mañana";
            return d + " " + MES[mes - 1];
        } catch (Exception e) {
            return "";
        }
    }
}
