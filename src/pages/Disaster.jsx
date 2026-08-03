import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, ZoomControl, useMap } from 'react-leaflet'
import L from 'leaflet'
import { CloudRain, TriangleAlert, Satellite, Radio, Tent, CheckSquare } from 'lucide-react'
import { getShelterIcon, getMedicalIcon } from '../utils/leafletIcons'
import mockShelters from '../data/mockShelters.json'
import mockMedicalCamps from '../data/mockMedicalCamps.json'
import { getDistanceKm } from '../utils/distance'
import { useBookingStore } from '../store/bookingStore'
import { useMapProvider } from '../utils/mapProvider'
import GoogleDisasterMap from '../components/map/GoogleDisasterMap'
import { getRoute } from '../utils/routingEngine'

const DEFAULT_CENTER = [24.9186, 67.0378]
const DEFAULT_ZOOM = 14

const AVG_SPEED_KMH = 13

const CHECKLIST_ITEMS = [
  // Column 1
  [
    { icon: '🫙', label: 'Drinking Water (2–3 bottles)' },
    { icon: '🍫', label: 'Dry Food / Energy Bars / Biscuits' },
    { icon: '🧰', label: 'First Aid Kit' },
    { icon: '💊', label: 'Essential Medicines' },
    { icon: '🔦', label: 'Flashlight / Torch' },
    { icon: '🔋', label: 'Power Bank' },
    { icon: '📱', label: 'Fully Charged Mobile Phone' },
  ],
  // Column 2
  [
    { icon: '📄', label: 'Important Documents (CNIC, Passport, etc.)' },
    { icon: '👕', label: 'Extra Clothes' },
    { icon: '🧣', label: 'Blanket / Warm Clothes' },
    { icon: '🧥', label: 'Raincoat or Waterproof Jacket' },
    { icon: '😷', label: 'Face Masks' },
    { icon: '📯', label: 'Whistle (for rescue)' },
    { icon: '💵', label: 'Emergency Cash' },
  ],
  // Column 3
  [
    { icon: '🔪', label: 'Multi-purpose Knife' },
    { icon: '🔥', label: 'Matches / Lighter (Waterproof)' },
    { icon: '🧴', label: 'Hygiene Kit' },
    { icon: '🍼', label: 'Baby Supplies (if needed)' },
    { icon: '🐾', label: 'Pet Food (if applicable)' },
    { icon: '💧', label: 'Water Purification Tablets' },
  ],
]

function FitToShelters() {
  const map = useMap()

  useEffect(() => {
    const points = mockShelters.map((s) => [s.lat, s.lng])
    if (points.length > 0) {
      map.fitBounds(L.latLngBounds([DEFAULT_CENTER, ...points]), { padding: [40, 40] })
    }
  }, [map])

  return null
}

