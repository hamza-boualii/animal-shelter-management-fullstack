export default function DonFilters({ recherche, filtreType, onRechercheChange, onFiltreTypeChange, total }) {
  return (
    <div className="bg-white rounded-2xl border border-[#F0E6E0] shadow-[0_1px_3px_rgba(52,46,43,0.04)] p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
        <div className="relative flex-1 max-w-md">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#8D7B74] text-[20px]">
            search
          </span>
          <input
            type="text"
            value={recherche}
            onChange={(e) => onRechercheChange(e.target.value)}
            placeholder="Rechercher par nom de donateur ou mot-clé..."
            className="w-full pl-10 pr-4 bg-[#FFF8F5] rounded-xl border border-[#EADCD4] text-[13px] text-[#342E2B] placeholder:text-[#8D7B74]/70 focus:outline-none focus:ring-1 focus:ring-[#C65335] transition-colors py-2"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => onFiltreTypeChange('ALL')}
            type="button"
            className={`rounded-xl text-[13px] transition-all px-3.5 py-1.5 cursor-pointer whitespace-nowrap ${
              filtreType === 'ALL'
                ? 'bg-[#C65335] text-white shadow-sm font-semibold'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] font-medium'
            }`}
          >
            Tous
          </button>
          <button
            onClick={() => onFiltreTypeChange('ARGENT')}
            type="button"
            className={`rounded-xl text-[13px] transition-all px-3.5 py-1.5 cursor-pointer whitespace-nowrap ${
              filtreType === 'ARGENT'
                ? 'bg-[#C65335] text-white shadow-sm font-semibold'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] font-medium'
            }`}
          >
            Financier
          </button>
          <button
            onClick={() => onFiltreTypeChange('NATURE')}
            type="button"
            className={`rounded-xl text-[13px] transition-all px-3.5 py-1.5 cursor-pointer whitespace-nowrap ${
              filtreType === 'NATURE'
                ? 'bg-[#C65335] text-white shadow-sm font-semibold'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] font-medium'
            }`}
          >
            En nature
          </button>
        </div>
      </div>
      <span className="text-[13px] font-medium text-[#8D7B74] flex-shrink-0 self-end sm:self-center">
        {total} don{total > 1 ? 's' : ''}
      </span>
    </div>
  )
}
