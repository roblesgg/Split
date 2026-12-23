package com.roblesgg.split;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONException;
import org.json.JSONObject;

/** Los botones de «¿Lo apunto?»: sí, no y deshacer, sin abrir la app. */
public class BancoAcciones extends BroadcastReceiver {

    static final String SI = "com.roblesgg.split.BANCO_SI";
    static final String NO = "com.roblesgg.split.BANCO_NO";
    static final String DESHACER = "com.roblesgg.split.BANCO_DESHACER";

    @Override
    public void onReceive(Context ctx, Intent i) {
        String que = i == null ? null : i.getAction(), id = i == null ? null : i.getStringExtra("id");
        if (que == null || id == null) return;
        if (NO.equals(que)) {
            AvisosBanco.quitar(ctx, id);
            AvisosBanco.callar(ctx, id);
        } else if (SI.equals(que)) {
            JSONObject a = AvisosBanco.buscar(ctx, id);
            if (a == null) { AvisosBanco.callar(ctx, id); return; }
            JSONObject foto = WidgetDatos.foto(ctx);
            /* Primero se apunta y luego se quita de la espera: si algo se
               corta en medio, sobra una pregunta y no falta un gasto. */
            if (!ColaGastos.poner(ctx, id, a.optLong("cent"), AvisosBanco.categoria(foto, a.optString("nota")),
                    AvisosBanco.cuenta(ctx, foto, a.optString("app")), a.optString("nota"),
                    a.optString("fecha"), a.optString("hora"))) return;
            AvisosBanco.quitar(ctx, id);
            AvisosBanco.hecho(ctx, a);
            WidgetDatos.repintarTodos(ctx);
        } else if (DESHACER.equals(que)) {
            /* Si la app ya se lo ha llevado, allí se borra como cualquier otro. */
            try {
                if (ColaGastos.tiene(ctx, id) && ColaGastos.quitar(ctx, id)) {
                    AvisosBanco.devolver(ctx, new JSONObject(String.valueOf(i.getStringExtra("aviso"))));
                    WidgetDatos.repintarTodos(ctx);
                }
            } catch (JSONException e) { /* imposible: lo escribimos nosotros */ }
            AvisosBanco.callar(ctx, id);
        }
    }
}
