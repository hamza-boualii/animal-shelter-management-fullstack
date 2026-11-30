import { useState, useMemo, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useDossiersMedicaux } from '../../hooks/useDossiersMedicaux'
import { useAnimaux } from '../../hooks/useAnimaux'
import { dossiersMedicauxApi } from '../../api/dossiersMedicauxApi'
import { animauxApi } from '../../api/animauxApi'
import Notification from '../../components/ui/Notification'
import PageHeader from '../../components/shared/PageHeader'
import StatCard from '../../components/shared/StatCard'
import ChargementPage from '../../components/shared/ChargementPage'
import DossierFilters from '../../components/personnel/dossiers-medicaux/DossierFilters'
import MedicalDossierCard from '../../components/personnel/dossiers-medicaux/MedicalDossierCard'
import DossierDetailModal from '../../components/personnel/dossiers-medicaux/DossierDetailModal'
import DossierCreationModal from '../../components/personnel/dossiers-medicaux/DossierCreationModal'
import DossierEditionModal from '../../components/personnel/dossiers-medicaux/DossierEditionModal'
import DossierDeleteModal from '../../components/personnel/dossiers-medicaux/DossierDeleteModal'
import PhotoAgrandieModal from '../../components/personnel/dossiers-medicaux/PhotoAgrandieModal'

