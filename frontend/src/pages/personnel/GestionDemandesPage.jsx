import { useState, useMemo } from 'react'
import { useDemandes } from '../../hooks/useDemandes'
import { useAnimaux } from '../../hooks/useAnimaux'
import { formaterDate } from '../../utils/dates'
import { ESPECES } from '../../utils/constantes'
import Notification from '../../components/ui/Notification'
import RafiqLogoIcon from '../../components/ui/RafiqLogoIcon'

function formaterEspece(espece) {
  if (!espece) return 'Espèce'
  const cle = String(espece).trim().toUpperCase()
  if (ESPECES[cle]?.label) return ESPECES[cle].label
  return espece.charAt(0).toUpperCase() + espece.slice(1).toLowerCase()
}

function getStatusBadge(status) {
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

export default function GestionDemandesPage() {
  const { demandes, chargement, modifierStatut } = useDemandes()
  const { tousLesAnimaux } = useAnimaux()

  const [notification, setNotification] = useState(null)
  const [actionEnCours, setActionEnCours] = useState(null)
  const [demandeSelectionneeId, setDemandeSelectionneeId] = useState(null)

  // Statistiques
  const stats = useMemo(() => {
    const enAttente = demandes.filter((d) => d.statut === 'EN_ATTENTE').length
    const traitees = demandes.filter((d) => d.statut !== 'EN_ATTENTE').length
    const acceptees = demandes.filter((d) => d.statut === 'ACCEPTEE').length
    return { enAttente, traitees, acceptees }
  }, [demandes])

  const demandesEnAttente = useMemo(
    () => demandes.filter((d) => d.statut === 'EN_ATTENTE'),
    [demandes]
  )

  const demandesTraitees = useMemo(
    () => demandes.filter((d) => d.statut !== 'EN_ATTENTE'),
    [demandes]
  )

  // Demande actuellement sélectionnée pour le panneau de détail (droite)
  const demandeSelectionnee = useMemo(() => {
    if (demandeSelectionneeId) {
      const trouvée = demandes.find((d) => d.id === demandeSelectionneeId)
      if (trouvée) return trouvée
    }
    if (demandesEnAttente.length > 0) return demandesEnAttente[0]
    if (demandesTraitees.length > 0) return demandesTraitees[0]
    return null
  }, [demandeSelectionneeId, demandes, demandesEnAttente, demandesTraitees])

  const changerStatut = async (id, nouveauStatut) => {
    setActionEnCours(id)
    try {
      await modifierStatut(id, nouveauStatut)
      const label =
        nouveauStatut === 'ACCEPTEE'
          ? 'acceptée'
          : nouveauStatut === 'REFUSEE'
            ? 'refusée'
            : 'remise en attente'
      setNotification({
        type: 'succes',
        texte: `La demande #${id} a été ${label}.`,
      })
    } catch (err) {
      setNotification({
        type: 'erreur',
        texte: err.message || 'Erreur lors du changement de statut.',
      })
    } finally {
      setActionEnCours(null)
    }
  }

  // Trouver l'animal associé à la demande
  const trouverAnimal = (animalId) => {
    return tousLesAnimaux.find((a) => a.id === animalId) || null
  }

  // Données de l'animal et de l'adoptant pour la demande sélectionnée
  const animalSelectionne = demandeSelectionnee
    ? trouverAnimal(demandeSelectionnee.animalId)
    : null

  const nomAdoptantSelectionne = demandeSelectionnee
    ? demandeSelectionnee.nomAdoptant || demandeSelectionnee.prenomAdoptant
      ? `${demandeSelectionnee.prenomAdoptant || ''} ${demandeSelectionnee.nomAdoptant || ''}`.trim()
      : `Candidat #${demandeSelectionnee.adoptantId}`
    : ''

  const imageAnimalSelectionne =
    animalSelectionne?.photoUrl ||
    'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80'

  const especeEtRaceSelectionne = animalSelectionne
    ? `${formaterEspece(animalSelectionne.espece)} • ${animalSelectionne.race || 'Mixte'}`
    : 'Animal'

  return (
    <main className="flex-1 flex flex-col pt-24 px-6 md:px-10 pb-16 max-w-7xl mx-auto w-full">
      <div className="w-full flex flex-col">
        {notification && (
          <div className="mb-6">
            <Notification
              type={notification.type}
              message={notification.texte}
              onFermer={() => setNotification(null)}
            />
          </div>
        )}

        {/* Title & Header Area */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-[32px] font-bold text-[#342E2B] tracking-[-0.015em] mb-1 leading-tight">
              Gestion des demandes d'adoption
            </h1>
            <p className="text-[15px] text-[#8D7B74] leading-relaxed">
              Consultez les demandes d’adoption, examinez les motivations des adoptants et gérez les décisions du refuge.
            </p>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8 w-full">
          {/* DEMANDES EN ATTENTE */}
          <div className="bg-white border border-[#F0E6E0] rounded-2xl p-5 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8D7B74]">
                DEMANDES EN ATTENTE
              </span>
              <span className="text-[30px] font-bold leading-none mt-2 text-[#342E2B]">
                {stats.enAttente}
              </span>
              <p className="text-[12px] text-[#8D7B74] mt-1.5">
                Demandes nécessitant une décision
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[22px] text-[#C65335]">
                hourglass_empty
              </span>
            </div>
          </div>

          {/* DEMANDES TRAITÉES */}
          <div className="bg-white border border-[#F0E6E0] rounded-2xl p-5 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8D7B74]">
                DEMANDES TRAITÉES
              </span>
              <span className="text-[30px] font-bold leading-none mt-2 text-[#342E2B]">
                {stats.traitees}
              </span>
              <p className="text-[12px] text-[#8D7B74] mt-1.5">
                Demandes acceptées ou refusées
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[22px] text-[#C65335]">
                assignment_turned_in
              </span>
            </div>
          </div>

          {/* ADOPTIONS ACCEPTÉES */}
          <div className="bg-white border border-[#F0E6E0] rounded-2xl p-5 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8D7B74]">
                ADOPTIONS ACCEPTÉES
              </span>
              <span className="text-[30px] font-bold leading-none mt-2 text-[#342E2B]">
                {stats.acceptees}
              </span>
              <p className="text-[12px] text-[#8D7B74] mt-1.5">
                Candidatures validées
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <RafiqLogoIcon className="w-[22px] h-[22px] fill-current" />
            </div>
          </div>
        </div>

        {chargement ? (
          <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
            <span className="material-symbols-outlined text-[32px] animate-spin text-[#C65335]">
              progress_activity
            </span>
            <span className="text-sm font-medium text-[#8D7B74]">
              Chargement des dossiers d'adoption...
            </span>
          </div>
        ) : (
          /* MASTER-DETAIL 2-COLUMN VIEW */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start w-full">
            {/* Left Column: Master List (lg:col-span-5) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              {/* Section 1: Demandes en attente */}
              <section>
                <h2 className="text-lg font-semibold text-[#342E2B] mb-3">
                  Demandes en attente
                </h2>

                {demandesEnAttente.length === 0 ? (
                  <div className="border border-dashed border-[#dec0b8] rounded-2xl p-6 text-center bg-white/70 shadow-sm">
                    <div className="w-10 h-10 mx-auto rounded-full bg-[#f7ece7] flex items-center justify-center mb-2 text-[#c65335]">
                      <span className="material-symbols-outlined text-[20px]">inbox</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#2b2118]">
                      Aucune demande en attente
                    </h3>
                    <p className="text-xs text-[#786b62] mt-0.5 max-w-xs mx-auto">
                      Toutes les demandes d'adoption ont été traitées.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {demandesEnAttente.map((demande) => {
                      const animal = trouverAnimal(demande.animalId)
                      const isSelected = demandeSelectionnee?.id === demande.id
                      const nomAdoptant =
                        demande.nomAdoptant || demande.prenomAdoptant
                          ? `${demande.prenomAdoptant || ''} ${demande.nomAdoptant || ''}`.trim()
                          : `Candidat #${demande.adoptantId}`

                      const imageAnimal =
                        animal?.photoUrl ||
                        'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80'

                      const especeEtRace = animal
                        ? `${formaterEspece(animal.espece)} • ${animal.race || 'Mixte'}`
                        : 'Animal'

                      const activeClass = isSelected
                        ? 'border-2 border-[#C65335] bg-[#FFF8F5] shadow-sm'
                        : 'bg-white border border-[#F0E6E0] shadow-sm hover:border-[#C65335]/40'

                      return (
                        <article
                          key={demande.id}
                          onClick={() => setDemandeSelectionneeId(demande.id)}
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
                          {getStatusBadge(demande.statut)}
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* Section 2: Historique des demandes traitées */}
              <section>
                <h2 className="text-lg font-semibold text-[#342E2B] mt-6 mb-3">
                  Historique des demandes traitées
                </h2>

                {demandesTraitees.length === 0 ? (
                  <div className="border border-dashed border-[#dec0b8] rounded-2xl p-6 text-center bg-white/70 shadow-sm">
                    <div className="w-10 h-10 mx-auto rounded-full bg-[#f7ece7] flex items-center justify-center mb-2 text-[#8b716b]">
                      <span className="material-symbols-outlined text-[20px]">assignment</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#2b2118]">
                      Aucune demande traitée pour le moment
                    </h3>
                    <p className="text-xs text-[#786b62] mt-0.5 max-w-xs mx-auto">
                      Les demandes acceptées ou refusées apparaîtront ici.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {demandesTraitees.map((demande) => {
                      const animal = trouverAnimal(demande.animalId)
                      const isSelected = demandeSelectionnee?.id === demande.id
                      const nomAdoptant =
                        demande.nomAdoptant || demande.prenomAdoptant
                          ? `${demande.prenomAdoptant || ''} ${demande.nomAdoptant || ''}`.trim()
                          : `Candidat #${demande.adoptantId}`

                      const imageAnimal =
                        animal?.photoUrl ||
                        'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80'

                      const especeEtRace = animal
                        ? `${formaterEspece(animal.espece)} • ${animal.race || 'Mixte'}`
                        : 'Animal'

                      const activeClass = isSelected
                        ? 'border-2 border-[#C65335] bg-[#FFF8F5] shadow-sm'
                        : 'bg-white border border-[#F0E6E0] shadow-sm hover:border-[#C65335]/40'

                      return (
                        <article
                          key={demande.id}
                          onClick={() => setDemandeSelectionneeId(demande.id)}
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
                          {getStatusBadge(demande.statut)}
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: Detail Panel (lg:col-span-7) */}
            <div className="lg:col-span-7 sticky top-24">
              <div className="bg-white rounded-2xl border border-[#F0E6E0] p-6 shadow-[0_1px_4px_rgba(52,46,43,0.04)] flex flex-col">
                {demandeSelectionnee ? (
                  <>
                    {/* Header with selected animal */}
                    <div className="flex items-center gap-4">
                      <img
                        src={imageAnimalSelectionne}
                        alt={animalSelectionne?.nom || 'Animal'}
                        className="w-16 h-16 rounded-2xl object-cover border border-[#F0E6E0] shrink-0 shadow-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="text-2xl font-bold text-[#342E2B] leading-tight">
                          {animalSelectionne?.nom || `Animal #${demandeSelectionnee.animalId}`}
                        </h3>
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span className="text-xs bg-[#FBF5F2] text-[#8D7B74] px-2.5 py-0.5 rounded-full font-medium border border-[#F1E6E1]">
                            {especeEtRaceSelectionne}
                          </span>
                          {getStatusBadge(demandeSelectionnee.statut)}
                        </div>
                      </div>
                    </div>

                    {/* Separator */}
                    <div className="border-b border-[#F0E6E0] my-5" />

                    {/* Adopter profile info */}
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
                            {nomAdoptantSelectionne}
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
                            {formaterDate(demandeSelectionnee.dateDemande)}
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
                            {demandeSelectionnee.emailAdoptant || 'Non renseignée'}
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
                            {demandeSelectionnee.telephoneAdoptant || 'Non renseigné'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Motivation quote box */}
                    <div className="mb-5">
                      <span className="block text-xs uppercase font-semibold text-[#8D7B74] tracking-wider mb-2">
                        Motif &amp; Cadre de vie déclaré
                      </span>
                      <div className="bg-[#FFF8F5] border border-[#F0E6E0] rounded-xl p-4 text-[#57423C] text-sm italic leading-relaxed">
                        « {demandeSelectionnee.motif || 'Aucun message de motivation précisé.'} »
                      </div>
                    </div>

                    {/* Action buttons */}
                    {demandeSelectionnee.statut === 'EN_ATTENTE' ? (
                      <div className="pt-5 border-t border-[#F0E6E0] flex items-center gap-3">
                        <button
                          type="button"
                          disabled={actionEnCours === demandeSelectionnee.id}
                          onClick={() => changerStatut(demandeSelectionnee.id, 'ACCEPTEE')}
                          className="bg-[#C65335] hover:bg-[#B44629] text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer text-sm disabled:opacity-50"
                        >
                          Accepter
                        </button>
                        <button
                          type="button"
                          disabled={actionEnCours === demandeSelectionnee.id}
                          onClick={() => changerStatut(demandeSelectionnee.id, 'REFUSEE')}
                          className="border border-[#EADCD4] text-[#57423C] hover:bg-[#F0E6E0]/50 font-medium px-5 py-2.5 rounded-xl transition-all cursor-pointer text-sm disabled:opacity-50"
                        >
                          Refuser
                        </button>
                      </div>
                    ) : (
                      <div className="pt-5 border-t border-[#F0E6E0] flex items-center gap-3">
                        <button
                          type="button"
                          disabled={actionEnCours === demandeSelectionnee.id}
                          onClick={() => changerStatut(demandeSelectionnee.id, 'EN_ATTENTE')}
                          className="border border-[#EADCD4] text-[#57423C] hover:bg-[#F0E6E0]/50 font-medium px-5 py-2.5 rounded-xl transition-all inline-flex items-center gap-2 cursor-pointer text-sm disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-[18px]">undo</span>
                          <span>Remettre en attente</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-12 text-center text-[#8D7B74]">
                    <p>Sélectionnez une demande pour voir les détails.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
