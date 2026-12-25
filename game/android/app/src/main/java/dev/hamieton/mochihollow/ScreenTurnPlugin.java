package dev.hamieton.mochihollow;

import android.app.Activity;
import android.content.Context;
import android.content.pm.ActivityInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** The "Screen" setting: upright, sideways or turning with the phone. Remembered, so the next start opens the right way round. */
@CapacitorPlugin(name = "ScreenTurn")
public class ScreenTurnPlugin extends Plugin {

    private static final String STORE = "mochi_hollow_screen";

    /** Google Play Games on a Windows PC. Its window is wide, so the game always plays sideways there. */
    static boolean onPC(Activity a) {
        return a.getPackageManager().hasSystemFeature("com.google.android.play.feature.HPE_EXPERIENCE");
    }

    static void apply(Activity a, String turn) {
        int want;
        if (onPC(a) || "sideways".equals(turn)) want = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
        else if ("auto".equals(turn)) want = ActivityInfo.SCREEN_ORIENTATION_USER;   // follows the phone, and its own rotation lock
        else want = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        a.setRequestedOrientation(want);
    }

    /** Before the game has loaded: what was chosen last time. Phones start upright, tablets follow the screen. */
    static void applySaved(Activity a) {
        boolean tablet = a.getResources().getConfiguration().smallestScreenWidthDp >= 600;
        apply(a, a.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString("turn", tablet ? "auto" : "upright"));
    }

    @PluginMethod
    public void set(PluginCall call) {
        String turn = call.getString("turn", "upright");
        Activity a = getActivity();
        a.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString("turn", turn).apply();
        a.runOnUiThread(() -> {
            apply(a, turn);
            call.resolve(new JSObject().put("pc", onPC(a)));
        });
    }
}
