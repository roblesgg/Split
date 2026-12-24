package com.roblesgg.split;

import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.ActionMode;
import android.view.View;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

import org.json.JSONObject;

/**
 * Desde Android 15 (targetSdk 35) el sistema fuerza el modo edge-to-edge:
 * la ventana ocupa toda la pantalla e ignora android:statusBarColor y
 * android:navigationBarColor. Hay que repartir a mano el hueco de las
 * barras. Aquí se hace igual en todas las versiones.
 *
 * La app ocupa la pantalla entera, de borde a borde: el fondo de cristal
 * pasa por detrás del reloj y de la barra de gestos. Los dos huecos se le
 * dicen al CSS en --safe-t-native y --safe-b-native, con la medida real de
 * ese móvil —no es lo mismo el gesto (~24dp) que los tres botones (~48dp)—,
 * y es ella la que separa lo que se lee.
 *
 * Se manda el valor y NO se calcula en CSS con env(safe-area-inset-bottom)
 * porque en el WebView de Android ese valor no es de fiar.
 */
public class MainActivity extends BridgeActivity {

    /** Últimos huecos conocidos, en píxeles CSS. */
    private int huecoArriba = 0;
    private int huecoAbajo = 0;

    /** Lo que pidió el widget que abrió la app, mientras no se pueda servir. */
    private String pedido = null;

    /** Si la página ya está cargada y por tanto hay App a la que llamar. */
    private boolean cargada = false;

