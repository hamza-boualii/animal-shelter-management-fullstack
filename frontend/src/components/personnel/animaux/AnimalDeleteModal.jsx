export default function AnimalDeleteModal({ animal, actionEnCours, onCancel, onConfirm, onClose }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
    >
      <div
        className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-md border border-[#c65335]/10 p-6 sm:p-7 z-10">
        <div className="flex items-start justify-between pb-3 border-b border-[#ebdcd5] mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">warning</span>
            </div>
            <h3 className="text-xl font-bold text-[#2b2118]">Supprimer un pensionnaire</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
            aria-label="Fermer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div>
          <p className="text-sm font-semibold text-stone-800 leading-relaxed">
            Êtes-vous certain de vouloir supprimer la fiche de{' '}
            <span className="text-[#c65335] font-bold">{animal.nom}</span> ?
          </p>
          <p className="text-xs text-stone-500 mt-2 leading-relaxed">
            Attention : cette action supprimera définitivement le profil du pensionnaire du sanctuaire.
          </p>
          <div className="mt-4 p-3 rounded-xl bg-red-50/70 border border-red-100 text-xs text-red-700 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              <span>Vérification des demandes d'adoption en cours</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              <span>Vérification des protocoles et dossiers médicaux</span>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#ebdcd5] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-5 py-2.5 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-colors cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={actionEnCours}
            onClick={onConfirm}
            className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white bg-[#ba1a1a] hover:bg-[#93000a] transition-colors shadow-sm cursor-pointer disabled:opacity-50"
          >
            {actionEnCours ? 'Suppression...' : 'Supprimer'}
          </button>
        </div>
      </div>
    </div>
  )
}
