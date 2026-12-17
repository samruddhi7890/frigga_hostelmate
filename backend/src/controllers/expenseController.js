const { Expense, CATEGORIES } = require('../models');

// GET /api/expenses?category=&from=&to=
async function listExpenses(req, res, next) {
  try {
    const filter = { user: req.user.id };

    if (req.query.category) {
      if (!CATEGORIES.includes(req.query.category)) {
        return res.status(400).json({ message: 'Invalid category' });
      }
      filter.category = req.query.category;
    }

    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }

    const expenses = await Expense.find(filter).sort({ date: -1 });
    res.json({ expenses });
  } catch (err) {
    next(err);
  }
}

// POST /api/expenses
async function createExpense(req, res, next) {
  try {
    const { amount, category, description, date } = req.body;

    if (!amount || !category || !description) {
      return res.status(400).json({ message: 'amount, category and description are required' });
    }
    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Invalid category' });
    }

    const expense = await Expense.create({
      user: req.user.id,
      amount,
      category,
      description,
      date: date || new Date(),
    });
    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
}

// PUT /api/expenses/:id
async function updateExpense(req, res, next) {
  try {
    const { amount, category, description, date } = req.body;

    if (category && !CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Invalid category' });
    }

    // Ownership enforced in the query itself — user cannot edit others' expenses
    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { amount, category, description, date },
      { new: true, runValidators: true }
    );

    if (!expense) return res.status(404).json({ message: 'Expense not found' });
    res.json({ expense });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/expenses/:id
async function deleteExpense(req, res, next) {
  try {
    const deleted = await Expense.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });
    if (!deleted) return res.status(404).json({ message: 'Expense not found' });
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    next(err);
  }
}

// GET /api/expenses/summary?range=daily|weekly|monthly
async function summary(req, res, next) {
  try {
    const now = new Date();
    let start = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // daily default

    const range = req.query.range || 'monthly';
    if (range === 'weekly') {
      start = new Date(now);
      start.setDate(now.getDate() - 7);
    } else if (range === 'monthly') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (range === 'daily') {
      // today 00:00
    } else {
      return res.status(400).json({ message: 'range must be daily, weekly or monthly' });
    }

    const expenses = await Expense.find({
      user: req.user.id,
      date: { $gte: start, $lte: now },
    });

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    const byCategory = {};
    for (const e of expenses) {
      byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    }

    res.json({ range, total: Math.round(total * 100) / 100, byCategory, count: expenses.length });
  } catch (err) {
    next(err);
  }
}

module.exports = { listExpenses, createExpense, updateExpense, deleteExpense, summary };