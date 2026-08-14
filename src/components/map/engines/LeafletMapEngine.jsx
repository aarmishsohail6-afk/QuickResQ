import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, ZoomControl, useMap } from 'react-leaflet'
import L from 'leaflet'
import { getServiceIcon, getUserLocationIcon } from '../../../utils/leafletIcons'
import AnimatedUnitMarker from '../AnimatedUnitMarker'
import mockServices from '../../../data/mockServices.json'

const DEFAULT_CENTER = [24.9186, 67.0378]
const DEFAULT_ZOOM = 15

function FitBounds({ focusPoints, focusKey }) {
  const map = useMap()
  useEffect(() => {
    if (!focusPoints || focusPoints.length === 0) return
    if (focusPoints.length === 1) {
      map.setView(focusPoints[0], DEFAULT_ZOOM)
    } else {
      map.fitBounds(L.latLngBounds(focusPoints), { padding: [40, 40] })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, map])
  return null
}

export default function LeafletMapEngine({
  userCoords,
  locationAccuracy,
  focusServices = [],
  activeBookings = [],
  routeSession = 0,
  updateBookingStatus,
}) {
  const [unitPositions, setUnitPositions] = useState({})
  const [unitRoutes, setUnitRoutes] = useState({})

  const userIcon = useMemo(() => getUserLocationIcon(), [])
  const center = userCoords || DEFAULT_CENTER

  const focusKey = [
    userCoords ? userCoords.join(',') : '',
    ...focusServices.map((s) => `${s.lat},${s.lng}`),
  ].join('|')

  const focusPoints = useMemo(() => {
    return [
      ...(userCoords ? [userCoords] : []),
      ...focusServices.map((s) => [s.lat, s.lng]),
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey])

  const bookedIds = new Set(activeBookings.map((b) => b.service.id))

  const handleUnitPositionUpdate = (bookingId, pos) => {
    setUnitPositions((prev) => {
      const existing = prev[bookingId]
      if (existing && existing[0] === pos[0] && existing[1] === pos[1]) return prev
      return { ...prev, [bookingId]: pos }
    })
  }

  const handleRouteReady = (bookingId, coordinates) => {
    setUnitRoutes((prev) => ({ ...prev, [bookingId]: coordinates }))
  }

  return (
    <MapContainer
      center={center}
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
      <FitBounds focusPoints={focusPoints} focusKey={focusKey} />

      {userCoords && (
        <>
          {locationAccuracy != null && (
            <Circle
              center={userCoords}
              radius={locationAccuracy}
              pathOptions={{ color: '#2563EB', fillColor: '#2563EB', fillOpacity: 0.08, weight: 1, opacity: 0.4 }}
            />
          )}
          <Marker position={userCoords} icon={userIcon}>
            <Popup>
              You are here
              {locationAccuracy != null && (
                <>
                  <br />
                  <span style={{ fontSize: 11, color: '#64748B' }}>Accuracy: ±{Math.round(locationAccuracy)}m</span>
                </>
              )}
            </Popup>
          </Marker>
        </>
      )}

      {mockServices
        .filter((service) => !bookedIds.has(service.id))
        .map((service) => (
          <Marker key={service.id} position={[service.lat, service.lng]} icon={getServiceIcon(service.type)}>
            <Popup>
              <div className="text-sm">
                <p className="font-semibold text-brand-text">{service.name}</p>
                <p className="text-brand-subtext capitalize">{service.type}</p>
                <a href={`tel:${service.phone}`} className="text-brand-secondary font-medium">{service.phone}</a>
              </div>
            </Popup>
          </Marker>
        ))}

      {userCoords &&
        activeBookings
          .filter((b) => b.status !== 'arrived')
          .map((booking) => {
            const fullRoute = unitRoutes[booking.id]
            const currentPos = unitPositions[booking.id]
            if (!currentPos) return null
            const routePositions = fullRoute || [currentPos, userCoords]
            return (
              <Polyline
                key={`route-${booking.id}`}
                positions={routePositions}
                pathOptions={{ color: '#2563EB', weight: 4, opacity: 0.7 }}
              />
            )
          })}

      {userCoords &&
        activeBookings.map((booking) => (
          <AnimatedUnitMarker
            key={`${routeSession}-${booking.id}`}
            booking={booking}
            userCoords={userCoords}
            onArrive={(id) => updateBookingStatus(id, 'arrived')}
            onPositionUpdate={handleUnitPositionUpdate}
            onRouteReady={handleRouteReady}
          />
        ))}
    </MapContainer>
  )
}