export default function DossiersMedicauxPage() {
  const { dossiers, chargement, creerDossier, modifierDossier, supprimerDossier } =
    useDossiersMedicaux()
  const { tousLesAnimaux } = useAnimaux()

  const [recherche, setRecherche] = useState('')
  const [especeFiltre, setEspeceFiltre] = useState('all')
  const [notification, setNotification] = useState(null)
  const [actionEnCours, setActionEnCours] = useState(false)

  const [vueDossier, setVueDossier] = useState(null)
  const [modalCreation, setModalCreation] = useState(false)
  const [modalEdition, setModalEdition] = useState(null)
  const [dossierASupprimer, setDossierASupprimer] = useState(null)
  const [photoAgrandie, setPhotoAgrandie] = useState(null)

  const [nouveauDossier, setNouveauDossier] = useState({
    animalId: '',
    sterilise: true,
    allergies: '',
    vaccins: '',
    traitementsEnCours: '',
    description: '',
    photoUrls: '',
    documentUrls: '',
  })

  const [editionDossier, setEditionDossier] = useState({
    sterilise: true,
    allergies: '',
    vaccins: '',
    traitementsEnCours: '',
    description: '',
    photoUrls: '',
    documentUrls: '',
  })

  const [fichiersDocuments, setFichiersDocuments] = useState([])
  const [fichiersPhotos, setFichiersPhotos] = useState([])

  const location = useLocation()
  const navigationTraiteeRef = useRef(null)

  const dossiersEnrichis = useMemo(() => {
    return dossiers.map((d) => {
      const animal = tousLesAnimaux.find((a) => a.id === d.animalId)
      return {
        ...d,
        animal: animal || {
          nom: `Animal #${d.animalId}`,
          espece: 'Chien',
          race: 'Mixte',
          age: '—',
          sexe: 'Mâle',
          poids: d.poids || '—',
          photoUrl: '',
        },
      }
    })
  }, [dossiers, tousLesAnimaux])

  useEffect(() => {
    if (chargement) return

    const params = new URLSearchParams(location.search)
    const targetAnimalId = params.get('animalId') || location.state?.animalId
    const targetDossierId = params.get('dossierId') || location.state?.ouvrirDossierId || location.state?.dossierId
    const targetCreerId = params.get('creerAnimalId') || location.state?.creerPourAnimalId

    if (!targetAnimalId && !targetDossierId && !targetCreerId) return

    const navKey = `${location.key}_${location.search}_${targetAnimalId || ''}_${targetDossierId || ''}_${targetCreerId || ''}`
    if (navigationTraiteeRef.current === navKey) return

    if (targetCreerId) {
      navigationTraiteeRef.current = navKey
      setTimeout(() => {
        setNouveauDossier((prev) => ({
          ...prev,
          animalId: String(targetCreerId),
        }))
        setModalCreation(true)
      }, 0)
      return
    }

    if (dossiersEnrichis.length > 0 || !chargement) {
      let cible = null
      if (targetAnimalId) {
        cible = dossiersEnrichis.find((d) => Number(d.animalId) === Number(targetAnimalId))
      }
      if (!cible && targetDossierId) {
        cible = dossiersEnrichis.find((d) => Number(d.id) === Number(targetDossierId))
      }

      navigationTraiteeRef.current = navKey

      if (cible) {
        setTimeout(() => setVueDossier(cible), 0)
      } else if (targetAnimalId) {
        setTimeout(() => {
          setNotification({
            type: 'erreur',
            texte: "Aucun dossier médical n'a été trouvé pour cet animal. Vous pouvez en créer un dès maintenant.",
          })
          setNouveauDossier((prev) => ({
            ...prev,
            animalId: String(targetAnimalId),
          }))
          setModalCreation(true)
        }, 0)
      } else if (targetDossierId) {
        setTimeout(() => {
          setNotification({
            type: 'erreur',
            texte: "Le dossier médical demandé est introuvable.",
          })
        }, 0)
      }
    }
  }, [location.state, location.key, location.search, chargement, dossiersEnrichis])

  const dossierAffiche = useMemo(() => {
    if (!vueDossier) return null
    return (
      dossiersEnrichis.find((d) => Number(d.id) === Number(vueDossier.id)) ||
      vueDossier
    )
  }, [vueDossier, dossiersEnrichis])

  const animauxSansDossier = useMemo(() => {
    const idsAvecDossier = new Set(dossiers.map((d) => d.animalId))
    return tousLesAnimaux.filter((a) => !idsAvecDossier.has(a.id))
  }, [tousLesAnimaux, dossiers])

  const stats = useMemo(() => {
    const total = dossiers.length
    const sansDossier = animauxSansDossier.length
    return { total, sansDossier }
  }, [dossiers, animauxSansDossier])

  const dossiersFiltres = useMemo(() => {
    return dossiersEnrichis.filter((d) => {
      const q = recherche.toLowerCase().trim()
      const correspondRecherche =
        !q ||
        d.animal.nom?.toLowerCase().includes(q) ||
        d.animal.race?.toLowerCase().includes(q) ||
        d.allergies?.toLowerCase().includes(q) ||
        d.vaccins?.toLowerCase().includes(q) ||
        d.traitementsEnCours?.toLowerCase().includes(q)

      if (!correspondRecherche) return false

      if (especeFiltre === 'all') return true
      if (especeFiltre === 'Chien') return d.animal.espece?.toLowerCase() === 'chien'
      if (especeFiltre === 'Chat') return d.animal.espece?.toLowerCase() === 'chat'

      return true
    })
  }, [dossiersEnrichis, recherche, especeFiltre])

  const televerserFichiers = async (documents, photos) => {
    const docsUrls = []
    const imgUrls = []

    for (const doc of documents) {
      try {
        const res = await dossiersMedicauxApi.televerserDocument(doc)
        if (res?.documentUrl || res?.url) docsUrls.push(res.documentUrl || res.url)
      } catch (e) {
        console.warn('Erreur téléversement document', e)
      }
    }

    for (const img of photos) {
      try {
        const res = await animauxApi.televerserPhoto(img)
        if (res?.imageUrl || res?.url) imgUrls.push(res.imageUrl || res.url)
      } catch (e) {
        console.warn('Erreur téléversement photo', e)
      }
    }

    return { docsUrls, imgUrls }
  }

  const soumettreCreation = async (e) => {
    e.preventDefault()
    if (!nouveauDossier.animalId) {
      setNotification({ type: 'erreur', texte: 'Veuillez sélectionner un pensionnaire.' })
      return
    }

    setActionEnCours(true)
    try {
      const { docsUrls, imgUrls } = await televerserFichiers(fichiersDocuments, fichiersPhotos)

      const docFinal = [
        ...docsUrls,
        ...(nouveauDossier.documentUrls
          ? nouveauDossier.documentUrls.split('\n').filter(Boolean)
          : []),
      ].join('\n')

      const photoFinal = [
        ...imgUrls,
        ...(nouveauDossier.photoUrls
          ? nouveauDossier.photoUrls.split('\n').filter(Boolean)
          : []),
      ].join('\n')

      const payload = {
        animalId: parseInt(nouveauDossier.animalId, 10),
        sterilise:
          nouveauDossier.sterilise !== null && nouveauDossier.sterilise !== undefined
            ? nouveauDossier.sterilise
            : null,
        allergies: nouveauDossier.allergies,
        vaccins: nouveauDossier.vaccins,
        traitementsEnCours: nouveauDossier.traitementsEnCours,
        description: nouveauDossier.description,
        documentUrls: docFinal,
        photoUrls: photoFinal,
      }

      await creerDossier(payload)
      setNotification({ type: 'succes', texte: 'Dossier médical créé avec succès.' })
      setModalCreation(false)
      setFichiersDocuments([])
      setFichiersPhotos([])
      setNouveauDossier({
        animalId: '',
        sterilise: true,
        allergies: '',
        vaccins: '',
        traitementsEnCours: '',
        description: '',
        photoUrls: '',
        documentUrls: '',
      })
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || 'Erreur lors de la création.' })
    } finally {
      setActionEnCours(false)
    }
  }

  const ouvrirEdition = (dossier) => {
    setModalEdition(dossier)
    setEditionDossier({
      sterilise:
        dossier.sterilise !== null && dossier.sterilise !== undefined
          ? dossier.sterilise
          : null,
      allergies: dossier.allergies || '',
      vaccins: dossier.vaccins || dossier.vaccinations || '',
      traitementsEnCours: dossier.traitementsEnCours || '',
      description: dossier.description || dossier.observations || '',
      photoUrls: dossier.photoUrls || '',
      documentUrls: dossier.documentUrls || '',
    })
    setFichiersDocuments([])
    setFichiersPhotos([])
  }

  const soumettreEdition = async (e) => {
    e.preventDefault()
    if (!modalEdition) return

    setActionEnCours(true)
    try {
      const { docsUrls, imgUrls } = await televerserFichiers(fichiersDocuments, fichiersPhotos)

      const docFinal = [
        ...docsUrls,
        ...(editionDossier.documentUrls
          ? editionDossier.documentUrls.split('\n').filter(Boolean)
          : []),
      ].join('\n')

      const photoFinal = [
        ...imgUrls,
        ...(editionDossier.photoUrls
          ? editionDossier.photoUrls.split('\n').filter(Boolean)
          : []),
      ].join('\n')

      const payload = {
        animalId: modalEdition.animalId,
        sterilise:
          editionDossier.sterilise !== null && editionDossier.sterilise !== undefined
            ? editionDossier.sterilise
            : null,
        allergies: editionDossier.allergies,
        vaccins: editionDossier.vaccins,
        traitementsEnCours: editionDossier.traitementsEnCours,
        description: editionDossier.description,
        documentUrls: docFinal,
        photoUrls: photoFinal,
      }

      await modifierDossier(modalEdition.id, payload)
      setNotification({
        type: 'succes',
        texte: `Le dossier médical de ${modalEdition.animal.nom} a été mis à jour.`,
      })
      setModalEdition(null)

      if (vueDossier && vueDossier.id === modalEdition.id) {
        setVueDossier({ ...vueDossier, ...payload })
      }
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || 'Erreur lors de la modification.' })
    } finally {
      setActionEnCours(false)
    }
  }

  const confirmerSuppression = async () => {
    if (!dossierASupprimer) return
    setActionEnCours(true)
    try {
      await supprimerDossier(dossierASupprimer.id)
      setNotification({
        type: 'succes',
        texte: `Le dossier médical de ${dossierASupprimer.animal.nom} a été supprimé.`,
      })
      setDossierASupprimer(null)
      if (vueDossier?.id === dossierASupprimer.id) setVueDossier(null)
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || 'Erreur lors de la suppression.' })
    } finally {
      setActionEnCours(false)
    }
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
          titre="Gestion des dossiers médicaux"
          description="Consultez, enregistrez et coordonnez le suivi clinique et vaccinal de vos pensionnaires au sanctuaire."
          action={
            <button
              type="button"
              onClick={() => setModalCreation(true)}
              className="bg-[#C65335] hover:bg-[#B44629] active:bg-[#9D3A20] text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 inline-flex items-center gap-2 cursor-pointer flex-shrink-0 self-start md:self-center"
            >
              <span className="material-symbols-outlined text-[20px]">add</span>
              <span>Ajouter un dossier</span>
            </button>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8 w-full">
          <StatCard
            label="TOTAL DES DOSSIERS"
            value={stats.total}
            sublabel="Dossiers actifs répertoriés"
            icon="description"
          />
          <StatCard
            label="ANIMAUX SANS DOSSIER"
            value={stats.sansDossier}
            sublabel="Pensionnaires à régulariser"
            icon="close"
          />
        </div>
        {!chargement && dossiers.length > 0 && (
          <DossierFilters
            recherche={recherche}
            especeFiltre={especeFiltre}
            onRechercheChange={setRecherche}
            onEspeceChange={setEspeceFiltre}
          />
        )}
        {chargement ? (
          <ChargementPage message="Chargement des dossiers médicaux..." />
        ) : dossiers.length === 0 ? (

          <div className="bg-white rounded-3xl p-space-xl text-center shadow-[0_1px_3px_rgba(52,46,43,0.04)] my-space-lg border border-[#F0E6E0]">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#FAF3EE] flex items-center justify-center text-[#8D7B74] mb-space-sm">
              <span className="material-symbols-outlined text-[28px]">medical_services</span>
            </div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">
              Aucun dossier médical enregistré pour le moment.
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1 max-w-md mx-auto">
              Commencez par ajouter le dossier clinique d'un pensionnaire pour suivre ses vaccinations et soins.
            </p>
          </div>
        ) : dossiersFiltres.length === 0 ? (

          <div className="bg-white rounded-3xl p-space-xl text-center shadow-[0_1px_3px_rgba(52,46,43,0.04)] my-space-lg border border-[#F0E6E0]">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#FAF3EE] flex items-center justify-center text-[#8D7B74] mb-space-sm">
              <span className="material-symbols-outlined text-[28px]">search_off</span>
            </div>
            <h3 className="font-headline-sm text-headline-sm text-on-surface font-bold">
              Aucun dossier médical correspondant.
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1 max-w-md mx-auto">
              Aucun dossier ne correspond à vos critères de recherche actuels.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-space-sm">
            {dossiersFiltres.map((dossier) => (
              <MedicalDossierCard
                key={dossier.id}
                dossier={dossier}
                onVoir={setVueDossier}
                onEdit={ouvrirEdition}
                onDelete={setDossierASupprimer}
              />
            ))}
          </div>
        )}
      </div>
      {dossierAffiche && (
        <DossierDetailModal
          dossier={dossierAffiche}
          onClose={() => setVueDossier(null)}
          onEdit={ouvrirEdition}
          onPhotoAgrandie={setPhotoAgrandie}
        />
      )}
      {modalCreation && (
        <DossierCreationModal
          nouveauDossier={nouveauDossier}
          setNouveauDossier={setNouveauDossier}
          animauxSansDossier={animauxSansDossier}
          setFichiersDocuments={setFichiersDocuments}
          setFichiersPhotos={setFichiersPhotos}
          actionEnCours={actionEnCours}
          onClose={() => setModalCreation(false)}
          onSubmit={soumettreCreation}
        />
      )}
      {modalEdition && (
        <DossierEditionModal
          modalEdition={modalEdition}
          editionDossier={editionDossier}
          setEditionDossier={setEditionDossier}
          setFichiersDocuments={setFichiersDocuments}
          setFichiersPhotos={setFichiersPhotos}
          actionEnCours={actionEnCours}
          onClose={() => setModalEdition(null)}
          onSubmit={soumettreEdition}
        />
      )}
      {dossierASupprimer && (
        <DossierDeleteModal
          dossier={dossierASupprimer}
          actionEnCours={actionEnCours}
          onCancel={() => setDossierASupprimer(null)}
          onConfirm={confirmerSuppression}
        />
      )}
      {photoAgrandie && (
        <PhotoAgrandieModal
          photo={photoAgrandie}
          onClose={() => setPhotoAgrandie(null)}
        />
      )}
    </main>
  )
}
