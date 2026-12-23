package com.roblesgg.split;

import android.app.PendingIntent;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;

import androidx.core.content.res.ResourcesCompat;
import androidx.core.graphics.PathParser;

import java.util.ArrayList;
import java.util.List;

/**
 * Donde se dibuja la cara de un widget, en dp.
 *
 * Android deja poner en un widget una docena de vistas contadas y ninguna
 * con una letra propia. Así que la cara se dibuja entera —el cristal, la
 * Onest, los iconos— y encima se ponen zonas que se pueden tocar. Aquí se
 * hacen las dos cosas a la vez, para que lo que se ve y lo que se pulsa no
 * puedan descuadrarse.
 */
final class Lienzo {

    /** Un trozo que se puede tocar. */
    static final class Zona {
        float x, y, w, h;
        String dice;
        PendingIntent al;
    }

    final Context ctx;
    final Bitmap papel;
    final Canvas c;
    final float w, h;
    final boolean noche;
    final List<Zona> zonas = new ArrayList<>();

    final int tinta, suave, cta, ctaT, puesto, pista, linea, rojo, cobre;

    private static Typeface semi, negrita;
    private final TextPaint letra = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    private final Paint pincel = new Paint(Paint.ANTI_ALIAS_FLAG);

    Lienzo(Context ctx, float w, float h, boolean noche) {
        this.ctx = ctx; this.w = w; this.h = h; this.noche = noche;
        /* Un widget enorme en una pantalla muy fina se saldría del tope que
           pone Android a las imágenes: se dibuja con algo menos de detalle. */
        float e = Math.min(3f, ctx.getResources().getDisplayMetrics().density);
        float tope = (float) Math.sqrt(1500000f / (w * h));
        e = Math.max(1f, Math.min(e, tope));
        papel = Bitmap.createBitmap(Math.max(1, Math.round(w * e)), Math.max(1, Math.round(h * e)),
                Bitmap.Config.ARGB_8888);
        c = new Canvas(papel);
        c.scale(e, e);

        tinta = noche ? 0xFFF2F4F6 : 0xFF14171A;
        suave = noche ? 0xFFB4BCC4 : 0xFF4A5158;
        cta = noche ? 0xFFF2F4F6 : 0xFF15181C;
        ctaT = noche ? 0xFF111417 : 0xFFFFFFFF;
        puesto = noche ? 0x24FFFFFF : 0x17141719;
        pista = noche ? 0x2EFFFFFF : 0x24141719;
        linea = noche ? 0x1FFFFFFF : 0x1A141719;
        rojo = noche ? 0xFFEE9C88 : 0xFF8F2A1C;
        cobre = noche ? 0xFFDDA06A : 0xFFA4551C;

        if (semi == null) {
            try {
                semi = ResourcesCompat.getFont(ctx, R.font.onest_seminegrita);
                negrita = ResourcesCompat.getFont(ctx, R.font.onest_negrita);
            } catch (Exception ex) { /* la del sistema, abajo */ }
            if (semi == null) semi = Typeface.create("sans-serif-medium", Typeface.NORMAL);
            if (negrita == null) negrita = Typeface.DEFAULT_BOLD;
        }
    }

    /* ---------- cristal ---------- */

    /** La lámina. Sin desenfoque, que Android no se lo da a los widgets:
        translúcida, con el borde claro y la luz arriba. */
    void cristal(float x, float y, float ancho, float alto, float r) {
        r = Math.min(r, Math.min(ancho, alto) / 2);
        RectF f = new RectF(x, y, x + ancho, y + alto);
        pincel.setStyle(Paint.Style.FILL);
        pincel.setShader(new LinearGradient(x, y, x + ancho * 0.6f, y + alto,
                noche ? 0xE034393F : 0xE0FFFFFF, noche ? 0xD0121518 : 0xBEECF1F5, Shader.TileMode.CLAMP));
        c.drawRoundRect(f, r, r, pincel);

        /* El canto de una lente: la luz se junta por dentro del borde y se
           apaga abajo. Es lo que da grosor, ya que Android no deja ver el
           fondo de pantalla para doblarlo de verdad. */
        c.save();
        Path forma = new Path();
        forma.addRoundRect(f, r, r, Path.Direction.CW);
        c.clipPath(forma);
        pincel.setStyle(Paint.Style.STROKE);
        pincel.setShader(null);
        float canto = Math.min(9, Math.min(ancho, alto) * 0.1f);
        pincel.setMaskFilter(new BlurMaskFilter(canto * 0.7f, BlurMaskFilter.Blur.NORMAL));
        pincel.setStrokeWidth(canto);
        pincel.setColor(noche ? 0x2EFFFFFF : 0xB3FFFFFF);
        c.drawRoundRect(new RectF(f.left + 2, f.top + 2, f.right - 2, f.bottom - 2), r - 2, r - 2, pincel);
        pincel.setColor(noche ? 0x66000000 : 0x2E28363F);
        c.drawRoundRect(new RectF(f.left - 4, f.top - alto, f.right + 4, f.bottom + canto * 0.4f), r, r, pincel);
        pincel.setMaskFilter(null);
        c.restore();

        pincel.setStyle(Paint.Style.STROKE);
        pincel.setStrokeWidth(1.2f);
        pincel.setShader(new LinearGradient(0, y, 0, y + alto,
                new int[] { noche ? 0x70FFFFFF : 0xFFFFFFFF, noche ? 0x26FFFFFF : 0x99FFFFFF, noche ? 0x33FFFFFF : 0xCCFFFFFF },
                new float[] { 0f, 0.4f, 1f }, Shader.TileMode.CLAMP));
        f.inset(0.6f, 0.6f);
        c.drawRoundRect(f, r - 0.6f, r - 0.6f, pincel);
        pincel.setShader(null);
    }

