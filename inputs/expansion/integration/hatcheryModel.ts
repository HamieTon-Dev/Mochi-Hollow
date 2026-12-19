// Pure demonstration model. Merge its transaction logic into the real game's
// save system instead of creating a second inventory. Every state change must
// be persisted atomically with inventory and pet records in production.
export type Capacity = 2 | 6 | 12;
export type Egg = { id: string; family: string; shellKey: string; resultSpeciesId: string; durationMs: number };
export type Incubation = { egg: Egg; readyAt: number };
export type HatchedPet = { id: string; speciesId: string; sourceEggId: string; stage: 'baby' };
export type Hatchery = {
  capacity: Capacity;
  inventory: Egg[];
  slots: Record<string, Incubation>;
  pets: Record<string, HatchedPet>;
};
export type HatchResult = { state: Hatchery; pet: HatchedPet };
const MAX_SLOTS = 12;
const validTime = (x: number) => Number.isSafeInteger(x) && x >= 0;
export function requiredCapacity(slotId: string): Capacity | null {
  const m = /^nest_(\d{2})$/.exec(slotId);
  if (!m) return null;
  const n = Number(m[1]);
  if (n < 1 || n > MAX_SLOTS) return null;
  return n <= 2 ? 2 : n <= 6 ? 6 : 12;
}
export function slotProgress(state: Hatchery, slotId: string, nowMs: number) {
  if (!validTime(nowMs)) throw new Error('Invalid time');
  const required = requiredCapacity(slotId);
  if (required === null || state.capacity < required) return { status: 'locked' as const, progress: 0, remainingMs: 0 };
  const job = state.slots[slotId];
  if (!job) return { status: 'empty' as const, progress: 0, remainingMs: 0 };
  const remainingMs = Math.max(0, job.readyAt - nowMs);
  return {
    status: remainingMs === 0 ? 'ready' as const : 'incubating' as const,
    remainingMs,
    progress: Math.max(0, Math.min(1, 1 - remainingMs / Math.max(1, job.egg.durationMs)))
  };
}
export function placeEgg(state: Hatchery, slotId: string, eggId: string, nowMs: number): Hatchery {
  if (!validTime(nowMs)) throw new Error('Invalid time');
  if (slotProgress(state, slotId, nowMs).status !== 'empty') throw new Error('Slot is unavailable');
  const egg = state.inventory.find(e => e.id === eggId);
  if (!egg || !egg.resultSpeciesId || !validTime(egg.durationMs) || egg.durationMs < 1 || !validTime(nowMs + egg.durationMs))
    throw new Error('Egg is missing or has an invalid committed result or duration');
  if (Object.values(state.slots).some(job => job.egg.id === eggId) || state.pets['pet_from_' + eggId])
    throw new Error('Egg was previously placed or hatched');
  return {
    ...state,
    inventory: state.inventory.filter(e => e.id !== eggId),
    slots: { ...state.slots, [slotId]: { egg, readyAt: nowMs + egg.durationMs } }
  };
}
export function claimHatch(state: Hatchery, slotId: string, nowMs: number): HatchResult {
  if (slotProgress(state, slotId, nowMs).status !== 'ready') throw new Error('No ready egg');
  const egg = state.slots[slotId].egg;
  const id = 'pet_from_' + egg.id;
  const existing = state.pets[id];
  const pet: HatchedPet = existing ?? { id, speciesId: egg.resultSpeciesId, sourceEggId: egg.id, stage: 'baby' };
  const slots = { ...state.slots };
  delete slots[slotId];
  // Stable reward identity prevents duplicate ownership if a saved transaction is replayed.
  return { state: { ...state, slots, pets: { ...state.pets, [id]: pet } }, pet };
}
export function increaseCapacity(state: Hatchery, capacity: Capacity): Hatchery {
  if (![2,6,12].includes(capacity) || capacity < state.capacity) throw new Error('Invalid capacity change');
  return { ...state, capacity };
}
