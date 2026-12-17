import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <div className="py-5">
      <div className="text-center">
        <h1 className="display-4 fw-bold">HostelMate</h1>
        <p className="lead text-muted mt-3 mx-auto" style={{ maxWidth: 640 }}>
          Track your daily expenses, split bills fairly with roommates, stay within budget,
          and hit your savings goals — all in one place.
        </p>
        <div className="mt-4">
          <Link to="/register" className="btn btn-primary btn-lg me-2">Get Started</Link>
          <Link to="/login" className="btn btn-outline-secondary btn-lg">Login</Link>
        </div>
      </div>

      <div className="row g-3 mt-5">
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h5>Track Expenses</h5>
              <p className="text-muted mb-0 small">
                Log every expense with category and date. Filter by category or date range.
                See daily, weekly and monthly totals.
              </p>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h5>Split with Roommates</h5>
              <p className="text-muted mb-0 small">
                Create a group, add shared expenses, split equally or with custom shares,
                and settle up with suggested minimum payments.
              </p>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-body">
              <h5>Budget & Save</h5>
              <p className="text-muted mb-0 small">
                Set monthly and per-category budgets with visual warnings, and create
                savings goals with contributions tracked to your target.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}