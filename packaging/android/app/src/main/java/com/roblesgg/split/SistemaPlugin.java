package com.roblesgg.split;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.view.WindowManager;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lo que la app le pide al propio móvil: que los iconos de la hora se lean
 * sobre su fondo, la huella, y que no salgan tus cifras en la pantalla de
 * aplicaciones recientes.
 *
 * La huella es la de Android, sin ninguna librería: la app nunca ve la
 * huella, solo si el móvil dice que eres tú.
 */
@CapacitorPlugin(name = "Sistema")
public class SistemaPlugin extends Plugin {

    static final String PREFS = "split.sistema";
    private boolean tapar = false;
    private CancellationSignal enCurso = null;

    @PluginMethod
    public void barras(PluginCall call) {
        final boolean oscuro = Boolean.TRUE.equals(call.getBoolean("oscuro", false));
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("oscuro", oscuro).apply();
        final Activity a = getActivity();
        a.runOnUiThread(() -> { if (a instanceof MainActivity) ((MainActivity) a).vestir(oscuro); });
        call.resolve();
    }

    /* ---------- recientes ---------- */

    @PluginMethod
    public void tapar(PluginCall call) {
        tapar = Boolean.TRUE.equals(call.getBoolean("tapar", false));
        final Activity a = getActivity();
        a.runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) a.setRecentsScreenshotEnabled(!tapar);
            else if (!tapar) a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        });
        call.resolve();
    }

    /* Antes de Android 13 no se puede tapar solo ahí. Se pone la marca de
       «pantalla privada» al salir y se quita al volver, para que dentro de
       la app se puedan seguir haciendo capturas. */
    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        if (tapar && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (tapar && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
    }

    /* ---------- huella ---------- */

    private boolean hayHuella() {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            BiometricManager m = c.getSystemService(BiometricManager.class);
            return m != null && m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                    == BiometricManager.BIOMETRIC_SUCCESS;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            BiometricManager m = c.getSystemService(BiometricManager.class);
            return m != null && m.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT) && seguro();
        }
        return false;
    }

    /** ¿Tiene el móvil su propio PIN, patrón o contraseña? */
    private boolean seguro() {
        KeyguardManager k = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        return k != null && k.isDeviceSecure();
    }

    @PluginMethod
    public void puede(PluginCall call) {
        JSObject r = new JSObject();
        r.put("huella", hayHuella());
        r.put("desbloqueo", seguro());
        call.resolve(r);
    }

    /** Pide la huella o, con `desbloqueo`, también el PIN del propio móvil. */
    @PluginMethod
    public void huella(final PluginCall call) {
        final boolean desbloqueo = Boolean.TRUE.equals(call.getBoolean("desbloqueo", false));
        final String titulo = call.getString("titulo", "Abrir Split");
        final Activity a = getActivity();
        a.runOnUiThread(() -> {
            try {
                if (desbloqueo && (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || !hayHuella())) {
                    porDesbloqueo(call, titulo);
                    return;
                }
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) { responder(call, false); return; }
                if (enCurso != null) enCurso.cancel();
                final CancellationSignal senal = new CancellationSignal();
                enCurso = senal;

                BiometricPrompt.Builder b = new BiometricPrompt.Builder(a).setTitle(titulo);
                if (desbloqueo && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK
                            | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
                } else if (desbloqueo && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    b.setDeviceCredentialAllowed(true);
                } else {
                    b.setNegativeButton("Usar el PIN de Split", a.getMainExecutor(), (d, w) -> responder(call, false));
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) b.setConfirmationRequired(false);
                b.build().authenticate(senal, a.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                    @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { responder(call, true); }
                    @Override public void onAuthenticationError(int codigo, CharSequence dice) { responder(call, false); }
                });
            } catch (RuntimeException e) {
                responder(call, false);
            }
        });
    }

    private void responder(PluginCall call, boolean ok) {
        JSObject r = new JSObject();
        r.put("ok", ok);
        call.resolve(r);
    }

    private void porDesbloqueo(PluginCall call, String titulo) {
        KeyguardManager k = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        Intent i = k == null ? null : k.createConfirmDeviceCredentialIntent(titulo, null);
        if (i == null) { responder(call, false); return; }
        startActivityForResult(call, i, "trasDesbloqueo");
    }

    @ActivityCallback
    private void trasDesbloqueo(PluginCall call, ActivityResult r) {
        if (call != null) responder(call, r.getResultCode() == Activity.RESULT_OK);
    }
}
