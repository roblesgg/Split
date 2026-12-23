package com.roblesgg.split;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONObject;

/**
 * Oye los avisos del móvil, si le has dado permiso, y se queda solo con los
 * de las apps que has elegido. Los demás ni se miran: se sale en la primera
 * línea. De los elegidos solo se guarda lo que es un movimiento.
 */
public class BancoServicio extends NotificationListenerService {

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        String app = AvisosBanco.deQuien(sbn.getPackageName());
        if (!AvisosBanco.apps(this).has(app)) return;
        Notification n = sbn.getNotification();
        if (n == null || n.extras == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        try {
            Bundle e = n.extras;
            String titulo = texto(e, Notification.EXTRA_TITLE), corto = texto(e, Notification.EXTRA_TEXT), largo = texto(e, Notification.EXTRA_BIG_TEXT);
            String x = largo.length() > corto.length() ? largo : corto;
            LectorBanco.Leido r = LectorBanco.leer(titulo, x);
            if (r == null) return;
            JSONObject a = AvisosBanco.poner(this, app, r, (titulo + "\n" + x).trim(), sbn.getPostTime());
            if (a != null && AvisosBanco.alMomento(this)) AvisosBanco.preguntar(this, a);
        } catch (RuntimeException ex) {
            /* Un aviso raro no puede tirar el servicio: se deja pasar. */
        }
    }

    private static String texto(Bundle e, String k) {
        CharSequence c = e.getCharSequence(k);
        return c == null ? "" : c.toString();
    }
}
