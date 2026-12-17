const {
  SavingsGoal,
  Expense,
  Budget,
  SharedExpense,
  Settlement,
  RoommateGroup,
} = require('../models');
const { calculateBalances } = require('../utils/balanceCalculator');

// ---------- Savings goals ----------

// GET /api/savings-goals
async function listGoals(req, res, next) {
  try {
    const goals = await SavingsGoal.find({ user: req.user.id }).sort({ targetDate: 1 });
    const withProgress = goals.map((g) => {
      const saved = round(g.contributions.reduce((s, c) => s + c.amount, 0));
      return {
        ...g.toObject(),
        saved,
        remaining: round(Math.max(g.targetAmount - saved, 0)),
      };
    });
    res.json({ goals: withProgress });
  } catch (err) {
    next(err);
  }
}

// POST /api/savings-goals
async function createGoal(req, res, next) {
  try {
    const { name, targetAmount, targetDate } = req.body;
    if (!name || !targetAmount || !targetDate) {
      return res.status(400).json({ message: 'name, targetAmount and targetDate are required' });
    }
    if (Number(targetAmount) <= 0) {
      return res.status(400).json({ message: 'targetAmount must be positive' });
    }

    const goal = await SavingsGoal.create({
      user: req.user.id,
      name,
      targetAmount: Number(targetAmount),
      targetDate: new Date(targetDate),
    });
    res.status(201).json({ goal });
  } catch (err) {
    next(err);
  }
}

// POST /api/savings-goals/:id/contribute
async function contribute(req, res, next) {
  try {
    const { amount } = req.body;
    if (typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({ message: 'amount must be a positive number' });
    }

    const goal = await SavingsGoal.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $push: { contributions: { amount, date: new Date() } } },
      { new: true }
    );
    if (!goal) return res.status(404).json({ message: 'Goal not found' });
    res.json({ goal });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/savings-goals/:id
async function deleteGoal(req, res, next) {
  try {
    const deleted = await SavingsGoal.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });
    if (!deleted) return res.status(404).json({ message: 'Goal not found' });
    res.json({ message: 'Goal deleted' });
  } catch (err) {
    next(err);
  }
}

// ---------- Dashboard ----------

// GET /api/dashboard
// Aggregates everything the Dashboard page needs in one response.
async function getDashboard(req, res, next) {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // Personal expenses for current month
    const monthExpenses = await Expense.find({
      user: req.user.id,
      date: { $gte: monthStart, $lt: monthEnd },
    });

    const totalMonthly = round(monthExpenses.reduce((s, e) => s + e.amount, 0));
    const byCategory = {};
    for (const e of monthExpenses) {
      byCategory[e.category] = round((byCategory[e.category] || 0) + e.amount);
    }

    // Highest spending category
    let highestCategory = null;
    let highestAmount = 0;
    for (const [cat, amt] of Object.entries(byCategory)) {
      if (amt > highestAmount) {
        highestAmount = amt;
        highestCategory = cat;
      }
    }

    // Budget
    const budget = await Budget.findOne({ user: req.user.id, month: monthKey });
    const budgetInfo = budget
      ? {
          totalLimit: budget.totalLimit,
          remaining: round(budget.totalLimit - totalMonthly),
          overBudget: totalMonthly > budget.totalLimit,
        }
      : null;

    // Shared finances — across all groups the user belongs to
    const groups = await RoommateGroup.find({ 'members.user': req.user.id });
    const groupIds = groups.map((g) => g._id);

    let totalShared = 0;
    let userOwes = 0;
    let owedToUser = 0;

    if (groupIds.length > 0) {
      const [allExpenses, allSettlements] = await Promise.all([
        SharedExpense.find({ group: { $in: groupIds } }),
        Settlement.find({ group: { $in: groupIds } }),
      ]);
      totalShared = round(allExpenses.reduce((s, e) => s + e.amount, 0));

      // Per-group balances → sum this user's net across all groups
      for (const g of groups) {
        const gExp = allExpenses.filter((e) => String(e.group) === String(g._id));
        const gSet = allSettlements.filter((s) => String(s.group) === String(g._id));
        const balances = calculateBalances(gExp, gSet);
        const mine = balances[String(req.user.id)] || 0;
        if (mine < 0) userOwes += -mine;
        else if (mine > 0) owedToUser += mine;
      }
      userOwes = round(userOwes);
      owedToUser = round(owedToUser);
    }

    // Savings: aggregate across all goals
    const goals = await SavingsGoal.find({ user: req.user.id });
    const totalSaved = round(
      goals.reduce((s, g) => s + g.contributions.reduce((a, c) => a + c.amount, 0), 0)
    );
    const totalTarget = round(goals.reduce((s, g) => s + g.targetAmount, 0));

    // Recent transactions: latest 5 personal + latest 5 shared combined
    const recentPersonal = await Expense.find({ user: req.user.id }).sort({ date: -1 }).limit(5);
    const recentShared = groupIds.length
      ? await SharedExpense.find({ group: { $in: groupIds } }).sort({ date: -1 }).limit(5)
      : [];

    const recentTransactions = [
      ...recentPersonal.map((e) => ({
        kind: 'personal',
        id: e._id,
        amount: e.amount,
        category: e.category,
        description: e.description,
        date: e.date,
      })),
      ...recentShared.map((e) => ({
        kind: 'shared',
        id: e._id,
        amount: e.amount,
        description: e.description,
        date: e.date,
      })),
    ]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);

    res.json({
      month: monthKey,
      personal: { total: totalMonthly, byCategory },
      budget: budgetInfo,
      shared: { total: totalShared, userOwes, owedToUser },
      savings: { totalSaved, totalTarget, goalCount: goals.length },
      highestCategory: highestCategory ? { category: highestCategory, amount: highestAmount } : null,
      recentTransactions,
    });
  } catch (err) {
    next(err);
  }
}

function round(n) {
  return Math.round(n * 100) / 100;
}

module.exports = { listGoals, createGoal, contribute, deleteGoal, getDashboard };