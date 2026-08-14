import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { cacheEmergencyContact, getCachedEmergencyContact } from '../utils/offlineDb'

const DEFAULTS = {
  emergencyContacts: [],
  userName: 'Guest',
  userPhone: '',
  accessibilityMode: false,
  darkMode: false,
  appMode: 'citizen',
}

function makeContactId() {
  return `contact_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}


function makeUserId() {
  return `user_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export const useSettingsStore = create(
  persist(
    (set, get) => ({
      // Stable per-device/per-account identity. QuickResQ has no backend
      // auth yet, so this is generated once and persisted — every
      // user-scoped feature (like notifications) should key off this
      // instead of inventing its own identity mechanism.
      userId: makeUserId(),

      emergencyContacts: [], // [{ id, name, email }]

      setEmergencyContacts: (contacts) => {
        set({ emergencyContacts: contacts })
        cacheEmergencyContact(contacts).catch((err) =>
          console.warn('Failed to cache emergency contacts in IndexedDB', err)
        )
      },

      addEmergencyContact: () =>
        set((state) => {
          const next = [...state.emergencyContacts, { id: makeContactId(), name: '', email: '' }]
          cacheEmergencyContact(next).catch(() => {})
          return { emergencyContacts: next }
        }),

      updateEmergencyContact: (id, field, value) =>
        set((state) => {
          const next = state.emergencyContacts.map((c) =>
            c.id === id ? { ...c, [field]: value } : c
          )
          cacheEmergencyContact(next).catch(() => {})
          return { emergencyContacts: next }
        }),

      removeEmergencyContact: (id) =>
        set((state) => {
          const next = state.emergencyContacts.filter((c) => c.id !== id)
          cacheEmergencyContact(next).catch(() => {})
          return { emergencyContacts: next }
        }),

      userName: 'Guest',
      setUserName: (name) => set({ userName: name }),

      userPhone: '',
      setUserPhone: (phone) => set({ userPhone: phone }),

      accessibilityMode: false,
      setAccessibilityMode: (value) => set({ accessibilityMode: value }),

      darkMode: false,
      setDarkMode: (value) => set({ darkMode: value }),

      // ---- App mode (Citizen / Responder) ----
      appMode: 'citizen', // 'citizen' | 'responder'
      showModeSplash: false, // transient — drives the splash overlay during a switch

      switchMode: (mode) => set({ appMode: mode, showModeSplash: true }),
      completeModeSplash: () => set({ showModeSplash: false }),

      resetAll: () => {
        set({ ...DEFAULTS })
        cacheEmergencyContact([]).catch(() => {})
      },

      hydrateEmergencyContactFromIndexedDB: async () => {
        try {
          const cached = await getCachedEmergencyContact()
          const current = get().emergencyContacts
          if (cached && Array.isArray(cached) && current.length === 0) {
            set({ emergencyContacts: cached })
          }
        } catch (err) {
          console.warn('IndexedDB hydration failed', err)
        }
      },
    }),
    {
      name: 'quickresq-settings-storage',
      // Never persist the transient splash flag — a page refresh mid-switch
      // shouldn't leave the app stuck showing the overlay forever.
      partialize: (state) => {
        const { showModeSplash, ...rest } = state
        return rest
      },
    }
  )
)