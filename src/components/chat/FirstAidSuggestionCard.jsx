import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import Card from '../shared/Card'
import { firstAidIcons } from '../../utils/firstAidIcons'

export default function FirstAidSuggestionCard({ guide }) {
  return (
    <Link to={`/firstaid?id=${guide.id}`}>
      <Card className="flex items-center gap-3 hover:bg-brand-surface transition-colors cursor-pointer">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: '#F1F5F9' }}
        >
          <img src={firstAidIcons[guide.icon]} alt={guide.title} className="w-8 h-8 object-contain" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-brand-subtext uppercase tracking-wide">Relevant First-Aid Guide</p>
          <p className="text-sm font-bold text-brand-text truncate">{guide.title}</p>
        </div>
        <ChevronRight size={18} className="text-brand-secondary shrink-0" />
      </Card>
    </Link>
  )
}