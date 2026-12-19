// Which way the phone may be held. The app shell does the turning; a browser window simply follows its own shape.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { loadSettings, saveSettings, type Turn } from './settings.ts';

const shell = registerPlugin<{ set(o: { turn: Turn }): Promise<void> }>('ScreenTurn');
const ORDER: Turn[] = ['upright', 'auto', 'sideways'], NAMES: Record<Turn, string> = { upright: 'Upright', auto: 'Turns with the phone', sideways: 'Sideways' };
export const canTurn = (): boolean => Capacitor.isNativePlatform() || import.meta.env.DEV;
export const turnLabel = (): string => `Screen: ${NAMES[loadSettings().turn]}`;
export function applyTurn(): void { if (Capacitor.isNativePlatform()) void shell.set({ turn: loadSettings().turn }).catch(() => { /* an older shell: stays as it is */ }); }
export function nextTurn(): void { const s = loadSettings(); s.turn = ORDER[(ORDER.indexOf(s.turn) + 1) % ORDER.length]; saveSettings(s); applyTurn(); }
