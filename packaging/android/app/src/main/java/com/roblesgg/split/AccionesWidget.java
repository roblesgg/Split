package com.roblesgg.split;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

/** Cuatro botones en una fila: gasto, ingreso, traspaso y lo programado. */
public class AccionesWidget extends WidgetBase {

    @Override int[] deSalida() { return new int[] { 340, 96 }; }

    @Override String cuenta(Context ctx) { return "Botones de Split"; }

    @Override void dibujar(Lienzo l) {
        l.cristal(0, 0, l.w, l.h, 34);
        JSONArray cats = WidgetDatos.foto(l.ctx).optJSONArray("cats");
        boolean rapido = cats != null && cats.length() > 0;
        String[][] ic = { Lienzo.SUBE, Lienzo.BAJA, Lienzo.CAMBIA, Lienzo.REPITE };
        String[] n = { "Gasto", "Ingreso", "Traspaso", "Pagos" }, q = { "gasto", "ingreso", "traspaso", "pagos" };
        float paso = (l.w - 16) / 4;
        boolean nombre = l.h >= 78;
        float r = Math.min(26, (l.h - (nombre ? 38 : 16)) / 2);
        for (int i = 0; i < 4; i++) {
            float cx = 8 + paso * (i + 0.5f), cy = nombre ? (l.h - 22) / 2 : l.h / 2;
            l.redondo(cx, cy, r, i == 0 ? l.cta : l.puesto, ic[i], r * 0.88f, 2.1f, i == 0 ? l.ctaT : l.tinta);
            if (nombre) l.textoCentro(n[i], cx, cy + r + 13, 13.5f, false, l.tinta, paso - 4);
            l.zona(cx - paso / 2, 0, paso, l.h, n[i], i == 0 && rapido
                    ? WidgetDatos.abrirRapido(l.ctx, null) : app(l, "abrir", q[i]));
        }
    }
}
