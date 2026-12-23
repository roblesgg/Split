package com.roblesgg.split;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONObject;

/**
 * Lo que se hace desde un widget sin abrir nada: apuntar un gasto de los de
 * siempre, deshacerlo y tapar las cifras. No está exportado: solo lo llaman
 * los propios widgets.
 */
public class WidgetAcciones extends BroadcastReceiver {

    private static final String APUNTAR = "com.roblesgg.split.APUNTAR";
    private static final String DESHACER = "com.roblesgg.split.DESHACER";
    private static final String OJO = "com.roblesgg.split.OJO";
    private static final String VOLVER = "com.roblesgg.split.VOLVER";

    /* Dos toques seguidos en el mismo gasto son un toque: con dinero, el
       doble toque sin querer sale caro. */
    private static long ultimo = 0;
    private static String cual = "";

    private static PendingIntent manda(Context ctx, Intent i) {
        i.addFlags(Intent.FLAG_RECEIVER_FOREGROUND);      /* un toque no espera cola */
        return PendingIntent.getBroadcast(ctx, 0, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent apuntar(Context ctx, JSONObject g) {
        String s = g.toString();
        return manda(ctx, new Intent(ctx, WidgetAcciones.class).setAction(APUNTAR)
                .setData(Uri.parse("split://apuntar/" + Uri.encode(s))).putExtra("gasto", s));
    }

    static PendingIntent deshacer(Context ctx, String id) {
        return manda(ctx, new Intent(ctx, WidgetAcciones.class).setAction(DESHACER)
                .setData(Uri.parse("split://deshacer/" + id)).putExtra("id", id));
    }

    static PendingIntent ojo(Context ctx) {
        return manda(ctx, new Intent(ctx, WidgetAcciones.class).setAction(OJO));
    }

    @Override
    public void onReceive(final Context ctx, Intent i) {
        String a = i == null ? null : i.getAction();
        if (APUNTAR.equals(a)) {
            long ahora = System.currentTimeMillis();
            String este = String.valueOf(i.getStringExtra("gasto"));
            if (ahora - ultimo < (este.equals(cual) ? 3000 : 600)) return;
            ultimo = ahora;
            cual = este;
            try {
                JSONObject g = new JSONObject(i.getStringExtra("gasto"));
                String nota = g.optString("nota");
                String id = ColaGastos.poner(ctx, g.optLong("importe"), g.optString("cat"), g.optString("cuenta"), nota);
                if (id != null) hecho(ctx, id, nota, g.optLong("importe"), g.optString("cuenta"));
            } catch (Exception e) { return; }
            volverLuego(ctx);
        } else if (DESHACER.equals(a)) {
            /* Si la app ya se lo ha llevado, aquí no queda nada que quitar:
               allí se borra como cualquier otro. */
            ColaGastos.quitar(ctx, i.getStringExtra("id"));
            WidgetDatos.olvidarHecho(ctx);
            ultimo = 0;
            WidgetDatos.repintarTodos(ctx);
        } else if (OJO.equals(a)) {
            WidgetDatos.cambiarOjo(ctx);
            WidgetDatos.repintarTodos(ctx);
        } else if (VOLVER.equals(a)) {
            WidgetDatos.repintarTodos(ctx);
        }
    }

    /** «Café, 3,20 €» en todos los widgets de apuntar, y el total al día. */
    static void hecho(Context ctx, String id, String nota, long cent, String cuenta) {
        String nombre = "";
        org.json.JSONArray l = WidgetDatos.foto(ctx).optJSONArray("cuentas");
        for (int k = 0; l != null && k < l.length(); k++) {
            JSONObject c = l.optJSONObject(k);
            if (c != null && c.optString("id").equals(cuenta)) nombre = c.optString("nombre");
        }
        WidgetDatos.marcarHecho(ctx, id, (nota.isEmpty() ? "Gasto" : nota) + ", " + Dinero.justo(cent),
                nombre.isEmpty() ? "Split" : nombre);
        WidgetDatos.repintarTodos(ctx);
    }

    /* A los seis segundos el widget vuelve a su cara. Lo normal es que lo
       haga el propio proceso; por si Android lo cierra antes, queda también
       una alarma. No se le pide que espere con goAsync: mientras esperase,
       el toque de «Deshacer» se quedaría en la cola. */
    static void volverLuego(Context c) {
        final Context ctx = c.getApplicationContext();
        programarVuelta(ctx);
        new Handler(Looper.getMainLooper()).postDelayed(() -> WidgetDatos.repintarTodos(ctx), WidgetDatos.DURA + 200);
    }

    private static void programarVuelta(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        am.set(AlarmManager.RTC, System.currentTimeMillis() + WidgetDatos.DURA + 2500,
                manda(ctx, new Intent(ctx, WidgetAcciones.class).setAction(VOLVER)));
    }
}
