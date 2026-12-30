// The owner's Google AdMob numbers (2026-12-23). They are not secrets: every app carries them in plain sight.
// The App IDs also stand in android/app/src/main/res/values/ads.xml and ios/App/App/Info.plist; tests/realAds.test.ts compares them.

/** The switch for real, paying ads in the store apps. Off = the store apps show no Watch button at all.
 * On since 1.9.11 (owner, 2026-12-23, after a sample ad worked on their phone: "wire this into both of the release").
 * The owner approved the reward numbers on 2026-12-23 (ADS in data/economy.ts). Before a build with it reaches players: the privacy policy names ads,
 * the privacy messages are published in AdMob, and both stores' data forms are changed (docs/ADS.md). */
export const REAL_ADS = true;

export type AdUnits = { app: string; reward: string };
export const AD_NUMBERS: Record<'android' | 'ios', AdUnits> = {
  android: { app: 'ca-app-pub-6528853108114708~8271000853', reward: 'ca-app-pub-6528853108114708/4008322214' },
  ios: { app: 'ca-app-pub-6528853108114708~6780312446', reward: 'ca-app-pub-6528853108114708/4843900894' },
};
/** Google's public sample ads, marked "Test Ad". They may be watched and tapped as often as you like. */
export const SAMPLE_ADS: Record<'android' | 'ios', AdUnits> = {
  android: { app: 'ca-app-pub-3940256099942544~3347511713', reward: 'ca-app-pub-3940256099942544/5224354917' },
  ios: { app: 'ca-app-pub-3940256099942544~1458002511', reward: 'ca-app-pub-3940256099942544/1712485313' },
};
