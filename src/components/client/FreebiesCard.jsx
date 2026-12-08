import { Gift } from 'lucide-react'
import { formatFreebie } from '../../lib/constants'

export default function FreebiesCard({ freebies }) {
  if (!freebies || freebies.length === 0) return null

  return (
    <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
      <h2 className="font-heading text-lg font-bold text-text-dark mb-3">Freebies</h2>
      <div className="flex flex-wrap gap-2">
        {freebies.map((item) => (
          <span
            key={item.name}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-client-pill text-client-gold-deep"
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            {formatFreebie(item)}
          </span>
        ))}
      </div>
    </div>
  )
}
