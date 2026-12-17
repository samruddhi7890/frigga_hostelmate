// Categories must match the backend enum in models.js
export const CATEGORIES = [
  'Food',
  'Shopping',
  'Laundry',
  'College fests',
  'Outings',
  'Other',
];

// Format a number as Indian Rupees
export function formatINR(amount) {
  const n = Number(amount) || 0;
  return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

// Format a date string as DD MMM YYYY
export function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Current month as YYYY-MM
export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}