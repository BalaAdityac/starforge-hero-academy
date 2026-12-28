import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { RefreshCw, X } from 'lucide-react'

export function ReloadPrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error: unknown) {
      console.warn('Service worker registration error:', error)
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    const timer = window.setTimeout(() => setOfflineReady(false), 4500)
    return () => window.clearTimeout(timer)
  }, [offlineReady, setOfflineReady])

  if (!offlineReady && !needRefresh) {
    return null
  }

  const close = () => {
    setOfflineReady(false)
    setNeedRefresh(false)
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#F5B942]/50 bg-[#131B3A]/95 p-3.5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="text-xs leading-snug text-[#F8FAFC] sm:text-sm">
          {offlineReady ? (
            <span>
              <strong className="text-[#2DD4BF]">Ready for offline flight!</strong> Saved missions
              replay without Wi-Fi.
            </span>
          ) : (
            <span>
              <strong className="text-[#F5B942]">New StarForge upgrade ready!</strong> Tap reload
              after your checkpoint.
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label="Dismiss notification"
          className="tap-target flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#C6D2F0] hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {needRefresh && (
        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={() => updateServiceWorker(true)}
            className="tap-target inline-flex items-center gap-2 rounded-xl bg-[#F5B942] px-4 py-2 text-xs font-bold text-[#0B1026] transition hover:brightness-110 sm:text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Reload Academy
          </button>
        </div>
      )}
    </div>
  )
}
