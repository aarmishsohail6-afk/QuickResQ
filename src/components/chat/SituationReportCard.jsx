import { AlertCircle, CheckCircle, Info } from 'lucide-react'
import Card from '../shared/Card'
import Button from '../shared/Button'

const severityStyles = {
  Critical: { color: 'text-brand-danger', bg: 'bg-red-50', border: 'border-brand-danger', icon: AlertCircle },
  Moderate: { color: 'text-brand-warning', bg: 'bg-amber-50', border: 'border-brand-warning', icon: Info },
  Low: { color: 'text-brand-success', bg: 'bg-green-50', border: 'border-brand-success', icon: CheckCircle },
}

const serviceLabels = {
  fire: 'Fire',
  police: 'Police',
  hospital: 'Ambulance',
}

export default function SituationReportCard({ report, onBookRecommended }) {
  const style = severityStyles[report.severity] || severityStyles.Moderate
  const SeverityIcon = style.icon

  return (
    <div className="flex flex-col gap-3">
      {/* Severity + recommendation card */}
      <Card className={`${style.bg} ${style.border} border-2`}>
        <div className="flex items-center gap-2 mb-3">
          <SeverityIcon size={20} className={style.color} />
          <span className={`font-bold text-sm ${style.color}`}>{report.severity} severity</span>
        </div>

        <p className="text-xs text-brand-subtext mb-1">Recommended services</p>
        <div className="flex gap-2 mb-4 flex-wrap">
          {report.recommendedServices.map((s) => (
            <span
              key={s}
              className="text-xs font-semibold bg-white border border-brand-border rounded-full px-3 py-1 text-brand-text"
            >
              {serviceLabels[s] || s}
            </span>
          ))}
        </div>

        <Button variant="danger" className="w-full justify-center" onClick={() => onBookRecommended(report)}>
          Book Recommended Services
        </Button>
      </Card>

      {/* Sent to Responder — structured situation report */}
      <Card>
        <p className="text-xs font-semibold text-brand-subtext uppercase tracking-wide mb-3">
          Sent to Responder
        </p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <dt className="text-brand-subtext">Situation</dt>
          <dd className="text-brand-text font-medium">{report.situationType}</dd>

          <dt className="text-brand-subtext">Consciousness</dt>
          <dd className="text-brand-text font-medium capitalize">{report.consciousness}</dd>

          <dt className="text-brand-subtext">Breathing</dt>
          <dd className="text-brand-text font-medium capitalize">{report.breathing}</dd>

          <dt className="text-brand-subtext">Bleeding</dt>
          <dd className="text-brand-text font-medium capitalize">{report.bleeding}</dd>

          <dt className="text-brand-subtext">Location</dt>
          <dd className="text-brand-text font-medium">{report.location}</dd>

          <dt className="text-brand-subtext">People affected</dt>
          <dd className="text-brand-text font-medium">{report.peopleAffected}</dd>
        </dl>
      </Card>
    </div>
  )
}