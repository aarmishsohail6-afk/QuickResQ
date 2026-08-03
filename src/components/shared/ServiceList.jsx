import { Phone } from 'lucide-react'
import Card from './Card'
import Button from './Button'

export default function ServiceList({ services, label, selectable = false, selectedIds = [], onToggleSelect }) {
  if (!services.length) {
    return (
      <Card className="text-center text-brand-subtext text-sm py-6">
        No {label} services found nearby.
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {services.map((service, index) => {
        const isSelected = selectedIds.includes(service.id)

        return (
          <Card
            key={service.id}
            className={`flex items-center justify-between gap-3 ${
              isSelected ? 'ring-2 ring-brand-secondary' : ''
            }`}
          >
            <div
              className={`flex items-center gap-3 min-w-0 flex-1 ${selectable ? 'cursor-pointer' : ''}`}
              onClick={selectable ? () => onToggleSelect(service) : undefined}
            >
              {selectable && (
                <div
                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-brand-secondary border-brand-secondary' : 'border-brand-border'
                  }`}
                >
                  {isSelected && <span className="text-white text-xs">✓</span>}
                </div>
              )}

              <div className="w-7 h-7 rounded-full bg-brand-surface border border-brand-border flex items-center justify-center text-xs font-bold text-brand-subtext shrink-0">
                {index + 1}
              </div>

              <div className="min-w-0">
                <p className="font-semibold text-brand-text text-sm truncate">{service.name}</p>
                <p className="text-xs text-brand-subtext">
                  {service.distanceKm} km · ~{service.etaMinutes} min ETA
                </p>
              </div>
            </div>

            <Button
              variant="ghost"
              className="shrink-0 !py-2 !px-3 gap-1.5 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <a href={`tel:${service.phone}`} className="flex items-center gap-1.5">
                <Phone size={14} />
                Call
              </a>
            </Button>
          </Card>
        )
      })}
    </div>
  )
}