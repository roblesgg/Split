package com.roblesgg.split;

import android.content.Context;

import org.json.JSONObject;

/** Lo próximo que toca cobrar o pagar, con su botón para dejarlo hecho. */
public class ProximoWidget extends WidgetBase {

    @Override int[] deSalida() { return new int[] { 165, 165 }; }

    @Override String cuenta(Context ctx) {
        JSONObject p = WidgetDatos.foto(ctx).optJSONObject("prox");
        return p == null ? "Nada programado" : p.optString("titulo") + ", " + Dinero.dia(p.optString("dia"));
    }

    @Override void dibujar(Lienzo l) {
        JSONObject f = WidgetDatos.foto(l.ctx), p = f.optJSONObject("prox");
        if (!f.optBoolean("hay")) { vacio(l); return; }
        l.cristal(0, 0, l.w, l.h, 34);
        l.zona(0, 0, l.w, l.h, "Ver los programados", app(l, "abrir", "pagos"));
        float an = l.w - 40;
        if (p == null) {
            l.texto("Nada programado", 20, l.h / 2 - 11, 18, true, l.tinta, an);
            l.texto("Añade un recibo", 20, l.h / 2 + 12, 14.5f, false, l.suave, an);
            return;
        }
        long v = p.optLong("importe");
        String cola = ", " + Dinero.dia(p.optString("dia"));
        String cifra = v <= 0 ? "¿Cuánto?" : WidgetDatos.oculto(l.ctx) ? Dinero.TAPA
                : (p.optBoolean("aprox") ? "~" : "") + Dinero.justo(v);
        String dice = p.optBoolean("aprox") ? "Confirmar" : p.optBoolean("entra") ? "Ya cobrado" : "Ya está hecho";
        String pedido = WidgetDatos.pedido("abrir", "aviso", "id", p.optString("rec"), "pendiente", p.optString("pendiente"));

        if (l.h < 124) {
            boolean boton = l.w >= 230;
            float bw = boton ? Math.min(140, l.ancho(dice, 15, true) + 36) : 0;
            l.textoDos(p.optString("titulo"), cola, 20, l.h / 2 - 15, 14, l.suave, an - bw - (boton ? 12 : 0));
            l.texto(cifra, 20, l.h / 2 + 9, 26, true, p.optBoolean("entra") ? (l.noche ? 0xFF8FD0AE : 0xFF1B6242) : l.tinta, an - bw - 12);
            if (boton) boton(l, l.w - 16 - bw, l.h / 2 - 23, bw, 46, dice, pedido);
            return;
        }
        float y = Math.max(20, l.h / 2 - 62);
        l.textoDos(p.optString("titulo"), cola, 20, y + 9, 14, l.suave, an);
        l.texto(cifra, 20, y + 40, 36, true, p.optBoolean("entra") ? (l.noche ? 0xFF8FD0AE : 0xFF1B6242) : l.tinta, an);
        boton(l, 14, Math.min(l.h - 60, y + 76), l.w - 28, 46, dice, pedido);
    }

    private void boton(Lienzo l, float x, float y, float w, float h, String t, String pedido) {
        l.caja(x, y, w, h, h / 2, l.cta);
        l.textoCentro(t, x + w / 2, y + h / 2, 15.5f, true, l.ctaT, w - 18);
        l.zona(x, y, w, h, t, WidgetDatos.abrirApp(l.ctx, pedido));
    }
}
