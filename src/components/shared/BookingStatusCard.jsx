import { useEffect, useState } from 'react'
import { CheckCircle2, Clock } from 'lucide-react'
import Card from './Card'
import { useEtaCountdown } from '../../utils/useEtaCountdown'
import { useBookingStore } from '../../store/bookingStore'

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function BookingStatusCard({ booking }) {
  const remainingSeconds = useEtaCountdown(booking)
  const { clearBooking } = useBookingStore()
  const [showConfetti, setShowConfetti] = useState(false)

  useEffect(() => {
    if (booking.status !== 'arrived') return

    setShowConfetti(true)

    // Auto-clear this booking 5 seconds after arrival, completing the demo cycle
    const clearTimer = setTimeout(() => {
      clearBooking(booking.id)
    }, 5000)

    return () => clearTimeout(clearTimer)
  }, [booking.status, booking.id, clearBooking])

  const isArrived = booking.status === 'arrived'

  return (
    <Card className={`relative overflow-hidden ${isArrived ? 'border-brand-success bg-green-50' : ''}`}>
      {showConfetti && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              className="absolute w-2 h-2 rounded-sm animate-confetti"
              style={{
                left: `${Math.random() * 100}%`,
                backgroundColor: ['#DC2626', '#2563EB', '#16A34A', '#F59E0B'][i % 4],
                animationDelay: `${Math.random() * 0.4}s`,
              }}
            />
          ))}
        </div>
      )}

      <div className="flex items-center justify-between relative">
        <div>
          <p className="font-semibold text-brand-text text-sm">{booking.service.name}</p>
          <p className="text-xs text-brand-subtext capitalize">{booking.service.type}</p>
        </div>

        {isArrived ? (
          <div className="flex items-center gap-1.5 text-brand-success font-semibold text-sm">
            <CheckCircle2 size={20} className="animate-pop" />
            Arrived
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-brand-secondary font-semibold text-sm">
            <Clock size={16} />
            {formatTime(remainingSeconds)} remaining
          </div>
        )}
      </div>
    </Card>
  )
}