function getUserLocationIcon() {
  return L.divIcon({
    className: 'user-location-marker',
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
        <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
          <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z"
                fill="white"/>
          <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z"
                fill="#2563EB"/>
          <circle cx="16" cy="16" r="6" fill="white"/>
        </svg>
        <div style="
          background:#2563EB; color:white; font-size:11px; font-weight:700;
          padding:3px 9px; border-radius:9999px; white-space:nowrap;
          box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        ">You Are Here</div>
      </div>
    `,
    iconSize: [110, 62],
    iconAnchor: [55, 40],
  })
}

const LEGEND_ITEMS = [
  {
    label: 'Your Location',
    render: () => (
      <svg width="20" height="24" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-4 sm:w-5 sm:h-6">
        <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
        <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
        <circle cx="16" cy="16" r="6" fill="white"/>
      </svg>
    ),
  },
  {
    label: 'Safe Relief Camps',
    render: () => (
      <div
        className="rounded-full flex items-center justify-center w-3.5 h-3.5 sm:w-5 sm:h-5"
        style={{
          background: '#16A34A',
          border: '2px solid white',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="w-2 h-2 sm:w-2.5 sm:h-2.5">
          <path d="M3 10.5 12 3l9 7.5"/>
          <path d="M5 9.5V21h14V9.5"/>
          <path d="M9 21v-6h6v6"/>
        </svg>
      </div>
    ),
  },
  {
    label: 'Emergency Medical Camps',
    render: () => (
      <div
        className="rounded-full flex items-center justify-center w-3.5 h-3.5 sm:w-5 sm:h-5"
        style={{
          background: '#DC2626',
          border: '2px solid white',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="w-2 h-2 sm:w-2.5 sm:h-2.5">
          <path d="M12 5v14"/>
          <path d="M5 12h14"/>
        </svg>
      </div>
    ),
  },
  {
    label: 'Safe Routes',
    render: () => (
      <div className="w-3.5 sm:w-5 flex items-center justify-center">
        <div className="w-3.5 sm:w-5 h-0" style={{ borderTop: '2.5px solid #2563EB' }} />
      </div>
    ),
  },
]

export default function Disaster() {
  const { userCoords } = useBookingStore()
  const provider = useMapProvider()

  const rankedShelters = userCoords
    ? mockShelters
        .map((shelter) => ({
          ...shelter,
          distanceKm: Math.round(getDistanceKm(userCoords, [shelter.lat, shelter.lng]) * 10) / 10,
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm || b.capacity - a.capacity)
    : []

  const nearestShelter = rankedShelters[0] || null
  const etaMinutes = nearestShelter
    ? Math.max(1, Math.round((nearestShelter.distanceKm / AVG_SPEED_KMH) * 60))
    : null

  const userIcon = useMemo(() => getUserLocationIcon(), [])

  const [userToShelterRoutes, setUserToShelterRoutes] = useState([])

  useEffect(() => {
    if (!userCoords) {
      setUserToShelterRoutes([])
      return
    }
    let cancelled = false
    const mapProviderName = provider === 'google' ? 'google' : 'leaflet'

    Promise.all(
      mockShelters.map(async (shelter) => {
const points = await getRoute(userCoords, [shelter.lat, shelter.lng])        
return { id: `user-route-${shelter.id}`, points }
      })
    ).then((routes) => {
      if (!cancelled) setUserToShelterRoutes(routes)
    })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userCoords?.[0], userCoords?.[1], provider])

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
      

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
            <CloudRain size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              DISASTER MODE
            </h1>
            <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Stay Safe During Floods, Earthquakes &amp; Natural Disasters
            </p>
          </div>
        </div>

        {/* GPS / Services status — hidden on mobile */}
        <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <Satellite size={20} style={{ color: '#16A34A' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#16A34A' }}>
                {userCoords ? 'GPS Active' : 'GPS Waiting'}
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Location Tracking On</p>
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <Radio size={20} style={{ color: '#EA580C' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#EA580C' }}>
                Services Connected
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Rescue teams ready</p>
            </div>
          </div>
        </div>
      </div>

      {/* Map */}
      <div className="relative w-full rounded-2xl overflow-hidden border border-brand-border" style={{ height: '23rem' }}>
        {/* Legend overlay — smaller on mobile */}
        <div
          className="absolute top-2 left-2 sm:top-3 sm:left-3 z-[500] bg-white rounded-lg sm:rounded-xl px-2.5 py-2 sm:px-4 sm:py-3 flex flex-col gap-1 sm:gap-2.5"
          style={{ boxShadow: '0 8px 20px rgba(0,0,0,0.18)' }}
        >
          {LEGEND_ITEMS.map(({ label, render }) => (
            <div key={label} className="flex items-center gap-1.5 sm:gap-2.5">
              {render()}
              <span className="text-[9px] sm:text-xs font-medium leading-tight" style={{ color: '#1E2A4A' }}>
                {label}
              </span>
            </div>
          ))}
        </div>

        {provider === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center bg-brand-surface text-brand-subtext text-sm">
            Loading map…
          </div>
        )}

        {provider === 'google' && (
          <GoogleDisasterMap
            userCoords={userCoords}
            shelters={mockShelters}
            medicalCamps={mockMedicalCamps}
            routes={userToShelterRoutes}
          />
        )}

        {provider === 'leaflet' && (
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          scrollWheelZoom={true}
          zoomControl={false}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <ZoomControl position="bottomright" />

          <FitToShelters />

          {userCoords && (
            <Marker position={userCoords} icon={userIcon}>
              <Popup>
                <div className="text-sm font-semibold">You Are Here</div>
              </Popup>
            </Marker>
          )}

          {mockShelters.map((shelter) => (
            <Marker key={shelter.id} position={[shelter.lat, shelter.lng]} icon={getShelterIcon()}>
              <Popup>
                <div className="text-sm">
                  <p className="font-semibold text-brand-text">{shelter.name}</p>
                  <p className="text-brand-subtext">Capacity: {shelter.capacity} people</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {userToShelterRoutes.map((route) => (
            <Polyline
              key={route.id}
              positions={route.points}
              pathOptions={{ color: '#2563EB', weight: 4, opacity: 0.7 }}
            />
          ))}

          {mockMedicalCamps.map((camp) => (
            <Marker key={camp.id} position={[camp.lat, camp.lng]} icon={getMedicalIcon()}>
              <Popup>
                <div className="text-sm">
                  <p className="font-semibold text-brand-text">{camp.name}</p>
                  <p className="text-brand-subtext">Emergency Medical Camp</p>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
        )}
      </div>

      {/* Nearest safe camp summary */}
      <div
        className="bg-white rounded-2xl border-2 px-5 py-4"
        style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
      >
        {!userCoords ? (
          <p className="text-sm text-brand-subtext text-center py-2">
            Waiting for your location to find the nearest safe camp…
          </p>
        ) : nearestShelter ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: '#DCFCE7' }}
              >
                <Tent size={26} style={{ color: '#16A34A' }} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold" style={{ color: '#2563EB' }}>
                  Nearest Safe Camp
                </p>
                <p className="font-bold text-base truncate" style={{ color: '#1E2A4A' }}>
                  {nearestShelter.name}
                </p>
              </div>
            </div>

            {/* Stats row — smaller text + vertical divider lines on mobile */}
            <div className="flex items-center gap-3 sm:gap-10 sm:pl-4 sm:border-l" style={{ borderColor: '#E2E8F0' }}>
              <div className="flex items-center gap-3 sm:gap-0 sm:pr-8 sm:border-r" style={{ borderColor: '#E2E8F0' }}>
                <div>
                  <p className="text-[10px] sm:text-xs font-bold" style={{ color: '#334155' }}>Distance</p>
                  <p className="text-xs sm:text-base font-bold" style={{ color: '#16A34A' }}>
                    {nearestShelter.distanceKm} km
                  </p>
                </div>
                <div className="w-px h-7 sm:hidden" style={{ backgroundColor: '#E2E8F0' }} />
              </div>
              <div className="flex items-center gap-3 sm:gap-0 sm:pr-8 sm:border-r" style={{ borderColor: '#E2E8F0' }}>
                <div>
                  <p className="text-[10px] sm:text-xs font-bold" style={{ color: '#334155' }}>
                    <span className="sm:hidden">Time</span>
                    <span className="hidden sm:inline">Estimated Arrival</span>
                  </p>
                  <p className="text-xs sm:text-base font-bold" style={{ color: '#2563EB' }}>
                    <span className="sm:hidden">{etaMinutes} mins</span>
                    <span className="hidden sm:inline">{etaMinutes} Minutes</span>
                  </p>
                </div>
                <div className="w-px h-7 sm:hidden" style={{ backgroundColor: '#E2E8F0' }} />
              </div>
              <div>
                <p className="text-[10px] sm:text-xs font-bold" style={{ color: '#334155' }}>Capacity</p>
                <p className="text-xs sm:text-base font-bold" style={{ color: '#16A34A' }}>
                  {nearestShelter.capacity} people
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-brand-subtext text-center py-2">No shelters found nearby.</p>
        )}
      </div>

      {/* Emergency Survival Checklist */}
      <div
        className="bg-white rounded-2xl px-6 py-5"
        style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
      >
        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <CheckSquare size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Emergency Survival Checklist
            </h2>
          </div>
          <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
            Take These Essential Items Before Traveling
          </p>
        </div>

        {/* Divider */}
        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        {/* 3-column grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-0">
          {CHECKLIST_ITEMS.map((column, colIdx) => (
            <div key={colIdx} className="flex flex-col">
              {column.map((item, rowIdx) => (
                <div
                  key={rowIdx}
                  className="flex items-center gap-2.5 py-2"
                  style={{
                    borderBottom: rowIdx < column.length - 1 ? '1px solid #F1F5F9' : 'none',
                  }}
                >
                  {/* Emoji icon */}
                  <span className="text-base leading-none shrink-0">{item.icon}</span>
                  {/* Label */}
                  <span className="text-xs font-medium leading-snug" style={{ color: '#1E2A4A' }}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Footer note */}
      <div
        className="flex items-start gap-2.5 rounded-xl border px-4 py-3"
        style={{ backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }}
      >
        <TriangleAlert size={18} className="shrink-0 mt-0.5" style={{ color: '#B45309' }} />
        <p className="text-sm leading-snug" style={{ color: '#7C4A03' }}>
          <span className="sm:hidden">
            This mode is for large-scale disaster scenarios like floods or earthquakes.
          </span>
          <span className="hidden sm:inline">
            This mode is for large-scale disaster scenarios like floods or earthquakes — it shows nearby
            shelters and suggested safe routes.
          </span>
        </p>
      </div>
    </div>
  )
}