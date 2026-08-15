import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  Flame,
  ShieldAlert,
  Siren,
  MapPin,
  Clock,
  ChevronDown,
  RefreshCw,
  ChevronRight,
  Navigation2,
  Phone,
  CheckCircle2,
  Activity,
  ArrowLeft,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Polyline, ZoomControl, useMap } from "react-leaflet";
import { GoogleMap, Marker as GMarker, Polyline as GPolyline } from "@react-google-maps/api";
import L from "leaflet";
import { useBookingStore } from "../store/bookingStore";
import { useMapProvider, useMapProviderKey } from "../utils/mapProvider";
import { getUserLocationIcon } from "../utils/leafletIcons";
import { getRoute } from "../utils/routingEngine";

// ---------------------------------------------------------------------------
// QuickResQ — Responder Dashboard demo
// Header/nav is provided globally by App.jsx (Header.jsx + NavBar.jsx).
// Map uses the app's real map stack (Leaflet / Google, same as every other
// page) instead of a stylized SVG.
// ---------------------------------------------------------------------------

const TYPE_META = {
  Fire: { label: "Fire Emergency", icon: Flame, color: "#DC2626", bg: "#FEE2E2" },
  Police: { label: "Police Assistance", icon: ShieldAlert, color: "#2563EB", bg: "#DBEAFE" },
  Medical: { label: "Medical Emergency", icon: Siren, color: "#059669", bg: "#D1FAE5" },
};

const STATUS_META = {
  New: { color: "#B91C1C", bg: "#FEE2E2" },
  "In Progress": { color: "#1D4ED8", bg: "#DBEAFE" },
  Assigned: { color: "#047857", bg: "#D1FAE5" },
};

const PRIORITY_META = {
  High: "#DC2626",
  Medium: "#2563EB",
  Low: "#64748B",
};

// Timeline options shown in the "Update Status" dropdown. Each selection
// appends a timestamped entry to the request's update feed.
const STATUS_STEPS = [
  { key: "left", title: "Left Station", body: "Responder unit has left the station and is en route." },
  { key: "halfway", title: "On The Way — Halfway There", body: "Responder unit is halfway to the emergency location." },
  { key: "nearby", title: "Nearby — Arriving Soon", body: "Responder unit is close to the emergency location." },
  { key: "reached", title: "Reached Location", body: "Responder unit has reached the emergency location." },
];

const REQUESTS = [
  {
    id: "FIR-2025-05-18-1024",
    type: "Fire",
    priority: "High",
    status: "New",
    location: "Al-Bela Society, Block 7",
    area: "Gulshan-e-Iqbal, Karachi",
    time: "07:42 PM",
    date: "18 May 2025",
    reporter: "Ayesha Khan",
    phone: "+92 301 2345678",
    description: "Fire reported in a residential building. People may be trapped inside.",
    unit: "Fire Unit 05",
    vehicle: "KHI-FR-05",
    eta: 6,
    distance: 2.4,
    lat: 24.9204,
    lng: 67.0822,
    updates: [
      { time: "07:42 PM", title: "Emergency reported", body: "Fire reported in residential building at Al-Bela Society." },
    ],
  },
  {
    id: "POL-2025-05-18-0891",
    type: "Police",
    priority: "Medium",
    status: "In Progress",
    location: "Gulshan-e-Iqbal, Block 15",
    area: "Gulshan-e-Iqbal, Karachi",
    time: "07:28 PM",
    date: "18 May 2025",
    reporter: "Bilal Ahmed",
    phone: "+92 312 9876543",
    description: "Disturbance reported near a residential block. Caller requests patrol presence.",
    unit: "Patrol Unit 12",
    vehicle: "KHI-PT-12",
    eta: 9,
    distance: 3.6,
    lat: 24.9155,
    lng: 67.0790,
    updates: [
      { time: "07:28 PM", title: "Emergency reported", body: "Disturbance reported at Gulshan-e-Iqbal Block 15." },
      { time: "07:31 PM", title: "Unit dispatched", body: "Patrol Unit 12 assigned and en route." },
    ],
  },
  {
    id: "MED-2025-05-18-0456",
    type: "Medical",
    priority: "High",
    status: "Assigned",
    location: "Clifton, Block 2",
    area: "Clifton, Karachi",
    time: "07:15 PM",
    date: "18 May 2025",
    reporter: "Sana Farooq",
    phone: "+92 300 1122334",
    description: "Elderly patient experiencing chest pain and difficulty breathing.",
    unit: "Ambulance 03",
    vehicle: "KHI-AMB-03",
    eta: 4,
    distance: 1.8,
    lat: 24.8138,
    lng: 67.0299,
    updates: [
      { time: "07:15 PM", title: "Emergency reported", body: "Chest pain reported at Clifton Block 2." },
      { time: "07:17 PM", title: "Ambulance assigned", body: "Ambulance 03 assigned to the call." },
    ],
  },
  {
    id: "FIR-2025-05-18-0399",
    type: "Fire",
    priority: "High",
    status: "New",
    location: "Nazimabad, Block 4",
    area: "Nazimabad, Karachi",
    time: "06:55 PM",
    date: "18 May 2025",
    reporter: "Imran Ali",
    phone: "+92 332 4455667",
    description: "Small kitchen fire reported, smoke visible from the street.",
    unit: "Fire Unit 02",
    vehicle: "KHI-FR-02",
    eta: 11,
    distance: 4.9,
    lat: 24.9089,
    lng: 67.0378,
    updates: [
      { time: "06:55 PM", title: "Emergency reported", body: "Kitchen fire reported at Nazimabad Block 4." },
    ],
  },
  {
    id: "POL-2025-05-18-0287",
    type: "Police",
    priority: "Medium",
    status: "In Progress",
    location: "Korangi, Sector 31-A",
    area: "Korangi, Karachi",
    time: "06:30 PM",
    date: "18 May 2025",
    reporter: "Zainab Noor",
    phone: "+92 331 7788990",
    description: "Reported break-in attempt at a residence. Homeowner is safe indoors.",
    unit: "Patrol Unit 07",
    vehicle: "KHI-PT-07",
    eta: 8,
    distance: 3.1,
    lat: 24.8480,
    lng: 67.1330,
    updates: [
      { time: "06:30 PM", title: "Emergency reported", body: "Break-in attempt reported at Korangi Sector 31-A." },
    ],
  },
];

