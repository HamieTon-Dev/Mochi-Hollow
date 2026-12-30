import UIKit
import Capacitor

/// The "Screen" setting: upright, sideways or turning with the phone. Remembered, so the next start opens the right way round.
@objc(ScreenTurnPlugin)
class ScreenTurnPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ScreenTurnPlugin"
    let jsName = "ScreenTurn"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)]
    private static let key = "mochi_hollow_screen"

    /// What the app allows now. Phones start upright, tablets follow the screen.
    static var mask: UIInterfaceOrientationMask {
        let pad = UIDevice.current.userInterfaceIdiom == .pad
        switch UserDefaults.standard.string(forKey: key) ?? (pad ? "auto" : "upright") {
        case "sideways": return .landscape
        case "auto": return pad ? .all : .allButUpsideDown
        default: return .portrait
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        UserDefaults.standard.set(call.getString("turn") ?? "upright", forKey: Self.key)
        DispatchQueue.main.async {
            if let scene = self.bridge?.viewController?.view.window?.windowScene {
                for window in scene.windows { window.rootViewController?.setNeedsUpdateOfSupportedInterfaceOrientations() }
                scene.requestGeometryUpdate(.iOS(interfaceOrientations: Self.mask)) { _ in }
            }
            call.resolve()
        }
    }
}
