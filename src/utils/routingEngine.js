const routeCache = new Map()
const CACHE_TTL_MS = 5 * 60 * 1000
const activeControllers = new Map()

const ORS_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson'

function cacheKey(start, end) {
  return `${start[0].toFixed(5)},${start[1].toFixed(5)}|${end[0].toFixed(5)},${end[1].toFixed(5)}`
}

// Same pattern as mapProvider.js's getGoogleApiKeys(): picks up
// VITE_ORS_API_KEY, VITE_ORS_API_KEY_2, VITE_ORS_API_KEY_3, ... in numeric
// order (unsuffixed key treated as #1), regardless of how many are
// actually defined — works for 2 keys or 5 keys or any count.
function getOrsApiKeys() {
  const env = import.meta.env || {}
  return Object.keys(env)
    .filter((k) => /^VITE_ORS_API_KEY(_\d+)?$/.test(k))
    .sort((a, b) => {
      const numA = a === 'VITE_ORS_API_KEY' ? 1 : parseInt(a.match(/_(\d+)$/)[1], 10)
      const numB = b === 'VITE_ORS_API_KEY' ? 1 : parseInt(b.match(/_(\d+)$/)[1], 10)
      return numA - numB
    })
    .map((k) => env[k])
    .filter(Boolean)
}

// Attempts a single ORS key. Returns the decoded [lat,lng] route on
// success, or throws on failure (caller decides whether to move to the
// next key or give up). A 401/403 (bad key) and a 429 (quota/rate-limit
// exceeded) are both treated as "this key is done, try the next one" —
// same spirit as gm_authFailure in mapProvider.js.
async function tryOrsKey(keyIndex, apiKey, start, end, signal) {
  console.log(`[routing] Testing ORS key ${keyIndex + 1}...`)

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
    const reason =
      res.status === 401 || res.status === 403
        ? 'invalid/unauthorized key'
        : res.status === 429
        ? 'quota/rate-limit exceeded'
        : `HTTP ${res.status}`
    console.log(`[routing] Testing ORS key ${keyIndex + 1}... FAILED (${reason})`)
    throw new Error(`ORS request failed: ${res.status} ${body.slice(0, 200)}`)
  }

  const data = await res.json()
  const coords = data.features?.[0]?.geometry?.coordinates
  if (!coords || coords.length === 0) {
    console.log(`[routing] Testing ORS key ${keyIndex + 1}... FAILED (no route geometry returned)`)
    throw new Error('ORS returned no route geometry')
  }

  console.log(`[routing] Testing ORS key ${keyIndex + 1}... SUCCESS`)
  return coords.map(([lng, lat]) => [lat, lng])
}

// Walks the configured ORS keys in order (1 -> 2 -> 3 -> ... -> N),
// same fallback-chain shape as mapProvider.js's advanceChain(). The first
// key that returns a usable route wins; a key that fails (bad key, quota
// exceeded, network error, etc.) is skipped in favor of the next one. If
// every key fails, throws so the caller's existing straight-line fallback
// kicks in.
async function fetchOrsRoute(start, end, signal) {
  const apiKeys = getOrsApiKeys()

  if (apiKeys.length === 0) {
    throw new Error('Missing VITE_ORS_API_KEY (no ORS keys configured)')
  }

  console.log(`[routing] Starting ORS fallback chain with ${apiKeys.length} key(s)`)

  let lastError = null
  for (let i = 0; i < apiKeys.length; i++) {
    try {
      const points = await tryOrsKey(i, apiKeys[i], start, end, signal)
      console.log(`[routing] Using ORS key #${i + 1}`)
      return points
    } catch (err) {
      if (err.name === 'AbortError') throw err
      lastError = err
      // fall through to the next key
    }
  }

  console.log('[routing] All ORS keys tested, none succeeded — falling back to straight line')
  throw lastError || new Error('All ORS keys failed')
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
 * geometry is identical regardless of which one is active. Tries every
 * configured VITE_ORS_API_KEY(_N) in order, falling back to the next key
 * if one fails/hits its quota (see fetchOrsRoute above). Caches results
 * for 5 minutes and cancels any in-flight request for the same key before
 * starting a new one. Falls back to a straight two-point line if EVERY
 * key fails (missing/invalid keys, quota exceeded, network error), so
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