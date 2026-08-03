import { useEffect, useRef, useState } from 'react'
import { computeCumulativeDistances, getBearing } from './routingEngine'

/**
 * Animates a point along a real route (array of [lat,lng]) at constant
 * speed over `durationMs`, following every turn in the geometry rather than
 * cutting straight toward the destination. Returns the current position AND
 * heading (degrees) every frame, so a vehicle icon can rotate to face the
 * direction of travel. Shared by every moving-icon feature in the app.
 */
export function useRouteAnimation(route, { durationMs = 30000, active = true, onComplete } = {}) {
  const [position, setPosition] = useState(route?.[0] || null)
  const [heading, setHeading] = useState(0)
  const frameRef = useRef(null)
  const startRef = useRef(null)
  const distancesRef = useRef([])
  const totalRef = useRef(0)

  useEffect(() => {
    if (!route || route.length < 2) return
    distancesRef.current = computeCumulativeDistances(route)
    totalRef.current = distancesRef.current[distancesRef.current.length - 1]
    setPosition(route[0])
    setHeading(getBearing(route[0], route[1]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])

  useEffect(() => {
    if (!active || !route || route.length < 2) return
    startRef.current = null

    function step(ts) {
      if (!startRef.current) startRef.current = ts
      const elapsed = ts - startRef.current
      const t = Math.min(elapsed / durationMs, 1)
      const targetDist = t * totalRef.current

      const distances = distancesRef.current
      let idx = 0
      while (idx < distances.length - 1 && distances[idx + 1] < targetDist) idx++

      const segStart = route[idx]
      const segEnd = route[Math.min(idx + 1, route.length - 1)]
      const segLen = distances[idx + 1] - distances[idx] || 1
      const segT = Math.min(1, Math.max(0, (targetDist - distances[idx]) / segLen))

      const lat = segStart[0] + (segEnd[0] - segStart[0]) * segT
      const lng = segStart[1] + (segEnd[1] - segStart[1]) * segT
      setPosition([lat, lng])
      setHeading(getBearing(segStart, segEnd))

      if (t < 1) frameRef.current = requestAnimationFrame(step)
      else onComplete?.()
    }

    frameRef.current = requestAnimationFrame(step)
    return () => frameRef.current && cancelAnimationFrame(frameRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, route, durationMs])

  return { position, heading }
}