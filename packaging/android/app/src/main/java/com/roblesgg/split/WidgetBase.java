package com.roblesgg.split;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;

import java.util.List;

/**
 * Lo que comparten los cinco widgets: medir, dibujar la cara de día y la de
 * noche, y pasar de la de antes a la nueva con una animación.
 *
 * El truco de la animación: el widget lleva dos caras, una encima de otra.
 * Cada vez que cambia algo se dibuja en la que no se ve y se le da la
 * vuelta. Es lo único que Android deja mover en un widget, y basta.
 */
abstract class WidgetBase extends AppWidgetProvider {

    /** Pinta la cara y apunta qué se puede tocar. */
    abstract void dibujar(Lienzo l);

    /** Lo que lee en voz alta quien no ve la pantalla. */
    abstract String cuenta(Context ctx);

    /* Las zonas de toque del diseño: ver res/layout/widget.xml */
    private static final int[] HUECO = { R.id.h0, R.id.h1, R.id.h2, R.id.h3, R.id.h4,
                                         R.id.h5, R.id.h6, R.id.h7, R.id.h8, R.id.h9 };
    private static final int[] TOQUE = { R.id.t0, R.id.t1, R.id.t2, R.id.t3, R.id.t4,
                                         R.id.t5, R.id.t6, R.id.t7, R.id.t8, R.id.t9 };

    static WidgetBase de(Class<?> k) {
        if (k == SaldoWidget.class) return new SaldoWidget();
        if (k == LimiteWidget.class) return new LimiteWidget();
        if (k == ProximoWidget.class) return new ProximoWidget();
        if (k == AccionesWidget.class) return new AccionesWidget();
        return new ApuntarWidget();
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager am, int[] ids) {
        for (int id : ids) pintar(ctx, am, id);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager am, int id, Bundle nuevas) {
        super.onAppWidgetOptionsChanged(ctx, am, id, nuevas);
        pintar(ctx, am, id);
    }

    @Override
    public void onDeleted(Context ctx, int[] ids) {
        SharedPreferences.Editor e = WidgetDatos.prefs(ctx).edit();
        for (int id : ids) e.remove("vuelta." + id);
        e.apply();
    }

    void pintar(Context ctx, AppWidgetManager am, int id) {
        Bundle o = am.getAppWidgetOptions(id);
        boolean tumbado = ctx.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        int w = o == null ? 0 : o.getInt(tumbado ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH
                                                 : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o == null ? 0 : o.getInt(tumbado ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT
                                                 : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        /* 0 es «todavía no se sabe»: pasa en la primera pasada, antes de que
           el lanzador mida. Se usa el tamaño con el que se coloca. */
        int[] suyo = deSalida();
        if (w <= 0) w = suyo[0];
        if (h <= 0) h = suyo[1];

        android.util.Log.i("PRUEBA", "pinta " + getClass().getSimpleName() + " " + id + " " + w + "x" + h);
        SharedPreferences p = WidgetDatos.prefs(ctx);
        int cara = 1 - p.getInt("vuelta." + id, 1);
        p.edit().putInt("vuelta." + id, cara).apply();
        try {
            am.updateAppWidget(id, vista(ctx, w, h, cara));
        } catch (RuntimeException e) {
            /* Un widget que no se puede pintar se queda como estaba. */
            android.util.Log.w("Split", "widget", e);
        }
    }

    abstract int[] deSalida();

    RemoteViews vista(Context ctx, int w, int h, int cara) {
        Lienzo dia = new Lienzo(ctx, w, h, false), noche = new Lienzo(ctx, w, h, true);
        dibujar(dia);
        dibujar(noche);

        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget);
        int img = cara == 0 ? R.id.cara0 : R.id.cara1;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            /* Las dos: así cambia con el tema del móvil sin preguntar. */
            v.setIcon(img, "setImageIcon", Icon.createWithBitmap(dia.papel), Icon.createWithBitmap(noche.papel));
        } else {
            int modo = ctx.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
            v.setImageViewBitmap(img, modo == Configuration.UI_MODE_NIGHT_YES ? noche.papel : dia.papel);
        }
        v.setContentDescription(img, cuenta(ctx));
        v.setDisplayedChild(R.id.vuelta, cara);

        float d = ctx.getResources().getDisplayMetrics().density;
        List<Lienzo.Zona> l = dia.zonas;
        for (int i = 0; i < HUECO.length; i++) {
            if (i >= l.size()) { v.setViewVisibility(HUECO[i], android.view.View.GONE); continue; }
            Lienzo.Zona z = l.get(i);
            v.setViewVisibility(HUECO[i], android.view.View.VISIBLE);
            v.setViewPadding(HUECO[i], Math.round(z.x * d), Math.round(z.y * d),
                    Math.round(Math.max(0, w - z.x - z.w) * d), Math.round(Math.max(0, h - z.y - z.h) * d));
            v.setOnClickPendingIntent(TOQUE[i], z.al);
            v.setContentDescription(TOQUE[i], z.dice);
        }
        return v;
    }

    /** Cuando la app todavía no ha mandado nada. */
    static void vacio(Lienzo l) {
        l.cristal(0, 0, l.w, l.h, 34);
        boolean bajo = l.h < 84;
        l.texto("Split", 20, l.h / 2 - (bajo ? 9 : 14), bajo ? 17 : 22, true, l.tinta, l.w - 40);
        l.texto("Ábrela una vez", 20, l.h / 2 + (bajo ? 11 : 14), 14, false, l.suave, l.w - 40);
        l.zona(0, 0, l.w, l.h, "Abrir Split", WidgetDatos.abrirApp(l.ctx, null));
    }

    static PendingIntent app(Lienzo l, String... kv) {
        return WidgetDatos.abrirApp(l.ctx, WidgetDatos.pedido(kv));
    }
}
