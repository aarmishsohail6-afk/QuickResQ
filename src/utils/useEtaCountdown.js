import { useEffect, useRef, useState } from 'react'

const DEMO_DURATION_MS = 30000 // must match AnimatedUnitMarker's duration

/**
 * Simulates a live ETA countdown tied to a booking's demo animation.
 * Ticks down every second and occasionally jitters +/-30s to mimic traffic.
 */
export function useEtaCountdown(booking) {
  const initialSeconds = booking.service.etaMinutes * 60
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds)
  const jitterRef = useRef(0)

  useEffect(() => {
    if (booking.status === 'arrived') return

    const startTime = booking.bookedAt
    const tick = setInterval(() => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / DEMO_DURATION_MS, 1)
      const base = Math.round(initialSeconds * (1 - progress))
      const withJitter = Math.max(base + jitterRef.current, 0)
      setRemainingSeconds(withJitter)
    }, 1000)

    // Occasionally apply a random +/-30s traffic jitter, every 4-8 real seconds
    let jitterTimeout
    const scheduleJitter = () => {
      const delay = 4000 + Math.random() * 4000
      jitterTimeout = setTimeout(() => {
        const change = Math.random() < 0.5 ? -30 : 30
        jitterRef.current += change
        scheduleJitter()
      }, delay)
    }
    scheduleJitter()

    return () => {
      clearInterval(tick)
      clearTimeout(jitterTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id, booking.status])

  return remainingSeconds
}