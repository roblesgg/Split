package com.roblesgg.split;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Añadir gasto, el que más se usa.
 *
 * Grande, tiene el botón y debajo tus tres gastos de siempre, que se apuntan
 * de un toque sin abrir nada. Al apuntar se da la vuelta y enseña lo que ha
 * hecho, con su «Deshacer». Encogido a una fila son tus categorías, y a una
 * celda, solo el botón.
 */
public class ApuntarWidget extends WidgetBase {

    @Override int[] deSalida() { return new int[] { 340, 170 }; }

    @Override String cuenta(Context ctx) {
        JSONObject h = WidgetDatos.hecho(ctx);
        return h == null ? "Añadir gasto" : "Apuntado: " + h.optString("texto");
    }

    @Override void dibujar(Lienzo l) {
        JSONObject f = WidgetDatos.foto(l.ctx), hecho = WidgetDatos.hecho(l.ctx);
        JSONArray cats = f.optJSONArray("cats");
        boolean sinDatos = cats == null || cats.length() == 0;

        if (l.w < 130 || (l.h < 100 && l.w < 250)) { chico(l, hecho, sinDatos); return; }
        l.cristal(0, 0, l.w, l.h, 36);
        if (hecho != null) { hecho(l, hecho); return; }
        if (l.h < 124) {
            if (sinDatos) boton(l, 10, 10, l.w - 20, l.h - 20, true);
            else categorias(l, cats, 0, l.h);
            return;
        }

        JSONArray fre = f.optJSONArray("frecuentes");
        int n = fre == null ? 0 : Math.min(l.w < 250 ? 2 : 3, fre.length());
        if (n == 0 && sinDatos) { boton(l, 12, 12, l.w - 24, l.h - 24, true); return; }

        float sobra = l.h - 24 - 10;
        boolean tres = l.h >= 230 && !sinDatos && n > 0;
        float alto = Math.min(76, sobra * (tres ? 0.32f : 0.49f));
        boton(l, 12, 12, l.w - 24, alto, sinDatos);
        float y = 12 + alto + 10;
        if (n == 0) { categorias(l, cats, y - 4, l.h - y); return; }
        float abajo = tres ? Math.min(78, sobra * 0.33f) : l.h - 12 - y;
        frecuentes(l, fre, n, y, abajo, f);
        if (tres) categorias(l, cats, y + abajo + 2, l.h - y - abajo - 6);
    }

    private void boton(Lienzo l, float x, float y, float w, float h, boolean app) {
        float r = Math.min(h / 2, 36);
        l.caja(x, y, w, h, r, l.cta);
        String t = w >= 170 ? "Añadir gasto" : "Gasto";
        float tam = Math.min(21, h * 0.32f + 4), a = l.ancho(t, tam, true), ic = tam * 1.3f;
        float x0 = x + (w - a - ic - 10) / 2;
        l.icono(Lienzo.MAS, x0 + ic / 2, y + h / 2, ic, 2.4f, l.ctaT);
        l.texto(t, x0 + ic + 10, y + h / 2, tam, true, l.ctaT, w - ic - 20);
        abrir(l, x, y, w, h, app, null, "Añadir gasto");
    }

    /* Sin datos todavía no hay categorías que enseñar en la ventana rápida:
       se abre la app. */
    private void abrir(Lienzo l, float x, float y, float w, float h, boolean app, String cat, String dice) {
        l.zona(x, y, w, h, dice, app ? app(l, "abrir", "gasto") : WidgetDatos.abrirRapido(l.ctx, cat));
    }

    private void frecuentes(Lienzo l, JSONArray fre, int n, float y, float h, JSONObject f) {
        boolean tapado = WidgetDatos.oculto(l.ctx);
        float w = (l.w - 24 - 8 * (n - 1)) / n;
        for (int i = 0; i < n; i++) {
            JSONObject g = fre.optJSONObject(i);
            if (g == null) continue;
            float x = 12 + i * (w + 8);
            String nota = g.optString("nota"), imp = Dinero.justo(g.optLong("importe"));
            l.caja(x, y, w, h, Math.min(28, h / 2), l.puesto);
            l.textoCentro(nota, x + w / 2, y + h / 2 - 11, 14.5f, false, l.tinta, w - 18);
            l.textoCentro(tapado ? Dinero.TAPA : imp, x + w / 2, y + h / 2 + 11, 18, true, l.tinta, w - 18);
            l.zona(x, y, w, h, "Apuntar " + nota + (tapado ? "" : ", " + imp), WidgetAcciones.apuntar(l.ctx, g));
        }
    }

