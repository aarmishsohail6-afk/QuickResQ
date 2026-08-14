import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Flame, ShieldCheck, HeartPulse, Paperclip, Send, X, MapPin } from 'lucide-react'
import { useChatStore } from '../store/chatStore'
import { useSettingsStore } from '../store/settingsStore'
import { useRequestStore } from '../store/requestStore'
import ChatBubble from '../components/chat/ChatBubble'
import TypingIndicator from '../components/chat/TypingIndicator'
import { createTypingNotifier, subscribeToTyping } from '../utils/typingChannel'

const TYPE_META = {
  fire: { icon: Flame, label: 'Fire Responder', bg: '#DC2626' },
  police: { icon: ShieldCheck, label: 'Police Responder', bg: '#2563EB' },
  hospital: { icon: HeartPulse, label: 'Ambulance Responder', bg: '#16A34A' },
}

const QUICK_CHIPS = ["I'm at the entrance", 'Please hurry', 'I am injured', "I can't see you", 'Where are you?']

const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const MAX_VIDEO_BYTES = 50 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']

function formatDayLabel(ts) {
  const date = new Date(ts)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return 'TODAY'
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'YESTERDAY'
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function ResponderChatPage() {
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const userId = useSettingsStore((s) => s.userId)

  const conversation = useChatStore((s) => s.conversations[conversationId])
  const messages = useChatStore((s) => s.messages[conversationId] || [])
  const sendMessage = useChatStore((s) => s.sendMessage)
  const markConversationRead = useChatStore((s) => s.markConversationRead)
  const isUserAuthorized = useChatStore((s) => s.isUserAuthorized)

  const request = useRequestStore((s) => s.requests.find((r) => r.id === conversation?.bookingId))

  const [draft, setDraft] = useState('')
  const [attachment, setAttachment] = useState(null)
  const [errorMsg, setErrorMsg] = useState(null)
  const [failedSend, setFailedSend] = useState(null)
  const [responderTyping, setResponderTyping] = useState(false)
  const scrollRef = useRef(null)
  const fileInputRef = useRef(null)
  const typingNotifierRef = useRef(null)

  const authorized = conversation ? isUserAuthorized(conversationId, userId) : false

  useEffect(() => {
    if (conversation && authorized) markConversationRead(conversationId, 'user')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, conversation, authorized])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length])

  // Typing indicator: announce this user's typing state and listen for the
  // responder's. Ephemeral only — never touches chatStore/localStorage.
  useEffect(() => {
    if (!conversation || !authorized) return
    typingNotifierRef.current = createTypingNotifier(conversationId, 'user')
    const unsubscribe = subscribeToTyping(conversationId, 'responder', setResponderTyping)
    return () => {
      typingNotifierRef.current?.stop()
      typingNotifierRef.current = null
      setResponderTyping(false)
      unsubscribe()
    }
  }, [conversationId, conversation, authorized])

  if (!conversation || !authorized) {
    return <UnavailableState onBack={() => navigate('/')} />
  }

  const meta = TYPE_META[conversation.serviceType] || TYPE_META.hospital
  const Icon = meta.icon
  const isClosed = conversation.status === 'closed' || request?.status === 'Completed'

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrorMsg('Unsupported file type. Use JPG, PNG, WEBP, MP4, WEBM or MOV.')
      e.target.value = ''
      return
    }
    const isImage = file.type.startsWith('image/')
    const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES
    if (file.size > maxBytes) {
      setErrorMsg(`File is too large. Max ${isImage ? '8MB' : '50MB'}.`)
      e.target.value = ''
      return
    }
    setErrorMsg(null)
    setAttachment({ url: URL.createObjectURL(file), type: isImage ? 'image' : 'video' })
    e.target.value = ''
  }

  const doSend = ({ text, attachment: att }) => {
    const result = sendMessage({
      conversationId,
      senderId: userId,
      senderType: 'user',
      messageType: att ? att.type : 'text',
      text: text || '',
      mediaUrl: att ? att.url : null,
      mediaType: att ? att.type : null,
    })
    if (!result) setFailedSend({ text, attachment: att })
    else setFailedSend(null)
  }

  const handleSend = (overrideText) => {
    const text = (overrideText ?? draft).trim()
    if (!text && !attachment) return
    if (isClosed) return
    doSend({ text, attachment })
    typingNotifierRef.current?.stop()
    setAttachment(null)
    setDraft('')
  }

  const handleDraftChange = (value) => {
    setDraft(value)
    typingNotifierRef.current?.(value)
  }

  const retrySend = () => {
    if (!failedSend) return
    doSend(failedSend)
  }

  const grouped = []
  let lastDay = null
  for (const m of messages) {
    const day = formatDayLabel(m.createdAt)
    if (day !== lastDay) {
      grouped.push({ type: 'separator', label: day, key: `sep-${m.id}` })
      lastDay = day
    }
    grouped.push({ type: 'message', message: m, key: m.id })
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col" style={{ height: 'calc(100dvh - 5rem)' }}>
      <ChatHeader
        onBack={() => navigate('/')}
        Icon={Icon}
        color={meta.bg}
        title={meta.label}
        subtitle={`Responder: ${conversation.serviceName || conversation.responderId}`}
        statusLabel={isClosed ? 'Closed' : request?.status === 'Completed' ? 'Arrived' : 'En Route'}
        isClosed={isClosed}
      />

      {request?.emergencyPos && (
        <button
          onClick={() => navigate('/')}
          className="shrink-0 mt-2 flex items-center gap-2 text-xs font-semibold rounded-xl px-3 py-2 border w-fit cursor-pointer hover:bg-brand-surface"
          style={{ borderColor: '#DCE7FA', color: '#2563EB' }}
        >
          <MapPin size={13} />
          View Emergency Location on Map
        </button>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto py-4 flex flex-col gap-3">
        {grouped.length === 0 && (
          <p className="text-center text-xs text-brand-subtext mt-8">
            No messages yet. Say hello to your responder.
          </p>
        )}
        {grouped.map((item) =>
          item.type === 'separator' ? (
            <DaySeparator key={item.key} label={item.label} />
          ) : (
            <ChatBubble key={item.key} message={item.message} isMine={item.message.senderType === 'user'} />
          )
        )}
        {responderTyping && <TypingIndicator label="Responder is typing…" />}
      </div>

      {isClosed ? (
        <ClosedBanner />
      ) : (
        <Composer
          draft={draft}
          setDraft={handleDraftChange}
          attachment={attachment}
          setAttachment={setAttachment}
          errorMsg={errorMsg}
          failedSend={failedSend}
          onRetry={retrySend}
          onFileSelect={handleFileSelect}
          fileInputRef={fileInputRef}
          onSend={handleSend}
          chips={QUICK_CHIPS}
        />
      )}
    </div>
  )
}

// ---- Shared presentational bits (kept local so this file is drop-in complete) ----

function ChatHeader({ onBack, Icon, color, title, subtitle, statusLabel, isClosed }) {
  return (
    <div
      className="rounded-2xl border px-4 py-3 flex items-center gap-3 shrink-0"
      style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
    >
      <button
        onClick={onBack}
        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
        style={{ backgroundColor: '#1E2A6E' }}
        aria-label="Back"
      >
        <ArrowLeft size={18} style={{ color: '#FFFFFF' }} />
      </button>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: color }}>
        <Icon size={20} style={{ color: '#FFFFFF' }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold truncate" style={{ color: '#1E2A4A' }}>{title}</p>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-brand-subtext truncate">{subtitle}</span>
          <span className="inline-flex items-center gap-1 font-semibold shrink-0" style={{ color: isClosed ? '#64748B' : '#16A34A' }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: isClosed ? '#94A3B8' : '#16A34A' }} />
            {statusLabel}
          </span>
        </div>
      </div>
    </div>
  )
}

