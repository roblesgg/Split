package com.roblesgg.split;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;

/** Lee «título TAB texto» por la entrada y dice qué ha entendido. Lo usa tests/lector.js. */
public class PruebaLector {
    public static void main(String[] a) throws Exception {
        BufferedReader r = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
        PrintStream o = new PrintStream(System.out, true, "UTF-8");
        for (String l; (l = r.readLine()) != null; ) {
            String[] p = l.replace("\\n", "\n").split("\t", -1);
            LectorBanco.Leido x = LectorBanco.leer(p[0], p[1]);
            o.println(x == null ? "nada" : (x.entra ? "+" : "-") + x.cent + "|" + (x.cajero ? "cajero|" : "") + x.nota);
        }
    }
}
