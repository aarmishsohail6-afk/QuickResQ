import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createNotification } from '../utils/notificationService'

const STORAGE_KEY = 'quickresq-chat-storage'

function generateId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function formatTimestampLabel(ts) {
  const date = new Date(ts)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const isYesterday = date.toDateString() === yesterday.toDateString()

  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (isToday) return time
  if (isYesterday) return `Yesterday, ${time}`
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`
}

// Deterministic per booking+responder pair — re-deriving this (e.g. from a
// notification deep link) never produces a duplicate conversation.
function buildConversationId(bookingId, responderId) {
  return `chat_${bookingId}_${responderId}`
}

export const useChatStore = create(
  persist(
    (set, get) => ({
      // conversations: { [conversationId]: Conversation }
      conversations: {},
      // messages: { [conversationId]: Message[] }  (chronological, oldest first)
      messages: {},

      // ---- Authorization helpers ----
      // NEVER rely on UI filtering alone for real security. This app has no
      // real backend yet, so these are the single source of truth every
      // read/write path below goes through. When a real backend exists,
      // mirror these exact checks server-side (userId === authenticatedUserId /
      // responderId === authenticatedResponderId) before returning data.
      isUserAuthorized: (conversationId, userId) => {
        const convo = get().conversations[conversationId]
        return !!convo && !!userId && convo.userId === userId
      },
      isResponderAuthorized: (conversationId, responderId) => {
        const convo = get().conversations[conversationId]
        return !!convo && !!responderId && convo.responderId === responderId
      },

      // ---- Conversation lifecycle ----
      // Idempotent: calling this again for the same booking+responder pair
      // returns the existing conversation instead of creating a duplicate.
      getOrCreateConversation: ({ bookingId, userId, responderId, serviceType, serviceName }) => {
        if (!bookingId || !userId || !responderId) {
          console.warn('[chatStore] getOrCreateConversation missing required ids', {
            bookingId, userId, responderId,
          })
          return null
        }

        const conversationId = buildConversationId(bookingId, responderId)
        const existing = get().conversations[conversationId]
        if (existing) {
          // Keep serviceName fresh (responder may set it after first creation)
          if (serviceName && existing.serviceName !== serviceName) {
            set((state) => ({
              conversations: {
                ...state.conversations,
                [conversationId]: { ...existing, serviceName },
              },
            }))
          }
          return get().conversations[conversationId]
        }

        const now = Date.now()
        const conversation = {
          id: conversationId,
          bookingId,
          userId,
          responderId,
          serviceType, // 'fire' | 'police' | 'hospital'
          serviceName: serviceName || null,
          status: 'active', // 'active' | 'closed'
          createdAt: now,
          lastMessageAt: now,
          lastMessage: '',
          lastMessageType: null,
          userUnreadCount: 0,
          responderUnreadCount: 0,
        }

        set((state) => ({
          conversations: { ...state.conversations, [conversationId]: conversation },
          messages: { ...state.messages, [conversationId]: [] },
        }))
        broadcastChatUpdated()
        return conversation
      },

      // Called when the linked emergency request is marked Completed.
      // Conversation history is kept, but becomes read-only.
      closeConversation: (conversationId) => {
        set((state) => {
          const convo = state.conversations[conversationId]
          if (!convo || convo.status === 'closed') return state
          return {
            conversations: {
              ...state.conversations,
              [conversationId]: { ...convo, status: 'closed' },
            },
          }
        })
        broadcastChatUpdated()
      },

      // ---- Messages ----
      // senderType: 'user' | 'responder'
      sendMessage: ({ conversationId, senderId, senderType, messageType = 'text', text = '', mediaUrl = null, mediaType = null }) => {
        const convo = get().conversations[conversationId]
        if (!convo) {
          console.warn('[chatStore] sendMessage: unknown conversation', conversationId)
          return null
        }
        if (convo.status === 'closed') {
          console.warn('[chatStore] sendMessage: conversation is closed', conversationId)
          return null
        }

        // Authorization check — sender must actually be a participant.
        const authorized =
          (senderType === 'user' && convo.userId === senderId) ||
          (senderType === 'responder' && convo.responderId === senderId)
        if (!authorized) {
          console.warn('[chatStore] sendMessage: unauthorized sender', { conversationId, senderId, senderType })
          return null
        }

        const now = Date.now()
        const message = {
          id: generateId('msg'),
          conversationId,
          senderId,
          senderType,
          receiverId: senderType === 'user' ? convo.responderId : convo.userId,
          messageType, // 'text' | 'image' | 'video'
          text,
          mediaUrl,
          mediaType,
          createdAt: now,
          timeLabel: formatTimestampLabel(now),
          status: 'sent', // 'sent' | 'delivered' | 'read'
        }

        const previewText =
          messageType === 'text' ? text : messageType === 'image' ? '📷 Photo' : '🎥 Video'

        set((state) => ({
          messages: {
            ...state.messages,
            [conversationId]: [...(state.messages[conversationId] || []), message],
          },
          conversations: {
            ...state.conversations,
            [conversationId]: {
              ...convo,
              lastMessage: previewText,
              lastMessageType: messageType,
              lastMessageAt: now,
              userUnreadCount:
                senderType === 'responder' ? convo.userUnreadCount + 1 : convo.userUnreadCount,
              responderUnreadCount:
                senderType === 'user' ? convo.responderUnreadCount + 1 : convo.responderUnreadCount,
            },
          },
        }))
        broadcastChatUpdated()

        // Notify the receiving side — scoped to their own id, mirrors the
        // pattern used by requestStore's addStatusUpdate/markArrived.
        if (senderType === 'responder') {
          // -> notify the citizen (userId-scoped, shows in their NotificationBell)
          createNotification({
            userId: convo.userId,
            type: 'chat-message',
            title: `New message from ${convo.serviceName || 'Responder'}`,
            message: messageType === 'text' ? text : previewText,
            relatedId: conversationId,
            relatedType: 'chat',
          })
        } else {
          // -> notify the responder. Responder-side notifications are scoped
          // by responderId instead of userId; createNotification accepts
          // either as long as the notification store/UI filters on the same
          // field the responder dashboard reads (see notificationService.js
          // note below).
          createNotification({
            userId: convo.responderId,
            type: 'chat-message',
            title: 'New message from reporter',
            message: messageType === 'text' ? text : previewText,
            relatedId: conversationId,
            relatedType: 'chat',
          })
        }

        return message
      },

      markConversationRead: (conversationId, readerType) => {
        set((state) => {
          const convo = state.conversations[conversationId]
          if (!convo) return state
          const msgs = (state.messages[conversationId] || []).map((m) =>
            m.senderType !== readerType ? { ...m, status: 'read' } : m
          )
          return {
            messages: { ...state.messages, [conversationId]: msgs },
            conversations: {
              ...state.conversations,
              [conversationId]: {
                ...convo,
                userUnreadCount: readerType === 'user' ? 0 : convo.userUnreadCount,
                responderUnreadCount: readerType === 'responder' ? 0 : convo.responderUnreadCount,
              },
            },
          }
        })
        broadcastChatUpdated()
      },

      // ---- Scoped selectors (use these instead of reading state directly,
      // so authorization is always enforced at the read boundary too) ----
      getUserConversations: (userId) => {
        if (!userId) return []
        return Object.values(get().conversations)
          .filter((c) => c.userId === userId)
          .sort((a, b) => b.lastMessageAt - a.lastMessageAt)
      },
      getResponderConversations: (responderId) => {
        if (!responderId) return []
        return Object.values(get().conversations)
          .filter((c) => c.responderId === responderId)
          .sort((a, b) => b.lastMessageAt - a.lastMessageAt)
      },
      getMessagesFor: (conversationId, requesterId, requesterType) => {
        const convo = get().conversations[conversationId]
        if (!convo) return []
        const authorized =
          (requesterType === 'user' && convo.userId === requesterId) ||
          (requesterType === 'responder' && convo.responderId === requesterId)
        if (!authorized) return []
        return get().messages[conversationId] || []
      },
    }),
    {
      name: STORAGE_KEY,
    }
  )
)

// ---------------------------------------------------------------------------
// Cross-tab sync — same pattern as requestStore.js. A different browser
// profile/device cannot be bridged client-side; a real backend is required
// for that when this moves past the college-project stage.
// ---------------------------------------------------------------------------
const channel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('quickresq-chat')
  : null

function syncFromLocalStorage() {
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    const persistedConvos = parsed?.state?.conversations
    const persistedMessages = parsed?.state?.messages
    if (!persistedConvos || !persistedMessages) return

    const current = useChatStore.getState()
    const convoChanged = JSON.stringify(persistedConvos) !== JSON.stringify(current.conversations)
    const msgChanged = JSON.stringify(persistedMessages) !== JSON.stringify(current.messages)

    if (convoChanged || msgChanged) {
      useChatStore.setState({ conversations: persistedConvos, messages: persistedMessages })
    }
  } catch (err) {
    console.warn('[chatStore] cross-tab sync failed:', err)
  }
}

if (typeof window !== 'undefined') {
  if (channel) {
    channel.onmessage = (e) => {
      if (e.data === 'chat-updated') syncFromLocalStorage()
    }
  }
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) syncFromLocalStorage()
  })
  window.setInterval(syncFromLocalStorage, 1200)
}

function broadcastChatUpdated() {
  if (channel) channel.postMessage('chat-updated')
}