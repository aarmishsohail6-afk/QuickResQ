import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, X, Flame, ShieldCheck, HeartPulse, Clock, ChevronRight } from 'lucide-react'
import { useBookingStore } from '../../store/bookingStore'
import { useRequestStore } from '../../store/requestStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useChatStore } from '../../store/chatStore'

const TYPE_META = {
  fire: { icon: Flame, label: 'Fire', bg: '#FEE2E2', color: '#DC2626' },
  police: { icon: ShieldCheck, label: 'Police', bg: '#DBEAFE', color: '#2563EB' },
  hospital: { icon: HeartPulse, label: 'Ambulance', bg: '#DCFCE7', color: '#16A34A' },
}

// Matches a booked service back to its live request (if one exists) so the
// selection modal can show real status/ETA — same matching key requestStore
// itself relies on, just from the citizen side.
function findRequestForService(requests, service) {
  return (
    requests.find((r) => r.serviceId === service.id) ||
    requests.find((r) => r.servicePhone === service.phone) ||
    null
  )
}

export default function ChatWithResponderButton({ className = '' }) {
  const navigate = useNavigate()
  const { activeBookings } = useBookingStore()
  const requests = useRequestStore((s) => s.requests)
  const userId = useSettingsStore((s) => s.userId)
  const getOrCreateConversation = useChatStore((s) => s.getOrCreateConversation)

  const [modalOpen, setModalOpen] = useState(false)

  // Only bookings tied to a still-open (non-completed) request count as an
  // "active responder" you can chat with — a completed/cleared booking
  // shouldn't let the user open a fresh chat as if help were still coming.
  const chattableEntries = useMemo(() => {
    return activeBookings
      .map((booking) => {
        const request = findRequestForService(requests, booking.service)
        return { booking, request }
      })
      .filter((entry) => entry.request && entry.request.status !== 'Completed')
  }, [activeBookings, requests])

  if (chattableEntries.length === 0) return null

  const openConversation = (entry) => {
    const { booking, request } = entry
    const conversation = getOrCreateConversation({
      bookingId: request.id,
      userId,
      responderId: booking.service.id,
      serviceType: booking.service.type,
      serviceName: booking.service.name,
    })
    if (!conversation) return
    setModalOpen(false)
    navigate(`/responder-chat/${conversation.id}`)
  }

  const handleClick = () => {
    if (chattableEntries.length === 1) {
      openConversation(chattableEntries[0])
    } else {
      setModalOpen(true)
    }
  }

  return (
    <>
      <button
        onClick={handleClick}
        className={`flex items-center gap-2 text-sm font-semibold rounded-xl px-4 py-2.5 cursor-pointer transition-shadow duration-150 hover:shadow-md ${className}`}
        style={{ backgroundColor: '#2563EB', color: '#FFFFFF' }}
      >
        <MessageCircle size={16} />
        Chat with Responder
      </button>

      {modalOpen && (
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
          onClick={() => setModalOpen(false)}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '1rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
              width: '100%',
              maxWidth: 420,
              padding: '1.25rem',
              boxSizing: 'border-box',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-1">
              <p className="font-bold text-base" style={{ color: '#1E2A4A' }}>
                Chat with Responder
              </p>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-brand-subtext hover:bg-brand-surface cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-brand-subtext mb-4">Select a responder to continue</p>

            <div className="flex flex-col gap-2.5">
              {chattableEntries.map((entry) => {
                const { booking, request } = entry
                const meta = TYPE_META[booking.service.type] || TYPE_META.hospital
                const Icon = meta.icon

                return (
                  <button
                    key={booking.id}
                    onClick={() => openConversation(entry)}
                    className="flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left cursor-pointer transition-all duration-150 hover:border-[#2563EB] hover:shadow-[inset_0_0_0_1px_#2563EB]"
                    style={{ borderColor: '#E5E7EB' }}
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: meta.bg }}
                    >
                      <Icon size={18} style={{ color: meta.color }} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold" style={{ color: '#1E2A4A' }}>
                        {meta.label}
                      </p>
                      <p className="text-xs text-brand-subtext truncate">
                        Responder: {booking.service.name}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className="text-[10px] font-bold rounded-full px-2 py-0.5"
                          style={{
                            backgroundColor: booking.status === 'arrived' ? '#DCFCE7' : '#FEF3C7',
                            color: booking.status === 'arrived' ? '#16A34A' : '#92400E',
                          }}
                        >
                          {booking.status === 'arrived' ? 'Arrived' : 'En Route'}
                        </span>
                        {request?.etaMinutes != null && booking.status !== 'arrived' && (
                          <span className="text-[11px] text-brand-subtext flex items-center gap-1">
                            <Clock size={11} />
                            ETA {request.etaMinutes} min
                          </span>
                        )}
                      </div>
                    </div>

                    <ChevronRight size={16} className="shrink-0" style={{ color: '#94A3B8' }} />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </>
  )
}