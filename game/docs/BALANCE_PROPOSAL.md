# Mochi Hollow: Phase 4 balance proposal

**Status: proposal E with the 2× rarity curve APPROVED by the owner and applied on 2026-12-18.**
**The egg price of E (+20% per Mochi) was replaced on 2026-12-19 at the owner's request: see section 21 of `DEVELOPMENT_TRACKER.md`.**
"Today" below means the Phase 3 values that E replaced.

Check on the live values (`tools/sim.ts`, 15 seeds): next biome 12.2 d active / 16.1 d casual / 20.0 d offline;
level 10 in 9.3 h; 42 Mochi after day 1 (target 15–40, just over); longest active wait 32 h; no simulator flags.

Every number comes from bots that play the real rules
(`tools/balance.ts`, 8 luck seeds × 3 player types × 30 days per scenario; full table in `docs/balance_report.md`).

## Pacing targets (proposed, please confirm)
| Target | Range |
|---|---|
| Mochi after day 1 (active) | 15–40 |
| Biome level 10, active | 8–30 h |
| Next biome (Petal Creek), active / casual / offline | 8–14 d / 12–21 d / 14–30 d |
| Longest wait between purchases while playing | ≤ 24 h |
| Coins spent by month 1 | ≥ 50% (no useless pile) |

## Recommendation: **E**
| Setting | Today | Proposed |
|---|---:|---:|
| Egg price growth per Mochi in the biome | +10% | **+20%** |
| Station upgrade cost growth per level | +60% | **+90%** (Wishing Well +95%) |
| Hatchery, homes, luck, levels, rarity | unchanged | unchanged |

| Result | Today | E |
|---|---:|---:|
| Mochi after day 1 | 94 | 40 |
| Level 10 (active) | 4.6 h | 12.3 h |
| Next biome: active / casual / offline | 6.1 / 4.5 / 10.2 d | 13.1 / 17.2 / 19.5 d |
| Unlucky active player (90th pct) | 6.5 d | 20.6 d |
| Longest wait while playing | 3.2 d | 34 h (target 24 h: missed) |
| Coins spent by month 1 | 46% | 74% |
| Best rarity: week 1 / month 1 | Celestial / Encrypted | Voltaic / Abyssal |
| Targets met | 0 of 7 | 6 of 7 |

Alternative **F** (eggs +22%, upgrades +80%, hatchery +70%) gets the active player to the next biome
a day sooner (12.1 d) but with a ~2-day longest wait.

## Owner decisions
Decided: 2 (keep 2×). Still open: 1 (confirm targets), 3 (long wait). Decision 4 (pity rule): approved, see the end.

1. **Pacing targets**: are the ranges above right?
2. **Rarity income curve** (production per tier):
   - 1.8× per tier: top tier ≈ 640×
   - **2× (today)**: top tier ≈ 2,048×
   - 2.2× per tier: ≈ 5,800×; rare Mochi dominate income
3. **Longest wait** (~1.5 days once in month 1): accept it, or give players something to do then (e.g. free egg drops, a mini-goal)?
   Adding a new feature needs your approval.
4. **Unlucky players**: about 1 in 10 active players reach the next biome after ~3 weeks. Add a pity rule (a guaranteed Rare or better after N commons)? This would also be a new feature.

## Pity rule (APPROVED by the owner 2026-12-18)
- Rare or better is guaranteed by the 8th egg without one; Legendary or better by the 30th (from hatchery level 3, when Legendary unlocks).
- Hatching within 15 minutes of an egg being ready counts double. This is what favours active players.
- Counters are per biome and saved (save v4). The Hatchery shows the real odds of the next egg.
- Finishing an egg with Crystals also makes it ready for a quick hatch. Revisit before any real-money Crystal sales.

24 luck seeds per row, on top of proposal E (median days to the next biome):

| Rule | Active | Unlucky active | Casual | Offline | Level 10 active | Longest active wait |
|---|---:|---:|---:|---:|---:|---:|
| None | 13.1 | 20.6 | 16.2 | 20.0 | 9.7 h | 32 h |
| Rare by 15 | 13.7 | 20.6 | 16.2 | 19.5 | 9.5 h | 34 h |
| Rare 8, Legendary 40 | 14.0 | 16.1 | 14.0 | 19.5 | 8.0 h | 33 h |
| Rare 8, Legendary 40, quick x2 | 10.1 | 14.5 | 14.0 | 19.5 | 5.5 h | 46 h |
| **Rare 8, Legendary 30, quick x2 (in game)** | **8.1** | **14.0** | **14.0** | **19.5** | **5.3 h** | **47 h** |
| Rare 6, Legendary 24, quick x2 | 7.1 | 10.5 | 13.4 | 17.5 | 4.7 h | 46 h |
| Rare 8, Legendary 30, quick x3 | 7.2 | 11.0 | 14.0 | 19.5 | 4.6 h | 48 h |
| Rare 6, Legendary 20, quick x3 | 4.0 | 7.0 | 12.2 | 18.5 | 3.8 h | 42 h |
