import { Check, CheckCheck } from 'lucide-react'

function formatMessageTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export default function ChatBubble({ message, isMine }) {
  return (
    <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
      {/* Bubble shape matches Chat.jsx's AI-assistant bubbles exactly:
          rounded-2xl with one sharp corner on the sender's side
          (rounded-br-sm for mine, rounded-bl-sm for theirs). */}
      <div
        className={`animate-bubble-in max-w-[80%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
          isMine ? 'text-white rounded-br-sm' : 'text-brand-text rounded-bl-sm'
        }`}
        style={
          isMine
            ? { backgroundColor: '#2563EB' }
            : { backgroundColor: '#F3F8FF', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }
        }
      >
        {message.messageType === 'image' && (
          <img
            src={message.mediaUrl}
            alt="attachment"
            className="rounded-xl max-h-52 w-full object-cover mb-1 cursor-pointer"
            onClick={() => window.open(message.mediaUrl, '_blank')}
          />
        )}
        {message.messageType === 'video' && (
          <video src={message.mediaUrl} controls className="rounded-xl max-h-52 w-full mb-1" />
        )}
        {message.text && <p className="leading-relaxed whitespace-pre-wrap">{message.text}</p>}
      </div>

      {/* Timestamp (+ read receipt for my own messages) OUTSIDE and below
          the bubble — matches Chat.jsx's timestamp placement exactly. */}
      <div className="flex items-center gap-1 mt-1 px-1">
        <span className="text-[11px] text-brand-subtext">{message.timeLabel || formatMessageTime(message.createdAt)}</span>
        {isMine && (
          <>
            {message.status === 'read' ? (
              <CheckCheck size={13} strokeWidth={2.5} style={{ color: '#2563EB' }} />
            ) : message.status === 'delivered' ? (
              <CheckCheck size={13} strokeWidth={2.5} style={{ color: '#94A3B8' }} />
            ) : (
              <Check size={13} strokeWidth={2.5} style={{ color: '#94A3B8' }} />
            )}
          </>
        )}
      </div>
    </div>
  )
}