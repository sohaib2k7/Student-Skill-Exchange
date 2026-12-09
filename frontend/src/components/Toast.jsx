export default function Toast({ message, type = 'success', onClose }) {
  if (!message) return null

  const styles = type === 'error'
    ? 'border-red-200 bg-red-50 text-red-800'
    : 'border-emerald-200 bg-emerald-50 text-emerald-800'

  return (
    <div className={`fixed bottom-5 right-5 z-[80] max-w-sm rounded-lg border px-4 py-3 text-sm shadow-lg ${styles}`} role="status">
      <div className="flex items-start gap-3">
        <span className="flex-1">{message}</span>
        <button type="button" onClick={onClose} className="font-semibold opacity-60 hover:opacity-100" aria-label="Dismiss notification">×</button>
      </div>
    </div>
  )
}
