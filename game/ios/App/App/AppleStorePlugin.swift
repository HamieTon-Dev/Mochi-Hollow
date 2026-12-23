import StoreKit
import Capacitor

/// App Store purchases for the game (src/core/purchases.ts). It only passes messages:
/// prices, the payment screen and receipts come from Apple, and the game decides what is handed out.
/// A purchase is finished only after the game has saved it, so nothing paid for can get lost.
@objc(AppleStorePlugin)
class AppleStorePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AppleStorePlugin"
    let jsName = "AppleStore"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "offers", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "buy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "owned", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sandbox", returnType: CAPPluginReturnPromise)
    ]
    private var updates: Task<Void, Never>?

    override func load() {
        // purchases that finish on their own: a parent's approval, another device
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                guard case .verified(let t) = result, t.revocationDate == nil else { continue }
                self?.notifyListeners("purchases", data: ["items": [Self.item(t)]], retainUntilConsumed: true)
            }
        }
    }

    deinit { updates?.cancel() }

    /// One-time products keep their first number, also when restored on a new phone.
    private static func token(_ t: Transaction) -> String {
        String(t.productType == .nonConsumable ? t.originalID : t.id)
    }

    private static func item(_ t: Transaction) -> [String: Any] {
        ["id": t.productID, "token": token(t), "quantity": t.purchasedQuantity, "pending": false]
    }

    @objc func offers(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let items = try await Product.products(for: ids).map { ["id": $0.id, "price": $0.displayPrice] }
                call.resolve(["items": items])
            } catch { call.reject("App Store: \(error.localizedDescription)") }
        }
    }

    @objc func buy(_ call: CAPPluginCall) {
        let id = call.getString("id") ?? ""
        Task { @MainActor in
            do {
                guard let product = try await Product.products(for: [id]).first else { call.reject("Cannot buy this now"); return }
                switch try await product.purchase() {
                case .success(.verified(let t)): call.resolve(["answer": "bought", "items": [Self.item(t)]])
                case .success(.unverified): call.resolve(["answer": "failed", "items": [[String: Any]]()])
                case .pending: call.resolve(["answer": "pending", "items": [[String: Any]]()])
                case .userCancelled: call.resolve(["answer": "cancelled", "items": [[String: Any]]()])
                @unknown default: call.resolve(["answer": "failed", "items": [[String: Any]]()])
                }
            } catch { call.reject("App Store: \(error.localizedDescription)") }
        }
    }

    /// One-time products, and packs that were paid for but never handed out.
    @objc func owned(_ call: CAPPluginCall) {
        Task {
            var found: [String: [String: Any]] = [:]
            for await result in Transaction.unfinished {
                if case .verified(let t) = result, t.revocationDate == nil { found[Self.token(t)] = Self.item(t) }
            }
            for await result in Transaction.currentEntitlements {
                if case .verified(let t) = result, t.revocationDate == nil { found[Self.token(t)] = Self.item(t) }
            }
            call.resolve(["items": Array(found.values)])
        }
    }

    /// True for a copy from TestFlight or Xcode: testers get Google's sample ads, never paying ones.
    @objc func sandbox(_ call: CAPPluginCall) {
        Task {
            guard let answer = try? await AppTransaction.shared, case .verified(let app) = answer else { call.resolve(["on": false]); return }
            call.resolve(["on": app.environment != .production])
        }
    }

    @objc func finish(_ call: CAPPluginCall) {
        let token = call.getString("token") ?? ""
        Task {
            for await result in Transaction.unfinished {
                if case .verified(let t) = result, Self.token(t) == token { await t.finish() }
            }
            call.resolve()
        }
    }
}
