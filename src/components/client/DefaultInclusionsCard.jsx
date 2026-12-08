import { Check } from 'lucide-react'
import { DEFAULT_INCLUSIONS } from '../../lib/constants'

export default function DefaultInclusionsCard() {
  return (
    <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
      <h2 className="font-heading text-lg font-bold text-text-dark mb-3">What's Included</h2>
      <ul className="space-y-2 text-sm text-text-dark">
        {DEFAULT_INCLUSIONS.map((item) => (
          <li key={item} className="flex items-center gap-2">
            <Check className="w-4 h-4 text-client-green shrink-0" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}
