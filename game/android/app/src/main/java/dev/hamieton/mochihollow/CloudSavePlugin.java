package dev.hamieton.mochihollow;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.SnapshotsClient;
import com.google.android.gms.games.snapshot.Snapshot;
import com.google.android.gms.games.snapshot.SnapshotMetadataChange;
import com.google.android.gms.tasks.Task;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * The player's save in their own Google Play Games account (src/core/cloud.ts). It only passes text:
 * the game decides which save is kept. All callbacks of Google's tasks run on the main thread.
 */
@CapacitorPlugin(name = "CloudSave")
public class CloudSavePlugin extends Plugin {

    private static final String NAME = "mochi_hollow_save";
    private static final int MAX_CONFLICTS = 5;

    private boolean ready(PluginCall call) {
        if (!getContext().getString(R.string.game_services_project_id).isEmpty()) return true;
        call.resolve(new JSObject().put("state", "off"));
        return false;
    }

    /** state: "off" (not set up in this build), "out" (not signed in) or "in", then also the player. */
    @PluginMethod
    public void status(PluginCall call) {
        if (!ready(call)) return;
        PlayGames.getGamesSignInClient(getActivity()).isAuthenticated().addOnCompleteListener(t -> answer(call, t.isSuccessful() && t.getResult().isAuthenticated()));
    }

    /** Shows Google's own sign-in. */
    @PluginMethod
    public void signIn(PluginCall call) {
        if (!ready(call)) return;
        PlayGames.getGamesSignInClient(getActivity()).signIn().addOnCompleteListener(t -> answer(call, t.isSuccessful() && t.getResult().isAuthenticated()));
    }

    private void answer(PluginCall call, boolean in) {
        if (!in) {
            call.resolve(new JSObject().put("state", "out"));
            return;
        }
        PlayGames.getPlayersClient(getActivity()).getCurrentPlayerId().addOnCompleteListener(t -> {
            if (t.isSuccessful()) call.resolve(new JSObject().put("state", "in").put("player", t.getResult()));
            else call.resolve(new JSObject().put("state", "out"));
        });
    }

    private interface Opened {
        void run(Snapshot s, boolean conflict) throws IOException;
    }

    /** Opens the save. Two versions made apart: Google's newer server version stays, and the game is told, so that it can ask the player. */
    private void open(PluginCall call, Opened then) {
        SnapshotsClient client = PlayGames.getSnapshotsClient(getActivity());
        settle(call, client, client.open(NAME, true, SnapshotsClient.RESOLUTION_POLICY_MANUAL), 0, then);
    }

    private void settle(PluginCall call, SnapshotsClient client, Task<SnapshotsClient.DataOrConflict<Snapshot>> task, int conflicts, Opened then) {
        task.addOnCompleteListener(t -> {
            if (!t.isSuccessful()) {
                call.reject("Google Play Games: " + t.getException());
                return;
            }
            SnapshotsClient.DataOrConflict<Snapshot> r = t.getResult();
            if (r.isConflict()) {
                if (conflicts >= MAX_CONFLICTS) {
                    call.reject("Too many versions of the save");
                    return;
                }
                SnapshotsClient.SnapshotConflict c = r.getConflict();
                settle(call, client, client.resolveConflict(c.getConflictId(), c.getSnapshot()), conflicts + 1, then);
                return;
            }
            try {
                then.run(r.getData(), conflicts > 0);
            } catch (IOException | RuntimeException e) {
                call.reject("Cannot read the save: " + e);
            }
        });
    }

    /** data: the text, empty when nothing is saved yet. */
    @PluginMethod
    public void load(PluginCall call) {
        if (!ready(call)) return;
        open(call, (s, conflict) -> {
            String text = new String(s.getSnapshotContents().readFully(), StandardCharsets.UTF_8);
            PlayGames.getSnapshotsClient(getActivity()).discardAndClose(s);
            call.resolve(new JSObject().put("data", text).put("conflict", conflict));
        });
    }

    @PluginMethod
    public void store(PluginCall call) {
        if (!ready(call)) return;
        String text = call.getString("data", "");
        if (text.isEmpty()) {
            call.reject("Nothing to save");
            return;
        }
        open(call, (s, conflict) -> {
            SnapshotsClient client = PlayGames.getSnapshotsClient(getActivity());
            if (conflict) {   // another device was faster: the game looks again before it writes
                client.discardAndClose(s);
                call.resolve(new JSObject().put("conflict", true));
                return;
            }
            s.getSnapshotContents().writeBytes(text.getBytes(StandardCharsets.UTF_8));
            client.commitAndClose(s, new SnapshotMetadataChange.Builder().setDescription(call.getString("title", "Mochi Hollow")).build()).addOnCompleteListener(t -> {
                if (t.isSuccessful()) call.resolve(new JSObject().put("conflict", false));
                else call.reject("Google Play Games: " + t.getException());
            });
        });
    }
}
