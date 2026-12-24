package com.roblesgg.split;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.graphics.Bitmap;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.Log;
import android.widget.FrameLayout;

import java.io.File;
import java.io.FileOutputStream;

/**
 * Un escritorio de mentira con los widgets de verdad, para verlos en el
 * emulador. Solo existe en la compilación de prueba.
 */
public class PruebaWidgets extends Activity {

    private AppWidgetHost host;

    private static final Object[][] PUESTOS = {
            /* clase, x, y, ancho, alto (dp) */
            { ApuntarWidget.class, 10, 40, 340, 170 }, { ApuntarWidget.class, 10, 222, 340, 96 },
            { ApuntarWidget.class, 10, 330, 165, 78 }, { ApuntarWidget.class, 190, 330, 78, 78 },
            { SaldoWidget.class, 10, 420, 340, 216 },
            { LimiteWidget.class, 10, 648, 165, 165 }, { ProximoWidget.class, 185, 648, 165, 165 } };
    private static final Object[][] OTROS = {
            { AccionesWidget.class, 10, 40, 340, 96 }, { SaldoWidget.class, 10, 148, 260, 84 },
            { SaldoWidget.class, 10, 244, 165, 78 }, { LimiteWidget.class, 185, 244, 165, 78 },
            { LimiteWidget.class, 10, 334, 340, 216 }, { ProximoWidget.class, 10, 562, 340, 96 },
            { ApuntarWidget.class, 10, 670, 160, 160 } };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (getIntent().hasExtra("vistas")) { vistas(); finish(); return; }
        host = new AppWidgetHost(this, 77);
        host.deleteHost();
        host = new AppWidgetHost(this, 77);
        AppWidgetManager am = AppWidgetManager.getInstance(this);
        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackground(new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[] { 0xFF9DB4C4, 0xFFE8D9C8, 0xFF5F7F95, 0xFF31485A }));
        float d = getResources().getDisplayMetrics().density;
        for (Object[] o : getIntent().hasExtra("otros") ? OTROS : PUESTOS) {
            int id = host.allocateAppWidgetId(), w = (int) o[3], h = (int) o[4];
            Bundle q = new Bundle();
            q.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, w);
            q.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, w);
            q.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, h);
            q.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, h);
            boolean ok = am.bindAppWidgetIdIfAllowed(id, new ComponentName(this, (Class<?>) o[0]), q);
            Log.i("PRUEBA", ((Class<?>) o[0]).getSimpleName() + " enlazado: " + ok);
            if (!ok) continue;
            AppWidgetHostView v = host.createView(this, id, am.getAppWidgetInfo(id));
            v.setPadding(0, 0, 0, 0);
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.round(w * d), Math.round(h * d));
            lp.leftMargin = Math.round((int) o[1] * d);
            lp.topMargin = Math.round((int) o[2] * d);
            raiz.addView(v, lp);
        }
        /* Desde Android 15 se dibuja también bajo las barras: se baja lo mismo. */
        raiz.setOnApplyWindowInsetsListener((v, i) -> { v.setPadding(0, i.getSystemWindowInsetTop(), 0, 0); return i; });
        setContentView(raiz);
        host.startListening();
    }

    /* Las imágenes que enseña Android al elegir widget. */
    private void vistas() {
        Object[][] l = { { ApuntarWidget.class, "apuntar" }, { SaldoWidget.class, "saldo" }, { LimiteWidget.class, "limite" },
                         { ProximoWidget.class, "proximo" }, { AccionesWidget.class, "acciones" } };
        for (Object[] o : l) {
            WidgetBase w = WidgetBase.de((Class<?>) o[0]);
            int[] m = w.deSalida();
            Lienzo z = new Lienzo(this, m[0], m[1], false);
            w.dibujar(z);
            try (FileOutputStream f = new FileOutputStream(new File(getExternalFilesDir(null), "widget_vista_" + o[1] + ".png"))) {
                z.papel.compress(Bitmap.CompressFormat.PNG, 100, f);
            } catch (Exception e) { Log.e("PRUEBA", "vista", e); }
        }
    }

    @Override protected void onDestroy() {
        super.onDestroy();
        if (host != null) host.stopListening();
    }
}