const FILTERS = ["All Emergencies", "Fire", "Police", "Medical"];

function formatNow() {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function Badge({ children, color, bg }) {
  return (
    <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{ color, backgroundColor: bg }}>
      {children}
    </span>
  );
}

function RequestCard({ req, onOpen }) {
  const type = TYPE_META[req.type];
  const status = STATUS_META[req.status];
  const Icon = type.icon;
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="flex items-center gap-4 sm:w-64 shrink-0">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: type.color }}>
          <Icon size={22} className="text-white" />
        </div>
        <div className="min-w-0">
          <p className="font-bold text-[#0B1650] leading-tight">{type.label}</p>
          <span className="flex items-center gap-1.5 text-xs font-medium mt-1" style={{ color: PRIORITY_META[req.priority] }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: PRIORITY_META[req.priority] }} />
            {req.priority} Priority
          </span>
        </div>
      </div>

      <div className="flex-1 min-w-0 grid sm:grid-cols-2 gap-3 sm:gap-4">
        <div className="flex items-start gap-2 text-sm">
          <MapPin size={16} className="text-slate-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold text-slate-800 truncate">{req.location}</p>
            <p className="text-slate-500 text-xs">{req.area}</p>
            <p className="flex items-center gap-1 text-slate-400 text-xs mt-1">
              <Clock size={12} /> {req.date}, {req.time}
            </p>
          </div>
        </div>
        <div className="text-sm">
          <p className="text-slate-400 text-xs">Reported by</p>
          <p className="font-semibold text-slate-800">{req.reporter}</p>
          <p className="text-slate-500 text-xs">{req.phone}</p>
        </div>
      </div>

      <div className="flex sm:flex-col items-center sm:items-end gap-3 sm:w-40 shrink-0 justify-between sm:justify-center">
        <Badge color={status.color} bg={status.bg}>{req.status}</Badge>
        <button
          onClick={() => onOpen(req)}
          className="flex items-center gap-1.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors"
        >
          View Details <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

