package com.roblesgg.split;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.Normalizer;
import java.util.Calendar;
import java.util.Iterator;
import java.util.Locale;

/**
 * Los movimientos que ha contado el banco y esperan un sí o un no.
 *
 * Aquí se guarda qué apps se leen y a qué cuenta van, y la cola de lo leído.
 * Nada de esto toca los datos de la app: solo cuando dices que sí pasa a
 * ColaGastos, igual que un gasto apuntado desde el widget.
 */
final class AvisosBanco {

    private AvisosBanco() { }

    private static final String PREFS = "split.banco";
    private static final String APPS = "apps";          /* { paquete: { nombre, cuenta } } */
    private static final String COLA = "cola";
    private static final String ULTIMOS = "ultimos";    /* para no contar dos veces lo mismo */
    private static final String AL_MOMENTO = "alMomento";
    static final String CANAL = "banco";
    private static final int TOPE = 200;

    /* Dos avisos del mismo pago: el del banco y el de Google Wallet. */
    private static final long MISMO_PAGO = 10 * 60 * 1000L;
    /* El mismo aviso, que se vuelve a poner. */
    private static final long MISMO_AVISO = 2 * 60 * 1000L;

    private static SharedPreferences p(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONArray lista(Context ctx, String k) {
        try { return new JSONArray(p(ctx).getString(k, "[]")); }
        catch (JSONException e) { return new JSONArray(); }
    }

    /* ---------- qué se lee ---------- */

    static JSONObject apps(Context ctx) {
        try { return new JSONObject(p(ctx).getString(APPS, "{}")); }
        catch (JSONException e) { return new JSONObject(); }
    }

    static boolean alMomento(Context ctx) { return p(ctx).getBoolean(AL_MOMENTO, true); }

    static void configurar(Context ctx, JSONObject apps, Boolean alMomento) {
        SharedPreferences.Editor e = p(ctx).edit();
        if (apps != null) e.putString(APPS, apps.toString());
        if (alMomento != null) e.putBoolean(AL_MOMENTO, alMomento);
        e.commit();
    }

    /** Los recibos de Google Wallet los puede mandar Wallet o los servicios de Google. */
    static String deQuien(String paquete) {
        return "com.google.android.gms".equals(paquete) ? "com.google.android.apps.walletnfcrel" : paquete;
    }

    /* ---------- lo leído ---------- */

    static synchronized JSONArray cola(Context ctx) { return lista(ctx, COLA); }

    /** Guarda uno si es nuevo. Devuelve lo guardado, o null si ya estaba contado. */
    static synchronized JSONObject poner(Context ctx, String paquete, LectorBanco.Leido x, String texto, long cuando) {
        JSONArray ult = lista(ctx, ULTIMOS), cola = lista(ctx, COLA), queda = new JSONArray();
        long ahora = System.currentTimeMillis();
        int huella = (texto == null ? "" : texto).hashCode();
        try {
            for (int i = 0; i < ult.length(); i++) {
                JSONObject u = ult.getJSONObject(i);
                long hace = Math.abs(cuando - u.optLong("cuando"));
                boolean igual = u.optLong("cent") == x.cent && u.optBoolean("entra") == x.entra;
                boolean suyo = paquete.equals(u.optString("app"));
                if (igual && (suyo ? hace < MISMO_AVISO && u.optInt("huella") == huella
                                   : hace < MISMO_PAGO && !u.optBoolean("doble"))) {
                    if (!suyo) {
                        /* El segundo aviso de un pago solo casa una vez: si
                           no, el café de después se quedaría sin contar. Y si
                           trae el nombre que al primero le faltaba, se le pone. */
                        u.put("doble", true);
                        SharedPreferences.Editor e = p(ctx).edit().putString(ULTIMOS, ult.toString());
                        for (int k = 0; k < cola.length() && !x.nota.isEmpty(); k++) {
                            JSONObject a = cola.getJSONObject(k);
                            if (a.optString("id").equals(u.optString("id")) && a.optString("nota").isEmpty()) {
                                a.put("nota", x.nota);
                                e.putString(COLA, cola.toString());
                            }
                        }
                        e.commit();
                    }
                    return null;
                }
                if (ahora - u.optLong("cuando") < 24 * 3600 * 1000L && ult.length() - i < 60) queda.put(u);
            }

            Calendar c = Calendar.getInstance();
            c.setTimeInMillis(cuando);
            JSONObject a = new JSONObject();
            a.put("id", "b" + Long.toString(ahora, 36) + Integer.toString((int) (Math.random() * 46656), 36));
            a.put("app", paquete);
            a.put("cent", x.cent);
            a.put("entra", x.entra);
            a.put("cajero", x.cajero);
            a.put("nota", x.nota);
            a.put("texto", texto == null ? "" : texto.length() > 300 ? texto.substring(0, 300) : texto);
            a.put("fecha", String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH)));
            a.put("hora", String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE)));

            JSONArray nueva = new JSONArray();
            for (int i = Math.max(0, cola.length() - TOPE + 1); i < cola.length(); i++) nueva.put(cola.get(i));
            nueva.put(a);
            queda.put(new JSONObject().put("id", a.getString("id")).put("app", paquete).put("cent", x.cent)
                    .put("entra", x.entra).put("cuando", cuando).put("huella", huella));
            boolean ok = p(ctx).edit().putString(COLA, nueva.toString()).putString(ULTIMOS, queda.toString()).commit();
            return ok ? a : null;
        } catch (JSONException e) {
            return null;
        }
    }

    static synchronized JSONObject buscar(Context ctx, String id) {
        JSONArray l = lista(ctx, COLA);
        for (int i = 0; i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i);
            if (a != null && a.optString("id").equals(id)) return a;
        }
        return null;
    }

    /** Lo saca de la cola y lo devuelve; null si ya no estaba. */
    static synchronized JSONObject quitar(Context ctx, String id) {
        JSONArray l = lista(ctx, COLA), queda = new JSONArray();
        JSONObject fuera = null;
        for (int i = 0; i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i);
            if (a == null) continue;
            if (a.optString("id").equals(id)) fuera = a; else queda.put(a);
        }
        if (fuera == null) return null;
        return p(ctx).edit().putString(COLA, queda.toString()).commit() ? fuera : null;
    }

    /** Para deshacer: vuelve a la cola. */
    static synchronized void devolver(Context ctx, JSONObject a) {
        JSONArray l = lista(ctx, COLA);
        if (buscar(ctx, a.optString("id")) != null) return;
        l.put(a);
        p(ctx).edit().putString(COLA, l.toString()).commit();
    }

    /* ---------- qué propone ---------- */

    static String llano(String s) {
        return Normalizer.normalize(s == null ? "" : s.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("[\\u0300-\\u036f]", "").replaceAll("[^a-z0-9]+", " ").trim();
    }

    /** La misma regla que categoriaDe en js/data/banco.js: el sitio conocido más largo. */
    static String categoria(JSONObject foto, String nota) {
        JSONObject m = foto.optJSONObject("comercios");
        if (m == null) return "";
        String s = " " + llano(nota) + " ", mejor = "";
        for (Iterator<String> i = m.keys(); i.hasNext(); ) {
            String k = i.next();
            if (k.length() > mejor.length() && s.contains(" " + k + " ")) mejor = k;
        }
        return mejor.isEmpty() ? "" : m.optString(mejor);
    }

    static String cuenta(Context ctx, JSONObject foto, String paquete) {
        JSONObject a = apps(ctx).optJSONObject(paquete);
        String id = a == null ? "" : a.optString("cuenta");
        JSONArray l = foto.optJSONArray("cuentas");
        for (int i = 0; l != null && i < l.length(); i++) {
            if (l.optJSONObject(i).optString("id").equals(id)) return id;
        }
        return l != null && l.length() > 0 ? l.optJSONObject(0).optString("id") : "";
    }

    private static String nombre(JSONArray l, String id) {
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject x = l.optJSONObject(i);
            if (x != null && x.optString("id").equals(id)) return x.optString("nombre");
        }
        return "";
    }

    /** Si ya hay uno igual de estos días, o un programado que toca, su nombre. */
    private static String yaTengo(JSONObject foto, JSONObject a) {
        JSONArray l = foto.optJSONArray("tengo");
        for (int i = 0; l != null && i < l.length(); i++) {
            JSONObject x = l.optJSONObject(i);
            if (x != null && x.optLong("cent") == a.optLong("cent") && x.optBoolean("entra") == a.optBoolean("entra")) return x.optString("nota");
        }
        return "";
    }

    /* ---------- preguntar al momento ---------- */

    private static void canal(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CANAL) != null) return;
        /* Arriba, con los que importan y sus botones a mano, pero sin ruido:
           ya ha sonado el aviso del banco. */
        NotificationChannel c = new NotificationChannel(CANAL, "Del banco", NotificationManager.IMPORTANCE_DEFAULT);
        c.setSound(null, null);
        c.enableVibration(false);
        c.setDescription("Pregunta si apuntas lo que acaba de contar tu banco");
        nm.createNotificationChannel(c);
    }

    static int codigo(String id) { return 0x20000 | (id.hashCode() & 0xffff); }

    static void callar(Context ctx, String id) { NotificationManagerCompat.from(ctx).cancel(codigo(id)); }

    private static PendingIntent manda(Context ctx, String que, String id, String aviso) {
        return PendingIntent.getBroadcast(ctx, 0, new Intent(ctx, BancoAcciones.class).setAction(que)
                        .setData(Uri.parse("split://banco/" + que + "/" + id)).putExtra("id", id).putExtra("aviso", aviso)
                        .addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static NotificationCompat.Builder base(Context ctx, String titulo, String texto) {
        canal(ctx);
        return new NotificationCompat.Builder(ctx, CANAL)
                .setSmallIcon(R.drawable.ic_aviso).setColor(ContextCompat.getColor(ctx, R.color.splitInk))
                .setContentTitle(titulo).setContentText(texto).setAutoCancel(true).setOnlyAlertOnce(true)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPriority(NotificationCompat.PRIORITY_DEFAULT);
    }

    private static void sacar(Context ctx, String id, NotificationCompat.Builder b) {
        /* Cada uno en su grupo: si Android los junta, esconde los botones. */
        b.setGroup("banco-" + id);
        try { NotificationManagerCompat.from(ctx).notify(codigo(id), b.build()); }
        catch (SecurityException e) { /* sin permiso no se avisa, pero en la app está */ }
    }

    static String titulo(Context ctx, JSONObject a) {
        String n = a.optString("nota");
        if (n.isEmpty()) n = a.optBoolean("entra") ? "Un ingreso" : "Un gasto";
        return WidgetDatos.oculto(ctx) ? n : n + ", " + (a.optBoolean("entra") ? "+" : "") + Dinero.justo(a.optLong("cent"));
    }

    static void preguntar(Context ctx, JSONObject a) {
        JSONObject foto = WidgetDatos.foto(ctx);
        String id = a.optString("id"), cat = a.optBoolean("cajero") || a.optBoolean("entra") ? "" : categoria(foto, a.optString("nota"));
        String nom = nombre(foto.optJSONArray("nombres"), cat), cta = nombre(foto.optJSONArray("cuentas"), cuenta(ctx, foto, a.optString("app")));
        String tengo = yaTengo(foto, a);
        boolean directo = !nom.isEmpty() && !cta.isEmpty() && tengo.isEmpty();
        NotificationCompat.Builder b = base(ctx, titulo(ctx, a), directo ? "¿Lo apunto en " + nom + ", de " + cta + "?"
                : tengo.isEmpty() ? "Toca para apuntarlo" : "Puede que ya lo tengas: " + tengo)
                .setContentIntent(WidgetDatos.abrirApp(ctx, WidgetDatos.pedido("abrir", "banco", "id", id)));
        if (directo) b.addAction(0, "Apuntar", manda(ctx, BancoAcciones.SI, id, null));
        b.addAction(0, "Descartar", manda(ctx, BancoAcciones.NO, id, null));
        sacar(ctx, id, b);
    }

    static void hecho(Context ctx, JSONObject a) {
        String id = a.optString("id");
        sacar(ctx, id, base(ctx, "Apuntado", titulo(ctx, a)).setTimeoutAfter(10000)
                .addAction(0, "Deshacer", manda(ctx, BancoAcciones.DESHACER, id, a.toString())));
    }
}
