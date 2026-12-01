import { RotateCcw, Info, CalendarCheck, CalendarClock, History } from 'lucide-react';
import RevisionPanel from '../components/RevisionPanel';
import ErrorState from '../components/ErrorState';
import { pluralize } from '../utils/format';

function formatCountdown(daysUntil) {
  return `in ${pluralize(daysUntil, 'day')}`;
}

export default function RevisionsPage({
  plan,
  upcomingRevisions = [],
  revisionHistory = [],
  onCompleteRevision,
  loading,
  error,
  retrying,
  onRetry
}) {
  const revisions = plan?.revisions_due || [];

  const upcomingGroups = [
    { label: 'Tomorrow', items: upcomingRevisions.filter((r) => r.days_until === 1) },
    { label: 'This week', items: upcomingRevisions.filter((r) => r.days_until >= 2 && r.days_until <= 7) },
    { label: 'Later', items: upcomingRevisions.filter((r) => r.days_until > 7) }
  ].filter((group) => group.items.length > 0);

  if (!loading && error?.allFailed) {
    return (
      <div className="dashboard-layout">
        <ErrorState message={error.message} onRetry={onRetry} retrying={retrying} />
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      {!loading && error && (
        <ErrorState variant="banner" message={error.message} onRetry={onRetry} retrying={retrying} />
      )}
      {/* Header Banner */}
      <div className="card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ padding: '10px', background: 'var(--accent-light)', color: 'var(--accent-primary)', borderRadius: 'var(--radius-md)' }}>
            <RotateCcw size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>Spaced Repetition Schedule</h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
              Review problem concepts at optimal interval stages to maximize long-term retention.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          <CalendarCheck size={16} style={{ color: 'var(--accent-primary)' }} />
          <span>Queue Date: <strong>{plan?.date || new Date().toISOString().split('T')[0]}</strong></span>
        </div>
      </div>

      {/* 1. Due Now Section */}
      <RevisionPanel
        revisions={revisions}
        onCompleteRevision={onCompleteRevision}
        loading={loading}
      />

      {/* 2. Upcoming Section */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CalendarClock size={20} style={{ color: 'var(--accent-primary)' }} />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 600, margin: 0 }}>Upcoming Revisions</h2>
          </div>
          <span className="badge" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)', fontWeight: 700 }}>
            {upcomingRevisions.length} Scheduled
          </span>
        </div>

        {loading ? (
          <div className="skeleton-line" style={{ width: '100%', height: '80px' }}></div>
        ) : upcomingRevisions.length === 0 ? (
          <div className="empty-state" style={{ padding: '24px' }}>
            <p style={{ margin: '0 0 4px', fontWeight: 600, color: 'var(--text-primary)' }}>
              No upcoming revisions scheduled.
            </p>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Revisions appear here automatically when you log challenging problems or complete due reviews.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {upcomingGroups.map((group) => (
              <div key={group.label}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.04em', marginBottom: '10px' }}>
                  {group.label} ({group.items.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {group.items.map((rev) => {
                    const diffClass =
                      rev.difficulty === 'Easy' ? 'badge-easy' : rev.difficulty === 'Medium' ? 'badge-medium' : 'badge-hard';

                    return (
                      <div
                        key={rev.revision_id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '12px 16px',
                          background: 'var(--bg-subtle)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-color)',
                          gap: '12px',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                              {rev.title || `Problem #${rev.problem_id}`}
                            </span>
                            {rev.difficulty && <span className={`badge ${diffClass}`}>{rev.difficulty}</span>}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                            <span>Topic: <strong>{rev.topic}</strong></span>
                            {rev.subtopic && <span>• Pattern: <strong>{rev.subtopic}</strong></span>}
                            <span>• Stage: <strong>Stage {rev.interval_stage}</strong></span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{rev.due_date}</span>
                          <span className="badge" style={{ backgroundColor: 'var(--accent-light)', color: 'var(--accent-primary)', fontWeight: 700 }}>
                            {formatCountdown(rev.days_until)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Completed History Section */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={20} style={{ color: 'var(--accent-primary)' }} />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 600, margin: 0 }}>Completed Revision History</h2>
          </div>
          <span className="badge" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)', fontWeight: 700 }}>
            {revisionHistory.length} Completed
          </span>
        </div>

        {loading ? (
          <div className="skeleton-line" style={{ width: '100%', height: '100px' }}></div>
        ) : revisionHistory.length === 0 ? (
          <div className="empty-state" style={{ padding: '24px' }}>
            <p style={{ margin: '0 0 4px', fontWeight: 600, color: 'var(--text-primary)' }}>
              No completed revisions yet.
            </p>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Completed reviews will be logged here with their stage and outcome.
            </p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Problem</th>
                  <th>Topic</th>
                  <th>Stage</th>
                  <th>Due Date</th>
                  <th>Completed Date</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {revisionHistory.map((rev) => {
                  const completedDate = rev.completed_at
                    ? String(rev.completed_at).split('T')[0].split(' ')[0]
                    : '—';

                  return (
                    <tr key={rev.revision_id}>
                      <td>
                        <strong>{rev.title || `Problem #${rev.problem_id}`}</strong>
                      </td>
                      <td>{rev.topic}</td>
                      <td>Stage {rev.interval_stage}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{rev.due_date}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{completedDate}</td>
                      <td>
                        {rev.outcome === 'success' ? (
                          <span className="badge badge-solved">Complete</span>
                        ) : rev.outcome === 'struggled' ? (
                          <span className="badge badge-hard">Struggled</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Spaced Repetition Interval Legend */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Info size={18} style={{ color: 'var(--accent-primary)' }} />
          <h3 style={{ fontSize: '0.95rem', fontWeight: 600, margin: 0 }}>How Spaced Repetition Works in Prep OS</h3>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '0 0 16px', lineHeight: 1.5 }}>
          When you mark a revision as <strong>Complete</strong>, it advances to the next interval stage. If you mark it as <strong>Struggled</strong>, it resets to Stage 0 so you review it again tomorrow.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
          {[
            { stage: 'Stage 0', interval: '1 day' },
            { stage: 'Stage 1', interval: '3 days' },
            { stage: 'Stage 2', interval: '7 days' },
            { stage: 'Stage 3', interval: '14 days' },
            { stage: 'Stage 4', interval: '30 days' }
          ].map((s) => (
            <div key={s.stage} style={{ padding: '10px 12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', textAlign: 'center' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>{s.stage}</div>
              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--accent-primary)', marginTop: '2px' }}>{s.interval}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
