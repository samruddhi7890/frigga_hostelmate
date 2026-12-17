import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <div className="text-center py-5">
      <h1 className="display-5 fw-bold">HostelMate</h1>
      <p className="lead text-muted mt-3">
        Track your expenses. Split bills fairly with roommates. Hit your savings goals.
      </p>
      <div className="mt-4">
        <Link to="/register" className="btn btn-primary btn-lg me-2">Get Started</Link>
        <Link to="/login" className="btn btn-outline-secondary btn-lg">Login</Link>
      </div>
    </div>
  );
}