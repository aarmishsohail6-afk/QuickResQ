import { useRef, useCallback, useEffect } from 'react'
import { GoogleMap, Marker, Polyline } from '@react-google-maps/api'
import { useMapProviderKey } from '../../utils/mapProvider'

const DEFAULT_CENTER = { lat: 24.9186, lng: 67.0378 }
const DEFAULT_ZOOM = 14

const USER_PIN_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `)

const SHELTER_ICON_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="36" height="36" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="18" r="15" fill="#16A34A" stroke="white" stroke-width="3"/>
      <path d="M9 19.5 18 12l9 7.5" stroke="white" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M11 18.5V30h14V18.5" stroke="white" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M15 30v-6h6v6" stroke="white" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `)

const MEDICAL_ICON_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="36" height="36" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="18" r="15" fill="#DC2626" stroke="white" stroke-width="3"/>
      <path d="M18 11v14M11 18h14" stroke="white" stroke-width="2.6" stroke-linecap="round"/>
    </svg>
  `)

export default function GoogleDisasterMap({ userCoords, shelters = [], medicalCamps = [], routes = [] }) {
  const mapRef = useRef(null)
  const providerKey = useMapProviderKey()
  const onLoad = useCallback((map) => {
    mapRef.current = map
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !window.google?.maps) return
    const points = [[DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], ...shelters.map((s) => [s.lat, s.lng])]
    const bounds = new window.google.maps.LatLngBounds()
    points.forEach(([lat, lng]) => bounds.extend({ lat, lng }))
    map.fitBounds(bounds, 40)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const center = userCoords ? { lat: userCoords[0], lng: userCoords[1] } : DEFAULT_CENTER

  if (!window.google?.maps) return null

  return (
    <GoogleMap
      key={providerKey}
      onLoad={onLoad}
      center={center}
      zoom={DEFAULT_ZOOM}
      mapContainerStyle={{ width: '100%', height: '100%' }}
      options={{
        zoomControl: true,
        zoomControlOptions: { position: window.google?.maps?.ControlPosition?.RIGHT_BOTTOM },
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      }}
    >
      {userCoords && (
        <Marker
          position={{ lat: userCoords[0], lng: userCoords[1] }}
          icon={{ url: USER_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
        />
      )}

      {shelters.map((shelter) => (
        <Marker
          key={shelter.id}
          position={{ lat: shelter.lat, lng: shelter.lng }}
          icon={{ url: SHELTER_ICON_SVG, scaledSize: new window.google.maps.Size(36, 36) }}
          title={`${shelter.name} — Capacity: ${shelter.capacity}`}
        />
      ))}

      {medicalCamps.map((camp) => (
        <Marker
          key={camp.id}
          position={{ lat: camp.lat, lng: camp.lng }}
          icon={{ url: MEDICAL_ICON_SVG, scaledSize: new window.google.maps.Size(36, 36) }}
          title={camp.name}
        />
      ))}

      {routes.map((route) => (
        <Polyline
          key={route.id}
          path={route.points.map(([lat, lng]) => ({ lat, lng }))}
          options={{ strokeColor: '#2563EB', strokeWeight: 4, strokeOpacity: 0.7 }}
        />
      ))}
    </GoogleMap>
  )
}