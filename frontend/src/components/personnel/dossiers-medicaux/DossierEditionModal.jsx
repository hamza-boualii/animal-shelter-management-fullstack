export default function DossierEditionModal({
  modalEdition,
  editionDossier,
  setEditionDossier,
  setFichiersDocuments,
  setFichiersPhotos,
  actionEnCours,
  onClose,
  onSubmit,
}) {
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
      <div className="relative bg-white rounded-3xl text-left overflow-hidden shadow-2xl border border-[#ebdcd5] transform transition-all w-full max-w-xl z-10">
        <div className="px-6 py-4 bg-[#fdfaf8] border-b border-[#ebdcd5] flex items-center justify-between">
          <h3 className="text-xl font-bold text-[#2b2118]">Modifier le dossier médical</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4 max-h-[calc(100vh-10rem)] overflow-y-auto">
          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Pensionnaire
            </label>
            <input
              type="text"
              readOnly
              value={`${modalEdition.animal.nom} (${modalEdition.animal.espece})`}
              className="w-full bg-[#f6eee9] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#786b62] font-semibold outline-none cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Statut de stérilisation
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                <input
                  type="radio"
                  name="editSterilisation"
                  checked={editionDossier.sterilise === true}
                  onChange={() => setEditionDossier({ ...editionDossier, sterilise: true })}
                  className="text-[#c65335] focus:ring-0"
                />
                <span className="font-label-md text-label-md text-[#2b2118]">Stérilisé(e)</span>
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                <input
                  type="radio"
                  name="editSterilisation"
                  checked={editionDossier.sterilise === false}
                  onChange={() => setEditionDossier({ ...editionDossier, sterilise: false })}
                  className="text-[#c65335] focus:ring-0"
                />
                <span className="font-label-md text-label-md text-[#2b2118]">Non</span>
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                <input
                  type="radio"
                  name="editSterilisation"
                  checked={editionDossier.sterilise === null}
                  onChange={() => setEditionDossier({ ...editionDossier, sterilise: null })}
                  className="text-[#c65335] focus:ring-0"
                />
                <span className="font-label-md text-label-md text-[#2b2118]">Non précisé</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Vaccins reçus
            </label>
            <input
              type="text"
              required
              value={editionDossier.vaccins}
              onChange={(e) => setEditionDossier({ ...editionDossier, vaccins: e.target.value })}
              className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
            />
          </div>

          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Allergies
            </label>
            <input
              type="text"
              required
              value={editionDossier.allergies}
              onChange={(e) => setEditionDossier({ ...editionDossier, allergies: e.target.value })}
              className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
            />
          </div>

          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Traitements en cours
            </label>
            <input
              type="text"
              value={editionDossier.traitementsEnCours}
              onChange={(e) => setEditionDossier({ ...editionDossier, traitementsEnCours: e.target.value })}
              className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
            />
          </div>

          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Observations médicales
            </label>
            <textarea
              rows={3}
              value={editionDossier.description}
              onChange={(e) => setEditionDossier({ ...editionDossier, description: e.target.value })}
              className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
            />
          </div>

          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Ajouter des documents médicaux
            </label>
            <input
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.txt"
              onChange={(e) => setFichiersDocuments(Array.from(e.target.files || []))}
              className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] cursor-pointer"
            />
          </div>

          <div>
            <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
              Ajouter des photos médicales
            </label>
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => setFichiersPhotos(Array.from(e.target.files || []))}
              className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] cursor-pointer"
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#ebdcd5]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-5 py-2.5 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-all cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={actionEnCours}
              className="rounded-xl px-6 py-2.5 text-sm font-semibold text-white bg-[#c65335] hover:bg-[#af4429] shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {actionEnCours ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
