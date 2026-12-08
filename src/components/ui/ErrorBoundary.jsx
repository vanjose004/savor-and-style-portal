import { Component } from 'react'

// Catches render-phase errors anywhere below it and shows a recoverable
// fallback instead of letting React unmount the whole tree (which otherwise
// leaves just the page background showing — a blank page with no clue why).
// Class component because getDerivedStateFromError/componentDidCatch have no
// hook equivalent.
export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught a render error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="text-lg font-semibold text-text-dark">May error, paki-refresh.</p>
          <p className="text-sm text-text-muted max-w-sm">
            Nagka-problema sa pag-load ng page na ito. Subukan mong i-refresh — kung paulit-ulit,
            sabihin sa amin kung ano ang ginagawa mo bago ito lumabas.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 px-5 rounded-lg bg-wine text-warm-white text-sm font-medium hover:bg-wine-dark transition-colors"
          >
            I-refresh ang page
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
