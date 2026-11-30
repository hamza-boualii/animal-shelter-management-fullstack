export default function DossierFilters({ recherche, especeFiltre, onRechercheChange, onEspeceChange }) {
  return (
    <div className="bg-white p-space-md rounded-2xl border border-[#F0E6E0] shadow-[0_1px_3px_rgba(52,46,43,0.04)] mb-space-lg flex flex-col md:flex-row md:items-center justify-between gap-space-md">
      <div className="relative flex-1 max-w-md">
        <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-[#8D7B74]">
          search
        </span>
        <input
          type="text"
          value={recherche}
          onChange={(e) => onRechercheChange(e.target.value)}
          placeholder="Rechercher par nom d'animal, race..."
          className="w-full pl-10 pr-4 py-2 bg-[#FFF8F5] border border-[#EADCD4] text-[#342E2B] text-sm rounded-xl focus:bg-white focus:border-[#C65335] outline-none placeholder:text-[#8D7B74] transition-all"
        />
      </div>

      <div className="flex items-center gap-space-md">
        <div className="inline-flex p-1 bg-[#FDF1EC] rounded-xl gap-1">
          <button
            type="button"
            onClick={() => onEspeceChange('all')}
            className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
              especeFiltre === 'all'
                ? 'bg-[#c65335] text-white shadow-sm'
                : 'text-[#57423c] hover:bg-[#F7ECE7]'
            }`}
          >
            Tous
          </button>
          <button
            type="button"
            onClick={() => onEspeceChange('Chien')}
            className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
              especeFiltre === 'Chien'
                ? 'bg-[#c65335] text-white shadow-sm'
                : 'text-[#57423c] hover:bg-[#F7ECE7]'
            }`}
          >
            Chiens
          </button>
          <button
            type="button"
            onClick={() => onEspeceChange('Chat')}
            className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
              especeFiltre === 'Chat'
                ? 'bg-[#c65335] text-white shadow-sm'
                : 'text-[#57423c] hover:bg-[#F7ECE7]'
            }`}
          >
            Chats
          </button>
        </div>
      </div>
    </div>
  )
}
