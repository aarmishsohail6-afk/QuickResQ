import { create } from 'zustand'
import { persist } from 'zustand/middleware'

function generateResponderId() {
  const num = Math.floor(100 + Math.random() * 900)
  return `QR-${num}`
}

export const useResponderStore = create(
  persist(
    (set, get) => ({
      responderId: null,
      responderName: '',
      contactNumber: '',
      emergencyServiceName: '',

      // Emergency Service Location — separate from live GPS `location` below
      serviceLocationAddress: '',
      serviceLocationLat: null,
      serviceLocationLng: null,

      location: null, // { lat, lng, address } — live/GPS location

      ensureResponderId: () => {
        if (!get().responderId) {
          set({ responderId: generateResponderId() })
        }
      },

      setResponderName: (name) => set({ responderName: name }),
      setContactNumber: (value) => set({ contactNumber: value }),
      setEmergencyServiceName: (value) => set({ emergencyServiceName: value }),

      setServiceLocation: (lat, lng, address) =>
        set({
          serviceLocationLat: lat,
          serviceLocationLng: lng,
          serviceLocationAddress: address || null,
        }),

      clearServiceLocation: () =>
        set({ serviceLocationLat: null, serviceLocationLng: null, serviceLocationAddress: null }),

      setLocation: (location) => set({ location }),

      resetResponder: () =>
        set({
          responderId: null,
          responderName: '',
          contactNumber: '',
          emergencyServiceName: '',
          serviceLocationAddress: '',
          serviceLocationLat: null,
          serviceLocationLng: null,
          location: null,
        }),
    }),
    { name: 'quickresq-responder-storage' }
  )
)