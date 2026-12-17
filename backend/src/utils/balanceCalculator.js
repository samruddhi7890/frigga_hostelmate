// Compute net balances for a group from its shared expenses and settlements.
//
// Convention:
//   net[u] > 0  → u is owed money (others owe u)
//   net[u] < 0  → u owes money
//
// Logic:
//   For each shared expense:
//     - paidBy gets +amount (they fronted the money)
//     - each participant gets -share (their portion of the cost)
//   For each settlement (from → to):
//     - from gets +amount (they paid back, reducing their debt)
//     - to   gets -amount (they received, reducing what they're owed)
function calculateBalances(expenses, settlements) {
  const net = {};

  const ensure = (id) => {
    const key = String(id);
    if (net[key] === undefined) net[key] = 0;
    return key;
  };

  for (const exp of expenses) {
    const payer = ensure(exp.paidBy);
    net[payer] += exp.amount;

    for (const p of exp.participants) {
      const u = ensure(p.user);
      net[u] -= p.share;
    }
  }

  for (const s of settlements) {
    const from = ensure(s.from);
    const to = ensure(s.to);
    net[from] += s.amount;
    net[to] -= s.amount;
  }

  // Round to paise to kill float drift, drop zero entries
  const rounded = {};
  for (const [k, v] of Object.entries(net)) {
    const r = Math.round(v * 100) / 100;
    if (r !== 0) rounded[k] = r;
  }
  return rounded;
}

// Optional: suggest minimum settlements to zero everyone out (greedy).
function simplifyDebts(balances) {
  const debtors = [];
  const creditors = [];

  for (const [user, amt] of Object.entries(balances)) {
    if (amt < 0) debtors.push({ user, amount: -amt });
    else if (amt > 0) creditors.push({ user, amount: amt });
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const suggestions = [];
  let i = 0, j = 0;

  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const pay = Math.min(d.amount, c.amount);

    if (pay > 0.009) {
      suggestions.push({
        from: d.user,
        to: c.user,
        amount: Math.round(pay * 100) / 100,
      });
    }

    d.amount -= pay;
    c.amount -= pay;

    if (d.amount < 0.01) i++;
    if (c.amount < 0.01) j++;
  }

  return suggestions;
}

module.exports = { calculateBalances, simplifyDebts };