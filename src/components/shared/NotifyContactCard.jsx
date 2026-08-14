import { useEffect, useRef } from 'react'
import { useSettingsStore } from '../../store/settingsStore'
import { useBookingStore } from '../../store/bookingStore'
import { queueNotification } from '../../utils/notifyContactBatcher'

const NOTIFIED_IDS_KEY = 'quickresq-notified-booking-ids'

// A plain in-memory ref (firedRef) only guards against double-firing
// within the SAME mount — it resets to false every time this component
// remounts. Since activeBookings is persisted via zustand/persist,
// simply reloading the page remounts a NotifyContactCard for every
// still-active booking, and the effect below would fire (and email)
// again. This sessionStorage-backed set makes "already notified"
// survive remounts/reloads, scoped to the current browser tab session.
function loadNotifiedIds() {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.sessionStorage.getItem(NOTIFIED_IDS_KEY)
    return new Set(raw ? JSON.parse(raw) : [])
  } catch {
    return new Set()
  }
}

function markNotified(bookingId) {
  if (typeof window === 'undefined') return
  const ids = loadNotifiedIds()
  ids.add(bookingId)
  window.sessionStorage.setItem(NOTIFIED_IDS_KEY, JSON.stringify([...ids]))
}

export default function NotifyContactCard({
  booking,
  userCoords,
  onStatusChange = () => {},
}) {
  const { emergencyContacts, userName } = useSettingsStore()
  const { locationSource, manualAddress } = useBookingStore()

  const firedRef = useRef(false)

  const contactsWithEmail = emergencyContacts.filter(
    (c) => c.email && c.email.trim()
  )

  useEffect(() => {
    firedRef.current = false
  }, [booking.id])

  useEffect(() => {
    if (contactsWithEmail.length === 0) {
      onStatusChange(booking.id, 'no-contact', 0)
      return
    }

    if (!userCoords || firedRef.current) return

    // Already emailed for this booking in an earlier mount (e.g. before a
    // page reload) — don't send again, just report it as already sent.
    if (loadNotifiedIds().has(booking.id)) {
      firedRef.current = true
      onStatusChange(booking.id, 'sent', 0)
      return
    }

    firedRef.current = true
    let cancelled = false

    const savedLocation =
      locationSource === 'manual'
        ? {
            address: manualAddress || null,
            lat: userCoords?.[0] ?? null,
            lng: userCoords?.[1] ?? null,
          }
        : null

    onStatusChange(booking.id, 'sending', 0)

    queueNotification({
      booking,
      contacts: contactsWithEmail.map((c) => ({
        name: c.name,
        email: c.email,
      })),
      userName,
      userCoords,
      savedLocation,
    })
      .then(({ ok, data }) => {
        if (cancelled) return

        if (ok) {
          markNotified(booking.id)
        }

        // Persistent notification for the whole batch is created once in
        // Home.jsx (see the notifyStatuses effect there), not per booking —
        // this just reports this booking's own send result upward.
        onStatusChange(
          booking.id,
          ok ? 'sent' : 'failed',
          data.sentCount || 0
        )
      })

      .catch(() => {
        if (!cancelled) {
          onStatusChange(booking.id, 'failed', 0)
        }
      })

    return () => {
      cancelled = true
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id, locationSource, manualAddress, userCoords])

  return null
}