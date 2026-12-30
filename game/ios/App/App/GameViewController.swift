import UIKit
import WebKit
import Capacitor

/// The game's own plugins. They answer to the same names and messages as on Android.
class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ScreenTurnPlugin())
        bridge?.registerPluginInstance(AppleStorePlugin())
        bridge?.registerPluginInstance(AppleCloudPlugin())
        tellMemory()
    }

    /// The "Screen" setting decides alone (ScreenTurnPlugin).
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { ScreenTurnPlugin.mask }

    /// A web page on an iPhone or iPad cannot ask how much memory the device has. The game wants to know before it starts:
    /// below 4 GB it begins with the light picture and with less motion (src/core/memory.ts). Whole GB, so 3.7 counts as the 4 it was sold with.
    /// Added here, before the page is loaded: Capacitor puts its own content controller in place of the one in webViewConfiguration(for:).
    private func tellMemory() {
        let gigabytes = Int((Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824).rounded())
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: "window.__mochiMemory = \(gigabytes);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
}
