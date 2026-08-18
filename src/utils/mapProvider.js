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

// ---------------------------------------------------------------------------
// Quota detection via console interception
//
// WHY THIS EXISTS: gm_authFailure is well-documented for AUTH-shaped
// failures (InvalidKeyMapError, RefererNotAllowedMapError,
// ApiNotActivatedMapError, BillingNotEnabledMapError, etc.) — an invalid or
// misconfigured key reliably triggers it. But when a key simply runs out
// of QUOTA, Google's JS loader typically still resolves successfully
// (window.google.maps exists, the map "loads") while silently degrading —
// grey/missing tiles, a "for development purposes only" watermark — and
// logs an error/warning to the console instead of calling gm_authFailure.
// There is no other client-side signal exposed for this specific failure
// mode, so this is the only way to detect it and advance the key chain.
//
// This is inherently a bit heuristic (it depends on Google's current
// console message wording/format), so it's scoped narrowly: it only
// matches messages that are clearly Google Maps-origin AND contain a
// known quota/error-type keyword, to avoid false-triggering on unrelated
// app errors that happen to mention "quota" or "limit".
// ---------------------------------------------------------------------------

const QUOTA_ERROR_PATTERNS = [
  /overquotamaperror/i,
  /retryableerrorrequestdenied/i,
  /apitargetblockedmaperror/i,
  /you have exceeded your request quota/i,
  /over query limit/i,
  /out of quota/i,
]

// Matches only when the message is clearly about Google Maps AND mentions
// one of the quota-shaped keywords above — requiring both avoids false
// positives from unrelated console noise elsewhere in the app.
function isGoogleMapsQuotaMessage(text) {
  if (!text) return false
  const mentionsGoogleMaps = /google maps/i.test(text)
  const mentionsQuota = QUOTA_ERROR_PATTERNS.some((re) => re.test(text))
  return mentionsGoogleMaps && mentionsQuota
}

let consoleWatcherInstalled = false
let watchedKeyIndex = -1
let watchedGeneration = -1
let watchedKeyTriggered = false
let onQuotaDetectedCallback = null

function stringifyConsoleArgs(args) {
  try {
    return args
      .map((a) => (typeof a === 'string' ? a : a?.message || JSON.stringify(a)))
      .join(' ')
  } catch {
    return ''
  }
}

// Installed exactly once for the lifetime of the page. Routes any
// Google-Maps-quota-shaped console output to whichever key is currently
// being watched (set via watchKeyForQuotaErrors below), regardless of
// whether that key is still being tested or has already gone live —
// covering both "quota hit immediately" and "quota hit later, after the
// key was already accepted" cases.
function installConsoleQuotaWatcher() {
  if (consoleWatcherInstalled) return
  consoleWatcherInstalled = true

  const originalError = console.error.bind(console)
  const originalWarn = console.warn.bind(console)

  console.error = (...args) => {
    originalError(...args)
    handlePotentialQuotaMessage(stringifyConsoleArgs(args))
  }

  console.warn = (...args) => {
    originalWarn(...args)
    handlePotentialQuotaMessage(stringifyConsoleArgs(args))
  }
}

function handlePotentialQuotaMessage(text) {
  if (watchedKeyIndex === -1 || watchedKeyTriggered) return
  if (!isGoogleMapsQuotaMessage(text)) return

  watchedKeyTriggered = true
  console.log(
    `[map-provider] Testing key ${watchedKeyIndex + 1}... FAILED (quota exceeded — detected via console message)`
  )
  console.warn(`[map-provider] Key #${watchedKeyIndex + 1} appears to be over quota: "${text}"`)
  onQuotaDetectedCallback?.(watchedKeyIndex, watchedGeneration)
}

// Starts (or re-points) quota watching at a specific key. Call this right
// before testing a key, and again right after a key goes live, so both
// "fails during initial load" and "fails later while already active" are
// covered by the same mechanism.
function watchKeyForQuotaErrors(keyIndex, myGeneration, onQuotaDetected) {
  installConsoleQuotaWatcher()
  watchedKeyIndex = keyIndex
  watchedGeneration = myGeneration
  watchedKeyTriggered = false
  onQuotaDetectedCallback = onQuotaDetected
}

