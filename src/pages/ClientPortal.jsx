import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Sparkles, Plus, MessageSquarePlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Spinner from '../components/ui/Spinner'
import Logo from '../components/ui/Logo'
import { BUSINESS } from '../lib/constants'
import { isSeasonActive, SEASON_GREETINGS } from '../config/season'
import Garland from '../components/season/Garland'
import Snow from '../components/season/Snow'
import Star from '../components/season/Star'
import {
  DEMO_BOOKING_CODE,
  DEMO_BOOKING,
  DEMO_PACKAGE_NAME,
  DEMO_MENU_ITEMS,
  DEMO_PAID,
  DEMO_BALANCE,
  DEMO_TOTAL_AMOUNT,
} from '../lib/demoBooking'
import EventSummaryCard from '../components/client/EventSummaryCard'
import ProgressTracker from '../components/client/ProgressTracker'
import DefaultInclusionsCard from '../components/client/DefaultInclusionsCard'
import KidsMenuCard from '../components/client/KidsMenuCard'
import FreebiesCard from '../components/client/FreebiesCard'
import PaymentStatusCard from '../components/client/PaymentStatusCard'
import ClientMenuCard from '../components/client/ClientMenuCard'
import ClientUpdatesCard from '../components/client/ClientUpdatesCard'
import ChangeRequestCard from '../components/client/ChangeRequestCard'
import DocumentsCard from '../components/client/DocumentsCard'
import DemoMenuCard from '../components/client/DemoMenuCard'
import DemoPaymentCard from '../components/client/DemoPaymentCard'
import DemoDocumentsCard from '../components/client/DemoDocumentsCard'

function scrollToId(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function ClientPortal() {
  const { access_token: accessToken } = useParams()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const isDemo = accessToken?.trim().toUpperCase() === DEMO_BOOKING_CODE
  const seasonOn = isSeasonActive()

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)

      if (isDemo) {
        setBooking(DEMO_BOOKING)
        setLoading(false)
        return
      }

      const { data, error } = await supabase.rpc('get_booking_by_token', { p_access_token: accessToken })
      if (cancelled) return
      if (error || !data || data.length === 0) {
        setNotFound(true)
      } else {
        setBooking(data[0])
      }
      setLoading(false)
    }

    load()

    return () => {
      cancelled = true
    }
  }, [accessToken, isDemo])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-client-cream">
        <Spinner className="w-8 h-8" />
      </div>
    )
  }

  if (notFound || !booking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-client-cream px-4 text-center">
        <Logo className="w-12 h-12 text-client-maroon mb-3" />
        <h1 className="text-xl font-bold text-client-maroon mb-1">Booking Not Found</h1>
        <p className="text-sm text-text-muted">
          This link may be invalid or expired. Please contact us at {BUSINESS.phone}.
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-client-cream pb-24 sm:pb-6">
      {isDemo && (
        <div className="bg-warning/15 text-warning border-b border-warning/30 px-4 py-2.5 text-center text-sm font-semibold flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4" />
          DEMO MODE — sample data for preview only, no real booking exists
        </div>
      )}

      <header className="relative bg-client-maroon text-white overflow-hidden">
        <Snow />
        <div className="h-6 relative flex items-center justify-center bg-client-maroon-deep">
          <Garland />
        </div>
        <div className="relative max-w-[880px] mx-auto px-4 pt-5 pb-10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-xs font-bold tracking-wide">
                S&amp;S
              </span>
              <span className="font-heading font-semibold text-sm text-white/90">{BUSINESS.name}</span>
            </div>
            {seasonOn && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-white/15">
                <Star color="#E8C98A" size={12} />
                {SEASON_GREETINGS.clientPill}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold mt-4">Hello {booking.client_first_name}, here are your event details</h1>
          <div className="flex items-center gap-2 mt-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-white/15">
              {booking.booking_code}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-white/15 capitalize">
              {booking.status}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-[880px] mx-auto px-4 -mt-6 space-y-5">
        <EventSummaryCard booking={booking} />
        <ProgressTracker booking={booking} />

        {isDemo ? (
          <DemoPaymentCard totalAmount={DEMO_TOTAL_AMOUNT} paid={DEMO_PAID} balance={DEMO_BALANCE} />
        ) : (
          <PaymentStatusCard accessToken={accessToken} booking={booking} />
        )}

        <div id="menu">
          {isDemo ? (
            <DemoMenuCard packageName={DEMO_PACKAGE_NAME} pax={booking.pax} items={DEMO_MENU_ITEMS} />
          ) : (
            <ClientMenuCard accessToken={accessToken} menuConfirmed={booking.menu_confirmed} />
          )}
        </div>
        <KidsMenuCard booking={booking} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <DefaultInclusionsCard />
          <FreebiesCard freebies={booking.freebies} />
        </div>

        {!isDemo && (
          <>
            <ClientUpdatesCard accessToken={accessToken} />
            <div id="change-requests">
              <ChangeRequestCard accessToken={accessToken} />
            </div>
          </>
        )}

        {isDemo ? <DemoDocumentsCard /> : <DocumentsCard accessToken={accessToken} booking={booking} />}

        <footer className="py-6 text-center space-y-1">
          {seasonOn && <p className="text-sm font-medium text-client-maroon">{SEASON_GREETINGS.clientFooter}</p>}
          <p className="text-xs text-text-muted">
            {BUSINESS.name} · Questions? Text {BUSINESS.phone}
          </p>
        </footer>
      </main>

      {!isDemo && (
        <div className="fixed bottom-0 inset-x-0 z-30 sm:hidden bg-client-card border-t border-client-line flex gap-2 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => scrollToId('menu')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-lg border border-client-maroon text-client-maroon text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Suggest a dish
          </button>
          <button
            type="button"
            onClick={() => scrollToId('change-requests')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-lg bg-client-maroon text-white text-sm font-medium"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Request a change
          </button>
        </div>
      )}
    </div>
  )
}
