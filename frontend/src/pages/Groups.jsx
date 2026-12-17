import { useEffect, useState, useCallback } from 'react';
import api from '../api.js';
import { formatINR, formatDate } from '../constants.js';

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [balances, setBalances] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  // Create group
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [groupForm, setGroupForm] = useState({ name: '', memberEmails: '' });

  // Shared expense
  const [showExpForm, setShowExpForm] = useState(false);
  const [expForm, setExpForm] = useState({
    amount: '',
    description: '',
    paidBy: '',
    splitType: 'equal',
    participantIds: [],
    customShares: {},
  });

  // Settlement
  const [showSettleForm, setShowSettleForm] = useState(false);
  const [settleForm, setSettleForm] = useState({ toUserId: '', amount: '' });

  const loadGroups = useCallback(() => {
    setLoading(true);
    api.get('/groups')
      .then((res) => {
        setGroups(res.data.groups);
        if (res.data.groups.length === 0) setSelectedId('');
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load groups'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadGroups(); }, [loadGroups]);

  const loadDetails = useCallback((groupId) => {
    if (!groupId) {
      setBalances(null);
      setExpenses([]);
      setSettlements([]);
      return;
    }
    Promise.all([
      api.get(`/groups/${groupId}/balances`),
      api.get('/shared-expenses', { params: { groupId } }),
      api.get('/settlements', { params: { groupId } }),
    ])
      .then(([b, e, s]) => {
        setBalances(b.data);
        setExpenses(e.data.expenses);
        setSettlements(s.data.settlements);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load details'));
  }, []);

  useEffect(() => { loadDetails(selectedId); }, [selectedId, loadDetails]);

  async function handleCreateGroup(e) {
    e.preventDefault();
    setError('');
    try {
      const emails = groupForm.memberEmails
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.post('/groups', {
        name: groupForm.name.trim(),
        memberEmails: emails,
      });
      setShowGroupForm(false);
      setGroupForm({ name: '', memberEmails: '' });
      setMsg('Group created');
      loadGroups();
    } catch (err) {
      setError(err.response?.data?.message || 'Create group failed');
    }
  }

  function openExpenseForm() {
    const memberIds = Object.keys(balances?.members || {});
    setExpForm({
      amount: '',
      description: '',
      paidBy: '',
      splitType: 'equal',
      participantIds: memberIds,
      customShares: {},
    });
    setShowExpForm(true);
  }

  function toggleParticipant(id) {
    setExpForm((f) => {
      const has = f.participantIds.includes(id);
      return {
        ...f,
        participantIds: has ? f.participantIds.filter((x) => x !== id) : [...f.participantIds, id],
      };
    });
  }

  async function handleCreateExpense(e) {
    e.preventDefault();
    setError('');
    if (expForm.participantIds.length === 0) {
      setError('Select at least one participant');
      return;
    }
    try {
      const payload = {
        groupId: selectedId,
        amount: Number(expForm.amount),
        description: expForm.description.trim(),
        paidBy: expForm.paidBy || undefined,
        splitType: expForm.splitType,
        participantIds: expForm.participantIds,
      };
      if (expForm.splitType === 'custom') {
        payload.customShares = expForm.participantIds.map((id) =>
          Number(expForm.customShares[id] || 0)
        );
      }
      await api.post('/shared-expenses', payload);
      setShowExpForm(false);
      setMsg('Shared expense added');
      loadDetails(selectedId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add expense');
    }
  }

  async function handleSettle(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/settlements', {
        groupId: selectedId,
        toUserId: settleForm.toUserId,
        amount: Number(settleForm.amount),
      });
      setShowSettleForm(false);
      setSettleForm({ toUserId: '', amount: '' });
      setMsg('Settlement recorded');
      loadDetails(selectedId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to settle');
    }
  }

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="page-title mb-0">Groups & Shared Expenses</h1>
        <button className="btn btn-primary" onClick={() => setShowGroupForm(!showGroupForm)}>
          {showGroupForm ? 'Cancel' : '+ New Group'}
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {showGroupForm && (
        <form className="card mb-3" onSubmit={handleCreateGroup}>
          <div className="card-body">
            <div className="mb-2">
              <label className="form-label">Group name</label>
              <input
                className="form-control"
                value={groupForm.name}
                onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                placeholder="e.g. Room 101"
                required
              />
            </div>
            <div className="mb-2">
              <label className="form-label">Member emails (comma separated)</label>
              <input
                className="form-control"
                placeholder="a@b.com, c@d.com"
                value={groupForm.memberEmails}
                onChange={(e) => setGroupForm({ ...groupForm, memberEmails: e.target.value })}
              />
              <div className="form-text">
                Members must already have HostelMate accounts. Leave empty to create a solo group.
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Create Group</button>
          </div>
        </form>
      )}

      {groups.length === 0 ? (
        <div className="alert alert-info">No groups yet. Create one to start splitting expenses.</div>
      ) : (
        <>
          <div className="mb-3" style={{ maxWidth: 380 }}>
            <label className="form-label">Select a group</label>
            <select
              className="form-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              <option value="">— Choose group —</option>
              {groups.map((g) => (
                <option key={g._id} value={g._id}>
                  {g.name} ({g.members.length} member{g.members.length > 1 ? 's' : ''})
                </option>
              ))}
            </select>
          </div>

          {selectedId && balances && (
            <>
              {/* Balances card */}
              <div className="card mb-3">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center">
                    <h5 className="mb-0">Balances</h5>
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => setShowSettleForm(!showSettleForm)}
                    >
                      {showSettleForm ? 'Cancel' : 'Record Settlement'}
                    </button>
                  </div>

                  <div className="table-responsive mt-2">
                    <table className="table table-sm">
                      <thead>
                        <tr>
                          <th>Member</th>
                          <th className="text-end">Net Balance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(balances.members).map(([id, u]) => {
                          const net = balances.balances[id] || 0;
                          return (
                            <tr key={id}>
                              <td>
                                {u.name} <span className="text-muted small">({u.email})</span>
                              </td>
                              <td
                                className={`text-end ${
                                  net > 0
                                    ? 'amount-positive'
                                    : net < 0
                                    ? 'amount-negative'
                                    : 'text-muted'
                                }`}
                              >
                                {net === 0 ? 'settled' : formatINR(net)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {balances.suggestions.length > 0 && (
                    <>
                      <h6 className="mt-3">Suggested settlements</h6>
                      <ul className="list-unstyled small mb-0">
                        {balances.suggestions.map((s, i) => (
                          <li key={i} className="mb-1">
                            <strong>{balances.members[s.from]?.name}</strong> pays{' '}
                            <strong>{balances.members[s.to]?.name}</strong>{' '}
                            <span className="badge bg-secondary">{formatINR(s.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  {showSettleForm && (
                    <form className="mt-3 p-3 bg-light rounded" onSubmit={handleSettle}>
                      <h6>Record Settlement (you paid someone)</h6>
                      <div className="row g-2">
                        <div className="col-md-6">
                          <label className="form-label small">Paid to</label>
                          <select
                            className="form-select"
                            value={settleForm.toUserId}
                            onChange={(e) =>
                              setSettleForm({ ...settleForm, toUserId: e.target.value })
                            }
                            required
                          >
                            <option value="">— Choose —</option>
                            {Object.entries(balances.members).map(([id, u]) => (
                              <option key={id} value={id}>{u.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small">Amount (₹)</label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            className="form-control"
                            value={settleForm.amount}
                            onChange={(e) =>
                              setSettleForm({ ...settleForm, amount: e.target.value })
                            }
                            required
                          />
                        </div>
                        <div className="col-md-2 d-flex align-items-end">
                          <button type="submit" className="btn btn-primary w-100">Save</button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              </div>

              {/* Shared expenses card */}
              <div className="card mb-3">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center">
                    <h5 className="mb-0">Shared Expenses</h5>
                    <button className="btn btn-sm btn-primary" onClick={openExpenseForm}>
                      + Add Shared Expense
                    </button>
                  </div>

                  {showExpForm && (
                    <form className="mt-3 p-3 bg-light rounded" onSubmit={handleCreateExpense}>
                      <div className="row g-2">
                        <div className="col-md-3">
                          <label className="form-label small">Amount (₹)</label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            className="form-control"
                            value={expForm.amount}
                            onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-md-5">
                          <label className="form-label small">Description</label>
                          <input
                            className="form-control"
                            value={expForm.description}
                            onChange={(e) =>
                              setExpForm({ ...expForm, description: e.target.value })
                            }
                            required
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small">Paid by</label>
                          <select
                            className="form-select"
                            value={expForm.paidBy}
                            onChange={(e) => setExpForm({ ...expForm, paidBy: e.target.value })}
                          >
                            <option value="">Me (default)</option>
                            {Object.entries(balances.members).map(([id, u]) => (
                              <option key={id} value={id}>{u.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="mt-3">
                        <label className="form-label small">Split type</label>
                        <div>
                          <div className="form-check form-check-inline">
                            <input
                              className="form-check-input"
                              type="radio"
                              id="st-equal"
                              checked={expForm.splitType === 'equal'}
                              onChange={() => setExpForm({ ...expForm, splitType: 'equal' })}
                            />
                            <label className="form-check-label" htmlFor="st-equal">Equal</label>
                          </div>
                          <div className="form-check form-check-inline">
                            <input
                              className="form-check-input"
                              type="radio"
                              id="st-custom"
                              checked={expForm.splitType === 'custom'}
                              onChange={() => setExpForm({ ...expForm, splitType: 'custom' })}
                            />
                            <label className="form-check-label" htmlFor="st-custom">Custom</label>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2">
                        <label className="form-label small">Participants</label>
                        {Object.entries(balances.members).map(([id, u]) => (
                          <div key={id} className="d-flex align-items-center mb-1">
                            <div className="form-check me-2">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                checked={expForm.participantIds.includes(id)}
                                onChange={() => toggleParticipant(id)}
                              />
                              <label className="form-check-label">{u.name}</label>
                            </div>
                            {expForm.splitType === 'custom' &&
                              expForm.participantIds.includes(id) && (
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  style={{ maxWidth: 130 }}
                                  placeholder="Share ₹"
                                  value={expForm.customShares[id] || ''}
                                  onChange={(e) =>
                                    setExpForm({
                                      ...expForm,
                                      customShares: {
                                        ...expForm.customShares,
                                        [id]: e.target.value,
                                      },
                                    })
                                  }
                                />
                              )}
                          </div>
                        ))}
                      </div>

                      <div className="mt-3">
                        <button type="submit" className="btn btn-primary">Save Expense</button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary ms-2"
                          onClick={() => setShowExpForm(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {expenses.length === 0 ? (
                    <p className="text-muted mt-3 mb-0">No shared expenses yet.</p>
                  ) : (
                    <div className="table-responsive mt-3">
                      <table className="table table-sm">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Description</th>
                            <th>Paid by</th>
                            <th className="text-end">Amount</th>
                            <th>Split</th>
                          </tr>
                        </thead>
                        <tbody>
                          {expenses.map((e) => (
                            <tr key={e._id}>
                              <td>{formatDate(e.date)}</td>
                              <td>{e.description}</td>
                              <td>{e.paidBy.name}</td>
                              <td className="text-end">{formatINR(e.amount)}</td>
                              <td>
                                <span className="badge bg-light text-dark">{e.splitType}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Settlements history */}
              {settlements.length > 0 && (
                <div className="card">
                  <div className="card-body">
                    <h5>Settlement History</h5>
                    <div className="table-responsive mt-2">
                      <table className="table table-sm mb-0">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>From</th>
                            <th>To</th>
                            <th className="text-end">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {settlements.map((s) => (
                            <tr key={s._id}>
                              <td>{formatDate(s.date)}</td>
                              <td>{s.from.name}</td>
                              <td>{s.to.name}</td>
                              <td className="text-end">{formatINR(s.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}