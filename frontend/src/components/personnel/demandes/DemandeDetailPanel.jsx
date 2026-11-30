import { formaterDate } from '../../../utils/dates'
import DemandeStatutBadge from './DemandeStatutBadge'
import DemandeStatutActions from './DemandeStatutActions'

export default function DemandeDetailPanel({
  demande,
  animal,
  imageAnimal,
  especeEtRace,
  nomAdoptant,
  actionEnCours,
  onChangerStatut,
}) {
  return (
    <div className="bg-white rounded-2xl border border-[#F0E6E0] p-6 shadow-[0_1px_4px_rgba(52,46,43,0.04)] flex flex-col">
      <div className="flex items-center gap-4">
        <img
          src={imageAnimal}
          alt={animal?.nom || 'Animal'}
          className="w-16 h-16 rounded-2xl object-cover border border-[#F0E6E0] shrink-0 shadow-xs"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-2xl font-bold text-[#342E2B] leading-tight">
            {animal?.nom || `Animal #${demande.animalId}`}
          </h3>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <span className="text-xs bg-[#FBF5F2] text-[#8D7B74] px-2.5 py-0.5 rounded-full font-medium border border-[#F1E6E1]">
              {especeEtRace}
            </span>
            <DemandeStatutBadge status={demande.statut} />
          </div>
        </div>
      </div>
      <div className="border-b border-[#F0E6E0] my-5" />
      <div className="mb-5">
        <span className="block text-xs uppercase font-semibold text-[#8D7B74] tracking-wider mb-3">
          Informations de l'adoptant
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#FFFDFB] border border-[#F0E6E0] rounded-xl p-4">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[#8D7B74] block">
              Nom complet
            </span>
            <span className="text-sm font-semibold text-[#342E2B] mt-0.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px] text-[#8D7B74]">
                person
              </span>
              {nomAdoptant}
            </span>
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[#8D7B74] block">
              Date de dépôt
            </span>
            <span className="text-sm font-medium text-[#57423C] mt-0.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px] text-[#8D7B74]">
                calendar_today
              </span>
              {formaterDate(demande.dateDemande)}
            </span>
          </div>
          <div className="pt-2 border-t border-[#F0E6E0]/60">
            <span className="text-[11px] uppercase tracking-wider text-[#8D7B74] block">
              Adresse e-mail
            </span>
            <span className="text-sm font-medium text-[#57423C] mt-0.5 flex items-center gap-1.5 truncate">
              <span className="material-symbols-outlined text-[17px] text-[#8D7B74]">
                mail
              </span>
              {demande.emailAdoptant || 'Non renseignée'}
            </span>
          </div>
          <div className="pt-2 border-t border-[#F0E6E0]/60">
            <span className="text-[11px] uppercase tracking-wider text-[#8D7B74] block">
              Numéro de téléphone
            </span>
            <span className="text-sm font-medium text-[#57423C] mt-0.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px] text-[#8D7B74]">
                call
              </span>
              {demande.telephoneAdoptant || 'Non renseigné'}
            </span>
          </div>
        </div>
      </div>
      <div className="mb-5">
        <span className="block text-xs uppercase font-semibold text-[#8D7B74] tracking-wider mb-2">
          Motif &amp; Cadre de vie déclaré
        </span>
        <div className="bg-[#FFF8F5] border border-[#F0E6E0] rounded-xl p-4 text-[#57423C] text-sm italic leading-relaxed">
          « {demande.motif || 'Aucun message de motivation précisé.'} »
        </div>
      </div>
      <DemandeStatutActions
        demande={demande}
        actionEnCours={actionEnCours}
        onChangerStatut={onChangerStatut}
      />
    </div>
  )
}
