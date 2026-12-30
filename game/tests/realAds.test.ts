// Google AdMob: how an ad ends, the consent order, sample ads for testers, and the numbers in the app files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AdMobAds, adMode, type AdPlugin } from '../src/core/deviceAds.ts';
import { AD_NUMBERS, SAMPLE_ADS } from '../src/data/adNumbers.ts';

const yes = { status: 'NOT_REQUIRED', canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };
function fake(over: Partial<AdPlugin> = {}) {
  const log: string[] = []; let bye = () => { };
  const say = <T>(what: string, answer: T) => async (o?: { adId?: string }) => { log.push(o?.adId ? `${what} ${o.adId}` : what); return answer; };
  const plugin: AdPlugin = {
    initialize: async () => { log.push('start'); }, requestConsentInfo: say('consent?', yes), showConsentForm: say('form', { ...yes, status: 'OBTAINED' }), showPrivacyOptionsForm: say('options', undefined),
    trackingAuthorizationStatus: say('tracking?', { status: 'notDetermined' }), requestTrackingAuthorization: say('ask tracking', undefined), prepareRewardVideoAd: say('load', {}),
    showRewardVideoAd: async o => { log.push(`show ${o.adId}`); setTimeout(() => { log.push('gone'); bye(); }, 5); return {}; },
    addListener: async (_, fn) => { bye = fn; return { remove: async () => { log.push('deaf'); } }; }, ...over };
  return { plugin, log };
}
const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

test('real ads: testers always get sample ads, store apps only once the switch is on', () => {
  assert.equal(adMode(true, true), 'sample'); assert.equal(adMode(true, false), 'sample'); assert.equal(adMode(false, true), 'real'); assert.equal(adMode(false, false), 'off');
});
test('real ads: consent, then Apple\'s question, then the ad; the answer comes when the ad has gone; the questions come once', async () => {
  const { plugin, log } = fake(), ads = new AdMobAds(plugin, 'ios', 'real', box()), id = AD_NUMBERS.ios.reward;
  assert.equal(await ads.show(), 'finished');
  assert.deepEqual(log, ['consent?', 'tracking?', 'ask tracking', 'start', `load ${id}`, `show ${id}`, 'gone', 'deaf']);
  log.length = 0; assert.equal(await ads.show(), 'finished'); assert.deepEqual(log, [`load ${id}`, `show ${id}`, 'gone', 'deaf']);
});
test('real ads: Android has no tracking question, and a test build uses Google\'s sample ad', async () => {
  const { plugin, log } = fake(); await new AdMobAds(plugin, 'android', 'sample', box()).show();
  assert.ok(!log.some(l => l.includes('tracking'))); assert.ok(log.includes(`load ${SAMPLE_ADS.android.reward}`)); assert.ok(!log.some(l => l.includes('6528853108114708')));
});
test('real ads: closed early, no ad, and no internet pay nothing', async () => {
  const no = (code?: string) => async () => { throw Object.assign(new Error('x'), { code }); };
  assert.equal(await new AdMobAds(fake({ showRewardVideoAd: no('REWARDED_AD_CANCELLED') }).plugin, 'android', 'real', box()).show(), 'closed');
  assert.equal(await new AdMobAds(fake({ prepareRewardVideoAd: no('3') }).plugin, 'android', 'real', box()).show(), 'failed');
  assert.equal(await new AdMobAds(fake({ requestConsentInfo: no() }).plugin, 'android', 'real', box()).show(), 'failed');
  assert.equal(await new AdMobAds(fake({ prepareRewardVideoAd: () => new Promise(() => { }) }).plugin, 'android', 'real', box(), 0.02).show(), 'failed');
});
test('real ads: no ad is asked for without consent, and Settings offers the choice where the law wants it', async () => {
  const must = { status: 'REQUIRED', isConsentFormAvailable: true, canRequestAds: false, privacyOptionsRequirementStatus: 'REQUIRED' };
  const f = fake({ requestConsentInfo: async () => must, showConsentForm: async () => must }), ads = new AdMobAds(f.plugin, 'android', 'real', box());
  assert.equal(ads.canChange, false); assert.equal(await ads.show(), 'failed'); assert.ok(!f.log.some(l => l.startsWith('load') || l === 'start'));
  assert.equal(ads.canChange, true); assert.equal(await ads.changeChoice(), true); assert.ok(f.log.includes('options'));
});
test('real ads: the app files carry the same numbers', () => {
  const read = (f: string) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.ok(read('android/app/src/main/res/values/ads.xml').includes(`>${AD_NUMBERS.android.app}<`));
  assert.ok(read('android/app/src/preview/res/values/ads.xml').includes(`>${SAMPLE_ADS.android.app}<`));
  const plist = read('ios/App/App/Info.plist');
  assert.match(plist, new RegExp(`GADApplicationIdentifier</key>\\s*<string>${AD_NUMBERS.ios.app}</string>`)); assert.match(plist, /NSUserTrackingUsageDescription/); assert.match(plist, /cstr6suwn9\.skadnetwork/);
});

test('the Android app always asks for the advertising ID, and the build checks it', () => {
  // Without it Google Play refuses the update and the ads earn less (owner's rule, 2026-12-26).
  const id = 'com.google.android.gms.permission.AD_ID';
  const manifest = fs.readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.ok(manifest.includes(`<uses-permission android:name="${id}" />`));
  assert.ok(fs.readFileSync(new URL('../../.github/workflows/test-release.yml', import.meta.url), 'utf8').includes(id));
});
