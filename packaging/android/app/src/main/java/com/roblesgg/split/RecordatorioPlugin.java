package com.roblesgg.split;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import org.json.JSONArray;
import org.json.JSONObject;


/**
 * Los avisos de lo programado.
 *
 * El aviso tiene que salir aunque la app esté cerrada, así que lo lleva
 * AlarmManager y no un temporizador de JavaScript. El lado web manda la
 * lista completa cada vez que cambia algo, y aquí se pone una alarma por
 * cada instante. La lista se guarda también en el móvil porque las alarmas
 * NO sobreviven a un reinicio: al encender se vuelven a poner.
 */
@CapacitorPlugin(
        name = "Recordatorio",
        permissions = {
                @Permission(alias = "avisos", strings = { android.Manifest.permission.POST_NOTIFICATIONS })
        })
public class RecordatorioPlugin extends Plugin {

    public static final String CANAL = "cobros";
    public static final String EXTRA_TITULO = "recordatorioTitulo";
    public static final String EXTRA_TEXTO = "recordatorioTexto";
    public static final String EXTRA_REC = "recordatorioRec";
    public static final String EXTRA_PENDIENTE = "recordatorioPendiente";
    public static final String EXTRA_PREGUNTA = "recordatorioPregunta";

    private static final String PREFS = "split.recordatorios";
    private static final int TOPE = 100;

    /** Los ids de alarma se derivan de esto para no chocar con nada. */
    private static final int BASE = 7000;

    @Override
    public void load() {
        crearCanal(getContext());
    }

