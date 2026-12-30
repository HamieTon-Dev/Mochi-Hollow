// The iPhone side of the cloud save: one value in the player's iCloud (ios/App/App/AppleCloudPlugin.swift). Engine-free.
// iCloud keeps whichever device wrote last and tells nobody. So every value carries how many saves each device has written.
// A device that reads a value without its own last save in it knows that save was lost: a conflict, and the game asks
// the player instead of dropping progress (cloudSync.ts).
import type { CloudDrive } from './cloudSync.ts';
import type { Storage } from './save.ts';

/** What the plugin answers. `kept` is false when this build may not use iCloud. */
export interface AppleCloud {
  status(): Promise<{ state: 'in' | 'off'; player?: string }>;
  read(): Promise<{ data: string }>;
  write(o: { data: string }): Promise<{ kept: boolean; size?: number }>;
  addListener?(event: 'changed', fn: (e: { reason?: string }) => void): unknown;
}
/** Saves written, by device. A device that writes on top of a value keeps everybody's numbers and raises its own. */
type Count = Record<string, number>;
type Packet = { w: 1; c: Count; d: string };
/** `n`: saves this device has written. `settled`: up to which of them a loss was already reported. `seen`: the count last read. */
type Mine = { id: string; n: number; settled: number; seen: Count };
const KEY = 'mh_icloud_v1';
const isCount = (c: unknown): c is Count => !!c && typeof c === 'object' && !Array.isArray(c) && Object.values(c as object).every(n => typeof n === 'number');

export function appleDrive(native: AppleCloud, store: Storage, newId: () => string = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`): CloudDrive {
  const me = (): Mine => {
    try {
      const m = JSON.parse(store.get(KEY) ?? '') as Mine;
      if (typeof m.id === 'string' && m.id && Number.isInteger(m.n) && Number.isInteger(m.settled) && isCount(m.seen)) return { id: m.id, n: m.n, settled: m.settled, seen: m.seen };
    } catch { /* first time */ }
    const m: Mine = { id: newId(), n: 0, settled: 0, seen: {} }; store.set(KEY, JSON.stringify(m)); return m;
  };
  const keep = (m: Mine): void => store.set(KEY, JSON.stringify(m));
  const status = async (): Promise<{ state: 'off' | 'in'; player?: string }> => { const s = await native.status(); return s.state === 'in' ? { state: 'in', player: s.player ?? 'icloud' } : { state: 'off' }; };
  return {
    kind: 'apple',
    status, signIn: status,   // iCloud has no sign-in of its own: the player signs in to the device
    async load() {
      const { data } = await native.read();
      if (!data) return { data: '', conflict: false };
      let p: Partial<Packet> | null = null; try { p = JSON.parse(data) as Partial<Packet>; } catch { /* damaged */ }
      if (!p || typeof p !== 'object') return { data: '', conflict: false };                 // damaged: a good save may replace it
      if (typeof p.w === 'number' && p.w > 1) return { data: '{"v":2}', conflict: false };   // written by a later version: hands off
      if (p.w !== 1 || typeof p.d !== 'string' || !isCount(p.c)) return { data: '', conflict: false };
      // Is this device's last save part of what iCloud holds now? Asked once for each lost save.
      const m = me(), conflict = (p.c[m.id] ?? 0) < m.n && m.n > m.settled;
      keep({ ...m, seen: p.c, settled: conflict ? m.n : m.settled });
      return { data: p.d, conflict };
    },
    async store(data) {
      const m = me(), n = m.n + 1, c: Count = { ...m.seen, [m.id]: n };
      const packet: Packet = { w: 1, c, d: data };
      if (!(await native.write({ data: JSON.stringify(packet) })).kept) throw new Error('iCloud did not take the save');
      keep({ ...m, n, seen: c });
      return { conflict: false };
    },
    watch(changed) { void native.addListener?.('changed', () => changed()); },
  };
}
