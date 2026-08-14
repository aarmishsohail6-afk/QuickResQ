import { useNotificationStore } from '../store/notificationStore'

/**
 * Centralized entry point for creating a persistent notification.
 * Pair this with your existing toast call at the same event —
 * the toast is temporary, this is the persistent history entry.
 *
 * createNotification({
 *   userId,
 *   type: 'pharmacy-delivery',
 *   title: 'Delivery Successful',
 *   message: 'Your Insulin order has been delivered successfully.',
 *   relatedId: orderId,
 *   relatedType: 'pharmacy-order',
 * })
 */
export function createNotification({ userId, type, title, message, relatedId, relatedType }) {
  if (!userId) {
    console.warn('[notifications] createNotification called without a userId — ignoring')
    return null
  }
  return useNotificationStore.getState().addNotification({
    userId,
    type,
    title,
    message,
    relatedId,
    relatedType,
  })
}