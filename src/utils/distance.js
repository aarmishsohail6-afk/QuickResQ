/**
 * Calculates the great-circle distance between two lat/lng points
 * using the Haversine formula.
 * @param {[number, number]} coord1 - [lat, lng]
 * @param {[number, number]} coord2 - [lat, lng]
 * @returns {number} distance in kilometers
 */
export function getDistanceKm(coord1, coord2) {
  const [lat1, lng1] = coord1
  const [lat2, lng2] = coord2

  const R = 6371 // Earth's radius in km
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}

function toRad(degrees) {
  return (degrees * Math.PI) / 180
}