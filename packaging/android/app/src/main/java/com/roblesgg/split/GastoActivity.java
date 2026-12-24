package com.roblesgg.split;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.OvershootInterpolator;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.res.ResourcesCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Apuntar un gasto sin abrir la app: una ventana de cristal que cae sobre la
 * pantalla de inicio, con el teclado ya puesto. Importe, categoría y listo.
 *
 * Es nativa y no una página porque tiene que salir en el momento, y no toca
 * los datos: deja el gasto en la cola y la app lo recoge al abrirse.
 */
public class GastoActivity extends Activity {

    private boolean noche;
    private int tinta, suave, cta, ctaT, puesto;
    private Typeface semi, negrita;
    private float d;

    private String txt = "", cat = "", cuenta = "", nombreCuenta = "";
    private String nombreCat = "";
    private TextView cifra, guardar;
    private LinearLayout fichas;
    private View panel, velo;
    private boolean cerrando = false;

    private int dp(float v) { return Math.round(v * d); }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        JSONObject f = WidgetDatos.foto(this);
        JSONArray cats = f.optJSONArray("cats");
        JSONObject cta0 = f.optJSONObject("cuenta");
        if (cats == null || cats.length() == 0 || cta0 == null) {
            startActivity(WidgetDatos.intentApp(this, WidgetDatos.pedido("abrir", "gasto")));
            finish();
            return;
        }
        d = getResources().getDisplayMetrics().density;
        noche = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        tinta = noche ? 0xFFF2F4F6 : 0xFF14171A;
        suave = noche ? 0xFFB4BCC4 : 0xFF4A5158;
        cta = noche ? 0xFFF2F4F6 : 0xFF15181C;
        ctaT = noche ? 0xFF111417 : 0xFFFFFFFF;
        puesto = noche ? 0x24FFFFFF : 0x17141719;
        semi = fuente(R.font.onest_seminegrita, Typeface.create("sans-serif-medium", Typeface.NORMAL));
        negrita = fuente(R.font.onest_negrita, Typeface.DEFAULT_BOLD);

        cuenta = cta0.optString("id");
        nombreCuenta = cta0.optString("nombre");
        String pide = getIntent().getStringExtra("cat");
        elegir(cats, b != null ? b.getString("cat") : pide);
        if (b != null) txt = b.getString("txt", "");

