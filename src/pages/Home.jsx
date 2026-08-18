import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { LifeBuoy, Pill, HeartPulse, CloudRain, Siren, MapPin, WifiOff, CheckCircle2, X, AlertCircle } from 'lucide-react'
import fire from '../assets/fire.png'
import police from '../assets/police.png'
import ambulance from '../assets/ambulance.png'
import Button from '../components/shared/Button'
import ServiceList from '../components/shared/ServiceList'
import BookingStatusCard from '../components/shared/BookingStatusCard'
import MapView from '../components/map/MapView'
import { useBookingStore } from '../store/bookingStore'
import { useRequestStore } from '../store/requestStore'
import { useSettingsStore } from '../store/settingsStore'
import { getRankedServices } from '../utils/getRankedServices'
import { emergencyTypeMap } from '../utils/serviceTypeMap'
import NotifyContactCard from '../components/shared/NotifyContactCard'
import { useOfflineBookingQueue } from '../utils/useOfflineBookingQueue'
import { getServiceDisplayName } from '../utils/emergencyLabels'
import { createNotification } from '../utils/notificationService'
import ChatWithResponderButton from '../components/chat/ChatWithResponderButton'



const emergencyTypes = [
  { label: 'Fire', image: fire, bg: '#FF8500', hoverBg: '#E67600' },
  { label: 'Police', image: police, bg: '#2F4BA5', hoverBg: '#25397F' },
  { label: 'Ambulance', image: ambulance, bg: '#E61B23', hoverBg: '#C4151C' },
]

const quickLinks = [
  { label: 'Pharmacy', subtitle: 'Find nearby pharmacies', to: '/pharmacy', icon: Pill },
  { label: 'First-Aid Guide', subtitle: 'Learn first-aid steps', to: '/firstaid', icon: HeartPulse },
  { label: 'Disaster Mode', subtitle: 'Alerts & safety info', to: '/disaster-mode', icon: CloudRain },
]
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

const NOTIFIED_BOOKING_IDS_KEY = 'quickresq-notified-toast-booking-ids'

// Module-scope (not component-scope) guard, keyed by INDIVIDUAL booking id
// rather than by a "batch key" of currently-active booking ids. This is
// the important part: a batch key built from activeBookings.map(id).join()
// changes the instant one booking clears from the list (e.g. 5s after
// BookingStatusCard marks it 'arrived'), which used to produce a brand
// new, never-before-seen key — so the old batch-key guard would let a
// second toast/notification through for the SAME already-notified
// booking, right as the ride completed. Keying by individual booking id
// means once an id has been resolved, it can never fire again, no matter
// how the surrounding active-bookings list reshapes afterward.
// Seeded from sessionStorage so it also survives a remount of Home within
// the same tab session.
const firedToastBookingIds = new Set(
  (() => {
    if (typeof window === 'undefined') return []
    try {
      return JSON.parse(window.sessionStorage.getItem(NOTIFIED_BOOKING_IDS_KEY) || '[]')
    } catch {
      return []
    }
  })()
)

function persistFiredToastBookingIds() {
  if (typeof window === 'undefined') return
  window.sessionStorage.setItem(NOTIFIED_BOOKING_IDS_KEY, JSON.stringify([...firedToastBookingIds]))
}

