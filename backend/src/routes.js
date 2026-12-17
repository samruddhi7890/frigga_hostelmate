const express = require('express');
const { auth } = require('./middleware');

const authCtrl = require('./controllers/authController');
const expenseCtrl = require('./controllers/expenseController');
const sharedCtrl = require('./controllers/sharedExpenseController');
const budgetCtrl = require('./controllers/budgetController');
const miscCtrl = require('./controllers/miscController');

const router = express.Router();

// ---------- Auth ----------
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);
router.get('/auth/me', auth, authCtrl.me);

// ---------- Expenses (personal) ----------
router.get('/expenses', auth, expenseCtrl.listExpenses);
router.post('/expenses', auth, expenseCtrl.createExpense);
router.put('/expenses/:id', auth, expenseCtrl.updateExpense);
router.delete('/expenses/:id', auth, expenseCtrl.deleteExpense);
router.get('/expenses/summary', auth, expenseCtrl.summary);

// ---------- Groups ----------
router.post('/groups', auth, sharedCtrl.createGroup);
router.get('/groups', auth, sharedCtrl.listGroups);
router.get('/groups/:id/balances', auth, sharedCtrl.getBalances);

// ---------- Shared expenses ----------
router.post('/shared-expenses', auth, sharedCtrl.createSharedExpense);
router.get('/shared-expenses', auth, sharedCtrl.listSharedExpenses);

// ---------- Settlements ----------
router.post('/settlements', auth, sharedCtrl.createSettlement);
router.get('/settlements', auth, sharedCtrl.listSettlements);

// ---------- Budgets ----------
router.get('/budgets', auth, budgetCtrl.getBudget);
router.post('/budgets', auth, budgetCtrl.setBudget);

// ---------- Savings goals ----------
router.get('/savings-goals', auth, miscCtrl.listGoals);
router.post('/savings-goals', auth, miscCtrl.createGoal);
router.post('/savings-goals/:id/contribute', auth, miscCtrl.contribute);
router.delete('/savings-goals/:id', auth, miscCtrl.deleteGoal);

// ---------- Dashboard ----------
router.get('/dashboard', auth, miscCtrl.getDashboard);

module.exports = router;