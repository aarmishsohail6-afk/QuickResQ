import { useEffect, useRef, useState, useCallback } from 'react'
import { GoogleMap, Marker, Polyline, Circle, OverlayView } from '@react-google-maps/api'
import { useMapProviderKey } from '../../utils/mapProvider'
import mockServices from '../../data/mockServices.json'
import { getRoute } from '../../utils/routingEngine'
import { useRouteAnimation } from '../../utils/useRouteAnimation'
import fireIconAsset from '../../assets/brigade.png'
import policeIconAsset from '../../assets/jeep.png'
import ambulanceIconAsset from '../../assets/ambul.png'
import pharmacyIconAsset from '../../assets/pharmacy.png'

const DEFAULT_CENTER = { lat: 24.9186, lng: 67.0378 }
const DEFAULT_ZOOM = 15
const DEMO_DURATION_MS = 30000

const typeIcons = {
  fire: fireIconAsset,
  police: policeIconAsset,
  hospital: ambulanceIconAsset,
  pharmacy: pharmacyIconAsset,
}

const USER_PIN_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `)

function AnimatedGoogleUnit({ booking, userCoords, onArrive, onPositionUpdate, onRouteReady }) {
  const start = [booking.service.lat, booking.service.lng]
  const [route, setRoute] = useState(null)
  const destinationRef = useRef(null)

  useEffect(() => {
    if (destinationRef.current || !userCoords) return
    destinationRef.current = userCoords
    let cancelled = false
    getRoute(start, userCoords).then((points) => {
      if (!cancelled) {
        setRoute(points)
        onRouteReady?.(booking.id, points)
      }
    })
    return () => {
      cancelled = true
      // See identical note in AnimatedUnitMarker.jsx: without this reset,
      // StrictMode's dev mount/cleanup/remount cycle permanently locks
      // destinationRef on the discarded first invocation, and the real
      // mount's getRoute call never fires.
      if (destinationRef.current === userCoords) {
        destinationRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userCoords])
  const { position, heading } = useRouteAnimation(route, {
    durationMs: DEMO_DURATION_MS,
    active: !!userCoords && booking.status !== 'arrived',
    onComplete: () => onArrive?.(booking.id),
  })

  useEffect(() => {
    if (position) onPositionUpdate?.(booking.id, position)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position])

  const iconUrl = typeIcons[booking.service.type]
  const roundedHeading = Math.round(heading / 10) * 10

  if (!position) return null

  return (
    <OverlayView
      position={{ lat: position[0], lng: position[1] }}
      mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
    >
      <img
        src={iconUrl}
        alt=""
        draggable={false}
        style={{
          width: 52,
          height: 52,
          objectFit: 'contain',
          transform: `translate(-50%, -50%) rotate(${roundedHeading}deg)`,
          transformOrigin: '50% 50%',
          transition: 'transform 0.15s linear',
          filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.35))',
          pointerEvents: 'none',
        }}
      />
    </OverlayView>
  )
}

export default function GoogleMapView({
  userCoords,
  locationAccuracy,
  focusServices = [],
  activeBookings = [],
  routeSession = 0,
  updateBookingStatus,
}) {
  const mapRef = useRef(null)
  const providerKey = useMapProviderKey()
  const [unitRoutes, setUnitRoutes] = useState({})

  const center = userCoords ? { lat: userCoords[0], lng: userCoords[1] } : DEFAULT_CENTER
  const bookedIds = new Set(activeBookings.map((b) => b.service.id))

  const onLoad = useCallback((map) => {
    mapRef.current = map
  }, [])

  const focusKey = [
    userCoords ? userCoords.join(',') : '',
    ...focusServices.map((s) => `${s.lat},${s.lng}`),
  ].join('|')

  useEffect(() => {
    const map = mapRef.current
    if (!map || !window.google) return
    const points = [...(userCoords ? [userCoords] : []), ...focusServices.map((s) => [s.lat, s.lng])]
    if (points.length === 0) return
    if (points.length === 1) {
      map.setCenter({ lat: points[0][0], lng: points[0][1] })
      map.setZoom(DEFAULT_ZOOM)
    } else {
      const bounds = new window.google.maps.LatLngBounds()
      points.forEach(([lat, lng]) => bounds.extend({ lat, lng }))
      map.fitBounds(bounds, 40)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey])

  const handleRouteReady = (id, route) => setUnitRoutes((prev) => ({ ...prev, [id]: route }))

  return (
    <GoogleMap
      key={providerKey}
      onLoad={onLoad}
      center={center}
      zoom={DEFAULT_ZOOM}
      mapContainerStyle={{ width: '100%', height: '100%' }}
      options={{
        zoomControl: true,
        zoomControlOptions: { position: window.google?.maps.ControlPosition.RIGHT_BOTTOM },
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
        gestureHandling: 'greedy', // always pannable/zoomable, even mid-animation, single-finger on touch
        draggable: true,
      }}
    >
      {userCoords && (
        <>
          <Marker
            position={{ lat: userCoords[0], lng: userCoords[1] }}
            icon={{ url: USER_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
          />
          {locationAccuracy != null && (
            <Circle
              center={{ lat: userCoords[0], lng: userCoords[1] }}
              radius={locationAccuracy}
              options={{ strokeColor: '#2563EB', strokeOpacity: 0.4, strokeWeight: 1, fillColor: '#2563EB', fillOpacity: 0.08 }}
            />
          )}
        </>
      )}

      {mockServices
        .filter((s) => !bookedIds.has(s.id))
        .map((service) => (
          <Marker
            key={service.id}
            position={{ lat: service.lat, lng: service.lng }}
            icon={{ url: typeIcons[service.type], scaledSize: new window.google.maps.Size(40, 40) }}
            title={service.name}
          />
        ))}

      {/* Route polyline is the exact geometry the icon animates along —
          always in sync, never a separate approximated line. */}
      {userCoords &&
        activeBookings
          .filter((b) => b.status !== 'arrived')
          .map((booking) => {
            const route = unitRoutes[booking.id]
            if (!route) return null
            return (
              <Polyline
                key={`route-${booking.id}`}
                path={route.map(([lat, lng]) => ({ lat, lng }))}
                options={{ strokeColor: '#2563EB', strokeWeight: 4, strokeOpacity: 0.7 }}
              />
            )
          })}

      {userCoords &&
        activeBookings.map((booking) => (
          <AnimatedGoogleUnit
            key={`${routeSession}-${booking.id}`}
            booking={booking}
            userCoords={userCoords}
            onArrive={(id) => updateBookingStatus(id, 'arrived')}
            onPositionUpdate={() => {}}
            onRouteReady={handleRouteReady}
          />
        ))}
    </GoogleMap>
  )
}
