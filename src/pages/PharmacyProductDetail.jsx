import { useState, useRef, useEffect, useMemo } from 'react'
import {
  ArrowLeft,
  FileText,
  CheckCircle2,
  Minus,
  Plus,
  Truck,
  BadgeCheck,
  Lock,
  MapPin,
  X,
  ShieldCheck,
} from 'lucide-react'
import { MapContainer, TileLayer, Marker, Polyline, ZoomControl, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useBookingStore } from '../store/bookingStore'
import { getServiceIcon, getUserLocationIcon } from '../utils/leafletIcons'
import { useMapProvider } from '../utils/mapProvider'
import GoogleDeliveryMap from '../components/map/GoogleDeliveryMap'
import { getRoute } from '../utils/routingEngine'
import { useRouteAnimation } from '../utils/useRouteAnimation'
import pharmacyLegendIcon from '../assets/pharmacy.png'
import { createNotification } from '../utils/notificationService'
import { useSettingsStore as useSettingsStoreForNotifications } from '../store/settingsStore'

const NAVY = '#232762'
const ORANGE = '#B85202'

const DEFAULT_PHARMACY = {
  name: 'Al Noor Pharmacy',
  open: true,
  closes: '11:00 PM',
  address: 'Main Rashid Minhas Road, Gulshan-e-Iqbal, Karachi',
  lat: 24.9265,
  lng: 67.0822,
}

const DEFAULT_PRODUCT = {
  name: 'First Aid Kit',
  inStock: true,
  price: 350,
  maxPerOrder: 10,
  colorBlock: '#FBE2E2',
  iconBg: '#FDECE0',
  iconColor: ORANGE,
  useCase:
    'Essential for treating minor injuries, cuts, burns, and other emergencies at home, in the car, at work, or while traveling.',
  description:
    'This First Aid Kit contains all the basic medical supplies you need to handle common emergencies quickly and safely. Compact, durable, and easy to carry - a must-have for every home, office, and vehicle.',
}

