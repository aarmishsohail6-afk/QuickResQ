import { useState, useRef, useEffect } from 'react'
import { Search, X, Filter, ChevronRight, Info, MapPin, CheckCircle2, Lightbulb, Pill, TriangleAlert } from 'lucide-react'
import Card from '../components/shared/Card'
import PharmacyProductDetail from './PharmacyProductDetail'

import pharmIcon from '../assets/pharm.png'
import antibioticIcon from '../assets/pharmacy/antibiotic.png'
import antivenomIcon from '../assets/pharmacy/antivenom.png'
import inhalerIcon from '../assets/pharmacy/inhaler.png'
import insulinIcon from '../assets/pharmacy/insulin.png'
import firstaidIcon from '../assets/pharmacy/firstaid.png'
import painkillerIcon from '../assets/pharmacy/painkiller.png'

import { useBookingStore } from '../store/bookingStore'
import { getRankedServices } from '../utils/getRankedServices'

const FILTER_OPTIONS = ['Insulin', 'Antivenom', 'Inhalers', 'First Aid Kit', 'Antibiotics', 'Painkillers']

// Two-color design system used throughout the pharmacy flow
const ORANGE = { bg: '#FDECE0', color: '#B85202', badgeBg: '#FDECE0', badgeColor: '#B85202' }
const NAVY = { bg: '#E7EAF5', color: '#232762', badgeBg: '#E7EAF5', badgeColor: '#232762' }

// Desktop keeps the original fixed pattern: 1:A, 2:B, 3:B, 4:A, 5:A, 6:B
const COLOR_PATTERN = [ORANGE, NAVY, NAVY, ORANGE, ORANGE, NAVY]
// Mobile-only: strictly alternating pattern
const MOBILE_COLOR_PATTERN = [ORANGE, NAVY, ORANGE, NAVY, ORANGE, NAVY]

const EMERGENCY_PRODUCTS = [
  {
    id: 'insulin',
    name: 'Insulin',
    description: 'Fast-acting insulin for managing blood sugar emergencies.',
    useCase: 'Essential for diabetics experiencing dangerously high or low blood sugar levels.',
    iconAsset: insulinIcon,
    badgeLabel: 'Stabilizes & Protects',
  },
  {
    id: 'antivenom',
    name: 'Antivenom',
    description: 'Emergency antivenom for treating venomous bites and stings.',
    useCase: 'Critical for neutralizing venom after snake, spider, or scorpion bites.',
    iconAsset: antivenomIcon,
    badgeLabel: 'Sterile & Safe Use',
  },
  {
    id: 'inhalers',
    name: 'Inhalers',
    description: 'Quick-relief inhalers for asthma and breathing difficulties.',
    useCase: 'Provides fast relief during asthma attacks or sudden breathing difficulty.',
    iconAsset: inhalerIcon,
    badgeLabel: 'Supports & Protects',
  },
 {
  id: 'first-aid',
  name: 'First Aid Kit',
  description:
    'Contains bandages, sterile gauze, antiseptic wipes, and other essentials for treating minor injuries.',
  useCase:
    'Ideal for cuts, burns, scrapes, sprains, and everyday emergencies at home or while traveling.',
  iconAsset: firstaidIcon,
  badgeLabel: 'Treat. Protect. Care.',
},
  {
    id: 'antibiotics',
    name: 'Antibiotics',
    description: 'Broad-spectrum antibiotics for treating bacterial infections.',
    useCase: 'Treats a wide range of bacterial infections before they become severe.',
    iconAsset: antibioticIcon,
    badgeLabel: 'Extinguish. Protect. Save.',
  },
  {
    id: 'painkillers',
    name: 'Painkillers',
    description: 'Fast-acting pain relief for minor to moderate injuries.',
    useCase: 'Provides quick relief from pain caused by minor injuries or trauma.',
    iconAsset: painkillerIcon,
    badgeLabel: 'Cleans & Refreshes',
  },
].map((product, index) => {
  const palette = COLOR_PATTERN[index % COLOR_PATTERN.length]
  return { ...product, ...palette }
})

