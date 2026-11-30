export default function DemandeStatutActions({ demande, actionEnCours, onChangerStatut }) {
  const isPending = demande.statut === 'EN_ATTENTE'
  const isLoading = actionEnCours === demande.id

  const handleAccepter = () => onChangerStatut(demande.id, 'ACCEPTEE')
  const handleRefuser = () => onChangerStatut(demande.id, 'REFUSEE')
  const handleRemettreEnAttente = () => onChangerStatut(demande.id, 'EN_ATTENTE')

  if (isPending) {
    return (
      <div className="pt-5 border-t border-[#F0E6E0] flex items-center gap-3">
        <button
          type="button"
          disabled={isLoading}
          onClick={handleAccepter}
          className="bg-[#C65335] hover:bg-[#B44629] text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer text-sm disabled:opacity-50"
        >
          Accepter
        </button>
        <button
          type="button"
          disabled={isLoading}
          onClick={handleRefuser}
          className="border border-[#EADCD4] text-[#57423C] hover:bg-[#F0E6E0]/50 font-medium px-5 py-2.5 rounded-xl transition-all cursor-pointer text-sm disabled:opacity-50"
        >
          Refuser
        </button>
      </div>
    )
  }

  return (
    <div className="pt-5 border-t border-[#F0E6E0] flex items-center gap-3">
      <button
        type="button"
        disabled={isLoading}
        onClick={handleRemettreEnAttente}
        className="border border-[#EADCD4] text-[#57423C] hover:bg-[#F0E6E0]/50 font-medium px-5 py-2.5 rounded-xl transition-all inline-flex items-center gap-2 cursor-pointer text-sm disabled:opacity-50"
      >
        <span className="material-symbols-outlined text-[18px]">undo</span>
        <span>Remettre en attente</span>
      </button>
    </div>
  )
}
