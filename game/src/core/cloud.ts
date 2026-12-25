// The cloud account of this device: Google Play Games saved games on Android (CloudSavePlugin.java),
// the player's iCloud on iPhone and iPad (AppleCloudPlugin.swift, game/appleDrive.ts). Nothing in a browser.
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { CloudDrive } from '../game/cloudSync.ts';
import { appleDrive, type AppleCloud } from '../game/appleDrive.ts';
import { browserStorage } from '../game/save.ts';

type Plugin = { status: CloudDrive['status']; signIn: CloudDrive['signIn']; load: CloudDrive['load']; store(o: { data: string; title: string }): Promise<{ conflict: boolean }> };
export function deviceDrive(): CloudDrive | null {
  if (Capacitor.getPlatform() === 'ios') return appleDrive(registerPlugin<AppleCloud>('AppleCloud'), browserStorage);
  if (Capacitor.getPlatform() !== 'android') return null;
  const play = registerPlugin<Plugin>('CloudSave');
  return { status: () => play.status(), signIn: () => play.signIn(), load: () => play.load(), store: data => play.store({ data, title: 'Mochi Hollow' }) };
}
