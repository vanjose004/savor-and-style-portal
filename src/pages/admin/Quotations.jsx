import { FileText } from 'lucide-react'

// Placeholder — there is no quotation-calculation feature in this app today
// (package pricing lives in a separate standalone quotation tool). This just
// gives the new "Quotations" sidebar link somewhere real to land, without
// inventing functionality that doesn't exist yet.
export default function Quotations() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-24 px-4">
      <FileText className="w-10 h-10 text-admin-primary mb-3" />
      <h1 className="font-admin-heading text-xl font-bold text-admin-ink mb-1">Quotations</h1>
      <p className="text-sm text-admin-muted max-w-sm">Coming soon.</p>
    </div>
  )
}
