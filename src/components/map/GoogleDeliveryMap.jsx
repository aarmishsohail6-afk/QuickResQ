import { useRef, useCallback, useEffect, useMemo, useState } from 'react'
import { GoogleMap, Marker, Polyline, OverlayView } from '@react-google-maps/api'
import pharmacyMarkerAsset from '../../assets/pharmacy.png'
import { useMapProviderKey } from '../../utils/mapProvider'

const USER_PIN_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `)

function DeliveryProductMarker({ position, product }) {
  return (
    <OverlayView
      position={{ lat: position[0], lng: position[1] }}
      mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 9999,
          background: product.iconBg || '#FDECE0',
          border: '3px solid white',
          boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
        }}
      >
        {product.iconAsset ? (
          <img
            src={product.iconAsset}
            alt=""
            style={{ width: 28, height: 28, objectFit: 'contain' }}
            draggable={false}
          />
        ) : (
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 9999,
              background: product.iconColor || '#B85202',
            }}
          />
        )}
      </div>
    </OverlayView>
  )
}

export default function GoogleDeliveryMap({ pharmacyPos, userPos, deliveryPos, product, route }) {
  const mapRef = useRef(null)
  const providerKey = useMapProviderKey()
  const [mapReady, setMapReady] = useState(false)
  const onLoad = useCallback((map) => {
    mapRef.current = map
    setMapReady(true)
  }, [])

  const initialCenter = useMemo(
    () => (pharmacyPos ? { lat: pharmacyPos[0], lng: pharmacyPos[1] } : { lat: 24.9186, lng: 67.0378 }),
    [pharmacyPos]
  )

  const mapOptions = useMemo(
    () => ({
      zoomControl: true,
      zoomControlOptions: { position: window.google?.maps?.ControlPosition?.RIGHT_BOTTOM },
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      gestureHandling: 'greedy',
      draggable: true,
    }),
    []
  )

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady || !window.google?.maps) return
    if (pharmacyPos && userPos) {
      const bounds = new window.google.maps.LatLngBounds()
      bounds.extend({ lat: pharmacyPos[0], lng: pharmacyPos[1] })
      bounds.extend({ lat: userPos[0], lng: userPos[1] })
      map.fitBounds(bounds, 40)
    } else if (pharmacyPos) {
      map.setCenter({ lat: pharmacyPos[0], lng: pharmacyPos[1] })
      map.setZoom(14)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady])

  if (!window.google?.maps) return null

  return (
    <GoogleMap
      key={providerKey}
      onLoad={onLoad}
      center={mapReady ? undefined : initialCenter}
      zoom={mapReady ? undefined : 14}
      mapContainerStyle={{ width: '100%', height: '100%' }}
      options={mapOptions}
    >
      {pharmacyPos && (
        <Marker
          position={{ lat: pharmacyPos[0], lng: pharmacyPos[1] }}
          icon={{ url: pharmacyMarkerAsset, scaledSize: new window.google.maps.Size(44, 44) }}
        />
      )}

      {userPos && (
        <Marker
          position={{ lat: userPos[0], lng: userPos[1] }}
          icon={{ url: USER_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
          zIndex={999}
        />
      )}

      {route && route.length >= 2 && (
        <Polyline
          path={route.map(([lat, lng]) => ({ lat, lng }))}
          options={{ strokeColor: '#2563EB', strokeWeight: 4, strokeOpacity: 0.7 }}
        />
      )}

      {deliveryPos && <DeliveryProductMarker position={deliveryPos} product={product} />}
    </GoogleMap>
  )
}