import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';
import { formatINR, formatDate } from '../constants.js';
import ProgressBar from '../components/ProgressBar.jsx';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!data) return null;

  const { personal, budget, shared, savings, highestCategory, recentTransactions } = data;

  return (
    <>
      <h1 className="page-title">Dashboard</h1>

      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="stat-card">
            <div className="stat-label">This Month's Spend</div>
            <div className="stat-value">{formatINR(personal.total)}</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="stat-card">
            <div className="stat-label">Budget Remaining</div>
            <div className={`stat-value ${budget && budget.remaining < 0 ? 'amount-negative' : ''}`}>
              {budget ? formatINR(budget.remaining) : '—'}
            </div>
            {budget && (
              <div className="mt-2">
                <ProgressBar value={personal.total} max={budget.totalLimit} />
              </div>
            )}
          </div>
        </div>
        <div className="col-md-3">
          <div className="stat-card">
            <div className="stat-label">You Owe</div>
            <div className="stat-value amount-negative">{formatINR(shared.userOwes)}</div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="stat-card">
            <div className="stat-label">Owed to You</div>
            <div className="stat-value amount-positive">{formatINR(shared.owedToUser)}</div>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <h5 className="card-title">Spending by Category</h5>
              {Object.keys(personal.byCategory).length === 0 ? (
                <p className="text-muted mb-0">No expenses this month yet.</p>
              ) : (
                <ul className="list-group list-group-flush">
                  {Object.entries(personal.byCategory)
                    .sort((a, b) => b[1] - a[1])
                    .map(([cat, amt]) => (
                      <li key={cat} className="list-group-item d-flex justify-content-between px-0">
                        <span>{cat}</span>
                        <strong>{formatINR(amt)}</strong>
                      </li>
                    ))}
                </ul>
              )}
              {highestCategory && (
                <p className="small text-muted mt-2 mb-0">
                  Highest: <strong>{highestCategory.category}</strong> ({formatINR(highestCategory.amount)})
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <h5 className="card-title">Savings & Shared</h5>
              <p className="mb-2">
                <strong>{formatINR(savings.totalSaved)}</strong> saved of {formatINR(savings.totalTarget)} across{' '}
                {savings.goalCount} goal(s)
              </p>
              {savings.totalTarget > 0 && (
                <div className="mb-2">
                  <ProgressBar value={savings.totalSaved} max={savings.totalTarget} />
                </div>
              )}
              <hr />
              <p className="mb-1">
                Total shared spend: <strong>{formatINR(shared.total)}</strong>
              </p>
              <p className="mb-0 text-muted small">
                <Link to="/groups">Manage groups & settlements →</Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h5 className="card-title">Recent Transactions</h5>
          {recentTransactions.length === 0 ? (
            <p className="text-muted mb-0">
              No transactions yet. <Link to="/expenses">Add your first expense</Link>.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm mb-0">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTransactions.map((t) => (
                    <tr key={t.id}>
                      <td>{formatDate(t.date)}</td>
                      <td>{t.description}</td>
                      <td>
                        <span className={`badge ${t.kind === 'shared' ? 'bg-info' : 'bg-secondary'}`}>
                          {t.kind}
                        </span>
                      </td>
                      <td className="text-end">{formatINR(t.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}