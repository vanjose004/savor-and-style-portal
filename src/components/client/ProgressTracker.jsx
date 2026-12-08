import { Check } from 'lucide-react'
import { nowInManila } from '../../config/season'
import { cn, getPaymentProgress } from '../../lib/utils'

function computeSteps(booking) {
  const { paid, remaining } = getPaymentProgress(booking.total_amount, booking.balance)
  const confirmed = Boolean(booking.contract_signed) || ['confirmed', 'completed'].includes(booking.status)
  const downpaymentReceived = paid > 0
  const fullyPaid = Number(booking.total_amount) > 0 && remaining <= 0
  const eventCompleted =
    booking.status === 'completed' ||
    (Boolean(booking.event_date) && new Date(`${booking.event_date}T23:59:59`) < nowInManila())

  return [
    { label: 'Booking confirmed', done: confirmed },
    { label: 'Downpayment received', done: downpaymentReceived },
    { label: 'Fully paid', done: fullyPaid },
    { label: 'Event completed', done: eventCompleted },
  ]
}

// All 4 steps are derived from real booking/payment data — nothing here is
// a fixed/assumed sequence, each step is independently computed.
export default function ProgressTracker({ booking }) {
  const steps = computeSteps(booking)

  return (
    <div className="rounded-xl bg-client-card border border-client-line p-4 sm:p-5">
      <div className="flex items-start">
        {steps.map((step, i) => (
          <div key={step.label} className="flex items-center flex-1 last:flex-none last:w-auto">
            <div className="flex flex-col items-center text-center gap-1 w-16 sm:w-20">
              <span
                className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0',
                  step.done ? 'bg-client-green text-white' : 'bg-client-tile text-text-muted border border-client-line'
                )}
              >
                {step.done ? <Check className="w-4 h-4" /> : i + 1}
              </span>
              <span
                className={cn('text-[11px] leading-tight', step.done ? 'text-text-dark font-medium' : 'text-text-muted')}
              >
                {step.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={cn('flex-1 h-0.5 mx-1 mt-3.5', step.done ? 'bg-client-green' : 'bg-client-line')} />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
