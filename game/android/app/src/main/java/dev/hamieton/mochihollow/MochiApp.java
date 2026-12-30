package dev.hamieton.mochihollow;

import android.app.Application;
import com.google.android.gms.games.PlayGamesSdk;

/** Starts Google Play Games sign-in, but only when the project number is filled in (res/values/games.xml). */
public class MochiApp extends Application {

    @Override
    public void onCreate() {
        super.onCreate();
        if (!getString(R.string.game_services_project_id).isEmpty()) PlayGamesSdk.initialize(this);
    }
}
