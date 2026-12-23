package com.roblesgg.split;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Recibe la alarma de un aviso y enseña la notificación. Y al encender el
 * móvil, o al actualizar la app, vuelve a poner las alarmas: Android las
 * tira en los dos casos.
 */
public class RecordatorioReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context ctx, Intent i) {
        if (i == null) return;
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            RecordatorioPlugin.ponerTodas(ctx);
            return;
        }
        if (i.hasExtra(RecordatorioPlugin.EXTRA_TITULO)) RecordatorioPlugin.avisar(ctx, i);
    }
}
