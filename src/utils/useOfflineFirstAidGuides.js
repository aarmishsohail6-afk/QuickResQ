import { useEffect, useState } from 'react'
import bundledGuides from '../data/firstAidGuides.json'
import { seedFirstAidGuides, getCachedFirstAidGuides } from './offlineDb'

// Reads first-aid guides from IndexedDB (so they're available with zero
// network access, even on a first offline launch after install), seeding
// IndexedDB from the bundled JSON the first time it runs. Falls back to
// the bundled JSON directly if IndexedDB isn't available at all.
export function useOfflineFirstAidGuides() {
  const [guides, setGuides] = useState(bundledGuides)

  useEffect(() => {
    let cancelled = false

    async function sync() {
      try {
        await seedFirstAidGuides(bundledGuides)
        const cached = await getCachedFirstAidGuides()
        if (!cancelled && cached.length > 0) {
          setGuides(cached)
        }
      } catch (err) {
        console.warn('IndexedDB unavailable, using bundled first-aid data', err)
      }
    }

    sync()
    return () => {
      cancelled = true
    }
  }, [])

  return guides
}