import { create } from 'zustand'
import { persist } from 'zustand/middleware'

function makeNotificationId() {
  return `notif_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// Centralized, user-scoped notification store. Every read/write is always
// filtered or tagged by userId — callers must pass the current user's id
// (from useSettingsStore) rather than trusting anything supplied by the UI.
export const useNotificationStore = create(
  persist(
    (set, get) => ({
      // { id, userId, type, title, message, createdAt, read, relatedId, relatedType }
      notifications: [],

      // De-duped by (userId, type, relatedId) — but ONLY for relatedType
      // 'booking' (the emergency-contact-notified case), where relatedId is
      // a stable per-batch key and a repeat call really does mean "this
      // exact event fired again." Deliberately NOT applied to other
      // relatedTypes like 'responder' status updates, where the same
      // relatedId (the request id) legitimately gets several distinct
      // notifications over time (left off -> nearby -> arrived, etc.) and
      // would otherwise be incorrectly collapsed into just the first one.
      addNotification: ({ userId, type, title, message, relatedId = null, relatedType = null }) => {
        if (!userId) {
          console.warn('[notifications] Refusing to create a notification without a userId')
          return null
        }

        if (relatedId != null && relatedType === 'booking') {
          const existing = get().notifications.find(
            (n) => n.userId === userId && n.type === type && n.relatedId === relatedId && n.relatedType === 'booking'
          )
          if (existing) {
            console.warn(
              `[notifications] Skipped duplicate notification (userId=${userId}, type=${type}, relatedId=${relatedId})`
            )
            return existing
          }
        }

        const notification = {
          id: makeNotificationId(),
          userId,
          type,
          title,
          message,
          createdAt: Date.now(),
          read: false,
          relatedId,
          relatedType,
        }
        set((state) => ({ notifications: [notification, ...state.notifications] }))
        return notification
      },

      getUserNotifications: (userId) =>
        get()
          .notifications.filter((n) => n.userId === userId)
          .sort((a, b) => b.createdAt - a.createdAt),

      getUnreadNotificationCount: (userId) =>
        get().notifications.filter((n) => n.userId === userId && !n.read).length,

      markNotificationAsRead: (notificationId, userId) =>
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === notificationId && n.userId === userId ? { ...n, read: true } : n
          ),
        })),

      markAllNotificationsAsRead: (userId) =>
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.userId === userId ? { ...n, read: true } : n
          ),
        })),

      deleteNotification: (notificationId, userId) =>
        set((state) => ({
          notifications: state.notifications.filter(
            (n) => !(n.id === notificationId && n.userId === userId)
          ),
        })),
    }),
    {
      name: 'quickresq-notifications-storage',
    }
  )
)