import { useState, useEffect, useRef, useMemo } from 'react'
import {
  User,
  Mail,
  Phone,
  CheckCircle2,
  UserCircle2,
  Contrast,
  Settings as SettingsIcon,
  Monitor,
  Users,
  Plus,
  Trash2,
  Radio,
  MapPin,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useResponderStore } from '../store/responderStore'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import Button from '../components/shared/Button'
import { useSettingsStore } from '../store/settingsStore'
import { useBookingStore } from '../store/bookingStore'
import { getUserLocationIcon } from '../utils/leafletIcons'
import { useMapProvider } from '../utils/mapProvider'
import GoogleLocationPreviewMap from '../components/map/GoogleLocationPreviewMap'

const DEFAULT_CENTER = [24.8607, 67.0011] // Karachi fallback

function RecenterMap({ position, zoom = 15 }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.flyTo(position, zoom, { duration: 0.6 })
  }, [position, zoom, map])
  return null
}

export default function Settings() {
  const {
    emergencyContacts,
    addEmergencyContact,
    updateEmergencyContact,
    removeEmergencyContact,
    userName,
    setUserName,
    userPhone,
    setUserPhone,
    accessibilityMode,
    setAccessibilityMode,
    responderMode,
    setResponderMode,
    resetAll,
  } = useSettingsStore()

  const { userCoords, locationSource, manualAddress, setManualLocation, clearManualLocation } =
    useBookingStore()

  const [displayName, setDisplayName] = useState(userName)
  const [phone, setPhone] = useState(userPhone)
  const [showDesktopOnlyMsg, setShowDesktopOnlyMsg] = useState(false)

  // Location search state
  const [locationQuery, setLocationQuery] = useState(manualAddress || '')
  const [pinPos, setPinPos] = useState(locationSource === 'manual' && userCoords ? userCoords : null)
  const [resolvedAddress, setResolvedAddress] = useState(manualAddress || '')
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState(false)
  const debounceRef = useRef(null)

  // Autocomplete suggestions state
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)

  const [savedFlash, setSavedFlash] = useState(false)
  const [resetFlash, setResetFlash] = useState(false)

  const userIcon = useMemo(() => getUserLocationIcon(), [])
  const provider = useMapProvider()

  const navigate = useNavigate()
const switchMode = useSettingsStore((s) => s.switchMode)
const ensureResponderId = useResponderStore((s) => s.ensureResponderId)

