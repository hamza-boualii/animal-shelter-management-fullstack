import AnimalStatutBadge from './AnimalStatutBadge'

export default function AnimalCard({ animal, onEdit, onDelete, onVoirDossier }) {
  const imageSrc =
    animal.photoUrl ||
    (animal.espece?.toLowerCase() === 'chat'
      ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80'
      : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80')

  const ageAffiche = typeof animal.age === 'number' ? `${animal.age} an${animal.age > 1 ? 's' : ''}` : animal.age || 'Âge non renseigné'
  const genreSymbole = animal.sexe === 'Femelle' ? '♀' : '♂'

  return (
    <article
      className="animal-card bg-white border border-[#F0E6E0] rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200"
    >
      <div>
        <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#FAF3EE]">
          <img
            src={imageSrc}
            alt={animal.nom}
            className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
          />
          <div className="absolute top-3 left-3">
            <AnimalStatutBadge statut={animal.statut} />
          </div>
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(animal)}
              title="Modifier"
              className="w-7 h-7 rounded-full bg-white/95 hover:bg-white text-stone-700 shadow flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">edit</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(animal)}
              title="Supprimer"
              className="w-7 h-7 rounded-full bg-white/95 hover:bg-red-50 text-red-600 shadow flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">delete</span>
            </button>
          </div>
          <div className="absolute bottom-2.5 right-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-sm shadow">
              <span>{genreSymbole}</span> {animal.sexe || 'Mâle'}
            </span>
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-baseline justify-between mb-0.5">
            <h3 className="text-base font-bold text-[#342E2B]">{animal.nom}</h3>
            <span className="text-xs text-[#8D7B74] font-medium">{ageAffiche}</span>
          </div>
          <p className="text-[11px] font-semibold text-[#C65335] uppercase tracking-wide mb-2">
            {animal.espece?.toUpperCase()} • {animal.race || 'RACE MIXTE'}
          </p>
          <p className="text-xs leading-relaxed text-[#786b62] line-clamp-2">
            {animal.description || "Aucune description renseignée pour le moment."}
          </p>
        </div>
      </div>
      <div className="p-4 pt-0">
        <button
          type="button"
          onClick={() => onVoirDossier(animal)}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FFF5EF] border border-[#EADCD4] text-[#342E2B] font-semibold text-sm hover:bg-[#C65335] hover:text-white transition-all duration-200 cursor-pointer"
        >
          <span>Consulter le dossier</span>
          <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
        </button>
      </div>
    </article>
  )
}
