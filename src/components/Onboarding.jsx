import { useState, useRef, useEffect, useMemo, forwardRef, useImperativeHandle } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import {
  UserCircle2,
  Users,
  MapPin,
  Plus,
  Trash2,
  Mail,
  Phone,
  User,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Sparkles,
  Search,
} from 'lucide-react'
import { useSettingsStore } from '../store/settingsStore'
import { useBookingStore } from '../store/bookingStore'
import { getUserLocationIcon } from '../utils/leafletIcons'
import { useMapProvider } from '../utils/mapProvider'
import GoogleLocationPreviewMap from '../components/map/GoogleLocationPreviewMap'

const DEFAULT_CENTER = [24.8607, 67.0011] // Karachi fallback

// ─── animation variants ────────────────────────────────────────────────────
const slideVariants = {
  enter: (dir) => ({
    opacity: 0,
    x: dir > 0 ? 32 : -32,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] },
  },
  exit: (dir) => ({
    opacity: 0,
    x: dir > 0 ? -32 : 32,
    transition: { duration: 0.18, ease: 'easeIn' },
  }),
}

// ─── reusable card shell (matches Settings card style) ────────────────────
function Card({ children }) {
  return (
    <div
      className="bg-white rounded-2xl px-4 py-3 sm:px-6 sm:py-4 w-full"
      style={{ boxShadow: '0 8px 24px rgba(30,42,74,0.08)' }}
    >
      {children}
    </div>
  )
}

function CardDivider() {
  return <div className="mb-2 sm:mb-3" style={{ borderTop: '1px solid #E2E8F0' }} />
}

function CardHeader({ icon: Icon, title, subtitle }) {
  return (
    <div className="mb-1.5 sm:mb-2">
      <div className="flex items-center gap-2 sm:gap-2.5 mb-0.5">
        <Icon size={18} className="sm:hidden" style={{ color: '#2563EB' }} />
        <Icon size={20} className="hidden sm:block" style={{ color: '#2563EB' }} />
        <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
          {title}
        </h2>
      </div>
      <p className="text-[11px] sm:text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '26px' }}>
        {subtitle}
      </p>
    </div>
  )
}

// ─── step 1: profile (username + phone number) ────────────────────────────
function StepProfile({ name, onNameChange, phone, onPhoneChange }) {
  return (
    <Card>
      <CardHeader
        icon={UserCircle2}
        title="Profile"
        subtitle="Shown in the greeting at the top of the app"
      />
      <CardDivider />

      <div className="flex flex-col gap-4">
        <div>
          <label
            htmlFor="ob-name"
            className="flex items-center gap-1.5 text-sm font-medium text-brand-text mb-1.5"
          >
            <UserCircle2 size={15} className="text-brand-subtext" />
            Username
          </label>
          <input
            id="ob-name"
            type="text"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="e.g. Ahmed"
            className="w-full rounded-xl border border-brand-border px-4 py-2 sm:py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2"
            style={{ '--tw-ring-color': '#2563EB' }}
            autoFocus
          />
        </div>

        <div>
          <label
            htmlFor="ob-phone"
            className="flex items-center gap-1.5 text-sm font-medium text-brand-text mb-1.5"
          >
            <Phone size={15} className="text-brand-subtext" />
            Phone Number
          </label>
          <input
            id="ob-phone"
            type="tel"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="e.g. +92 300 1234567"
            className="w-full rounded-xl border border-brand-border px-4 py-2 sm:py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2"
            style={{ '--tw-ring-color': '#2563EB' }}
          />
        </div>
      </div>

      <p className="text-xs mt-2.5 sm:mt-3 leading-relaxed" style={{ color: '#94A3B8' }}>
        This info appears in the greeting at the top of the app. You can change it anytime in Settings.
      </p>
    </Card>
  )
}

