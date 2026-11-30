export default function MedicalDossierCard({ dossier, onVoir, onEdit, onDelete }) {
  const imageSrc =
    dossier.animal.photoUrl ||
    (dossier.animal.espece?.toLowerCase() === 'chat'
      ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=400&q=80'
      : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80')

  const ageAffiche =
    typeof dossier.animal.age === 'number'
      ? `${dossier.animal.age} an${dossier.animal.age > 1 ? 's' : ''}`
      : dossier.animal.age || '—'

  const steriliseStatut =
    dossier.sterilise === true
      ? 'Stérilisé(e)'
      : dossier.sterilise === false
        ? 'Non stérilisé(e)'
        : 'Non précisé'

  const hasAllergies =
    dossier.allergies &&
    dossier.allergies.trim().length > 0 &&
    !dossier.allergies.toLowerCase().includes('aucune')

  return (
    <div
      className="medical-card group bg-white rounded-2xl p-space-md shadow-[0_1px_3px_rgba(52,46,43,0.04)] hover:shadow-[0_8px_20px_rgba(52,46,43,0.06)] border border-[#F0E6E0] transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-space-md"
    >
      <div className="flex items-center gap-space-md min-w-[260px]">
        <div className="relative w-14 h-14 rounded-2xl overflow-hidden shadow-sm flex-shrink-0 bg-[#F7ECE7]">
          <img
            src={imageSrc}
            alt={dossier.animal.nom}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="font-headline-sm text-headline-sm text-on-surface font-bold">
              {dossier.animal.nom}
            </span>
            <span className="px-2 py-0.5 rounded-full font-label-sm text-label-sm bg-[#F1E6E1] text-[#57423c]">
              {ageAffiche}
            </span>
          </div>
          <span className="font-label-sm text-label-sm text-[#c65335] font-semibold uppercase tracking-wider">
            {dossier.animal.espece?.toUpperCase()} • {dossier.animal.race || 'MIXTE'}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md flex-1 lg:px-space-md">
        <div className="flex flex-col justify-center">
          <span className="font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
            Stérilisation
          </span>
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-sm text-label-sm bg-[#F1E6E1] text-[#57423c] font-medium">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  dossier.sterilise === true
                    ? 'bg-[#c65335]'
                    : dossier.sterilise === false
                      ? 'bg-[#8D7B74]'
                      : 'bg-[#C2B5AF]'
                }`}
              />
              {steriliseStatut}
            </span>
          </div>
        </div>
        <div className="flex flex-col justify-center">
          <span className="font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
            Vaccins reçus
          </span>
          <div className="flex items-center gap-1.5 text-on-surface font-label-md text-label-md">
            <span className="material-symbols-outlined text-[16px] text-[#c65335]">
              verified
            </span>
            <span className="truncate">
              {dossier.vaccins || dossier.vaccinations || 'À jour'}
            </span>
          </div>
        </div>
        <div className="flex flex-col justify-center">
          <span className="font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
            Allergies / Vigilance
          </span>
          <div
            className={`flex items-center gap-1.5 font-label-md text-label-md truncate ${
              hasAllergies ? 'text-[#c65335]' : 'text-[#57423c]'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              {hasAllergies ? 'warning' : 'shield'}
            </span>
            <span className="truncate">
              {dossier.allergies || 'Aucune connue'}
            </span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-1 flex-shrink-0 pt-space-xs lg:pt-0">
        <button
          type="button"
          onClick={() => onVoir(dossier)}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#57423c] hover:bg-[#F7ECE7] hover:text-[#c65335] transition-colors cursor-pointer"
          title="Consulter le dossier complet"
        >
          <span className="material-symbols-outlined text-[20px]">visibility</span>
        </button>
        <button
          type="button"
          onClick={() => onEdit(dossier)}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#57423c] hover:bg-[#F7ECE7] hover:text-[#c65335] transition-colors cursor-pointer"
          title="Modifier le dossier"
        >
          <span className="material-symbols-outlined text-[20px]">edit</span>
        </button>
        <button
          type="button"
          onClick={() => onDelete(dossier)}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#57423c] hover:bg-red-50 hover:text-[#ba1a1a] transition-colors cursor-pointer"
          title="Supprimer le dossier"
        >
          <span className="material-symbols-outlined text-[20px]">delete</span>
        </button>
      </div>
    </div>
  )
}
