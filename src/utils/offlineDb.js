import { openDB } from 'idb'

const DB_NAME = 'quickresq-offline'
const DB_VERSION = 2

const STORES = {
  firstAid: 'firstAidGuides',
  settings: 'settings',
  bookingQueue: 'bookingQueue',
}

let dbPromise = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORES.firstAid)) {
          db.createObjectStore(STORES.firstAid, { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains(STORES.settings)) {
          db.createObjectStore(STORES.settings)
        }
        if (!db.objectStoreNames.contains(STORES.bookingQueue)) {
          db.createObjectStore(STORES.bookingQueue, { keyPath: 'queuedId' })
        }
      },
      blocked() {
        console.warn(
          '[offline-db] Upgrade BLOCKED — another tab has this app open on an older ' +
          'database version. Close other QuickResQ tabs and reload this page.'
        )
      },
      blocking() {
        console.warn(
          '[offline-db] This tab is blocking a newer version from opening in another ' +
          'tab. Reload this tab when convenient.'
        )
      },
      terminated() {
        console.warn('[offline-db] Connection was unexpectedly terminated by the browser.')
        dbPromise = null
      },
    })
  }
  return dbPromise
}

// ---- First-aid guides ----

export async function seedFirstAidGuides(guides) {
  const db = await getDb()
  const tx = db.transaction(STORES.firstAid, 'readwrite')
  await Promise.all(guides.map((guide) => tx.store.put(guide)))
  await tx.done
}

export async function getCachedFirstAidGuides() {
  const db = await getDb()
  return db.getAll(STORES.firstAid)
}

// ---- Emergency contacts (now an array of { id, name, email }) ----

export async function cacheEmergencyContact(contacts) {
  const db = await getDb()
  await db.put(STORES.settings, contacts, 'emergencyContacts')
}

export async function getCachedEmergencyContact() {
  const db = await getDb()
  const cached = await db.get(STORES.settings, 'emergencyContacts')
  if (Array.isArray(cached)) return cached
  // Migration: older cached entry was a single { name, phone } object
  if (cached && typeof cached === 'object' && cached.name) {
    return [{ id: `contact_migrated_${Date.now()}`, name: cached.name, email: cached.email || '' }]
  }
  return null
}

// ---- Offline booking queue ----

export async function queueBookingRequest(services) {
  const db = await getDb()
  const entry = {
    queuedId: `queued-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    services,
    queuedAt: Date.now(),
  }
  await db.put(STORES.bookingQueue, entry)
  return entry
}

export async function getQueuedBookingRequests() {
  const db = await getDb()
  return db.getAll(STORES.bookingQueue)
}

export async function clearQueuedBookingRequest(queuedId) {
  const db = await getDb()
  await db.delete(STORES.bookingQueue, queuedId)
}