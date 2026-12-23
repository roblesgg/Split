package com.roblesgg.split;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * El límite que más aprieta, que es el que se quiere mirar sin abrir nada.
 * Si lo estiras hacia abajo, caben más.
 */
public class LimiteWidget extends WidgetBase {

    @Override int[] deSalida() { return new int[] { 165, 165 }; }

    private static float parte(JSONObject l) {
        long t = l.optLong("tope");
        return t > 0 ? l.optLong("gastado") / (float) t : 0;
    }

    private static JSONObject[] ordenados(JSONObject f) {
        JSONArray a = f.optJSONArray("limites");
        JSONObject[] r = new JSONObject[a == null ? 0 : a.length()];
        for (int i = 0; i < r.length; i++) r[i] = a.optJSONObject(i);
        java.util.Arrays.sort(r, (x, y) -> Float.compare(parte(y), parte(x)));
        return r;
    }

    @Override String cuenta(Context ctx) {
        JSONObject[] l = ordenados(WidgetDatos.foto(ctx));
        if (l.length == 0) return "Sin límites";
        long q = l[0].optLong("tope") - l[0].optLong("gastado");
        return l[0].optString("nombre") + (WidgetDatos.oculto(ctx) ? "" : (q < 0 ? ", te has pasado " : ", quedan ") + Dinero.justo(Math.abs(q)));
    }

    private int color(Lienzo l, float p) { return p > 1 ? l.rojo : p >= 0.85f ? l.cobre : l.tinta; }

    @Override void dibujar(Lienzo l) {
        JSONObject f = WidgetDatos.foto(l.ctx);
        if (!f.optBoolean("hay")) { vacio(l); return; }
        JSONObject[] lim = ordenados(f);
        boolean tapado = WidgetDatos.oculto(l.ctx);
        l.cristal(0, 0, l.w, l.h, 34);
        l.zona(0, 0, l.w, l.h, "Ver tus límites", app(l, "abrir", "limites"));

        if (lim.length == 0) {
            l.texto("Sin límites", 20, l.h / 2 - 11, 18, true, l.tinta, l.w - 40);
            l.texto("Crea uno", 20, l.h / 2 + 12, 14.5f, false, l.suave, l.w - 40);
            return;
        }
        JSONObject x = lim[0];
        float p = parte(x), an = l.w - 40;
        long q = x.optLong("tope") - x.optLong("gastado");
        String cifra = tapado ? Dinero.TAPA : Dinero.justo(Math.abs(q));
        boolean mal = q < 0;

        if (l.h < 100) {
            float a = Math.min(an * 0.62f, l.ancho(cifra, 18, true));
            l.textoDer(cifra, l.w - 20, l.h / 2 - 9, 18, true, mal ? l.rojo : l.tinta, an * 0.62f);
            l.texto(x.optString("nombre"), 20, l.h / 2 - 8, 14, false, l.suave, an - a - 10);
            l.raya(20, l.h / 2 + 10, an, p, color(l, p));
            return;
        }

        int caben = Math.min(lim.length, (int) ((l.h - 16) / 62));
        if (caben >= 3 || (l.w >= 230 && caben >= 2)) {
            float alto = Math.min(76, (l.h - 20) / caben);
            for (int i = 0; i < caben; i++) {
                JSONObject y = lim[i];
                float cy = 10 + alto * (i + 0.5f), pp = parte(y);
                long qq = y.optLong("tope") - y.optLong("gastado");
                String v = tapado ? Dinero.TAPA : Dinero.justo(Math.abs(qq)) + (qq < 0 ? " de más" : "");
                if (i > 0) l.caja(20, 10 + alto * i, an, 1, 0, l.linea);
                float a = Math.min(an * 0.62f, l.ancho(v, 18, true));
                l.textoDer(v, l.w - 20, cy - 9, 18, true, qq < 0 ? l.rojo : l.tinta, an * 0.62f);
                l.texto(y.optString("nombre"), 20, cy - 8, 16, false, l.tinta, an - a - 10);
                l.raya(20, cy + 11, an, pp, color(l, pp));
            }
            return;
        }

        float cy = l.h / 2;
        /* «Gasolina, quedan» si cabe; si no, el nombre arriba y «quedan» abajo:
           un nombre cortado no dice de qué es la cifra. */
        String nombre = x.optString("nombre"), cola = mal ? ", de más" : ", quedan";
        boolean cabe = l.h < 112 || l.ancho(nombre + cola, 14, false) <= an;
        if (cabe) l.textoDos(nombre, cola, 20, cy - 45, 14, l.suave, an);
        else l.texto(nombre, 20, cy - 45, 14, false, l.suave, an);
        l.texto(cifra, 20, cy - 15, l.h < 130 ? 30 : 37, true, mal ? l.rojo : l.tinta, an);
        l.raya(20, cy + 14, an, p, color(l, p));
        if (l.h >= 112) l.texto(tapado ? Math.round(p * 100) + " % gastado"
                : !cabe ? (mal ? "de más, el tope es " : "quedan de ") + Dinero.justo(x.optLong("tope"))
                : Dinero.justo(x.optLong("gastado")) + " de " + Dinero.justo(x.optLong("tope")), 20, cy + 40, 14, false, l.suave, an);
    }
}
