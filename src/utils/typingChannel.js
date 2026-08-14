// Ephemeral "is typing" signaling between the citizen and responder chat
// pages. Deliberately NOT part of chatStore/localStorage — typing state is
// transient UI noise, not chat history, so it gets its own BroadcastChannel
// instead of piggybacking on 'quickresq-chat' (which drives persisted sync).
//
// Same-device-only, same as the rest of the app's cross-tab sync (see the
// note in chatStore.js / requestStore.js) — there's no backend yet, so this
// only works across tabs/windows of the same browser profile. That's fine
// for the current demo: the citizen and responder views run as two tabs of
// the same app.

const CHANNEL_NAME = 'quickresq-typing'
const TYPING_TIMEOUT_MS = 2500 // auto-clear if a stop-typing ping is missed

const channel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel(CHANNEL_NAME)
    : null

/**
 * Announce this participant's typing state for a conversation.
 * @param {string} conversationId
 * @param {'user'|'responder'} senderType - who IS typing
 * @param {boolean} isTyping
 */
export function sendTypingStatus(conversationId, senderType, isTyping) {
  if (!channel || !conversationId || !senderType) return
  channel.postMessage({ conversationId, senderType, isTyping, ts: Date.now() })
}

/**
 * Subscribe to typing events for a specific conversation from the OTHER
 * participant type. Returns an unsubscribe function.
 *
 * @param {string} conversationId
 * @param {'user'|'responder'} listenForSenderType - whose typing state to react to
 * @param {(isTyping: boolean) => void} onChange
 */
export function subscribeToTyping(conversationId, listenForSenderType, onChange) {
  if (!channel) return () => {}

  let clearTimer = null

  const handleMessage = (e) => {
    const data = e.data
    if (!data || data.conversationId !== conversationId) return
    if (data.senderType !== listenForSenderType) return

    if (clearTimer) {
      window.clearTimeout(clearTimer)
      clearTimer = null
    }

    if (data.isTyping) {
      onChange(true)
      // Safety net: if a "stopped typing" message never arrives (tab closed,
      // network hiccup, etc.), auto-clear the indicator after a timeout.
      clearTimer = window.setTimeout(() => onChange(false), TYPING_TIMEOUT_MS)
    } else {
      onChange(false)
    }
  }

  channel.addEventListener('message', handleMessage)

  return () => {
    channel.removeEventListener('message', handleMessage)
    if (clearTimer) window.clearTimeout(clearTimer)
  }
}

/**
 * Convenience helper for composer inputs: call on every keystroke.
 * Sends "typing" immediately (throttled) and auto-sends "stopped" after the
 * user pauses. Call `.stop()` on send/unmount to clear immediately.
 *
 * Usage inside a component:
 *   const typingNotifierRef = useRef(null)
 *   useEffect(() => {
 *     typingNotifierRef.current = createTypingNotifier(conversationId, 'user')
 *     return () => typingNotifierRef.current?.stop()
 *   }, [conversationId])
 *   ...
 *   onChange={(e) => { setDraft(e.target.value); typingNotifierRef.current?.(e.target.value) }}
 */
export function createTypingNotifier(conversationId, senderType, idleMs = 1800) {
  let idleTimer = null
  let lastSentTyping = false

  const notifier = (value) => {
    const hasText = !!value && value.trim().length > 0

    if (hasText && !lastSentTyping) {
      sendTypingStatus(conversationId, senderType, true)
      lastSentTyping = true
    } else if (!hasText && lastSentTyping) {
      sendTypingStatus(conversationId, senderType, false)
      lastSentTyping = false
    }

    if (idleTimer) window.clearTimeout(idleTimer)
    if (hasText) {
      idleTimer = window.setTimeout(() => {
        sendTypingStatus(conversationId, senderType, false)
        lastSentTyping = false
      }, idleMs)
    }
  }

  notifier.stop = () => {
    if (idleTimer) window.clearTimeout(idleTimer)
    if (lastSentTyping) {
      sendTypingStatus(conversationId, senderType, false)
      lastSentTyping = false
    }
  }

  return notifier
}