const MOBILE_BADGE_LABELS = {
  insulin: 'Stabilizes',
  antivenom: 'Safe use',
  inhalers: 'Supports',
  'first-aid': 'Protect',
  antibiotics: 'Extinguish',
  painkillers: 'Refreshes',
}

// Mobile-only variant: alternating color pattern + shortened badge labels.
// Desktop continues to use EMERGENCY_PRODUCTS above, unchanged.
const EMERGENCY_PRODUCTS_MOBILE = EMERGENCY_PRODUCTS.map((product, index) => {
  const palette = MOBILE_COLOR_PATTERN[index % MOBILE_COLOR_PATTERN.length]
  return {
    ...product,
    ...palette,
    badgeLabel: MOBILE_BADGE_LABELS[product.id] ?? product.badgeLabel,
  }
})

// Fallback display info if a pharmacy record doesn't already carry these fields
const PHARMACY_INFO = {
  'pharmacy-1': { address: 'Main Rashid Minhas Road, Gulberg, Karachi', closes: '11:00 PM', open: true },
  'pharmacy-2': { address: 'Karimabad Main Market, Karachi', closes: '10:30 PM', open: true },
  'pharmacy-3': { address: 'Federal B Area Block 3, Karachi', closes: '12:00 AM', open: true },
  'pharmacy-4': { address: 'Block 7, Gulberg, Karachi', closes: '11:30 PM', open: true },
  'pharmacy-5': { address: 'North Nazimabad, Block C, Karachi', closes: '10:00 PM', open: true },
}

const PRICE_BASE = {
  insulin: 850,
  antivenom: 3200,
  inhalers: 450,
'first aid kit': 350,  antibiotics: 300,
  painkillers: 150,
}
const PRICE_OFFSETS = [0, 20, 45, 60, 25]

const COLOR_BLOCKS = ['#FBE2E2', '#E7EEFC', '#E4F3EA', '#FBEEDD', '#F3E8FF']

const HOVERABLE_BLOCK_CLASS =
  'cursor-pointer transition-all duration-150 hover:border-[#2563EB] hover:shadow-[inset_0_0_0_1px_#2563EB,0_2px_10px_rgba(37,99,235,0.15)]'

function normalize(str) {
  return str.trim().toLowerCase()
}

// Base price is keyed by the *actual stock item name* so it stays identical
// no matter which screen (search results, recommended products) resolved it.
// The offset is keyed by the *matched pharmacy's* rank so the same
// item+pharmacy pair always produces the same number.
function getPriceFor(itemName, pharmacyRank) {
  const base = PRICE_BASE[normalize(itemName)] ?? 300
  return base + (PRICE_OFFSETS[pharmacyRank % PRICE_OFFSETS.length] || 0)
}

function titleCase(str) {
  return str.replace(/\b\w/g, (c) => c.toUpperCase())
}

// Matches a raw pharmacy stock item name (e.g. "Inhaler") back to its
// corresponding Emergency Product entry (e.g. "Inhalers") so that search
// results can reuse the exact same icon + colors as the recommended
// products grid.
function findEmergencyProductForItem(itemName) {
  const term = normalize(itemName)
  return EMERGENCY_PRODUCTS.find((product) => {
    const productTerm = normalize(product.name)
    return productTerm.includes(term) || term.includes(productTerm)
  })
}

