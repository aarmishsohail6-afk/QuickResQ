import { useState, useEffect } from 'react'
import { Mail, CheckCircle2, Loader2, AlertCircle } from 'lucide-react'
import Card from './Card'
import { useSettingsStore } from '../../store/settingsStore'

export default function NotifyContactCard({ booking, userCoords }) {
  const { emergencyContacts, userName } = useSettingsStore()
  const [status, setStatus] = useState('sending') // sending | sent | failed | no-contact
  const [sentCount, setSentCount] = useState(0)

  const contactsWithEmail = emergencyContacts.filter((c) => c.email && c.email.trim())

  useEffect(() => {
    if (contactsWithEmail.length === 0) {
      setStatus('no-contact')
      return
    }
    if (!userCoords) return

    let cancelled = false

    async function send() {
      try {
        const res = await fetch('/api/notify-contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contacts: contactsWithEmail.map((c) => ({ name: c.name, email: c.email })),
            userName,
            emergencyType: booking.service.type,
            lat: userCoords[0],
            lng: userCoords[1],
            etaMinutes: booking.service.etaMinutes ?? '—',
          }),
        })
        const data = await res.json().catch(() => ({}))

        if (!cancelled) {
          setSentCount(data.sentCount || 0)
          setStatus(res.ok ? 'sent' : 'failed')
        }
      } catch {
        if (!cancelled) setStatus('failed')
      }
    }

    send()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id])

  if (status === 'no-contact') {
    return (
      <Card className="border-brand-warning bg-amber-50 text-xs text-brand-text py-3">
        No emergency contact email set — add one in Settings to enable auto-notify.
      </Card>
    )
  }

  const singleContactName = contactsWithEmail[0]?.name || contactsWithEmail[0]?.email

  return (
    <Card className="flex items-start gap-3 py-3">
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
        style={{ backgroundColor: status === 'failed' ? '#FEE2E2' : '#DCFCE7' }}
      >
        {status === 'sending' && <Loader2 size={16} className="animate-spin text-brand-subtext" />}
        {status === 'sent' && <CheckCircle2 size={16} className="text-brand-success" />}
        {status === 'failed' && <AlertCircle size={16} className="text-brand-danger" />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 mb-0.5">
          <Mail size={13} className="text-brand-subtext shrink-0" />
          <p className="text-xs font-semibold text-brand-subtext">Email Notification</p>
        </div>

        {status === 'sending' && (
          <p className="text-sm text-brand-text">
            Notifying {contactsWithEmail.length > 1 ? `${contactsWithEmail.length} emergency contacts` : singleContactName || 'your contact'}…
          </p>
        )}
        {status === 'sent' && (
          <p className="text-sm text-brand-text">
            {sentCount > 1 ? (
              <span className="font-semibold">{sentCount} contacts notified</span>
            ) : (
              <>
                Email sent to <span className="font-semibold">{singleContactName}</span>
              </>
            )}
          </p>
        )}
        {status === 'failed' && (
          <p className="text-sm text-brand-text">
            Couldn't send emergency emails right now. Please check contact addresses in Settings.
          </p>
        )}
      </div>
    </Card>
  )
}