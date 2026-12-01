import { Link, useSearchParams } from 'react-router-dom';
import { PenTool, History, ArrowRight } from 'lucide-react';
import LogForm from '../components/LogForm';
import ErrorState from '../components/ErrorState';
import { pluralize } from '../utils/format';

export default function PracticePage({ onProblemAdded, problems = [], loading, error, retrying, onRetry }) {
  const [searchParams] = useSearchParams();
  const prefilledTopic = searchParams.get('topic');
  const recentAttempts = problems.slice(0, 5);

  return (
    <div className="dashboard-layout">
      {!loading && error && (
        <ErrorState
          variant={error.allFailed ? 'card' : 'banner'}
          message={error.message}
          onRetry={onRetry}
          retrying={retrying}
        />
      )}

      {/* Page Header */}
      <div className="card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ padding: '10px', background: 'var(--accent-light)', color: 'var(--accent-primary)', borderRadius: 'var(--radius-md)' }}>
            <PenTool size={24} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>Practice Attempt Logging</h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
              Record your offline, LeetCode, or Codeforces attempts to track weakness scores & spaced repetition.
            </p>
          </div>
        </div>

        {prefilledTopic && (
          <div style={{ padding: '6px 14px', background: 'var(--accent-light)', color: 'var(--accent-primary)', borderRadius: '9999px', fontSize: '0.85rem', fontWeight: 600 }}>
            Prefilled Topic: <strong>{prefilledTopic}</strong>
          </div>
        )}
      </div>

      {/* Log Form Component */}
      <LogForm key={prefilledTopic || 'default'} onProblemAdded={onProblemAdded} initialTopic={prefilledTopic} />

      {/* Recent Attempts Log (last 5) */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={18} style={{ color: 'var(--accent-primary)' }} />
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0 }}>Recent Practice Attempts</h2>
          </div>
          <Link to="/history" className="btn btn-secondary btn-sm">
            View Full History <ArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <div className="skeleton-line" style={{ width: '100%', height: '80px' }}></div>
        ) : error?.allFailed ? (
          <div className="empty-state" style={{ padding: '24px' }}>
            Could not load recent attempts while the server is unavailable.
          </div>
        ) : recentAttempts.length === 0 ? (
          <div className="empty-state" style={{ padding: '24px' }}>
            No practice attempts logged yet. Use the form above to record your first attempt!
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Problem</th>
                  <th>Topic</th>
                  <th>Difficulty</th>
                  <th>Status</th>
                  <th>Time Spent</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentAttempts.map((p) => {
                  const diffClass =
                    p.difficulty === 'Easy' ? 'badge-easy' : p.difficulty === 'Medium' ? 'badge-medium' : 'badge-hard';
                  const statusClass =
                    p.status === 'Solved' ? 'badge-solved' : p.status === 'Attempted' ? 'badge-attempted' : 'badge-review';

                  return (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.title || 'Untitled Problem'}</strong>
                        {p.platform && (
                          <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {p.platform}
                          </span>
                        )}
                      </td>
                      <td>{p.topic}</td>
                      <td>
                        <span className={`badge ${diffClass}`}>{p.difficulty}</span>
                      </td>
                      <td>
                        <span className={`badge ${statusClass}`}>{p.status}</span>
                      </td>
                      <td>{pluralize(p.time_taken_min, 'min')}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {p.date_logged ? p.date_logged.split('T')[0] : 'Today'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
