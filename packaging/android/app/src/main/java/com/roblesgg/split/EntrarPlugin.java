package com.roblesgg.split;

import android.content.Intent;
import android.os.CancellationSignal;

import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/**
 * Entrar con Google, con la ventana del propio Android. Dentro de la app no
 * se puede de otra manera: Google no deja entrar desde una página metida en
 * una aplicación.
 *
 * Lo que vuelve es un permiso de un solo uso que dice quién eres. Split no ve
 * tu contraseña ni nada más de tu cuenta de Google.
 */
@CapacitorPlugin(name = "Entrar")
public class EntrarPlugin extends Plugin {

    @PluginMethod
    public void google(final PluginCall call) {
        String cliente = call.getString("cliente");
        if (cliente == null || cliente.isEmpty()) { call.reject("Falta el cliente", "sin-cliente"); return; }
        GetCredentialRequest pide = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(cliente).build())
                .build();
        CredentialManager.create(getContext()).getCredentialAsync(getActivity(), pide, new CancellationSignal(),
                ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse r) {
                        Credential c = r.getCredential();
                        if (!(c instanceof CustomCredential)
                                || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            call.reject("No es una cuenta de Google", "otro");
                            return;
                        }
                        try {
                            JSObject o = new JSObject();
                            o.put("token", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken());
                            call.resolve(o);
                        } catch (Exception e) {
                            call.reject("Google ha contestado algo raro", "otro");
                        }
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        call.reject("No se ha podido entrar", e instanceof GetCredentialCancellationException ? "cancelado" : "google");
                    }
                });
    }

    /** El menú de compartir de Android, para mandar una invitación. */
    @PluginMethod
    public void mandar(PluginCall call) {
        String texto = call.getString("texto");
        if (texto == null || texto.isEmpty()) { call.reject("No hay nada que mandar"); return; }
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_TEXT, texto);
        getActivity().startActivity(Intent.createChooser(i, "Enviar la invitación"));
        call.resolve();
    }
}
