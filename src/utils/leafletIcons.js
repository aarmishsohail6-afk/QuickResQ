import L from 'leaflet'
import marker2x from 'leaflet/dist/images/marker-icon-2x.png'
import marker from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import ambulanceIcon from '../assets/ambul.png'
import fireIcon from '../assets/brigade.png'
import policeIcon from '../assets/jeep.png'
import pharmacyIcon from '../assets/pharmacy.png'


// Fix default marker icon paths (Vite doesn't resolve them automatically)
delete L.Icon.Default.prototype._getIconUrl

L.Icon.Default.mergeOptions({
  iconRetinaUrl: marker2x,
  iconUrl: marker,
  shadowUrl: markerShadow,
})

const typeIcons = {
  fire: fireIcon,
  police: policeIcon,
  hospital: ambulanceIcon,
  pharmacy: pharmacyIcon,
}

export function getServiceIcon(type, options = {}) {
  const { animated = false, heading = null } = options
  const iconUrl = typeIcons[type]
  // Rounded so the marker only needs re-rendering roughly every 10° of
  // turn, instead of on every animation frame.
  const roundedHeading = heading != null ? Math.round(heading / 10) * 10 : null
  const rotationStyle =
    roundedHeading != null
      ? `transform: rotate(${roundedHeading}deg); transform-origin: 50% 50%; transition: transform 0.15s linear;`
      : ''

  // The pulse-wrap class (see index.css) animates a box-shadow ring around
  // this div. box-shadow follows the element's own border-radius, so
  // without one the pulse rendered as a square glow around the vehicle
  // icon — border-radius: 9999px makes it a proper circular pulse instead.
  return L.divIcon({
    className: 'custom-service-marker',
    html: `
      <div class="${animated ? 'marker-pulse-wrap' : ''}" style="
        width: 64px;
        height: 64px;
        border-radius: 9999px;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <img src="${iconUrl}" style="width: 100%; height: 100%; object-fit: contain; ${rotationStyle}" />
      </div>
    `,
    iconSize: [64, 64],
    iconAnchor: [32, 32],
    popupAnchor: [0, -32],
  })
}

export function getShelterIcon() {
  return L.divIcon({
    className: 'custom-shelter-marker',
    html: `
      <div style="
        width: 36px;
        height: 36px;
        border-radius: 9999px;
        background: #16A34A;
        border: 3px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 10.5 12 3l9 7.5"/>
          <path d="M5 9.5V21h14V9.5"/>
          <path d="M9 21v-6h6v6"/>
        </svg>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  })
}

// Matches the "Emergency Medical Camps" legend entry: a red circle with a
// white cross, same footprint/border/shadow treatment as getShelterIcon so
// all map markers stay visually consistent.
export function getMedicalIcon() {
  return L.divIcon({
    className: 'custom-medical-marker',
    html: `
      <div style="
        width: 36px;
        height: 36px;
        border-radius: 9999px;
        background: #DC2626;
        border: 3px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 5v14"/>
          <path d="M5 12h14"/>
        </svg>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  })
}

// Shared "You Are Here" marker — same pin + label bubble used in Disaster
// Mode, now reusable anywhere a user location needs to be shown consistently.
export function getUserLocationIcon() {
  return L.divIcon({
    className: 'user-location-marker',
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
        <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
          <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z"
                fill="white"/>
          <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z"
                fill="#2563EB"/>
          <circle cx="16" cy="16" r="6" fill="white"/>
        </svg>
        <div style="
          background:#2563EB; color:white; font-size:11px; font-weight:700;
          padding:3px 9px; border-radius:9999px; white-space:nowrap;
          box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        ">You Are Here</div>
      </div>
    `,
    iconSize: [110, 62],
    iconAnchor: [55, 40],
  })
}