    void caja(float x, float y, float ancho, float alto, float r, int color) {
        pincel.setStyle(Paint.Style.FILL);
        pincel.setColor(color);
        c.drawRoundRect(new RectF(x, y, x + ancho, y + alto), r, r, pincel);
    }

    void raya(float x, float y, float ancho, float parte, int color) {
        caja(x, y, ancho, 7, 3.5f, pista);
        if (parte > 0) caja(x, y, Math.max(7, ancho * Math.min(1, parte)), 7, 3.5f, color);
    }

    /* ---------- letra ---------- */

    private void letra(float tam, boolean gorda, int color) {
        letra.setTypeface(gorda ? negrita : semi);
        letra.setTextSize(tam);
        letra.setColor(color);
        letra.setLetterSpacing(gorda && tam >= 18 ? -0.045f : -0.01f);
    }

    float ancho(String t, float tam, boolean gorda) {
        letra(tam, gorda, 0);
        return letra.measureText(t);
    }

    /** Escribe y devuelve lo que ha ocupado. Si no cabe, se encoge hasta un
        cuarto; si ni así, acaba en puntos. `y` es el centro del renglón. */
    float texto(String t, float x, float y, float tam, boolean gorda, int color, float cabe) {
        letra(tam, gorda, color);
        float a = letra.measureText(t);
        if (a > cabe && cabe > 0) {
            letra.setTextSize(Math.max(tam * 0.75f, tam * 0.985f * cabe / a));
            t = TextUtils.ellipsize(t, letra, cabe, TextUtils.TruncateAt.END).toString();
            a = letra.measureText(t);
        }
        c.drawText(t, x, y - (letra.ascent() + letra.descent()) / 2, letra);
        return a;
    }

    void textoDer(String t, float der, float y, float tam, boolean gorda, int color, float cabe) {
        float a = Math.min(cabe, ancho(t, tam, gorda));
        texto(t, der - a, y, tam, gorda, color, cabe);
    }

    void textoCentro(String t, float cx, float y, float tam, boolean gorda, int color, float cabe) {
        float a = Math.min(cabe, ancho(t, tam, gorda));
        texto(t, cx - a / 2, y, tam, gorda, color, cabe);
    }

    /** El nombre de debajo de un botón redondo: todos del mismo tamaño, y el
        que no cabe se recorta. */
    void rotulo(String t, float cx, float y, float cabe) {
        letra(13, false, tinta);
        t = TextUtils.ellipsize(t, letra, cabe, TextUtils.TruncateAt.END).toString();
        c.drawText(t, cx - letra.measureText(t) / 2, y - (letra.ascent() + letra.descent()) / 2, letra);
    }

    /** Un nombre que se recorta y, pegado, lo que no se puede perder. */
    void textoDos(String nombre, String cola, float x, float y, float tam, int color, float cabe) {
        float b = ancho(cola, tam, false);
        letra(tam, false, color);
        String n = TextUtils.ellipsize(nombre, letra, Math.max(10, cabe - b), TextUtils.TruncateAt.END).toString();
        c.drawText(n + cola, x, y - (letra.ascent() + letra.descent()) / 2, letra);
    }

    /* ---------- iconos ---------- */

    static final String[] MAS = { "M12 5v14M5 12h14" };
    static final String[] HECHO = { "M5 12.5l4.5 4.5L19 7.5" };
    static final String[] OJO = { "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z", "M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0" };
    static final String[] OJO_NO = { "M4 4l16 16M9.5 5.4A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.6M6.5 7A17 17 0 0 0 2 12s4 7 10 7a10 10 0 0 0 4.5-1.1" };
    static final String[] SUBE = { "M12 19V5M6 11l6-6 6 6" };
    static final String[] BAJA = { "M12 5v14M6 13l6 6 6-6" };
    static final String[] CAMBIA = { "M17 4l3 3-3 3M20 7H5M7 20l-3-3 3-3M4 17h15" };
    static final String[] REPITE = { "M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4" };

    /** Un icono de 24×24, centrado en (cx, cy). */
    void icono(String[] trazos, float cx, float cy, float lado, float grosor, int color) {
        float e = lado / 24f;
        c.save();
        c.translate(cx - lado / 2, cy - lado / 2);
        c.scale(e, e);
        pincel.setShader(null);
        pincel.setStyle(Paint.Style.STROKE);
        pincel.setStrokeWidth(grosor);
        pincel.setStrokeCap(Paint.Cap.ROUND);
        pincel.setStrokeJoin(Paint.Join.ROUND);
        pincel.setColor(color);
        for (String t : trazos) {
            try {
                Path p = PathParser.createPathFromPathData(t);
                if (p != null) c.drawPath(p, pincel);
            } catch (RuntimeException e2) { /* un trazo raro no tumba el widget */ }
        }
        c.restore();
    }

    void redondo(float cx, float cy, float r, int fondo, String[] trazos, float lado, float grosor, int color) {
        caja(cx - r, cy - r, r * 2, r * 2, r, fondo);
        icono(trazos, cx, cy, lado, grosor, color);
    }

    /* ---------- tocar ---------- */

    void zona(float x, float y, float ancho, float alto, String dice, PendingIntent al) {
        Zona z = new Zona();
        z.x = Math.max(0, x); z.y = Math.max(0, y);
        z.w = Math.min(ancho, w - z.x); z.h = Math.min(alto, h - z.y);
        z.dice = dice; z.al = al;
        zonas.add(z);
    }
}
