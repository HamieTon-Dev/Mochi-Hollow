package dev.hamieton.mochihollow;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScreenTurnPlugin.class);
        registerPlugin(PlayStorePlugin.class);
        registerPlugin(CloudSavePlugin.class);
        ScreenTurnPlugin.applySaved(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