function ListView({ requests, filter, setFilter, onOpen, onRefresh }) {
  return (
    <div className="p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#2563EB]/10 flex items-center justify-center shrink-0 mt-0.5">
            <Siren size={22} className="text-[#2563EB]" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0B1650]">Emergency Requests</h1>
            <p className="text-slate-500 text-sm">Respond quickly. Save lives.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="appearance-none bg-white border border-slate-200 rounded-lg pl-4 pr-9 py-2.5 text-sm font-medium text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            >
              {FILTERS.map((f) => (
                <option key={f} value={f}>{f === "All Emergencies" ? f : TYPE_META[f].label}</option>
              ))}
            </select>
            <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
          <button
            onClick={onRefresh}
            className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 shrink-0"
            aria-label="Refresh"
          >
            <RefreshCw size={16} className="text-slate-500" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {requests.map((r) => (
          <RequestCard key={r.id} req={r} onOpen={onOpen} />
        ))}
      </div>

      {requests.length === 0 && (
        <div className="text-center py-16 text-slate-400 text-sm">No emergencies match this filter.</div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Real map: reuses the app's existing map stack. Leaflet uses the same
// "You Are Here" icon as everywhere else; the emergency location gets an
// identical pin shape in red. Google variant mirrors the pattern used in
// GoogleDeliveryMap.jsx / GoogleDisasterMap.jsx.
// ---------------------------------------------------------------------------

function getEmergencyIcon() {
  return L.divIcon({
    className: "emergency-location-marker",
    html: `
      <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
        <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
          <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z"
                fill="white"/>
          <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z"
                fill="#DC2626"/>
          <circle cx="16" cy="16" r="6" fill="white"/>
        </svg>
        <div style="
          background:#DC2626; color:white; font-size:11px; font-weight:700;
          padding:3px 9px; border-radius:9999px; white-space:nowrap;
          box-shadow: 0 2px 6px rgba(0,0,0,0.25);
        ">Emergency Location</div>
      </div>
    `,
    iconSize: [130, 62],
    iconAnchor: [65, 40],
  });
}

const GOOGLE_USER_PIN_SVG =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#2563EB"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `);

const GOOGLE_EMERGENCY_PIN_SVG =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 5.6 3.05 10.86 6.2 14.86C10.2 34.6 14 38 16 39c2-1 5.8-4.4 8.8-8.14C27.95 26.86 31 21.6 31 16 31 7.716 24.284 1 16 1z" fill="white"/>
      <path d="M16 3.5C9.1 3.5 3.5 9.1 3.5 16c0 4.85 2.7 9.55 5.6 13.2C11.9 32.4 14.5 34.9 16 36c1.5-1.1 4.1-3.6 6.9-6.8 2.9-3.65 5.6-8.35 5.6-13.2 0-6.9-5.6-12.5-12.5-12.5z" fill="#DC2626"/>
      <circle cx="16" cy="16" r="6" fill="white"/>
    </svg>
  `);

function FitToRoute({ userCoords, emergencyPos }) {
  const map = useMap();
  useEffect(() => {
    if (!userCoords) {
      map.setView(emergencyPos, 14);
      return;
    }
    map.fitBounds(L.latLngBounds([userCoords, emergencyPos]), { padding: [50, 50] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userCoords?.[0], userCoords?.[1], emergencyPos[0], emergencyPos[1]]);
  return null;
}

function LeafletResponderMap({ userCoords, emergencyPos, route }) {
  const userIcon = useMemo(() => getUserLocationIcon(), []);
  const emergencyIcon = useMemo(() => getEmergencyIcon(), []);

  return (
    <MapContainer center={emergencyPos} zoom={14} scrollWheelZoom={true} zoomControl={false} style={{ height: "100%", width: "100%" }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />
      <FitToRoute userCoords={userCoords} emergencyPos={emergencyPos} />

      <Marker position={emergencyPos} icon={emergencyIcon} />
      {userCoords && <Marker position={userCoords} icon={userIcon} />}

      {route && route.length >= 2 && (
        <Polyline positions={route} pathOptions={{ color: "#2563EB", weight: 4, opacity: 0.7 }} />
      )}
    </MapContainer>
  );
}

function GoogleResponderMap({ userCoords, emergencyPos, route }) {
  const mapRef = useRef(null);
  const providerKey = useMapProviderKey();
  const onLoad = useCallback((map) => {
    mapRef.current = map;
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google) return;
    if (userCoords) {
      const bounds = new window.google.maps.LatLngBounds();
      bounds.extend({ lat: emergencyPos[0], lng: emergencyPos[1] });
      bounds.extend({ lat: userCoords[0], lng: userCoords[1] });
      map.fitBounds(bounds, 50);
    } else {
      map.setCenter({ lat: emergencyPos[0], lng: emergencyPos[1] });
      map.setZoom(14);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userCoords?.[0], userCoords?.[1], emergencyPos[0], emergencyPos[1]]);

  return (
    <GoogleMap
      key={providerKey}
      onLoad={onLoad}
      center={{ lat: emergencyPos[0], lng: emergencyPos[1] }}
      zoom={14}
      mapContainerStyle={{ width: "100%", height: "100%" }}
      options={{
        zoomControl: true,
        zoomControlOptions: { position: window.google?.maps.ControlPosition.RIGHT_BOTTOM },
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      }}
    >
      <GMarker
        position={{ lat: emergencyPos[0], lng: emergencyPos[1] }}
        icon={{ url: GOOGLE_EMERGENCY_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
      />
      {userCoords && (
        <GMarker
          position={{ lat: userCoords[0], lng: userCoords[1] }}
          icon={{ url: GOOGLE_USER_PIN_SVG, scaledSize: new window.google.maps.Size(32, 40) }}
        />
      )}
      {route && route.length >= 2 && (
        <GPolyline
          path={route.map(([lat, lng]) => ({ lat, lng }))}
          options={{ strokeColor: "#2563EB", strokeWeight: 4, strokeOpacity: 0.7 }}
        />
      )}
    </GoogleMap>
  );
}

function ResponderRouteMap({ request }) {
  const { userCoords } = useBookingStore();
  const provider = useMapProvider();
  const [route, setRoute] = useState(null);
  const emergencyPos = [request.lat, request.lng];

  useEffect(() => {
    setRoute(null);
    if (!userCoords) return;
    let cancelled = false;
    getRoute(userCoords, emergencyPos).then((points) => {
      if (!cancelled) setRoute(points);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.id, userCoords?.[0], userCoords?.[1]]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-[#EAF1FB] h-72 sm:h-[22rem]">
      {provider === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-brand-surface text-brand-subtext text-sm">
          Loading map…
        </div>
      )}
      {provider === "google" && (
        <GoogleResponderMap userCoords={userCoords} emergencyPos={emergencyPos} route={route} />
      )}
      {provider === "leaflet" && (
        <LeafletResponderMap userCoords={userCoords} emergencyPos={emergencyPos} route={route} />
      )}

      <div className="absolute top-3 left-3 z-[500] bg-white/95 backdrop-blur rounded-lg px-3 py-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#0B1650] shadow">
        <Navigation2 size={13} className="text-[#2563EB]" /> Shortest Route
      </div>
      {!userCoords && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-[500] bg-white/95 backdrop-blur text-xs font-medium text-slate-500 px-3 py-1.5 rounded-lg shadow">
          Waiting for your location…
        </div>
      )}
    </div>
  );
}

function DetailView({ req, onBack, onAddUpdate, onStatusChange }) {
  const type = TYPE_META[req.type];
  const Icon = type.icon;
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setStatusMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectStep = (step) => {
    onAddUpdate(req.id, { time: formatNow(), title: step.title, body: step.body });
    if (step.key === "reached") onStatusChange(req.id, "In Progress");
    setStatusMenuOpen(false);
  };

  const handleMarkArrived = () => {
    onAddUpdate(req.id, {
      time: formatNow(),
      title: "Marked as Arrived",
      body: "Responder has confirmed arrival at the emergency location.",
    });
    onStatusChange(req.id, "Assigned");
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B1650] flex items-center gap-3">
            Emergency Details
            <span className="flex items-center gap-1.5 bg-red-600 text-white text-[11px] font-bold px-2.5 py-1 rounded-md">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE
            </span>
          </h1>
          <p className="text-slate-500 text-sm">Respond quickly. Save lives.</p>
        </div>
        <button
          onClick={onBack}
          className="flex items-center gap-2 bg-white border border-slate-200 text-sm font-semibold text-slate-600 px-4 py-2.5 rounded-lg hover:bg-slate-50"
        >
          <ArrowLeft size={15} /> Back to List
        </button>
      </div>

      <div className="grid lg:grid-cols-[340px_1fr] gap-5 items-stretch">
        {/* Left column: Emergency Information — now sized to match the right column */}
        <div className="flex flex-col h-full">
          <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex-1 flex flex-col">
            <p className="flex items-center gap-2 text-sm font-bold text-[#0B1650] mb-5">
              <Siren size={16} className="text-red-600" /> EMERGENCY INFORMATION
            </p>
            <dl className="flex-1 flex flex-col justify-between text-sm">
              <div className="mb-5">
                <dt className="text-slate-400 text-xs mb-1.5">Emergency Type</dt>
                <dd>
                  <span
                    className="inline-flex items-center gap-1.5 font-semibold px-2.5 py-1 rounded-full text-xs"
                    style={{ color: type.color, backgroundColor: type.bg }}
                  >
                    <Icon size={12} /> {type.label}
                  </span>
                </dd>
              </div>
              <div className="mb-5">
                <dt className="text-slate-400 text-xs mb-1.5">Incident ID</dt>
                <dd className="font-semibold text-slate-800">#{req.id}</dd>
              </div>
              <div className="mb-5">
                <dt className="text-slate-400 text-xs mb-1.5">Reported At</dt>
                <dd className="font-semibold text-slate-800">{req.date}, {req.time}</dd>
              </div>
              <div className="mb-5">
                <dt className="text-slate-400 text-xs mb-1.5">Reported By</dt>
                <dd className="font-semibold text-slate-800">{req.reporter}</dd>
              </div>
              <div className="mb-5">
                <dt className="text-slate-400 text-xs mb-1.5">Contact</dt>
                <dd className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Phone size={13} className="text-slate-400" /> {req.phone}
                </dd>
              </div>
              <div className="mb-5">
                <dt className="text-slate-400 text-xs mb-1.5">Location</dt>
                <dd className="font-semibold text-slate-800 flex items-start gap-1.5">
                  <MapPin size={13} className="text-slate-400 mt-0.5 shrink-0" />
                  <span>{req.location}<br /><span className="text-slate-500 font-normal">{req.area}</span></span>
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-xs mb-1.5">Description</dt>
                <dd className="text-slate-700 leading-relaxed">{req.description}</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Right column: map, live timeline, actions */}
        <div className="flex flex-col gap-5">
          <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <p className="flex items-center gap-2 text-sm font-bold text-[#0B1650]">
                <Navigation2 size={15} className="text-[#2563EB]" /> SHORTEST ROUTE
              </p>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-lg text-slate-600">
                  <Clock size={12} /> ETA {req.eta} mins
                </span>
                <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1.5 rounded-lg text-slate-600">
                  <Activity size={12} /> {req.distance} km
                </span>
              </div>
            </div>
            <ResponderRouteMap request={req} />
          </section>

          <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-bold text-[#0B1650]">EMERGENCY UPDATES</p>
            </div>
            <div className="space-y-3">
              {req.updates.map((u, i) => (
                <div key={i} className="flex gap-3 text-sm">
                  <span className="w-2 h-2 rounded-full bg-[#2563EB] mt-1.5 shrink-0" />
                  <div>
                    <p className="text-xs text-slate-400">{u.time}</p>
                    <p className="font-semibold text-slate-800">{u.title}</p>
                    <p className="text-slate-500 text-xs mt-0.5">{u.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button className="flex items-center justify-center gap-2 bg-white border border-slate-200 font-semibold text-slate-700 py-3 rounded-xl hover:bg-slate-50 text-sm">
              <Phone size={16} /> Call Reporter
            </button>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setStatusMenuOpen((prev) => !prev)}
                className="w-full flex items-center justify-center gap-2 bg-[#2563EB] text-white font-semibold py-3 rounded-xl hover:bg-[#1D4ED8] text-sm"
              >
                Update Status <ChevronDown size={14} className={statusMenuOpen ? "rotate-180 transition-transform" : "transition-transform"} />
              </button>

              {statusMenuOpen && (
                <div className="absolute left-0 right-0 bottom-full mb-2 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden z-20">
                  {STATUS_STEPS.map((step) => (
                    <button
                      key={step.key}
                      onClick={() => handleSelectStep(step)}
                      className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors border-b last:border-b-0 border-slate-100"
                    >
                      {step.title}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={handleMarkArrived}
              className="sm:col-span-2 flex items-center justify-center gap-2 bg-red-600 text-white font-semibold py-3 rounded-xl hover:bg-red-700 text-sm"
            >
              <CheckCircle2 size={16} /> Mark as Arrived
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Demo() {
  const [view, setView] = useState("list");
  const [filter, setFilter] = useState("All Emergencies");
  const [selectedId, setSelectedId] = useState(null);
  const [requests, setRequests] = useState(REQUESTS);

  const filtered = useMemo(() => {
    if (filter === "All Emergencies") return requests;
    return requests.filter((r) => r.type === filter);
  }, [requests, filter]);

  const selected = requests.find((r) => r.id === selectedId) || null;

  const openDetail = (req) => {
    setSelectedId(req.id);
    setView("detail");
  };

  const handleStatusChange = (id, status) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  const handleAddUpdate = (id, update) => {
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, updates: [...r.updates, update] } : r))
    );
  };

  return (
    <div className="min-h-screen bg-[#F3F6FC] font-sans">
      {view === "list" ? (
        <ListView requests={filtered} filter={filter} setFilter={setFilter} onOpen={openDetail} onRefresh={() => {}} />
      ) : (
        <DetailView req={selected} onBack={() => setView("list")} onAddUpdate={handleAddUpdate} onStatusChange={handleStatusChange} />
      )}
    </div>
  );
}