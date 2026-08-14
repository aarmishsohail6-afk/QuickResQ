import { create } from 'zustand'
import { persist } from 'zustand/middleware'

function toPrecision7(value) {
  return Math.round(value * 1e7) / 1e7
}

// Keep in sync with NOTIFIED_IDS_KEY in NotifyContactCard.jsx — cleared
// whenever bookings are cleared so stale booking ids don't linger forever
// in sessionStorage, and so a freshly re-used booking id (unlikely, but
// not impossible) can't be mistaken for "already notified".
const NOTIFIED_IDS_KEY = 'quickresq-notified-booking-ids'

export const useBookingStore = create(
  persist(
    (set, get) => ({
      // Location state
      userCoords: null,
      locationAccuracy: null, // meters, from position.coords.accuracy — null when manual
      locationStatus: 'locating',
      locationSource: 'gps', // 'gps' | 'manual' — persisted
      manualAddress: null, // human-readable text for the manual pin — persisted
      _watchId: null,

      requestLocation: () => {
        // A manual location (set from Settings) fully replaces GPS —
        // don't start watching or let a GPS fix overwrite it.
        if (get().locationSource === 'manual') {
          set({ locationStatus: 'granted' })
          return
        }

        if (!navigator.geolocation) {
          set({ locationStatus: 'unavailable' })
          return
        }

        if (get()._watchId !== null) return

        set({ locationStatus: 'locating' })

        const highAccuracyOptions = {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        }

        const applyPosition = (pos) => {
          // If the user has switched to manual since this fix was requested,
          // ignore it — don't let a late GPS callback clobber the pin.
          if (get().locationSource === 'manual') return

          const nextAccuracy = pos.coords.accuracy
          const current = get()

          if (
            current.userCoords &&
            current.locationAccuracy != null &&
            nextAccuracy > current.locationAccuracy &&
            nextAccuracy > 50
          ) {
            return
          }

          set({
            userCoords: [
              toPrecision7(pos.coords.latitude),
              toPrecision7(pos.coords.longitude),
            ],
            locationAccuracy: nextAccuracy,
            locationStatus: 'granted',
          })
        }

        const handleError = (error) => {
          if (get().locationSource === 'manual') return
          set({
            locationStatus: error.code === 1 ? 'denied' : 'unavailable',
          })
        }

        navigator.geolocation.getCurrentPosition(applyPosition, handleError, highAccuracyOptions)

        const watchId = navigator.geolocation.watchPosition(
          applyPosition,
          handleError,
          highAccuracyOptions
        )

        set({ _watchId: watchId })
      },

      stopWatchingLocation: () => {
        const { _watchId } = get()
        if (_watchId !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(_watchId)
        }
        set({ _watchId: null })
      },

      // Called from Settings when the user types + confirms a location.
      // Fully replaces GPS everywhere in the app until cleared.
      setManualLocation: (lat, lng, address) => {
        get().stopWatchingLocation()
        set({
          userCoords: [toPrecision7(lat), toPrecision7(lng)],
          locationAccuracy: null,
          locationStatus: 'granted',
          locationSource: 'manual',
          manualAddress: address || null,
        })
      },

      // Switches back to live GPS tracking.
      clearManualLocation: () => {
        set({
          locationSource: 'gps',
          manualAddress: null,
          userCoords: null,
          locationAccuracy: null,
        })
        get().requestLocation()
      },

      // Booking state
      activeBookings: [],

      addBooking: (service) =>
        set((state) => {
          if (state.activeBookings.some((b) => b.service.id === service.id)) {
            return state
          }
          return {
            activeBookings: [
              ...state.activeBookings,
              { id: service.id, service, status: 'dispatched', bookedAt: Date.now() },
            ],
          }
        }),

      addBookings: (services) =>
        set((state) => {
          const existingIds = new Set(state.activeBookings.map((b) => b.service.id))
          const newBookings = services
            .filter((s) => !existingIds.has(s.id))
            .map((service) => ({
              id: service.id,
              service,
              status: 'dispatched',
              bookedAt: Date.now(),
            }))
          return { activeBookings: [...state.activeBookings, ...newBookings] }
        }),

      updateBookingStatus: (id, status) =>
        set((state) => ({
          activeBookings: state.activeBookings.map((b) =>
            b.id === id ? { ...b, status } : b
          ),
        })),

      clearBooking: (id) =>
        set((state) => ({
          activeBookings: state.activeBookings.filter((b) => b.id !== id),
        })),

      clearAllBookings: () => {
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(NOTIFIED_IDS_KEY)
        }
        set({ activeBookings: [] })
      },
    }),
    {
      name: 'quickresq-booking-storage',
      // Persist bookings always. Persist the manual pin (source, address,
      // coords) only when the user has actually set one, so a plain GPS
      // session still re-requests fresh coordinates on next visit.
      partialize: (state) => ({
        activeBookings: state.activeBookings,
        locationSource: state.locationSource,
        manualAddress: state.manualAddress,
        userCoords: state.locationSource === 'manual' ? state.userCoords : null,
      }),
    }
  )
)