function stopWatchingForQuotaErrors() {
  watchedKeyIndex = -1
  watchedGeneration = -1
  watchedKeyTriggered = false
  onQuotaDetectedCallback = null
}

// ---------------------------------------------------------------------------

// Called any time gm_authFailure fires OR a quota message is detected via
// the console watcher above — whether during the initial load attempt for
// a key, OR later, after that key was already marked 'google' and the map
// was already rendering. Either way, this key is now known-bad: move to
// the next one (or Leaflet if none left).
function handleLateOrEarlyAuthFailure(keyIndex, myGeneration) {
  if (myGeneration !== generation) return
  console.warn(`[map-provider] Key #${keyIndex + 1} reported auth/quota failure — advancing`)
  cleanupGoogleScript()
  const apiKeys = getGoogleApiKeys()
  advanceChain(keyIndex + 1, apiKeys, myGeneration)
}

function tryKey(keyIndex, apiKey, myGeneration) {
  console.log(`[map-provider] Testing key ${keyIndex + 1}...`)
  return new Promise((resolve) => {
    let settledInitial = false
    const finishInitial = (success) => {
      if (settledInitial) return
      settledInitial = true
      resolve(success)
    }

    // Start watching THIS key for a quota-shaped console message the
    // instant we begin testing it. If one shows up before finishInitial
    // has resolved, treat it exactly like an early gm_authFailure. If it
    // shows up after (once this key is live), handleLateOrEarlyAuthFailure
    // runs directly and advances the chain from here.
    watchKeyForQuotaErrors(keyIndex, myGeneration, (idx, gen) => {
      if (!settledInitial) {
        finishInitial(false)
      } else {
        handleLateOrEarlyAuthFailure(idx, gen)
      }
    })

    window.gm_authFailure = () => {
      if (myGeneration !== generation) return
      if (!settledInitial) {
        // Failure arrived before/during the initial load attempt.
        console.log(`[map-provider] Testing key ${keyIndex + 1}... FAILED (auth/quota failure)`)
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
      console.log(`[map-provider] Testing key ${keyIndex + 1}... FAILED (timed out)`)
      console.warn(`[map-provider] Key #${keyIndex + 1} load timed out`)
      finishInitial(false)
    }, LOAD_TIMEOUT_MS)

    window.__onGoogleMapsLoad = () => {
      if (myGeneration !== generation) return
      clearTimeout(timeout)
      if (!window.google?.maps) {
        console.log(`[map-provider] Testing key ${keyIndex + 1}... FAILED (script loaded but window.google.maps missing)`)
        finishInitial(false)
        return
      }
      // Report success immediately — gm_authFailure AND the quota console
      // watcher both remain wired up for this key, and will still catch a
      // late failure via the `settledInitial` branch above.
      console.log(`[map-provider] Testing key ${keyIndex + 1}... SUCCESS`)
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
      console.log(`[map-provider] Testing key ${keyIndex + 1}... FAILED (script tag error)`)
      console.warn(`[map-provider] Key #${keyIndex + 1} script tag failed`)
      finishInitial(false)
    }
    document.head.appendChild(script)
  })
}

async function advanceChain(startIndex, apiKeys, myGeneration) {
  if (myGeneration !== generation) return

  console.log(
    `[map-provider] advanceChain: trying keys ${startIndex + 1} through ${apiKeys.length} (${apiKeys.length} total configured)`
  )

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
      return // gm_authFailure + quota watcher stay wired up for THIS key and can still trigger a later advanceChain call
    }

    stopWatchingForQuotaErrors()
    cleanupGoogleScript()
  }

  if (myGeneration !== generation) return
  console.log('[map-provider] All keys tested, none succeeded — falling back to Leaflet')
  console.warn('[map-provider] All Google Maps keys failed — using Leaflet')
  stopWatchingForQuotaErrors()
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