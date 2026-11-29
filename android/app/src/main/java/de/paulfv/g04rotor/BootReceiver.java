package de.paulfv.g04rotor;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;

/** „Mit dem Handy starten“: nach dem Einschalten Rotor wieder holen. */
public class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (!Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())) return;
        if (Store.get(c).optBoolean("autostart", false) && Settings.canDrawOverlays(c)) RotorService.start(c, "boot");
    }
}
