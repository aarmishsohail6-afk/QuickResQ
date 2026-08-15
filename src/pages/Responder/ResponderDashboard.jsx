import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Polyline, Popup, ZoomControl } from 'react-leaflet'
import L from 'leaflet'
import {
  Siren, Flame, ShieldCheck, HeartPulse, MapPin, Clock, ChevronRight,
  Share2, Phone, CircleCheck, RefreshCw, ArrowLeft, CheckCircle2, Sparkles,
  Navigation, ChevronDown, Check,
} from 'lucide-react'
import { useMapProvider } from '../../utils/mapProvider'
import { getRoute } from '../../utils/routingEngine'
import GoogleResponderRouteMap from '../../components/map/GoogleResponderRouteMap'
import { useRequestStore, STATUS_OPTIONS } from '../../store/requestStore'
import { useResponderStore } from '../../store/responderStore'
import mockServices from '../../data/mockServices.json'
import { MessageCircle } from 'lucide-react'
import { useChatStore } from '../../store/chatStore'


const TYPE_META = {
  Fire: { icon: Flame, bg: '#DC2626', label: 'Fire Emergency' },
  Police: { icon: ShieldCheck, bg: '#2563EB', label: 'Police Assistance' },
  Ambulance: { icon: HeartPulse, bg: '#16A34A', label: 'Medical Emergency' },
}

const PRIORITY_STYLE = {
  High: { color: '#DC2626' },
  Medium: { color: '#2563EB' },
  Low: { color: '#16A34A' },
}

// Shared hover treatment for the detail-view action buttons: a soft grey shadow on hover.
const ACTION_HOVER_CLASS = 'transition-shadow duration-200 hover:shadow-[0_6px_18px_rgba(0,0,0,0.18)]'


// Normalizes phone strings for comparison (strips spaces/dashes) so the
// responder's saved contact number can be matched against mockServices.json
// regardless of formatting differences.
function normalizePhone(p) {
  return (p || '').replace(/[\s-]/g, '')
}

// Teardrop pin marker (same silhouette as the app's "You Are Here" pin),
// just re-colorable — this matches the red/blue pin style from the
// reference route-map screenshot instead of the plain filled circle
// previously used here. Anchored at the pin's bottom tip so it points
// exactly at the coordinate, same as any classic map pin.
function requestIcon(color) {
  return L.divIcon({
    className: 'responder-request-marker',
    html: `
      <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
        <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
        <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="${color}"/>
        <circle cx="16" cy="16" r="6" fill="white"/>
      </svg>
    `,
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -36],
  })
}

