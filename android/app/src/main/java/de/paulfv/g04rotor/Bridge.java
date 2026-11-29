package de.paulfv.g04rotor;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** Brücke für die Seiten: dieselben Aufrufe wie window.desk im Desktop-Rotor (siehe web/android-bridge.js). */
final class Bridge {
    private final Context ctx;
    private final Handler main = new Handler(Looper.getMainLooper());

    Bridge(Context ctx) { this.ctx = ctx; }

    @JavascriptInterface public String settings() { return Store.get(ctx).toString(); }

    @JavascriptInterface public String save(String patch) {
        JSONObject now;
        try { now = Store.save(ctx, new JSONObject(patch)); } catch (Exception e) { now = Store.get(ctx); }
        boolean fromRotor = ctx instanceof RotorService;
        main.post(() -> { if (RotorService.me != null) RotorService.me.settingsChanged(fromRotor); });
        return now.toString();
    }

    @JavascriptInterface public void openSettings() {
        main.post(() -> {
            Intent i = new Intent(ctx, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            ctx.startActivity(i);
        });
    }

    @JavascriptInterface public void test(String what) {
        main.post(() -> {
            if (RotorService.me == null) { RotorService.start(ctx, what); return; }
            RotorService.me.test(what);
        });
    }

    @JavascriptInterface public void layout(String mode) { main.post(() -> { if (RotorService.me != null) RotorService.me.layout(mode); }); }

    @JavascriptInterface public void speak(String text, float rate, float pitch) { main.post(() -> { if (RotorService.me != null) RotorService.me.speak(text, rate, pitch); }); }

    @JavascriptInterface public void hush() { main.post(() -> { if (RotorService.me != null) RotorService.me.hush(); }); }

    // nur auf der Startseite (Einstellungen): Erlaubnisse und Starten
    @JavascriptInterface public String status() {
        JSONObject o = new JSONObject();
        try {
            o.put("overlay", Settings.canDrawOverlays(ctx));
            o.put("notify", Build.VERSION.SDK_INT < 33 || ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
            o.put("running", RotorService.me != null);
            o.put("version", BuildConfigVersion.NAME);
        } catch (Exception ignored) { }
        return o.toString();
    }

    @JavascriptInterface public void askOverlay() {
        main.post(() -> ctx.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + ctx.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)));
    }

    @JavascriptInterface public void askNotify() {
        main.post(() -> {
            if (Build.VERSION.SDK_INT >= 33 && ctx instanceof Activity) ((Activity) ctx).requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
        });
    }

    @JavascriptInterface public void start() { main.post(() -> RotorService.start(ctx, "show")); }

    @JavascriptInterface public void stop() { main.post(() -> ctx.stopService(new Intent(ctx, RotorService.class))); }

    @JavascriptInterface public void openLink(String url) {
        if (url == null || !url.startsWith("https://")) return;
        main.post(() -> ctx.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)));
    }
}
