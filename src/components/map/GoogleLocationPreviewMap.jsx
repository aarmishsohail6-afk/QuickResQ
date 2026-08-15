import { useRef, useCallback, useEffect } from 'react'
import { GoogleMap, Marker } from '@react-google-maps/api'
import { useMapProviderKey } from '../../utils/mapProvider'

const DEFAULT_CENTER = { lat: 24.8607, lng: 67.0011 }

const USER_PIN_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `)

export default function GoogleLocationPreviewMap({ pinPos, userCoords }) {
  const mapRef = useRef(null)
  const providerKey = useMapProviderKey()
  const onLoad = useCallback((map) => {
    mapRef.current = map
  }, [])

  // Mirrors RecenterMap's flyTo behavior — pans smoothly whenever the
  // resolved pin position changes (e.g. after a new search result).
  useEffect(() => {
    const map = mapRef.current
    if (!map || !pinPos) return
    map.panTo({ lat: pinPos[0], lng: pinPos[1] })
    map.setZoom(15)
  }, [pinPos])

  const center = pinPos
    ? { lat: pinPos[0], lng: pinPos[1] }
    : userCoords
    ? { lat: userCoords[0], lng: userCoords[1] }
    : DEFAULT_CENTER

  return (
    <GoogleMap
      key={providerKey}
      onLoad={onLoad}
      center={center}
      zoom={pinPos ? 15 : 12}
      mapContainerStyle={{ width: '100%', height: '100%' }}
      options={{
        zoomControl: true,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      }}
    >
      {pinPos && (
        <Marker
          position={{ lat: pinPos[0], lng: pinPos[1] }}
          icon={{ url: USER_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
        />
      )}
    </GoogleMap>
  )
}