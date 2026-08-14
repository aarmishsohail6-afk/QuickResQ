import { useEffect } from 'react'
import { useBookingStore } from '../../store/bookingStore'
import { useMapProvider } from '../../utils/mapProvider'
import LeafletMapEngine from './engines/LeafletMapEngine'
import GoogleMapView from './GoogleMapView'
import fireIconAsset from '../../assets/brigade.png'
import policeIconAsset from '../../assets/jeep.png'
import ambulanceIconAsset from '../../assets/ambul.png'
import pharmacyIconAsset from '../../assets/pharmacy.png'

const LEGEND_ITEMS = [
  {
    label: 'Your Location',
    render: () => (
      <svg width="24" height="29" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
        <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
        <circle cx="16" cy="16" r="6" fill="white"/>
      </svg>
    ),
  },
  { label: 'Fire Station', imgSrc: fireIconAsset },
  { label: 'Police Station', imgSrc: policeIconAsset },
  { label: 'Ambulance', imgSrc: ambulanceIconAsset },
  { label: 'Pharmacy', imgSrc: pharmacyIconAsset },
]

export default function MapView({
  height = '16rem',
  focusServices = [],
  showActiveRoutes = false,
  routeSession = 0,
}) {
  const { userCoords, locationStatus, locationAccuracy, requestLocation, activeBookings, updateBookingStatus } = useBookingStore()
  const provider = useMapProvider()
  const visibleBookings = showActiveRoutes ? activeBookings : []

  useEffect(() => {
    requestLocation()
  }, [requestLocation])

  const statusMessage = {
    denied: 'Location permission denied — showing default area',
    unavailable: 'Location unavailable on this device — showing default area',
  }[locationStatus]

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-brand-border" style={{ height }}>
      {locationStatus === 'locating' && (
        <div className="absolute inset-0 z-[500] flex items-center justify-center bg-brand-surface text-brand-subtext text-sm">
          Finding your location…
        </div>
      )}

      {statusMessage && (
        <div className="absolute bottom-2 left-2 z-[500] bg-white border border-brand-border rounded-lg px-3 py-2 text-xs text-brand-subtext shadow-sm inline-block w-fit max-w-[calc(100%-1rem)]">
          {statusMessage}
        </div>
      )}

      {/* Legend overlay — identical regardless of active provider */}
      <div
        className="hidden sm:flex absolute top-3 left-3 z-[500] bg-white rounded-xl px-3 py-2.5 flex-col gap-2"
        style={{ boxShadow: '0 8px 20px rgba(0,0,0,0.18)' }}
      >
        {LEGEND_ITEMS.map(({ label, render, imgSrc }) => (
          <div key={label} className="flex items-center gap-2">
            {render ? render() : <img src={imgSrc} alt="" className="w-5 h-5 object-contain" />}
            <span className="text-[11px] font-medium whitespace-nowrap" style={{ color: '#1E2A4A' }}>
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
        <GoogleMapView
          key={`google-${routeSession}`}
          userCoords={userCoords}
          locationAccuracy={locationAccuracy}
          focusServices={focusServices}
          activeBookings={visibleBookings}
          routeSession={routeSession}
          updateBookingStatus={updateBookingStatus}
        />
      )}

      {provider === 'leaflet' && (
        <LeafletMapEngine
          key={`leaflet-${routeSession}`}
          userCoords={userCoords}
          locationAccuracy={locationAccuracy}
          focusServices={focusServices}
          activeBookings={visibleBookings}
          routeSession={routeSession}
          updateBookingStatus={updateBookingStatus}
        />
      )}
    </div>
  )
}
