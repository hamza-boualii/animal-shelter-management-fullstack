export default function DonFormModal({
  donEnEdition,
  formData,
  setFormData,
  fichierPhoto,
  setFichierPhoto,
  chargementAction,
  onClose,
  onSubmit,
}) {
  return (
    <div className="fixed inset-0 z-50 bg-[#1F1610]/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-[#C65335]/10 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-6 border-b border-[#F0E6E0] flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg text-[#342E2B]">
              {donEnEdition ? 'Modifier le don' : 'Ajouter un don'}
            </h3>
            <p className="text-xs text-[#8D7B74] mt-0.5">
              Enregistrez les informations pour la traçabilité du sanctuaire.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8D7B74] hover:bg-[#FFF5EF] transition-colors cursor-pointer"
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-6 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#342E2B] mb-1.5">
                Nom du donateur *
              </label>
              <input
                type="text"
                required
                value={formData.nomDonateur}
                onChange={(e) => setFormData({ ...formData, nomDonateur: e.target.value })}
                placeholder="Ex. Amira Cherif"
                className="w-full px-3.5 py-2 rounded-xl border border-[#DEC0B8] bg-[#FFF8F5] text-sm text-[#342E2B] focus:outline-none focus:ring-1 focus:ring-[#C65335]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#342E2B] mb-1.5">
                Téléphone / Contact
              </label>
              <input
                type="text"
                value={formData.telephoneDonateur}
                onChange={(e) => setFormData({ ...formData, telephoneDonateur: e.target.value })}
                placeholder="Ex. +216 98 421 003"
                className="w-full px-3.5 py-2 rounded-xl border border-[#DEC0B8] bg-[#FFF8F5] text-sm text-[#342E2B] focus:outline-none focus:ring-1 focus:ring-[#C65335]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#342E2B] mb-1.5">
                Type de don *
              </label>
              <select
                value={formData.typeDon}
                onChange={(e) => setFormData({ ...formData, typeDon: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#DEC0B8] bg-[#FFF8F5] text-sm text-[#342E2B] focus:outline-none focus:ring-1 focus:ring-[#C65335]"
              >
                <option value="ARGENT">Financier (Argent)</option>
                <option value="NATURE">En nature (Matériel / Nourriture)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#342E2B] mb-1.5">
                {formData.typeDon === 'ARGENT' ? 'Montant (TND) *' : 'Valeur estimée (TND)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required={formData.typeDon === 'ARGENT'}
                value={formData.valeur}
                onChange={(e) => setFormData({ ...formData, valeur: e.target.value })}
                placeholder={formData.typeDon === 'ARGENT' ? 'Ex. 250' : 'Optionnel'}
                className="w-full px-3.5 py-2 rounded-xl border border-[#DEC0B8] bg-[#FFF8F5] text-sm text-[#342E2B] focus:outline-none focus:ring-1 focus:ring-[#C65335]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#342E2B] mb-1.5">
              Description &amp; Affectation *
            </label>
            <textarea
              required
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder={
                formData.typeDon === 'ARGENT'
                  ? 'Ex. Soins vétérinaires Max (vaccination & radiographie)'
                  : 'Ex. 20 kg croquettes chat adulte Royal Canin pour le pavillon félin'
              }
              className="w-full px-3.5 py-2 rounded-xl border border-[#DEC0B8] bg-[#FFF8F5] text-sm text-[#342E2B] focus:outline-none focus:ring-1 focus:ring-[#C65335] resize-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#342E2B] mb-1.5">
                Date du don *
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#DEC0B8] bg-[#FFF8F5] text-sm text-[#342E2B] focus:outline-none focus:ring-1 focus:ring-[#C65335]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#342E2B] mb-1.5">
                Photo / Justificatif (reçu ou matériel)
              </label>
              <div className="flex items-center gap-2">
                <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#DEC0B8] bg-[#FFF8F5] hover:bg-[#FDF1EC] text-xs text-[#8D7B74] font-medium transition-colors truncate">
                  <span className="material-symbols-outlined text-[18px]">add_a_photo</span>
                  <span className="truncate">
                    {fichierPhoto ? fichierPhoto.name : formData.photoUrl ? 'Photo attachée' : 'Choisir une image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setFichierPhoto(e.target.files[0])
                      }
                    }}
                  />
                </label>
                {(fichierPhoto || formData.photoUrl) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFichierPhoto(null)
                      setFormData({ ...formData, photoUrl: '' })
                    }}
                    className="p-2 text-[#BA1A1A] hover:bg-[#FDF1EC] rounded-xl transition-colors"
                    title="Retirer la photo"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#F0E6E0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-[#8D7B74] hover:bg-[#FFF5EF] transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={chargementAction}
              className="bg-[#C65335] hover:bg-[#B44629] text-white px-5 py-2 rounded-xl text-sm font-semibold shadow-sm transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {chargementAction ? (
                <>
                  <span className="material-symbols-outlined text-[18px] animate-spin">
                    progress_activity
                  </span>
                  <span>Enregistrement...</span>
                </>
              ) : (
                <span>{donEnEdition ? 'Mettre à jour' : 'Enregistrer le don'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
