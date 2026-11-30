export default function AnimalFormModal({
  animalEnEdition,
  formDonnees,
  setFormDonnees,
  setFichierPhoto,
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
      <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-lg border border-[#c65335]/10 z-10">
        <div className="p-6 sm:p-7">
          <div className="flex items-center justify-between pb-4 border-b border-[#ebdcd5]">
            <h3 className="text-xl font-bold text-[#2b2118] tracking-tight">
              {animalEnEdition ? `Modifier la fiche de ${animalEnEdition.nom}` : 'Ajouter un animal'}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
              aria-label="Fermer"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                Nom de l'animal *
              </label>
              <input
                type="text"
                required
                value={formDonnees.nom}
                onChange={(e) => setFormDonnees({ ...formDonnees, nom: e.target.value })}
                placeholder="Ex: Oscar"
                className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
              />
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Espèce *
                </label>
                <select
                  value={formDonnees.espece}
                  onChange={(e) => setFormDonnees({ ...formDonnees, espece: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                >
                  <option value="Chien">Chien</option>
                  <option value="Chat">Chat</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Race *
                </label>
                <input
                  type="text"
                  required
                  value={formDonnees.race}
                  onChange={(e) => setFormDonnees({ ...formDonnees, race: e.target.value })}
                  placeholder="Ex: Beagle"
                  className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                >
                </input>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Âge
                </label>
                <input
                  type="text"
                  value={formDonnees.age}
                  onChange={(e) => setFormDonnees({ ...formDonnees, age: e.target.value })}
                  placeholder="Ex: 1 an"
                  className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Genre *
                </label>
                <select
                  value={formDonnees.sexe}
                  onChange={(e) => setFormDonnees({ ...formDonnees, sexe: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                >
                  <option value="Mâle">Mâle</option>
                  <option value="Femelle">Femelle</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Poids (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={formDonnees.poids}
                  onChange={(e) => setFormDonnees({ ...formDonnees, poids: e.target.value })}
                  placeholder="Ex: 9.4"
                  className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Statut *
                </label>
                <select
                  value={formDonnees.statut}
                  onChange={(e) => setFormDonnees({ ...formDonnees, statut: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                >
                  <option value="DISPONIBLE">DISPONIBLE</option>
                  <option value="EN ATTENTE">EN ATTENTE</option>
                  <option value="EN SOINS">EN SOINS</option>
                  <option value="ADOPTÉ">ADOPTÉ</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                Photo (fichier ou URL)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFichierPhoto(e.target.files?.[0] || null)}
                className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] hover:file:bg-[#ebdcd5] cursor-pointer"
              />
              <input
                type="url"
                value={formDonnees.photoUrl}
                onChange={(e) => setFormDonnees({ ...formDonnees, photoUrl: e.target.value })}
                placeholder="Ou lien HTTPS vers l'image"
                className="mt-2 w-full px-4 py-2 text-xs bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-1 focus:ring-[#c65335]"
              />
            </div>

            <div>
              <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                Description &amp; comportement
              </label>
              <textarea
                rows={3}
                value={formDonnees.description}
                onChange={(e) => setFormDonnees({ ...formDonnees, description: e.target.value })}
                placeholder="Caractère, habitudes, entente..."
                className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
              />
            </div>

            <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#ebdcd5]">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={actionEnCours}
                className="rounded-xl px-6 py-2.5 text-sm font-semibold text-white bg-[#c65335] hover:bg-[#af4429] shadow-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {actionEnCours ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
