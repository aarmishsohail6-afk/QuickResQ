export default function TypingIndicator({ label }) {
  return (
    <div className="flex justify-start">
      <div
        className="rounded-2xl px-4 py-3 flex items-center gap-2"
        style={{ backgroundColor: '#F1F5F9', borderBottomLeftRadius: '0.25rem' }}
      >
        <span className="text-xs text-brand-subtext">{label}</span>
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-1.5 h-1.5 rounded-full typing-dot"
              style={{ backgroundColor: '#94A3B8', animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </span>
      </div>
    </div>
  )
}