        boolean cristal = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                && getWindowManager().isCrossWindowBlurEnabled();
        if (cristal) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND);
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.setBlurBehindRadius(dp(26));
            getWindow().setAttributes(lp);
        }
        setContentView(montar(cats, cristal));
        pintar();
        if (b == null) entrar();
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putString("txt", txt);
        b.putString("cat", cat);
    }

    private Typeface fuente(int id, Typeface si) {
        try { Typeface t = ResourcesCompat.getFont(this, id); return t == null ? si : t; }
        catch (Exception e) { return si; }
    }

    private void elegir(JSONArray cats, String id) {
        /* Sin categoría puesta, salvo que la traiga el widget: si no, parece elegida. */
        JSONObject k = null;
        for (int i = 0; i < cats.length(); i++) {
            JSONObject x = cats.optJSONObject(i);
            if (x != null && x.optString("id").equals(id)) k = x;
        }
        cat = k == null ? "" : k.optString("id");
        nombreCat = k == null ? "" : k.optString("nombre");
    }

    /* ---------- la ventana ---------- */

    private GradientDrawable caja(int color, float r) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(r));
        return g;
    }

    /* El color y, al tocar, la onda. Dentro de su redondeado. */
    private RippleDrawable tocable(int color, float r, int onda) {
        return new RippleDrawable(ColorStateList.valueOf(onda), caja(color, r), caja(Color.WHITE, r));
    }

    private TextView letras(String t, float tam, boolean gorda, int color) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, tam);
        v.setTypeface(gorda ? negrita : semi);
        v.setTextColor(color);
        v.setIncludeFontPadding(false);
        v.setMaxLines(1);
        v.setEllipsize(TextUtils.TruncateAt.END);
        v.setLetterSpacing(gorda && tam > 30 ? -0.05f : -0.015f);
        return v;
    }

    private View montar(JSONArray cats, boolean cristal) {
        FrameLayout raiz = new FrameLayout(this);
        velo = new View(this);
        velo.setBackgroundColor(cristal ? 0x4708090C : 0x9908090C);
        velo.setOnClickListener(v -> salir(false));
        velo.setContentDescription("Cerrar");
        raiz.addView(velo, new FrameLayout.LayoutParams(-1, -1));

        LinearLayout p = new LinearLayout(this);
        p.setOrientation(LinearLayout.VERTICAL);
        p.setPadding(dp(14), dp(14), dp(14), dp(6));
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, noche
                ? new int[] { cristal ? 0xC4323940 : 0xFA2C3238, cristal ? 0xBE14181C : 0xFA14181C }
                : new int[] { cristal ? 0xD6FFFFFF : 0xFCFFFFFF, cristal ? 0xBEE6ECF0 : 0xFCE6ECF0 });
        g.setCornerRadius(dp(46));
        g.setStroke(Math.max(1, dp(1)), noche ? 0x40FFFFFF : 0xCCFFFFFF);
        p.setBackground(g);
        p.setClickable(true);
        p.setElevation(dp(24));
        panel = p;

        /* cabecera */
        LinearLayout cab = new LinearLayout(this);
        cab.setGravity(Gravity.CENTER_VERTICAL);
        TextView t = letras("Añadir gasto", 18, true, tinta);
        t.setPadding(dp(10), 0, 0, 0);
        cab.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
        View x = new Trazo(this, new String[] { "M6 6l12 12M18 6L6 18" }, tinta);
        x.setBackground(tocable(puesto, 23, 0x33808890));
        x.setContentDescription("Cerrar");
        x.setOnClickListener(v -> salir(false));
        cab.addView(x, new LinearLayout.LayoutParams(dp(46), dp(46)));
        p.addView(cab);

        boolean bajo = getResources().getConfiguration().screenHeightDp < 640;
        cifra = letras("0 €", bajo ? 48 : 70, true, tinta);
        cifra.setGravity(Gravity.CENTER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            cifra.setAutoSizeTextTypeUniformWithConfiguration(26, bajo ? 48 : 70, 2, TypedValue.COMPLEX_UNIT_SP);
        }
        cifra.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        p.addView(cifra, new LinearLayout.LayoutParams(-1, dp(bajo ? 62 : 92)));

        /* categorías */
        HorizontalScrollView tira = new HorizontalScrollView(this);
        tira.setHorizontalScrollBarEnabled(false);
        tira.setClipToPadding(false);
        fichas = new LinearLayout(this);
        for (int i = 0; i < cats.length(); i++) {
            final JSONObject k = cats.optJSONObject(i);
            if (k == null) continue;
            TextView c = letras(k.optString("nombre"), 16, false, tinta);
            c.setTag(k.optString("id"));
            c.setGravity(Gravity.CENTER);
            c.setPadding(dp(18), 0, dp(18), 0);
            c.setOnClickListener(v -> {
                cat = k.optString("id");
                nombreCat = k.optString("nombre");
                toque(v);
                pintar();
            });
            LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(-2, dp(48));
            q.rightMargin = dp(8);
            fichas.addView(c, q);
        }
        tira.addView(fichas);
        LinearLayout.LayoutParams lt = new LinearLayout.LayoutParams(-1, -2);
        lt.topMargin = dp(6);
        p.addView(tira, lt);
        tira.post(() -> {
            for (int i = 0; i < fichas.getChildCount(); i++) {
                View c = fichas.getChildAt(i);
                if (cat.equals(c.getTag())) tira.scrollTo(Math.max(0, c.getLeft() - dp(40)), 0);
            }
        });

        /* teclado */
        String[][] teclas = { { "1", "2", "3" }, { "4", "5", "6" }, { "7", "8", "9" }, { ",", "0", "del" } };
        for (int i = 0; i < 4; i++) {
            LinearLayout fila = new LinearLayout(this);
            for (final String k : teclas[i]) {
                View v;
                if (k.equals("del")) {
                    v = new Trazo(this, new String[] { "M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" }, tinta);
                    v.setContentDescription("Borrar");
                    v.setOnLongClickListener(z -> { txt = ""; pintar(); return true; });
                } else {
                    TextView n = letras(k, 26, false, tinta);
                    n.setGravity(Gravity.CENTER);
                    v = n;
                }
                v.setBackground(tocable(Color.TRANSPARENT, 28, noche ? 0x40FFFFFF : 0x2A141719));
                v.setOnClickListener(z -> { tecla(k); toque(z); });
                fila.addView(v, new LinearLayout.LayoutParams(0, dp(bajo ? 46 : 56), 1));
            }
            LinearLayout.LayoutParams lf = new LinearLayout.LayoutParams(-1, -2);
            if (i == 0) lf.topMargin = dp(10);
            p.addView(fila, lf);
        }

        guardar = letras("Guardar en " + nombreCuenta, 18, true, ctaT);
        guardar.setGravity(Gravity.CENTER);
        guardar.setPadding(dp(20), 0, dp(20), 0);
        guardar.setBackground(tocable(cta, 31, noche ? 0x33000000 : 0x40FFFFFF));
        guardar.setOnClickListener(v -> guardar());
        LinearLayout.LayoutParams lg = new LinearLayout.LayoutParams(-1, dp(62));
        lg.topMargin = dp(10);
        p.addView(guardar, lg);

        TextView mas = letras("Más opciones", 15.5f, false, noche ? 0xFFA9C8E0 : 0xFF1F4B70);
        mas.setGravity(Gravity.CENTER);
        mas.setBackground(tocable(Color.TRANSPARENT, 24, 0x22808890));
        mas.setOnClickListener(v -> {
            startActivity(WidgetDatos.intentApp(this, WidgetDatos.pedido("abrir", "gasto", "cat", cat, "importe", txt)));
            salir(false);
        });
        p.addView(mas, new LinearLayout.LayoutParams(-1, dp(48)));

        int ancho = Math.min(getResources().getDisplayMetrics().widthPixels - dp(24), dp(440));
        raiz.addView(p, new FrameLayout.LayoutParams(ancho, -2, Gravity.CENTER));
        /* Desde Android 15 la ventana llega bajo las barras: el velo sí, el panel no. */
        raiz.setOnApplyWindowInsetsListener((v, i) -> {
            FrameLayout.LayoutParams l = (FrameLayout.LayoutParams) p.getLayoutParams();
            l.topMargin = i.getSystemWindowInsetTop();
            l.bottomMargin = i.getSystemWindowInsetBottom();
            p.setLayoutParams(l);
            return i;
        });
        return raiz;
    }

    /** Un icono de trazo, del mismo grosor que los de la app. */
    private static final class Trazo extends View {
        private final Path[] caminos;
        private final Paint pincel = new Paint(Paint.ANTI_ALIAS_FLAG);
        Trazo(Context c, String[] t, int color) {
            super(c);
            caminos = new Path[t.length];
            for (int i = 0; i < t.length; i++) caminos[i] = androidx.core.graphics.PathParser.createPathFromPathData(t[i]);
            pincel.setStyle(Paint.Style.STROKE);
            pincel.setStrokeWidth(2);
            pincel.setStrokeCap(Paint.Cap.ROUND);
            pincel.setStrokeJoin(Paint.Join.ROUND);
            pincel.setColor(color);
        }
        @Override protected void onDraw(Canvas c) {
            float e = getResources().getDisplayMetrics().density;
            c.translate(getWidth() / 2f - 12 * e, getHeight() / 2f - 12 * e);
            c.scale(e, e);
            for (Path p : caminos) c.drawPath(p, pincel);
        }
    }

    /* ---------- escribir ---------- */

    /* Las mismas reglas que el teclado de la app: js/app/importe.js */
    private void tecla(String k) {
        if (k.equals("del")) { if (!txt.isEmpty()) txt = txt.substring(0, txt.length() - 1); }
        else if (k.equals(",")) { if (!txt.contains(",")) txt = (txt.isEmpty() ? "0" : txt) + ","; }
        else {
            int coma = txt.indexOf(',');
            if (coma >= 0) { if (txt.length() - coma <= 2) txt += k; }
            else if (txt.equals("0")) txt = k;
            else if (txt.length() < 7) txt += k;
        }
        pintar();
    }

    private long cent() {
        if (txt.isEmpty()) return 0;
        String[] q = txt.split(",");
        long e = q[0].isEmpty() ? 0 : Long.parseLong(q[0]);
        String c = q.length > 1 ? (q[1] + "00").substring(0, 2) : "00";
        return e * 100 + Long.parseLong(c);
    }

    private void pintar() {
        String s = txt.isEmpty() ? "0" : txt;
        int coma = s.indexOf(',');
        String e = coma >= 0 ? s.substring(0, coma) : s;
        StringBuilder m = new StringBuilder(e);
        for (int i = e.length() - 3; i > 0; i -= 3) m.insert(i, '.');
        cifra.setText(m + (coma >= 0 ? s.substring(coma) : "") + " €");
        cifra.setAlpha(txt.isEmpty() ? 0.42f : 1f);
        boolean ok = cent() > 0 && !cat.isEmpty();
        guardar.setText(cent() > 0 && cat.isEmpty() ? "Elige la categoría" : "Guardar en " + nombreCuenta);
        guardar.setEnabled(ok);
        guardar.setAlpha(ok ? 1f : 0.42f);
        for (int i = 0; i < fichas.getChildCount(); i++) {
            TextView c = (TextView) fichas.getChildAt(i);
            boolean on = cat.equals(c.getTag());
            if (c.isSelected() == on && c.getBackground() != null) continue;
            c.setSelected(on);
            c.setBackground(tocable(on ? cta : puesto, 24, 0x33808890));
            c.setTextColor(on ? ctaT : tinta);
        }
    }

    private void toque(View v) { v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP); }

    private void guardar() {
        if (cerrando || cent() <= 0 || cat.isEmpty()) return;
        String id = ColaGastos.poner(this, cent(), cat, cuenta, "");
        if (id == null) { guardar.setText("No hay sitio en el móvil"); return; }
        guardar.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        WidgetAcciones.hecho(getApplicationContext(), id, nombreCat, cent(), cuenta);
        WidgetAcciones.volverLuego(this);
        salir(true);
    }

    /* ---------- entrar y salir ---------- */

    private boolean quieto() {
        return android.provider.Settings.Global.getFloat(getContentResolver(),
                android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f;
    }

    private void entrar() {
        if (quieto()) return;
        velo.setAlpha(0);
        velo.animate().alpha(1).setDuration(260);
        panel.setAlpha(0); panel.setScaleX(0.82f); panel.setScaleY(0.72f); panel.setTranslationY(-dp(46));
        panel.animate().alpha(1).setDuration(220);
        panel.animate().scaleX(1).scaleY(1).translationY(0).setDuration(420)
                .setInterpolator(new OvershootInterpolator(0.9f));
    }

    private void salir(boolean hecho) {
        if (cerrando) return;
        cerrando = true;
        if (quieto()) { finish(); return; }
        velo.animate().alpha(0).setDuration(240);
        panel.animate().alpha(0).scaleX(hecho ? 0.7f : 0.92f).scaleY(hecho ? 0.5f : 0.92f)
                .translationY(hecho ? -dp(120) : dp(30)).setDuration(hecho ? 300 : 220)
                .setInterpolator(new PathInterpolator(0.4f, 0f, 0.7f, 0.2f)).withEndAction(this::finish);
    }

    @Override
    public void onBackPressed() { salir(false); }

    @Override
    public void finish() {
        super.finish();
        overridePendingTransition(0, 0);
    }
}
