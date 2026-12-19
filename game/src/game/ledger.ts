// Currency ledger. Every balance change goes through here: no NaN/Infinity,
// no negative balances, and one-time grants are idempotent by transaction ID.
// (D10: values are JS numbers today; swap the Amount type for a big-number
// library here when the simulator shows balances near 1e15.)
export type Currency = 'coins' | 'crystals';
export type Wallet = { coins: number; crystals: number };
export type LedgerState = { wallet: Wallet; applied: string[]; lifetime: Wallet; spent: Wallet };

const MAX_APPLIED = 200;
const valid = (n: number) => Number.isFinite(n) && n >= 0;

export function newLedger(coins = 0, crystals = 0): LedgerState {
  return { wallet: { coins, crystals }, applied: [], lifetime: { coins, crystals }, spent: { coins: 0, crystals: 0 } };
}

export function canAfford(l: LedgerState, c: Currency, amount: number): boolean {
  return valid(amount) && l.wallet[c] >= amount;
}

/** Add currency. With `txnId`, a repeat call is a no-op (duplicate reward protection). */
export function credit(l: LedgerState, c: Currency, amount: number, txnId?: string): boolean {
  if (!valid(amount)) return false;
  if (txnId) {
    if (l.applied.includes(txnId)) return false;
    l.applied.push(txnId);
    if (l.applied.length > MAX_APPLIED) l.applied.splice(0, l.applied.length - MAX_APPLIED);
  }
  l.wallet[c] += amount; l.lifetime[c] += amount;
  return true;
}

/** Remove currency if affordable; never leaves a negative balance. */
export function debit(l: LedgerState, c: Currency, amount: number): boolean {
  if (!canAfford(l, c, amount)) return false;
  l.wallet[c] = Math.max(0, l.wallet[c] - amount); l.spent[c] += amount;
  return true;
}
