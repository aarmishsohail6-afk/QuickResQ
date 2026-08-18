import { useState, useEffect } from 'react'
import { Wifi, WifiOff, Menu, Radio, Sunrise, Sun, Sunset, Moon } from 'lucide-react'
import { useResponderStore } from '../../store/responderStore'
import ResponderNotificationBell from './ResponderNotificationBell'

const KARACHI_TZ = 'Asia/Karachi'

function getKarachiHour() {
  return parseInt(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: KARACHI_TZ }).format(new Date()),
    10
  )
}

function getGreeting() {
  const hour = getKarachiHour()
  if (hour >= 5 && hour < 12) return { text: 'Good Morning', Icon: Sunrise }
  if (hour >= 12 && hour < 17) return { text: 'Good Afternoon', Icon: Sun }
  if (hour >= 17 && hour < 21) return { text: 'Good Evening', Icon: Sunset }
  return { text: 'Good Night', Icon: Moon }
}

export default function ResponderHeader({ onOpenMobileNav = () => {} }) {
  const responderId = useResponderStore((s) => s.responderId)
  const responderName = useResponderStore((s) => s.responderName)
  const emergencyServiceName = useResponderStore((s) => s.emergencyServiceName)

  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [greeting, setGreeting] = useState(getGreeting)

  // Explicit JS-based breakpoint (not Tailwind sm:) so this is guaranteed
  // to react correctly regardless of bundler cache / Tailwind config.
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  )

  useEffect(() => {
    const goOnline = () => setIsOnline(true)
    const goOffline = () => setIsOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  // Recompute the greeting periodically so it flips to the next period without a refresh
  useEffect(() => {
    const id = setInterval(() => setGreeting(getGreeting()), 60_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const GreetingIcon = greeting.Icon
  const displayName = responderName?.trim() ? responderName : 'Responder'

  const titleText = isMobile ? `${greeting.text} 👋` : `${greeting.text}, ${displayName} 👋`
  const subText = isMobile
    ? 'Responder Dashboard'
    : (emergencyServiceName?.trim() || 'Emergency Responder Dashboard')

  return (
    <header className="w-full flex items-center justify-between gap-4 px-5 h-20 shrink-0 bg-navy-deep">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onOpenMobileNav}
          className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center shrink-0 hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu size={20} style={{ color: '#FFFFFF' }} />
        </button>

        <div
          className="hidden md:flex w-9 h-9 rounded-lg items-center justify-center shrink-0"
          style={{ backgroundColor: '#F97316' }}
        >
          <GreetingIcon size={17} style={{ color: '#FFFFFF' }} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight whitespace-nowrap" style={{ color: '#FFFFFF' }}>
            {titleText}
          </p>
          <p className="text-[11px] leading-tight truncate" style={{ color: '#94A3B8' }}>
            {subText}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-5 min-w-0">
        {/* Notifications — always visible, same slot as the citizen header. */}
        <div className="-ml-1.5">
          <ResponderNotificationBell />
        </div>

        {/* Vertical divider — bell to Responder ID, matches citizen's bell-to-location divider */}
        <div className="hidden sm:block w-px h-8 shrink-0" style={{ backgroundColor: 'rgba(148, 163, 184, 0.35)' }} />

        <div className="hidden sm:flex items-center gap-2">
          <Radio size={20} style={{ color: '#94A3B8' }} />
          <div className="leading-tight">
            <p className="text-xs font-medium" style={{ color: '#FFFFFF' }}>
              Responder ID
            </p>
            <p className="text-[10px] font-semibold" style={{ color: '#22C55E' }}>
              {responderId || '—'}
            </p>
          </div>
        </div>

        <div className="hidden sm:block w-px h-8 shrink-0" style={{ backgroundColor: 'rgba(148, 163, 184, 0.35)' }} />

        <div className="flex items-center gap-1.5 shrink-0">
          {isOnline ? (
            <Wifi size={15} style={{ color: '#22C55E' }} />
          ) : (
            <WifiOff size={15} style={{ color: '#EF4444' }} />
          )}
          <p className="text-xs font-medium whitespace-nowrap">
            <span style={{ color: '#FFFFFF' }}>Status: </span>
            <span style={{ color: isOnline ? '#22C55E' : '#EF4444' }}>
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </p>
        </div>
      </div>
    </header>
  )
}