import { useState, useEffect } from 'react'
import { Sun, MapPin, Wifi, WifiOff, Menu } from 'lucide-react'
import { useSettingsStore } from '../../store/settingsStore'
import { useBookingStore } from '../../store/bookingStore'
import { useResponderStore } from '../../store/responderStore'
import NotificationBell from '../notifications/NotificationBell'
function getPakistanGreeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Karachi',
    }).format(new Date())
  )

  if (hour >= 5 && hour < 12) return 'Good Morning'
  if (hour >= 12 && hour < 17) return 'Good Afternoon'
  if (hour >= 17 && hour < 21) return 'Good Evening'
  return 'Good Night'
}

export default function Header({ onOpenMobileNav = () => {} }) {
   const userName = useSettingsStore((s) => s.userName)
  const responderMode = useSettingsStore((s) => s.responderMode)
   const userCoords = useBookingStore((s) => s.userCoords)
  const responderName = useResponderStore((s) => s.responderName)
  const responderId = useResponderStore((s) => s.responderId)

  const [greeting, setGreeting] = useState(getPakistanGreeting())
  const [isOnline, setIsOnline] = useState(navigator.onLine)

  useEffect(() => {
    const interval = setInterval(() => setGreeting(getPakistanGreeting()), 60 * 1000)
    return () => clearInterval(interval)
  }, [])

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

  const gpsActive = Boolean(userCoords)
  const displayName = responderMode ? (responderName || 'Responder') : userName
  const initial = (displayName || 'G').trim().charAt(0).toUpperCase()

  return (
    <header className="w-full flex items-center justify-between gap-4 px-5 h-20 shrink-0 bg-navy-deep">
      {/* Greeting */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onOpenMobileNav}
          className="md:hidden w-9 h-9 rounded-lg flex items-center justify-center shrink-0 hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu size={20} style={{ color: '#FFFFFF' }} />
        </button>

        {responderMode ? (
          <div
            className="hidden md:flex w-9 h-9 rounded-full items-center justify-center shrink-0 font-bold text-sm text-white"
            style={{ backgroundColor: '#2563EB' }}
          >
            {initial}
          </div>
        ) : (
          <div
            className="hidden md:flex w-9 h-9 rounded-lg items-center justify-center shrink-0"
            style={{ backgroundColor: '#1E2A6E' }}
          >
            <Sun size={17} style={{ color: '#FBBF24' }} />
          </div>
        )}
        <div className="min-w-0">
         <p className="text-sm font-semibold leading-tight whitespace-nowrap" style={{ color: '#FFFFFF' }}>
            {greeting}<span className="hidden sm:inline">, {displayName}</span> 👋
          </p>
          <p className="text-[11px] leading-tight truncate" style={{ color: '#94A3B8' }}>
            {responderMode ? (responderId || 'Responder ID pending') : 'Stay safe. Tap for Help.'}
          </p>
        </div>
      </div>

      {/* Right cluster — status pushed to the far right */}
      <div className="flex items-center gap-5 min-w-0">

        {/* Notifications — always visible, sits before GPS status. Nudged left slightly. */}
        <div className="-ml-1.5">
          <NotificationBell />
        </div>

        {/* Vertical divider — bell to location, matches location-to-status divider below */}
        <div className="hidden sm:block w-px h-8 shrink-0" style={{ backgroundColor: 'rgba(148, 163, 184, 0.35)' }} />

        {/* Location + GPS */}
        <div className="hidden sm:flex items-center gap-2">
          <MapPin size={20} style={{ color: '#94A3B8' }} />
          <div className="leading-tight">
            <p className="text-xs font-medium" style={{ color: '#FFFFFF' }}>
              Karachi, Pakistan
            </p>
            <p
              className="text-[10px] font-semibold"
              style={{ color: gpsActive ? '#22C55E' : '#EF4444' }}
            >
              {gpsActive ? 'GPS Active' : 'GPS Inactive'}
            </p>
          </div>
        </div>

        {/* Vertical divider — location to status */}
        <div className="hidden sm:block w-px h-8 shrink-0" style={{ backgroundColor: 'rgba(148, 163, 184, 0.35)' }} />

        {/* Online / Offline status — anchored to the far right edge */}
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