    private void categorias(Lienzo l, JSONArray cats, float y, float h) {
        int n = Math.min(Math.min(5, cats.length()), Math.max(2, (int) ((l.w - 16) / 62)));
        float paso = (l.w - 16) / n;
        boolean conNombre = h >= 78;
        float r = Math.min(26, (h - (conNombre ? 38 : 16)) / 2);
        for (int i = 0; i < n; i++) {
            JSONObject k = cats.optJSONObject(i);
            if (k == null) continue;
            float cx = 8 + paso * (i + 0.5f), cy = conNombre ? y + (h - 22) / 2 : y + h / 2;
            l.redondo(cx, cy, r, l.puesto, trazos(k), r * 0.9f, 2f, l.tinta);
            if (conNombre) l.textoCentro(k.optString("nombre"), cx, cy + r + 13, 13.5f, false, l.tinta, paso - 4);
            abrir(l, cx - paso / 2, y, paso, h, false, k.optString("id"), "Gasto en " + k.optString("nombre"));
        }
    }

    static String[] trazos(JSONObject k) {
        JSONArray t = k.optJSONArray("trazos");
        String[] r = new String[t == null ? 0 : t.length()];
        for (int i = 0; i < r.length; i++) r[i] = t.optString(i);
        return r;
    }

    private void hecho(Lienzo l, JSONObject h) {
        float r = Math.min(34, l.h / 2 - 14), cy = l.h / 2, x = 18 + r * 2 + 16;
        boolean bajo = l.h < 124;
        l.redondo(18 + r, cy, r, l.cta, Lienzo.HECHO, r, 2.6f, l.ctaT);
        float ancho = l.w - x - 16;
        if (bajo) {
            float a = l.ancho("Deshacer", 16, true);
            l.texto("Apuntado", x, cy - 12, 14, false, l.suave, ancho - a - 14);
            l.texto(h.optString("texto"), x, cy + 9, 18, true, l.tinta, ancho - a - 14);
            subrayado(l, l.w - 20 - a, cy, a);
        } else {
            l.texto("Apuntado en " + h.optString("cuenta"), x, cy - 34, 15, false, l.suave, ancho);
            l.texto(h.optString("texto"), x, cy - 8, 23, true, l.tinta, ancho);
            subrayado(l, x, cy + 28, l.ancho("Deshacer", 16, true));
        }
        l.zona(0, 0, l.w, l.h, "Deshacer", WidgetAcciones.deshacer(l.ctx, h.optString("id")));
    }

    private void subrayado(Lienzo l, float x, float y, float a) {
        l.texto("Deshacer", x, y, 16, true, l.tinta, 200);
        l.caja(x, y + 11, a, 1.6f, 0.8f, l.tinta);
    }

    /* Una celda o dos: el botón y, si cabe, su palabra. */
    private void chico(Lienzo l, JSONObject hecho, boolean sinDatos) {
        String[] ic = hecho == null ? Lienzo.MAS : Lienzo.HECHO;
        if (l.w < 130) {
            float lado = Math.min(Math.min(l.w, l.h), 92), x = (l.w - lado) / 2, y = (l.h - lado) / 2;
            l.cristal(x, y, lado, lado, lado * 0.44f);
            l.redondo(l.w / 2, l.h / 2, lado * 0.345f, l.cta, ic, lado * 0.33f, 2.3f, l.ctaT);
        } else {
            float h = Math.min(l.h, 84), y = (l.h - h) / 2, r = h / 2 - 11;
            l.cristal(0, y, l.w, h, 34);
            l.redondo(11 + r, l.h / 2, r, l.cta, ic, r * 0.96f, 2.3f, l.ctaT);
            l.texto(hecho != null ? "Deshacer" : l.w >= 215 ? "Añadir gasto" : "Gasto",
                    11 + r * 2 + 12, l.h / 2, 18, true, l.tinta, l.w - r * 2 - 38);
        }
        if (hecho != null) l.zona(0, 0, l.w, l.h, "Deshacer", WidgetAcciones.deshacer(l.ctx, hecho.optString("id")));
        else abrir(l, 0, 0, l.w, l.h, sinDatos, null, "Añadir gasto");
    }
}