// "Update Status" control: a button that toggles a white dropdown of the
// four status options. Picking one calls onSelect(key) — the button label
// itself never changes (always stays "Update Status"), only the currently
// selected option is highlighted blue inside the dropdown next time it's
// reopened.
function UpdateStatusDropdown({ selectedKey, onSelect }) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div className="relative flex-1" ref={wrapperRef}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        className={
          'w-full flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold cursor-pointer ' +
          ACTION_HOVER_CLASS
        }
        style={{ borderColor: '#E5E7EB', color: '#1E2A4A', backgroundColor: '#FFFFFF' }}
      >
        <Navigation size={15} />
        Update Status
        <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Update status"
          className="absolute left-0 right-0 bottom-full mb-2 bg-white rounded-xl border overflow-hidden z-[2000]"
          style={{ borderColor: '#E5E7EB', boxShadow: '0 12px 28px rgba(0,0,0,0.18)' }}
        >
          {STATUS_OPTIONS.map((opt) => {
            const isSelected = opt.key === selectedKey
            return (
              <button
                key={opt.key}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelect(opt.key)
                  setOpen(false)
                }}
                className="w-full text-left flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors hover:bg-brand-surface"
                style={{
                  color: isSelected ? '#2563EB' : '#1E2A4A',
                  borderBottom: '1px solid #F1F5F9',
                }}
              >
                {opt.label}
                {isSelected && <Check size={14} style={{ color: '#2563EB' }} />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Vertical timeline of status updates, newest entry on top, shown below the
// route map. Each dot/line uses the same blue as a selected dropdown option.
// Always ends with the base "Emergency reported" entry at the bottom (from
// when the request was first created), even before any status is picked.
function StatusTimeline({ statusUpdates, reportedAt }) {
  const entries = [
    ...(statusUpdates || []),
    { key: 'reported', label: 'Emergency reported', time: reportedAt },
  ]

  return (
    <div className="bg-white rounded-2xl px-5 py-5" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
      <div className="flex items-center gap-2 mb-4">
        <Navigation size={16} style={{ color: '#2563EB' }} />
        <span className="text-sm font-bold" style={{ color: '#1E2A4A' }}>Status Updates</span>
      </div>

      <div className="flex flex-col">
        {entries.map((update, idx) => {
          const isLast = idx === entries.length - 1
          return (
            <div key={`${update.key}-${update.time}-${idx}`} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: '#2563EB' }}
                />
                {!isLast && <span className="w-px flex-1 min-h-[24px]" style={{ backgroundColor: '#DCE7FA' }} />}
              </div>
              <div className={isLast ? 'pb-0' : 'pb-4'}>
                <p className="text-sm font-semibold" style={{ color: '#1E2A4A' }}>{update.label}</p>
                <p className="text-xs text-brand-subtext mt-0.5">{update.time}</p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function ResponderDashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const { contactNumber } = useResponderStore()
  const allRequests = useRequestStore((s) => s.requests)
  const markArrivedInStore = useRequestStore((s) => s.markArrived)
  const addStatusUpdate = useRequestStore((s) => s.addStatusUpdate)

  // The station this responder "is", based on the contact number they saved
  // in Responder Settings — matched against mockServices.json by phone.
  const myService = useMemo(
    () => mockServices.find((s) => normalizePhone(s.phone) === normalizePhone(contactNumber)),
    [contactNumber]
  )
  const getOrCreateConversation = useChatStore((s) => s.getOrCreateConversation)

const openReporterChat = (req) => {
  if (!myService || !req) return
  const conversation = getOrCreateConversation({
    bookingId: req.id,
    userId: req.reporterUserId,
    responderId: myService.id,
    serviceType: req.type === 'Ambulance' ? 'hospital' : req.type.toLowerCase(),
    serviceName: myService.name,
  })
  if (conversation) {
    navigate(`/reporter-chat/${conversation.id}`, { state: { returnRequestId: req.id } })
  }
}

  // Only requests booked specifically for that station. Matched primarily by
  // phone (the same rule Responder Settings already uses successfully) with
  // serviceId as a secondary check — this way a booking still shows up even
  // if the upstream service object differed slightly in shape from
  // mockServices.json. Status ('New' vs 'Completed') is intentionally NOT
  // part of this filter: a request never disappears on its own, it only
  // turns grey when this responder explicitly taps "Mark as Arrived".
  const requests = useMemo(() => {
    if (!contactNumber) return []
    return allRequests.filter(
      (r) =>
        normalizePhone(r.servicePhone) === normalizePhone(contactNumber) ||
        (myService && r.serviceId === myService.id)
    )
  }, [allRequests, contactNumber, myService])

  const [selectedId, setSelectedId] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  const provider = useMapProvider()
  const [route, setRoute] = useState(null)

  // Restore the previously-open request detail view when returning from the
// reporter chat page (which passes returnRequestId in navigation state).
useEffect(() => {
  if (location.state?.returnRequestId) {
    setSelectedId(location.state.returnRequestId)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [location.state])

  const selected = requests.find((r) => r.id === selectedId) || null

  // Fetch a real route whenever the selected request changes
  useEffect(() => {
    setRoute(null)
    if (!selected) return
    let cancelled = false
    getRoute(selected.responderPos, selected.emergencyPos).then((points) => {
      if (!cancelled) setRoute(points)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  // Requests are already live from the shared store, so there's nothing to
  // actually re-fetch — this just gives the button a brief spin for feedback.
  const handleRefresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    await new Promise((resolve) => setTimeout(resolve, 500))
    setRefreshing(false)
  }

  const markArrived = (id) => {
    markArrivedInStore(id)
  }

  const handleStatusSelect = (id, statusKey) => {
    addStatusUpdate(id, statusKey)
  }

  const formatCoords = (pos) => (pos ? `${pos[0].toFixed(5)}, ${pos[1].toFixed(5)}` : 'Unknown')

  const handleShareLocation = async () => {
    if (!selected) return
    const text =
      `Responder Location : ${formatCoords(selected.responderPos)}\n` +
      `Emergency Location : ${formatCoords(selected.emergencyPos)}`
    try {
      await navigator.clipboard.writeText(text)
      setShareCopied(true)
      setTimeout(() => setShareCopied(false), 2000)
    } catch (err) {
      console.warn('[responder-dashboard] Failed to copy location:', err.message)
    }
  }

  // ---------------- Detail view ----------------
  if (selected) {
    const meta = TYPE_META[selected.type]
    const Icon = meta.icon
    const isArrived = selected.status === 'Completed'
    const latestStatusKey = selected.statusUpdates?.[0]?.key || null

    return (
      <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
        <div
          className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
          style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
        >
          <div className="flex items-center gap-3 lg:pr-4 min-w-0 flex-1">
            <button
              onClick={() => setSelectedId(null)}
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
              style={{ backgroundColor: '#1E2A6E' }}
              aria-label="Back to requests"
            >
              <ArrowLeft size={20} style={{ color: '#FFFFFF' }} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
                  EMERGENCY DETAILS
                </h1>
                {!isArrived && (
                  <span className="text-[10px] font-bold rounded-full px-2 py-0.5 text-white animate-pulse" style={{ backgroundColor: '#DC2626' }}>
                    LIVE
                  </span>
                )}
                {isArrived && (
                  <span className="text-[10px] font-bold rounded-full px-2 py-0.5" style={{ backgroundColor: '#CBD5E1', color: '#334155' }}>
                    COMPLETED
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
                Respond quickly. Save lives.
              </p>
            </div>
          </div>

          <button
            onClick={handleShareLocation}
            className="hidden sm:flex items-center gap-1.5 text-xs font-semibold bg-white rounded-xl px-4 py-3 ml-auto cursor-pointer transition-colors hover:bg-brand-surface"
            style={{ color: shareCopied ? '#16A34A' : '#1E2A4A', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            {shareCopied ? <CheckCircle2 size={14} /> : <Share2 size={14} />}
            {shareCopied ? 'Copied!' : 'Share Location'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] gap-5 items-stretch">
          {/* Left column: emergency info only */}
          <div className="bg-white rounded-2xl px-5 py-5 h-full" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Siren size={18} style={{ color: '#DC2626' }} />
              <h2 className="text-sm font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
                Emergency Information
              </h2>
            </div>

            <div className="flex flex-col gap-4 text-sm">
              <div>
                <p className="text-xs text-brand-subtext mb-1">Emergency Type</p>
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-bold rounded-full px-2.5 py-1"
                  style={{ backgroundColor: '#FEE2E2', color: '#B91C1C' }}
                >
                  <Icon size={13} /> {meta.label}
                </span>
              </div>
              <div>
                <p className="text-xs text-brand-subtext mb-0.5">Incident ID</p>
                <p className="font-semibold" style={{ color: '#1E2A4A' }}>#{selected.id}</p>
              </div>
              <div>
                <p className="text-xs text-brand-subtext mb-0.5">Reported At</p>
                <p className="font-semibold" style={{ color: '#1E2A4A' }}>{selected.reportedAt}</p>
              </div>
              <div>
                <p className="text-xs text-brand-subtext mb-0.5">Reported By</p>
                <p className="font-semibold" style={{ color: '#1E2A4A' }}>{selected.reporterName}</p>
                <p className="text-xs mt-0.5" style={{ color: '#2563EB' }}>{selected.reporterPhone}</p>
              </div>
              <div>
                <p className="text-xs text-brand-subtext mb-0.5 flex items-center gap-1">
                  <MapPin size={12} /> Location
                </p>
                <p className="font-semibold" style={{ color: '#1E2A4A' }}>{selected.location}</p>
              </div>
              <div>
                <p className="text-xs text-brand-subtext mb-0.5">Description</p>
                <p className="text-brand-subtext leading-relaxed">{selected.description}</p>
              </div>

              {/* AI Situation Report — only present when the citizen booked via
                  "Book Recommended Services" in the Emergency Assistant chat.
                  Mirrors the "Sent to Responder" card shown to the citizen. */}
              {selected.aiReport && (
                <div>
                  <p className="text-xs text-brand-subtext mb-1.5 flex items-center gap-1">
                    <Sparkles size={12} style={{ color: '#2563EB' }} /> AI Situation Report
                  </p>
                  <div
                    className="rounded-xl border px-3.5 py-3 flex flex-col gap-2"
                    style={{ borderColor: '#DCE7FA', backgroundColor: '#F8FAFF' }}
                  >
                    {selected.aiReport.severity && (
                      <div className="flex items-center justify-between text-xs pb-2" style={{ borderBottom: '1px solid #E5E7EB' }}>
                        <span className="text-brand-subtext font-semibold">Severity</span>
                        <span
                          className="font-bold rounded-full px-2.5 py-0.5"
                          style={{
                            backgroundColor:
                              selected.aiReport.severity === 'Critical' ? '#FEE2E2' : '#FEF3C7',
                            color:
                              selected.aiReport.severity === 'Critical' ? '#B91C1C' : '#92400E',
                          }}
                        >
                          {selected.aiReport.severity}
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <span className="text-brand-subtext">Consciousness</span>
                      <span className="font-semibold capitalize text-right" style={{ color: '#1E2A4A' }}>
                        {selected.aiReport.consciousness}
                      </span>

                      <span className="text-brand-subtext">Breathing</span>
                      <span className="font-semibold capitalize text-right" style={{ color: '#1E2A4A' }}>
                        {selected.aiReport.breathing}
                      </span>

                      <span className="text-brand-subtext">Bleeding</span>
                      <span className="font-semibold capitalize text-right" style={{ color: '#1E2A4A' }}>
                        {selected.aiReport.bleeding}
                      </span>

                      <span className="text-brand-subtext">People affected</span>
                      <span className="font-semibold text-right" style={{ color: '#1E2A4A' }}>
                        {selected.aiReport.peopleAffected}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right column: route map card, status-updates timeline, then
              the action buttons — all as separate stacked blocks, not
              nested inside the map's white card — with a flexible spacer
              so the buttons still land level with the bottom of the left
              "Emergency Information" column when there's no AI report. */}
          <div className="h-full flex flex-col gap-3">
            <div
              className="bg-white rounded-2xl px-5 py-5 flex flex-col"
              style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
            >
              <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <MapPin size={16} style={{ color: '#2563EB' }} />
                  <span className="text-sm font-bold" style={{ color: '#1E2A4A' }}>Shortest Route</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold rounded-lg px-2.5 py-1.5 border" style={{ borderColor: '#E5E7EB', color: '#1E2A4A' }}>
                    <Clock size={12} /> ETA {selected.etaMinutes} mins
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold rounded-lg px-2.5 py-1.5 border" style={{ borderColor: '#E5E7EB', color: '#1E2A4A' }}>
                    <MapPin size={12} /> {selected.distanceKm} km
                  </div>
                </div>
              </div>

              <div
                className="rounded-2xl overflow-hidden border"
                style={{ borderColor: '#E5E7EB', height: '220px', minHeight: '220px', flexShrink: 0 }}
              >
                {provider === 'loading' && (
                  <div className="w-full h-full flex items-center justify-center bg-brand-surface text-brand-subtext text-sm">
                    Loading map…
                  </div>
                )}

                {provider === 'google' && (
                  <GoogleResponderRouteMap
                    responderPos={selected.responderPos}
                    emergencyPos={selected.emergencyPos}
                    route={route}
                  />
                )}

                {provider === 'leaflet' && (
                  <MapContainer
                    center={selected.responderPos}
                    zoom={13}
                    scrollWheelZoom={true}
                    zoomControl={false}
                    style={{ height: '100%', width: '100%' }}
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <ZoomControl position="bottomright" />
                    <Marker position={selected.emergencyPos} icon={requestIcon('#DC2626')}>
                      <Popup>Emergency location</Popup>
                    </Marker>
                    <Marker position={selected.responderPos} icon={requestIcon('#2563EB')}>
                      <Popup>You're here</Popup>
                    </Marker>
                    <Polyline
                      positions={route || [selected.responderPos, selected.emergencyPos]}
                      pathOptions={{ color: '#2563EB', weight: 4, opacity: 0.75 }}
                    />
                  </MapContainer>
                )}
              </div>
            </div>

            {/* Status updates timeline — below the route block, above the buttons */}
            <StatusTimeline statusUpdates={selected.statusUpdates} reportedAt={selected.reportedAt} />

            <div className="flex flex-col sm:flex-row gap-3">
              <button
  onClick={() => openReporterChat(selected)}
  className={
    'flex-1 flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold cursor-pointer ' +
    ACTION_HOVER_CLASS
  }
  style={{ borderColor: '#E5E7EB', color: '#1E2A4A', backgroundColor: '#FFFFFF' }}
>
  <MessageCircle size={15} />
  Chat with Reporter
</button>

              <UpdateStatusDropdown
                selectedKey={latestStatusKey}
                onSelect={(key) => handleStatusSelect(selected.id, key)}
              />

              <button
                onClick={() => markArrived(selected.id)}
                disabled={isArrived}
                className={
                  'flex-1 flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none ' +
                  ACTION_HOVER_CLASS
                }
                style={{ backgroundColor: '#DC2626' }}
              >
                <CircleCheck size={15} />
                {isArrived ? 'Completed' : 'Mark as Arrived'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ---------------- List view ----------------
  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: '#1E2A6E' }}>
            <Siren size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              EMERGENCY REQUESTS
            </h1>
            <p className="text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Respond quickly. Save lives.
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="w-11 h-11 rounded-xl bg-white flex items-center justify-center cursor-pointer transition-shadow duration-200 hover:shadow-[0_6px_18px_rgba(0,0,0,0.18)] disabled:cursor-wait"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
            aria-label="Refresh requests"
          >
            <RefreshCw size={17} style={{ color: '#2563EB' }} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {!myService ? (
          <div className="bg-white rounded-2xl px-6 py-10 text-center text-sm text-brand-subtext" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
            No matching station found for your saved contact number. Update it in Responder Settings to start receiving requests.
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-white rounded-2xl px-6 py-10 text-center text-sm text-brand-subtext" style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}>
            No active requests.
          </div>
        ) : (
          requests.map((req) => {
            const meta = TYPE_META[req.type]
            const Icon = meta.icon
            const isCompleted = req.status === 'Completed'
            return (
              <div
                key={req.id}
                className="rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                style={{
                  boxShadow: '0 8px 28px rgba(0,0,0,0.13)',
                  backgroundColor: isCompleted ? '#EEF1F5' : '#FFFFFF',
                  opacity: isCompleted ? 0.8 : 1,
                }}
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: isCompleted ? '#94A3B8' : meta.bg }}
                  >
                    <Icon size={24} style={{ color: '#FFFFFF' }} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-base" style={{ color: '#1E2A4A' }}>{meta.label}</p>
                      {isCompleted && (
                        <span
                          className="text-[10px] font-bold rounded-full px-2.5 py-1"
                          style={{ backgroundColor: '#CBD5E1', color: '#334155' }}
                        >
                          Completed
                        </span>
                      )}
                      {req.aiReport && !isCompleted && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-bold rounded-full px-2.5 py-1"
                          style={{ backgroundColor: '#DCE7FA', color: '#1E40AF' }}
                        >
                          <Sparkles size={10} /> AI Report
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold flex items-center gap-1.5" style={{ color: '#1E2A4A' }}>
                    <MapPin size={14} className="shrink-0" style={{ color: '#2563EB' }} />
                    {req.location}
                  </p>
                  <p className="text-xs text-brand-subtext flex items-center gap-1.5 mt-1 ml-5">
                    <Clock size={12} /> {req.reportedAt}
                  </p>
                </div>

                <div className="hidden sm:block flex-1 min-w-0">
                  <p className="text-xs text-brand-subtext">Reported by</p>
                  <p className="text-sm font-semibold" style={{ color: '#1E2A4A' }}>{req.reporterName}</p>
                  <p className="text-xs" style={{ color: '#2563EB' }}>{req.reporterPhone}</p>
                </div>

<div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 ml-auto sm:ml-0">                  <button
                    onClick={() => setSelectedId(req.id)}
                    className="flex items-center gap-1.5 text-sm font-semibold text-white rounded-xl px-4 py-2.5 cursor-pointer transition-shadow duration-200 hover:shadow-[0_6px_18px_rgba(0,0,0,0.18)]"
                    style={{ backgroundColor: isCompleted ? '#64748B' : '#2563EB' }}
                  >
                    View Details
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}