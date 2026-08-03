const AVERAGE_SPEED_KMH = 40

/**
 * Estimates travel time in minutes for a given distance,
 * assuming an average speed of 40km/h.
 * @param {number} distanceKm
 * @returns {number} estimated minutes (rounded up)
 */
export function getEtaMinutes(distanceKm) {
  const hours = distanceKm / AVERAGE_SPEED_KMH
  return Math.ceil(hours * 60)
}