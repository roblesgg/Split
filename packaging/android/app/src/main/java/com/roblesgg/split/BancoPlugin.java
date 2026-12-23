package com.roblesgg.split;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** El puente entre la app y lo que cuentan los avisos del banco. */
@CapacitorPlugin(name = "Banco")
public class BancoPlugin extends Plugin {

    /** Cómo está todo: permiso, apps elegidas y lo que espera respuesta. */
    @PluginMethod
    public void estado(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("permiso", NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName()));
        r.put("apps", AvisosBanco.apps(c));
        r.put("alMomento", AvisosBanco.alMomento(c));
        r.put("cola", AvisosBanco.cola(c));
        call.resolve(r);
    }

    /** { apps?: { paquete: { nombre, cuenta } }, alMomento? } */
    @PluginMethod
    public void configurar(PluginCall call) {
        AvisosBanco.configurar(getContext(), call.getObject("apps"), call.getBoolean("alMomento"));
        call.resolve();
    }

    /** Las apps del móvil que se pueden abrir, para elegir cuáles son bancos. */
    @PluginMethod
    public void instaladas(PluginCall call) {
        final PackageManager pm = getContext().getPackageManager();
        final String yo = getContext().getPackageName();
        execute(() -> {
            JSArray l = new JSArray();
            Set<String> vistas = new HashSet<>();
            List<ResolveInfo> apps = pm.queryIntentActivities(
                    new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
            for (ResolveInfo x : apps) {
                String p = x.activityInfo.packageName;
                if (p.equals(yo) || !vistas.add(p)) continue;
                JSObject o = new JSObject();
                o.put("app", p);
                o.put("nombre", String.valueOf(x.activityInfo.applicationInfo.loadLabel(pm)));
                l.put(o);
            }
            JSObject r = new JSObject();
            r.put("apps", l);
            call.resolve(r);
        });
    }

    /** La pantalla de Android donde se da el permiso. No se puede pedir de otra forma. */
    @PluginMethod
    public void pedirPermiso(PluginCall call) {
        Context c = getContext();
        List<Intent> l = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            l.add(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(
                    Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new ComponentName(c, BancoServicio.class).flattenToString()));
        }
        l.add(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"));
        abre(call, l);
    }

    /** La ficha de Split en Android: ahí se quitan los «ajustes restringidos». */
    @PluginMethod
    public void ficha(PluginCall call) {
        List<Intent> l = new ArrayList<>();
        l.add(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())));
        abre(call, l);
    }

    private void abre(PluginCall call, List<Intent> l) {
        for (Intent i : l) {
            try {
                getContext().startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                call.resolve();
                return;
            } catch (Exception e) { /* la siguiente */ }
        }
        call.reject("no se ha podido abrir");
    }

    /** Ya tiene respuesta: fuera de la cola y fuera su notificación. */
    @PluginMethod
    public void quitar(PluginCall call) {
        String id = call.getString("id", "");
        AvisosBanco.quitar(getContext(), id);
        AvisosBanco.callar(getContext(), id);
        call.resolve();
    }

    /** Deshacer: vuelve a esperar respuesta. */
    @PluginMethod
    public void devolver(PluginCall call) {
        JSObject a = call.getObject("aviso");
        try { if (a != null && a.has("id")) AvisosBanco.devolver(getContext(), new JSONObject(a.toString())); }
        catch (JSONException e) { /* no era un aviso */ }
        call.resolve();
    }
}