export default function Home() {
  const navigate = useNavigate()
  const location = useLocation()
  const { userCoords, locationSource, manualAddress, activeBookings, addBookings, clearAllBookings } = useBookingStore()
  const { isOffline, queueBooking } = useOfflineBookingQueue(addBookings)
  const createRequest = useRequestStore((s) => s.createRequest)
  const { userName, userPhone, userId } = useSettingsStore()
  const [selectedLabels, setSelectedLabels] = useState([])
  const [selectedServiceIds, setSelectedServiceIds] = useState([])
  const [showBookedRoutes, setShowBookedRoutes] = useState(false)
  const [routeSession, setRouteSession] = useState(0)
  const [pendingAiReport, setPendingAiReport] = useState(null)
  const mapRef = useRef(null)
  const serviceListRef = useRef(null)
  // Re-entrancy guard for handleBook: blocks a second execution from
  // starting while one is already in progress.
  const isBookingInFlightRef = useRef(false)

  useEffect(() => {
    if (location.state?.preselect?.length) {
      setSelectedLabels(location.state.preselect)
      if (location.state.aiReport) {
        setPendingAiReport(location.state.aiReport)
      }
      window.history.replaceState({}, '')
      setTimeout(() => {
        serviceListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    }
  }, [])


  const toggleType = (label) => {
    setSelectedLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    )
  }

  const toggleServiceSelection = (service) => {
    setSelectedServiceIds((prev) =>
      prev.includes(service.id) ? prev.filter((id) => id !== service.id) : [...prev, service.id]
    )
  }

  const rankedByType = selectedLabels.map((label) => ({
    label,
    services: userCoords ? getRankedServices(userCoords, emergencyTypeMap[label]).slice(0, 3) : [],
  }))

  const allRankedServices = rankedByType.flatMap((g) => g.services)
  const selectedServices = allRankedServices.filter((s) => selectedServiceIds.includes(s.id))

  const bookedUnits = activeBookings.map((b) => b.service)
  const mapFocusServices = bookedUnits.length > 0 ? bookedUnits : selectedServices

  const scrollToMap = () => {
    setTimeout(() => {
      mapRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 150)
  }

  const [notifyStatuses, setNotifyStatuses] = useState({})
  const [notifyToast, setNotifyToast] = useState(null)

  const handleNotifyStatus = (bookingId, status, sentCount) => {
    setNotifyStatuses((prev) => ({ ...prev, [bookingId]: { status, sentCount } }))
  }

  useEffect(() => {
    const ids = activeBookings.map((b) => b.id)
    if (ids.length === 0) return

    // Only ever look at bookings that haven't already been resolved. Once
    // a booking id is added to firedToastBookingIds, it's permanently
    // excluded — even after it disappears from activeBookings (ride
    // completed + auto-cleared) and later reappears in a differently-
    // shaped active-bookings array alongside other bookings.
    const pendingIds = ids.filter((id) => !firedToastBookingIds.has(id))
    if (pendingIds.length === 0) return

    const pendingEntries = pendingIds.map((id) => notifyStatuses[id])
    const allResolved = pendingEntries.every((e) => e && e.status !== 'sending')
    if (!allResolved) return

    // Claim these ids immediately, before deciding what (if anything) to
    // show — so this exact set of ids can never be re-evaluated again,
    // regardless of how many times this effect re-runs afterward.
    pendingIds.forEach((id) => firedToastBookingIds.add(id))
    persistFiredToastBookingIds()

    const anySent = pendingEntries.some((e) => e.status === 'sent')
    const anyFailed = pendingEntries.some((e) => e.status === 'failed')
    const allNoContact = pendingEntries.every((e) => e.status === 'no-contact')

    if (allNoContact) return

    const batchKey = pendingIds.join(',')

    if (anySent) {
      const result = createNotification({
        userId,
        type: 'emergency-contact',
        title: 'Emergency Contact Notified',
        message: 'Your emergency contacts have been notified about your emergency request.',
        relatedId: `${batchKey}-${Date.now()}`,
        relatedType: 'booking',
      })
      // Extra safety net: if the notification store itself decided this
      // was a duplicate (e.g. an identical event fired moments ago from
      // some other path), stay completely silent — no toast, and nothing
      // new on the bell — rather than showing the user something they
      // already saw.
      if (!result?._isDuplicate) {
        setNotifyToast({
          type: 'sent',
          message: 'Emergency Contacts notified!',
        })
      }
    } else if (anyFailed) {
      setNotifyToast({
        type: 'failed',
        message: "Couldn't send emergency emails. Check contacts in Settings.",
      })
    }

    window.clearTimeout(handleNotifyStatus._t)
    handleNotifyStatus._t = window.setTimeout(() => setNotifyToast(null), 5000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifyStatuses, activeBookings])

  const createRequestsForBooking = (services) => {
    const reporterAddress = locationSource === 'manual' ? manualAddress : null

    services.forEach((service) => {
      createRequest({
        service,
        userCoords,
        reporterName: userName,
        reporterPhone: userPhone,
        reporterAddress,
        aiReport: pendingAiReport,
        reporterUserId: userId,
      })
    })
  }

  const handleBook = async () => {
    if (selectedServices.length === 0) return
    if (isBookingInFlightRef.current) return
    isBookingInFlightRef.current = true

    try {
      if (!navigator.onLine) {
        clearAllBookings()
        setNotifyStatuses({})
        await queueBooking(selectedServices)
        createRequestsForBooking(selectedServices)
        setShowBookedRoutes(true)
        setRouteSession((session) => session + 1)
        setSelectedLabels([])
        setSelectedServiceIds([])
        setPendingAiReport(null)
        scrollToMap()
        return
      }

      clearAllBookings()
      setNotifyStatuses({})
      addBookings(selectedServices)
      createRequestsForBooking(selectedServices)
      setShowBookedRoutes(true)
      setRouteSession((session) => session + 1)
      setSelectedLabels([])
      setSelectedServiceIds([])
      setPendingAiReport(null)
      scrollToMap()
    } finally {
      isBookingInFlightRef.current = false
    }
  }


  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5 relative">
      {/* Offline booking banner */}
      {isOffline && (
        <div
          className="rounded-2xl border px-4 py-3 flex items-center gap-2.5"
          style={{ backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }}
        >
          <WifiOff size={18} className="shrink-0" style={{ color: '#B45309' }} />
          <p className="text-sm font-medium" style={{ color: '#7C4A03' }}>
            No connection — your request will be sent automatically once you're back online.
          </p>
        </div>
      )}

      {/* Top banner — mirrors Disaster Mode header */}
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: '#1E2A6E' }}
          >
            <Siren size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              EMERGENCY HOME
            </h1>
            <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Get Help Fast — Fire, Police &amp; Ambulance Nearby
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <MapPin size={20} style={{ color: '#16A34A' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#16A34A' }}>
                {!userCoords ? 'GPS Waiting' : locationSource === 'manual' ? 'Location Set' : 'GPS Active'}
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Location Tracking On</p>
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <LifeBuoy size={20} style={{ color: '#EA580C' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#EA580C' }}>
                Services Connected
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Rescue teams ready</p>
            </div>
          </div>
        </div>
      </div>

      {/* Emergency type buttons */}
      <div
        ref={serviceListRef}
        className="bg-white rounded-2xl px-6 py-5"
        style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
      >
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <Siren size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              What's The Emergency?
            </h2>
          </div>
          <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
            Tap One Or More To Find The Nearest Help
          </p>
        </div>

        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        <div className="flex flex-col gap-3 sm:grid sm:grid-cols-3">
          {emergencyTypes.map(({ label, image, bg, hoverBg }) => (
            <button
              key={label}
              onClick={() => toggleType(label)}
              style={{ backgroundColor: bg }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = hoverBg)}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = bg)}
              className={`text-white rounded-2xl flex flex-row sm:flex-col items-center gap-3 sm:gap-1 px-4 py-3 sm:py-7 shadow-sm transition-colors duration-150 active:scale-95 ${
                selectedLabels.includes(label) ? 'ring-4 ring-offset-2 ring-brand-text/20' : ''
              }`}
            >
              <img src={image} alt={label} className="w-11 h-11 sm:w-[4.5rem] sm:h-[4.5rem] object-contain shrink-0" />
              <span className="font-semibold text-base sm:text-lg">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Ranked lists for each selected type — pick specific units */}
      {selectedLabels.length > 0 && (
        <div
          className="bg-white rounded-2xl border-2 px-5 py-4 flex flex-col gap-5"
          style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
        >
          {!userCoords ? (
            <p className="text-sm text-brand-subtext text-center py-2">
              Waiting for your location to rank nearby services…
            </p>
          ) : (
            rankedByType.map(({ label, services }) => (
              <div key={label}>
                <p className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color: '#2563EB' }}>
                  Nearest {getServiceDisplayName(label)}
                </p>
                <ServiceList
                  services={services}
                  label={label.toLowerCase()}
                  selectable
                  selectedIds={selectedServiceIds}
                  onToggleSelect={toggleServiceSelection}
                />
              </div>
            ))
          )}

          <div className="flex gap-3">
            <Button
              variant="danger"
              className="flex-1 justify-center"
              disabled={selectedServices.length === 0}
              onClick={handleBook}
            >
              Book {selectedServices.length > 0 ? `${selectedServices.length} Unit${selectedServices.length > 1 ? 's' : ''}` : ''}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setSelectedLabels([])
                setSelectedServiceIds([])
                setPendingAiReport(null)
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Active bookings — live ETA countdown + arrival state */}
      {activeBookings.length > 0 && (
        <div
          className="bg-white rounded-2xl border-2 px-5 py-4 flex flex-col gap-3"
          style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide" style={{ color: '#2563EB' }}>
              {activeBookings.length} unit{activeBookings.length > 1 ? 's' : ''} dispatched
            </p>
            <button
              onClick={() => {
                clearAllBookings()
                setShowBookedRoutes(false)
                setRouteSession((session) => session + 1)
                setNotifyStatuses({})
              }}
              className="text-xs font-semibold"
              style={{ color: '#2563EB' }}
            >
              Clear all
            </button>
          </div>
          {activeBookings.map((booking) => (
            <div key={booking.id} className="flex flex-col gap-2">
              <BookingStatusCard booking={booking} />
              <NotifyContactCard
                booking={booking}
                userCoords={userCoords}
                onStatusChange={handleNotifyStatus}
              />
            </div>
          ))}
        </div>
      )}

      {/* SOS / not sure button — smaller footprint + smaller text on mobile */}
      <button
        onClick={() => navigate('/chat')}
        className="w-full rounded-2xl flex items-center justify-center gap-2 py-2.5 sm:py-4 font-semibold text-sm sm:text-lg cursor-pointer transition-all duration-150"
        style={{ backgroundColor: '#F3F8FF', border: '2px solid #2563EB', color: '#2563EB' }}
        onMouseEnter={(e) => {
          e.currentTarget.style.boxShadow = '0 4px 14px rgba(37,99,235,0.25)'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.boxShadow = 'none'
        }}
      >
        <LifeBuoy size={18} className="sm:hidden" />
        <LifeBuoy size={22} className="hidden sm:block" />
        SOS — Not Sure What I Need?
      </button>

      {/* Quick links row */}
      <div className="hidden sm:grid sm:grid-cols-3 gap-3">
        {quickLinks.map(({ label, subtitle, to, icon: Icon }) => (
          <button
            key={label}
            onClick={() => navigate(to)}
            className="text-left bg-white rounded-2xl p-5 flex items-center gap-3 border cursor-pointer transition-all duration-150"
            style={{ boxShadow: '0 8px 20px rgba(0,0,0,0.10)', borderColor: '#E5E7EB' }}
            {...hoverBorderProps()}
          >
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: '#DCE7FA' }}
            >
              <Icon size={22} strokeWidth={2} style={{ color: '#2563EB' }} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate" style={{ color: '#1E2A4A' }}>{label}</p>
              <p className="text-xs mt-0.5" style={{ color: '#64748B' }}>{subtitle}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Map */}
      <div
        ref={mapRef}
        className="bg-white rounded-2xl px-6 py-5"
        style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
      >
        <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 mb-0.5">
            <MapPin size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Nearby Services
            </h2>
          </div>

          {/* Chat with Responder — only rendered when there's at least one
              active booking with an open (non-completed) request. The
              component itself returns null otherwise, so this slot simply
              stays empty rather than showing a disabled state. */}
          <ChatWithResponderButton />
        </div>
        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />
        <div className="rounded-xl overflow-hidden">
          <MapView
            height="21.5rem"
            focusServices={mapFocusServices}
            showActiveRoutes={showBookedRoutes}
            routeSession={routeSession}
          />
        </div>
      </div>

      {/* Notification toast — top-right, mirrors "Product Delivered" toast style */}
      {notifyToast && (
        <div
          className="fixed top-5 right-5 z-50 flex items-center gap-3 rounded-r-2xl rounded-l-md border px-4 py-3 shadow-xl overflow-hidden"
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: notifyToast.type === 'failed' ? '#FCA5A5' : '#F3D4B8',
            boxShadow:
              notifyToast.type === 'failed'
                ? '0 8px 30px rgba(220,38,38,0.15), 0 2px 8px rgba(0,0,0,0.08)'
                : '0 8px 30px rgba(184, 82, 2, 0.15), 0 2px 8px rgba(0,0,0,0.08)',
            minWidth: '260px',
            maxWidth: '340px',
            animation: 'slideInRight 0.25s cubic-bezier(0.34,1.56,0.64,1)',
          }}
        >
          <div
            className="absolute left-0 top-0 bottom-0 w-1"
            style={{ backgroundColor: notifyToast.type === 'failed' ? '#DC2626' : '#B85202' }}
          />

          <div
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: notifyToast.type === 'failed' ? '#FEE2E2' : '#FDECE0' }}
          >
            {notifyToast.type === 'failed' ? (
              <AlertCircle size={16} style={{ color: '#DC2626' }} />
            ) : (
              <CheckCircle2 size={16} style={{ color: '#B85202' }} />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: '#232762' }}>
              Notification
            </p>
            <p className="text-xs text-brand-subtext mt-0.5 truncate">{notifyToast.message}</p>
          </div>

          <button
            onClick={() => setNotifyToast(null)}
            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-gray-100"
            style={{ color: '#9CA3AF' }}
            aria-label="Dismiss"
          >
            <X size={13} />
          </button>

          <style>{`
            @keyframes slideInRight {
              from { opacity: 0; transform: translateX(24px) scale(0.95); }
              to   { opacity: 1; transform: translateX(0)    scale(1);    }
            }
          `}</style>
        </div>
      )}
    </div>
  )
}