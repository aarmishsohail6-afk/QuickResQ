import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronRight, ArrowLeft, Share2, Clock, ShieldCheck, Info, HeartPulse, Stethoscope, BookOpen } from 'lucide-react'
import { firstAidIcons } from '../utils/firstAidIcons'
import { useOfflineFirstAidGuides } from '../utils/useOfflineFirstAidGuides'

// Shared hover treatment for interactive blocks: hand cursor, inner shadow,
// and a blue border on hover — matches the Pharmacy page cards.
const HOVERABLE_BLOCK_CLASS =
  'cursor-pointer transition-all duration-150 hover:border-[#2563EB] hover:shadow-[inset_0_0_0_1px_#2563EB,0_2px_10px_rgba(37,99,235,0.15)]'

export default function FirstAid() {
  const firstAidGuides = useOfflineFirstAidGuides()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get('id')
  const selected = firstAidGuides.find((g) => g.id === selectedId)

  const openGuide = (id) => setSearchParams({ id })
  const backToGrid = () => setSearchParams({})

  // Display-only shortened labels for mobile cards.
  const mobileCardLabel = (title) => {
    if (title === 'Unconsciousness') return 'Faint'
    if (title === 'Severe Bleeding') return 'Bleeding'
    return title
  }

  const hoverBorderProps = (baseColor = '#E5E7EB') => ({
  onMouseEnter: (e) => {
    e.currentTarget.style.borderColor = '#2563EB'
    e.currentTarget.style.boxShadow = 'inset 0 0 0 1px #2563EB, 0 2px 10px rgba(37,99,235,0.15)'
  },
  onMouseLeave: (e) => {
    e.currentTarget.style.borderColor = baseColor
    e.currentTarget.style.boxShadow = ''
  },
})

  if (selected) {
    return <FirstAidDetail guide={selected} onBack={backToGrid} />
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
      {/* Top banner — matches Disaster Mode banner */}
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 shrink-0">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: '#1E2A6E' }}
          >
            <HeartPulse size={24} style={{ color: '#FFFFFF' }} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight" style={{ color: '#1E2A4A' }}>
              FIRST-AID GUIDE
            </h1>
            {/* Mobile: shortened subtext */}
            <p className="text-xs font-semibold leading-tight sm:hidden" style={{ color: '#2563EB' }}>
              Step-by-Step Guidance
            </p>
            {/* Desktop: original subtext */}
            <p className="hidden sm:block text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              Step-By-Step Guidance For Common Emergency Situations
            </p>
          </div>
        </div>

        {/* Desktop-only info blocks */}
        <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <Stethoscope size={20} style={{ color: '#16A34A' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#16A34A' }}>
                {firstAidGuides.length} Guides Available
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Verified First-Aid Steps</p>
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <BookOpen size={20} style={{ color: '#EA580C' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#EA580C' }}>
                Quick Reference
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Tap a card to begin</p>
            </div>
          </div>
        </div>
      </div>

      {/* 4-column balanced grid — cards now use boxShadow like Disaster's checklist/camp cards */}
      <div
        className="bg-white rounded-2xl px-6 py-5"
        style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {firstAidGuides.map((guide) => (
            <button
  key={guide.id}
  onClick={() => openGuide(guide.id)}
  className="text-left bg-white rounded-2xl p-3 sm:p-4 border cursor-pointer transition-all duration-150"
  style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.08)', borderColor: '#E5E7EB' }}
  {...hoverBorderProps()}
>
              <div className="w-full aspect-square mb-2 sm:mb-3 flex items-center justify-center overflow-hidden rounded-xl">
                <img
                  src={firstAidIcons[guide.icon]}
                  alt={guide.title}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Mobile: compact — title + chevron only */}
              <div className="flex sm:hidden items-start justify-between gap-0.5">
                <p className="font-bold text-sm leading-tight" style={{ color: '#1E2A4A' }}>{mobileCardLabel(guide.title)}</p>
                <ChevronRight size={16} className="shrink-0 mt-0.5" style={{ color: '#1E2A4A' }} />
              </div>

              {/* Desktop: original — title, description, chevron */}
              <div className="hidden sm:block">
                <p className="font-bold text-base" style={{ color: '#1E2A4A' }}>{guide.title}</p>
                <p className="text-sm text-brand-subtext mt-1 leading-snug">{guide.description}</p>
                <ChevronRight size={18} className="mt-2 ml-auto" style={{ color: '#1E2A4A' }} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Footer note — shortened */}
      <div
        className="flex items-start gap-2.5 rounded-xl border px-4 py-3"
        style={{ backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }}
      >
        <ShieldCheck size={18} className="shrink-0 mt-0.5" style={{ color: '#B45309' }} />
        <p className="text-sm leading-snug sm:hidden" style={{ color: '#7C4A03' }}>
          For emergencies only — always seek professional medical help.
        </p>
        <p className="hidden sm:block text-sm leading-snug" style={{ color: '#7C4A03' }}>
          This guidance is for emergency situations only. Always seek professional medical help as soon as possible.
        </p>
      </div>
    </div>
  )
}

function FirstAidDetail({ guide, onBack }) {
  const [copied, setCopied] = useState(false)

  const handleShare = async () => {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
    } catch (err) {
      // Fallback for environments without clipboard API access
      const textarea = document.createElement('textarea')
      textarea.value = url
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col gap-5">
      {/* Top banner — same treatment as the grid view, now showing the selected guide */}
      <div
        className="rounded-2xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4"
        style={{ backgroundColor: '#F3F8FF', borderColor: '#DCE7FA' }}
      >
        <div className="flex items-center gap-3 lg:pr-4 min-w-0 flex-1">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            style={{ backgroundColor: '#1E2A6E' }}
            aria-label="Back to First-Aid Guide"
          >
            <ArrowLeft size={20} style={{ color: '#FFFFFF' }} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-extrabold leading-tight truncate" style={{ color: '#1E2A4A' }}>
              {guide.title.toUpperCase()}
            </h1>
            {/* Desktop: original blue description subtext */}
            <p className="hidden sm:block text-xs font-semibold leading-tight" style={{ color: '#2563EB' }}>
              {guide.description}
            </p>
          </div>
        </div>

        {/* Desktop: original golden time / helps improve / share blocks */}
        <div className="hidden sm:flex items-center gap-3 shrink-0 ml-auto">
          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <Clock size={20} style={{ color: '#2563EB' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#2563EB' }}>
                {guide.goldenTime}
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Golden Time</p>
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 bg-white rounded-xl px-4 py-3"
            style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <ShieldCheck size={20} style={{ color: '#16A34A' }} />
            <div>
              <p className="text-sm font-bold leading-tight" style={{ color: '#16A34A' }}>
                {guide.benefit}
              </p>
              <p className="text-xs text-brand-subtext leading-tight">Helps Improve</p>
            </div>
          </div>

          <div className="relative">
            <button
              onClick={handleShare}
              className="flex items-center gap-1.5 text-xs font-medium bg-white rounded-xl px-3 py-3 hover:bg-brand-surface transition-colors cursor-pointer"
              style={{ color: '#1E2A4A', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
            >
              <Share2 size={14} style={{ color: '#1E2A4A' }} />
              Share
            </button>
            {copied && (
              <div
                className="absolute right-0 top-full mt-2 whitespace-nowrap text-xs font-medium text-white rounded-lg px-3 py-1.5 shadow-md z-10"
                style={{ backgroundColor: '#1E2A4A' }}
              >
                Link copied to clipboard!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Guide hero image + title block */}
      <div
        className="bg-white rounded-2xl px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center gap-4"
        style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
      >
        <div
          className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 flex items-center justify-center overflow-hidden rounded-full"
          style={{ backgroundColor: '#DCE6FF' }}
        >
          <img
            src={firstAidIcons[guide.icon]}
            alt={guide.title}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1">
          <h2 className="text-xl font-bold" style={{ color: '#1E2A4A' }}>{guide.title}</h2>
          <p className="text-sm text-brand-subtext mt-1">{guide.description}</p>
        </div>

        {/* Mobile: share button, right-aligned */}
        <div className="relative shrink-0 self-start sm:hidden ml-auto">
          <button
            onClick={handleShare}
            className="flex items-center gap-1.5 text-xs font-medium bg-white rounded-xl px-3 py-3 hover:bg-brand-surface transition-colors cursor-pointer"
            style={{ color: '#1E2A4A', boxShadow: '0 2px 8px rgba(0,0,0,0.12)' }}
          >
            <Share2 size={14} style={{ color: '#1E2A4A' }} />
            Share
          </button>
          {copied && (
            <div
              className="absolute right-0 top-full mt-2 whitespace-nowrap text-xs font-medium text-white rounded-lg px-3 py-1.5 shadow-md z-10"
              style={{ backgroundColor: '#1E2A4A' }}
            >
              Link copied to clipboard!
            </div>
          )}
        </div>
      </div>

      {/* Steps card */}
      <div
        className="bg-white rounded-2xl px-6 py-5"
        style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.13)' }}
      >
        <div className="mb-4">
          <div className="flex items-center gap-2.5 mb-0.5">
            <CheckStepIcon />
            <h2 className="text-base font-extrabold tracking-wide uppercase" style={{ color: '#1E2A4A' }}>
              Step-by-Step First-Aid Guide
            </h2>
          </div>
          <p className="text-xs font-semibold" style={{ color: '#2563EB', paddingLeft: '28px' }}>
            Follow These Steps Carefully And Act Quickly
          </p>
        </div>

        <div className="mb-4" style={{ borderTop: '1px solid #E2E8F0' }} />

        {/* Mobile: vertical timeline */}
        <div className="flex flex-col gap-0 md:hidden">
          {guide.steps.map((step, i) => (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                  style={{ backgroundColor: '#2563EB' }}
                >
                  {i + 1}
                </div>
                {i < guide.steps.length - 1 && (
                  <div className="w-0.5 flex-1 my-1" style={{ minHeight: 24, borderLeft: '2px dashed #F87171' }} />
                )}
              </div>
              <div
                className={`flex-1 mb-3 flex items-center gap-3 rounded-2xl p-4 ${HOVERABLE_BLOCK_CLASS}`}
                style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
              >
                {step.icon && (
                  <div
                    className="w-14 h-14 shrink-0 flex items-center justify-center overflow-hidden rounded-lg"
                    style={{ backgroundColor: '#F3F4F6' }}
                  >
                    <img
                      src={firstAidIcons[step.icon]}
                      alt={step.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm" style={{ color: '#1E2A4A' }}>{step.title}</p>
                  <ul className="text-xs text-brand-subtext mt-1 list-disc pl-4 space-y-0.5">
                    {step.description.split('. ').filter(Boolean).map((sentence, si) => (
                      <li key={si}>{sentence.replace(/\.$/, '')}.</li>
                    ))}
                  </ul>
                </div>
                <span
                  className="shrink-0 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold rounded-lg px-2.5 py-1.5 text-center leading-tight"
                  style={{ backgroundColor: '#FEE2E2', color: '#991B1B' }}
                >
                  <Clock size={12} />
                  {step.time}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop: equal-width grid, all steps fit on one screen */}
        <div
          className="hidden md:grid gap-3 relative"
          style={{ gridTemplateColumns: `repeat(${guide.steps.length}, minmax(0, 1fr))` }}
        >
          <div
            className="absolute top-[18px] left-0 right-0 z-0"
            style={{
              borderTop: '2px dashed #F87171',
              marginLeft: `calc(${100 / guide.steps.length / 2}% )`,
              marginRight: `calc(${100 / guide.steps.length / 2}% )`,
            }}
          />
          {guide.steps.map((step, i) => (
            <div key={i} className="relative flex flex-col items-center z-10">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 mb-2"
                style={{ backgroundColor: '#2563EB' }}
              >
                {i + 1}
              </div>

              <div
                className={`w-full h-full flex flex-col gap-2 rounded-2xl p-4 ${HOVERABLE_BLOCK_CLASS}`}
                style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
              >
                <p className="font-semibold text-sm text-brand-text">{step.title}</p>
                <ul className="text-xs text-brand-subtext list-disc pl-4 space-y-0.5 flex-1">
                  {step.description.split('. ').filter(Boolean).map((sentence, si) => (
                    <li key={si}>{sentence.replace(/\.$/, '')}.</li>
                  ))}
                </ul>
                <span
                  className="self-start flex items-center gap-1 text-[11px] font-semibold rounded-lg px-2 py-1 whitespace-nowrap mt-1"
                  style={{ backgroundColor: '#FEE2E2', color: '#991B1B' }}
                >
                  <Clock size={11} />
                  {step.time}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer note — shortened */}
      <div
        className="flex items-start gap-2.5 rounded-xl border px-4 py-3"
        style={{ backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }}
      >
        <Info size={18} className="shrink-0 mt-0.5" style={{ color: '#B45309' }} />
        <p className="text-sm leading-snug sm:hidden" style={{ color: '#7C4A03' }}>
          For emergencies only — always seek professional medical help.
        </p>
        <p className="hidden sm:block text-sm leading-snug" style={{ color: '#7C4A03' }}>
          This guide is for emergency situations only. It is not a substitute for professional medical care.
          Always seek medical help as soon as possible.
        </p>
      </div>
    </div>
  )
}

function CheckStepIcon() {
  return <ShieldCheck size={20} style={{ color: '#2563EB' }} />
}