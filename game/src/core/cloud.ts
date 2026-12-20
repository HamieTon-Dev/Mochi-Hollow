// The cloud account of this device: Google Play Games saved games (CloudSavePlugin.java). Nothing anywhere else yet.
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { CloudDrive } from '../game/cloudSync.ts';

type Plugin = { status: CloudDrive['status']; signIn: CloudDrive['signIn']; load: CloudDrive['load']; store(o: { data: string; title: string }): Promise<{ conflict: boolean }> };
export function deviceDrive(): CloudDrive | null {
  if (Capacitor.getPlatform() !== 'android') return null;
  const play = registerPlugin<Plugin>('CloudSave');
  return { status: () => play.status(), signIn: () => play.signIn(), load: () => play.load(), store: data => play.store({ data, title: 'Mochi Hollow' }) };
}