    static void crearCanal(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CANAL) != null) return;

        NotificationChannel canal = new NotificationChannel(
                CANAL, "Cobros y pagos", NotificationManager.IMPORTANCE_DEFAULT);
        canal.setDescription("Avisos de lo que toca cobrar o pagar");
        nm.createNotificationChannel(canal);
    }

    /** ¿Puede la app enseñar notificaciones? */
    @PluginMethod
    public void disponible(PluginCall call) {
        JSObject r = new JSObject();
        r.put("permitido", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(r);
    }

    /** Pide el permiso de notificaciones (Android 13+). */
    @PluginMethod
    public void pedirPermiso(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) { call.resolve(); return; }
        requestPermissionForAlias("avisos", call, "trasPermiso");
    }

    @com.getcapacitor.annotation.PermissionCallback
    private void trasPermiso(PluginCall call) {
        JSObject r = new JSObject();
        r.put("permitido", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(r);
    }

    /**
     * ¿Puede el sistema poner alarmas a su hora exacta? Desde Android 12
     * no se concede de oficio, y sin ella el aviso puede llegar horas
     * tarde. Se contesta también qué hacer al respecto, para que el lado
     * web no tenga que saber de versiones de Android.
     */
    @PluginMethod
    public void alarmasExactas(PluginCall call) {
        JSObject r = new JSObject();
        boolean puede = true;
        boolean sePuedePedir = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
            puede = am == null || am.canScheduleExactAlarms();
            sePuedePedir = !puede;
        }
        r.put("exactas", puede);
        r.put("sePuedePedir", sePuedePedir);
        call.resolve(r);
    }

    /**
     * Abre la pantalla del sistema donde se conceden las alarmas exactas.
     * No hay forma de pedirlo con un diálogo: Android obliga a pasar por
     * ajustes.
     */
    @PluginMethod
    public void pedirAlarmasExactas(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                Intent i = new Intent("android.settings.REQUEST_SCHEDULE_EXACT_ALARM");
                i.setData(android.net.Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            } catch (Exception e) {
                call.reject("no se ha podido abrir los ajustes de alarmas");
                return;
            }
        }
        call.resolve();
    }

    /**
     * Reemplaza todos los avisos. Cada uno es
     *   { cuando: instante en ms, titulo, texto, rec, pendiente, pregunta }
     */
    @PluginMethod
    public void programar(PluginCall call) {
        JSArray avisos = call.getArray("avisos");
        String lista = avisos == null ? "[]" : avisos.toString();
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("lista", lista).apply();
        JSObject r = new JSObject();
        r.put("programados", ponerTodas(getContext()));
        call.resolve(r);
    }

    /** Pone las alarmas de la lista guardada. También al encender el móvil. */
    static int ponerTodas(Context ctx) {
        borrarTodas(ctx);
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int puestas = 0;
        try {
            JSONArray l = new JSONArray(p.getString("lista", "[]"));
            for (int i = 0; i < l.length() && puestas < TOPE; i++) {
                JSONObject a = l.optJSONObject(i);
                if (a == null || a.optLong("cuando") <= System.currentTimeMillis()) continue;
                poner(ctx, BASE + puestas, a);
                puestas++;
            }
        } catch (Exception e) { /* una lista rota no pone nada */ }
        p.edit().putInt("cuantos", puestas).apply();
        return puestas;
    }

    private static void poner(Context ctx, int codigo, JSONObject a) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, RecordatorioReceiver.class);
        i.putExtra(EXTRA_TITULO, a.optString("titulo", "Split"));
        i.putExtra(EXTRA_TEXTO, a.optString("texto", ""));
        i.putExtra(EXTRA_REC, a.optString("rec", ""));
        i.putExtra(EXTRA_PENDIENTE, a.optString("pendiente", ""));
        i.putExtra(EXTRA_PREGUNTA, a.optBoolean("pregunta", false));
        PendingIntent pi = PendingIntent.getBroadcast(ctx, codigo, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long cuando = a.optLong("cuando");
        /* La exacta necesita un permiso que Android 12 no da de oficio: se
           intenta, y si no, la otra. Llegar diez minutos tarde a un «mañana
           pagas la luz» no rompe nada. */
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pi);
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pi);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pi);
        }
    }

    private static void borrarTodas(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        /* 120 era el tope de las versiones de antes. */
        int cuantos = Math.max(120, ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("cuantos", 0));
        for (int i = 0; i < cuantos; i++) {
            PendingIntent pi = PendingIntent.getBroadcast(ctx, BASE + i, new Intent(ctx, RecordatorioReceiver.class),
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pi != null) { am.cancel(pi); pi.cancel(); }
        }
    }

    /** Lanza la notificación. La llama el receptor cuando salta la alarma. */
    static void avisar(Context ctx, Intent de) {
        crearCanal(ctx);
        String titulo = de.getStringExtra(EXTRA_TITULO), texto = de.getStringExtra(EXTRA_TEXTO);
        String rec = de.getStringExtra(EXTRA_REC), pend = de.getStringExtra(EXTRA_PENDIENTE);
        if (rec == null) rec = "";
        if (pend == null) pend = "";
        boolean pregunta = de.getBooleanExtra(EXTRA_PREGUNTA, false);
        int codigo = (rec + pend).hashCode() & 0x0000ffff;

        String abre = WidgetDatos.pedido("abrir", "aviso", "id", rec, "pendiente", pend);
        String luego = WidgetDatos.pedido("abrir", "aviso", "id", rec, "pendiente", pend, "posponer", "si");
        PendingIntent ver = WidgetDatos.abrirApp(ctx, abre);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CANAL)
                .setSmallIcon(R.drawable.ic_aviso)
                .setColor(ContextCompat.getColor(ctx, R.color.splitInk))
                .setContentTitle(titulo == null ? "Split" : titulo)
                .setContentText(texto)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
                .setAutoCancel(true)
                .setContentIntent(ver)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        if (!rec.isEmpty() || !pend.isEmpty()) {
            b.addAction(0, pregunta ? "Poner importe" : "Ya está hecho", ver);
            b.addAction(0, "Posponer", WidgetDatos.abrirApp(ctx, luego));
        }
        try {
            NotificationManagerCompat.from(ctx).notify(codigo, b.build());
        } catch (SecurityException e) {
            /* sin permiso de notificaciones: no se avisa y ya está */
        }
    }
}
