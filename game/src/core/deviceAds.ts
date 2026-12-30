// Real reward ads (Google AdMob) in the phone apps. The rules, the limits and the pay stay in the game (core/ads.ts, game/economy.ts):
// this file only asks for consent, fetches one video, shows it, and says how it ended. Nothing starts before the first tap on Watch.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { AD_NUMBERS, REAL_ADS, SAMPLE_ADS } from '../data/adNumbers.ts';
import type { AdProvider, AdResult } from './ads.ts';

type Consent = { status: string; isConsentFormAvailable?: boolean; canRequestAds: boolean; privacyOptionsRequirementStatus: string };
type Handle = { remove(): Promise<void> };
/** The part of the AdMob plugin the game uses. */
export interface AdPlugin {
  initialize(o: { maxAdContentRating?: string }): Promise<void>;
  requestConsentInfo(): Promise<Consent>;
  showConsentForm(): Promise<Consent>;
  showPrivacyOptionsForm(): Promise<void>;
  trackingAuthorizationStatus(): Promise<{ status: string }>;
  requestTrackingAuthorization(): Promise<void>;
  prepareRewardVideoAd(o: { adId: string; isTesting?: boolean }): Promise<unknown>;
  showRewardVideoAd(o: { adId: string }): Promise<unknown>;
  addListener(event: string, fn: () => void): Promise<Handle>;
}
export type AdMode = 'real' | 'sample' | 'off';
/** Sample ads wherever testers play, so that nobody working on the game ever watches a paying one. */
export const adMode = (testers: boolean, live: boolean = REAL_ADS): AdMode => testers ? 'sample' : live ? 'real' : 'off';

export const LOAD_SEC = 20;
const late = <T>(p: Promise<T>, sec: number): Promise<T> => {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error('too late')), sec * 1000); })]).finally(() => clearTimeout(t));
};
type Memory = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const CHOICE = 'mh_ad_choice';

export class AdMobAds implements AdProvider {
  private plugin: AdPlugin; private place: 'android' | 'ios'; private mode: 'real' | 'sample'; private memory: Memory | null; private wait: number;
  private started = false;
  constructor(plugin: AdPlugin, place: 'android' | 'ios', mode: 'real' | 'sample', memory: Memory | null, wait = LOAD_SEC) {
    this.plugin = plugin; this.place = place; this.mode = mode; this.memory = memory; this.wait = wait;
  }
  /** True where the law lets players change their answer later: Settings then has a button for it. */
  get canChange(): boolean { try { return this.memory?.getItem(CHOICE) === '1'; } catch { return false; } }
  private note(c: Consent): Consent {
    try { if (c.privacyOptionsRequirementStatus === 'REQUIRED') this.memory?.setItem(CHOICE, '1'); else this.memory?.removeItem(CHOICE); } catch { /* only the button in Settings is missing then */ }
    return c;
  }
  async changeChoice(): Promise<boolean> {
    try { this.note(await late(this.plugin.requestConsentInfo(), this.wait)); await this.plugin.showPrivacyOptionsForm(); return true; } catch { return false; }
  }
  /** Google's consent message where the law asks for one, then Apple's tracking question, then the ad software. False = no ad may be asked for. */
  private async ready(): Promise<boolean> {
    if (this.started) return true;
    try {
      let c = this.note(await late(this.plugin.requestConsentInfo(), this.wait));
      if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = this.note(await this.plugin.showConsentForm());
      if (!c.canRequestAds) return false;
    } catch (e) { if (this.mode === 'real') throw e; /* sample ads need nobody's consent: play on */ }
    if (this.place === 'ios' && (await this.plugin.trackingAuthorizationStatus()).status === 'notDetermined') await this.plugin.requestTrackingAuthorization();
    await late(this.plugin.initialize({ maxAdContentRating: 'General' }), this.wait);
    return this.started = true;
  }
  async show(): Promise<AdResult> {
    const adId = (this.mode === 'real' ? AD_NUMBERS : SAMPLE_ADS)[this.place].reward;
    let gone!: () => void; const dismissed = new Promise<void>(ok => { gone = ok; });
    let ear: Handle | null = null;
    try {
      if (!await this.ready()) return 'failed';
      await late(this.plugin.prepareRewardVideoAd({ adId, isTesting: this.mode === 'sample' }), this.wait);
      ear = await this.plugin.addListener('onRewardedVideoAdDismissed', gone);
      await this.plugin.showRewardVideoAd({ adId });   // answers when the gift is earned, while the ad still covers the game
      await late(dismissed, 120).catch(() => { /* earned is earned, even if the ad never says goodbye */ });
      return 'finished';
    } catch (e) { return (e as { code?: string } | null)?.code === 'REWARDED_AD_CANCELLED' ? 'closed' : 'failed'; }
    finally { void ear?.remove(); }
  }
}

/** The ads of this device; null where there are none: a browser, or a store app while REAL_ADS is off. */
export async function deviceAds(): Promise<AdMobAds | null> {
  const place = Capacitor.getPlatform();
  if (place !== 'android' && place !== 'ios') return null;
  let testers = false;
  try {   // Android: the tester app from GitHub has its own id. iPhone: Apple says whether this copy came from TestFlight.
    testers = place === 'android' ? (await App.getInfo()).id.endsWith('.test') : (await registerPlugin<{ sandbox(): Promise<{ on: boolean }> }>('AppleStore').sandbox()).on;
  } catch { /* unknown: treat it as a store app */ }
  const mode = adMode(testers);
  return mode === 'off' ? null : new AdMobAds(registerPlugin<AdPlugin>('AdMob'), place, mode, globalThis.localStorage ?? null);
}
