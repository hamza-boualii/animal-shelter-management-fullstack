import { formaterDate } from '../../../utils/dates'
import AnimalStatutBadge from './AnimalStatutBadge'

export default function AnimalDetailModal({ animalDetail, onClose, navigate }) {
  const { animal, dossier } = animalDetail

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
      <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-2xl border border-[#c65335]/10 z-10">
        <div className="bg-[#fdfaf8] border-b border-[#ebdcd5] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-[#2b2118] tracking-tight">Consulter le dossier</h3>
            <span className="text-stone-300 font-normal">/</span>
            <span className="text-sm font-semibold text-[#786b62]">
              {animal.nom}
            </span>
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

        <div className="max-h-[calc(100vh-9rem)] overflow-y-auto p-6 pb-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 md:sticky md:top-0 h-fit">
              <div className="relative rounded-2xl overflow-hidden shadow-sm aspect-[4/5] bg-[#FAF3EE]">
                <img
                  src={
                    animal.photoUrl ||
                    (animal.espece?.toLowerCase() === 'chat'
                      ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80'
                      : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80')
                  }
                  alt={animal.nom}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2.5 left-2.5">
                  <AnimalStatutBadge statut={animal.statut} />
                </div>
                <div className="absolute bottom-2.5 right-2.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-sm">
                    <span>{animal.sexe === 'Femelle' ? '♀' : '♂'}</span>{' '}
                    {animal.sexe || 'Mâle'}
                  </span>
                </div>
              </div>
            </div>

            <div className="md:col-span-7 space-y-5">
              <div>
                <h2 className="text-xl font-black text-[#2b2118]">
                  {animal.nom}
                </h2>
                <p className="text-xs font-bold text-[#C65335] uppercase tracking-wider mt-0.5">
                  {animal.espece?.toUpperCase()} • {animal.race || 'RACE NON PRÉCISÉE'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-[#fdfaf8] p-4 rounded-xl border border-[#ebdcd5]">
                <div>
                  <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                    Race
                  </span>
                  <span className="text-xs font-bold text-stone-700">
                    {animal.race || 'Mixte'}
                  </span>
                </div>
                <div>
                  <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                    Âge
                  </span>
                  <span className="text-xs font-bold text-stone-700">
                    {typeof animal.age === 'number'
                      ? `${animal.age} an${animal.age > 1 ? 's' : ''}`
                      : animal.age || '—'}
                  </span>
                </div>
                <div>
                  <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                    Arrivée
                  </span>
                  <span className="text-xs font-bold text-stone-700">
                    {animal.dateArrivee
                      ? formaterDate(animal.dateArrivee)
                      : 'Récemment'}
                  </span>
                </div>
                <div>
                  <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                    Poids
                  </span>
                  <span className="text-xs font-bold text-stone-700">
                    {animal.poids ? `${animal.poids} kg` : 'Non renseigné'}
                  </span>
                </div>
              </div>

              <div>
                <h4 className="font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  À PROPOS DE {animal.nom.toUpperCase()}
                </h4>
                <div className="bg-[#fdfaf8] p-3.5 rounded-xl border border-[#ebdcd5] text-xs text-stone-600 leading-relaxed">
                  <p>
                    {animal.description ||
                      'Aucune description détaillée enregistrée pour ce pensionnaire.'}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-xs text-[#786b62] uppercase tracking-wider">
                    DOSSIER MÉDICAL &amp; SOINS
                  </h4>
                  {dossier ? (
                    <button
                      type="button"
                      onClick={() => {
                        const animalId = animal.id
                        const dossierId = dossier.id
                        onClose()
                        navigate(`/personnel/dossiers-medicaux?animalId=${animalId}`, {
                          state: { animalId, ouvrirDossierId: dossierId },
                        })
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#C65335] hover:text-[#B44629] transition-colors cursor-pointer"
                    >
                      <span>Consulter le dossier médical</span>
                      <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                    </button>
                  ) : null}
                </div>
                {dossier ? (
                  <div className="bg-[#fdfaf8] px-4 rounded-xl border border-[#ebdcd5] text-xs divide-y divide-stone-100">
                    <div className="flex items-center py-2.5">
                      <span className="text-stone-500 w-44 flex-shrink-0">Stérilisation</span>
                      <span className="font-semibold text-stone-700 flex-1">
                        {dossier.sterilise === true
                          ? 'Stérilisé(e)'
                          : dossier.sterilise === false
                            ? 'Non stérilisé(e)'
                            : 'Non précisé'}
                      </span>
                    </div>
                    <div className="flex items-center py-2.5">
                      <span className="text-stone-500 w-44 flex-shrink-0">Allergies</span>
                      <span className="font-semibold text-stone-700 flex-1">
                        {dossier.allergies || 'Aucune connue'}
                      </span>
                    </div>
                    <div className="flex items-center py-2.5">
                      <span className="text-stone-500 w-44 flex-shrink-0">Vaccins reçus</span>
                      <span className="font-semibold text-stone-700 flex-1">
                        {dossier.vaccinsRecus || dossier.vaccins || 'À jour du calendrier de base'}
                      </span>
                    </div>
                    <div className="flex items-center py-2.5">
                      <span className="text-stone-500 w-44 flex-shrink-0">Traitements en cours</span>
                      <span className="font-semibold text-stone-700 flex-1">
                        {dossier.traitementsEnCours || 'Aucun'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#fdfaf8] border border-dashed border-[#ebdcd5] rounded-xl px-5 py-6 text-center">
                    <div className="w-10 h-10 mx-auto mb-3 rounded-full bg-white flex items-center justify-center text-[#c65335] shadow-sm">
                      <span className="material-symbols-outlined text-[22px]">clinical_notes</span>
                    </div>
                    <p className="text-sm font-bold text-stone-700">Aucun dossier médical associé</p>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed max-w-sm mx-auto">
                      Ce pensionnaire ne possède pas encore de dossier médical enregistré dans le sanctuaire.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const animalId = animal.id
                        onClose()
                        navigate(`/personnel/dossiers-medicaux?creerAnimalId=${animalId}`, {
                          state: { creerPourAnimalId: animalId, animalId },
                        })
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C65335] hover:bg-[#B44629] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">add</span>
                      <span>Créer le dossier médical</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
