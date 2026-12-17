// All Mongoose schemas in one place. Each model = one MongoDB collection.
const mongoose = require('mongoose');

const { Schema } = mongoose;

// ---------- Constants ----------
const CATEGORIES = ['Food', 'Shopping', 'Laundry', 'College fests', 'Outings', 'Other'];

// ---------- User ----------
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

// ---------- Expense (personal) ----------
const expenseSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, required: true, enum: CATEGORIES },
    description: { type: String, required: true, trim: true },
    date: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

// ---------- RoommateGroup ----------
const roommateGroupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    members: [
      {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// ---------- SharedExpense ----------
const sharedExpenseSchema = new Schema(
  {
    group: { type: Schema.Types.ObjectId, ref: 'RoommateGroup', required: true, index: true },
    paidBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    description: { type: String, required: true, trim: true },
    date: { type: Date, required: true, default: Date.now },
    splitType: { type: String, enum: ['equal', 'custom'], required: true },
    // participants: who shared in this expense and their exact share (persisted)
    participants: [
      {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        share: { type: Number, required: true, min: 0 },
      },
    ],
  },
  { timestamps: true }
);

// ---------- Settlement ----------
const settlementSchema = new Schema(
  {
    group: { type: Schema.Types.ObjectId, ref: 'RoommateGroup', required: true, index: true },
    from: { type: Schema.Types.ObjectId, ref: 'User', required: true }, // payer
    to: { type: Schema.Types.ObjectId, ref: 'User', required: true },   // receiver
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

// ---------- Budget (one per user per month) ----------
const budgetSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    month: { type: String, required: true }, // 'YYYY-MM'
    totalLimit: { type: Number, required: true, min: 0 },
    categoryLimits: {
      type: Map,
      of: Number,
      default: {},
    },
  },
  { timestamps: true }
);
budgetSchema.index({ user: 1, month: 1 }, { unique: true });

// ---------- SavingsGoal ----------
const savingsGoalSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    targetAmount: { type: Number, required: true, min: 1 },
    targetDate: { type: Date, required: true },
    contributions: [
      {
        amount: { type: Number, required: true, min: 0.01 },
        date: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// ---------- Exports ----------
module.exports = {
  CATEGORIES,
  User: mongoose.model('User', userSchema),
  Expense: mongoose.model('Expense', expenseSchema),
  RoommateGroup: mongoose.model('RoommateGroup', roommateGroupSchema),
  SharedExpense: mongoose.model('SharedExpense', sharedExpenseSchema),
  Settlement: mongoose.model('Settlement', settlementSchema),
  Budget: mongoose.model('Budget', budgetSchema),
  SavingsGoal: mongoose.model('SavingsGoal', savingsGoalSchema),
};