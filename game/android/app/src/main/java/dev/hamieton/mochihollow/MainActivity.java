package dev.hamieton.mochihollow;

import android.os.Bundle;
import android.os.SystemClock;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** When the game was last opened again after Android had stopped it. */
    private static long reopened = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScreenTurnPlugin.class);
        registerPlugin(PlayStorePlugin.class);
        registerPlugin(CloudSavePlugin.class);
        ScreenTurnPlugin.applySaved(this);
        // A device without free memory stops the part of the app that runs the game. Without an answer here Android closes the whole app.
        // The game is opened again from its last save instead; a second stop within a minute closes it, so it can never go round in circles.
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view.getParent() instanceof ViewGroup) ((ViewGroup) view.getParent()).removeView(view);
                long now = SystemClock.elapsedRealtime();
                if (reopened != 0 && now - reopened < 60000) { finish(); return true; }
                reopened = now;
                recreate();
                return true;
            }
        });
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
