package com.roblesgg.split;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Todo tu dinero y tus cuentas. En una sola fila, la cuenta que más usas.
 * El ojito tapa las cifras de todos los widgets a la vez.
 */
public class SaldoWidget extends WidgetBase {

    @Override int[] deSalida() { return new int[] { 340, 200 }; }

    @Override String cuenta(Context ctx) {
        return WidgetDatos.oculto(ctx) ? "Tu dinero, oculto"
                : "Todo tu dinero, " + Dinero.entero(WidgetDatos.foto(ctx).optLong("total"));
    }

    @Override void dibujar(Lienzo l) {
        JSONObject f = WidgetDatos.foto(l.ctx);
        JSONArray cuentas = f.optJSONArray("cuentas");
        if (!f.optBoolean("hay") || cuentas == null || cuentas.length() == 0) { vacio(l); return; }
        boolean tapado = WidgetDatos.oculto(l.ctx);
        l.cristal(0, 0, l.w, l.h, 34);

        boolean ojo = l.w >= 170, mas = l.w >= 250 && l.h >= 100;
        float der = l.w - 16 - (ojo ? 44 : 0) - (mas ? 54 : 0);

        if (l.h < 100) {
            JSONObject c = cuentas.optJSONObject(0), fav = f.optJSONObject("cuenta");
            for (int i = 0; fav != null && i < cuentas.length(); i++) {
                JSONObject x = cuentas.optJSONObject(i);
                if (x != null && x.optString("id").equals(fav.optString("id"))) c = x;
            }
            l.texto(c.optString("nombre"), 20, l.h / 2 - 15, 14, false, l.suave, der - 24);
            l.texto(tapado ? Dinero.TAPA : Dinero.entero(c.optLong("saldo")), 20, l.h / 2 + 9,
                    l.w < 170 ? 23 : 28, true, l.tinta, der - 24);
            l.zona(0, 0, ojo ? der : l.w, l.h, c.optString("nombre"), app(l, "abrir", "cuenta", "id", c.optString("id")));
            if (ojo) ojo(l, l.w - 16 - 22, l.h / 2, tapado);
            return;
        }

        int filas = Math.min(cuentas.length(), Math.min(7, (int) ((l.h - 90) / 42)));
        float cy = filas > 0 ? 44 : l.h / 2;
        l.texto("Todo tu dinero", 20, cy - 17, 14, false, l.suave, der - 24);
        l.texto(tapado ? "••••••" : Dinero.entero(f.optLong("total")), 20, cy + 11, 34, true, l.tinta, der - 24);
        l.zona(0, 0, der, filas > 0 ? 82 : l.h, "Abrir Split", WidgetDatos.abrirApp(l.ctx, null));
        if (ojo) ojo(l, der + 22, cy, tapado);
        if (mas) {
            float cx = l.w - 16 - 23;
            l.redondo(cx, cy, 23, l.cta, Lienzo.MAS, 23, 2.3f, l.ctaT);
            boolean hay = f.optJSONArray("cats") != null && f.optJSONArray("cats").length() > 0;
            l.zona(cx - 25, cy - 25, 50, 50, "Añadir gasto",
                    hay ? WidgetDatos.abrirRapido(l.ctx, null) : app(l, "abrir", "gasto"));
        }
        if (filas <= 0) return;
        float y0 = 82, alto = Math.min(52, (l.h - y0 - 8) / filas);
        for (int i = 0; i < filas; i++) {
            JSONObject c = cuentas.optJSONObject(i);
            float y = y0 + alto * i;
            l.caja(20, y, l.w - 40, 1, 0, l.linea);
            String v = tapado ? Dinero.TAPA : Dinero.entero(c.optLong("saldo"));
            float a = Math.min(l.ancho(v, 16.5f, false), (l.w - 40) * 0.6f);
            l.textoDer(v, l.w - 20, y + alto / 2, 16.5f, false, l.tinta, (l.w - 40) * 0.6f);
            l.texto(c.optString("nombre"), 20, y + alto / 2, 16.5f, false, l.tinta, l.w - 52 - a);
            l.zona(8, y, l.w - 16, alto, c.optString("nombre"), app(l, "abrir", "cuenta", "id", c.optString("id")));
        }
    }

    static void ojo(Lienzo l, float cx, float cy, boolean tapado) {
        l.redondo(cx, cy, 22, l.puesto, tapado ? Lienzo.OJO_NO : Lienzo.OJO, 23, 2f, l.tinta);
        l.zona(cx - 24, cy - 24, 48, 48, tapado ? "Enseñar importes" : "Ocultar importes", WidgetAcciones.ojo(l.ctx));
    }
}
