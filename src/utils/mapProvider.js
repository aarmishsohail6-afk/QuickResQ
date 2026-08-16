import { useEffect, useState } from 'react'

const SCRIPT_ID = 'google-maps-script'
const LOAD_TIMEOUT_MS = 8000

let generation = 0
let status = 'idle' // 'idle' | 'loading' | 'google' | 'leaflet'
let providerVersion = 0
let started = false
let activeKeyIndex = -1 // which key index is currently considered "live" (status === 'google')

const listeners = new Set()

function setStatus(next) {
  status = next
  providerVersion += 1
  listeners.forEach((fn) => fn(status))
}

function getGoogleApiKeys() {
  const env = import.meta.env || {}
  return Object.keys(env)
    .filter((k) => /^VITE_GOOGLE_MAPS_API_KEY(_\d+)?$/.test(k))
    .sort((a, b) => {
      const numA = a === 'VITE_GOOGLE_MAPS_API_KEY' ? 1 : parseInt(a.match(/_(\d+)$/)[1], 10)
      const numB = b === 'VITE_GOOGLE_MAPS_API_KEY' ? 1 : parseInt(b.match(/_(\d+)$/)[1], 10)
      return numA - numB
    })
    .map((k) => env[k])
    .filter(Boolean)
}

function cleanupGoogleScript() {
  const existing = document.getElementById(SCRIPT_ID)
  if (existing) existing.remove()
  if (window.google) {
    try {
      delete window.google
    } catch {
      window.google = undefined
    }
  }
  window.gm_authFailure = undefined
  window.__onGoogleMapsLoad = undefined
}

// Called any time gm_authFailure fires — whether during the initial load
// attempt for a key, OR later, after that key was already marked 'google'
// and the map was already rendering. Either way, this key is now known-bad:
// move to the next one (or Leaflet if none left).
function handleLateOrEarlyAuthFailure(keyIndex, myGeneration) {
  if (myGeneration !== generation) return
  console.warn(`[map-provider] Key #${keyIndex + 1} reported auth/quota failure — advancing`)
  cleanupGoogleScript()
  const apiKeys = getGoogleApiKeys()
  advanceChain(keyIndex + 1, apiKeys, myGeneration)
}

function tryKey(keyIndex, apiKey, myGeneration) {
  console.log(`[map-provider] Attempting key #${keyIndex + 1}...`)
  return new Promise((resolve) => {
    let settledInitial = false
    const finishInitial = (success) => {
      if (settledInitial) return
      settledInitial = true
      resolve(success)
    }

    window.gm_authFailure = () => {
      if (myGeneration !== generation) return
      if (!settledInitial) {
        // Failure arrived before/during the initial load attempt.
        console.warn(`[map-provider] Key #${keyIndex + 1} auth/quota failure (during initial load)`)
        finishInitial(false)
      } else {
        // Failure arrived AFTER this key was already accepted as working —
        // Google sometimes reports success first, then flags the key bad
        // moments later. Treat this as a late failure and move on.
        handleLateOrEarlyAuthFailure(keyIndex, myGeneration)
      }
    }

    const timeout = setTimeout(() => {
      if (myGeneration !== generation) return
      console.warn(`[map-provider] Key #${keyIndex + 1} load timed out`)
      finishInitial(false)
    }, LOAD_TIMEOUT_MS)

    window.__onGoogleMapsLoad = () => {
      if (myGeneration !== generation) return
      clearTimeout(timeout)
      if (!window.google?.maps) {
        finishInitial(false)
        return
      }
      // Report success immediately — gm_authFailure remains wired up above
      // and will still catch a late failure via the `settledInitial` branch.
      console.log(`[map-provider] Key #${keyIndex + 1} script loaded successfully`)
      finishInitial(true)
    }

    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=places&callback=__onGoogleMapsLoad`
    script.async = true
    script.defer = true
    script.onerror = () => {
      if (myGeneration !== generation) return
      clearTimeout(timeout)
      console.warn(`[map-provider] Key #${keyIndex + 1} script tag failed`)
      finishInitial(false)
    }
    document.head.appendChild(script)
  })
}

async function advanceChain(startIndex, apiKeys, myGeneration) {
  if (myGeneration !== generation) return

  for (let i = startIndex; i < apiKeys.length; i++) {
    if (myGeneration !== generation) return

    if (i > 0 || status === 'google') {
      // Switching keys: unmount every mounted <GoogleMap> before touching
      // window.google again, so no stale Marker/Polyline reference crashes.
      setStatus('loading')
      await new Promise((r) => setTimeout(r, 60))
      if (myGeneration !== generation) return
      cleanupGoogleScript()
    }

    const success = await tryKey(i, apiKeys[i], myGeneration)
    if (myGeneration !== generation) return

    if (success) {
      activeKeyIndex = i
      console.log(`[map-provider] Using Google Maps with key #${i + 1}`)
      setStatus('google')
      return // gm_authFailure stays wired up for THIS key and can still trigger a later advanceChain call
    }

    cleanupGoogleScript()
  }

  if (myGeneration !== generation) return
  console.warn('[map-provider] All Google Maps keys failed — using Leaflet')
  activeKeyIndex = -1
  setStatus('leaflet')
}

function startLoad() {
  if (started) return
  started = true
  generation += 1
  const myGeneration = generation
  console.log('[map-provider] startLoad() called')
  setStatus('loading')
  const apiKeys = getGoogleApiKeys()
  console.log(`[map-provider] Starting fallback chain with ${apiKeys.length} key(s)`)
  if (apiKeys.length === 0) {
    console.warn('[map-provider] No Google Maps API keys configured — using Leaflet')
    setStatus('leaflet')
    return
  }
  advanceChain(0, apiKeys, myGeneration)
}

export function useMapProvider() {
  const [provider, setProvider] = useState(status === 'idle' ? 'loading' : status)

  useEffect(() => {
    const listener = (next) => setProvider(next)
    listeners.add(listener)

    if (status === 'idle') {
      startLoad()
    } else {
      setProvider(status)
    }

    return () => {
      listeners.delete(listener)
    }
  }, [])

  return provider === 'idle' ? 'loading' : provider
}

export function useMapProviderKey() {
  const [version, setVersion] = useState(providerVersion)

  useEffect(() => {
    const listener = () => setVersion(providerVersion)
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, [])

  return version
}