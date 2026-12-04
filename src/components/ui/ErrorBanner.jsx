import { AlertTriangle, RotateCw } from 'lucide-react'
import Button from './Button'

// A query error (e.g. a column a recent migration hasn't been applied yet)
// must never look like "no data" — EmptyState's "nothing here yet" message
// is wrong and misleading in that case, so this renders instead of it,
// front and center, until the retry succeeds.
export default function ErrorBanner({ message, onRetry }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3">
      <AlertTriangle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-danger">Couldn't load this page's data</p>
        <p className="text-xs text-text-muted mt-0.5 break-words">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0">
          <RotateCw className="w-4 h-4" />
          Retry
        </Button>
      )}
    </div>
  )
}
