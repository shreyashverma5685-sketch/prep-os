import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function ErrorState({
  message = 'Unable to reach the Prep OS server.',
  onRetry,
  retrying = false,
  variant = 'card'
}) {
  if (variant === 'banner') {
    return (
      <div
        role="alert"
        style={{
          padding: '12px 16px',
          background: 'var(--hard-bg)',
          color: 'var(--hard-color)',
          border: '1px solid #fecaca',
          borderRadius: 'var(--radius-md)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          fontSize: '0.875rem',
          fontWeight: 600
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <span>Some data could not be loaded: {message}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={onRetry}
            disabled={retrying}
          >
            <RefreshCw size={14} className={retrying ? 'animate-spin' : ''} />
            {retrying ? 'Retrying...' : 'Retry'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="card" role="alert" style={{ padding: '32px 24px', textAlign: 'center' }}>
      <div
        style={{
          display: 'inline-flex',
          padding: '12px',
          background: 'var(--hard-bg)',
          color: 'var(--hard-color)',
          borderRadius: '50%',
          marginBottom: '12px'
        }}
      >
        <AlertTriangle size={28} />
      </div>
      <h2 style={{ fontSize: '1.15rem', fontWeight: 700, justifyContent: 'center', marginBottom: '6px' }}>
        Unable to Load Data
      </h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '480px', margin: '0 auto 20px' }}>
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={onRetry}
          disabled={retrying}
        >
          <RefreshCw size={16} className={retrying ? 'animate-spin' : ''} />
          {retrying ? 'Retrying...' : 'Retry'}
        </button>
      )}
    </div>
  );
}
