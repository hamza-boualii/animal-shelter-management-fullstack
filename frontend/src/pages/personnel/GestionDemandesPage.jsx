import { useState, useMemo } from 'react'
import { useDemandes } from '../../hooks/useDemandes'
import { useAnimaux } from '../../hooks/useAnimaux'
import { ESPECES } from '../../utils/constantes'
import Notification from '../../components/ui/Notification'
import RafiqLogoIcon from '../../components/ui/RafiqLogoIcon'
import PageHeader from '../../components/shared/PageHeader'
import StatCard from '../../components/shared/StatCard'
import ChargementPage from '../../components/shared/ChargementPage'
import DemandeListItem from '../../components/personnel/demandes/DemandeListItem'
import DemandeDetailPanel from '../../components/personnel/demandes/DemandeDetailPanel'

function formaterEspece(espece) {
  if (!espece) return 'Espèce'
  const cle = String(espece).trim().toUpperCase()
  if (ESPECES[cle]?.label) return ESPECES[cle].label
  return espece.charAt(0).toUpperCase() + espece.slice(1).toLowerCase()
}

export default function GestionDemandesPage() {
  const { demandes, chargement, modifierStatut } = useDemandes()
  const { tousLesAnimaux } = useAnimaux()

  const [notification, setNotification] = useState(null)
  const [actionEnCours, setActionEnCours] = useState(null)
  const [demandeSelectionneeId, setDemandeSelectionneeId] = useState(null)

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

  const trouverAnimal = (animalId) => {
    return tousLesAnimaux.find((a) => a.id === animalId) || null
  }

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

  const iconWrapperDemandes = 'w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 text-[#C65335]'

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
        <PageHeader
          titre="Gestion des demandes d'adoption"
          description="Consultez les demandes d’adoption, examinez les motivations des adoptants et gérez les décisions du refuge."
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8 w-full">
          <StatCard
            label="DEMANDES EN ATTENTE"
            value={stats.enAttente}
            sublabel="Demandes nécessitant une décision"
            icon="hourglass_empty"
            containerClassName="p-5"
            innerClassName="flex flex-col"
            labelClassName="text-[11px] font-semibold uppercase tracking-wider text-[#8D7B74]"
            valueClassName="text-[30px] font-bold leading-none mt-2 text-[#342E2B]"
            sublabelClassName="text-[12px] text-[#8D7B74] mt-1.5"
            sublabelTag="p"
            iconWrapperClassName={iconWrapperDemandes}
          />
          <StatCard
            label="DEMANDES TRAITÉES"
            value={stats.traitees}
            sublabel="Demandes acceptées ou refusées"
            icon="assignment_turned_in"
            containerClassName="p-5"
            innerClassName="flex flex-col"
            labelClassName="text-[11px] font-semibold uppercase tracking-wider text-[#8D7B74]"
            valueClassName="text-[30px] font-bold leading-none mt-2 text-[#342E2B]"
            sublabelClassName="text-[12px] text-[#8D7B74] mt-1.5"
            sublabelTag="p"
            iconWrapperClassName={iconWrapperDemandes}
          />
          <StatCard
            label="ADOPTIONS ACCEPTÉES"
            value={stats.acceptees}
            sublabel="Candidatures validées"
            icon={<RafiqLogoIcon className="w-[22px] h-[22px] fill-current" />}
            containerClassName="p-5"
            innerClassName="flex flex-col"
            labelClassName="text-[11px] font-semibold uppercase tracking-wider text-[#8D7B74]"
            valueClassName="text-[30px] font-bold leading-none mt-2 text-[#342E2B]"
            sublabelClassName="text-[12px] text-[#8D7B74] mt-1.5"
            sublabelTag="p"
            iconWrapperClassName="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]"
          />
        </div>

        {chargement ? (
          <ChargementPage message="Chargement des dossiers d'adoption..." />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start w-full">
            <div className="lg:col-span-5 flex flex-col gap-6">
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

                      return (
                        <DemandeListItem
                          key={demande.id}
                          demande={demande}
                          animal={animal}
                          nomAdoptant={nomAdoptant}
                          imageAnimal={imageAnimal}
                          especeEtRace={especeEtRace}
                          isSelected={isSelected}
                          onSelect={setDemandeSelectionneeId}
                        />
                      )
                    })}
                  </div>
                )}
              </section>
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

                      return (
                        <DemandeListItem
                          key={demande.id}
                          demande={demande}
                          animal={animal}
                          nomAdoptant={nomAdoptant}
                          imageAnimal={imageAnimal}
                          especeEtRace={especeEtRace}
                          isSelected={isSelected}
                          onSelect={setDemandeSelectionneeId}
                        />
                      )
                    })}
                  </div>
                )}
              </section>
            </div>
            <div className="lg:col-span-7 sticky top-24">
              {demandeSelectionnee ? (
                <DemandeDetailPanel
                  demande={demandeSelectionnee}
                  animal={animalSelectionne}
                  imageAnimal={imageAnimalSelectionne}
                  especeEtRace={especeEtRaceSelectionne}
                  nomAdoptant={nomAdoptantSelectionne}
                  actionEnCours={actionEnCours}
                  onChangerStatut={changerStatut}
                />
              ) : (
                <div className="bg-white rounded-2xl border border-[#F0E6E0] p-6 shadow-[0_1px_4px_rgba(52,46,43,0.04)] flex flex-col">
                  <div className="py-12 text-center text-[#8D7B74]">
                    <p>Sélectionnez une demande pour voir les détails.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