// Resolves a product/search term to a pharmacy + item name + rank in one
// place, so both entry points (search results and recommended products)
// always agree on which pharmacy — and therefore which price — is shown.
function resolvePharmacyForTerm(rankedPharmacies, term) {
  const nearestIndex = rankedPharmacies.findIndex((pharmacy) =>
    (pharmacy.stock || []).some((item) => normalize(item).includes(term))
  )
  const hasMatch = nearestIndex !== -1
  const pharmacy = hasMatch ? rankedPharmacies[nearestIndex] : rankedPharmacies[0]
  const matchedItem = hasMatch
    ? (pharmacy.stock || []).find((item) => normalize(item).includes(term))
    : null
  return { pharmacy, rank: hasMatch ? nearestIndex : 0, matchedItem, hasMatch }
}

export default function Pharmacy() {
  const { userCoords } = useBookingStore()
  const [query, setQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [selectedFilters, setSelectedFilters] = useState([])
  const filterRef = useRef(null)
  const [selectedItem, setSelectedItem] = useState(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setShowFilters(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const toggleFilter = (option) => {
    setSelectedFilters((prev) =>
      prev.includes(option) ? prev.filter((f) => f !== option) : [...prev, option]
    )
  }
  const HOVERABLE_BLOCK_CLASS =
  'cursor-pointer transition-all duration-150 hover:border-[#2563EB] hover:shadow-[inset_0_0_0_1px_#2563EB,0_2px_10px_rgba(37,99,235,0.15)]'

  const searchTerms = [
    ...(query.trim() ? [normalize(query)] : []),
    ...selectedFilters.map(normalize),
  ]
  const isSearching = searchTerms.length > 0

  const rankedPharmacies = userCoords ? getRankedServices(userCoords, 'pharmacy') : []

  const results = rankedPharmacies
    .map((pharmacy) => {
      const matchedItems = (pharmacy.stock || []).filter((item) =>
        searchTerms.some((term) => normalize(item).includes(term))
      )
      return { ...pharmacy, matchedItems }
    })
    .filter((pharmacy) => !isSearching || pharmacy.matchedItems.length > 0)

  const buildPharmacyPayload = (pharmacy) => {
    const info = PHARMACY_INFO[pharmacy.id] || {}
    return {
      id: pharmacy.id,
      name: pharmacy.name,
      open: pharmacy.open ?? info.open ?? true,
      closes: pharmacy.closes || info.closes,
      address: pharmacy.address || info.address || 'Address unavailable',
      lat: pharmacy.lat,
      lng: pharmacy.lng,
    }
  }

  const handleViewDetails = (pharmacy, itemName, price, index) => {
    const matchedProduct = findEmergencyProductForItem(itemName)

    setSelectedItem({
      pharmacy: buildPharmacyPayload(pharmacy),
      product: {
        name: titleCase(itemName),
        inStock: true,
        price,
        maxPerOrder: 10,
        colorBlock: matchedProduct?.bg || COLOR_BLOCKS[index % COLOR_BLOCKS.length],
        iconAsset: matchedProduct?.iconAsset,
        iconBg: matchedProduct?.bg,
        iconColor: matchedProduct?.color,
        useCase: matchedProduct?.useCase || `Essential for treating emergencies that require ${itemName.toLowerCase()}.`,
        description: matchedProduct?.description || `${titleCase(itemName)} sourced from ${pharmacy.name}, available for quick pickup or delivery.`,
      },
    })
  }

  const handleViewProduct = (product) => {
    const term = normalize(product.name)
    const { pharmacy } = resolvePharmacyForTerm(rankedPharmacies, term)
    if (!pharmacy) return // no pharmacies available yet (e.g. location not resolved)

    // Always show the product's own base price here (e.g. Insulin -> Rs 850,
    // Inhalers -> Rs 450, Painkillers -> Rs 150), regardless of which
    // pharmacy happens to stock it — the per-pharmacy offset is only used
    // on the search-results cards, not on this recommended-products entry.
    const price = PRICE_BASE[term] ?? 300

    setSelectedItem({
      pharmacy: buildPharmacyPayload(pharmacy),
      product: {
        name: product.name,
        inStock: true,
        price,
        maxPerOrder: 10,
        colorBlock: product.bg,
        iconAsset: product.iconAsset,
        iconBg: product.bg,
        iconColor: product.color,
        useCase: product.useCase,
        description: product.description,
      },
    })
  }

  if (selectedItem) {
    return (
      <PharmacyProductDetail
        pharmacy={selectedItem.pharmacy}
        product={selectedItem.product}
        onBack={() => setSelectedItem(null)}
        onBuyNow={({ pharmacy, product, quantity }) => {
          console.log('Buying', quantity, product.name, 'from', pharmacy.name)
        }}
      />
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
      {/* Top banner — same structure/colors as Disaster Mode banner */}
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: '#1E2A6E' }}
          >
            <Pill size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              PHARMACY
            </h1>
            {/* Mobile: shortened subtext, cut off at "Medicines" */}
            <p className="sm:hidden text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Find Essential Medicines
            </p>
            {/* Desktop: original full subtext */}
            <p className="hidden sm:block text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Find Essential Medicines &amp; Emergency Supplies Near You
            </p>
          </div>
        </div>

        {/* Desktop-only: Verified Pharmacies / Delivery Ready info blocks */}
        <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <CheckCircle2 size={20} style={{ color: '#16A34A' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#16A34A' }}>
                {userCoords ? `${rankedPharmacies.length} Nearby` : 'Locating…'}
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Verified Pharmacies</p>
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <MapPin size={20} style={{ color: '#EA580C' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#EA580C' }}>
                Delivery Ready
              </p>
              <p className="text-xs text-brand-subtext leading-tight">20–30 min avg</p>
            </div>
          </div>
        </div>
      </div>

      {/* Search + filters card — same white/shadow card language as Disaster's summary card */}
      <div
        className="bg-white rounded-2xl border-2 px-5 py-4 flex items-center gap-3"
        style={{ borderColor: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
      >
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-subtext"
          />
          {/* Mobile: bigger search field, shorter grey placeholder */}
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Medicines"
            className="sm:hidden w-full rounded-xl border border-brand-border bg-white py-4 pl-10 pr-10 text-sm text-brand-subtext outline-none transition-colors"
            style={{ borderColor: query ? '#2563EB' : undefined }}
            onFocus={(e) => (e.target.style.borderColor = '#2563EB')}
            onBlur={(e) => (e.target.style.borderColor = query ? '#2563EB' : '')}
          />
          {/* Desktop: original search field */}
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search medicines, products or symptoms..."
            className="hidden sm:block w-full rounded-xl border border-brand-border bg-white py-3 pl-10 pr-10 text-sm outline-none transition-colors"
            style={{ borderColor: query ? '#2563EB' : undefined }}
            onFocus={(e) => (e.target.style.borderColor = '#2563EB')}
            onBlur={(e) => (e.target.style.borderColor = query ? '#2563EB' : '')}
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-subtext hover:text-brand-text cursor-pointer"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="relative" ref={filterRef}>
          {/* Mobile: icon-only filter button */}
          <button
            onClick={() => setShowFilters((prev) => !prev)}
            className="sm:hidden relative flex items-center justify-center rounded-xl border bg-white w-12 h-12 shrink-0 transition-all cursor-pointer"
            style={{
              borderColor: showFilters || selectedFilters.length > 0 ? '#2563EB' : '#E5E7EB',
              color: selectedFilters.length > 0 ? '#2563EB' : '#1E2A4A',
              boxShadow: showFilters ? '0 4px 10px rgba(0,0,0,0.08)' : 'none',
            }}
            aria-label="Filters"
          >
            <Filter size={18} />
            {selectedFilters.length > 0 && (
              <span
                className="absolute -top-1.5 -right-1.5 text-[10px] font-semibold rounded-full w-4 h-4 flex items-center justify-center leading-none"
                style={{ backgroundColor: '#DBEAFE', color: '#1D4ED8' }}
              >
                {selectedFilters.length}
              </span>
            )}
          </button>

          {/* Desktop: original full filter button with label */}
          <button
            onClick={() => setShowFilters((prev) => !prev)}
            className="hidden sm:flex items-center gap-2 rounded-xl border bg-white py-3 px-4 text-sm font-medium shrink-0 transition-all cursor-pointer"
            style={{
              borderColor: showFilters || selectedFilters.length > 0 ? '#2563EB' : '#E5E7EB',
              color: selectedFilters.length > 0 ? '#2563EB' : '#1E2A4A',
              boxShadow: showFilters ? '0 4px 10px rgba(0,0,0,0.08)' : 'none',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.boxShadow = '0 4px 10px rgba(0,0,0,0.08)')}
            onMouseLeave={(e) => {
              if (!showFilters) e.currentTarget.style.boxShadow = 'none'
            }}
          >
            <Filter size={16} />
            Filters
            {selectedFilters.length > 0 && (
              <span
                className="text-[11px] font-semibold rounded-full px-1.5 py-0.5 leading-none"
                style={{ backgroundColor: '#DBEAFE', color: '#1D4ED8' }}
              >
                {selectedFilters.length}
              </span>
            )}
          </button>

          {showFilters && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-brand-border rounded-xl shadow-lg p-4 z-20">
              <p className="text-xs font-semibold text-brand-subtext uppercase tracking-wide mb-3">
                Filter by medicine
              </p>
              <div className="flex flex-wrap gap-2">
                {FILTER_OPTIONS.map((option) => {
                  const active = selectedFilters.includes(option)
                  return (
                    <button
                      key={option}
                      onClick={() => toggleFilter(option)}
                      className="text-xs font-medium px-3 py-1.5 rounded-full border transition-colors cursor-pointer"
                      style={
                        active
                          ? { backgroundColor: '#2563EB', borderColor: '#2563EB', color: '#FFFFFF' }
                          : { backgroundColor: '#F9FAFB', borderColor: '#E5E7EB', color: '#1E2A4A' }
                      }
                    >
                      {option}
                    </button>
                  )
                })}
              </div>
              {selectedFilters.length > 0 && (
                <button
                  onClick={() => setSelectedFilters([])}
                  className="text-xs font-medium mt-3 cursor-pointer"
                  style={{ color: '#2563EB' }}
                >
                  Clear all
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {isSearching && (
        <div className="flex flex-col gap-4">
          {/* Section card header — mirrors Disaster's "Emergency Survival Checklist" header block */}
          <div
            className="bg-white rounded-2xl px-6 py-5"
            style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
          >
            <div className="mb-4">
              <div className="flex items-center gap-2.5 mb-0.5">
                <Search size={20} style={{ color: '#2563EB' }} />
                <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
                  Nearest Pharmacies {query.trim() && <>with "{query.trim()}"</>}
                </h2>
              </div>
              <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
                {results.length} result{results.length !== 1 ? 's' : ''} found
              </p>
            </div>

            <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

            {!userCoords ? (
              <div className="text-center text-brand-subtext text-sm py-6 bg-[#F9FAFB] rounded-xl border" style={{ borderColor: '#CBD5E1' }}>
                Waiting for your location to rank nearby pharmacies…
              </div>
            ) : results.length === 0 ? (
              <div className="text-center text-brand-subtext text-sm py-6 bg-[#F9FAFB] rounded-xl border" style={{ borderColor: '#CBD5E1' }}>
                No pharmacies found stocking this item nearby.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.map((pharmacy, index) => {
                  const primaryItem = pharmacy.matchedItems[0] || pharmacy.stock?.[0] || ''
                  const price = getPriceFor(primaryItem, index)
                  const info = PHARMACY_INFO[pharmacy.id] || {}

                  return (
                    <div
                      key={pharmacy.id}
                      onClick={() => handleViewDetails(pharmacy, primaryItem, price, index)}
                      className={`bg-white rounded-2xl border p-3 sm:p-4 flex flex-col gap-2 sm:gap-3 ${HOVERABLE_BLOCK_CLASS}`}
                      style={{ borderColor: '#E5E7EB' }}
                    >
                      <div>
                        <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>
                          {pharmacy.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span
                            className="text-[11px] font-bold rounded-full px-2 py-0.5"
                            style={{
                              backgroundColor: (pharmacy.open ?? info.open) ? '#DCFCE7' : '#FEE2E2',
                              color: (pharmacy.open ?? info.open) ? '#16A34A' : '#991B1B',
                            }}
                          >
                            {(pharmacy.open ?? info.open) ? 'Open Now' : 'Closed'}
                          </span>
                          {(pharmacy.closes || info.closes) && (
                            <span className="text-xs text-brand-subtext">· Closes {pharmacy.closes || info.closes}</span>
                          )}
                        </div>
                        <p className="text-xs text-brand-subtext mt-1.5 flex items-start gap-1">
                          <MapPin size={13} className="shrink-0 mt-0.5" />
                          {pharmacy.address || info.address || 'Address unavailable'}
                        </p>
                        {/* "[item] Available" line — hidden on mobile */}
                        <p className="hidden sm:flex text-xs font-medium mt-2 items-center gap-1" style={{ color: '#16A34A' }}>
                          <CheckCircle2 size={13} />
                          {titleCase(primaryItem)} Available
                        </p>
                      </div>

                      {/* Desktop: original row with price + distance + full button */}
                      <div className="hidden sm:flex items-center justify-between pt-2 border-t" style={{ borderColor: '#F1F5F9' }}>
                        <span className="text-sm font-bold" style={{ color: '#B91C1C' }}>
                          Rs {price}
                        </span>
                        <span className="text-xs font-bold text-brand-subtext flex items-center gap-1">
                          <MapPin size={12} />
                          {pharmacy.distanceKm} km away
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleViewDetails(pharmacy, primaryItem, price, index)
                          }}
                          className="flex items-center gap-1 text-xs font-semibold text-white rounded-lg px-3 py-2 cursor-pointer transition-shadow duration-150 hover:shadow-md"
                          style={{ backgroundColor: '#2563EB' }}
                        >
                          View Details
                          <ChevronRight size={14} />
                        </button>
                      </div>

                      {/* Mobile: no price, distance shifted left, slimmer button */}
                      <div className="flex sm:hidden items-center justify-between pt-2 border-t" style={{ borderColor: '#F1F5F9' }}>
                        <span className="text-xs font-bold text-brand-subtext flex items-center gap-1">
                          <MapPin size={12} />
                          {pharmacy.distanceKm} km away
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleViewDetails(pharmacy, primaryItem, price, index)
                          }}
                          className="flex items-center gap-1 text-xs font-semibold text-white rounded-lg px-2.5 py-1.5 cursor-pointer transition-shadow duration-150 hover:shadow-md"
                          style={{ backgroundColor: '#2563EB' }}
                        >
                          View Details
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div
            className="flex items-start gap-3 rounded-2xl border px-4 py-3"
            style={{ backgroundColor: '#EFF4FF', borderColor: '#D9E4FF' }}
          >
            <Lightbulb size={18} style={{ color: '#1F5EFF' }} className="shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-brand-text">Can't find what you're looking for?</p>
              <p className="text-xs text-brand-subtext mt-0.5">
                Try adjusting your search or check nearby areas.
              </p>
            </div>
          </div>
        </div>
      )}

      {!isSearching && (
        <>
          {/* Recommended products — same white card + icon/uppercase header language as Disaster's checklist */}
          <div
            className="bg-white rounded-2xl px-6 py-5"
            style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
          >
            <div className="mb-4">
              <div className="flex items-center gap-2.5 mb-0.5">
                <Pill size={20} style={{ color: '#2563EB' }} />
                <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
                  Recommended Emergency Products
                </h2>
              </div>
              <p className="hidden sm:block text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
                Trusted Products For Immediate Care &amp; Safety In Critical Situations
              </p>
            </div>

            <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {EMERGENCY_PRODUCTS_MOBILE.map((product) => (
                <Card
                  key={product.id}
                  onClick={() => handleViewProduct(product)}
                  className={`sm:hidden flex items-center gap-3 p-3 border ${HOVERABLE_BLOCK_CLASS}`}
                  style={{ borderColor: '#E5E7EB' }}
                >
                  {/* Mobile: bigger icon, no description — name, badge, chevron bottom-right */}
                  <div
                    className="w-24 h-24 shrink-0 rounded-xl flex items-center justify-center overflow-hidden"
                    style={{ backgroundColor: product.bg }}
                  >
                    <img src={product.iconAsset} alt={product.name} className="w-20 h-20 object-contain" />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                    <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>
                      {product.name}
                    </p>
                    <div className="flex items-end justify-between gap-2 mt-1">
                      <span
                        className="inline-flex text-[11px] font-semibold rounded-full px-2 py-1"
                        style={{ backgroundColor: product.badgeBg, color: product.badgeColor }}
                      >
                        {product.badgeLabel}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleViewProduct(product)
                        }}
                        className="w-8 h-8 shrink-0 rounded-full border flex items-center justify-center cursor-pointer transition-shadow duration-150 hover:shadow-md"
                        style={{ borderColor: product.color, color: product.color }}
                        aria-label={`View ${product.name}`}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
              {EMERGENCY_PRODUCTS.map((product) => (
                <Card
                  key={`${product.id}-desktop`}
                  onClick={() => handleViewProduct(product)}
                  className={`hidden sm:flex items-center gap-4 p-3 border ${HOVERABLE_BLOCK_CLASS}`}
                  style={{ borderColor: '#E5E7EB' }}
                >
                  {/* Desktop: original layout, unchanged */}
                  <div
                    className="w-36 h-36 md:w-40 md:h-40 shrink-0 rounded-xl flex items-center justify-center overflow-hidden"
                    style={{ backgroundColor: product.bg }}
                  >
                    <img src={product.iconAsset} alt={product.name}   className="w-32 h-32 md:w-36 md:h-36 object-contain"
   />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm" style={{ color: '#1E2A4A' }}>
                      {product.name}
                    </p>
                    <p className="text-xs text-brand-subtext mt-1 leading-snug">{product.description}</p>
                    <span
                      className="inline-flex text-[11px] font-semibold rounded-full px-2 py-1 mt-2"
                      style={{ backgroundColor: product.badgeBg, color: product.badgeColor }}
                    >
                      {product.badgeLabel}
                    </span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleViewProduct(product)
                    }}
                    className="w-8 h-8 shrink-0 rounded-full border flex items-center justify-center cursor-pointer transition-shadow duration-150 hover:shadow-md"
                    style={{ borderColor: product.color, color: product.color }}
                    aria-label={`View ${product.name}`}
                  >
                    <ChevronRight size={16} />
                  </button>
                </Card>
              ))}
            </div>
          </div>

          {/* Footer note — shortened to fit max 2 lines on mobile, original on desktop */}
          <div
            className="flex items-start gap-2.5 rounded-xl border px-4 py-3"
            style={{ backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }}
          >
            <TriangleAlert size={18} className="shrink-0 mt-0.5" style={{ color: '#B45309' }} />
            <p className="sm:hidden text-sm leading-snug" style={{ color: '#7C4A03' }}>
              Use products as directed.
            </p>
            <p className="hidden sm:block text-sm leading-snug" style={{ color: '#7C4A03' }}>
              Always read the instructions and use products as directed. In case of a serious emergency,
              seek professional medical help immediately.
            </p>
          </div>
        </>
      )}
    </div>
  )
}