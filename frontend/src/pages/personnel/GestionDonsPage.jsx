import { useState, useMemo } from 'react'
import { useDons } from '../../hooks/useDons'
import { useAuth } from '../../hooks/useAuth'
import { formaterDateCourte } from '../../utils/dates'
import { animauxApi } from '../../api/animauxApi'

export default function GestionDonsPage() {
  const { dons, chargement, erreur, creerDon, modifierDon, supprimerDon } = useDons()
  const { utilisateur } = useAuth()

  // State
  const [recherche, setRecherche] = useState('')
  const [filtreType, setFiltreType] = useState('ALL') // ALL | ARGENT | NATURE

  // Modals state
  const [modalFormOuvert, setModalFormOuvert] = useState(false)
  const [donEnEdition, setDonEnEdition] = useState(null)
  const [donASupprimer, setDonASupprimer] = useState(null)
  const [photoAffichee, setPhotoAffichee] = useState(null) // { photoUrl, nom, desc }

  // Form state
  const [formData, setFormData] = useState({
    nomDonateur: '',
    telephoneDonateur: '',
    typeDon: 'ARGENT',
    valeur: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    photoUrl: '',
  })
  const [fichierPhoto, setFichierPhoto] = useState(null)
  const [chargementAction, setChargementAction] = useState(false)
  const [notification, setNotification] = useState(null)

  // Calculations
  const stats = useMemo(() => {
    const total = dons.length
    const argentDons = dons.filter((d) => d.typeDon === 'ARGENT')
    const natureDons = dons.filter((d) => d.typeDon === 'NATURE')
    const totalTnd = argentDons.reduce((acc, curr) => acc + Number(curr.valeur || 0), 0)

    return {
      total,
      argentCount: argentDons.length,
      natureCount: natureDons.length,
      totalTnd,
    }
  }, [dons])

  // Filtered donations
  const donsFiltres = useMemo(() => {
    return dons.filter((don) => {
      // Type filter
      if (filtreType !== 'ALL' && don.typeDon !== filtreType) {
        return false
      }

      // Search query
      if (recherche.trim()) {
        const q = recherche.toLowerCase().trim()
        const nom = (don.nomDonateur || '').toLowerCase()
        const tel = (don.telephoneDonateur || '').toLowerCase()
        const desc = (don.description || '').toLowerCase()
        const match = nom.includes(q) || tel.includes(q) || desc.includes(q)
        if (!match) return false
      }

      return true
    })
  }, [dons, filtreType, recherche])

  // Modal open handlers
  const ouvrirAjout = () => {
    setDonEnEdition(null)
    setFichierPhoto(null)
    setFormData({
      nomDonateur: '',
      telephoneDonateur: '',
      typeDon: 'ARGENT',
      valeur: '50.00',
      description: '',
      date: new Date().toISOString().split('T')[0],
      photoUrl: '',
    })
    setModalFormOuvert(true)
  }

  const ouvrirEdition = (don) => {
    setDonEnEdition(don)
    setFichierPhoto(null)
    setFormData({
      nomDonateur: don.nomDonateur || '',
      telephoneDonateur: don.telephoneDonateur || '',
      typeDon: don.typeDon || 'ARGENT',
      valeur: don.valeur != null ? String(don.valeur) : '',
      description: don.description || '',
      date: don.date || don.dateDon || new Date().toISOString().split('T')[0],
      photoUrl: don.photoUrl || '',
    })
    setModalFormOuvert(true)
  }

  const fermerModalForm = () => {
    setModalFormOuvert(false)
    setDonEnEdition(null)
    setFichierPhoto(null)
  }

  // Submit handler
  const soumettreForm = async (e) => {
    e.preventDefault()
    setChargementAction(true)
    setNotification(null)

    try {
      let urlImage = formData.photoUrl

      if (fichierPhoto) {
        try {
          const resUpload = await animauxApi.televerserPhoto(fichierPhoto, utilisateur?.id || 1)
          if (resUpload?.imageUrl || resUpload?.url) {
            urlImage = resUpload.imageUrl || resUpload.url
          }
        } catch (uploadErr) {
          console.warn('Téléversement photo échoué, poursuite avec URL existante', uploadErr)
        }
      }

      const payload = {
        personnelId: Number(utilisateur?.id || 1),
        typeDon: formData.typeDon,
        valeur: formData.valeur ? Number(formData.valeur) : 0,
        description: formData.description,
        date: formData.date || new Date().toISOString().split('T')[0],
        nomDonateur: formData.nomDonateur,
        telephoneDonateur: formData.telephoneDonateur,
        photoUrl: urlImage,
      }

      if (donEnEdition) {
        await modifierDon(donEnEdition.id, payload)
        setNotification({ type: 'succes', texte: 'Le don a été modifié avec succès.' })
      } else {
        await creerDon(payload)
        setNotification({ type: 'succes', texte: 'Le nouveau don a été enregistré avec succès.' })
      }

      fermerModalForm()
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || 'Une erreur est survenue.' })
    } finally {
      setChargementAction(false)
    }
  }

  // Delete handler
  const confirmerSuppression = async () => {
    if (!donASupprimer) return
    setChargementAction(true)
    try {
      await supprimerDon(donASupprimer.id)
      setNotification({ type: 'succes', texte: 'Le don a été supprimé du registre.' })
      setDonASupprimer(null)
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || 'Échec de la suppression.' })
    } finally {
      setChargementAction(false)
    }
  }

  return (
    <main className="flex-1 flex flex-col pt-24 px-6 md:px-10 pb-16 max-w-7xl mx-auto w-full">
      <div className="w-full flex flex-col">
        {/* Toast Notification */}
        {notification && (
          <div
            className={`mb-6 p-4 rounded-xl flex items-center justify-between text-sm ${
              notification.type === 'succes'
                ? 'bg-[#EBF7EE] text-[#1E6B37] border border-[#C3E6CB]'
                : 'bg-[#FDF2F2] text-[#9E2A2B] border border-[#F5C6CB]'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px]">
                {notification.type === 'succes' ? 'check_circle' : 'error'}
              </span>
              <span>{notification.texte}</span>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        )}

        {/* En-tête */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-[32px] font-bold text-[#342E2B] tracking-[-0.015em] mb-1 leading-tight">
              Gestion des dons
            </h1>
            <p className="text-[15px] text-[#8D7B74] font-normal leading-relaxed">
              Enregistrez, suivez et coordonnez les contributions financières et matérielles pour le sanctuaire.
            </p>
          </div>
          <button
            onClick={ouvrirAjout}
            className="bg-[#C65335] hover:bg-[#B44629] active:bg-[#9D3A20] text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 inline-flex items-center gap-2 cursor-pointer flex-shrink-0 self-start md:self-center"
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            <span>Ajouter un don</span>
          </button>
        </div>

        {/* 3 Cartes KPI / Statistiques */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8 w-full">
          {/* TOTAL DES DONS */}
          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                TOTAL DES DONS
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {chargement ? '...' : stats.total}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                Contributions enregistrées
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <span className="material-symbols-outlined text-[22px]">volunteer_activism</span>
            </div>
          </div>

          {/* DONS FINANCIERS */}
          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                DONS FINANCIERS
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {chargement ? '...' : stats.argentCount}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                {stats.totalTnd > 0 ? `${stats.totalTnd.toLocaleString('fr-FR')} TND collectés` : 'Virements & espèces'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <span className="material-symbols-outlined text-[22px]">payments</span>
            </div>
          </div>

          {/* DONS EN NATURE */}
          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                DONS EN NATURE
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {chargement ? '...' : stats.natureCount}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                Dons matériels
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <span className="material-symbols-outlined text-[22px]">inventory_2</span>
            </div>
          </div>
        </div>

      {/* Barre de Recherche et Filtres */}
      <div className="bg-white rounded-2xl border border-[#F0E6E0] shadow-[0_1px_3px_rgba(52,46,43,0.04)] p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-md">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#8D7B74] text-[20px]">
              search
            </span>
            <input
              type="text"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher par nom de donateur ou mot-clé..."
              className="w-full pl-10 pr-4 bg-[#FFF8F5] rounded-xl border border-[#EADCD4] text-[13px] text-[#342E2B] placeholder:text-[#8D7B74]/70 focus:outline-none focus:ring-1 focus:ring-[#C65335] transition-colors py-2"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setFiltreType('ALL')}
              type="button"
              className={`rounded-xl text-[13px] transition-all px-3.5 py-1.5 cursor-pointer whitespace-nowrap ${
                filtreType === 'ALL'
                  ? 'bg-[#C65335] text-white shadow-sm font-semibold'
                  : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] font-medium'
              }`}
            >
              Tous
            </button>
            <button
              onClick={() => setFiltreType('ARGENT')}
              type="button"
              className={`rounded-xl text-[13px] transition-all px-3.5 py-1.5 cursor-pointer whitespace-nowrap ${
                filtreType === 'ARGENT'
                  ? 'bg-[#C65335] text-white shadow-sm font-semibold'
                  : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] font-medium'
              }`}
            >
              Financier
            </button>
            <button
              onClick={() => setFiltreType('NATURE')}
              type="button"
              className={`rounded-xl text-[13px] transition-all px-3.5 py-1.5 cursor-pointer whitespace-nowrap ${
                filtreType === 'NATURE'
                  ? 'bg-[#C65335] text-white shadow-sm font-semibold'
                  : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] font-medium'
              }`}
            >
              En nature
            </button>
          </div>
        </div>
        <span className="text-[13px] font-medium text-[#8D7B74] flex-shrink-0 self-end sm:self-center">
          {donsFiltres.length} don{donsFiltres.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* Tableau des dons */}
      <div className="bg-white rounded-2xl border border-[#F0E6E0] shadow-[0_1px_3px_rgba(52,46,43,0.04)] overflow-hidden">
        {chargement ? (
          <div className="py-16 text-center text-[#8D7B74] text-sm flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-[32px] animate-spin text-[#C65335]">
              progress_activity
            </span>
            <span>Chargement des dons en cours...</span>
          </div>
        ) : erreur ? (
          <div className="py-16 text-center text-[#9E2A2B] text-sm">
            <p>Erreur lors du chargement : {erreur}</p>
          </div>
        ) : donsFiltres.length === 0 ? (
          <div className="py-16 text-center text-[#8D7B74] text-sm flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#FFF5EF] flex items-center justify-center text-[#8D7B74]">
              <span className="material-symbols-outlined text-[24px]">volunteer_activism</span>
            </div>
            <p className="font-medium text-[#342E2B]">Aucun don trouvé</p>
            <p className="text-xs text-[#8D7B74] max-w-sm">
              {recherche || filtreType !== 'ALL'
                ? 'Aucun résultat ne correspond à vos critères de recherche.'
                : 'Aucune contribution enregistrée pour le moment.'}
            </p>
          </div>
        ) : (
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
                {donsFiltres.map((don) => {
                  const isArgent = don.typeDon === 'ARGENT'
                  return (
                    <tr
                      key={don.id}
                      className="hover:bg-[#FFF8F5]/60 transition-colors"
                    >
                      {/* Donateur */}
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

                      {/* Type Badge */}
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

                      {/* Valeur / Contenu */}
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

                      {/* Description & Affectation */}
                      <td className="py-3.5 px-6 max-w-xs">
                        <span className="text-sm text-[#57423C] line-clamp-2">
                          {don.description || '—'}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <span className="text-sm text-[#8D7B74]">
                          {formaterDateCourte(don.date || don.dateDon)}
                        </span>
                      </td>

                      {/* Photo Button or Dash */}
                      <td className="py-3.5 px-6 text-center">
                        {don.photoUrl ? (
                          <button
                            onClick={() =>
                              setPhotoAffichee({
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

                      {/* Actions */}
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => ouvrirEdition(don)}
                            className="p-1.5 rounded-lg text-[#8D7B74] hover:text-[#A2391D] hover:bg-[#F7ECE7] transition-colors cursor-pointer"
                            title="Modifier"
                            type="button"
                          >
                            <span className="material-symbols-outlined text-[18px]">edit</span>
                          </button>
                          <button
                            onClick={() => setDonASupprimer(don)}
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
        )}
      </div>

      {/* MODAL AJOUT / ÉDITION DE DON */}
      {modalFormOuvert && (
        <div className="fixed inset-0 z-50 bg-[#1F1610]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-[#C65335]/10 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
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
                onClick={fermerModalForm}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#8D7B74] hover:bg-[#FFF5EF] transition-colors cursor-pointer"
                type="button"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={soumettreForm} className="p-6 overflow-y-auto space-y-4">
              {/* Donateur & Contact */}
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

              {/* Type de don & Montant / Valeur */}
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

              {/* Description & Affectation */}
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

              {/* Date & Photo */}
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

              {/* Modal Actions */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#F0E6E0]">
                <button
                  type="button"
                  onClick={fermerModalForm}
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
      )}

      {/* MODAL CONFIRMATION SUPPRESSION */}
      {donASupprimer && (
        <div className="fixed inset-0 z-50 bg-[#1F1610]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-[#C65335]/10 w-full max-w-sm p-6 flex flex-col gap-4">
            <div className="w-12 h-12 rounded-full bg-[#FFDAD6] text-[#BA1A1A] flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[24px]">delete</span>
            </div>
            <div className="text-center">
              <h3 className="font-bold text-base text-[#342E2B]">Supprimer ce don ?</h3>
              <p className="text-xs text-[#8D7B74] mt-1.5 leading-relaxed">
                Êtes-vous sûr de vouloir supprimer le don de{' '}
                <span className="font-semibold text-[#342E2B]">
                  {donASupprimer.nomDonateur || 'ce donateur'}
                </span>{' '}
                ({donASupprimer.typeDon === 'ARGENT' ? `${donASupprimer.valeur} TND` : donASupprimer.description}) ?
                Cette action est irréversible.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                type="button"
                onClick={() => setDonASupprimer(null)}
                className="py-2 px-3 rounded-xl border border-[#DEC0B8] text-xs font-semibold text-[#57423C] hover:bg-[#FFF5EF] transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={chargementAction}
                onClick={confirmerSuppression}
                className="py-2 px-3 rounded-xl bg-[#BA1A1A] text-white text-xs font-semibold hover:bg-[#93000A] transition-colors cursor-pointer disabled:opacity-50"
              >
                {chargementAction ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LIGHTBOX PHOTO */}
      {photoAffichee && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1610]/70 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPhotoAffichee(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl overflow-hidden max-w-lg w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <img
                src={photoAffichee.photoUrl}
                alt="Don"
                className="w-full max-h-[70vh] object-contain bg-black/5"
              />
              <button
                type="button"
                onClick={() => setPhotoAffichee(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-4 bg-white border-t border-[#F0E6E0]">
              <h4 className="font-semibold text-sm text-[#342E2B]">{photoAffichee.nom}</h4>
              <p className="text-xs text-[#8D7B74] mt-0.5">{photoAffichee.desc}</p>
            </div>
          </div>
        </div>
      )}
      </div>
    </main>
  )
}
