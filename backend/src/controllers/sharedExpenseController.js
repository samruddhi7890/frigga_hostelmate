const { RoommateGroup, SharedExpense, Settlement, User } = require('../models');
const { calculateSplit } = require('../utils/splitCalculator');
const { calculateBalances, simplifyDebts } = require('../utils/balanceCalculator');

// ---------- Groups ----------

// POST /api/groups
// body: { name, memberEmails: [string] }  (owner is implicit = req.user)
async function createGroup(req, res, next) {
  try {
    const { name, memberEmails = [] } = req.body;
    if (!name) return res.status(400).json({ message: 'Group name is required' });

    // Resolve member emails to user IDs. Owner is always a member.
    const found = await User.find({ email: { $in: memberEmails.map((e) => e.toLowerCase().trim()) } });
    if (found.length !== memberEmails.length) {
      return res.status(400).json({ message: 'One or more member emails not found' });
    }

    const memberIds = new Set([req.user.id, ...found.map((u) => String(u._id))]);
    const members = [...memberIds].map((user) => ({ user }));

    const group = await RoommateGroup.create({
      name,
      owner: req.user.id,
      members,
    });

    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
}

// GET /api/groups — groups the user belongs to
async function listGroups(req, res, next) {
  try {
    const groups = await RoommateGroup.find({ 'members.user': req.user.id })
      .populate('members.user', 'name email')
      .populate('owner', 'name email');
    res.json({ groups });
  } catch (err) {
    next(err);
  }
}

// Helper: ensure req.user is a member of the group, else 403
async function ensureMember(groupId, userId) {
  const group = await RoommateGroup.findById(groupId);
  if (!group) {
    const err = new Error('Group not found');
    err.status = 404;
    throw err;
  }
  const isMember = group.members.some((m) => String(m.user) === String(userId));
  if (!isMember) {
    const err = new Error('Not a member of this group');
    err.status = 403;
    throw err;
  }
  return group;
}

// ---------- Shared expenses ----------

// POST /api/shared-expenses
// body: { groupId, amount, description, date?, paidBy?, splitType, participantIds?, customShares? }
async function createSharedExpense(req, res, next) {
  try {
    const {
      groupId,
      amount,
      description,
      date,
      paidBy,
      splitType,
      participantIds,
      customShares,
    } = req.body;

    if (!groupId || !amount || !description || !splitType) {
      return res.status(400).json({ message: 'groupId, amount, description and splitType are required' });
    }

    const group = await ensureMember(groupId, req.user.id);
    const memberIds = group.members.map((m) => String(m.user));

    // Default payer = current user; must be a group member
    const payerId = String(paidBy || req.user.id);
    if (!memberIds.includes(payerId)) {
      return res.status(400).json({ message: 'payer must be a group member' });
    }

    // Default participants = all members; must all be group members
    const participants = participantIds && participantIds.length
      ? participantIds.map(String)
      : memberIds;

    for (const p of participants) {
      if (!memberIds.includes(p)) {
        return res.status(400).json({ message: 'All participants must be group members' });
      }
    }

    // Calculate and validate split (throws 400 on mismatch)
    const shares = calculateSplit(Number(amount), participants, splitType, customShares);

    const expense = await SharedExpense.create({
      group: groupId,
      paidBy: payerId,
      amount: Number(amount),
      description,
      date: date || new Date(),
      splitType,
      participants: shares,
    });

    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
}

// GET /api/shared-expenses?groupId=...
async function listSharedExpenses(req, res, next) {
  try {
    const { groupId } = req.query;
    if (!groupId) return res.status(400).json({ message: 'groupId is required' });

    await ensureMember(groupId, req.user.id);

    const expenses = await SharedExpense.find({ group: groupId })
      .populate('paidBy', 'name email')
      .populate('participants.user', 'name email')
      .sort({ date: -1 });

    res.json({ expenses });
  } catch (err) {
    next(err);
  }
}

// ---------- Settlements ----------

// POST /api/settlements
// body: { groupId, toUserId, amount, date? }   (from = current user)
async function createSettlement(req, res, next) {
  try {
    const { groupId, toUserId, amount, date } = req.body;
    if (!groupId || !toUserId || !amount) {
      return res.status(400).json({ message: 'groupId, toUserId and amount are required' });
    }

    const group = await ensureMember(groupId, req.user.id);
    const memberIds = group.members.map((m) => String(m.user));
    if (!memberIds.includes(String(toUserId))) {
      return res.status(400).json({ message: 'Receiver must be a group member' });
    }
    if (String(toUserId) === String(req.user.id)) {
      return res.status(400).json({ message: 'Cannot settle with yourself' });
    }

    const settlement = await Settlement.create({
      group: groupId,
      from: req.user.id,
      to: toUserId,
      amount: Number(amount),
      date: date || new Date(),
    });

    res.status(201).json({ settlement });
  } catch (err) {
    next(err);
  }
}

// GET /api/settlements?groupId=...
async function listSettlements(req, res, next) {
  try {
    const { groupId } = req.query;
    if (!groupId) return res.status(400).json({ message: 'groupId is required' });

    await ensureMember(groupId, req.user.id);

    const settlements = await Settlement.find({ group: groupId })
      .populate('from', 'name email')
      .populate('to', 'name email')
      .sort({ date: -1 });

    res.json({ settlements });
  } catch (err) {
    next(err);
  }
}

// GET /api/groups/:id/balances
// Returns: { balances: {userId: amount}, suggestions: [{from,to,amount}], members: [...] }
async function getBalances(req, res, next) {
  try {
    const groupId = req.params.id;
    const group = await ensureMember(groupId, req.user.id);

    const [expenses, settlements] = await Promise.all([
      SharedExpense.find({ group: groupId }),
      Settlement.find({ group: groupId }),
    ]);

    const balances = calculateBalances(expenses, settlements);
    const suggestions = simplifyDebts(balances);

    const memberIds = group.members.map((m) => String(m.user));
    const users = await User.find({ _id: { $in: memberIds } }).select('name email');
    const userMap = {};
    for (const u of users) userMap[String(u._id)] = { name: u.name, email: u.email };

    res.json({ balances, suggestions, members: userMap });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createGroup,
  listGroups,
  createSharedExpense,
  listSharedExpenses,
  createSettlement,
  listSettlements,
  getBalances,
};