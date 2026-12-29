import UIKit
import Capacitor

/// Opens the game's window. Capacitor's own starter files do this with SwiftUI, but an app built that way asks for "SwiftUICore",
/// a part of iOS that exists only from iOS 18 on: iOS 16 and 17 closed the game before it started (2026-12-29, github.com/ionic-team/capacitor/issues/8844).
/// So: no SwiftUI in this app. tests/iosStart.test.ts and the iPhone build watch over it.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = GameViewController()
        self.window = window
        window.makeKeyAndVisible()
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
