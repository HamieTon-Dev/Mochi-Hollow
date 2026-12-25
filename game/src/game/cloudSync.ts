// Keeps one save in the player's cloud account and decides what happens when two devices differ. Engine-free.
// Rule: a save is never merged with another (that could double coins). Progress made on one device only moves
// by itself; progress made on two devices apart is the player's choice. Only real-money purchases are kept from both.
import { packSave, unpackSave, type Storage } from './save.ts';
import { grantPurchase } from './purchases.ts';
import type { GameState } from './economy.ts';

export interface CloudDrive {
  /** off: not set up here. out: not signed in. */
  status(): Promise<{ state: 'off' | 'out' | 'in'; player?: string }>;
  signIn(): Promise<{ state: 'off' | 'out' | 'in'; player?: string }>;
  /** `conflict`: something this device wrote lost against another device's save. */
  load(): Promise<{ data: string; conflict: boolean }>;
  store(data: string): Promise<{ conflict: boolean }>;
  /** Whose cloud it is, for the words the player reads. Google Play when it does not say. */
  kind?: 'apple' | 'google';
  /** The cloud brought something by itself (iCloud does): look again. */
  watch?(changed: () => void): void;
}
export interface CloudHost {
  state(): GameState;
  wall(): number;
  /** Play on with this save. */
  adopt(s: GameState): void;
  /** Purchases from another device were added to the save in play. */
  commit(): void;
}
export type Paid = { id: string; token: string; quantity: number };
type Envelope = { v: 1; id: string; past: string[]; savedAt: number; paid: Paid[]; save: string };
/** What this device knows: the cloud save it continues (`base`), older ones (`past`), and how the game looked then (`mark`). */
type Meta = { player: string; base: string | null; past: string[]; mark: string; apart: boolean };

const META = 'mh_cloud_v1', PAID = 'mh_paid_v1', BEFORE = 'mh_save_before_cloud', PAST = 40, PATIENCE = 30_000;

/** Changes when the player does something, not when time passes. */
export const playMark = (s: GameState): string => JSON.stringify([s.createdAt, s.stats.eggsHatched, s.stats.upgrades, s.ledger.spent, s.caps.turns, s.vend.buys, s.claw.plays, s.claw.bought, s.claw.play?.left ?? 0, s.push.dropped, s.push.plays, s.kitchen.earned, s.goals.gift.count, s.goals.awards.length,
  s.store.done.length, s.winter.gift, s.fruit, s.goals.decor, s.isle.hearts, s.isle.step, Object.values(s.lands).map(l => l.step + l.pop + l.plays), Object.values(s.journeys).map(j => j.trip?.startedAt ?? 0)]);
/** Nothing worth asking about: no egg hatched, nothing bought. */
export const isFresh = (s: GameState): boolean => s.stats.eggsHatched === 0 && s.store.done.length === 0;

function envelope(text: string): Envelope | null {
  try {
    const e = JSON.parse(text) as Envelope;
    return e?.v === 1 && typeof e.id === 'string' && typeof e.save === 'string' && Array.isArray(e.past) && Array.isArray(e.paid) ? e : null;
  } catch { return null; }
}
const patient = <T>(p: Promise<T>): Promise<T> => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('No answer')), PATIENCE); p.then(ok, no).finally(() => clearTimeout(t)); });

