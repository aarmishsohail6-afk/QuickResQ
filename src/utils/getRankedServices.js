import { getDistanceKm } from './distance'
import { getEtaMinutes } from './eta'
import mockServices from '../data/mockServices.json'

/**
 * Filters mock services by type and ranks them by distance from the user.
 * @param {[number, number]} userLocation - [lat, lng]
 * @param {string} type - 'fire' | 'police' | 'hospital' | 'pharmacy'
 * @returns {Array} services of the given type, sorted nearest-first,
 *                   each annotated with distanceKm and etaMinutes
 */
export function getRankedServices(userLocation, type) {
  if (!userLocation) return []

  return mockServices
    .filter((service) => service.type === type)
    .map((service) => {
      const distanceKm = getDistanceKm(userLocation, [service.lat, service.lng])
      return {
        ...service,
        distanceKm: Math.round(distanceKm * 10) / 10, // 1 decimal place
        etaMinutes: getEtaMinutes(distanceKm),
      }
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
}