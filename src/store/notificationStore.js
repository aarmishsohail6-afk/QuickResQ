import { create } from 'zustand'
import { persist } from 'zustand/middleware'

function makeNotificationId() {
  return `notif_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

// How long a notification with identical (userId, type, title, message)
// is treated as "the same event" — anything that fires again inside this
// window returns the existing notification instead of creating a new one.
const DUPLICATE_WINDOW_MS = 4000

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
      //
      // Returns the notification object either way. When the call was
      // suppressed as a duplicate, the returned object carries
      // `_isDuplicate: true` so callers (e.g. a toast) can choose to stay
      // silent instead of re-displaying something the user already saw.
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
            return { ...existing, _isDuplicate: true }
          }
        }

        // Generic short-window duplicate guard, checked for EVERY
        // notification regardless of type/relatedType. If the exact same
        // (userId, type, title, message) was created moments ago, this is
        // almost certainly a duplicate call rather than a genuinely new
        // event — return the earlier entry (flagged) instead of adding a
        // second one.
        const now = Date.now()
        const recentDuplicate = get().notifications.find(
          (n) =>
            n.userId === userId &&
            n.type === type &&
            n.title === title &&
            n.message === message &&
            now - n.createdAt < DUPLICATE_WINDOW_MS
        )
        if (recentDuplicate) {
          console.warn(
            `[notifications] Skipped near-duplicate notification within ${DUPLICATE_WINDOW_MS}ms (userId=${userId}, type=${type})`
          )
          return { ...recentDuplicate, _isDuplicate: true }
        }

        const notification = {
          id: makeNotificationId(),
          userId,
          type,
          title,
          message,
          createdAt: now,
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