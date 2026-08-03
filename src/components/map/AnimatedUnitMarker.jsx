import { useEffect, useMemo, useState, useRef } from 'react'
import { Marker, Popup } from 'react-leaflet'
import { getServiceIcon } from '../../utils/leafletIcons'
import { getRoute } from '../../utils/routingEngine'
import { useRouteAnimation } from '../../utils/useRouteAnimation'

const DEMO_DURATION_MS = 30000 // 30 real seconds = simulated "several minutes"

export default function AnimatedUnitMarker({ booking, userCoords, onArrive, onPositionUpdate, onRouteReady }) {
  const start = [booking.service.lat, booking.service.lng]
  const [route, setRoute] = useState(null)
  // Locks the destination the FIRST time it's available and never refetches
  // after that — GPS updates continuously with tiny coordinate changes,
  // and refetching on every one of those was resetting the route/animation
  // back to frame 0 repeatedly, which looked like it never moved.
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

  const icon = useMemo(
    () => getServiceIcon(booking.service.type, { animated: true, heading }),
    [booking.service.type, Math.round(heading / 10)]
  )

  if (!position) return null

  return (
    <Marker position={position} icon={icon}>
      <Popup>
        <div className="text-sm">
          <p className="font-semibold text-brand-text">{booking.service.name}</p>
          <p className="text-brand-subtext capitalize">En route — {booking.status}</p>
        </div>
      </Popup>
    </Marker>
  )
}