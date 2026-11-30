export default function AnimalStatutBadge({ statut }) {
  switch (statut) {
    case 'DISPONIBLE':
      return (
        <span className="text-[11px] font-semibold tracking-wider px-2.5 py-0.5 rounded-lg uppercase bg-[#EAF5EE] text-[#2E6F40] border border-[#C8E7D2] shadow-sm">
          DISPONIBLE
        </span>
      )
    case 'EN_SOIN':
    case 'EN SOINS':
      return (
        <span className="text-[11px] font-semibold tracking-wider px-2.5 py-0.5 rounded-lg uppercase bg-[#EAF2F8] text-[#2B547E] border border-[#D0E0EF] shadow-sm">
          EN SOINS
        </span>
      )
    case 'EN_ATTENTE':
    case 'EN_ATTENTE_ADOPTION':
    case 'EN ATTENTE':
      return (
        <span className="text-[11px] font-semibold tracking-wider px-2.5 py-0.5 rounded-lg uppercase bg-[#FFF5EF] text-[#C65335] border border-[#EADCD4] shadow-sm">
          EN ATTENTE
        </span>
      )
    case 'ADOPTE':
    case 'ADOPTÉ':
      return (
        <span className="text-[11px] font-semibold tracking-wider px-2.5 py-0.5 rounded-lg uppercase bg-[#F3EDE8] text-[#756458] border border-[#E6DED6] shadow-sm">
          ADOPTÉ
        </span>
      )
    default:
      return (
        <span className="text-[11px] font-semibold tracking-wider px-2.5 py-0.5 rounded-lg uppercase bg-[#FFF5EF] text-[#C65335] border border-[#EADCD4] shadow-sm">
          {statut}
        </span>
      )
  }
}
