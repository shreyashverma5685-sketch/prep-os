import { useNavigate } from 'react-router-dom';
import { Flame, History, ArrowRight } from 'lucide-react';
import FocusCard from '../components/FocusCard';
import RevisionPanel from '../components/RevisionPanel';
import ErrorState from '../components/ErrorState';
import { pluralize } from '../utils/format';

export default function OverviewPage({
  plan,
  loading,
  error,
  retrying,
  onRetry,
  problems = [],
  consistency,
  handleCompleteRevision
}) {
  const navigate = useNavigate();
  const revisionsDue = plan?.revisions_due || [];
  const recentProblems = problems.slice(0, 5);

  const currentStreak = consistency?.current_streak || 0;
  const longestStreak = consistency?.longest_streak || 0;
  const totalActive = consistency?.total_active_days || 0;
  const last7 = consistency?.last_7_days_count || 0;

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
      {/* Today's Focus Section */}
      <FocusCard plan={plan} loading={loading} />

      <div className="grid-2col">
        {/* Revisions Due Today Concise Summary */}
        <RevisionPanel
          revisions={revisionsDue}
          onCompleteRevision={handleCompleteRevision}
          loading={loading}
          title="Revisions Due Today"
          maxItems={3}
          onViewAll={() => navigate('/revisions')}
        />

        {/* Compact Activity Summary */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Flame size={18} style={{ color: 'var(--medium-color)' }} />
              Activity & Consistency
            </h2>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/analytics')}>
              Analytics <ArrowRight size={14} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(130px, 100%), 1fr))', gap: '12px' }}>
            <div style={{ padding: '14px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Current Streak</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--medium-color)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                {pluralize(currentStreak, 'day')}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Best: {pluralize(longestStreak, 'day')}
              </div>
            </div>

            <div style={{ padding: '14px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Last 7 Days</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--accent-primary)', marginTop: '2px' }}>
                {pluralize(last7, 'attempt')}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Active days: {totalActive}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Problems Preview */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={18} style={{ color: 'var(--accent-primary)' }} />
            Recent Problem Logs
          </h2>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/history')}>
            View Full History <ArrowRight size={14} />
          </button>
        </div>

        {loading ? (
          <div className="skeleton-line" style={{ width: '100%', height: '60px' }}></div>
        ) : recentProblems.length === 0 ? (
          <div className="empty-state" style={{ padding: '20px' }}>
            No problems logged yet. Navigate to Practice to log your first attempt!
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
                </tr>
              </thead>
              <tbody>
                {recentProblems.map((p) => {
                  const diffClass =
                    p.difficulty === 'Easy' ? 'badge-easy' : p.difficulty === 'Medium' ? 'badge-medium' : 'badge-hard';
                  const statusClass =
                    p.status === 'Solved' ? 'badge-solved' : p.status === 'Attempted' ? 'badge-attempted' : 'badge-review';

                  return (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.title || 'Untitled Problem'}</strong>
                        {p.platform && (
                          <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.platform}</span>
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
