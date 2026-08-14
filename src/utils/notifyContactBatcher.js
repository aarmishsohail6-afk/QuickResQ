// Collects notify-contact requests that fire close together in time
// (e.g. one NotifyContactCard per booked service, whose effects may not
// all resolve in the exact same tick since each depends on userCoords
// arriving from async GPS) and sends them as a SINGLE API call with a
// combined emergencyTypes list, instead of one email per service.
//
// A short setTimeout window (rather than queueMicrotask) is used
// deliberately: microtasks only catch calls queued in the same
// synchronous commit. If two cards' effects run in back-to-back but
// separate commits (common when userCoords updates trigger a couple of
// quick re-renders), a microtask-only batch would split them into two
// flushes -> two emails. A short real-time window is more forgiving.
const FLUSH_WINDOW_MS = 60

let queue = []
let flushTimer = null

// Shared per-batch context — last card to queue "wins", but all cards
// in a batch share the same contacts/userName/location anyway.
let contactsRef = null
let userNameRef = null
let userCoordsRef = null
let savedLocationRef = null

function scheduleFlush() {
  if (flushTimer) return
  flushTimer = setTimeout(flush, FLUSH_WINDOW_MS)
}

async function flush() {
  const batch = queue
  queue = []
  flushTimer = null

  if (batch.length === 0) return

  try {
    const res = await fetch('/api/notify-contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contacts: contactsRef,
        userName: userNameRef,
        emergencyTypes: batch.map((b) => b.service.type),
        lat: userCoordsRef?.[0],
        lng: userCoordsRef?.[1],
        etaMinutes: batch[0].service.etaMinutes ?? '—',
        savedLocation: savedLocationRef,
      }),
    })
    const data = await res.json().catch(() => ({}))
    batch.forEach((b) => b.resolve({ ok: res.ok, data }))
  } catch (err) {
    batch.forEach((b) => b.reject(err))
  }
}

/**
 * Queue a booking's notification. All bookings queued within the same
 * short window are merged into one email. Returns a promise that
 * resolves with { ok, data } once the batched request completes.
 */
export function queueNotification({ booking, contacts, userName, userCoords, savedLocation }) {
  contactsRef = contacts
  userNameRef = userName
  userCoordsRef = userCoords
  savedLocationRef = savedLocation

  return new Promise((resolve, reject) => {
    queue.push({ bookingId: booking.id, service: booking.service, resolve, reject })
    scheduleFlush()
  })
}