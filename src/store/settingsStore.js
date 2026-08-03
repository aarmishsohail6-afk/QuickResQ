import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { cacheEmergencyContact, getCachedEmergencyContact } from '../utils/offlineDb'

const DEFAULTS = {
  emergencyContacts: [],
  userName: 'Guest',
  accessibilityMode: false,
  darkMode: false,
}

function makeContactId() {
  return `contact_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export const useSettingsStore = create(
  persist(
    (set, get) => ({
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

      accessibilityMode: false,
      setAccessibilityMode: (value) => set({ accessibilityMode: value }),

      darkMode: false,
      setDarkMode: (value) => set({ darkMode: value }),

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
    }
  )
)