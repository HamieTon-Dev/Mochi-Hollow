import UIKit
import WebKit
import Capacitor

/// The game's own plugins. They answer to the same names and messages as on Android.
class GameViewController: CAPBridgeViewController {
    /// A web page on an iPhone or iPad cannot ask how much memory the device has. The game wants to know before it starts:
    /// below 4 GB it begins with the light picture and with less motion (src/core/memory.ts). Whole GB, so 3.7 counts as the 4 it was sold with.
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        let gigabytes = Int((Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824).rounded())
        configuration.userContentController.addUserScript(WKUserScript(source: "window.__mochiMemory = \(gigabytes);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        return configuration
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ScreenTurnPlugin())
        bridge?.registerPluginInstance(AppleStorePlugin())
        bridge?.registerPluginInstance(AppleCloudPlugin())
    }
}
