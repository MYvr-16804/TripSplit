import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equalSplit, computeBalances, settle, validateExpense, isActiveAt } from '../server/logic.js';

const trip = (members, expenses, payments = []) => ({ members, expenses, payments });
const m = (id, joinedAt = '2026-01-01T00:00', leftAt = null) => ({ id, name: id, joinedAt, leftAt });

test('equal split always adds up exactly', () => {
  for (const [amt, n] of [[1000, 3], [1, 3], [99999, 7], [10, 4]]) {
    const ids = Array.from({ length: n }, (_, i) => 'p' + i);
    const s = equalSplit(amt, ids);
    assert.equal(Object.values(s).reduce((a, b) => a + b, 0), amt);
    const vals = Object.values(s);
    assert.ok(Math.max(...vals) - Math.min(...vals) <= 1);
  }
});

test('payer in the split is not owed their own share', () => {
  const t = trip([m('a'), m('b')], [{ amount: 1000, paidBy: 'a', participants: ['a', 'b'], splitType: 'equal', at: '2026-01-02T10:00' }]);
  const b = computeBalances(t);
  assert.deepEqual(b.map((x) => x.net), [500, -500]);
  assert.deepEqual(settle(b), [{ from: 'b', to: 'a', amount: 500 }]);
});

test('circular debts are simplified away', () => {
  const t = trip([m('a'), m('b'), m('c')], [
    { amount: 100, paidBy: 'a', participants: ['b'], splitType: 'equal', at: '2026-01-02T10:00' },
    { amount: 100, paidBy: 'b', participants: ['c'], splitType: 'equal', at: '2026-01-02T10:00' },
    { amount: 100, paidBy: 'c', participants: ['a'], splitType: 'equal', at: '2026-01-02T10:00' },
  ]);
  assert.deepEqual(settle(computeBalances(t)), []);
});

test('late joiner / early leaver eligibility', () => {
  const late = m('n', '2026-01-04T09:00');
  const early = m('k', '2026-01-01T00:00', '2026-01-03T12:00');
  assert.equal(isActiveAt(late, '2026-01-02T20:00'), false);
  assert.equal(isActiveAt(late, '2026-01-04T14:00'), true);
  assert.equal(isActiveAt(early, '2026-01-03T13:00'), false);
  const t = trip([m('a'), late], []);
  const e = { title: 'Dinner', amount: 2400, category: 'food', at: '2026-01-02T20:00', paidBy: 'a', participants: ['a', 'n'], splitType: 'equal' };
  assert.match(validateExpense(t, e, { isAdmin: false }), /not on the trip/);
  assert.equal(validateExpense(t, e, { isAdmin: true }), null);
});

test('exact split must match total', () => {
  const t = trip([m('a'), m('b')], []);
  const e = { title: 'x', amount: 1000, category: 'food', at: '2026-01-02T20:00', paidBy: 'a', participants: ['a', 'b'], splitType: 'exact', exact: { a: 300, b: 600 } };
  assert.match(validateExpense(t, e, { isAdmin: false }), /add up/);
  e.exact.b = 700;
  assert.equal(validateExpense(t, e, { isAdmin: false }), null);
});

test('settlement uses at most n-1 transfers and zeroes all balances', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const t = trip(ids.map((i) => m(i)), [
    { amount: 12345, paidBy: 'a', participants: ids, splitType: 'equal', at: '2026-01-02T10:00' },
    { amount: 777, paidBy: 'c', participants: ['b', 'd'], splitType: 'equal', at: '2026-01-02T10:00' },
    { amount: 5000, paidBy: 'e', participants: ['a', 'e'], splitType: 'equal', at: '2026-01-02T10:00' },
  ]);
  const bal = computeBalances(t);
  const tr = settle(bal);
  assert.ok(tr.length <= ids.length - 1);
  const net = Object.fromEntries(bal.map((b) => [b.memberId, b.net]));
  for (const x of tr) { net[x.from] += x.amount; net[x.to] -= x.amount; }
  assert.ok(Object.values(net).every((v) => v === 0));
});
