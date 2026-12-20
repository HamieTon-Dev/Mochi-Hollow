import UIKit
import Capacitor

/// The game's own plugins. They answer to the same names and messages as on Android.
class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ScreenTurnPlugin())
        bridge?.registerPluginInstance(AppleStorePlugin())
    }

    override var prefersHomeIndicatorAutoHidden: Bool { true }
}