    private boolean pideInstalar() {
        try {
            String[] l = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_PERMISSIONS).requestedPermissions;
            return l != null && java.util.Arrays.asList(l).contains(android.Manifest.permission.REQUEST_INSTALL_PACKAGES);
        } catch (PackageManager.NameNotFoundException e) {
            return true;
        }
    }

    private boolean leeAvisos() {
        try {
            getPackageManager().getServiceInfo(new ComponentName(this, BancoServicio.class), 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        /* Antes de super.onCreate, que es cuando Capacitor carga la página:
           un plugin registrado después no lo vería el lado web. */
        /* La de Google Play no pide ese permiso: allí actualiza la tienda. */
        if (pideInstalar()) registerPlugin(ActualizadorPlugin.class);
        registerPlugin(RecordatorioPlugin.class);
        registerPlugin(WidgetsPlugin.class);
        registerPlugin(CopiaPlugin.class);
        registerPlugin(SistemaPlugin.class);
        /* La versión normal no lleva el servicio que lee los avisos: sin él,
           la app no enseña nada del banco. */
        if (leeAvisos()) registerPlugin(BancoPlugin.class);
        registerPlugin(EntrarPlugin.class);

        /* La marca se queda hasta que la app está pintada, y no más de cuatro
           segundos por si algo no cargara. */
        final long tope = SystemClock.uptimeMillis() + 4000;
        SplashScreen.installSplashScreen(this)
                .setKeepOnScreenCondition(() -> !cargada && SystemClock.uptimeMillis() < tope);

        super.onCreate(savedInstanceState);

        /* La página tarda en cargar más de lo que tarda la primera pasada de
           layout. Si solo se inyectara al recibir los insets, el documento
           que recibe el valor sería el de antes de cargar la app y se
           perdería al reemplazarlo. Por eso se vuelve a inyectar cada vez
           que termina de cargar. */
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                pasarHuecoAlWeb();
                /* La app ya está en pie: si veníamos del widget de apuntar,
                   este es el primer momento en que se le puede pedir algo.
                   Antes de esto no hay App a la que llamar. */
                cargada = true;
                atenderLoPedido();
            }
        });

        /* De borde a borde también antes de Android 15. */
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ? Color.TRANSPARENT : 0x66000000);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) getWindow().setNavigationBarContrastEnforced(false);
        /* El tema de la última vez, para no dar un fogonazo al abrir. */
        boolean noche = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        vestir(getSharedPreferences(SistemaPlugin.PREFS, MODE_PRIVATE).getBoolean("oscuro", noche));

        recordarLoPedido(getIntent());

        quitarSeleccionDeTexto();
        atenderBotonAtras();

        final View root = findViewById(android.R.id.content);

        ViewCompat.setOnApplyWindowInsetsListener(root, (view, windowInsets) -> {
            Insets barras = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                            | WindowInsetsCompat.Type.displayCutout());

            /* El teclado sí aparta el contenido, y por eso lleva su propio
               inset. Sin esto la ventana seguía llegando al borde de abajo
               y el teclado tapaba justo el campo que se estaba rellenando:
               no había forma de ver lo que se escribía en los últimos
               campos de una hoja.

               No reaparece el trozo negro de antes porque mientras el
               teclado está abierto lo que hay debajo del WebView es el
               teclado, no el fondo de la ventana. Con el teclado cerrado
               esto vale 0 y todo queda como estaba. */
            int teclado = windowInsets.getInsets(WindowInsetsCompat.Type.ime()).bottom;

            view.setPadding(barras.left, 0, barras.right, teclado);

            /* en píxeles CSS, no físicos: el CSS razona en los primeros */
            float densidad = getResources().getDisplayMetrics().density;
            /* Con el teclado abierto el inset del teclado ya se come la
               barra de navegación: reservarla otra vez dejaría un hueco de
               más encima del teclado. */
            huecoArriba = Math.round(barras.top / densidad);
            huecoAbajo = teclado > 0 ? 0 : Math.round(barras.bottom / densidad);
            pasarHuecoAlWeb();

            /* CONSUMED evita que los hijos vuelvan a aplicar el mismo
               margen y acaben con el doble de separación. */
            return WindowInsetsCompat.CONSUMED;
        });

        /* Si el teclado tapa un campo, el WebView se redimensiona solo:
           pedimos que nos vuelvan a pasar los insets al cambiar. */
        ViewCompat.requestApplyInsets(root);
    }

    /**
     * La app se puede abrir desde un widget de la pantalla de inicio, y
     * uno de ellos pide algo concreto: «Nuevo gasto».
     *
     * Se apunta lo pedido y se sirve cuando la página está cargada. Si la
     * app ya estaba abierta el intent llega por onNewIntent —la actividad
     * es singleTask— y entonces se sirve en el momento.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        recordarLoPedido(intent);
        atenderLoPedido();
    }

    private void recordarLoPedido(Intent intent) {
        if (intent == null) return;
        String q = intent.getStringExtra(WidgetDatos.EXTRA_ABRIR);
        if (q != null) pedido = q;
        /* Se borra del intent para que no se vuelva a servir al girar la
           pantalla o al volver de segundo plano: se pidió una vez. */
        intent.removeExtra(WidgetDatos.EXTRA_ABRIR);
    }

    private void atenderLoPedido() {
        if (pedido == null || !cargada) return;
        final String q = pedido;
        pedido = null;

        if (getBridge() == null) return;
        final WebView web = getBridge().getWebView();
        if (web == null) return;

        /* Lo pedido viaja como texto y lo entiende la app: aquí no se monta
           ninguna orden con él. */
        final String js = "(function(){try{if(window.App&&App.desdeFuera)App.desdeFuera(JSON.parse("
                + JSONObject.quote(q) + "))}catch(e){}})()";
        web.post(() -> web.evaluateJavascript(js, null));
    }

    /** El fondo de detrás y el color de los iconos del sistema. */
    void vestir(boolean oscuro) {
        int fondo = oscuro ? 0xFF14181C : 0xFFDCE2E6;
        getWindow().getDecorView().setBackgroundColor(fondo);
        View root = findViewById(android.R.id.content);
        if (root != null) root.setBackgroundColor(fondo);
        if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().setBackgroundColor(fondo);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setAppearanceLightStatusBars(!oscuro);
        c.setAppearanceLightNavigationBars(!oscuro);
    }

    /**
     * El botón de atrás del móvil.
     *
     * Capacitor no lo toca, así que sin esto el sistema cerraba la app de
     * golpe: daba igual que hubiera una hoja abierta o que estuvieras en
     * Ajustes. Atrás tiene que deshacer lo último que hiciste, no echarte.
     *
     * Se le pregunta a la app qué quiere hacer. Si tiene algo que cerrar lo
     * cierra y responde true; si responde false es que ya está en el Resumen
     * sin nada encima, y ahí sí toca salir.
     *
     * Va por el despachador de androidx y no sobrescribiendo onBackPressed:
     * ese método está obsoleto y exige llamar a super, cosa que aquí no
     * interesa porque justamente queremos quedarnos con el gesto.
     *
     * El callback de evaluateJavascript llega en el hilo de interfaz, que es
     * donde hay que estar para cerrar la actividad.
     */
    private void atenderBotonAtras() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                final WebView web = getBridge() == null ? null : getBridge().getWebView();
                if (web == null) { finish(); return; }

                web.evaluateJavascript(
                        "(function(){try{return !!(window.App&&App.atras&&App.atras())}"
                                + "catch(e){return false}})()",
                        valor -> { if (!"true".equals(valor)) finish(); });
            }
        });
    }

    /**
     * El WebView es un visor de páginas, y una página se puede seleccionar:
     * al mantener pulsado cualquier sitio salían los agarraderos azules, la
     * lupa y el menú de copiar. En una app eso no pinta nada.
     *
     * El CSS ya lo apaga con user-select, pero conviene cortarlo también
     * aquí: el WebView de Android no siempre le hace caso —depende de la
     * versión de System WebView que lleve el móvil— y el gesto largo lo
     * atiende la vista nativa antes de que el CSS tenga nada que decir.
     *
     * Esto no afecta a la pulsación larga de la app (mantener pulsada una
     * categoría para editarla), que la lleva el JavaScript con sus propios
     * eventos de toque y no con el long click de Android.
     */
    private void quitarSeleccionDeTexto() {
        if (getBridge() == null) return;
        final WebView web = getBridge().getWebView();
        if (web == null) return;

        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(v -> true);   // consumido: no llega a nadie
    }

    /**
     * Y si aun así algo consiguiera arrancar una selección, aquí se corta la
     * barra flotante de Copiar / Compartir / Buscar antes de que aparezca.
     */
    @Override
    public void onActionModeStarted(ActionMode mode) {
        if (mode != null) mode.finish();
        super.onActionModeStarted(mode);
    }

    private void pasarHuecoAlWeb() {
        if (getBridge() == null) return;
        final WebView web = getBridge().getWebView();
        if (web == null) return;

        final String js = "(function(s){s.setProperty('--safe-t-native','" + huecoArriba + "px');"
                + "s.setProperty('--safe-b-native','" + huecoAbajo + "px');"
                /* y se recuerda, para que la próxima vez esté puesto desde el
                   primer dibujo y no haya un salto */
                + "try{localStorage.setItem('split.huecos','" + huecoArriba + "," + huecoAbajo + "')}catch(e){}})((document.documentElement||{style:{setProperty:function(){}}}).style)";

        /* evaluateJavascript exige el hilo de interfaz */
        web.post(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript(js, null);
            }
        });
    }
}