function getProductIcon(product) {
  const bg = product.iconBg || '#FDECE0'
  const color = product.iconColor || ORANGE
  const inner = product.iconAsset
    ? `<img src="${product.iconAsset}" style="width: 60%; height: 60%; object-fit: contain;" />`
    : `<div style="width: 40%; height: 40%; border-radius: 9999px; background: ${color};"></div>`

  return L.divIcon({
    className: 'custom-product-marker',
    html: `
      <div style="
        width: 44px;
        height: 44px;
        border-radius: 9999px;
        background: ${bg};
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.25);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        ${inner}
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  })
}


function FitBounds({ pharmacyPos, userPos }) {
  const map = useMap()
  const hasFitted = useRef(false)

  useEffect(() => {
    if (hasFitted.current) return

    if (pharmacyPos && userPos) {
      map.fitBounds([pharmacyPos, userPos], {
        padding: [40, 40],
      })
    } else if (pharmacyPos) {
      map.setView(pharmacyPos, 14)
    }

    hasFitted.current = true
  }, [pharmacyPos, userPos, map])

  return null
}

const DELIVERY_INFO_POINTS = [
  {
    icon: Truck,
    color: '#16A34A',
    bg: '#DCFCE7',
    title: 'Fast Delivery',
    subtitle: 'Estimated 20-30 mins',
  },
  {
    icon: BadgeCheck,
    color: '#D97706',
    bg: '#FEF3C7',
    title: 'Genuine Products',
    subtitle: '100% Original & Safe',
  },
  {
    icon: Lock,
    color: '#7C3AED',
    bg: '#EDE9FE',
    title: 'Secure Payment',
    subtitle: 'COD & Online Payment',
  },
]

export default function PharmacyProductDetail({
  pharmacy = DEFAULT_PHARMACY,
  product = DEFAULT_PRODUCT,
  onBack = () => {},
  onBuyNow = () => {},
}) {
const { userCoords, requestLocation } = useBookingStore()
const userId = useSettingsStoreForNotifications((s) => s.userId)
useEffect(() => {
  requestLocation()
}, [requestLocation])
  const provider = useMapProvider()
  const [quantity, setQuantity] = useState(1)
  const [toast, setToast] = useState(null)
  const [delivering, setDelivering] = useState(false)
const mapRef = useRef(null)
  const decrement = () => setQuantity((q) => Math.max(1, q - 1))
  const increment = () => setQuantity((q) => Math.min(product.maxPerOrder || 10, q + 1))

  const pharmacyPos = useMemo(
    () => (pharmacy.lat != null && pharmacy.lng != null ? [pharmacy.lat, pharmacy.lng] : null),
    [pharmacy.lat, pharmacy.lng]
  )
  const userPos = userCoords || null

  const pharmacyIcon = useMemo(() => getServiceIcon('pharmacy'), [])
  const productIcon = useMemo(() => getProductIcon(product), [product])
  const userIcon = useMemo(() => getUserLocationIcon(), [])


  const legendItems = [
    {
      label: 'Your Location',
      render: () => (
        <svg width="14" height="18" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
          <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
          <circle cx="16" cy="16" r="6" fill="white"/>
        </svg>
      ),
    },
    { label: 'Pharmacy', image: pharmacyLegendIcon },
    {
      label: 'Delivery Route',
      render: () => (
        <div className="w-4 flex items-center justify-center">
          <div className="w-4 h-0" style={{ borderTop: '2.5px solid #2563EB' }} />
        </div>
      ),
    },
    ...(delivering
      ? [
          {
            label: 'Your Order',
            render: () => (
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 9999,
                  background: product.iconBg || '#FDECE0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 9999,
                    background: product.iconColor || ORANGE,
                  }}
                />
              </div>
            ),
          },
        ]
      : []),
  ]

const [deliveryRoute, setDeliveryRoute] = useState(null)

  // Locks pharmacy/user coordinates the first time both are available and
  // never refetches after that — GPS drift was previously resetting the
  // route (and the delivery animation) back to the start repeatedly.
  const routeLockedRef = useRef(false)
  // Remembers the exact userPos reference the lock was set for, so the
  // cleanup below only unlocks when it's undoing its OWN lock (e.g. a
  // StrictMode dev remount), never a later legitimate GPS-driven render.
  const lockedForRef = useRef(null)

  useEffect(() => {
    if (routeLockedRef.current || !pharmacyPos || !userPos) return
    routeLockedRef.current = true
    lockedForRef.current = userPos
    let cancelled = false
    getRoute(pharmacyPos, userPos).then((points) => {
      if (!cancelled) setDeliveryRoute(points)
    })
    return () => {
      cancelled = true
      // Without this, StrictMode's dev mount/cleanup/remount cycle
      // permanently locks routeLockedRef on the discarded first
      // invocation, so the real mount's getRoute call never fires and
      // deliveryRoute stays null forever.
      if (lockedForRef.current === userPos) {
        routeLockedRef.current = false
        lockedForRef.current = null
      }
    }
  }, [pharmacyPos, userPos])

  const { position: deliveryPos } = useRouteAnimation(deliveryRoute, {
    durationMs: 35000,
    active: delivering,
    onComplete: () => {
      setDelivering(false)
      setToast(`${product.name} delivered successfully!`)
      window.clearTimeout(PharmacyProductDetail._toastTimer)
      PharmacyProductDetail._toastTimer = window.setTimeout(() => setToast(null), 4000)

       createNotification({
        userId,
        type: 'pharmacy-delivery',
        title: 'Delivery Successful',
        message: `Your ${product.name} order has been delivered successfully.`,
        relatedId: product.name,
        relatedType: 'pharmacy-order',
      })
    },
  })

  const handleBuyNow = () => {
    onBuyNow({ pharmacy, product, quantity })
setTimeout(() => {
  mapRef.current?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  })
}, 150)
    if (pharmacyPos && userPos) {
      setDelivering(true)
    } else {
      setToast(`${product.name} ordered successfully!`)
      window.clearTimeout(handleBuyNow._t)
      handleBuyNow._t = window.setTimeout(() => setToast(null), 4000)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5 min-h-screen relative">
      {/* Top banner — matches Disaster Mode / Pharmacy banner style */}
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0 min-w-0">
          <button
            onClick={onBack}
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105"
            style={{ backgroundColor: '#1E2A6E' }}
            aria-label="Go back"
          >
            <ArrowLeft size={22} style={{ color: '#FFFFFF' }} />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold leading-tight truncate" style={{ color: '#1E2A4A' }}>
              {product.name.toUpperCase()}
            </h1>
            <p className="text-xs font-semibold leading-tight truncate" style={{ color: '#2563EB' }}>
              {pharmacy.name}
            </p>
          </div>
        </div>

        {/* Desktop-only: In Stock / Fast Delivery header blocks. Hidden on mobile. */}
        <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <CheckCircle2 size={20} style={{ color: '#16A34A' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#16A34A' }}>
                In Stock
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Ready to order</p>
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <Truck size={20} style={{ color: '#EA580C' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#EA580C' }}>
                Fast Delivery
              </p>
              <p className="text-xs text-brand-subtext leading-tight">20–30 mins</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main product card — white/shadow card language matching Disaster's summary card */}
      <div
        className="bg-white rounded-2xl border-2 px-5 py-5"
        style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1.4fr_0.9fr] gap-6 items-start">
          {/* Left: product icon block */}
          <div
            className="rounded-2xl w-full aspect-square lg:aspect-auto lg:h-[360px] flex flex-col items-center justify-center gap-3 overflow-hidden"
            style={{ backgroundColor: product.colorBlock || product.iconBg || '#FBE2E2' }}
          >
            {product.iconAsset ? (
              <img
                src={product.iconAsset}
                alt={product.name}
                className="w-56 h-56 md:w-64 md:h-64 object-contain"
              />
            ) : null}
            <span
              className="text-sm font-semibold uppercase tracking-wide"
              style={{ color: product.iconColor || '#B91C1C' }}
            >
              {product.name}
            </span>
          </div>

          {/* Middle: pharmacy info + product details */}
          <div className="flex flex-col gap-5">
            {/* Pharmacy header */}
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center"
                style={{ backgroundColor: '#FDECE0' }}
              >
                <MapPin size={18} style={{ color: ORANGE }} strokeWidth={2} />
              </div>
              <div>
                <p className="font-bold text-base" style={{ color: '#1E2A4A' }}>
                  {pharmacy.name}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className="text-[11px] font-bold rounded-full px-2 py-0.5"
                    style={{
                      backgroundColor: pharmacy.open ? '#DCFCE7' : '#FEE2E2',
                      color: pharmacy.open ? '#16A34A' : '#991B1B',
                    }}
                  >
                    {pharmacy.open ? 'Open Now' : 'Closed'}
                  </span>
                  {pharmacy.closes && (
                    <span className="text-xs text-brand-subtext">· Closes {pharmacy.closes}</span>
                  )}
                </div>
                <p className="text-xs font-bold text-brand-subtext mt-1 flex items-start gap-1" style={{ color: '#1E2A4A' }}>
                  <MapPin size={13} className="shrink-0 mt-0.5" />
                  {pharmacy.address}
                </p>
              </div>
            </div>

            {/* Product title */}
            <h1 className="text-xl font-bold" style={{ color: '#1E2A4A' }}>
              {product.name}
            </h1>

            {/* Mobile-only: price, quantity, buy now — moved up right after the title.
                No "is available in stock" banner here. Desktop keeps its own
                purchase panel in the right column, unchanged. */}
            <div className="lg:hidden bg-white rounded-2xl border p-5 flex flex-col gap-4" style={{ borderColor: '#E5E7EB' }}>
              <div>
                <p className="text-xs font-bold text-brand-subtext">Price</p>
                <p className="text-2xl font-bold" style={{ color: '#B91C1C' }}>
                  Rs. {(product.price * quantity).toLocaleString('en-PK')}
                </p>
              </div>

              <div className="border-t pt-4" style={{ borderColor: '#F1F5F9' }}>
                <p className="text-xs font-semibold mb-2" style={{ color: '#1E2A4A' }}>
                  Select Quantity
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={decrement}
                    className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-shadow duration-150 hover:shadow-md"
                    style={{ borderColor: '#E5E7EB', color: '#1E2A4A' }}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="text-sm font-bold w-6 text-center" style={{ color: '#1E2A4A' }}>
                    {quantity}
                  </span>
                  <button
                    onClick={increment}
                    className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-shadow duration-150 hover:shadow-md"
                    style={{ borderColor: '#E5E7EB', color: '#1E2A4A' }}
                    aria-label="Increase quantity"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <p className="text-[11px] text-brand-subtext mt-1.5">
                  (Max. {product.maxPerOrder || 10} per order)
                </p>
              </div>

              <button
                onClick={handleBuyNow}
                disabled={delivering}
                className="flex items-center justify-center gap-2 text-sm font-semibold text-white rounded-xl py-3.5 cursor-pointer transition-shadow duration-150 hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#2563EB' }}
              >
                <Lock size={15} />
                {delivering ? 'Delivering…' : 'Buy Now'}
              </button>
            </div>

            {/* Use Case */}
            <div className="border-t pt-4" style={{ borderColor: '#F1F5F9' }}>
              <div className="flex items-center gap-2 mb-2">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: '#E7EAF5' }}
                >
                  <CheckCircle2 size={13} style={{ color: NAVY }} />
                </div>
                <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>
                  Use Case
                </p>
              </div>
              <p className="text-sm text-brand-subtext leading-relaxed pl-9">
                {product.useCase}
              </p>
            </div>

            {/* Description */}
            <div className="border-t pt-4" style={{ borderColor: '#F1F5F9' }}>
              <div className="flex items-center gap-2 mb-2">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: '#FDECE0' }}
                >
                  <FileText size={13} style={{ color: ORANGE }} />
                </div>
                <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>
                  Description
                </p>
              </div>
              <p className="text-sm text-brand-subtext leading-relaxed pl-9">
                {product.description}
              </p>
            </div>
          </div>

          {/* Right: purchase panel — desktop only now; mobile has its own copy above */}
          <div className="hidden lg:flex bg-white rounded-2xl border p-5 flex-col gap-4" style={{ borderColor: '#E5E7EB' }}>
            <div>
              <p className="text-xs font-bold text-brand-subtext">Price</p>
              <p className="text-2xl font-bold" style={{ color: '#B91C1C' }}>
Rs. {(product.price * quantity).toLocaleString('en-PK')}
              </p>
            </div>

            <div className="border-t pt-4" style={{ borderColor: '#F1F5F9' }}>
              <p className="text-sm font-bold mb-3" style={{ color: '#1E2A4A' }}>
                {product.name}
              </p>
              <p className="text-xs font-semibold mb-2" style={{ color: '#1E2A4A' }}>
                Select Quantity
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={decrement}
                  className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-shadow duration-150 hover:shadow-md"
                  style={{ borderColor: '#E5E7EB', color: '#1E2A4A' }}
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="text-sm font-bold w-6 text-center" style={{ color: '#1E2A4A' }}>
                  {quantity}
                </span>
                <button
                  onClick={increment}
                  className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-shadow duration-150 hover:shadow-md"
                  style={{ borderColor: '#E5E7EB', color: '#1E2A4A' }}
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>
              <p className="text-[11px] text-brand-subtext mt-1.5">
                (Max. {product.maxPerOrder || 10} per order)
              </p>
            </div>

            <button
              onClick={handleBuyNow}
              disabled={delivering}
              className="flex items-center justify-center gap-2 text-sm font-semibold text-white rounded-xl py-3.5 mt-auto cursor-pointer transition-shadow duration-150 hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ backgroundColor: '#2563EB' }}
            >
              <Lock size={15} />
              {delivering ? 'Delivering…' : 'Buy Now'}
            </button>
          </div>
        </div>
      </div>

      {/* Delivery guarantees — desktop only, hidden on mobile */}
      <div
        className="hidden sm:block bg-white rounded-2xl px-6 py-5"
        style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
      >
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <ShieldCheck size={20} style={{ color: '#2563EB' }} />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Delivery &amp; Purchase Guarantees
            </h2>
          </div>
          <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
            What You Can Expect With Every Order
          </p>
        </div>

        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {DELIVERY_INFO_POINTS.map(({ icon: Icon, color, bg, title, subtitle }) => (
            <div
              key={title}
              className="flex items-center gap-3 rounded-xl border px-4 py-3.5"
              style={{ borderColor: '#F1F5F9' }}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: bg }}
              >
                <Icon size={18} style={{ color }} />
              </div>
              <div>
                <p className="text-sm font-semibold" style={{ color: '#1E2A4A' }}>
                  {title}
                </p>
                <p className="text-xs text-brand-subtext">{subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Delivery map — same icon/uppercase header + white card language, map fills the card body */}
      {pharmacyPos && (
        <div
          ref={mapRef}
          className="bg-white rounded-2xl px-6 py-5"
          style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
        >
          <div className="mb-4">
            <div className="flex items-center gap-2.5 mb-0.5">
              <Truck size={20} style={{ color: '#2563EB' }} />
              <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
                Live Delivery Tracking
              </h2>
            </div>
            <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
              {delivering ? 'Your order is on the way' : 'Route from pharmacy to your location'}
            </p>
          </div>

          <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

          <div
            className="relative rounded-2xl border overflow-hidden"
            style={{ borderColor: '#E5E7EB', height: '340px' }}
          >
            {/* Legend overlay — mirrors Disaster Mode's map key */}
            <div
              className="absolute top-3 left-3 z-[500] bg-white rounded-xl px-3 py-2.5 flex flex-col gap-1.5"
              style={{ boxShadow: '0 8px 20px rgba(0,0,0,0.18)' }}
            >
              {legendItems.map(({ label, image, render }) => (
                <div key={label} className="flex items-center gap-2">
                  {render ? render() : <img src={image} alt="" className="w-4 h-4 object-contain" />}
                  <span className="text-[11px] font-medium" style={{ color: '#1E2A4A' }}>
                    {label}
                  </span>
                </div>
              ))}
            </div>

           {provider === 'loading' && (
              <div className="absolute inset-0 flex items-center justify-center bg-brand-surface text-brand-subtext text-sm">
                Loading map…
              </div>
            )}

            {provider === 'google' && (
              <GoogleDeliveryMap
                pharmacyPos={pharmacyPos}
                userPos={userPos}
                deliveryPos={delivering ? deliveryPos : null}
                product={product}
                route={deliveryRoute}
              />
            )}

            {provider === 'leaflet' && (
            <MapContainer
              center={pharmacyPos}
              zoom={14}
              scrollWheelZoom={true}
              doubleClickZoom={true}
              dragging={true}
              zoomControl={false}
              touchZoom={true}
              boxZoom={true}
              keyboard={true}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
              />
              <ZoomControl position="bottomright" />
              <FitBounds pharmacyPos={pharmacyPos} userPos={userPos} />

              <Marker position={pharmacyPos} icon={pharmacyIcon} />
{userPos && <Marker position={userPos} icon={userIcon} zIndexOffset={1000} />}
              {deliveryRoute && deliveryRoute.length >= 2 && (
                <Polyline positions={deliveryRoute} pathOptions={{ color: '#2563EB', weight: 4, opacity: 0.7 }} />
              )}
{delivering && deliveryPos && (
                <Marker position={deliveryPos} icon={productIcon} zIndexOffset={-1000} />
              )}            </MapContainer>
            )}
          </div>
        </div>
      )}

      {/* Toast — top-right, with X to dismiss. Burnt orange + navy theme. */}
      {toast && (
        <div
          className="fixed top-5 right-5 z-50 flex items-center gap-3 rounded-r-2xl rounded-l-md border px-4 py-3 shadow-xl overflow-hidden"
          style={{
            backgroundColor: '#FFFFFF',
            borderColor: '#F3D4B8',
            boxShadow: '0 8px 30px rgba(184, 82, 2, 0.15), 0 2px 8px rgba(0,0,0,0.08)',
            minWidth: '260px',
            maxWidth: '340px',
            animation: 'slideInRight 0.25s cubic-bezier(0.34,1.56,0.64,1)',
          }}
        >
          {/* Burnt-orange left accent bar */}
          <div
            className="absolute left-0 top-0 bottom-0 w-1"
            style={{ backgroundColor: ORANGE }}
          />

          <div
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: '#FDECE0' }}
          >
            <CheckCircle2 size={16} style={{ color: ORANGE }} />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: NAVY }}>
              {toast.includes('delivered') ? 'Notification' : 'Order Placed!'}
            </p>
            <p className="text-xs text-brand-subtext mt-0.5 truncate">{toast}</p>
          </div>

          <button
            onClick={() => setToast(null)}
            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:bg-gray-100"
            style={{ color: '#9CA3AF' }}
            aria-label="Dismiss"
          >
            <X size={13} />
          </button>

          <style>{`
            @keyframes slideInRight {
              from { opacity: 0; transform: translateX(24px) scale(0.95); }
              to   { opacity: 1; transform: translateX(0)    scale(1);    }
            }
          `}</style>
        </div>
      )}
    </div>
  )
}
