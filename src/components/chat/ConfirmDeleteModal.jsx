import { AlertTriangle } from 'lucide-react'

export default function ConfirmDeleteModal({ open, title, message, onConfirm, onCancel }) {
  if (!open) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.4)',
        padding: '1rem',
      }}
      onClick={onCancel}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '1rem',
          boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
          width: '100%',
          maxWidth: 384,
          padding: '1.25rem',
          boxSizing: 'border-box',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: '9999px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#FEE2E2',
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={20} className="text-brand-danger" />
          </div>
          <p style={{ fontWeight: 700, fontSize: '1rem', color: '#1E2A4A', margin: 0 }}>{title}</p>
        </div>

        <p style={{ fontSize: '0.875rem', color: '#6B7280', marginBottom: '1.25rem', lineHeight: 1.5 }}>
          {message}
        </p>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={onCancel}
            style={{
              flex: 1,
              borderRadius: '0.75rem',
              border: '1px solid #E5E7EB',
              padding: '0.625rem',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#1E293B',
              backgroundColor: '#FFFFFF',
              cursor: 'pointer',
            }}
            className="hover:bg-brand-surface transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            style={{
              flex: 1,
              borderRadius: '0.75rem',
              padding: '0.625rem',
              fontSize: '0.875rem',
              fontWeight: 600,
              color: '#FFFFFF',
              backgroundColor: '#EA580C',
              border: 'none',
              cursor: 'pointer',
              transition: 'background-color 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#B85202')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#EA580C')}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}