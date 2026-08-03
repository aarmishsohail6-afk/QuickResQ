/**
 * Linearly interpolates between two [lat, lng] points.
 * @param {[number, number]} start
 * @param {[number, number]} end
 * @param {number} t - progress from 0 to 1
 * @returns {[number, number]}
 */
export function lerpLatLng(start, end, t) {
  const lat = start[0] + (end[0] - start[0]) * t
  const lng = start[1] + (end[1] - start[1]) * t
  return [lat, lng]
}