export default function DemandeStatutBadge({ status }) {
  if (status === 'EN_ATTENTE') {
    return (
      <span className="bg-[#FFF5EF] text-[#C65335] border border-[#EADCD4] text-xs px-2.5 py-1 rounded-full font-medium shrink-0">
        En attente
      </span>
    )
  }
  if (status === 'ACCEPTEE') {
    return (
      <span className="bg-[#FBE9E1] text-[#C65335] border border-[#F5D7CC] text-xs px-2.5 py-1 rounded-full font-medium shrink-0">
        Acceptée
      </span>
    )
  }
  return (
    <span className="bg-[#F3EDE8] text-[#756458] border border-[#E6DED6] text-xs px-2.5 py-1 rounded-full font-medium shrink-0">
      Refusée
    </span>
  )
}
