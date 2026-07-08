import { useEffect, useState } from 'react'
import { X, WifiOff } from 'lucide-react'

export default function Toast({ error }) {
  const [visible, setVisible] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (error) {
      setMsg(error)
      setVisible(true)
    } else {
      setVisible(false)
    }
  }, [error])

  if (!visible) return null

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-start gap-3 bg-surface-1 border border-red-900/50 text-red-400 rounded-lg px-4 py-3 shadow-xl max-w-sm animate-in slide-in-from-bottom-2">
      <WifiOff size={14} className="shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-red-300">Cannot reach daemon</p>
        <p className="text-[11px] text-red-400/70 mt-0.5 truncate">http://localhost:6380 — {msg}</p>
        <p className="text-[11px] text-fg-subtle mt-1">Retrying automatically...</p>
      </div>
      <button onClick={() => setVisible(false)} className="text-fg-subtle hover:text-white shrink-0 bg-transparent border-0 cursor-pointer">
        <X size={12} />
      </button>
    </div>
  )
}
