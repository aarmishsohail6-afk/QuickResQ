import { useEffect, useState } from 'react'

let loadPromise = null
let cachedStatus = null // 'ready' | 'error'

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
 * network failure, timeout, script blocked) silently and automatically
 * resolves to 'leaflet' instead — no user-facing error, no blank map.
 * The result is cached module-wide so every map on the page agrees on
 * the same active provider without re-attempting the load per component.
 */
export function useMapProvider() {
  const [provider, setProvider] = useState(
    cachedStatus === 'error' ? 'leaflet' : cachedStatus === 'ready' ? 'google' : 'loading'
  )

  useEffect(() => {
    if (cachedStatus) return
    loadGoogleMapsScript()
      .then(() => {
        cachedStatus = 'ready'
        setProvider('google')
      })
      .catch((err) => {
        console.warn('[map-provider] Falling back to Leaflet:', err.message)
        cachedStatus = 'error'
        setProvider('leaflet')
      })
  }, [])

  return provider // 'loading' | 'google' | 'leaflet'
}