package com.roblesgg.split;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.HashSet;
import java.util.Set;

/**
 * El puente entre la app y los widgets: la app deja aquí la foto de cómo
 * están las cuentas y se lleva los gastos que se hayan apuntado fuera.
 */
@CapacitorPlugin(name = "Widgets")
public class WidgetsPlugin extends Plugin {

    @PluginMethod
    public void publicar(PluginCall call) {
        String foto = call.getString("foto");
        if (foto != null) {
            WidgetDatos.guardar(getContext(), foto);
            WidgetDatos.repintarTodos(getContext());
        }
        call.resolve();
    }

    @PluginMethod
    public void recoger(PluginCall call) {
        /* Desde aquí ya no se puede deshacer en el widget: el gasto pasa a
           ser de la app. */
        WidgetDatos.olvidarHecho(getContext());
        JSObject r = new JSObject();
        r.put("gastos", ColaGastos.lista(getContext()));
        call.resolve(r);
    }

    /** La app ya los ha guardado: se quitan esos, y solo esos. */
    @PluginMethod
    public void recogido(PluginCall call) {
        Set<String> ids = new HashSet<>();
        JSArray l = call.getArray("ids");
        for (int i = 0; l != null && i < l.length(); i++) ids.add(l.optString(i));
        if (ColaGastos.quitar(getContext(), ids)) call.resolve();
        else call.reject("no se ha podido vaciar la cola");
    }
}
