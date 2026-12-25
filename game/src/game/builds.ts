// Everything that can be built or upgraded in a biome, for the building button. Engine-free.
import { tr } from '../core/i18n.ts';
import { HATCHERY } from '../data/economy.ts';
import { visualStage, biomeLevel, buildPlan, hatcheryUpgradeCost, hatcheryUpgradeSec, sale, stationUpgradeCost, stationUpgradeSec, upgradeHatchery, upgradeStation, type GameState, type Result, type Timer } from './economy.ts';
import { workstationDef } from '../data/workstations.ts';

export type Build = { /** null = the hatchery. */ plot: string | null; name: string; art: string; level: number; cost: number; sec: number; timer: Timer | null };
/** Works in progress first, then the cheapest. Finished and still locked buildings are left out. */
export function buildList(s: GameState, biome: string): Build[] {
  const b = s.biomes[biome], lv = biomeLevel(s, biome).level, h = b.hatchery, list: Build[] = [];
  if (h.timer || h.level < HATCHERY.maxLevel) list.push({ plot: null, name: tr('Hatchery'), art: 'px_incubator', level: h.level, cost: sale(s, hatcheryUpgradeCost(h.level, biome)), sec: buildPlan(s, biome, hatcheryUpgradeSec(h.level, biome)).sec, timer: h.timer });
  for (const st of Object.values(b.stations)) {
    const d = workstationDef(st.type);
    if (!st.timer && (st.level >= d.maxLevel || lv < d.unlock.biomeLevel)) continue;
    const sec = stationUpgradeSec(d, st.level);
    list.push({ plot: st.plot, name: d.name, art: visualStage(d, Math.max(1, st.level)).texture, level: st.level, cost: sale(s, stationUpgradeCost(d, st.level)), sec: sec > 0 ? buildPlan(s, biome, sec).sec : 0, timer: st.timer });
  }
  return list.sort((x, y) => Number(!!y.timer) - Number(!!x.timer) || (x.timer && y.timer ? x.timer.endsAt - y.timer.endsAt : x.cost - y.cost));
}
export const canPay = (s: GameState, x: Build): boolean => !x.timer && s.ledger.wallet.coins >= x.cost;
export const startBuild = (s: GameState, biome: string, plot: string | null): Result => plot === null ? upgradeHatchery(s, biome) : upgradeStation(s, biome, plot);