const handleSwitchToResponder = () => {
  ensureResponderId()
  switchMode('responder')
  navigate('/responder')
}

  useEffect(() => {
    setDisplayName(userName)
  }, [userName])

  useEffect(() => {
    setPhone(userPhone)
  }, [userPhone])
  // Keeps this page's local search/preview state synchronized with the
  // global location source at all times — not just on initial mount —
  // so Settings always reflects the app's current active location.
  useEffect(() => {
    if (locationSource === 'manual' && userCoords) {
      setPinPos(userCoords)
      setResolvedAddress(manualAddress || '')
      setLocationQuery(manualAddress || '')
    } else if (locationSource !== 'manual') {
      setPinPos(null)
      setResolvedAddress('')
    }
  }, [locationSource, manualAddress, userCoords])

  // Debounced autocomplete search as the user types — shows a list of
  // matching places (name + address), Google-Maps-search-bar style.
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
      // Nominatim fallback — used either as the primary path (Leaflet
      // provider) or automatically if the Google Places call errors out.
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
          // Google retired AutocompleteService for new API keys/projects as
          // of March 2025 (legacy Places API). AutocompleteSuggestion, from
          // Places API (New), is the required replacement — it's loaded
          // dynamically via importLibrary regardless of the static
          // "libraries=places" query param.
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
          } catch (placesErr) {
            console.warn(
              `[location-search] Google Places (New) request failed: "${placesErr.message}". ` +
                'Falling back to OpenStreetMap search. If this persists, enable "Places API (New)" ' +
                '(not the legacy "Places API") in Google Cloud Console for this API key.'
            )
            await searchViaNominatim()
          }
        } else {
          await searchViaNominatim()
        }
      } catch (err) {
        console.warn('[location-search] Search failed:', err.message)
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
  setLocationQuery('')      // ← clear input; selected address lives in the status block
  setSuggestions([])        // ← hide dropdown immediately

  if (suggestion.placePrediction) {
    try {
      const place = suggestion.placePrediction.toPlace()
      await place.fetchFields({ fields: ['location', 'formattedAddress'] })
      const lat = place.location.lat()
      const lng = place.location.lng()
      setPinPos([lat, lng])
      setResolvedAddress(place.formattedAddress || `${suggestion.name}, ${suggestion.address}`)
    } catch (err) {
      console.warn('[location-search] Failed to resolve place details:', err.message)
      setGeoError(true)
    }
  } else {
    setPinPos([suggestion.lat, suggestion.lng])
    setResolvedAddress(
      suggestion.address ? `${suggestion.name}, ${suggestion.address}` : suggestion.name
    )
  }
}

  const handleAccessibilityToggle = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setShowDesktopOnlyMsg(true)
      setTimeout(() => setShowDesktopOnlyMsg(false), 3000)
      return
    }
    setAccessibilityMode(!accessibilityMode)
  }
  const handleUseGPS = () => {
    clearManualLocation()
    setLocationQuery('')
    setPinPos(null)
    setResolvedAddress('')
    setSuggestions([])
    setShowSuggestions(false)
  }

  const handleSaveChanges = () => {
    setUserName(displayName.trim() || 'Guest')
    setUserPhone(phone.trim())

    if (pinPos && resolvedAddress) {
      setManualLocation(pinPos[0], pinPos[1], resolvedAddress)
    }

    setSavedFlash(true)
    setTimeout(() => setSavedFlash(false), 2500)
  }

  const handleReset = () => {
    resetAll()
    clearManualLocation()
    setDisplayName('Guest')
    setPhone('')
    setLocationQuery('')
    setPinPos(null)
    setResolvedAddress('')
    setSuggestions([])
    setShowSuggestions(false)
    setResetFlash(true)
    setTimeout(() => setResetFlash(false), 2500)
  }

  const contactsWithEmail = emergencyContacts.filter((c) => c.email && c.email.trim())

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-5">
      {/* Top banner */}
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: '#1E2A6E' }}
          >
            <SettingsIcon size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              SETTINGS
            </h1>
            <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Manage Your Profile, Emergency Contacts &amp; Location
            </p>
          </div>
        </div>
      </div>

      {/* 1. Profile — Username + Phone Number */}
      <div className="bg-white rounded-2xl px-6 py-5" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <UserCircle2 size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Profile
            </h2>
          </div>
          <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
            Shown In The Greeting At The Top Of The App
          </p>
        </div>

        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="user-name" className="flex items-center gap-1.5 text-sm font-medium text-brand-text mb-1.5">
              <UserCircle2 size={15} className="text-brand-subtext" />
              Username
            </label>
            <input
              id="user-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Ahmed"
              className="w-full rounded-xl border border-brand-border px-4 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
            />
          </div>

          <div>
            <label htmlFor="user-phone" className="flex items-center gap-1.5 text-sm font-medium text-brand-text mb-1.5">
              <Phone size={15} className="text-brand-subtext" />
              Phone Number
            </label>
            <input
              id="user-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +92 300 1234567"
              className="w-full rounded-xl border border-brand-border px-4 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
            />
          </div>
        </div>
      </div>

      {/* 2. Emergency Contacts — multiple, name + email */}
      <div className="bg-white rounded-2xl px-6 py-5" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 mb-0.5">
              <Users size={20} style={{ color: '#2563EB' }} />
              <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
                Emergency Contacts
              </h2>
            </div>
            <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
              Notified By Email When You Book A Service
            </p>
          </div>
          {contactsWithEmail.length > 0 && (
            <span
              className="text-xs font-bold rounded-full px-3 py-1 shrink-0"
              style={{ backgroundColor: '#DCFCE7', color: '#16A34A' }}
            >
              {contactsWithEmail.length} Contact{contactsWithEmail.length > 1 ? 's' : ''} Saved
            </span>
          )}
        </div>

        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        <div className="flex flex-col gap-3">
          {emergencyContacts.length === 0 && (
            <p className="text-sm text-brand-subtext text-center py-2">
              No emergency contacts added yet.
            </p>
          )}

          {emergencyContacts.map((contact) => (
            <div key={contact.id} className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1 relative">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-subtext" />
                <input
                  type="text"
                  value={contact.name}
                  onChange={(e) => updateEmergencyContact(contact.id, 'name', e.target.value)}
                  placeholder="Contact Name"
                  className="w-full rounded-xl border border-brand-border pl-10 pr-4 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
                />
              </div>
              <div className="flex-1 relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-subtext" />
                <input
                  type="email"
                  value={contact.email}
                  onChange={(e) => updateEmergencyContact(contact.id, 'email', e.target.value)}
                  placeholder="Email Address"
                  className="w-full rounded-xl border border-brand-border pl-10 pr-4 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
                />
              </div>
              <button
                onClick={() => removeEmergencyContact(contact.id)}
                className="w-10 h-10 shrink-0 rounded-xl border flex items-center justify-center self-center sm:self-auto cursor-pointer transition-colors hover:bg-red-50"
                style={{ borderColor: '#FCA5A5', color: '#DC2626' }}
                aria-label="Remove contact"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}

          <button
            onClick={addEmergencyContact}
            className="flex items-center justify-center gap-1.5 text-sm font-semibold rounded-xl py-2.5 mt-1 cursor-pointer transition-colors"
            style={{ backgroundColor: '#F3F8FF', color: '#2563EB', border: '1px solid #DCE7FA' }}
          >
            <Plus size={15} />
            Add Another Emergency Contact
          </button>
        </div>
      </div>

      {/* 3. Location Settings */}
      <div className="bg-white rounded-2xl px-6 py-5" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <MapPin size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Location Settings
            </h2>
          </div>
          <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
            Type A Location To Pin It On The Map
          </p>
        </div>

        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        {/* Active location source indicator — always reflects the global state */}
        <div
          className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 mb-4"
          style={{
            backgroundColor: locationSource === 'manual' ? '#DCFCE7' : '#F3F8FF',
            border: `1px solid ${locationSource === 'manual' ? '#86EFAC' : '#DCE7FA'}`,
          }}
        >
          <div className="min-w-0">
            <p
              className="text-xs font-bold uppercase tracking-wide"
              style={{ color: locationSource === 'manual' ? '#16A34A' : '#2563EB' }}
            >
              {locationSource === 'manual' ? 'Active: Manual Location' : userCoords ? 'Active: GPS Location' : 'No Location Selected'}
            </p>
            <p className="text-xs text-brand-subtext mt-0.5 truncate">
              {locationSource === 'manual'
                ? manualAddress || 'Pinned location'
                : userCoords
                ? 'Using your live device location everywhere in the app.'
                : 'Waiting for GPS, or pin a location below.'}
            </p>
          </div>
          {locationSource === 'manual' && (
            <button
              onClick={handleUseGPS}
              className="shrink-0 text-xs font-semibold rounded-lg px-3 py-2 cursor-pointer transition-colors"
              style={{ backgroundColor: '#FFFFFF', color: '#16A34A', border: '1px solid #86EFAC' }}
            >
              Use GPS Instead
            </button>
          )}
        </div>

        <div className="relative mb-3">
          <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-subtext" />
          <input
            type="text"
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
            placeholder="e.g. Gulshan-e-Iqbal, Karachi"
            autoComplete="off"
            className="w-full rounded-xl border border-brand-border pl-10 pr-10 py-2.5 text-sm text-brand-text focus:outline-none focus:ring-2 focus:ring-brand-secondary"
          />
          {geoLoading && (
            <Loader2 size={15} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-brand-subtext animate-spin" />
          )}

          {/* Autocomplete dropdown — shows name + address, Google-Maps style */}
          {showSuggestions && suggestions.length > 0 && (
            <div
className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border shadow-lg z-[2000] overflow-hidden"              style={{ borderColor: '#E5E7EB' }}
            >
              {suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectSuggestion(s)}
                  className="w-full text-left px-4 py-2.5 flex items-start gap-2.5 hover:bg-brand-surface transition-colors border-b last:border-b-0 cursor-pointer"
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
          <p className="text-xs font-medium mb-3" style={{ color: '#DC2626' }}>
            Couldn't find that location — try a more specific address.
          </p>
        )}

        {resolvedAddress && (
          <p className="text-xs text-brand-subtext mb-3 leading-relaxed">
            <span className="font-semibold" style={{ color: '#1E2A4A' }}>Pinned:</span> {resolvedAddress}
          </p>
        )}

        <div
          className="relative rounded-2xl border overflow-hidden"
          style={{ borderColor: '#E5E7EB', height: '260px' }}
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

      {/* 4. Accessibility Mode toggle */}
      <div
        className="bg-white rounded-2xl border-2 px-5 py-4"
        style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: '#DCE7FA' }}
            >
              <Contrast size={20} style={{ color: '#2563EB' }} />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>Accessibility Mode</p>
              <p className="text-xs text-brand-subtext mt-0.5">Larger text and higher contrast throughout the app</p>
            </div>
          </div>
          <button
            onClick={handleAccessibilityToggle}
            role="switch"
            aria-checked={accessibilityMode}
            aria-label={`Accessibility Mode ${accessibilityMode ? 'on' : 'off'} — toggle larger text and higher contrast`}
            className="w-11 h-6 rounded-full relative transition-colors duration-150 cursor-pointer shrink-0 md:cursor-pointer max-md:opacity-60"
            style={{ backgroundColor: accessibilityMode ? '#2563EB' : '#CBD5E1' }}
          >
            <span
              className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-150"
              style={{ left: accessibilityMode ? '22px' : '2px' }}
            />
          </button>
        </div>

        {showDesktopOnlyMsg && (
          <div
            className="md:hidden flex items-start gap-2.5 rounded-xl border px-4 py-3 mt-4"
            style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
          >
            <Monitor size={18} className="shrink-0 mt-0.5" style={{ color: '#2563EB' }} />
            <p className="text-sm leading-snug" style={{ color: '#1E2A4A' }}>
              Accessibility Mode is available on desktop. Use the desktop version to access it.
            </p>
          </div>
        )}
      </div>