function DaySeparator({ label }) {
  return (
    <div className="flex items-center gap-3 my-1">
      <div className="flex-1 h-px" style={{ backgroundColor: '#E5E7EB' }} />
      <span className="text-[10px] font-bold tracking-wide text-brand-subtext">{label}</span>
      <div className="flex-1 h-px" style={{ backgroundColor: '#E5E7EB' }} />
    </div>
  )
}

function ClosedBanner() {
  return (
    <div
      className="rounded-2xl border px-4 py-3 text-center text-xs font-semibold shrink-0"
      style={{ backgroundColor: '#F1F5F9', borderColor: '#E2E8F0', color: '#64748B' }}
    >
      Emergency Completed — This conversation is now closed.
    </div>
  )
}

function UnavailableState({ onBack }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-16 text-center">
      <p className="text-sm font-semibold text-brand-subtext mb-4">This conversation is unavailable.</p>
      <button
        onClick={onBack}
        className="text-sm font-semibold rounded-xl px-4 py-2.5 text-white cursor-pointer"
        style={{ backgroundColor: '#2563EB' }}
      >
        Go Home
      </button>
    </div>
  )
}

function Composer({ draft, setDraft, attachment, setAttachment, errorMsg, failedSend, onRetry, onFileSelect, fileInputRef, onSend, chips }) {
  return (
    <div className="shrink-0 flex flex-col gap-2 pt-2">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {chips.map((chip) => (
          <button
            key={chip}
            onClick={() => onSend(chip)}
            className="shrink-0 text-xs font-semibold rounded-full px-3 py-1.5 border cursor-pointer whitespace-nowrap"
            style={{ borderColor: '#DCE7FA', color: '#2563EB', backgroundColor: '#F3F8FF' }}
          >
            {chip}
          </button>
        ))}
      </div>

      {errorMsg && <p className="text-xs font-semibold" style={{ color: '#DC2626' }}>{errorMsg}</p>}
      {failedSend && (
        <div className="flex items-center justify-between text-xs font-semibold rounded-xl px-3 py-2" style={{ backgroundColor: '#FEE2E2', color: '#B91C1C' }}>
          <span>Message failed to send.</span>
          <button onClick={onRetry} className="underline cursor-pointer">Retry</button>
        </div>
      )}

      {attachment && (
        <div className="relative inline-block w-fit">
          {attachment.type === 'image' ? (
            <img src={attachment.url} alt="preview" className="h-20 rounded-xl object-cover" />
          ) : (
            <video src={attachment.url} className="h-20 rounded-xl" />
          )}
          <button
            onClick={() => setAttachment(null)}
            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white flex items-center justify-center shadow cursor-pointer"
            aria-label="Remove attachment"
          >
            <X size={12} />
          </button>
        </div>
      )}

      <div className="rounded-2xl border px-3 py-2 flex items-center gap-2" style={{ borderColor: '#E5E7EB', backgroundColor: '#FFFFFF' }}>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer hover:bg-brand-surface"
          aria-label="Attach media"
        >
          <Paperclip size={18} style={{ color: '#64748B' }} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
          onChange={onFileSelect}
          className="hidden"
        />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSend()}
          placeholder="Type a message..."
          className="flex-1 text-sm outline-none bg-transparent min-w-0"
        />
        <button
          onClick={() => onSend()}
          disabled={!draft.trim() && !attachment}
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ backgroundColor: '#2563EB' }}
          aria-label="Send"
        >
          <Send size={16} style={{ color: '#FFFFFF' }} />
        </button>
      </div>
    </div>
  )
}