// A simple progress bar that changes colour: green < 75%, yellow 75–99%, red ≥ 100%.
export default function ProgressBar({ value, max, label }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const realPct = max > 0 ? (value / max) * 100 : 0;

  let color = 'bg-success';
  if (realPct >= 100) color = 'bg-danger';
  else if (realPct >= 75) color = 'bg-warning';

  return (
    <div>
      {label && <div className="small text-muted mb-1">{label}</div>}
      <div className="progress" style={{ height: '10px' }}>
        <div
          className={`progress-bar ${color}`}
          role="progressbar"
          style={{ width: `${pct}%` }}
          aria-valuenow={Math.round(pct)}
          aria-valuemin="0"
          aria-valuemax="100"
        />
      </div>
    </div>
  );
}