{/* 4.5 Responder Mode switch */}
<div
  className="bg-white rounded-2xl border-2 px-5 py-4 flex items-center justify-between gap-4"
  style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
>
  <div className="flex items-center gap-3 min-w-0">
    <div
      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
      style={{ backgroundColor: '#DCE7FA' }}
    >
      <ShieldCheck size={20} style={{ color: '#2563EB' }} />
    </div>
    <div className="min-w-0">
      <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>Switch to Responder Mode</p>
      <p className="text-xs text-brand-subtext mt-0.5">Accept and manage live emergency requests</p>
    </div>
  </div>
  <button
    onClick={handleSwitchToResponder}
    className="shrink-0 text-xs font-semibold rounded-lg px-4 py-2.5 cursor-pointer transition-colors text-white"
    style={{ backgroundColor: '#1E2A6E' }}
  >
    Switch
  </button>
</div>

      {/* 5. Reset + Save — bottom action row */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={handleReset}
          className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold rounded-xl py-3 cursor-pointer transition-colors"
          style={{ backgroundColor: '#FEF2F2', color: '#DC2626', border: '1px solid #FCA5A5' }}
        >
          <RotateCcw size={15} />
          {resetFlash ? 'Reset Complete' : 'Reset My Information'}
        </button>
        <Button onClick={handleSaveChanges} variant="primary" className="flex-1 justify-center">
          {savedFlash ? (
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={16} />
              Saved
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <Save size={15} />
              Save Changes
            </span>
          )}
        </Button>
      </div>
    </div>
  )
}