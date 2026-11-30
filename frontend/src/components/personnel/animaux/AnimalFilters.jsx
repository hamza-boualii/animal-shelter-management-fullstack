export default function AnimalFilters({ recherche, filtreActif, onRechercheChange, onFiltreChange, total }) {
  return (
    <div className="bg-white border border-[#F0E6E0] rounded-2xl p-4 mb-6 shadow-[0_1px_3px_rgba(52,46,43,0.04)]">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
        <div className="relative w-full lg:w-80">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8D7B74]">
            <span className="material-symbols-outlined text-[18px]">search</span>
          </div>
          <input
            type="text"
            value={recherche}
            onChange={(e) => onRechercheChange(e.target.value)}
            placeholder="Rechercher par nom, race ou mot-clé..."
            className="w-full pl-9 pr-3 py-2 text-[13px] bg-[#FFF8F5] border border-[#EADCD4] rounded-xl text-[#342E2B] placeholder:text-[#8D7B74]/70 focus:border-[#C65335] focus:ring-1 focus:ring-[#C65335] outline-none transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => onFiltreChange('all')}
            className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
              filtreActif === 'all'
                ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
            }`}
          >
            Tous
          </button>
          <span className="w-[1px] h-3.5 bg-[#E8DFD8] mx-0.5" />
          <button
            type="button"
            onClick={() => onFiltreChange('Chien')}
            className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
              filtreActif === 'Chien'
                ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
            }`}
          >
            Chiens
          </button>
          <button
            type="button"
            onClick={() => onFiltreChange('Chat')}
            className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
              filtreActif === 'Chat'
                ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
            }`}
          >
            Chats
          </button>
          <span className="w-[1px] h-3.5 bg-[#E8DFD8] mx-0.5" />
          <button
            type="button"
            onClick={() => onFiltreChange('DISPONIBLE')}
            className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
              filtreActif === 'DISPONIBLE'
                ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
            }`}
          >
            Disponible
          </button>
          <button
            type="button"
            onClick={() => onFiltreChange('EN ATTENTE')}
            className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
              filtreActif === 'EN ATTENTE'
                ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
            }`}
          >
            En attente
          </button>
          <button
            type="button"
            onClick={() => onFiltreChange('EN SOINS')}
            className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
              filtreActif === 'EN SOINS'
                ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
            }`}
          >
            En soins
          </button>
          <button
            type="button"
            onClick={() => onFiltreChange('ADOPTÉ')}
            className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
              filtreActif === 'ADOPTÉ'
                ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
            }`}
          >
            Adopté
          </button>
        </div>

        <div className="text-[13px] text-[#8D7B74] whitespace-nowrap self-end lg:self-center">
          <span className="font-semibold text-[#342E2B]">
            {total}
          </span>{' '}
          animaux répertoriés
        </div>
      </div>
    </div>
  )
}
