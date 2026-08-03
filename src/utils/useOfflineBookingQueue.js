import { useEffect, useState, useCallback } from 'react'
import {
  queueBookingRequest,
  getQueuedBookingRequests,
  clearQueuedBookingRequest,
} from './offlineDb'

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), ms)),
  ])
}

export function useOfflineBookingQueue(onFlush) {
  const [isOffline, setIsOffline] = useState(!navigator.onLine)

  const flushQueue = useCallback(async () => {
    if (!navigator.onLine) return
    try {
      const queued = await getQueuedBookingRequests()
      console.log('[offline-queue] flush check — queued entries:', queued.length)
      for (const entry of queued) {
        console.log('[offline-queue] replaying booking:', entry)
        onFlush(entry.services)
        await clearQueuedBookingRequest(entry.queuedId)
        console.log('[offline-queue] cleared entry:', entry.queuedId)
      }
    } catch (err) {
      console.warn('Failed to flush offline booking queue', err)
    }
  }, [onFlush])

  useEffect(() => {
    const handleOnline = () => {
      console.log('[offline-queue] browser reports online — flushing')
      setIsOffline(false)
      flushQueue()
    }
    const handleOffline = () => {
      console.log('[offline-queue] browser reports offline')
      setIsOffline(true)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    if (navigator.onLine) flushQueue()

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [flushQueue])

  const queueBooking = useCallback(async (services) => {
    const entry = await queueBookingRequest(services)
    console.log('[offline-queue] queued booking:', entry)

    if ('serviceWorker' in navigator && 'SyncManager' in window) {
      try {
        const registration = await withTimeout(navigator.serviceWorker.ready, 2000)
        await registration.sync.register('quickresq-booking-sync')
      } catch {
        // No active service worker (e.g. npm run dev) or sync unsupported —
        // not critical, the 'online' listener above is the reliable path.
      }
    }
  }, [])

  return { isOffline, queueBooking }
}