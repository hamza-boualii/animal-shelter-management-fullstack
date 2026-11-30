import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAnimaux } from '../../hooks/useAnimaux'
import { useDossiersMedicaux } from '../../hooks/useDossiersMedicaux'
import { animauxApi } from '../../api/animauxApi'
import Notification from '../../components/ui/Notification'
import RafiqLogoIcon from '../../components/ui/RafiqLogoIcon'
import PageHeader from '../../components/shared/PageHeader'
import StatCard from '../../components/shared/StatCard'
import ChargementPage from '../../components/shared/ChargementPage'
import AnimalCard from '../../components/personnel/animaux/AnimalCard'
import AnimalFilters from '../../components/personnel/animaux/AnimalFilters'
import AnimalFormModal from '../../components/personnel/animaux/AnimalFormModal'
import AnimalDeleteModal from '../../components/personnel/animaux/AnimalDeleteModal'
import AnimalDetailModal from '../../components/personnel/animaux/AnimalDetailModal'

export default function GestionAnimauxPage() {
  const navigate = useNavigate()
  const { tousLesAnimaux, chargement, creerAnimal, modifierAnimal, supprimerAnimal } = useAnimaux()
  const { dossiers } = useDossiersMedicaux()

  const [recherche, setRecherche] = useState('')
  const [filtreActif, setFiltreActif] = useState('all')

  const [notification, setNotification] = useState(null)
  const [actionEnCours, setActionEnCours] = useState(false)

  const [modalFormOuvert, setModalFormOuvert] = useState(false)
  const [animalEnEdition, setAnimalEnEdition] = useState(null)
  const [formDonnees, setFormDonnees] = useState({
    nom: '',
    espece: 'Chien',
    race: '',
    age: '',
    sexe: 'Mâle',
    poids: '',
    statut: 'DISPONIBLE',
    description: '',
    photoUrl: '',
  })
  const [fichierPhoto, setFichierPhoto] = useState(null)

  const [animalASupprimer, setAnimalASupprimer] = useState(null)
  const [animalDetail, setAnimalDetail] = useState(null)

  const stats = useMemo(() => {
    const total = tousLesAnimaux.length
    const enAttente = tousLesAnimaux.filter(
      (a) => a.statut === 'EN_ATTENTE' || a.statut === 'EN_ATTENTE_ADOPTION'
    ).length
    const enSoins = tousLesAnimaux.filter((a) => a.statut === 'EN_SOIN').length
    return { total, enAttente, enSoins }
  }, [tousLesAnimaux])

  const animauxFiltres = useMemo(() => {
    return tousLesAnimaux.filter((a) => {
      const q = recherche.toLowerCase().trim()
      const correspondRecherche =
        !q ||
        a.nom?.toLowerCase().includes(q) ||
        a.race?.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q)

      if (!correspondRecherche) return false

      if (filtreActif === 'all') return true
      if (filtreActif === 'Chien') return a.espece?.toLowerCase() === 'chien'
      if (filtreActif === 'Chat') return a.espece?.toLowerCase() === 'chat'
      if (filtreActif === 'DISPONIBLE') return a.statut === 'DISPONIBLE'
      if (filtreActif === 'EN ATTENTE')
        return a.statut === 'EN_ATTENTE' || a.statut === 'EN_ATTENTE_ADOPTION'
      if (filtreActif === 'EN SOINS') return a.statut === 'EN_SOIN'
      if (filtreActif === 'ADOPTÉ') return a.statut === 'ADOPTE'

      return true
    })
  }, [tousLesAnimaux, recherche, filtreActif])

  const ouvrirAjout = () => {
    setAnimalEnEdition(null)
    setFormDonnees({
      nom: '',
      espece: 'Chien',
      race: '',
      age: '',
      sexe: 'Mâle',
      poids: '',
      statut: 'DISPONIBLE',
      description: '',
      photoUrl: '',
    })
    setFichierPhoto(null)
    setModalFormOuvert(true)
  }

  const ouvrirEdition = (animal) => {
    setAnimalEnEdition(animal)
    setFormDonnees({
      nom: animal.nom || '',
      espece: animal.espece || 'Chien',
      race: animal.race || '',
      age: animal.age || '',
      sexe: animal.sexe || animal.genre || 'Mâle',
      poids: animal.poids || '',
      statut:
        animal.statut === 'EN_SOIN'
          ? 'EN SOINS'
          : animal.statut === 'EN_ATTENTE_ADOPTION'
            ? 'EN ATTENTE'
            : animal.statut === 'ADOPTE'
              ? 'ADOPTÉ'
              : animal.statut || 'DISPONIBLE',
      description: animal.description || '',
      photoUrl: animal.photoUrl || '',
    })
    setFichierPhoto(null)
    setModalFormOuvert(true)
  }

  const soumettreFormulaire = async (e) => {
    e.preventDefault()
    setActionEnCours(true)
    try {
      let urlImage = formDonnees.photoUrl

      if (fichierPhoto) {
        try {
          const resUpload = await animauxApi.televerserPhoto(fichierPhoto)
          if (resUpload?.imageUrl || resUpload?.url) {
            urlImage = resUpload.imageUrl || resUpload.url
          }
        } catch (uploadErr) {
          console.warn('Téléversement échoué, poursuite avec URL existante', uploadErr)
        }
      }

      let statutBackend = formDonnees.statut
      if (statutBackend === 'EN SOINS') statutBackend = 'EN_SOIN'
      else if (statutBackend === 'EN ATTENTE') statutBackend = 'EN_ATTENTE_ADOPTION'
      else if (statutBackend === 'ADOPTÉ') statutBackend = 'ADOPTE'

      const payload = {
        nom: formDonnees.nom,
        espece: formDonnees.espece,
        race: formDonnees.race,
        age: formDonnees.age,
        sexe: formDonnees.sexe,
        poids: formDonnees.poids ? parseFloat(formDonnees.poids) : null,
        statut: statutBackend,
        description: formDonnees.description,
        photoUrl: urlImage,
      }

      if (animalEnEdition) {
        await modifierAnimal(animalEnEdition.id, payload)
        setNotification({ type: 'succes', texte: `La fiche de ${formDonnees.nom} a été modifiée.` })
      } else {
        await creerAnimal(payload)
        setNotification({ type: 'succes', texte: `${formDonnees.nom} a été ajouté avec succès au sanctuaire.` })
      }

      setModalFormOuvert(false)
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || "Erreur lors de l'enregistrement de l'animal." })
    } finally {
      setActionEnCours(false)
    }
  }

  const confirmerSuppression = async () => {
    if (!animalASupprimer) return
    setActionEnCours(true)
    try {
      await supprimerAnimal(animalASupprimer.id)
      setNotification({ type: 'succes', texte: `${animalASupprimer.nom} a été retiré du sanctuaire.` })
      setAnimalASupprimer(null)
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || "Erreur lors de la suppression de l'animal." })
    } finally {
      setActionEnCours(false)
    }
  }

  const voirDossierComplet = (animal) => {
    const medDossier =
      dossiers.find((d) => Number(d.animalId) === Number(animal.id)) ||
      animal.dossierMedical ||
      null
    setAnimalDetail({
      animal,
      dossier: medDossier,
    })
  }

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
          titre="Gestion des animaux"
          description="Suivez, gérez et mettez à jour les profils, statuts et dossiers de soins des pensionnaires du sanctuaire."
          action={
            <button
              onClick={ouvrirAjout}
              type="button"
              className="bg-[#C65335] hover:bg-[#B44629] active:bg-[#9D3A20] text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 inline-flex items-center gap-2 cursor-pointer flex-shrink-0 self-start md:self-center"
            >
              <span className="material-symbols-outlined text-[20px]">add</span>
              <span>Ajouter un animal</span>
            </button>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8 w-full">
          <StatCard
            label="TOTAL DES PENSIONNAIRES"
            value={stats.total}
            sublabel="Résidents actuels du sanctuaire"
            icon={<RafiqLogoIcon className="w-[22px] h-[22px] fill-current" />}
          />
          <StatCard
            label="EN ATTENTE D'ADOPTION"
            value={stats.enAttente}
            sublabel="Dossiers en cours d'évaluation"
            icon="hourglass_empty"
          />
          <StatCard
            label="EN SOINS"
            value={stats.enSoins}
            sublabel="Suivi vétérinaire actif"
            icon="medical_services"
          />
        </div>
        <AnimalFilters
          recherche={recherche}
          filtreActif={filtreActif}
          onRechercheChange={setRecherche}
          onFiltreChange={setFiltreActif}
          total={animauxFiltres.length}
        />
        {chargement ? (
          <ChargementPage message="Chargement des pensionnaires..." />
        ) : animauxFiltres.length === 0 ? (
          <div className="text-center py-12 bg-white border border-[#EDE3DC] rounded-2xl p-6">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-[#FAF3EE] flex items-center justify-center text-[#C65335]">
              <span className="material-symbols-outlined text-[24px]">search_off</span>
            </div>
            <h3 className="text-base font-bold text-stone-800 mb-1">Aucun animal trouvé</h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Aucun résultat ne correspond à vos critères de recherche actuels. Essayez de réinitialiser vos filtres.
            </p>
            <button
              type="button"
              onClick={() => {
                setRecherche('')
                setFiltreActif('all')
              }}
              className="mt-4 px-3 py-1.5 bg-[#FAF0EB] text-[#C65335] text-xs font-semibold rounded-lg hover:bg-[#F6E3DB] transition cursor-pointer"
            >
              Réinitialiser la recherche
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {animauxFiltres.map((animal) => (
              <AnimalCard
                key={animal.id}
                animal={animal}
                onEdit={ouvrirEdition}
                onDelete={setAnimalASupprimer}
                onVoirDossier={voirDossierComplet}
              />
            ))}
          </div>
        )}

      </div>
      {modalFormOuvert && (
        <AnimalFormModal
          animalEnEdition={animalEnEdition}
          formDonnees={formDonnees}
          setFormDonnees={setFormDonnees}
          setFichierPhoto={setFichierPhoto}
          actionEnCours={actionEnCours}
          onClose={() => setModalFormOuvert(false)}
          onSubmit={soumettreFormulaire}
        />
      )}
      {animalASupprimer && (
        <AnimalDeleteModal
          animal={animalASupprimer}
          actionEnCours={actionEnCours}
          onCancel={() => setAnimalASupprimer(null)}
          onConfirm={confirmerSuppression}
          onClose={() => setAnimalASupprimer(null)}
        />
      )}
      {animalDetail && (
        <AnimalDetailModal
          animalDetail={animalDetail}
          onClose={() => setAnimalDetail(null)}
          navigate={navigate}
        />
      )}
    </main>
  )
}
