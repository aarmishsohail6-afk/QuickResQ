import { useEffect, useState } from 'react'

let loadPromise = null
let cachedStatus = null // 'ready' | 'error'

// Every mounted useMapProvider() instance registers a listener here so
// that a failure detected by ONE map (e.g. gm_authFailure firing while
// the Home page map is open) immediately flips EVERY other mounted map
// (Pharmacy, Disaster, Settings, etc.) to Leaflet too — not just the one
// that happened to trigger it, and not just future mounts.
const listeners = new Set()

function notifyListeners(status) {
  listeners.forEach((fn) => fn(status))
}

const SCRIPT_ID = 'google-maps-script'
const LOAD_TIMEOUT_MS = 6000

function loadGoogleMapsScript() {
  if (loadPromise) return loadPromise

  loadPromise = new Promise((resolve, reject) => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

    if (!apiKey) {
      reject(new Error('Missing VITE_GOOGLE_MAPS_API_KEY'))
      return
    }

    // CRITICAL: Google does NOT throw a catchable JS error for auth/billing/
    // quota failures (InvalidKeyMapError, RefererNotAllowedMapError,
    // ExpiredKeyMapError, OverQuotaMapError, ApiNotActivatedMapError, etc).
    // Instead it calls this global callback — AFTER the script has already
    // loaded successfully — and then paints its own "error page" directly
    // into the map <div>, replacing whatever was there. Because that
    // happens post-load, script.onerror and the load promise's .catch()
    // below never see it, which is exactly why quota failures were
    // previously showing a broken Google error screen instead of quietly
    // falling back to Leaflet. Registering this hook is what actually
    // catches that case.
    window.gm_authFailure = () => {
      console.warn('[map-provider] Google Maps auth/quota failure — falling back to Leaflet')
      cachedStatus = 'error'
      notifyListeners('leaflet')
    }

    if (window.google?.maps) {
      resolve(window.google.maps)
      return
    }
    const existing = document.getElementById(SCRIPT_ID)
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google?.maps))
      existing.addEventListener('error', () => reject(new Error('Google Maps script failed to load')))
      return
    }

    const timeout = setTimeout(() => reject(new Error('Google Maps load timed out')), LOAD_TIMEOUT_MS)

    window.__onGoogleMapsLoad = () => {
      clearTimeout(timeout)
      if (window.google?.maps) resolve(window.google.maps)
      else reject(new Error('Google Maps loaded but window.google.maps missing'))
    }

    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=__onGoogleMapsLoad`
    script.async = true
    script.defer = true
    script.onerror = () => {
      clearTimeout(timeout)
      reject(new Error('Google Maps script tag failed (network/blocked/invalid key)'))
    }
    document.head.appendChild(script)
  })

  return loadPromise
}

/**
 * Runtime provider detection: tries Google Maps first, and on ANY failure
 * (missing/invalid key, quota exceeded, disabled key, billing issue,
 * network failure, timeout, script blocked, OR a post-load auth/quota
 * failure reported via window.gm_authFailure) silently and automatically
 * resolves to 'leaflet' instead — no user-facing error, no blank map, no
 * Google error overlay left on screen.
 *
 * The result is cached module-wide so every map on the page agrees on the
 * same active provider without re-attempting the load per component, AND
 * every currently-mounted map is subscribed via `listeners` so a failure
 * detected at any point in the app's lifetime (not just at initial load)
 * flips all of them to Leaflet together, in the same render pass — this
 * is what makes the fallback feel instant and unnoticed rather than a
 * flash of a broken map.
 */
export function useMapProvider() {
  const [provider, setProvider] = useState(
    cachedStatus === 'error' ? 'leaflet' : cachedStatus === 'ready' ? 'google' : 'loading'
  )

  useEffect(() => {
    const listener = (status) => setProvider(status)
    listeners.add(listener)

    if (cachedStatus === 'ready') {
      setProvider('google')
    } else if (cachedStatus === 'error') {
      setProvider('leaflet')
    } else {
      loadGoogleMapsScript()
        .then(() => {
          // A gm_authFailure may have fired while the script was still
          // resolving (race between load success and an immediate auth
          // rejection) — don't clobber an error status that already won.
          if (cachedStatus === 'error') return
          cachedStatus = 'ready'
          setProvider('google')
        })
        .catch((err) => {
          console.warn('[map-provider] Falling back to Leaflet:', err.message)
          cachedStatus = 'error'
          notifyListeners('leaflet')
        })
    }

    return () => {
      listeners.delete(listener)
    }
  }, [])

  return provider // 'loading' | 'google' | 'leaflet'
}