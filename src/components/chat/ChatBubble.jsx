export default function ChatBubble({ message, isMine }) {
  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div
        className="max-w-[75%] rounded-2xl px-3.5 py-2.5 chat-bubble-in"
        style={{
          backgroundColor: isMine ? '#2563EB' : '#F1F5F9',
          color: isMine ? '#FFFFFF' : '#1E2A4A',
          borderBottomRightRadius: isMine ? '0.25rem' : '1rem',
          borderBottomLeftRadius: isMine ? '1rem' : '0.25rem',
        }}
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
        {message.text && <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.text}</p>}

        <div className="flex items-center justify-end gap-1 mt-1">
          <span className="text-[10px]" style={{ color: isMine ? 'rgba(255,255,255,0.7)' : '#94A3B8' }}>
            {message.timeLabel}
          </span>
          {isMine && (
            <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.7)' }}>
              {message.status === 'read' ? '✓✓' : message.status === 'delivered' ? '✓✓' : '✓'}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}