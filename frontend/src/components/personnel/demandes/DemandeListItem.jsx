import { formaterDate } from '../../../utils/dates'
import DemandeStatutBadge from './DemandeStatutBadge'

export default function DemandeListItem({
  demande,
  animal,
  nomAdoptant,
  imageAnimal,
  especeEtRace,
  isSelected,
  onSelect,
}) {
  const activeClass = isSelected
    ? 'border-2 border-[#C65335] bg-[#FFF8F5] shadow-sm'
    : 'bg-white border border-[#F0E6E0] shadow-sm hover:border-[#C65335]/40'

  return (
    <article
      onClick={() => onSelect(demande.id)}
      className={`p-4 rounded-2xl ${activeClass} flex items-center justify-between cursor-pointer transition-all`}
    >
      <div className="flex items-center gap-3 min-w-0 pr-2">
        <img
          src={imageAnimal}
          alt={animal?.nom || 'Animal'}
          className="w-12 h-12 rounded-full object-cover shrink-0 border border-[#eee4dd]"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-[#342E2B] text-base leading-tight">
              {animal?.nom || `Animal #${demande.animalId}`}
            </span>
            <span className="text-xs bg-[#FBF5F2] text-[#8D7B74] px-2 py-0.5 rounded-full inline-block font-medium">
              {especeEtRace}
            </span>
          </div>
          <p className="text-xs text-[#57423C] mt-1 truncate">
            {nomAdoptant}{' '}
            <span className="text-[#8D7B74] font-normal">
              • {formaterDate(demande.dateDemande)}
            </span>
          </p>
        </div>
      </div>
      <DemandeStatutBadge status={demande.statut} />
    </article>
  )
}
