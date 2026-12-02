package de.paulfv.g04rotor;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/**
 * Rotor schwebt über anderen Apps: ein kleines durchsichtiges Fenster mit einer WebView (Rotor-Figur aus der Web-App).
 * Das Fenster ist nur so groß wie Rotor, damit man darunter weiter tippen kann. Für Sprechblase, Schnellmenü und
 * Mega-/Super-Rotor wird es kurz größer. Wann er kommt, steht in den Einstellungen (wie beim Desktop-Rotor).
 */
public class RotorService extends Service {
    static RotorService me;
    private static final String CHANNEL = "rotor";
    private static final int NOTE_ID = 4;
    // Rotor ist 96 × 114 groß, 16 vom Rand, 10 von unten (desktop.css)
    private static final int SMALL_W = 128, SMALL_H = 134, BUBBLE_W = 340, BUBBLE_H = 330;

    private final Handler main = new Handler(Looper.getMainLooper());
    private WindowManager wm;
    private WebView web;
    private WindowManager.LayoutParams lp;
    private boolean added = false, visible = false, loaded = false;
    private String mode = "small";
    private JSONObject s;
    private long visibleUntil = 0, nextVisit = 0, awayUntil = 0, lastDrink, lastMove;
    private String lastReminder = "";
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String pendingWhy = null;

