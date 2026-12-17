import { useEffect, useState, useCallback } from 'react';
import api from '../api.js';
import { formatINR, formatDate } from '../constants.js';
import ProgressBar from '../components/ProgressBar.jsx';

export default function SavingsGoals() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', targetAmount: '', targetDate: '' });
  const [contrib, setContrib] = useState({ id: null, amount: '' });
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api.get('/savings-goals')
      .then((res) => setGoals(res.data.goals))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.post('/savings-goals', {
        name: form.name.trim(),
        targetAmount: Number(form.targetAmount),
        targetDate: form.targetDate,
      });
      setShowForm(false);
      setForm({ name: '', targetAmount: '', targetDate: '' });
      setMsg('Goal created');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Create failed');
    }
  }

  async function handleContribute(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.post(`/savings-goals/${contrib.id}/contribute`, {
        amount: Number(contrib.amount),
      });
      setContrib({ id: null, amount: '' });
      setMsg('Contribution added');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Contribute failed');
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this goal?')) return;
    try {
      await api.delete(`/savings-goals/${id}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="page-title mb-0">Savings Goals</h1>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ New Goal'}
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {showForm && (
        <form className="card mb-3" onSubmit={handleCreate}>
          <div className="card-body">
            <div className="row g-2">
              <div className="col-md-4">
                <label className="form-label">Goal name</label>
                <input
                  className="form-control"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. New Laptop"
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label">Target (₹)</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  className="form-control"
                  value={form.targetAmount}
                  onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label">Target date</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.targetDate}
                  onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                  required
                />
              </div>
              <div className="col-md-2 d-flex align-items-end">
                <button className="btn btn-primary w-100" type="submit">Create</button>
              </div>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-center py-4"><div className="spinner-border text-primary" /></div>
      ) : goals.length === 0 ? (
        <div className="alert alert-info">No goals yet. Create one to start saving!</div>
      ) : (
        goals.map((g) => (
          <div className="card mb-3" key={g._id}>
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h5 className="mb-1">{g.name}</h5>
                  <div className="small text-muted">Target date: {formatDate(g.targetDate)}</div>
                </div>
                <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(g._id)}>
                  Delete
                </button>
              </div>
              <div className="d-flex justify-content-between mt-3 small">
                <span>Saved: <strong>{formatINR(g.saved)}</strong></span>
                <span>Target: <strong>{formatINR(g.targetAmount)}</strong></span>
                <span>Remaining: <strong>{formatINR(g.remaining)}</strong></span>
              </div>
              <div className="mt-2">
                <ProgressBar value={g.saved} max={g.targetAmount} />
              </div>

              {contrib.id === g._id ? (
                <form className="d-flex gap-2 mt-3" onSubmit={handleContribute}>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="form-control"
                    placeholder="Amount ₹"
                    value={contrib.amount}
                    onChange={(e) => setContrib({ ...contrib, amount: e.target.value })}
                    required
                  />
                  <button className="btn btn-primary" type="submit">Add</button>
                  <button
                    className="btn btn-outline-secondary"
                    type="button"
                    onClick={() => setContrib({ id: null, amount: '' })}
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <button
                  className="btn btn-outline-primary btn-sm mt-3"
                  onClick={() => setContrib({ id: g._id, amount: '' })}
                >
                  + Contribute
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </>
  );
}