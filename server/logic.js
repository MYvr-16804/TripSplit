// Deterministic money logic for TripSplit.
// All amounts are integers in minor units (paise / cents). No floating point money.

export const CATEGORIES = ['stay', 'food', 'transport', 'activities', 'shopping', 'other'];
export const MODES = ['car', 'bus', 'train', 'flight', 'bike', 'walk'];

/** Is a member active (eligible to be charged) at wall-clock time `at` ("YYYY-MM-DDTHH:mm")? */
export function isActiveAt(member, at) {
  if (member.joinedAt && at < member.joinedAt) return false;
  if (member.leftAt && at >= member.leftAt) return false;
  return true;
}

/** Members who are charged by default for an expense at time `at`. */
export function eligibleMembers(trip, at) {
  return trip.members.filter((m) => isActiveAt(m, at));
}

/**
 * Split `amount` equally among `ids`. The remainder (amount % n) is distributed one
 * minor unit at a time to the first participants (in the given order), so the shares
 * always add up exactly to the total.
 */
export function equalSplit(amount, ids) {
  const n = ids.length;
  if (!n) throw new Error('Pick at least one person to split with');
  const base = Math.floor(amount / n);
  let rem = amount - base * n;
  const shares = {};
  for (const id of ids) {
    shares[id] = base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem--;
  }
  return shares;
}

/** Shares (memberId -> minor units) that an expense charges to each participant. */
export function expenseShares(expense) {
  if (expense.splitType === 'exact') {
    const shares = {};
    for (const id of expense.participants) shares[id] = expense.exact[id] || 0;
    return shares;
  }
  return equalSplit(expense.amount, expense.participants);
}

/** Validate an expense against the trip. Returns an error message or null. */
export function validateExpense(trip, e, { isAdmin }) {
  if (!e.title || !String(e.title).trim()) return 'Title is required';
  if (!Number.isInteger(e.amount) || e.amount <= 0) return 'Amount must be greater than zero';
  if (!CATEGORIES.includes(e.category)) return 'Unknown category';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.at)) return 'Date/time is invalid';
  const ids = new Set(trip.members.map((m) => m.id));
  if (!ids.has(e.paidBy)) return 'Payer must be a trip member';
  if (!Array.isArray(e.participants) || e.participants.length === 0) return 'Pick at least one person to split with';
  if (new Set(e.participants).size !== e.participants.length) return 'Duplicate participant';
  for (const p of e.participants) if (!ids.has(p)) return 'Participant is not a trip member';
  if (!isAdmin) {
    const outside = e.participants
      .map((p) => trip.members.find((m) => m.id === p))
      .filter((m) => !isActiveAt(m, e.at));
    if (outside.length)
      return `${outside.map((m) => m.name).join(', ')} ${outside.length > 1 ? 'were' : 'was'} not on the trip at that time. Only the admin can include them.`;
  }
  if (e.splitType === 'exact') {
    let sum = 0;
    for (const p of e.participants) {
      const v = e.exact?.[p];
      if (!Number.isInteger(v) || v < 0) return 'Exact amounts must be zero or more';
      sum += v;
    }
    if (sum !== e.amount) return `Exact amounts add up to ${sum / 100}, but the expense is ${e.amount / 100}`;
  } else if (e.splitType !== 'equal') return 'Unknown split type';
  return null;
}

/**
 * Per-member totals. `asOf` (wall-clock string) optionally limits to expenses/payments up to that time.
 * paid: money the member put in for expenses; consumed: their share of expenses;
 * net = paid - consumed + sentSettlements - receivedSettlements  (positive => is owed money).
 */
export function computeBalances(trip, asOf = null) {
  const rows = {};
  for (const m of trip.members) rows[m.id] = { memberId: m.id, name: m.name, paid: 0, consumed: 0, sent: 0, received: 0, net: 0 };
  for (const e of trip.expenses) {
    if (asOf && e.at > asOf) continue;
    rows[e.paidBy].paid += e.amount;
    const shares = expenseShares(e);
    for (const [id, v] of Object.entries(shares)) rows[id].consumed += v;
  }
  for (const p of trip.payments || []) {
    if (asOf && p.at > asOf) continue;
    rows[p.from].sent += p.amount;
    rows[p.to].received += p.amount;
  }
  for (const r of Object.values(rows)) r.net = r.paid - r.consumed + r.sent - r.received;
  return trip.members.map((m) => rows[m.id]);
}

/**
 * Debt simplification: repeatedly match the largest debtor with the largest creditor.
 * Produces at most (n - 1) transfers and removes circular debts (A->B->C->A collapse to nothing).
 * Ties are broken by member order so the output is deterministic.
 */
export function settle(balances) {
  const order = new Map(balances.map((b, i) => [b.memberId, i]));
  const creditors = balances.filter((b) => b.net > 0).map((b) => ({ id: b.memberId, amt: b.net }));
  const debtors = balances.filter((b) => b.net < 0).map((b) => ({ id: b.memberId, amt: -b.net }));
  const sortFn = (a, b) => b.amt - a.amt || order.get(a.id) - order.get(b.id);
  const transfers = [];
  while (creditors.length && debtors.length) {
    creditors.sort(sortFn);
    debtors.sort(sortFn);
    const c = creditors[0];
    const d = debtors[0];
    const amt = Math.min(c.amt, d.amt);
    transfers.push({ from: d.id, to: c.id, amount: amt });
    c.amt -= amt;
    d.amt -= amt;
    if (!c.amt) creditors.shift();
    if (!d.amt) debtors.shift();
  }
  return transfers;
}

/** End-of-trip analysis. */
export function analyze(trip) {
  const balances = computeBalances(trip);
  const total = trip.expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
  const byDay = {};
  for (const e of trip.expenses) {
    byCategory[e.category] += e.amount;
    const d = e.at.slice(0, 10);
    byDay[d] = (byDay[d] || 0) + e.amount;
  }
  return {
    total,
    balances,
    byCategory: CATEGORIES.map((c) => ({ category: c, amount: byCategory[c] })).filter((x) => x.amount > 0),
    byDay: Object.keys(byDay).sort().map((d) => ({ day: d, amount: byDay[d] })),
    settlement: settle(balances),
  };
}
