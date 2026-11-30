export default function SuggestionCard({ titre, sousTitre, icone, onClick, onKeyDown }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className="suggestion-card group relative p-5 rounded-2xl bg-white border border-[#EADCD4] shadow-[0_2px_8px_rgba(52,46,43,0.06)] hover:shadow-[0_8px_20px_rgba(52,46,43,0.10)] hover:border-[#C65335]/50 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#FBE9E1] flex items-center justify-center text-[#C65335] flex-shrink-0">
            {icone}
          </div>
          <span className="font-label-lg text-label-lg text-[#342E2B] group-hover:text-[#C65335] transition-colors font-semibold">
            {titre}
          </span>
        </div>
        <div className="w-7 h-7 rounded-lg bg-[#F7ECE7] flex items-center justify-center text-[#57423C] group-hover:bg-[#C65335] group-hover:text-white transition-all duration-200 flex-shrink-0">
          <span className="material-symbols-outlined text-[16px]">north_east</span>
        </div>
      </div>
      <p className="font-body-sm text-body-sm text-[#57423C] pl-10">
        {sousTitre}
      </p>
    </div>
  )
}
