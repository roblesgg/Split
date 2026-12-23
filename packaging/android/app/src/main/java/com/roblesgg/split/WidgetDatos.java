package com.roblesgg.split;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * La foto que pintan los widgets, y cómo se abre la app desde ellos.
 *
 * La app manda los importes en céntimos, y a eso se le descuenta lo que
 * haya en la cola: si acabas de apuntar un café desde el widget de al lado,
 * el total baja ya, sin esperar a que abras la app.
 */
final class WidgetDatos {

    private WidgetDatos() { }

    static final String PREFS = "split.widgets";
    private static final String FOTO = "foto";
    private static final String OCULTO = "oculto";
    private static final String OCULTO_APP = "ocultoApp";
    private static final String HECHO = "hecho";

    /** Lo que se le pide a la app al abrirla, en JSON: ver App.desdeFuera. */
    static final String EXTRA_ABRIR = "abrir";

    /** Lo que dura «Apuntado… Deshacer» antes de volver a su cara. */
    static final long DURA = 6000;

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void guardar(Context ctx, String foto) {
        JSONObject f;
        try { f = new JSONObject(foto); } catch (Exception e) { return; }
        SharedPreferences p = prefs(ctx);
        SharedPreferences.Editor e = p.edit().putString(FOTO, foto);
        /* El ojito del widget y el de la app son cada uno el suyo, pero
           tocar el de la app manda sobre los dos. */
        boolean app = f.optBoolean("oculto", false);
        if (!p.contains(OCULTO_APP) || p.getBoolean(OCULTO_APP, false) != app) {
            e.putBoolean(OCULTO_APP, app).putBoolean(OCULTO, app);
        }
        e.apply();
    }

    static boolean oculto(Context ctx) { return prefs(ctx).getBoolean(OCULTO, false); }

    static void cambiarOjo(Context ctx) {
        prefs(ctx).edit().putBoolean(OCULTO, !oculto(ctx)).apply();
    }

    /** La foto con la cola ya descontada. Vacía si la app aún no ha mandado ninguna. */
    static JSONObject foto(Context ctx) {
        JSONObject f;
        try { f = new JSONObject(prefs(ctx).getString(FOTO, "{}")); }
        catch (JSONException e) { return new JSONObject(); }
        try {
            JSONArray limites = f.optJSONArray("limites");
            for (int k = 0; limites != null && k < limites.length(); k++) {
                JSONObject l = limites.getJSONObject(k);
                String hasta = l.optString("hasta", "");
                /* El periodo ya ha acabado: empieza de cero aunque no hayas
                   abierto la app. */
                if (hasta.length() == 10 && hasta.compareTo(Dinero.hoy()) < 0) l.put("gastado", 0);
            }
            JSONArray cola = ColaGastos.lista(ctx);
            for (int i = 0; i < cola.length(); i++) descontar(f, limites, cola.getJSONObject(i));
        } catch (JSONException e) { /* se enseña lo que haya */ }
        return f;
    }

    private static void descontar(JSONObject f, JSONArray limites, JSONObject g) throws JSONException {
        long v = g.optLong("importe", 0);
        String cta = g.optString("cuenta"), cat = g.optString("cat");
        JSONArray cuentas = f.optJSONArray("cuentas");
        for (int k = 0; cuentas != null && k < cuentas.length(); k++) {
            JSONObject c = cuentas.getJSONObject(k);
            if (!cta.equals(c.optString("id"))) continue;
            c.put("saldo", c.optLong("saldo") - v);
            if (c.optBoolean("suma", true)) f.put("total", f.optLong("total") - v);
        }
        for (int k = 0; limites != null && k < limites.length(); k++) {
            JSONObject l = limites.getJSONObject(k);
            JSONArray sus = l.optJSONArray("cuentas");
            if (!esta(l.optJSONArray("cats"), cat)) continue;
            if (sus != null && sus.length() > 0 && !esta(sus, cta)) continue;
            l.put("gastado", l.optLong("gastado") + v);
        }
    }

    private static boolean esta(JSONArray l, String x) {
        for (int i = 0; l != null && i < l.length(); i++) if (x.equals(l.optString(i))) return true;
        return false;
    }

    /* ---------- lo último que se ha apuntado ---------- */

    static void marcarHecho(Context ctx, String id, String texto, String cuenta) {
        try {
            JSONObject h = new JSONObject();
            h.put("id", id).put("texto", texto).put("cuenta", cuenta)
             .put("hasta", System.currentTimeMillis() + DURA);
            prefs(ctx).edit().putString(HECHO, h.toString()).commit();
        } catch (JSONException e) { /* sin deshacer, pero apuntado */ }
    }

    static JSONObject hecho(Context ctx) {
        try {
            JSONObject h = new JSONObject(prefs(ctx).getString(HECHO, "{}"));
            return h.has("id") && h.optLong("hasta") > System.currentTimeMillis() ? h : null;
        } catch (JSONException e) { return null; }
    }

    static void olvidarHecho(Context ctx) { prefs(ctx).edit().remove(HECHO).commit(); }

    /* ---------- abrir ---------- */

    /** Lo que se le pide a la app: pares clave, valor. */
    static String pedido(String... kv) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i + 1 < kv.length; i += 2) o.put(kv[i], kv[i + 1]); }
        catch (JSONException e) { /* imposible con textos */ }
        return o.toString();
    }

    static Intent intentApp(Context ctx, String pedido) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setAction(Intent.ACTION_MAIN);
        i.addCategory(Intent.CATEGORY_LAUNCHER);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (pedido != null) {
            i.putExtra(EXTRA_ABRIR, pedido);
            /* Dos PendingIntent que solo se distinguen en los extras son el
               mismo para Android: la dirección los hace distintos. */
            i.setData(Uri.parse("split://abrir/" + Uri.encode(pedido)));
        }
        return i;
    }

    static PendingIntent abrirApp(Context ctx, String pedido) {
        return PendingIntent.getActivity(ctx, 0, intentApp(ctx, pedido),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** La ventana rápida de apuntar, sobre la pantalla de inicio. */
    static PendingIntent abrirRapido(Context ctx, String cat) {
        Intent i = new Intent(ctx, GastoActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        i.setData(Uri.parse("split://rapido/" + Uri.encode(cat == null ? "" : cat)));
        i.putExtra("cat", cat);
        return PendingIntent.getActivity(ctx, 0, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /* ---------- repintar ---------- */

    static final Class<?>[] TODOS = { ApuntarWidget.class, SaldoWidget.class, LimiteWidget.class,
                                      ProximoWidget.class, AccionesWidget.class };

    static void repintarTodos(Context ctx) {
        AppWidgetManager am = AppWidgetManager.getInstance(ctx);
        for (Class<?> w : TODOS) {
            int[] ids = am.getAppWidgetIds(new ComponentName(ctx, w));
            if (ids == null) continue;
            for (int id : ids) WidgetBase.de(w).pintar(ctx, am, id);
        }
    }
}
