package dev.hamieton.mochihollow;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.BillingClient.ProductType;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONException;

/**
 * Google Play purchases for the game (src/core/purchases.ts). It only passes messages:
 * prices, the payment screen and receipts come from Google Play, and the game decides what is handed out.
 */
@CapacitorPlugin(name = "PlayStore")
public class PlayStorePlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient client;
    private final Map<String, ProductDetails> details = new HashMap<>();
    private final List<Connected> waiting = new ArrayList<>();
    private boolean connecting;
    private PluginCall buying;

    private interface Connected {
        void run(boolean ok);
    }

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    /** Runs `then` once Google Play is connected. Always on the main thread. */
    private void connect(Connected then) {
        getActivity().runOnUiThread(() -> {
            if (client.isReady()) {
                then.run(true);
                return;
            }
            waiting.add(then);
            if (connecting) return;
            connecting = true;
            client.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(BillingResult result) {
                    connected(result.getResponseCode() == BillingResponseCode.OK);
                }

                @Override
                public void onBillingServiceDisconnected() {
                    connected(false);
                }
            });
        });
    }

    private void connected(boolean ok) {
        getActivity().runOnUiThread(() -> {
            connecting = false;
            List<Connected> list = new ArrayList<>(waiting);
            waiting.clear();
            for (Connected c : list) c.run(ok);
        });
    }

    @PluginMethod
    public void offers(PluginCall call) {
        List<QueryProductDetailsParams.Product> ask = new ArrayList<>();
        try {
            for (String id : call.getArray("ids").<String>toList()) {
                ask.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(ProductType.INAPP).build());
            }
        } catch (JSONException | NullPointerException e) {
            call.reject("No product list");
            return;
        }
        connect(ok -> {
            if (!ok) {
                call.reject("Google Play is not available");
                return;
            }
            client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(ask).build(), (result, found) -> {
                if (result.getResponseCode() != BillingResponseCode.OK) {
                    call.reject("Google Play: " + result.getDebugMessage());
                    return;
                }
                JSArray items = new JSArray();
                for (ProductDetails d : found.getProductDetailsList()) {
                    ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                    if (o == null) continue;
                    synchronized (details) {
                        details.put(d.getProductId(), d);
                    }
                    items.put(new JSObject().put("id", d.getProductId()).put("price", o.getFormattedPrice()));
                }
                call.resolve(new JSObject().put("items", items));
            });
        });
    }

    @PluginMethod
    public void buy(PluginCall call) {
        connect(ok -> {
            ProductDetails d;
            synchronized (details) {
                d = details.get(call.getString("id", ""));
            }
            if (!ok || d == null || buying != null) {
                call.reject("Cannot buy this now");
                return;
            }
            BillingFlowParams.ProductDetailsParams.Builder p = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d);
            ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
            if (o != null && o.getOfferToken() != null) p.setOfferToken(o.getOfferToken());
            buying = call;
            BillingResult r = client.launchBillingFlow(
                getActivity(),
                BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(p.build())).build()
            );
            if (r.getResponseCode() != BillingResponseCode.OK) answer(r, null);   // the payment screen never opened
        });
    }

    /** The payment screen closed, or a purchase finished on its own. */
    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        getActivity().runOnUiThread(() -> answer(result, purchases));
    }

    private void answer(BillingResult result, List<Purchase> purchases) {
        JSArray items = list(purchases);
        PluginCall call = buying;
        buying = null;
        if (call == null) {
            if (items.length() > 0) notifyListeners("purchases", new JSObject().put("items", items), true);
            return;
        }
        String says;
        switch (result.getResponseCode()) {
            case BillingResponseCode.OK:
                says = "bought";
                if (purchases != null) for (Purchase p : purchases) if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) says = "pending";
                break;
            case BillingResponseCode.USER_CANCELED:
                says = "cancelled";
                break;
            case BillingResponseCode.ITEM_ALREADY_OWNED:
                says = "owned";
                break;
            default:
                says = "failed";
        }
        call.resolve(new JSObject().put("answer", says).put("items", items));
    }

    private JSArray list(List<Purchase> purchases) {
        JSArray items = new JSArray();
        if (purchases != null) for (Purchase p : purchases) {
            if (p.getPurchaseState() == Purchase.PurchaseState.UNSPECIFIED_STATE) continue;
            for (String id : p.getProducts()) {
                items.put(
                    new JSObject()
                        .put("id", id)
                        .put("token", p.getPurchaseToken())
                        .put("quantity", p.getQuantity())
                        .put("pending", p.getPurchaseState() == Purchase.PurchaseState.PENDING)
                );
            }
        }
        return items;
    }

    @PluginMethod
    public void owned(PluginCall call) {
        connect(ok -> {
            if (!ok) {
                call.reject("Google Play is not available");
                return;
            }
            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build(), (result, purchases) -> {
                if (result.getResponseCode() == BillingResponseCode.OK) call.resolve(new JSObject().put("items", list(purchases)));
                else call.reject("Google Play: " + result.getDebugMessage());
            });
        });
    }

    /** consume: a Crystal pack, which may be bought again. Otherwise the purchase is confirmed and stays owned. */
    @PluginMethod
    public void finish(PluginCall call) {
        String token = call.getString("token", "");
        boolean consume = Boolean.TRUE.equals(call.getBoolean("consume", false));
        connect(ok -> {
            if (!ok) {
                call.reject("Google Play is not available");
                return;
            }
            if (consume) client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(token).build(), (r, t) -> done(call, r));
            else client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build(), r -> done(call, r));
        });
    }

    private void done(PluginCall call, BillingResult r) {
        if (r.getResponseCode() == BillingResponseCode.OK) call.resolve();
        else call.reject("Google Play: " + r.getDebugMessage());
    }

    @Override
    protected void handleOnResume() {
        // a purchase can finish while the game was in the background (another device, a slow payment)
        if (client == null || !client.isReady() || buying != null) return;
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build(), (result, purchases) -> {
            List<Purchase> open = new ArrayList<>();
            for (Purchase p : purchases) if (!p.isAcknowledged() && p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) open.add(p);
            if (result.getResponseCode() == BillingResponseCode.OK && !open.isEmpty()) notifyListeners("purchases", new JSObject().put("items", list(open)), true);
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (client != null) client.endConnection();
    }
}
