package com.roblesgg.split;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/**
 * Los gastos apuntados desde el widget, esperando a que la app los recoja.
 *
 * El widget no toca los datos de la app: los datos solo los escribe la app.
 * Aquí se dejan apuntados y ella se los lleva al abrirse. Cada uno tiene su
 * id, que acaba siendo el del movimiento, así que recogerlo dos veces no lo
 * apunta dos veces.
 */
final class ColaGastos {

    private ColaGastos() { }

    private static final String PREFS = "split.cola";
    private static final String CLAVE = "gastos";

    private static SharedPreferences p(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized JSONArray lista(Context ctx) {
        try { return new JSONArray(p(ctx).getString(CLAVE, "[]")); }
        catch (JSONException e) { return new JSONArray(); }
    }

    /* commit y no apply: es dinero, y el proceso de un widget puede morir en
       cuanto termina de atender el toque. */
    private static boolean guardar(Context ctx, JSONArray l) {
        return p(ctx).edit().putString(CLAVE, l.toString()).commit();
    }

    /** Devuelve el id, o null si no se ha podido guardar. */
    static synchronized String poner(Context ctx, long cent, String cat, String cuenta, String nota) {
        if (cent <= 0) return null;
        String id = "w" + Long.toString(System.currentTimeMillis(), 36)
                + Integer.toString((int) (Math.random() * 46656), 36);
        try {
            JSONObject g = new JSONObject();
            g.put("id", id);
            g.put("importe", cent);
            g.put("cat", cat == null ? "" : cat);
            g.put("cuenta", cuenta == null ? "" : cuenta);
            g.put("nota", nota == null ? "" : nota);
            g.put("fecha", Dinero.hoy());
            g.put("hora", Dinero.hora());
            JSONArray l = lista(ctx);
            l.put(g);
            return guardar(ctx, l) ? id : null;
        } catch (JSONException e) {
            return null;
        }
    }

    static synchronized boolean quitar(Context ctx, Set<String> ids) {
        JSONArray l = lista(ctx), queda = new JSONArray();
        for (int i = 0; i < l.length(); i++) {
            JSONObject g = l.optJSONObject(i);
            if (g != null && !ids.contains(g.optString("id"))) queda.put(g);
        }
        return queda.length() == l.length() || guardar(ctx, queda);
    }

    static boolean quitar(Context ctx, String id) {
        Set<String> s = new HashSet<>();
        s.add(id);
        return quitar(ctx, s);
    }
}
