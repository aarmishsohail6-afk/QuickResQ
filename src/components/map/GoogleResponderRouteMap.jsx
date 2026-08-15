import { useRef, useCallback, useEffect, useState } from 'react'
import { GoogleMap, Marker, Polyline, InfoWindow } from '@react-google-maps/api'
import { useMapProviderKey } from '../../utils/mapProvider'

const RESPONDER_PIN_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `)

const EMERGENCY_PIN_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#DC2626"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `)

export default function GoogleResponderRouteMap({ responderPos, emergencyPos, route }) {
  const mapRef = useRef(null)
  const providerKey = useMapProviderKey()
  const [openMarker, setOpenMarker] = useState(null) // 'responder' | 'emergency' | null

  const onLoad = useCallback((map) => {
    mapRef.current = map
  }, [])

    useEffect(() => {
    const map = mapRef.current
    if (!map || !window.google || !responderPos) return
    map.setCenter({ lat: responderPos[0], lng: responderPos[1] })
    map.setZoom(13)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [responderPos?.[0], responderPos?.[1]])

  // Reset any open popup when the selected emergency changes
  useEffect(() => {
    setOpenMarker(null)
  }, [emergencyPos?.[0], emergencyPos?.[1]])

  const center = responderPos ? { lat: responderPos[0], lng: responderPos[1] } : { lat: 24.9186, lng: 67.0378 }

  return (
    <GoogleMap
      key={providerKey}
      onLoad={onLoad}
      center={center}
      zoom={13}
      mapContainerStyle={{ width: '100%', height: '100%' }}
      options={{
        zoomControl: true,
        zoomControlOptions: { position: window.google?.maps.ControlPosition.RIGHT_BOTTOM },
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
        gestureHandling: 'greedy',
      }}
    >
      {responderPos && (
        <Marker
          position={{ lat: responderPos[0], lng: responderPos[1] }}
          icon={{ url: RESPONDER_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
          onClick={() => setOpenMarker('responder')}
        >
          {openMarker === 'responder' && (
            <InfoWindow
              position={{ lat: responderPos[0], lng: responderPos[1] }}
              onCloseClick={() => setOpenMarker(null)}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: '#1E2A4A' }}>You're here</div>
            </InfoWindow>
          )}
        </Marker>
      )}

      {emergencyPos && (
        <Marker
          position={{ lat: emergencyPos[0], lng: emergencyPos[1] }}
          icon={{ url: EMERGENCY_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
          onClick={() => setOpenMarker('emergency')}
        >
          {openMarker === 'emergency' && (
            <InfoWindow
              position={{ lat: emergencyPos[0], lng: emergencyPos[1] }}
              onCloseClick={() => setOpenMarker(null)}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: '#1E2A4A' }}>Emergency location</div>
            </InfoWindow>
          )}
        </Marker>
      )}

      {route && route.length >= 2 && (
        <Polyline
          path={route.map(([lat, lng]) => ({ lat, lng }))}
          options={{ strokeColor: '#2563EB', strokeWeight: 4, strokeOpacity: 0.75 }}
        />
      )}
    </GoogleMap>
  )
}