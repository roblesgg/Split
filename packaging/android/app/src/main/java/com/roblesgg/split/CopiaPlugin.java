package com.roblesgg.split;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Las copias de los datos.
 *
 * - `compartir`: la que se saca a mano. La escribe en la caché y abre el menú
 *   de compartir de Android, para llevarla a Drive, al correo o a Archivos.
 *   Hace falta porque un enlace de descarga, dentro del WebView de
 *   Capacitor, no guarda nada.
 * - `guardar`: la que va sola con cada cambio. Hay una por día y se va
 *   pisando. Siempre deja una dentro de la app y, si has elegido una carpeta,
 *   otra ahí. La de dentro se pierde con el móvil; la de la carpeta, si es de
 *   Drive, no.
 *
 * No pide permisos de almacenamiento: Android da acceso a la carpeta que
 * señalas tú y a ninguna otra.
 */
@CapacitorPlugin(name = "Copia")
public class CopiaPlugin extends Plugin {

    private static final String CACHE = "copias";
    private static final String DENTRO = "copias";
    private static final int GUARDADAS = 30;
    private static final Pattern NOMBRE = Pattern.compile("^split-(?:auto-)?(\\d{4}-\\d{2}-\\d{2}).*\\.json$");

    @PluginMethod
    public void disponible(PluginCall call) {
        JSObject r = new JSObject();
        r.put("disponible", true);
        call.resolve(r);
    }

    /* El nombre llega de la web: se deja en letras, números, punto, guion y
       guion bajo, y siempre acaba en .json. Nada de barras. */
    private static String limpio(String nombre) {
        if (nombre == null || nombre.isEmpty()) nombre = "split.json";
        nombre = nombre.replaceAll("[^A-Za-z0-9._-]", "_");
        return nombre.endsWith(".json") ? nombre : nombre + ".json";
    }

    private static void escribir(OutputStream o, String texto) throws IOException {
        try { o.write(texto.getBytes(StandardCharsets.UTF_8)); } finally { o.close(); }
    }

    /* ---------- a mano ---------- */

    @PluginMethod
    public void compartir(PluginCall call) {
        final String texto = call.getString("texto");
        if (texto == null || texto.isEmpty()) { call.reject("No hay nada que guardar."); return; }

        final Context ctx = getContext();
        try {
            File dir = new File(ctx.getCacheDir(), CACHE);
            if (!dir.exists() && !dir.mkdirs()) { call.reject("No se ha podido preparar la copia."); return; }
            /* Son las finanzas de alguien: que no se acumulen en la caché. */
            File[] viejas = dir.listFiles();
            if (viejas != null) for (File f : viejas) f.delete();

            File destino = new File(dir, limpio(call.getString("nombre")));
            escribir(new FileOutputStream(destino), texto);
            Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", destino);

            Intent envio = new Intent(Intent.ACTION_SEND);
            envio.setType("application/json");
            envio.putExtra(Intent.EXTRA_STREAM, uri);
            envio.putExtra(Intent.EXTRA_SUBJECT, "Copia de Split");
            /* El permiso de lectura tiene que ir también en el ClipData: es
               lo que lo hace llegar a la app que elijas en el menú. */
            envio.setClipData(ClipData.newRawUri("copia", uri));
            envio.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent menu = Intent.createChooser(envio, "Guardar copia de Split");
            menu.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(menu);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se ha podido preparar la copia.");
        }
    }

