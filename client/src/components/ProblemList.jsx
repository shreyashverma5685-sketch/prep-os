import { useState, useMemo, useRef } from 'react';
import { History, Search, RotateCcw, AlertCircle, Trash2, Loader2, X } from 'lucide-react';
import { TOPICS } from '../constants/problems';
import { pluralize } from '../utils/format';

export default function ProblemList({ problems = [], onDeleteProblem, loading = false }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedPlatform, setSelectedPlatform] = useState('All');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const deleteLockRef = useRef(false);

  const handleOpenConfirm = (prob) => {
    if (deleteLockRef.current || deletingId === prob.id) return;
    setDeleteError('');
    setConfirmTarget(prob);
  };

  const handleConfirmDelete = async () => {
    if (!confirmTarget || deleteLockRef.current) return;
    const target = confirmTarget;
    deleteLockRef.current = true;
    setConfirmTarget(null);
    setDeleteError('');
    setDeletingId(target.id);
    try {
      if (onDeleteProblem) {
        await onDeleteProblem(target.id);
      }
    } catch (err) {
      console.error('Error deleting problem:', err);
      setDeleteError(
        err?.message || `Failed to delete '${target.title || 'Untitled Problem'}' #${target.id}. Please try again.`
      );
    } finally {
      deleteLockRef.current = false;
      setDeletingId(null);
    }
  };

  // Extract unique platforms present in dataset
  const availablePlatforms = useMemo(() => {
    const set = new Set();
    problems.forEach((p) => {
      if (p.platform) set.add(p.platform);
    });
    return Array.from(set).sort();
  }, [problems]);

  // Combined real-time multi-filter logic
  const filteredProblems = useMemo(() => {
    return problems.filter((p) => {
      // 1. Search Query Filter (Title or Subtopic or Topic)
      if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase().trim();
        const titleMatch = (p.title || '').toLowerCase().includes(query);
        const subtopicMatch = (p.subtopic || '').toLowerCase().includes(query);
        const topicMatch = (p.topic || '').toLowerCase().includes(query);
        if (!titleMatch && !subtopicMatch && !topicMatch) return false;
      }

      // 2. Topic Filter
      if (selectedTopic !== 'All' && (p.topic || '').toLowerCase() !== selectedTopic.toLowerCase()) {
        return false;
      }

      // 3. Difficulty Filter
      if (selectedDifficulty !== 'All' && (p.difficulty || '').toLowerCase() !== selectedDifficulty.toLowerCase()) {
        return false;
      }

      // 4. Status Filter
      if (selectedStatus !== 'All' && (p.status || '').toLowerCase() !== selectedStatus.toLowerCase()) {
        return false;
      }

      // 5. Platform Filter
      if (selectedPlatform !== 'All' && (p.platform || '').toLowerCase() !== selectedPlatform.toLowerCase()) {
        return false;
      }

      return true;
    });
  }, [problems, searchQuery, selectedTopic, selectedDifficulty, selectedStatus, selectedPlatform]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedTopic !== 'All' ||
    selectedDifficulty !== 'All' ||
    selectedStatus !== 'All' ||
    selectedPlatform !== 'All';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedTopic('All');
    setSelectedDifficulty('All');
    setSelectedStatus('All');
    setSelectedPlatform('All');
  };

  if (loading) {
    return (
      <div className="card loading-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div className="skeleton-line" style={{ width: '35%', height: '24px' }}></div>
        </div>
        <div className="skeleton-line" style={{ width: '100%', height: '160px' }}></div>
      </div>
    );
  }

  if (!problems || problems.length === 0) {
    return (
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <History size={18} style={{ color: 'var(--accent-primary)' }} />
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, margin: 0 }}>Complete Problem History</h2>
        </div>
        <div className="empty-state" style={{ padding: '28px' }}>
          No problem attempts logged yet. Log your first problem attempt to start building your history!
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <History size={20} style={{ color: 'var(--accent-primary)' }} />
          <h2 style={{ fontSize: '1.15rem', fontWeight: 600, margin: 0 }}>
            Complete Problem History ({filteredProblems.length} of {problems.length})
          </h2>
        </div>

        {hasActiveFilters && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleResetFilters}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RotateCcw size={14} /> Reset Filters
          </button>
        )}
      </div>

      {/* Delete Error Banner */}
      {deleteError && (
        <div
          role="alert"
          style={{
            padding: '12px 16px',
            background: 'var(--hard-bg)',
            color: 'var(--hard-color)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '16px',
            fontSize: '0.875rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={18} />
            {deleteError}
          </span>
          <button
            type="button"
            onClick={() => setDeleteError('')}
            aria-label="Dismiss delete error"
            style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: '2px', display: 'flex' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 1000
          }}
          onClick={() => setConfirmTarget(null)}
        >
          <div
            className="card"
            style={{ maxWidth: '440px', width: '100%', padding: '24px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-confirm-title" style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Confirm Problem Deletion
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Delete &apos;{confirmTarget.title || 'Untitled Problem'}&apos; #{confirmTarget.id}? This also removes its scheduled revisions. This cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setConfirmTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={deletingId !== null}
                onClick={handleConfirmDelete}
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div style={{ padding: '16px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginBottom: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          {/* Search Input */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>Search Title / Pattern</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '32px' }}
              />
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            </div>
          </div>

          {/* Topic Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>Topic</label>
            <select value={selectedTopic} onChange={(e) => setSelectedTopic(e.target.value)}>
              <option value="All">All Topics</option>
              {TOPICS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {/* Difficulty Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>Difficulty</label>
            <select value={selectedDifficulty} onChange={(e) => setSelectedDifficulty(e.target.value)}>
              <option value="All">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>Status</label>
            <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Solved">Solved</option>
              <option value="Attempted">Attempted</option>
              <option value="Review Needed">Review Needed</option>
            </select>
          </div>

          {/* Platform Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>Platform</label>
            <select value={selectedPlatform} onChange={(e) => setSelectedPlatform(e.target.value)}>
              <option value="All">All Platforms</option>
              {availablePlatforms.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Data Table / Empty Filtered State */}
      {filteredProblems.length === 0 ? (
        <div className="empty-state" style={{ padding: '32px' }}>
          <AlertCircle size={24} style={{ color: 'var(--text-muted)', marginBottom: '8px' }} />
          <p style={{ margin: '0 0 6px', fontWeight: 600, color: 'var(--text-primary)' }}>
            No problem logs match your selected filters.
          </p>
          <p style={{ margin: '0 0 16px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Try adjusting your search criteria or resetting filters to view problem history.
          </p>
          <button className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
            <RotateCcw size={14} /> Clear All Filters
          </button>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Problem Title / Platform</th>
                <th>Topic / Pattern</th>
                <th>Difficulty</th>
                <th>Time Spent</th>
                <th>Status</th>
                <th>Confidence</th>
                <th>Mistake Tag</th>
                <th>Date Logged</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProblems.map((prob) => {
                const isDeleting = deletingId === prob.id;
                const diffClass =
                  prob.difficulty === 'Easy'
                    ? 'badge-easy'
                    : prob.difficulty === 'Medium'
                    ? 'badge-medium'
                    : 'badge-hard';

                const statusClass =
                  prob.status === 'Solved'
                    ? 'badge-solved'
                    : prob.status === 'Attempted'
                    ? 'badge-attempted'
                    : 'badge-review';

                return (
                  <tr key={prob.id} style={isDeleting ? { opacity: 0.6 } : undefined}>
                    <td style={{ color: 'var(--text-muted)', fontWeight: 600 }}>#{prob.id}</td>
                    <td>
                      <strong>{prob.title || 'Untitled Problem'}</strong>
                      {prob.platform && (
                        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {prob.platform}
                        </span>
                      )}
                    </td>
                    <td>
                      <span style={{ fontWeight: 600 }}>{prob.topic}</span>
                      {prob.subtopic && (
                        <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {prob.subtopic}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${diffClass}`}>{prob.difficulty || 'Medium'}</span>
                    </td>
                    <td>{pluralize(prob.time_taken_min, 'min')}</td>
                    <td>
                      <span className={`badge ${statusClass}`}>{prob.status}</span>
                    </td>
                    <td>
                      {prob.confidence !== null && prob.confidence !== undefined ? (
                        <strong>{prob.confidence}/5</strong>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>N/A</span>
                      )}
                    </td>
                    <td>
                      {prob.mistake_type && prob.mistake_type !== 'None' ? (
                        <span className="badge badge-review">{prob.mistake_type}</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {prob.date_logged ? prob.date_logged.split('T')[0] : 'Today'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        disabled={isDeleting || deletingId !== null}
                        onClick={() => handleOpenConfirm(prob)}
                        aria-label={`Delete ${prob.title || 'Untitled Problem'} #${prob.id}`}
                        title="Delete problem"
                        style={{
                          color: 'var(--hard-color)',
                          padding: '6px 8px',
                          minWidth: isDeleting ? '90px' : undefined
                        }}
                      >
                        {isDeleting ? (
                          <>
                            <Loader2 size={14} className="animate-spin" /> Deleting...
                          </>
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
