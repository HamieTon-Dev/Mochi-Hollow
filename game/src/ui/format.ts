// The ONE number format for every screen (owner rule, 2026-12-18):
//   0 – 999            plain           "742"
//   1,000 – 999T       short scale     "1.00K" "10.5K" "100K" "1.00M" "999M" "1.00B" "999T"
//   1e15 and above     scientific      "1.00e15" "4.56e27"
// Values are cut to 3 significant digits (rounded DOWN) so the display never
// shows more than the player has, and a unit never reads "1000K".
import { dateLocale, tr } from '../core/i18n.ts';

const UNITS = ['', 'K', 'M', 'B', 'T'] as const;
export const SCI_FROM = 1e15;

/** n >= 1000: unit index and 3 significant digits, rounded DOWN (exact integer division, no epsilon). */
function shortScale(n: number): string {
  let e = Math.floor(Math.log10(n) / 3);
  for (;;) {
    const v = n / Math.pow(1000, e);
    if (v < 1) { e--; continue; }                    // float edge in log10
    const d = v >= 100 ? 0 : v >= 10 ? 1 : 2;
    const cut = Math.floor(n / Math.pow(10, 3 * e - d)) / Math.pow(10, d);
    if (cut >= 1000) { e++; continue; }
    return cut.toFixed(d) + UNITS[e];
  }
}

export function num(n: number): string {
  if (Number.isNaN(n)) return '0';
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '-∞';
  if (n < 0) return '-' + num(-n);
  if (n < 10 && n % 1 !== 0) return n.toFixed(2).replace(/\.?0+$/, '');
  if (n < 1000) return Math.floor(n).toString();
  if (n >= SCI_FROM) {
    let e = Math.floor(Math.log10(n));
    let m = n / Math.pow(10, e);
    if (m >= 10) { m /= 10; e++; }
    if (m < 1) { m *= 10; e--; }
    return `${(Math.floor(m * 100) / 100).toFixed(2)}e${e}`;
  }
  return shortScale(n);
}

/** Coins, Crystals and any per-second / per-hour rate. */
export const coins = num;

export function duration(sec: number): string {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return tr`${sec}s`;
  if (sec < 3600) return tr`${Math.floor(sec / 60)}m ${sec % 60}s`;
  if (sec < 86400) return tr`${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m`;
  if (sec < 86400 * 1000) return tr`${Math.floor(sec / 86400)}d ${Math.floor((sec % 86400) / 3600)}h`;
  return tr`${num(Math.floor(sec / 86400))}d`;
}

/** The coin, as a letter of our icon font (tools/make_icon_font.py). Works in any label. */
export const COIN = '\uE000';
/** The smiling coin of the Mochi Push sign: coins to drop, never money (owner, 2026-12-21). */
export const PUSH_COIN = '\uE001';
/** Every coin price and coin amount without the word "coins" goes through here (owner rule, 2026-12-18). */
export const withCoin = (n: number): string => `${coins(n)} ${COIN}`;

/** Clock text for an hour 0..24, in the player's own 12 or 24 hour style. */
export function clockText(hour: number, locale?: string): string {
  const min = Math.floor(hour * 60 + 1e-6) % 1440;
  return new Intl.DateTimeFormat(locale ?? dateLocale(), { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, Math.floor(min / 60), min % 60)).replace(/\s/g, ' ');
}
/** Hours, minutes and seconds: 7:59:59. */
export const timer = (sec: number): string => { const n = Math.max(0, Math.ceil(sec)), two = (x: number) => String(x).padStart(2, '0'); return `${Math.floor(n / 3600)}:${two(Math.floor(n / 60) % 60)}:${two(n % 60)}`; };
/** One rounded unit for very small labels: 3d, 7h, 12m, 45s. */
export const shortTime = (sec: number): string => { const n = Math.max(0, Math.ceil(sec)); return n >= 86400 ? tr`${Math.floor(n / 86400)}d` : n >= 3600 ? tr`${Math.floor(n / 3600)}h` : n >= 60 ? tr`${Math.floor(n / 60)}m` : tr`${n}s`; };
