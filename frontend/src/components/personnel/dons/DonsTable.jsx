import { formaterDateCourte } from '../../../utils/dates'

export default function DonsTable({ dons, onVoirPhoto, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-[#FFF8F5]/80 border-b border-[#F0E6E0] text-[11px] text-[#70645C] uppercase tracking-wider font-semibold">
            <th className="py-3 px-6">Donateur</th>
            <th className="py-3 px-6">Type</th>
            <th className="py-3 px-6">Valeur / Contenu</th>
            <th className="py-3 px-6">Description &amp; Affectation</th>
            <th className="py-3 px-6">Date</th>
            <th className="py-3 px-6 text-center">Photo</th>
            <th className="py-3 px-6 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0E6E0] text-[13px] text-[#342E2B]">
          {dons.map((don) => {
            const isArgent = don.typeDon === 'ARGENT'
            return (
              <tr
                key={don.id}
                className="hover:bg-[#FFF8F5]/60 transition-colors"
              >
                <td className="py-3.5 px-6">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-[#2E2825]">
                      {don.nomDonateur || 'Donateur anonyme'}
                    </span>
                    <span className="text-xs text-[#8D7B74] mt-0.5">
                      {don.telephoneDonateur || '—'}
                    </span>
                  </div>
                </td>
                <td className="py-3.5 px-6">
                  {isArgent ? (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#FFDBCD] text-[#6D2700] text-xs font-semibold tracking-wide">
                      ARGENT
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#FFDBCA] text-[#693B1F] text-xs font-semibold tracking-wide">
                      NATURE
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-6">
                  {isArgent ? (
                    <span className="text-sm font-semibold text-[#A2391D]">
                      {don.valeur != null ? `${Number(don.valeur).toLocaleString('fr-FR')} TND` : '—'}
                    </span>
                  ) : (
                    <span className="text-sm font-semibold text-[#855234]">
                      {don.valeur && Number(don.valeur) > 0
                        ? `${Number(don.valeur).toLocaleString('fr-FR')} TND (est.)`
                        : (don.description || 'Don matériel')}
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-6 max-w-xs">
                  <span className="text-sm text-[#57423C] line-clamp-2">
                    {don.description || '—'}
                  </span>
                </td>
                <td className="py-3.5 px-6 whitespace-nowrap">
                  <span className="text-sm text-[#8D7B74]">
                    {formaterDateCourte(don.date || don.dateDon)}
                  </span>
                </td>
                <td className="py-3.5 px-6 text-center">
                  {don.photoUrl ? (
                    <button
                      onClick={() =>
                        onVoirPhoto({
                          photoUrl: don.photoUrl,
                          nom: don.nomDonateur || 'Donateur',
                          desc: don.description || '',
                        })
                      }
                      className="w-8 h-8 rounded-lg bg-[#FDF1EC] border border-[#DEC0B8]/40 flex items-center justify-center text-[#8D7B74] hover:text-[#A2391D] hover:border-[#A2391D]/50 transition-colors mx-auto cursor-pointer"
                      title="Voir la photo du don"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                    </button>
                  ) : (
                    <span className="text-sm text-[#8D7B74] font-medium">—</span>
                  )}
                </td>
                <td className="py-3.5 px-6 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => onEdit(don)}
                      className="p-1.5 rounded-lg text-[#8D7B74] hover:text-[#A2391D] hover:bg-[#F7ECE7] transition-colors cursor-pointer"
                      title="Modifier"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button
                      onClick={() => onDelete(don)}
                      className="p-1.5 rounded-lg text-[#8D7B74] hover:text-[#BA1A1A] hover:bg-[#F7ECE7] transition-colors cursor-pointer"
                      title="Supprimer"
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
