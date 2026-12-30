// Development only: a pretend cloud account in this browser. Start with ?cloud to use it, ?cloud=apple for the words of iCloud.
import type { CloudDrive } from '../game/cloudSync.ts';

const KEY = 'mh_test_cloud';
export class TestDrive implements CloudDrive {
  signedIn = true;
  offline = false;
  kind: 'apple' | 'google';
  constructor(kind: 'apple' | 'google' = 'google') { this.kind = kind; }
  async status() { return this.signedIn ? { state: 'in' as const, player: 'test' } : { state: 'out' as const }; }
  signIn() { this.signedIn = true; return this.status(); }
  async load() { if (this.offline) throw new Error('Offline'); return { data: localStorage.getItem(KEY) ?? '', conflict: false }; }
  async store(data: string) { if (this.offline) throw new Error('Offline'); localStorage.setItem(KEY, data); return { conflict: false }; }
}
