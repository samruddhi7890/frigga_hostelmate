import { useEffect, useState, useCallback } from 'react';
import api from '../api.js';
import { CATEGORIES, formatINR, currentMonth } from '../constants.js';
import ProgressBar from '../components/ProgressBar.jsx';

export default function Budgets() {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ totalLimit: '', categoryLimits: {} });
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api.get('/budgets', { params: { month } })
      .then((res) => {
        setData(res.data);
        if (res.data.budget) {
          setForm({
            totalLimit: res.data.budget.totalLimit,
            categoryLimits: res.data.budget.categoryLimits || {},
          });
          setEditing(false);
        } else {
          setForm({ totalLimit: '', categoryLimits: {} });
          setEditing(true);
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, [month]);

  useEffect(() => { load(); }, [load]);

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    if (!form.totalLimit || Number(form.totalLimit) < 0) {
      setError('Enter a valid total limit');
      return;
    }
    try {
      const cleaned = {};
      for (const [k, v] of Object.entries(form.categoryLimits || {})) {
        if (v !== '' && v !== null && !Number.isNaN(Number(v)) && Number(v) >= 0) {
          cleaned[k] = Number(v);
        }
      }
      await api.post('/budgets', {
        month,
        totalLimit: Number(form.totalLimit),
        categoryLimits: cleaned,
      });
      setMsg('Budget saved');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Save failed');
    }
  }

  return (
    <>
      <h1 className="page-title">Budgets</h1>

      <div className="mb-3" style={{ maxWidth: 220 }}>
        <label className="form-label">Month</label>
        <input
          type="month"
          className="form-control"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {loading ? (
        <div className="text-center py-4"><div className="spinner-border text-primary" /></div>
      ) : (
        <>
          {data?.budget && !editing && (
            <div className="card mb-3">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="mb-0">Monthly Budget — {month}</h5>
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => setEditing(true)}>
                    Edit
                  </button>
                </div>
                <div className="row text-center g-2 mb-2">
                  <div className="col-md-4">
                    <div className="text-muted small">Limit</div>
                    <div className="fw-bold">{formatINR(data.budget.totalLimit)}</div>
                  </div>
                  <div className="col-md-4">
                    <div className="text-muted small">Spent</div>
                    <div className="fw-bold">{formatINR(data.spent.total)}</div>
                  </div>
                  <div className="col-md-4">
                    <div className="text-muted small">Remaining</div>
                    <div className={`fw-bold ${data.remaining < 0 ? 'text-danger' : 'text-success'}`}>
                      {formatINR(data.remaining)}
                    </div>
                  </div>
                </div>
                <ProgressBar value={data.spent.total} max={data.budget.totalLimit} />
                {data.remaining < 0 && (
                  <div className="alert alert-danger mt-3 mb-0">Over budget by {formatINR(-data.remaining)}!</div>
                )}
                {data.remaining >= 0 && data.budget.totalLimit > 0 && data.spent.total / data.budget.totalLimit >= 0.75 && (
                  <div className="alert alert-warning mt-3 mb-0">You've used 75%+ of your budget.</div>
                )}

                {Object.keys(data.budget.categoryLimits).length > 0 && <hr />}
                {Object.entries(data.budget.categoryLimits).map(([cat, limit]) => {
                  const spent = data.spent.byCategory[cat] || 0;
                  const pct = limit > 0 ? (spent / limit) * 100 : 0;
                  return (
                    <div key={cat} className="mb-3">
                      <div className="d-flex justify-content-between small mb-1">
                        <span>{cat}</span>
                        <span className={pct >= 100 ? 'text-danger fw-bold' : ''}>
                          {formatINR(spent)} / {formatINR(limit)}
                        </span>
                      </div>
                      <ProgressBar value={spent} max={limit} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {editing && (
            <form className="card" onSubmit={handleSave}>
              <div className="card-body">
                <h5 className="mb-3">Set Budget for {month}</h5>
                <div className="mb-3">
                  <label className="form-label">Total Monthly Limit (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={form.totalLimit}
                    onChange={(e) => setForm({ ...form, totalLimit: e.target.value })}
                    required
                  />
                </div>
                <h6 className="mt-3">Category Limits (optional)</h6>
                <div className="row g-2">
                  {CATEGORIES.map((cat) => (
                    <div className="col-md-6" key={cat}>
                      <label className="form-label small">{cat}</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="form-control"
                        value={form.categoryLimits[cat] ?? ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            categoryLimits: { ...form.categoryLimits, [cat]: e.target.value },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-3">
                  <button type="submit" className="btn btn-primary">Save Budget</button>
                  {data?.budget && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary ms-2"
                      onClick={() => setEditing(false)}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}
        </>
      )}
    </>
  );
}