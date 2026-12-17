// Pure split logic. Returns array of { user, share } or throws Error with status.
// - equal: divide evenly; distribute rounding remainder to last participant.
// - custom: caller provides shares; must sum exactly to total.
function calculateSplit(amount, participants, splitType, customShares) {
  if (!Array.isArray(participants) || participants.length === 0) {
    const err = new Error('At least one participant is required');
    err.status = 400;
    throw err;
  }

  if (typeof amount !== 'number' || amount <= 0) {
    const err = new Error('Amount must be a positive number');
    err.status = 400;
    throw err;
  }

  // Deduplicate participants
  const unique = [...new Set(participants.map(String))];
  if (unique.length !== participants.length) {
    const err = new Error('Duplicate participants not allowed');
    err.status = 400;
    throw err;
  }

  if (splitType === 'equal') {
    const n = unique.length;
    const base = Math.floor((amount / n) * 100) / 100; // round down to paise
    const remainder = Math.round((amount - base * n) * 100) / 100;

    return unique.map((u, i) => ({
      user: u,
      share: i === n - 1 ? Math.round((base + remainder) * 100) / 100 : base,
    }));
  }

  if (splitType === 'custom') {
    if (!Array.isArray(customShares) || customShares.length !== unique.length) {
      const err = new Error('Custom shares must match participants count');
      err.status = 400;
      throw err;
    }

    const shares = customShares.map((s) => {
      if (typeof s !== 'number' || s < 0 || Number.isNaN(s)) {
        const err = new Error('Each custom share must be a non-negative number');
        err.status = 400;
        throw err;
      }
      return Math.round(s * 100) / 100;
    });

    const total = Math.round(shares.reduce((a, b) => a + b, 0) * 100) / 100;
    const amountRounded = Math.round(amount * 100) / 100;

    if (Math.abs(total - amountRounded) > 0.01) {
      const err = new Error(
        `Custom shares (${total}) must sum to the expense amount (${amountRounded})`
      );
      err.status = 400;
      throw err;
    }

    return unique.map((u, i) => ({ user: u, share: shares[i] }));
  }

  const err = new Error('splitType must be "equal" or "custom"');
  err.status = 400;
  throw err;
}

module.exports = { calculateSplit };