export const SERVICE_DISPLAY_NAMES = {
  fire: 'Fire Brigade',
  police: 'Police Team',
  ambulance: 'Ambulance',
  hospital: 'Ambulance',
}

export function getServiceDisplayName(type) {
  if (!type) return 'Emergency Service'
  return SERVICE_DISPLAY_NAMES[type.toLowerCase()] || type
}