    /* ---------- la carpeta ---------- */

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("split.copias", Context.MODE_PRIVATE);
    }

    private Uri carpeta() {
        String s = prefs().getString("carpeta", null);
        return s == null ? null : Uri.parse(s);
    }

    private String nombreDe(Uri arbol) {
        if (arbol == null) return "";
        Uri doc = DocumentsContract.buildDocumentUriUsingTree(arbol, DocumentsContract.getTreeDocumentId(arbol));
        try (Cursor c = getContext().getContentResolver().query(doc,
                new String[] { DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception e) { /* se ha borrado o ya no hay permiso */ }
        return "";
    }

    @PluginMethod
    public void elegirCarpeta(PluginCall call) {
        try {
            startActivityForResult(call, new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), "trasCarpeta");
        } catch (Exception e) {
            call.reject("Este móvil no deja elegir carpeta.");
        }
    }

    @ActivityCallback
    private void trasCarpeta(PluginCall call, ActivityResult r) {
        if (call == null) return;
        JSObject o = new JSObject();
        Uri u = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getData() : null;
        if (u != null) {
            int f = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
            try {
                getContext().getContentResolver().takePersistableUriPermission(u, f);
                SharedPreferences.Editor ed = prefs().edit();
                /* Otra carpeta, otros archivos: los de la anterior se quedan. */
                for (String k : prefs().getAll().keySet()) if (k.startsWith("doc.")) ed.remove(k);
                ed.putString("carpeta", u.toString()).apply();
                String n = nombreDe(u);
                o.put("carpeta", n.isEmpty() ? "tu carpeta" : n);
            } catch (SecurityException e) { /* sin permiso no hay carpeta */ }
        }
        call.resolve(o);
    }

    /* ---------- la que va sola ---------- */

    @PluginMethod
    public void guardar(final PluginCall call) {
        final String texto = call.getString("texto"), dia = call.getString("dia", "");
        final boolean aCarpeta = Boolean.TRUE.equals(call.getBoolean("fuera", false));
        if (texto == null || texto.isEmpty() || !dia.matches("\\d{4}-\\d{2}-\\d{2}")) { call.reject("No hay nada que guardar."); return; }
        new Thread(() -> {
            String nombre = "split-auto-" + dia + ".json";
            boolean dentro = false;
            try {
                File dir = new File(getContext().getFilesDir(), DENTRO);
                if (dir.exists() || dir.mkdirs()) {
                    /* Primero aparte y luego en su sitio: una copia a medias
                       es peor que ninguna. */
                    File tmp = new File(dir, nombre + ".tmp");
                    escribir(new FileOutputStream(tmp), texto);
                    dentro = tmp.renameTo(new File(dir, nombre));
                    tirarViejas(dir);
                }
            } catch (IOException e) { /* no hay sitio */ }
            boolean fuera = aCarpeta && enCarpeta(dia, nombre, texto);
            if (!dentro && !fuera) { call.reject("No se ha podido guardar la copia."); return; }
            JSObject r = new JSObject();
            r.put("dentro", dentro);
            r.put("fuera", fuera);
            call.resolve(r);
        }).start();
    }

    /* En tu carpeta: el archivo de hoy se reescribe, y de los que hizo la app
       se tiran los de hace más de treinta días. Lo que hayas guardado tú ahí
       no se toca: solo se conocen los que se crearon aquí. */
    private synchronized boolean enCarpeta(String dia, String nombre, String texto) {
        Uri arbol = carpeta();
        if (arbol == null) return false;
        ContentResolver cr = getContext().getContentResolver();
        SharedPreferences p = prefs();
        try {
            String hoy = p.getString("doc." + dia, null);
            if (hoy != null) {
                try {
                    OutputStream o = cr.openOutputStream(Uri.parse(hoy), "wt");
                    if (o != null) { escribir(o, texto); return true; }
                } catch (Exception e) { /* lo has borrado: se hace otro */ }
            }
            Uri padre = DocumentsContract.buildDocumentUriUsingTree(arbol, DocumentsContract.getTreeDocumentId(arbol));
            Uri doc = DocumentsContract.createDocument(cr, padre, "application/json", nombre);
            OutputStream o = doc == null ? null : cr.openOutputStream(doc);
            if (o == null) return false;
            escribir(o, texto);
            p.edit().putString("doc." + dia, doc.toString()).apply();
            List<String> dias = new ArrayList<>();
            for (String k : p.getAll().keySet()) if (k.startsWith("doc.")) dias.add(k);
            Collections.sort(dias);
            for (int i = 0; i < dias.size() - GUARDADAS; i++) {
                try { DocumentsContract.deleteDocument(cr, Uri.parse(p.getString(dias.get(i), ""))); }
                catch (Exception e) { /* ya no estaba */ }
                p.edit().remove(dias.get(i)).apply();
            }
            return true;
        } catch (Exception e) {
            return false;                       /* la carpeta ya no está */
        }
    }

    private static String[] copias(File dir) {
        String[] l = dir.list((d, n) -> NOMBRE.matcher(n).matches());
        if (l == null) return new String[0];
        Arrays.sort(l, Collections.reverseOrder());
        return l;
    }

    private static void tirarViejas(File dir) {
        String[] l = copias(dir);
        for (int i = GUARDADAS; i < l.length; i++) new File(dir, l[i]).delete();
    }

    @PluginMethod
    public void listar(final PluginCall call) {
        new Thread(() -> {
            List<String[]> l = new ArrayList<>();      /* día, id, dónde */
            Uri arbol = carpeta();
            String nombre = nombreDe(arbol);
            if (arbol != null) {
                Uri hijos = DocumentsContract.buildChildDocumentsUriUsingTree(arbol, DocumentsContract.getTreeDocumentId(arbol));
                try (Cursor c = getContext().getContentResolver().query(hijos, new String[] {
                        DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                        DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
                    while (c != null && c.moveToNext()) {
                        Matcher m = NOMBRE.matcher(String.valueOf(c.getString(1)));
                        if (m.matches()) l.add(new String[] { m.group(1), "f:" + c.getString(0), nombre.isEmpty() ? "Tu carpeta" : nombre });
                    }
                } catch (Exception e) { /* la carpeta ya no está */ }
            }
            for (String n : copias(new File(getContext().getFilesDir(), DENTRO))) {
                Matcher m = NOMBRE.matcher(n);
                if (!m.matches()) continue;
                boolean ya = false;
                for (String[] x : l) if (x[0].equals(m.group(1))) ya = true;
                if (!ya) l.add(new String[] { m.group(1), "d:" + n, "En este móvil" });
            }
            Collections.sort(l, (a, b) -> b[0].compareTo(a[0]));
            JSArray a = new JSArray();
            for (int i = 0; i < Math.min(12, l.size()); i++) {
                JSObject o = new JSObject();
                o.put("dia", l.get(i)[0]);
                o.put("id", l.get(i)[1]);
                o.put("donde", l.get(i)[2]);
                a.put(o);
            }
            JSObject r = new JSObject();
            r.put("copias", a);
            r.put("carpeta", nombre);
            call.resolve(r);
        }).start();
    }

    @PluginMethod
    public void leer(final PluginCall call) {
        final String id = call.getString("id", "");
        new Thread(() -> {
            try {
                InputStream in;
                if (id.startsWith("d:")) {
                    /* solo el nombre: nada de salirse de la carpeta */
                    in = new FileInputStream(new File(new File(getContext().getFilesDir(), DENTRO), new File(id.substring(2)).getName()));
                } else {
                    in = getContext().getContentResolver().openInputStream(
                            DocumentsContract.buildDocumentUriUsingTree(carpeta(), id.substring(2)));
                }
                if (in == null) throw new IOException();
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[16384];
                int n;
                try { while ((n = in.read(b)) > 0) o.write(b, 0, n); } finally { in.close(); }
                JSObject r = new JSObject();
                r.put("texto", new String(o.toByteArray(), StandardCharsets.UTF_8));
                call.resolve(r);
            } catch (Exception e) {
                call.reject("No se ha podido leer esa copia.");
            }
        }).start();
    }
}
