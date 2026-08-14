const routeCache = new Map()
const CACHE_TTL_MS = 5 * 60 * 1000
const activeControllers = new Map()

const ORS_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson'

function cacheKey(start, end) {
  return `${start[0].toFixed(5)},${start[1].toFixed(5)}|${end[0].toFixed(5)},${end[1].toFixed(5)}`
}

async function fetchOrsRoute(start, end, signal) {
  const apiKey = import.meta.env.VITE_ORS_API_KEY
  if (!apiKey) throw new Error('Missing VITE_ORS_API_KEY')

  const res = await fetch(ORS_URL, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      // ORS wants [lng, lat] order, opposite of our [lat, lng] convention.
      coordinates: [
        [start[1], start[0]],
        [end[1], end[0]],
      ],
    }),
    signal,
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`ORS request failed: ${res.status} ${body.slice(0, 200)}`)
  }

  const data = await res.json()
  const coords = data.features?.[0]?.geometry?.coordinates
  if (!coords || coords.length === 0) throw new Error('ORS returned no route geometry')

  return coords.map(([lng, lat]) => [lat, lng])
}

function samePoint(a, b) {
  return a && b && a[0] === b[0] && a[1] === b[1]
}

function withExactEndpoints(points, start, end) {
  const normalized = [...points]
  if (!samePoint(normalized[0], start)) normalized.unshift(start)
  if (!samePoint(normalized[normalized.length - 1], end)) normalized.push(end)
  return normalized
}

/**
 * Fetches a real road-network route between two points via OpenRouteService
 * — used for both the Google Maps and Leaflet display providers, so route
 * geometry is identical regardless of which one is active. Caches results
 * for 5 minutes and cancels any in-flight request for the same key before
 * starting a new one. Falls back to a straight two-point line if the
 * request fails (missing/invalid key, quota exceeded, network error), so
 * movement never breaks — just degrades gracefully.
 */
export async function getRoute(start, end) {
  const key = cacheKey(start, end)
  const cached = routeCache.get(key)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.points
  }

  activeControllers.get(key)?.abort()
  const controller = new AbortController()
  activeControllers.set(key, controller)

  try {
    const points = withExactEndpoints(await fetchOrsRoute(start, end, controller.signal), start, end)
    console.log('[routing] ORS route resolved:', points.length, 'points')
    routeCache.set(key, { points, timestamp: Date.now() })
    return points
  } catch (err) {
    if (err.name === 'AbortError') throw err
    console.warn('[routing] Falling back to straight line:', err.message)
    const fallback = [start, end]
    routeCache.set(key, { points: fallback, timestamp: Date.now() })
    return fallback
  } finally {
    activeControllers.delete(key)
  }
}

export function computeCumulativeDistances(points) {
  const distances = [0]
  for (let i = 1; i < points.length; i++) {
    const [lat1, lng1] = points[i - 1]
    const [lat2, lng2] = points[i]
    const d = Math.sqrt((lat2 - lat1) ** 2 + (lng2 - lng1) ** 2)
    distances.push(distances[i - 1] + d)
  }
  return distances
}

export function getBearing([lat1, lng1], [lat2, lng2]) {
  const toRad = (d) => (d * Math.PI) / 180
  const toDeg = (r) => (r * 180) / Math.PI
  const dLng = toRad(lng2 - lng1)
  const y = Math.sin(dLng) * Math.cos(toRad(lat2))
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}