// ─── step 2: emergency contacts ───────────────────────────────────────────
function StepContacts({ contacts, onAdd, onUpdate, onRemove }) {
  const withEmail = contacts.filter((c) => c.email?.trim())
  return (
    <Card>
      <div className="mb-3 sm:mb-4 flex items-start justify-between gap-3">
        <CardHeader
          icon={Users}
          title="Emergency Contacts"
          subtitle="Notified by email when you book a service"
        />
        {withEmail.length > 0 && (
          <span
            className="text-xs font-bold rounded-full px-3 py-1 shrink-0"
            style={{ backgroundColor: '#DCFCE7', color: '#16A34A' }}
          >
            {withEmail.length} saved
          </span>
        )}
      </div>
      <CardDivider />

      <div className="flex flex-col gap-2.5 sm:gap-3">
        {contacts.length === 0 && (
          <p className="text-sm text-brand-subtext text-center py-2">
            No emergency contacts added yet.
          </p>
        )}

        {contacts.map((contact) => (
          <motion.div
            key={contact.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex flex-col sm:flex-row gap-2 sm:gap-2.5"
          >
            <div className="flex-1 relative">
              <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-subtext" />
              <input
                type="text"
                value={contact.name}
                onChange={(e) => onUpdate(contact.id, 'name', e.target.value)}
                placeholder="Contact Name"
                className="w-full rounded-xl border border-brand-border pl-10 pr-4 py-2 sm:py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': '#2563EB' }}
              />
            </div>
            <div className="flex-1 relative">
              <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-subtext" />
              <input
                type="email"
                value={contact.email}
                onChange={(e) => onUpdate(contact.id, 'email', e.target.value)}
                placeholder="Email Address"
                className="w-full rounded-xl border border-brand-border pl-10 pr-4 py-2 sm:py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': '#2563EB' }}
              />
            </div>
            <button
              onClick={() => onRemove(contact.id)}
              className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl border flex items-center justify-center self-center cursor-pointer transition-colors hover:bg-red-50"
              style={{ borderColor: '#FCA5A5', color: '#DC2626' }}
              aria-label="Remove contact"
            >
              <Trash2 size={15} />
            </button>
          </motion.div>
        ))}

        <button
          onClick={onAdd}
          className="flex items-center justify-center gap-1.5 text-sm font-semibold rounded-xl py-2 sm:py-2.5 mt-1 cursor-pointer transition-colors"
          style={{ backgroundColor: '#F3F8FF', color: '#2563EB', border: '1px solid #DCE7FA' }}
        >
          <Plus size={15} />
          Add Emergency Contact
        </button>
      </div>

      <p className="text-xs mt-3 sm:mt-4 leading-relaxed" style={{ color: '#94A3B8' }}>
        You can skip this for now and add contacts later in Settings.
      </p>
    </Card>
  )
}

// ─── recenter helper for leaflet preview ──────────────────────────────────
function RecenterMap({ position, zoom = 15 }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.flyTo(position, zoom, { duration: 0.6 })
  }, [position, zoom, map])
  return null
}

