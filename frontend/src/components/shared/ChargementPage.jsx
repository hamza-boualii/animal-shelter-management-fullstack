export default function ChargementPage({ message = 'Chargement en cours...' }) {
  return (
    <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
      <span className="material-symbols-outlined text-[32px] animate-spin text-[#C65335]">
        progress_activity
      </span>
      <span className="text-sm font-medium text-[#8D7B74]">{message}</span>
    </div>
  )
}
