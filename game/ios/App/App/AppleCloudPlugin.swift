import Foundation
import Capacitor

/// The player's save in their own iCloud (src/core/cloud.ts, src/game/appleDrive.ts).
/// It uses iCloud key-value storage: no sign-in screen, no server of ours, and iCloud itself carries the save
/// to the player's other devices and to a new iPhone. One value, packed small (iCloud allows 1 MB).
/// This only stores, loads and tells the game when iCloud brought something new. Which save wins is decided
/// by the game (src/game/cloudSync.ts), never here.
@objc(AppleCloudPlugin)
class AppleCloudPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AppleCloudPlugin"
    let jsName = "AppleCloud"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise)
    ]
    private static let key = "save_v1"
    private static let seenKey = "mochi_hollow_icloud_seen"
    private static let accountKey = "mochi_hollow_icloud_account"
    /// iCloud allows 1 MB for all key-value data of an app.
    private static let limit = 1_000_000
    private let cloud = NSUbiquitousKeyValueStore.default
    private var watcher: NSObjectProtocol?

    override func load() {
        watcher = NotificationCenter.default.addObserver(forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: cloud, queue: .main) { [weak self] note in
            let reason = note.userInfo?[NSUbiquitousKeyValueStoreChangeReasonKey] as? Int ?? -1
            let keys = note.userInfo?[NSUbiquitousKeyValueStoreChangedKeysKey] as? [String] ?? []
            if reason == NSUbiquitousKeyValueStoreAccountChange {
                // another iCloud account on this device: the game must not treat its save as a newer one of the same player
                let defaults = UserDefaults.standard
                defaults.set(defaults.integer(forKey: Self.accountKey) + 1, forKey: Self.accountKey)
                self?.notifyListeners("changed", data: ["reason": "account"])
            } else if reason == NSUbiquitousKeyValueStoreQuotaViolationChange {
                self?.notifyListeners("changed", data: ["reason": "full"])
            } else if keys.contains(Self.key) {
                self?.notifyListeners("changed", data: ["reason": "save"])
            }
        }
        _ = cloud.synchronize()   // asks iCloud for what it has
    }

    deinit {
        if let watcher = watcher { NotificationCenter.default.removeObserver(watcher) }
    }

    /// "off" when this build may not use iCloud at all. iCloud does not tell an app whether the player is signed in:
    /// without an account the save simply waits on the device.
    @objc func status(_ call: CAPPluginCall) {
        let usable = cloud.synchronize()
        call.resolve(["state": usable ? "in" : "off", "player": "icloud-\(UserDefaults.standard.integer(forKey: Self.accountKey))"])
    }

    /// On a new phone iCloud needs a moment to bring the save: the first read waits for it, a few seconds at most.
    private func whenReady(_ tries: Int, _ done: @escaping () -> Void) {
        if tries <= 0 || cloud.data(forKey: Self.key) != nil { done(); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            if let me = self { me.whenReady(tries - 1, done) } else { done() }
        }
    }

    @objc func read(_ call: CAPPluginCall) {
        _ = cloud.synchronize()
        let first = !UserDefaults.standard.bool(forKey: Self.seenKey)
        DispatchQueue.main.async {
            self.whenReady(first ? 12 : 0) {
                UserDefaults.standard.set(true, forKey: Self.seenKey)
                guard let packed = self.cloud.data(forKey: Self.key) else { call.resolve(["data": ""]); return }
                guard let raw = try? (packed as NSData).decompressed(using: .zlib) as Data, let text = String(data: raw, encoding: .utf8) else {
                    call.resolve(["data": ""])   // unreadable: the game writes a good one over it
                    return
                }
                call.resolve(["data": text])
            }
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        guard let text = call.getString("data"), let raw = text.data(using: .utf8) else { call.reject("No data"); return }
        guard let packed = try? (raw as NSData).compressed(using: .zlib) as Data else { call.reject("The save could not be packed"); return }
        if packed.count > Self.limit { call.reject("The save is too big for iCloud", "too_big"); return }
        cloud.set(packed, forKey: Self.key)
        call.resolve(["kept": cloud.synchronize(), "size": packed.count])
    }
}
