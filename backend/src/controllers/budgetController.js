const { Budget, Expense, CATEGORIES } = require('../models');

// GET /api/budgets?month=YYYY-MM  (default: current month)
async function getBudget(req, res, next) {
  try {
    const month = req.query.month || currentMonth();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ message: 'month must be YYYY-MM' });
    }

    const budget = await Budget.findOne({ user: req.user.id, month });
    if (!budget) {
      return res.json({ month, budget: null, spent: null });
    }

    // Compute spending for this month by category
    const { start, end } = monthRange(month);
    const expenses = await Expense.find({
      user: req.user.id,
      date: { $gte: start, $lt: end },
    });

    const spentTotal = round(expenses.reduce((s, e) => s + e.amount, 0));
    const spentByCategory = {};
    for (const e of expenses) {
      spentByCategory[e.category] = round((spentByCategory[e.category] || 0) + e.amount);
    }

    res.json({
      month,
      budget: {
        totalLimit: budget.totalLimit,
        categoryLimits: Object.fromEntries(budget.categoryLimits || []),
      },
      spent: { total: spentTotal, byCategory: spentByCategory },
      remaining: round(budget.totalLimit - spentTotal),
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/budgets  (upsert for month)
// body: { month, totalLimit, categoryLimits: {Food: 3000, ...} }
async function setBudget(req, res, next) {
  try {
    const { month, totalLimit, categoryLimits } = req.body;
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ message: 'month (YYYY-MM) is required' });
    }
    if (typeof totalLimit !== 'number' || totalLimit < 0) {
      return res.status(400).json({ message: 'totalLimit must be a non-negative number' });
    }

    // Validate category keys
    const limits = {};
    if (categoryLimits) {
      for (const [k, v] of Object.entries(categoryLimits)) {
        if (!CATEGORIES.includes(k)) {
          return res.status(400).json({ message: `Invalid category: ${k}` });
        }
        if (typeof v !== 'number' || v < 0) {
          return res.status(400).json({ message: `Invalid limit for ${k}` });
        }
        limits[k] = v;
      }
    }

    const budget = await Budget.findOneAndUpdate(
      { user: req.user.id, month },
      { totalLimit, categoryLimits: limits },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({ budget });
  } catch (err) {
    next(err);
  }
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthRange(month) {
  const [y, m] = month.split('-').map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 1);
  return { start, end };
}

function round(n) {
  return Math.round(n * 100) / 100;
}

module.exports = { getBudget, setBudget };