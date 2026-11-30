export default function DossierDeleteModal({ dossier, actionEnCours, onCancel, onConfirm }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
    >
      <div
        className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
        onClick={onCancel}
      />
      <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl border border-[#c65335]/10 transform transition-all w-full max-w-md p-6 z-10">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-[24px]">delete_forever</span>
          </div>
          <div className="flex flex-col">
            <h3 className="text-xl text-[#2b2118] font-bold">
              Supprimer le dossier de{' '}
              <span className="text-[#c65335]">{dossier.animal.nom}</span> ?
            </h3>
            <p className="text-xs text-[#786b62] mt-2 leading-relaxed">
              Attention : cette action supprimera le dossier clinique de ce pensionnaire. Il redeviendra listé parmi les animaux sans dossier médical.
            </p>
            <div className="mt-4 p-3 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] text-[#786b62] text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-[#9e4211]">
                <span className="material-symbols-outlined text-[16px]">info</span>
                <span>L'animal restera enregistré dans l'onglet "Animaux".</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-5 py-2 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-all cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={actionEnCours}
            onClick={onConfirm}
            className="rounded-xl px-5 py-2 text-sm font-semibold text-white bg-[#ba1a1a] hover:opacity-90 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            {actionEnCours ? 'Suppression...' : 'Supprimer définitivement'}
          </button>
        </div>
      </div>
    </div>
  )
}
