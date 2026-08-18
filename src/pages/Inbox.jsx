import { useNavigate } from 'react-router-dom'
import { Inbox as InboxIcon, Flame, ShieldCheck, HeartPulse, Clock, ChevronRight, MessageCircleOff } from 'lucide-react'
import { useChatStore } from '../store/chatStore'
import { useSettingsStore } from '../store/settingsStore'
import mockServices from '../data/mockServices.json'

const TYPE_META = {
  fire: { icon: Flame, label: 'Fire', bg: '#FEE2E2', color: '#DC2626' },
  police: { icon: ShieldCheck, label: 'Police', bg: '#DBEAFE', color: '#2563EB' },
  hospital: { icon: HeartPulse, label: 'Ambulance', bg: '#DCFCE7', color: '#16A34A' },
}

// Resolve the actual station/hospital name from mockServices.json (e.g.
// "Aga Khan Community Health Center") instead of a generic "Ambulance
// Responder" label — falls back gracefully if the responder id is ever
// missing from the catalog.
function resolveResponderName(conversation) {
  if (conversation.serviceName) return conversation.serviceName
  const service = mockServices.find((s) => s.id === conversation.responderId)
  return service?.name || 'Responder'
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return ''
  const diffMs = Date.now() - timestamp
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  return new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

const hoverBorderProps = (baseColor = '#E5E7EB') => ({
  onMouseEnter: (e) => {
    e.currentTarget.style.borderColor = '#2563EB'
    e.currentTarget.style.boxShadow = 'inset 0 0 0 1px #2563EB, 0 2px 10px rgba(37,99,235,0.15)'
  },
  onMouseLeave: (e) => {
    e.currentTarget.style.borderColor = baseColor
    e.currentTarget.style.boxShadow = ''
  },
})

// Empty-state message block. Rendered with an EXPLICIT pixel/rem width via
// inline style (not a Tailwind max-w-* class) on purpose: the surrounding
// card is `flex flex-col items-center`, and under `items-center` a text
// child is sized by "shrink-to-fit" — in some browser layout passes
// (particularly with the responsive hidden/sm:hidden text variants below)
// that resolves to the element's min-content width, i.e. the width of its
// single longest word, which wraps every other word onto its own line.
// `max-w-xs` alone can't fix this because it only caps a *maximum*; it
// does nothing to stop the box from being sized *smaller* than that. An
// inline `width` is an explicit, unambiguous value the browser can't
// shrink-to-fit away, so this is guaranteed to render as a normal
// multi-word paragraph on every device/browser.
function EmptyStateMessage({ desktop, mobile }) {
  return (
    <div style={{ width: '100%', maxWidth: '22rem', margin: '0 auto' }}>
      <p className="hidden sm:block text-xs text-brand-subtext leading-relaxed text-center">
        {desktop}
      </p>
      <p className="sm:hidden text-xs text-brand-subtext leading-relaxed text-center">
        {mobile}
      </p>
    </div>
  )
}

export default function Inbox() {
  const navigate = useNavigate()
  const userId = useSettingsStore((s) => s.userId)
  const getUserConversations = useChatStore((s) => s.getUserConversations)

  // getUserConversations already scopes strictly to this userId and sorts
  // by lastMessageAt (newest first) — see chatStore.js.
  //
  // A citizen can book the SAME responder (e.g. same hospital) across
  // multiple emergencies, which creates a separate conversation per
  // booking. The Inbox should only ever show ONE row per responder — the
  // most recent one — never duplicate rows for the same station. Since the
  // list is already sorted newest-first, the first conversation we see for
  // a given responderId is always the most recent, so a single pass with a
  // seen-set is enough (no need to compare timestamps again).
  const allConversations = getUserConversations(userId)
  const seenResponders = new Set()
  const conversations = []
  for (const c of allConversations) {
    if (seenResponders.has(c.responderId)) continue
    seenResponders.add(c.responderId)
    conversations.push(c)
  }

  const totalUnread = conversations.reduce((sum, c) => sum + (c.userUnreadCount || 0), 0)

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 flex flex-col gap-5">
      {/* Header — mirrors the banner style used across Home/Chat/Disaster */}
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: '#1E2A6E' }}
          >
            <InboxIcon size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              INBOX
            </h1>
            <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              All Your Responder Conversations
            </p>
          </div>
        </div>

        {totalUnread > 0 && (
          <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
            <div
              className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
              style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: '#DC2626' }}
              />
              <div>
                <p className="text-sm font-bold leading-tight" style={{ color: '#DC2626' }}>
                  {totalUnread} unread
                </p>
                <p className="text-xs text-brand-subtext leading-tight">Across all chats</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Conversation list */}
      {conversations.length === 0 ? (
        <div
          className="bg-white rounded-2xl px-6 py-14 w-full flex flex-col items-center gap-3 text-center"
          style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
        >
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center"
            style={{ backgroundColor: '#F3F8FF' }}
          >
            <MessageCircleOff size={26} style={{ color: '#94A3B8' }} />
          </div>
          <p className="text-sm font-bold" style={{ color: '#1E2A4A' }}>
            No conversations yet
          </p>
          <EmptyStateMessage
            desktop="Once you book an emergency service and chat with your responder, your conversations will show up here — even after the emergency is completed."
            mobile="Your conversations will show up here once you book a service."
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {conversations.map((conversation) => {
            const meta = TYPE_META[conversation.serviceType] || TYPE_META.hospital
            const Icon = meta.icon
            const responderName = resolveResponderName(conversation)
            const isClosed = conversation.status === 'closed'
            const unread = conversation.userUnreadCount || 0

            return (
              <button
                key={conversation.id}
                onClick={() => navigate(`/responder-chat/${conversation.id}`)}
                className="text-left bg-white rounded-2xl px-5 py-4 flex items-center gap-4 border cursor-pointer transition-all duration-150"
                style={{
                  boxShadow: '0 8px 24px rgba(0,0,0,0.10)',
                  borderColor: '#E5E7EB',
                  opacity: isClosed ? 0.85 : 1,
                }}
                {...hoverBorderProps()}
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: isClosed ? '#F1F5F9' : meta.bg }}
                >
                  <Icon size={22} style={{ color: isClosed ? '#94A3B8' : meta.color }} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-sm truncate" style={{ color: '#1E2A4A' }}>
                      {responderName}
                    </p>
                    <span
                      className="text-[10px] font-bold rounded-full px-2 py-0.5 shrink-0"
                      style={{ backgroundColor: meta.bg, color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    {isClosed && (
                      <span
                        className="text-[10px] font-bold rounded-full px-2 py-0.5 shrink-0"
                        style={{ backgroundColor: '#F1F5F9', color: '#64748B' }}
                      >
                        Closed
                      </span>
                    )}
                  </div>
                  <p
                    className="text-xs mt-1 truncate"
                    style={{ color: unread > 0 ? '#1E2A4A' : '#64748B', fontWeight: unread > 0 ? 600 : 400 }}
                  >
                    {conversation.lastMessage || 'No messages yet'}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[11px] text-brand-subtext flex items-center gap-1">
                    <Clock size={11} />
                    {formatRelativeTime(conversation.lastMessageAt)}
                  </span>
                  {unread > 0 ? (
                    <span
                      className="min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center text-[11px] font-bold"
                      style={{ backgroundColor: '#DC2626', color: '#FFFFFF' }}
                    >
                      {unread > 99 ? '99+' : unread}
                    </span>
                  ) : (
                    <ChevronRight size={16} style={{ color: '#CBD5E1' }} />
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}