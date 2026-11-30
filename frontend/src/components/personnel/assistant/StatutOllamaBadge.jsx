export default function StatutOllamaBadge({ statutOllama }) {
  const couleur = statutOllama.disponible ? '#2E6F40' : '#C65335'
  return (
    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#EADCD4] shadow-[0_1px_3px_rgba(52,46,43,0.04)] mb-space-md transition-all duration-200 whitespace-nowrap text-[#342E2B] text-[13px] font-medium">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: couleur }} />
        <span className={`relative inline-flex rounded-full h-2 w-2`} style={{ backgroundColor: couleur }} />
      </span>
      <span className="tracking-wide">{statutOllama.message}</span>
      <span className="material-symbols-outlined text-[15px] text-[#8D7B74]">lock</span>
    </div>
  )
}
