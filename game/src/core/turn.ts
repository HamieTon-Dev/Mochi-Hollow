// Which way the phone may be held. The app shell does the turning; a browser window simply follows its own shape.
import { tr } from './i18n.ts';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { loadSettings, saveSettings, type Turn } from './settings.ts';

const shell = registerPlugin<{ set(o: { turn: Turn }): Promise<{ pc?: boolean }> }>('ScreenTurn');
const ORDER: Turn[] = ['upright', 'auto', 'sideways'], NAMES: Record<Turn, string> = { upright: tr('Upright'), auto: tr('Turns with the phone'), sideways: tr('Sideways') };
let pc = false;   // Google Play Games on PC: the window is always sideways, so there is nothing to choose
export const canTurn = (): boolean => !pc && ( Capacitor.isNativePlatform() || import.meta.env.DEV);
export const turnLabel = (): string => tr`Screen: ${NAMES[loadSettings().turn]}`;
export function applyTurn(): void { if (Capacitor.isNativePlatform()) void shell.set({ turn: loadSettings().turn }).then(r => { pc = r?.pc === true; }).catch(() => { /* an older shell: stays as it is */ }); }
export function nextTurn(): void { const s = loadSettings(); s.turn = ORDER[(ORDER.indexOf(s.turn) + 1) % ORDER.length]; saveSettings(s); applyTurn(); }
