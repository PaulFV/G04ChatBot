package de.paulfv.g04rotor;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.util.Iterator;

/** Einstellungen wie beim Desktop-Rotor, als JSON in den App-Daten (nur auf diesem Handy). */
final class Store {
    static final String DEFAULTS = "{\"active\":true,\"when\":\"interval\",\"every\":30,\"stay\":5,\"from\":\"08:00\",\"to\":\"22:00\","
            + "\"days\":[1,2,3,4,5,6,0],\"autostart\":false,\"bubbles\":true,\"auto\":true,\"pause\":0,\"muted\":true,\"still\":false,"
            + "\"sound\":true,\"music\":true,\"voice\":false,\"voiceName\":\"\",\"kinds\":{},\"ownPhrases\":[],\"reminders\":[],"
            + "\"drink\":0,\"move\":0,\"look\":\"auto\",\"mood\":\"normal\",\"mega\":true,\"megaMin\":3,\"super\":true,\"superMin\":3,\"sms\":true,\"bigSize\":\"mid\","
            + "\"here\":\"br\",\"px\":0,\"py\":90}";

    private Store() {}

    private static SharedPreferences prefs(Context c) { return c.getApplicationContext().getSharedPreferences("rotor", Context.MODE_PRIVATE); }

    static synchronized JSONObject get(Context c) {
        try {
            JSONObject out = new JSONObject(DEFAULTS);
            merge(out, new JSONObject(prefs(c).getString("settings", "{}")));
            return out;
        } catch (Exception e) {
            try { return new JSONObject(DEFAULTS); } catch (Exception never) { return new JSONObject(); }
        }
    }

    static synchronized JSONObject save(Context c, JSONObject patch) {
        JSONObject now = get(c);
        try { merge(now, patch); } catch (Exception ignored) { }
        prefs(c).edit().putString("settings", now.toString()).apply();
        return now;
    }

    static boolean exists(Context c) { return prefs(c).contains("settings"); }

    private static void merge(JSONObject into, JSONObject from) throws Exception {
        for (Iterator<String> it = from.keys(); it.hasNext(); ) { String k = it.next(); into.put(k, from.get(k)); }
    }
}
