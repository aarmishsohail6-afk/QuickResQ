import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { LifeBuoy, Pill, HeartPulse, CloudRain, Siren, MapPin, WifiOff } from 'lucide-react'
import fire from '../assets/fire.png'
import police from '../assets/police.png'
import ambulance from '../assets/ambulance.png'
import Card from '../components/shared/Card'
import Button from '../components/shared/Button'
import ServiceList from '../components/shared/ServiceList'
import BookingStatusCard from '../components/shared/BookingStatusCard'
import MapView from '../components/map/MapView'
import { useBookingStore } from '../store/bookingStore'
import { getRankedServices } from '../utils/getRankedServices'
import { emergencyTypeMap } from '../utils/serviceTypeMap'
import NotifyContactCard from '../components/shared/NotifyContactCard'
import { useOfflineBookingQueue } from '../utils/useOfflineBookingQueue'
import { getServiceDisplayName } from '../utils/emergencyLabels'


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
const HOVERABLE_BLOCK_CLASS =
  'cursor-pointer transition-all duration-150 hover:border-[#2563EB] hover:shadow-[inset_0_0_0_1px_#2563EB,0_2px_10px_rgba(37,99,235,0.15)]'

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


export default function Home() {
  const navigate = useNavigate()
const { userCoords, locationSource, activeBookings, addBookings, clearAllBookings } = useBookingStore()
  const { isOffline, queueBooking } = useOfflineBookingQueue(addBookings)
  const [selectedLabels, setSelectedLabels] = useState([])
  const [selectedServiceIds, setSelectedServiceIds] = useState([])
  const mapRef = useRef(null)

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

  const handleBook = async () => {
    if (selectedServices.length === 0) return

    if (!navigator.onLine) {
      await queueBooking(selectedServices)
      setSelectedLabels([])
      setSelectedServiceIds([])
      scrollToMap()
      return
    }

    addBookings(selectedServices)
    setSelectedLabels([])
    setSelectedServiceIds([])
    scrollToMap()
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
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
            <button onClick={clearAllBookings} className="text-xs font-semibold" style={{ color: '#2563EB' }}>
              Clear all
            </button>
          </div>
          {activeBookings.map((booking) => (
            <div key={booking.id} className="flex flex-col gap-2">
              <BookingStatusCard booking={booking} />
              <NotifyContactCard booking={booking} userCoords={userCoords} />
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
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <MapPin size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Nearby Services
            </h2>
          </div>
        </div>
        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />
        <div className="rounded-xl overflow-hidden">
          <MapView height="21.5rem" focusServices={mapFocusServices} />
        </div>
      </div>
    </div>
  )
}