// ─── step 3: location (mirrors Settings location UX) ──────────────────────
const StepLocation = forwardRef(function StepLocation({ onFinish }, ref) {
  const { userCoords, locationSource, manualAddress, setManualLocation } =
    useBookingStore()

  const [locationQuery, setLocationQuery] = useState(manualAddress || '')
  const [pinPos, setPinPos] = useState(locationSource === 'manual' && userCoords ? userCoords : null)
  const [resolvedAddress, setResolvedAddress] = useState(manualAddress || '')
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const debounceRef = useRef(null)

  const userIcon = useMemo(() => getUserLocationIcon(), [])
  const provider = useMapProvider()

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    const query = locationQuery.trim()
    if (query.length < 3) {
      setSuggestions([])
      setShowSuggestions(false)
      setGeoError(false)
      return
    }

    debounceRef.current = setTimeout(async () => {
      setGeoLoading(true)
      setGeoError(false)

      const searchViaNominatim = async () => {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&limit=5&addressdetails=1&accept-language=en`,
          { headers: { 'Accept-Language': 'en' } }
        )
        const data = await res.json()
        setSuggestions(
          (data || []).map((d) => {
            const full = d.display_name || ''
            const [name, ...rest] = full.split(',')
            return {
              id: `${d.place_id ?? `${d.lat}-${d.lon}`}`,
              name: (name || full).trim(),
              address: rest.join(',').trim(),
              lat: parseFloat(d.lat),
              lng: parseFloat(d.lon),
            }
          })
        )
        setShowSuggestions(true)
      }

      const placesReady = provider === 'google' && window.google?.maps?.importLibrary

      try {
        if (placesReady) {
          try {
            const { AutocompleteSuggestion } = await window.google.maps.importLibrary('places')
            const { suggestions: preds } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
              input: query,
            })
            setSuggestions(
              preds.map((s) => ({
                id: s.placePrediction.placeId,
                name: s.placePrediction.mainText?.text || s.placePrediction.text.text,
                address: s.placePrediction.secondaryText?.text || '',
                placePrediction: s.placePrediction,
              }))
            )
            setShowSuggestions(true)
          } catch {
            await searchViaNominatim()
          }
        } else {
          await searchViaNominatim()
        }
      } catch (err) {
        setGeoError(true)
        setSuggestions([])
        setShowSuggestions(false)
      } finally {
        setGeoLoading(false)
      }
    }, 400)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [locationQuery, provider])

  const handleSelectSuggestion = async (suggestion) => {
    setShowSuggestions(false)
    setLocationQuery('')
    setSuggestions([])

    if (suggestion.placePrediction) {
      try {
        const place = suggestion.placePrediction.toPlace()
        await place.fetchFields({ fields: ['location', 'formattedAddress'] })
        const lat = place.location.lat()
        const lng = place.location.lng()
        setPinPos([lat, lng])
        setResolvedAddress(place.formattedAddress || `${suggestion.name}, ${suggestion.address}`)
      } catch {
        setGeoError(true)
      }
    } else {
      setPinPos([suggestion.lat, suggestion.lng])
      setResolvedAddress(
        suggestion.address ? `${suggestion.name}, ${suggestion.address}` : suggestion.name
      )
    }
  }

  // Exposes a finish() method so the shared bottom nav button (outside
  // this component) can trigger the save-and-continue action.
  useImperativeHandle(ref, () => ({
    finish: () => {
      if (pinPos && resolvedAddress) {
        setManualLocation(pinPos[0], pinPos[1], resolvedAddress)
      }
      onFinish()
    },
  }))

  return (
    <Card>
      <CardHeader
        icon={MapPin}
        title="Your Location"
        subtitle="Helps us find the nearest emergency services"
      />
      <CardDivider />

      <div className="flex flex-col gap-1.5 sm:gap-2">
        {/* Manual search */}
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-subtext" />
          <input
            type="text"
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            placeholder="e.g. Gulshan-e-Iqbal, Karachi"
            autoComplete="off"
            className="w-full rounded-xl border border-brand-border pl-10 pr-10 py-2 sm:py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2"
            style={{ '--tw-ring-color': '#2563EB' }}
          />
          {geoLoading && (
            <Loader2 size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-brand-subtext animate-spin" />
          )}

          {showSuggestions && suggestions.length > 0 && (
            <div
className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border shadow-lg z-[2000] overflow-hidden max-h-40 sm:max-h-56 overflow-y-auto"              style={{ borderColor: '#E5E7EB' }}
            >
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectSuggestion(s)}
                  className="w-full text-left px-3.5 sm:px-4 py-2 sm:py-2.5 flex items-start gap-2.5 hover:bg-brand-surface transition-colors border-b last:border-b-0 cursor-pointer"
                  style={{ borderColor: '#F1F5F9' }}
                >
                  <MapPin size={15} className="mt-0.5 shrink-0" style={{ color: '#2563EB' }} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate" style={{ color: '#1E2A4A' }}>
                      {s.name}
                    </span>
                    {s.address && (
                      <span className="block text-xs text-brand-subtext truncate">{s.address}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {geoError && (
          <p className="text-xs font-medium" style={{ color: '#DC2626' }}>
            Couldn't find that location — try a more specific address.
          </p>
        )}

        {resolvedAddress && (
          <p className="text-xs text-brand-subtext leading-relaxed line-clamp-2 sm:line-clamp-none">
            <span className="font-semibold" style={{ color: '#1E2A4A' }}>Pinned:</span> {resolvedAddress}
          </p>
        )}

        {/* Map preview */}
        <div
          className="relative rounded-2xl border overflow-hidden h-[110px] sm:h-[160px]"
          style={{ borderColor: '#E5E7EB' }}
        >
          {provider === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center bg-brand-surface text-brand-subtext text-sm">
              Loading map…
            </div>
          )}

          {provider === 'google' && (
            <GoogleLocationPreviewMap pinPos={pinPos} userCoords={userCoords} />
          )}

          {provider === 'leaflet' && (
            <MapContainer
              center={pinPos || userCoords || DEFAULT_CENTER}
              zoom={pinPos ? 15 : 12}
              scrollWheelZoom={true}
              zoomControl={true}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
              />
              <RecenterMap position={pinPos} />
              {pinPos && <Marker position={pinPos} icon={userIcon} />}
            </MapContainer>
          )}
        </div>
      </div>

      <p className="text-xs mt-1.5 sm:mt-2 leading-relaxed" style={{ color: '#94A3B8' }}>
        Location is only used to rank nearby emergency services. It is never shared or stored on any server.
      </p>
    </Card>
  )
})

// ─── progress bar (no extra dots) ──────────────────────────────────────────
function ProgressBar({ step, total }) {
  const pct = (step / total) * 100
  const labels = ['Profile', 'Emergency contacts', 'Location']
  return (
    <div
      className="w-full mb-3 sm:mb-4 rounded-2xl bg-white px-4 py-2.5 sm:px-5 sm:py-3"
      style={{ boxShadow: '0 8px 24px rgba(30,42,74,0.08)' }}
    >
      <div className="flex items-center justify-between mb-1.5 sm:mb-2">
        <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wide" style={{ color: '#2563EB' }}>
          Step {step} of {total}
        </span>
        <span className="text-[11px] sm:text-xs font-semibold" style={{ color: '#94A3B8' }}>
          {labels[step - 1]}
        </span>
      </div>
      <div
        className="w-full rounded-full overflow-hidden"
        style={{ height: 6, backgroundColor: '#DCE7FA' }}
      >
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: '#2563EB' }}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        />
      </div>
    </div>
  )
}

// ─── main component ───────────────────────────────────────────────────────
export default function Onboarding({ onComplete }) {
  const navigate = useNavigate()
  const {
    userName,
    setUserName,
    userPhone,
    setUserPhone,
    emergencyContacts,
    addEmergencyContact,
    updateEmergencyContact,
    removeEmergencyContact,
  } = useSettingsStore()

  const [step, setStep] = useState(1)
  const [dir, setDir] = useState(1)
  const [displayName, setDisplayName] = useState(userName === 'Guest' ? '' : userName)
  const [phoneNumber, setPhoneNumber] = useState(userPhone || '')
  const locationStepRef = useRef(null)
  const TOTAL = 3

  const goNext = () => {
    setDir(1)
    setStep((s) => Math.min(s + 1, TOTAL))
  }

  const goBack = () => {
    setDir(-1)
    setStep((s) => Math.max(s - 1, 1))
  }

  const handleProfileNext = () => {
    setUserName(displayName.trim() || 'Guest')
    setUserPhone(phoneNumber.trim())
    goNext()
  }

  const handleContactsNext = () => {
    goNext()
  }

  const finish = () => {
    localStorage.setItem('qr-onboarding-done', '1')
    navigate('/', { replace: true })
    onComplete?.()
  }

  const primaryActions = [
    { label: 'Next', icon: ArrowRight, action: handleProfileNext },
    { label: 'Next', icon: ArrowRight, action: handleContactsNext },
    { label: 'Finish Setup', icon: CheckCircle2, action: () => locationStepRef.current?.finish() },
  ]
  const primary = primaryActions[step - 1]

  return (
    // Centered viewport: content sits as a compact column in the middle of
    // the screen instead of being stretched between the top and bottom edges.
    <div
      className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center py-2.5 px-3 sm:py-4 sm:px-6"
      style={{ backgroundColor: '#D1E5FF' }}
    >
      <div className="w-full mx-auto flex flex-col" style={{ maxWidth: '520px' }}>

        {/* Top banner */}
        <div
          className="rounded-2xl border px-4 py-2.5 sm:px-5 sm:py-3 flex items-center gap-2.5 sm:gap-3 mb-3 sm:mb-4 w-full"
          style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA', boxShadow: '0 8px 24px rgba(30,42,74,0.08)' }}
        >
          <div
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: '#1E2A6E' }}
          >
            <Sparkles size={20} className="sm:hidden" style={{ color: '#FFFFFF' }} />
            <Sparkles size={24} className="hidden sm:block" style={{ color: '#FFFFFF' }} />
          </div>
          <div className="min-w-0">
            <h1
              className="text-base sm:text-lg font-extrabold leading-snug break-words"
              style={{ color: '#1E2A4A' }}
            >
              WELCOME TO QUICKRESQ
            </h1>
            <p className="text-[11px] sm:text-xs font-semibold leading-snug" style={{ color: '#2563EB' }}>
              Let's get you set up — takes about 30 seconds
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <ProgressBar step={step} total={TOTAL} />

        {/* Animated step card */}
        <div className="relative overflow-hidden w-full">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div
              key={step}
              custom={dir}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex flex-col w-full"
            >
              {step === 1 && (
                <StepProfile
                  name={displayName}
                  onNameChange={setDisplayName}
                  phone={phoneNumber}
                  onPhoneChange={setPhoneNumber}
                />
              )}
              {step === 2 && (
                <StepContacts
                  contacts={emergencyContacts}
                  onAdd={addEmergencyContact}
                  onUpdate={updateEmergencyContact}
                  onRemove={removeEmergencyContact}
                />
              )}
              {step === 3 && <StepLocation ref={locationStepRef} onFinish={finish} />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Bottom nav row — Back + Next */}
        <AnimatePresence mode="wait">
          {(step > 1 || primary) && (
            <motion.div
              key={`nav-${step}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.2 }}
              className="mt-3 sm:mt-4 flex items-center justify-center gap-3 sm:gap-4 w-full"
            >
              {step > 1 && (
                <button
                  onClick={goBack}
                  className="flex items-center justify-center gap-2 text-sm font-semibold rounded-xl py-2.5 px-4 sm:py-3 sm:px-5 cursor-pointer transition-colors shrink-0"
                  style={{ backgroundColor: '#FFFFFF', color: '#1E2A4A', border: '1px solid #DCE7FA', boxShadow: '0 8px 24px rgba(30,42,74,0.08)' }}
                >
                  <ArrowLeft size={16} />
                  Back
                </button>
              )}

              {primary && (
                <button
                  onClick={primary.action}
                  className="flex items-center justify-center gap-2 text-sm font-semibold text-white rounded-xl py-2.5 px-4 sm:py-3 sm:px-5 cursor-pointer transition-shadow"
                  style={{ backgroundColor: '#2563EB', boxShadow: '0 8px 24px rgba(37,99,235,0.25)' }}
                >
                  {primary.label}
                  <primary.icon size={16} />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  )
}