export default function DonDeleteModal({ don, chargementAction, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 bg-[#1F1610]/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#C65335]/10 w-full max-w-sm p-6 flex flex-col gap-4">
        <div className="w-12 h-12 rounded-full bg-[#FFDAD6] text-[#BA1A1A] flex items-center justify-center mx-auto">
          <span className="material-symbols-outlined text-[24px]">delete</span>
        </div>
        <div className="text-center">
          <h3 className="font-bold text-base text-[#342E2B]">Supprimer ce don ?</h3>
          <p className="text-xs text-[#8D7B74] mt-1.5 leading-relaxed">
            Êtes-vous sûr de vouloir supprimer le don de{' '}
            <span className="font-semibold text-[#342E2B]">
              {don.nomDonateur || 'ce donateur'}
            </span>{' '}
            ({don.typeDon === 'ARGENT' ? `${don.valeur} TND` : don.description}) ?
            Cette action est irréversible.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-2">
          <button
            type="button"
            onClick={onCancel}
            className="py-2 px-3 rounded-xl border border-[#DEC0B8] text-xs font-semibold text-[#57423C] hover:bg-[#FFF5EF] transition-colors cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={chargementAction}
            onClick={onConfirm}
            className="py-2 px-3 rounded-xl bg-[#BA1A1A] text-white text-xs font-semibold hover:bg-[#93000A] transition-colors cursor-pointer disabled:opacity-50"
          >
            {chargementAction ? 'Suppression...' : 'Supprimer'}
          </button>
        </div>
      </div>
    </div>
  )
}