    static void start(Context c, String why) {
        if (!Settings.canDrawOverlays(c)) return;
        Intent i = new Intent(c, RotorService.class).putExtra("why", why);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        me = this;
        s = Store.get(this);
        lastDrink = lastMove = System.currentTimeMillis();
        nextVisit = System.currentTimeMillis() + (s.optInt("every", 30) + s.optInt("stay", 5)) * 60000L;
        goForeground();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        makeWindow();
        main.postDelayed(tick, 15000);
        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (ttsReady) tts.setLanguage(Locale.GERMANY);
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { main.post(() -> js("window.androidSpoken&&androidSpoken()")); }
            @Override public void onError(String id) { onDone(id); }
        });
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        goForeground();
        String why = intent != null ? intent.getStringExtra("why") : null;
        if (why == null) why = "show";
        if (!loaded) pendingWhy = why; else afterStart(why);
        return START_STICKY;
    }

    private void afterStart(String why) {
        if ("quit".equals(why) || "away".equals(why)) { test(why); return; }
        if (!s.optBoolean("active", true)) return;
        if ("boot".equals(why)) { showRotor(s.optInt("stay", 5), true); return; }
        test(why);
    }

    @Override public void onDestroy() {
        me = null;
        main.removeCallbacksAndMessages(null);
        try { if (added) wm.removeView(web); } catch (Exception ignored) { }
        if (web != null) web.destroy();
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }

    /* ---------- Mitteilung (muss bei einem Vordergrund-Dienst sein) ---------- */
    private void goForeground() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Rotor", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Zeigt, dass Rotor bereit ist. Antippen öffnet die Einstellungen.");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        int pf = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class), pf);
        PendingIntent show = PendingIntent.getService(this, 2, new Intent(this, RotorService.class).putExtra("why", "show"), pf);
        PendingIntent away = PendingIntent.getService(this, 3, new Intent(this, RotorService.class).putExtra("why", "away"), pf);
        PendingIntent quit = PendingIntent.getService(this, 4, new Intent(this, RotorService.class).putExtra("why", "quit"), pf);
        Notification n = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_note)
                .setContentTitle("Rotor ist bereit")
                .setContentText("Antippen: Einstellungen")
                .setContentIntent(open)
                .setOngoing(true)
                .addAction(new Notification.Action.Builder(null, "🤖 Holen", show).build())
                .addAction(new Notification.Action.Builder(null, "💤 Pause", away).build())
                .addAction(new Notification.Action.Builder(null, "✕ Beenden", quit).build())
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(NOTE_ID, n);
    }

    /* ---------- Fenster ---------- */
    @SuppressLint({"SetJavaScriptEnabled", "ClickableViewAccessibility"})
    private void makeWindow() {
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(this), "AndroidDesk");
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) {
                boolean first = !loaded;
                loaded = true;
                js("window.deskEmit&&deskEmit('shown'," + visible + ")");
                if (first && pendingWhy != null) { String w = pendingWhy; pendingWhy = null; afterStart(w); }
            }
        });
        web.setOnTouchListener(new Dragger());
        web.loadUrl("file:///android_asset/rotor.html");

        lp = new WindowManager.LayoutParams(dp(SMALL_W), dp(SMALL_H),
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT);
        place();
        web.setVisibility(View.GONE);
        wm.addView(web, lp);
        added = true;
    }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private DisplayMetrics screen() {
        DisplayMetrics m = new DisplayMetrics();
        wm.getDefaultDisplay().getRealMetrics(m);
        return m;
    }

    /** Ecke und Abstand aus den Einstellungen: Fenster hängt an Rotors Ecke und wächst zur Bildschirmmitte. */
    private void place() {
        String here = s.optString("here", "br");
        lp.gravity = (here.startsWith("t") ? Gravity.TOP : Gravity.BOTTOM) | (here.endsWith("l") ? Gravity.LEFT : Gravity.RIGHT);
        if ("full".equals(mode) || "big".equals(mode)) { lp.x = 0; lp.y = 0; return; }
        lp.x = dp(s.optInt("px", 0));
        lp.y = dp(s.optInt("py", 90));
    }

    /** Größe je nach dem, was Rotor gerade zeigt: small, bubble, menu (Schnellmenü) oder big (Mega/Super, fliegt über alles). */
    void layout(String m) {
        if (m == null || m.equals(mode) || web == null) return;
        mode = m;
        int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL;
        lp.alpha = 1f;
        DisplayMetrics sc = screen();
        switch (m) {
            case "menu":
                lp.width = WindowManager.LayoutParams.MATCH_PARENT; lp.height = WindowManager.LayoutParams.MATCH_PARENT;
                flags = WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL;
                mode = "full";
                break;
            case "big":
                // ganzer Bildschirm, Antippen geht durch (Android lässt das nur bei höchstens 80 % Deckkraft zu)
                lp.width = WindowManager.LayoutParams.MATCH_PARENT; lp.height = WindowManager.LayoutParams.MATCH_PARENT;
                flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
                lp.alpha = 0.8f;
                break;
            case "bubble":
                lp.width = Math.min(dp(BUBBLE_W), sc.widthPixels); lp.height = Math.min(dp(BUBBLE_H), sc.heightPixels);
                break;
            default:
                mode = "small";
                lp.width = dp(SMALL_W); lp.height = dp(SMALL_H);
        }
        lp.flags = flags;
        place();
        update();
    }

    private void update() { try { if (added) wm.updateViewLayout(web, lp); } catch (Exception ignored) { } }

    /** Rotor mit dem Finger verschieben; kurzes Antippen geht an die Seite (Spruch, Party, Halten = Schnellmenü). */
    private class Dragger implements View.OnTouchListener {
        float downX, downY; int startX, startY; boolean dragging;
        @Override public boolean onTouch(View v, MotionEvent e) {
            if (!"small".equals(mode) && !"bubble".equals(mode)) return false;
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    downX = e.getRawX(); downY = e.getRawY(); startX = lp.x; startY = lp.y; dragging = false;
                    return false;
                case MotionEvent.ACTION_MOVE:
                    float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                    if (!dragging && Math.hypot(dx, dy) > dp(14)) {
                        dragging = true;
                        MotionEvent cancel = MotionEvent.obtain(e);
                        cancel.setAction(MotionEvent.ACTION_CANCEL);
                        v.onTouchEvent(cancel);
                        cancel.recycle();
                        js("window.androidDragging&&androidDragging(true)");
                    }
                    if (dragging) {
                        boolean right = (lp.gravity & Gravity.RIGHT) == Gravity.RIGHT, bottom = (lp.gravity & Gravity.BOTTOM) == Gravity.BOTTOM;
                        lp.x = Math.max(0, startX + Math.round(right ? -dx : dx));
                        lp.y = Math.max(0, startY + Math.round(bottom ? -dy : dy));
                        update();
                        return true;
                    }
                    return false;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (dragging) { dragging = false; dropped(); return true; }
                    return false;
            }
            return false;
        }
    }

    /** Nach dem Ziehen: nächste Ecke-Seite wählen (damit Blase und Menü zur Mitte aufgehen) und merken. */
    private void dropped() {
        DisplayMetrics sc = screen();
        boolean right = (lp.gravity & Gravity.RIGHT) == Gravity.RIGHT, bottom = (lp.gravity & Gravity.BOTTOM) == Gravity.BOTTOM;
        int offX = dp(16 + 48), offY = dp(10 + 57);   // Rotor-Mitte vom Fensterrand
        int cx = right ? sc.widthPixels - lp.x - offX : lp.x + offX;
        int cy = bottom ? sc.heightPixels - lp.y - offY : lp.y + offY;
        boolean nr = cx > sc.widthPixels / 2, nb = cy > sc.heightPixels / 2;
        int px = Math.max(0, nr ? sc.widthPixels - cx - offX : cx - offX);
        int py = Math.max(0, nb ? sc.heightPixels - cy - offY : cy - offY);
        float d = getResources().getDisplayMetrics().density;
        String here = (nb ? "b" : "t") + (nr ? "r" : "l");
        try {
            JSONObject patch = new JSONObject().put("here", here).put("px", Math.round(px / d)).put("py", Math.round(py / d));
            s = Store.save(this, patch);
        } catch (Exception ignored) { }
        place();
        update();
        js("window.deskEmit&&deskEmit('corner','" + here + "');window.androidDragging&&androidDragging(false)");
    }

    /* ---------- Seite ---------- */
    private void js(String code) { if (web != null && loaded) web.evaluateJavascript(code, null); }

    private void emit(String channel, String jsonData) { js("window.deskEmit&&deskEmit('" + channel + "'," + (jsonData == null ? "null" : jsonData) + ")"); }

    void settingsChanged(boolean fromRotor) {
        boolean wasActive = s.optBoolean("active", true);
        s = Store.get(this);
        place();
        update();
        if (!fromRotor) emit("settings", null);
        if (!s.optBoolean("active", true)) hideRotor(false);
        else if (!wasActive) showRotor(s.optInt("stay", 5), true);
    }

    void test(String what) {
        switch (what) {
            case "quit": stopSelf(); return;
            case "away":
                awayUntil = System.currentTimeMillis() + Math.max(15, s.optInt("every", 30)) * 60000L;
                hideRotor(true);
                return;
            case "remind":
                showRotor(2, false);
                main.postDelayed(() -> emit("remind", JSONObject.quote("So sieht eine Erinnerung aus.")), 800);
                return;
            case "party":
                showRotor(2, false);
                main.postDelayed(() -> emit("party", null), 800);
                return;
            case "mega": case "super": case "sms":
                showRotor(Math.max(s.optInt("stay", 5), s.optInt(("sms".equals(what) ? "super" : what) + "Min", 3) + 1), false);
                main.postDelayed(() -> emit("morph", JSONObject.quote(what)), 900);
                return;
            default:   // "show"
                awayUntil = 0;
                showRotor(Math.max(s.optInt("stay", 5), 2), true);
        }
    }

    private void showRotor(double minutes, boolean hello) {
        long now = System.currentTimeMillis();
        visibleUntil = Double.isInfinite(minutes) ? Long.MAX_VALUE : Math.max(visibleUntil, now + Math.round(minutes * 60000));
        if (visible) return;
        visible = true;
        layout("small");
        web.setVisibility(View.VISIBLE);
        emit("shown", "true");
        if (hello) main.postDelayed(() -> emit("appear", null), 300);
    }

    private void hideRotor(boolean bye) {
        if (!visible) return;
        visible = false; visibleUntil = 0;
        if (bye) {
            emit("leave", null);
            main.postDelayed(() -> { if (!visible) { web.setVisibility(View.GONE); emit("shown", "false"); } }, 4500);
        } else { web.setVisibility(View.GONE); emit("shown", "false"); }
    }

    /* ---------- Wann kommt er? (wie main.js im Desktop-Rotor) ---------- */
    private static int minutesOf(String hhmm) {
        try { String[] p = hhmm.split(":"); return Integer.parseInt(p[0]) * 60 + Integer.parseInt(p[1]); } catch (Exception e) { return 0; }
    }

    private boolean inTime(Calendar c) {
        int day = c.get(Calendar.DAY_OF_WEEK) - 1;   // 0 = Sonntag
        JSONArray days = s.optJSONArray("days");
        boolean dayOk = days == null;
        if (days != null) for (int i = 0; i < days.length(); i++) if (days.optInt(i, -1) == day) dayOk = true;
        if (!dayOk) return false;
        int t = c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE), a = minutesOf(s.optString("from", "08:00")), b = minutesOf(s.optString("to", "22:00"));
        return a <= b ? t >= a && t < b : t >= a || t < b;
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            try { tickNow(); } catch (Exception ignored) { }
            main.postDelayed(this, 15000);
        }
    };

    private void tickNow() {
        Calendar c = Calendar.getInstance();
        long ms = System.currentTimeMillis();
        boolean active = s.optBoolean("active", true);
        if (active) {
            String hhmm = String.format(Locale.GERMANY, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
            String key = c.get(Calendar.DAY_OF_YEAR) + hhmm;
            JSONArray rem = s.optJSONArray("reminders");
            if (rem != null) for (int i = 0; i < rem.length(); i++) {
                JSONObject r = rem.optJSONObject(i);
                if (r == null || !hhmm.equals(r.optString("time")) || lastReminder.equals(key + r.optString("text"))) continue;
                lastReminder = key + r.optString("text");
                final String text = r.optString("text");
                showRotor(Math.max(2, s.optInt("stay", 5)), false);
                main.postDelayed(() -> emit("remind", JSONObject.quote(text)), 800);
            }
            if (inTime(c)) {
                int drink = s.optInt("drink", 0), move = s.optInt("move", 0);
                if (drink > 0 && ms - lastDrink >= drink * 60000L) { lastDrink = ms; showRotor(2, false); main.postDelayed(() -> emit("remind", JSONObject.quote("Trink mal ein Glas Wasser!")), 800); }
                if (move > 0 && ms - lastMove >= move * 60000L) { lastMove = ms; showRotor(3, false); main.postDelayed(() -> emit("move", null), 800); }
            }
        }
        if (!active) { hideRotor(false); return; }
        if (ms < awayUntil) return;
        if ("always".equals(s.optString("when"))) {
            if (inTime(c)) showRotor(Double.POSITIVE_INFINITY, true);
            else if (visibleUntil == Long.MAX_VALUE) hideRotor(true);
            return;
        }
        int every = s.optInt("every", 30), stay = s.optInt("stay", 5);
        if (visible && ms >= visibleUntil) { hideRotor(true); nextVisit = ms + every * 60000L; }
        if (!visible && inTime(c) && ms >= nextVisit) { showRotor(stay, true); nextVisit = ms + (every + stay) * 60000L; }
    }

    /* ---------- Stimme (die WebView kann selbst nicht vorlesen) ---------- */
    void speak(String text, float rate, float pitch) {
        if (!ttsReady || text == null) return;
        tts.setSpeechRate(rate > 0 ? rate : 1f);
        tts.setPitch(pitch > 0 ? pitch : 1f);
        Bundle b = new Bundle();
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, b, "r" + SystemClock.elapsedRealtime());
    }

    void hush() { if (tts != null) tts.stop(); }
}