export type CloudState = 'off' | 'out' | 'ok' | 'failed' | 'newer' | 'ask';
export class CloudSync {
  state: CloudState = 'off';
  /** Wall time of the last save that reached the cloud from here. */
  savedAt: number | null = null;
  /** Two saves with progress of their own: the player picks one. */
  choice: { cloud: GameState; savedAt: number } | null = null;
  private asked: Envelope | null = null;
  private busy = false;
  private drive: CloudDrive; private store: Storage; private host: CloudHost; private newId: () => string;
  get kind(): 'apple' | 'google' { return this.drive.kind ?? 'google'; }
  /** What the player calls this cloud. */
  get name(): string { return this.kind === 'apple' ? 'iCloud' : 'Google Play'; }
  constructor(drive: CloudDrive, store: Storage, host: CloudHost, newId: () => string = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`) {
    this.drive = drive; this.store = store; this.host = host; this.newId = newId;
  }

  async signIn(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try { this.state = (await this.drive.signIn()).state === 'in' ? 'ok' : 'out'; } catch { this.state = 'out'; } finally { this.busy = false; }
    if (this.state === 'ok') await this.sync();
  }

  /** Look at the cloud save, then load it, write over it or ask. Safe to call at any time. */
  async sync(): Promise<CloudState> {
    if (this.busy || this.choice) return this.state;
    this.busy = true;
    try { this.state = await this.run(); } catch { this.state = 'failed'; } finally { this.busy = false; }
    return this.state;
  }

  private async run(): Promise<CloudState> {
    const who = await patient(this.drive.status());
    if (who.state !== 'in') return who.state;
    const meta = this.meta(who.player ?? ''), { data, conflict } = await patient(this.drive.load());
    if (conflict) { meta.apart = true; this.keep(meta); }
    const env = data ? envelope(data) : null;
    if (!env) {
      if (data && !this.ours(data)) return 'newer';
      // A game nobody has played yet is no save. On a new phone it could also get ahead of the real one that iCloud has not brought yet.
      return !data && isFresh(this.host.state()) ? 'ok' : this.push(meta, null);
    }
    const cloud = unpackSave(env.save);
    if (cloud === 'newer') return 'newer';
    const s = this.host.state();
    if (!cloud || meta.past.includes(env.id)) {
      // iCloud counts every save a device writes (appleDrive.ts). One that holds nothing new would only make this device's
      // next real save look like a clash to the others, so it is left out: the cloud already has all the player did.
      if (cloud && this.kind === 'apple' && env.id === meta.base && !meta.apart && playMark(s) === meta.mark) { this.savedAt = this.host.wall(); return 'ok'; }
      return this.push(meta, env);
    }
    if (isFresh(cloud) && !isFresh(s)) return this.push(meta, env);
    // An untouched game has nothing to lose: the cloud's save simply comes in.
    const played = !isFresh(s) && (meta.base === null || meta.apart || playMark(s) !== meta.mark);
    if (played) { this.asked = env; this.choice = { cloud, savedAt: env.savedAt }; return 'ask'; }
    this.take(meta, env, cloud);
    return 'ok';
  }
  /** Text that is damaged may be replaced; a later format may not. */
  private ours(data: string): boolean { try { return !((JSON.parse(data) as { v?: number }).v! > 1); } catch { return true; } }

  /** The player's answer. The other save is replaced; purchases from both stay. */
  async choose(which: 'here' | 'cloud'): Promise<CloudState> {
    const env = this.asked, choice = this.choice;
    if (!env || !choice || this.busy) return this.state;
    this.busy = true;
    try {
      const who = await patient(this.drive.status()), meta = this.meta(who.player ?? '');
      if (which === 'cloud') { this.take(meta, env, choice.cloud); this.state = 'ok'; }
      else {
        // From now on this device continues that save, so a failed write is simply tried again.
        meta.past = [...new Set([...env.past, ...meta.past, env.id])].slice(-PAST); meta.base = env.id; meta.mark = ''; this.keep(meta);
        this.state = await this.push(meta, env);
      }
      this.choice = null; this.asked = null;
    } catch { this.choice = null; this.asked = null; this.state = 'failed'; } finally { this.busy = false; }
    return this.state;
  }

  private take(meta: Meta, env: Envelope, cloud: GameState): void {
    this.store.set(BEFORE, packSave(this.host.state(), this.host.wall()));   // the replaced save stays on the device
    for (const p of this.paid(env.paid)) grantPurchase(cloud, p.id, p.token, p.quantity);
    this.host.adopt(cloud);
    this.keep({ ...meta, base: env.id, past: [...env.past, env.id].slice(-PAST), mark: playMark(this.host.state()), apart: false });
    this.savedAt = env.savedAt;
  }

  private async push(meta: Meta, over: Envelope | null): Promise<CloudState> {
    const s = this.host.state(), paid = this.paid(over?.paid ?? []);
    let added = false; for (const p of paid) if (grantPurchase(s, p.id, p.token, p.quantity) === 'granted') added = true;
    if (added) this.host.commit();
    const id = this.newId(), past = [...new Set([...meta.past, ...(over ? [over.id] : []), id])].slice(-PAST), savedAt = this.host.wall(), mark = playMark(s);
    const env: Envelope = { v: 1, id, past, savedAt, paid, save: packSave(s, savedAt) };
    if ((await patient(this.drive.store(JSON.stringify(env)))).conflict) { this.keep({ ...meta, apart: true }); return 'failed'; }   // looked at again next time
    this.keep({ ...meta, base: id, past, mark, apart: false });
    this.savedAt = savedAt;
    return 'ok';
  }

  /** Remember a purchase, so it can be handed out again if this device's save is replaced. */
  bought(p: Paid): void { this.paid([p]); }
  private paid(more: Paid[]): Paid[] {
    let list: Paid[] = []; try { const l = JSON.parse(this.store.get(PAID) ?? '[]'); if (Array.isArray(l)) list = l; } catch { /* start again */ }
    const n = list.length;
    for (const p of more) if (p?.token && !list.some(x => x.token === p.token)) list.push({ id: p.id, token: p.token, quantity: p.quantity });
    if (list.length > n) this.store.set(PAID, JSON.stringify(list));
    return list;
  }
  private meta(player: string): Meta {
    try { const m = JSON.parse(this.store.get(META) ?? '') as Meta; if (m.player === player && Array.isArray(m.past)) return m; } catch { /* first time */ }
    return { player, base: null, past: [], mark: '', apart: false };
  }
  private keep(m: Meta): void { this.store.set(META, JSON.stringify(m)); }
}
