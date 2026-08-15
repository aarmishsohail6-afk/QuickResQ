import { useEffect, useState } from 'react'

let cachedStatus = null // 'ready' | 'error'
let keyVersion = 0

const listeners = new Set()

function notifyListeners(status) {
  keyVersion += 1
  cachedStatus = status === 'google' ? 'ready' : status === 'leaflet' ? 'error' : null
  listeners.forEach((fn) => fn(status))
}

const SCRIPT_ID = 'google-maps-script'
const LOAD_TIMEOUT_MS = 6000

function getApiKeys() {
  const keys = [
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY_2,
  ].filter(Boolean)
  console.log('[map-provider] Available keys:', keys.length, keys.map(k => k ? k.slice(0, 8) + '...' : 'MISSING'))
  return keys
}

function cleanupGoogleScript() {
  const existing = document.getElementById(SCRIPT_ID)
  if (existing) existing.remove()
  if (window.google) delete window.google
  window.gm_authFailure = undefined
  window.__onGoogleMapsLoad = undefined
}

let attemptIndex = 0
let settledThisAttempt = false // becomes true once THIS attempt's script.onload/onerror/timeout fires
let lateFailureTriggered = false // guards against gm_authFailure firing twice for the same attempt

function tryKey(keyIndex) {
  const apiKeys = getApiKeys()
  const apiKey = apiKeys[keyIndex]
  if (!apiKey) return Promise.resolve(false) // no more keys

  attemptIndex = keyIndex
  settledThisAttempt = false
  lateFailureTriggered = false

  return new Promise((resolveAttempt) => {
    // Fires either immediately (bad key detected right away) OR AFTER the
    // script already called __onGoogleMapsLoad successfully (Google's known
    // behavior: it reports load success first, then separately flags an
    // auth/billing/quota problem). We must handle BOTH cases — that's why
    // this can trigger a retry even when settledThisAttempt is already true.
    window.gm_authFailure = () => {
      if (lateFailureTriggered) return
      lateFailureTriggered = true
      console.warn(`[map-provider] Key #${keyIndex + 1} auth/quota failure (settled=${settledThisAttempt})`)
      cleanupGoogleScript()
      resolveAttempt(false)
    }

    const timeout = setTimeout(() => {
      if (settledThisAttempt || lateFailureTriggered) return
      settledThisAttempt = true
      console.warn(`[map-provider] Key #${keyIndex + 1} load timed out`)
      cleanupGoogleScript()
      resolveAttempt(false)
    }, LOAD_TIMEOUT_MS)

    window.__onGoogleMapsLoad = () => {
      if (lateFailureTriggered) return
      settledThisAttempt = true
      clearTimeout(timeout)
      if (window.google?.maps) {
        // Looks successful — but gm_authFailure may STILL fire moments from
        // now if this key is actually invalid/over quota. We wait a short
        // grace period before declaring this key genuinely good.
        setTimeout(() => {
          if (!lateFailureTriggered) resolveAttempt(true)
        }, 400)
      } else {
        cleanupGoogleScript()
        resolveAttempt(false)
      }
    }

    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=__onGoogleMapsLoad`
    script.async = true
    script.defer = true
    script.onerror = () => {
      if (lateFailureTriggered) return
      settledThisAttempt = true
      clearTimeout(timeout)
      console.warn(`[map-provider] Key #${keyIndex + 1} script tag failed`)
      cleanupGoogleScript()
      resolveAttempt(false)
    }
    document.head.appendChild(script)
  })
}

async function loadWithFallback() {
  const apiKeys = getApiKeys()

  for (let i = 0; i < apiKeys.length; i++) {
    if (i > 0) {
      // Switching keys: tell every consumer to unmount their Google map NOW
      // (before we touch window.google again), so no mounted <Marker>/
      // <Polyline> is left holding a stale reference when we clean up.
      notifyListeners('loading')
      await new Promise((r) => setTimeout(r, 50))
    }

    const success = await tryKey(i)
    if (success) return true
  }

  return false
}

let inFlight = null

function startLoad() {
  if (inFlight) return inFlight
  inFlight = loadWithFallback().then((success) => {
    if (success) {
      notifyListeners('google')
    } else {
      console.warn('[map-provider] All Google Maps keys failed, falling back to Leaflet')
      notifyListeners('leaflet')
    }
    inFlight = null
  })
  return inFlight
}

export function useMapProvider() {
  const [provider, setProvider] = useState(
    cachedStatus === 'ready' ? 'google' : cachedStatus === 'error' ? 'leaflet' : 'loading'
  )

  useEffect(() => {
    const listener = (status) => setProvider(status)
    listeners.add(listener)

    if (cachedStatus === 'ready') {
      setProvider('google')
    } else if (cachedStatus === 'error') {
      setProvider('leaflet')
    } else {
      startLoad()
    }

    return () => {
      listeners.delete(listener)
    }
  }, [])

  return provider // 'loading' | 'google' | 'leaflet'
}

/**
 * Increments whenever the active key/provider changes. Pass as a `key` prop
 * on any <GoogleMap> so React fully remounts it after a key switch.
 */
export function useMapProviderKey() {
  const [version, setVersion] = useState(keyVersion)

  useEffect(() => {
    const listener = () => setVersion(keyVersion)
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, [])

  return version
}