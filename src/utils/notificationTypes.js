import { Siren, User, Phone, Pill, Truck, HeartPulse, Sparkles, CloudRain, Info, Navigation, MessageCircleMore } from 'lucide-react'

// Base notification types. Compound types like "pharmacy-delivery" or
// "emergency-contact" fall back to their first segment below.
export const NOTIFICATION_ICONS = {
  emergency: Siren,
  responder: User,
  contact: Phone,
  pharmacy: Pill,
  delivery: Truck,
  'first-aid': HeartPulse,
  ai: Sparkles,
  disaster: CloudRain,
  system: Info,
  'status-update': Navigation,
  chat: MessageCircleMore,

  // New emergency request notifications on the responder side (see
  // requestStore.createRequest).
  request: Siren,

  // Exact-match overrides — checked before the base-segment fallback,
  // so these win over the generic "pharmacy" -> Pill mapping.
  'pharmacy-delivery': Truck,
  'pharmacy-delivered': Truck,
  'pharmacy-order-delivered': Truck,
  'pharmacy-order-delivery': Truck,
  'pharmacy-delivery-success': Truck,
  'pharmacy-delivery-successful': Truck,

  // chatStore.sendMessage fires notifications with type: 'chat-message'
  // for both the citizen and responder side of a conversation.
  'chat-message': MessageCircleMore,
}

export function getNotificationIcon(type) {
  if (!type) return Info
  if (NOTIFICATION_ICONS[type]) return NOTIFICATION_ICONS[type]
  const base = type.split('-')[0]
  return NOTIFICATION_ICONS[base] || Info
}

export function formatNotificationTime(timestamp) {
  const diffMs = Date.now() - timestamp
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  return new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })
}