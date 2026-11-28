import { useState, useMemo, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useDossiersMedicaux } from '../../hooks/useDossiersMedicaux'
import { useAnimaux } from '../../hooks/useAnimaux'
import { dossiersMedicauxApi } from '../../api/dossiersMedicauxApi'
import { animauxApi } from '../../api/animauxApi'
import Notification from '../../components/ui/Notification'

export default function DossiersMedicauxPage() {
  const { dossiers, chargement, creerDossier, modifierDossier, supprimerDossier } =
    useDossiersMedicaux()
  const { tousLesAnimaux } = useAnimaux()

  const [recherche, setRecherche] = useState('')
  const [especeFiltre, setEspeceFiltre] = useState('all')
  const [notification, setNotification] = useState(null)
  const [actionEnCours, setActionEnCours] = useState(false)

  // Modals state
  const [vueDossier, setVueDossier] = useState(null)
  const [modalCreation, setModalCreation] = useState(false)
  const [modalEdition, setModalEdition] = useState(null)
  const [dossierASupprimer, setDossierASupprimer] = useState(null)
  const [photoAgrandie, setPhotoAgrandie] = useState(null)

  // Form states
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

  // Fichiers à uploader
  const [fichiersDocuments, setFichiersDocuments] = useState([])
  const [fichiersPhotos, setFichiersPhotos] = useState([])

  const location = useLocation()
  const navigationTraiteeRef = useRef(null)

  // Associer un animal à chaque dossier médical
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

  // Ouvrir automatiquement un dossier ou pré-remplir la création si transmis par navigation (state ou URL)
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

  // Dossier actuellement sélectionné pour la consultation (avec données enrichies à jour)
  const dossierAffiche = useMemo(() => {
    if (!vueDossier) return null
    return (
      dossiersEnrichis.find((d) => Number(d.id) === Number(vueDossier.id)) ||
      vueDossier
    )
  }, [vueDossier, dossiersEnrichis])

  // Pensionnaires sans dossier médical
  const animauxSansDossier = useMemo(() => {
    const idsAvecDossier = new Set(dossiers.map((d) => d.animalId))
    return tousLesAnimaux.filter((a) => !idsAvecDossier.has(a.id))
  }, [tousLesAnimaux, dossiers])

  // Statistiques
  const stats = useMemo(() => {
    const total = dossiers.length
    const sansDossier = animauxSansDossier.length
    return { total, sansDossier }
  }, [dossiers, animauxSansDossier])

  // Filtrage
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

  // Gestion upload helper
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

  // Création de dossier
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

  // Édition de dossier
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
      // Si vueDossier était ouvert, actualiser la vue
      if (vueDossier && vueDossier.id === modalEdition.id) {
        setVueDossier({ ...vueDossier, ...payload })
      }
    } catch (err) {
      setNotification({ type: 'erreur', texte: err.message || 'Erreur lors de la modification.' })
    } finally {
      setActionEnCours(false)
    }
  }

  // Suppression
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

        {/* HEADER & HERO ACTION BAR */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-[32px] font-bold text-[#342E2B] tracking-[-0.015em] mb-1 leading-tight">
              Gestion des dossiers médicaux
            </h1>
            <p className="text-[15px] text-[#8D7B74] font-normal leading-relaxed">
              Consultez, enregistrez et coordonnez le suivi clinique et vaccinal de vos pensionnaires au sanctuaire.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalCreation(true)}
            className="bg-[#C65335] hover:bg-[#B44629] active:bg-[#9D3A20] text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 inline-flex items-center gap-2 cursor-pointer flex-shrink-0 self-start md:self-center"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            <span>Ajouter un dossier</span>
          </button>
        </div>

        {/* STAT CARDS (2 cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8 w-full">
          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                TOTAL DES DOSSIERS
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {stats.total}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                Dossiers actifs répertoriés
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <span className="material-symbols-outlined text-[22px]">description</span>
            </div>
          </div>

          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                ANIMAUX SANS DOSSIER
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {stats.sansDossier}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                Pensionnaires à régulariser
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <span className="material-symbols-outlined text-[22px]">close</span>
            </div>
          </div>
        </div>

        {/* SEARCH & FILTER TOOLBAR - Only visible if dossiers exist in database */}
        {!chargement && dossiers.length > 0 && (
          <div className="bg-white p-space-md rounded-2xl border border-[#F0E6E0] shadow-[0_1px_3px_rgba(52,46,43,0.04)] mb-space-lg flex flex-col md:flex-row md:items-center justify-between gap-space-md">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-[#8D7B74]">
                search
              </span>
              <input
                type="text"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher par nom d'animal, race..."
                className="w-full pl-10 pr-4 py-2 bg-[#FFF8F5] border border-[#EADCD4] text-[#342E2B] text-sm rounded-xl focus:bg-white focus:border-[#C65335] outline-none placeholder:text-[#8D7B74] transition-all"
              />
            </div>

            <div className="flex items-center gap-space-md">
              <div className="inline-flex p-1 bg-[#FDF1EC] rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setEspeceFiltre('all')}
                  className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
                    especeFiltre === 'all'
                      ? 'bg-[#c65335] text-white shadow-sm'
                      : 'text-[#57423c] hover:bg-[#F7ECE7]'
                  }`}
                >
                  Tous
                </button>
                <button
                  type="button"
                  onClick={() => setEspeceFiltre('Chien')}
                  className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
                    especeFiltre === 'Chien'
                      ? 'bg-[#c65335] text-white shadow-sm'
                      : 'text-[#57423c] hover:bg-[#F7ECE7]'
                  }`}
                >
                  Chiens
                </button>
                <button
                  type="button"
                  onClick={() => setEspeceFiltre('Chat')}
                  className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all cursor-pointer ${
                    especeFiltre === 'Chat'
                      ? 'bg-[#c65335] text-white shadow-sm'
                      : 'text-[#57423c] hover:bg-[#F7ECE7]'
                  }`}
                >
                  Chats
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MEDICAL RECORDS CONTAINER */}
        {chargement ? (
          <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
            <span className="material-symbols-outlined text-[32px] animate-spin text-[#C65335]">
              progress_activity
            </span>
            <span className="text-sm font-medium text-[#8D7B74]">
              Chargement des dossiers médicaux...
            </span>
          </div>
        ) : dossiers.length === 0 ? (
          /* Case 1: No medical records exist in the database */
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
          /* Case 2: Medical records exist, but search/filter has no match */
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
            {dossiersFiltres.map((dossier) => {
              const imageSrc =
                dossier.animal.photoUrl ||
                (dossier.animal.espece?.toLowerCase() === 'chat'
                  ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=400&q=80'
                  : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80')

              const ageAffiche =
                typeof dossier.animal.age === 'number'
                  ? `${dossier.animal.age} an${dossier.animal.age > 1 ? 's' : ''}`
                  : dossier.animal.age || '—'

              const steriliseStatut =
                dossier.sterilise === true
                  ? 'Stérilisé(e)'
                  : dossier.sterilise === false
                    ? 'Non stérilisé(e)'
                    : 'Non précisé'

              const hasAllergies =
                dossier.allergies &&
                dossier.allergies.trim().length > 0 &&
                !dossier.allergies.toLowerCase().includes('aucune')

              return (
                <div
                  key={dossier.id}
                  className="medical-card group bg-white rounded-2xl p-space-md shadow-[0_1px_3px_rgba(52,46,43,0.04)] hover:shadow-[0_8px_20px_rgba(52,46,43,0.06)] border border-[#F0E6E0] transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-space-md"
                >
                  {/* Identity */}
                  <div className="flex items-center gap-space-md min-w-[260px]">
                    <div className="relative w-14 h-14 rounded-2xl overflow-hidden shadow-sm flex-shrink-0 bg-[#F7ECE7]">
                      <img
                        src={imageSrc}
                        alt={dossier.animal.nom}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="font-headline-sm text-headline-sm text-on-surface font-bold">
                          {dossier.animal.nom}
                        </span>
                        <span className="px-2 py-0.5 rounded-full font-label-sm text-label-sm bg-[#F1E6E1] text-[#57423c]">
                          {ageAffiche}
                        </span>
                      </div>
                      <span className="font-label-sm text-label-sm text-[#c65335] font-semibold uppercase tracking-wider">
                        {dossier.animal.espece?.toUpperCase()} • {dossier.animal.race || 'MIXTE'}
                      </span>
                    </div>
                  </div>

                  {/* Highlights Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md flex-1 lg:px-space-md">
                    {/* Sterilisation */}
                    <div className="flex flex-col justify-center">
                      <span className="font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                        Stérilisation
                      </span>
                      <div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-sm text-label-sm bg-[#F1E6E1] text-[#57423c] font-medium">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              dossier.sterilise === true
                                ? 'bg-[#c65335]'
                                : dossier.sterilise === false
                                  ? 'bg-[#8D7B74]'
                                  : 'bg-[#C2B5AF]'
                            }`}
                          />
                          {steriliseStatut}
                        </span>
                      </div>
                    </div>

                    {/* Vaccines */}
                    <div className="flex flex-col justify-center">
                      <span className="font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                        Vaccins reçus
                      </span>
                      <div className="flex items-center gap-1.5 text-on-surface font-label-md text-label-md">
                        <span className="material-symbols-outlined text-[16px] text-[#c65335]">
                          verified
                        </span>
                        <span className="truncate">
                          {dossier.vaccins || dossier.vaccinations || 'À jour'}
                        </span>
                      </div>
                    </div>

                    {/* Allergies */}
                    <div className="flex flex-col justify-center">
                      <span className="font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                        Allergies / Vigilance
                      </span>
                      <div
                        className={`flex items-center gap-1.5 font-label-md text-label-md truncate ${
                          hasAllergies ? 'text-[#c65335]' : 'text-[#57423c]'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {hasAllergies ? 'warning' : 'shield'}
                        </span>
                        <span className="truncate">
                          {dossier.allergies || 'Aucune connue'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-1 flex-shrink-0 pt-space-xs lg:pt-0">
                    <button
                      type="button"
                      onClick={() => setVueDossier(dossier)}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-[#57423c] hover:bg-[#F7ECE7] hover:text-[#c65335] transition-colors cursor-pointer"
                      title="Consulter le dossier complet"
                    >
                      <span className="material-symbols-outlined text-[20px]">visibility</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => ouvrirEdition(dossier)}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-[#57423c] hover:bg-[#F7ECE7] hover:text-[#c65335] transition-colors cursor-pointer"
                      title="Modifier le dossier"
                    >
                      <span className="material-symbols-outlined text-[20px]">edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDossierASupprimer(dossier)}
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-[#57423c] hover:bg-red-50 hover:text-[#ba1a1a] transition-colors cursor-pointer"
                      title="Supprimer le dossier"
                    >
                      <span className="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* MODAL 1: CONSULTATION DU DOSSIER COMPLET (VIEW MODAL) */}
      {dossierAffiche && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
            onClick={() => setVueDossier(null)}
          />
          <div className="relative bg-white rounded-3xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-2xl border border-[#ebdcd5] z-10">
            <div className="px-6 py-4 bg-[#fdfaf8] border-b border-[#ebdcd5] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-[#2b2118]">Dossier médical</h3>
                <span className="text-[#786b62]">—</span>
                <span className="font-label-md text-label-md text-[#2b2118] font-semibold">
                  {dossierAffiche.animal.nom}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setVueDossier(null)}
                className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-space-lg max-h-[calc(100vh-10rem)] overflow-y-auto space-y-space-lg">
              {/* Identity Header */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#FFF8F5] border border-[#EADCD4]">
                <img
                  src={
                    dossierAffiche.animal.photoUrl ||
                    'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80'
                  }
                  alt={dossierAffiche.animal.nom}
                  className="w-16 h-16 rounded-2xl object-cover border border-[#E8DFD8]"
                />
                <div>
                  <h4 className="text-lg font-bold text-[#2b2118]">{dossierAffiche.animal.nom}</h4>
                  <p className="text-xs text-[#C65335] font-semibold uppercase tracking-wider">
                    {dossierAffiche.animal.espece} • {dossierAffiche.animal.race || 'Mixte'} • {dossierAffiche.animal.age || 'Âge non précisé'}
                  </p>
                  <p className="text-xs text-[#786b62] mt-0.5">
                    Poids : {dossierAffiche.animal.poids ? `${dossierAffiche.animal.poids} kg` : 'Non renseigné'}
                  </p>
                </div>
              </div>

              {/* Grid 2 col */}
              <div className="grid grid-cols-2 gap-space-sm">
                <div className="bg-[#FDF1EC] p-space-md rounded-2xl">
                  <span className="block font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                    Stérilisation
                  </span>
                  <span className="font-label-md text-label-md text-on-surface font-bold">
                    {dossierAffiche.sterilise === true
                      ? 'Stérilisé(e)'
                      : dossierAffiche.sterilise === false
                        ? 'Non stérilisé(e)'
                        : 'Information non précisée'}
                  </span>
                </div>
                <div className="bg-[#FDF1EC] p-space-md rounded-2xl">
                  <span className="block font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                    Vaccins reçus
                  </span>
                  <span className="font-label-md text-label-md text-on-surface font-bold">
                    {dossierAffiche.vaccins || dossierAffiche.vaccinations || 'À jour'}
                  </span>
                </div>
                <div className="bg-[#FDF1EC] p-space-md rounded-2xl col-span-2">
                  <span className="block font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                    Allergies &amp; Restrictions
                  </span>
                  <span className="font-body-sm text-body-sm text-on-surface">
                    {dossierAffiche.allergies || 'Aucune connue'}
                  </span>
                </div>
              </div>

              {/* Treatments */}
              <div>
                <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
                  Traitements &amp; Soins en cours
                </span>
                <div className="bg-[#FDF1EC] p-space-md rounded-2xl font-body-sm text-body-sm text-on-surface leading-relaxed">
                  {dossierAffiche.traitementsEnCours || 'Aucun traitement actif prescrit actuellement.'}
                </div>
              </div>

              {/* Observations */}
              <div>
                <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
                  Observations médicales &amp; Évolution
                </span>
                <div className="bg-[#FDF1EC] p-space-md rounded-2xl font-body-sm text-body-sm text-on-surface leading-relaxed">
                  {dossierAffiche.description || dossierAffiche.observations || 'Bilan de santé régulier du sanctuaire.'}
                </div>
              </div>

              {/* Documents Médicaux */}
              {dossierAffiche.documentUrls && (
                <div>
                  <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
                    Documents médicaux
                  </span>
                  <div className="space-y-2">
                    {dossierAffiche.documentUrls.split('\n').filter(Boolean).map((doc, idx) => (
                      <a
                        key={idx}
                        href={doc.startsWith('http') ? doc : `/api${doc}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 p-2.5 bg-[#FFF8F5] rounded-xl border border-[#EADCD4] text-xs font-medium text-[#2b2118] hover:text-[#C65335] transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px] text-[#C65335]">
                          description
                        </span>
                        <span className="truncate flex-1">{doc.split('/').pop() || `Document #${idx + 1}`}</span>
                        <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Photos Médicales */}
              {dossierAffiche.photoUrls && (
                <div>
                  <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
                    Photos médicales
                  </span>
                  <div className="grid grid-cols-4 gap-3">
                    {dossierAffiche.photoUrls.split('\n').filter(Boolean).map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPhotoAgrandie(img)}
                        className="aspect-square rounded-xl overflow-hidden border border-[#EADCD4] hover:opacity-90 transition cursor-pointer"
                      >
                        <img
                          src={img.startsWith('http') ? img : `/api${img}`}
                          alt="Photo médicale"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-[#fdfaf8] border-t border-[#ebdcd5] flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  ouvrirEdition(dossierAffiche)
                }}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white bg-[#c65335] hover:bg-[#af4429] shadow-sm transition-all cursor-pointer"
              >
                Modifier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: CRÉER UN DOSSIER MÉDICAL */}
      {modalCreation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
            onClick={() => setModalCreation(false)}
          />
          <div className="relative bg-white rounded-3xl text-left overflow-hidden shadow-2xl border border-[#ebdcd5] transform transition-all w-full max-w-xl z-10">
            <div className="px-6 py-4 bg-[#fdfaf8] border-b border-[#ebdcd5] flex items-center justify-between">
              <h3 className="text-xl font-bold text-[#2b2118]">Créer un dossier médical</h3>
              <button
                type="button"
                onClick={() => setModalCreation(false)}
                className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={soumettreCreation} className="p-6 space-y-4 max-h-[calc(100vh-10rem)] overflow-y-auto">
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Animal concerné <span className="text-[#c65335]">*</span>
                </label>
                <select
                  required
                  value={nouveauDossier.animalId}
                  onChange={(e) => setNouveauDossier({ ...nouveauDossier, animalId: e.target.value })}
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                >
                  <option value="" disabled>Sélectionner un pensionnaire sans dossier...</option>
                  {animauxSansDossier.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nom} ({a.espece} - {a.race || 'Mixte'}, {a.age || 'Âge non précisé'})
                    </option>
                  ))}
                </select>
                <p className="font-label-sm text-label-sm text-[#786b62] mt-1">
                  Seuls les pensionnaires sans dossier clinique actif sont listés.
                </p>
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Stérilisation <span className="text-[#c65335]">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                    <input
                      type="radio"
                      name="newSterilisation"
                      checked={nouveauDossier.sterilise === true}
                      onChange={() => setNouveauDossier({ ...nouveauDossier, sterilise: true })}
                      className="text-[#c65335] focus:ring-0"
                    />
                    <span className="font-label-md text-label-md text-[#2b2118]">Oui (Stérilisé)</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                    <input
                      type="radio"
                      name="newSterilisation"
                      checked={nouveauDossier.sterilise === false}
                      onChange={() => setNouveauDossier({ ...nouveauDossier, sterilise: false })}
                      className="text-[#c65335] focus:ring-0"
                    />
                    <span className="font-label-md text-label-md text-[#2b2118]">Non</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                    <input
                      type="radio"
                      name="newSterilisation"
                      checked={nouveauDossier.sterilise === null}
                      onChange={() => setNouveauDossier({ ...nouveauDossier, sterilise: null })}
                      className="text-[#c65335] focus:ring-0"
                    />
                    <span className="font-label-md text-label-md text-[#2b2118]">Non précisé</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Allergies
                </label>
                <input
                  type="text"
                  value={nouveauDossier.allergies}
                  onChange={(e) => setNouveauDossier({ ...nouveauDossier, allergies: e.target.value })}
                  placeholder="Ex: Aucune connue, ou Allergie aux céréales"
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Vaccins reçus
                </label>
                <input
                  type="text"
                  value={nouveauDossier.vaccins}
                  onChange={(e) => setNouveauDossier({ ...nouveauDossier, vaccins: e.target.value })}
                  placeholder="Ex: DHPP, Rage, Typhus, Coryza..."
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Traitements en cours
                </label>
                <input
                  type="text"
                  value={nouveauDossier.traitementsEnCours}
                  onChange={(e) => setNouveauDossier({ ...nouveauDossier, traitementsEnCours: e.target.value })}
                  placeholder="Ex: Aucun, ou Vermifuge, Antibiotique..."
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Observations vétérinaires (confidentiel refuge)
                </label>
                <textarea
                  rows={3}
                  value={nouveauDossier.description}
                  onChange={(e) => setNouveauDossier({ ...nouveauDossier, description: e.target.value })}
                  placeholder="Antécédents, comportement clinique, date de prochaine visite vétérinaire..."
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Documents médicaux (PDF, DOCX)
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.txt"
                  onChange={(e) => setFichiersDocuments(Array.from(e.target.files || []))}
                  className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] cursor-pointer"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Photos médicales (PNG, JPG)
                </label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => setFichiersPhotos(Array.from(e.target.files || []))}
                  className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] cursor-pointer"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#ebdcd5]">
                <button
                  type="button"
                  onClick={() => setModalCreation(false)}
                  className="rounded-xl px-5 py-2.5 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-all cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={actionEnCours}
                  className="rounded-xl px-6 py-2.5 text-sm font-semibold text-white bg-[#c65335] hover:bg-[#af4429] shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {actionEnCours ? 'Création en cours...' : 'Créer le dossier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: MODIFIER LE DOSSIER MÉDICAL */}
      {modalEdition && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
            onClick={() => setModalEdition(null)}
          />
          <div className="relative bg-white rounded-3xl text-left overflow-hidden shadow-2xl border border-[#ebdcd5] transform transition-all w-full max-w-xl z-10">
            <div className="px-6 py-4 bg-[#fdfaf8] border-b border-[#ebdcd5] flex items-center justify-between">
              <h3 className="text-xl font-bold text-[#2b2118]">Modifier le dossier médical</h3>
              <button
                type="button"
                onClick={() => setModalEdition(null)}
                className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={soumettreEdition} className="p-6 space-y-4 max-h-[calc(100vh-10rem)] overflow-y-auto">
              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Pensionnaire
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${modalEdition.animal.nom} (${modalEdition.animal.espece})`}
                  className="w-full bg-[#f6eee9] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#786b62] font-semibold outline-none cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Statut de stérilisation
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                    <input
                      type="radio"
                      name="editSterilisation"
                      checked={editionDossier.sterilise === true}
                      onChange={() => setEditionDossier({ ...editionDossier, sterilise: true })}
                      className="text-[#c65335] focus:ring-0"
                    />
                    <span className="font-label-md text-label-md text-[#2b2118]">Stérilisé(e)</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                    <input
                      type="radio"
                      name="editSterilisation"
                      checked={editionDossier.sterilise === false}
                      onChange={() => setEditionDossier({ ...editionDossier, sterilise: false })}
                      className="text-[#c65335] focus:ring-0"
                    />
                    <span className="font-label-md text-label-md text-[#2b2118]">Non</span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] cursor-pointer hover:bg-[#fff9f6] transition-colors">
                    <input
                      type="radio"
                      name="editSterilisation"
                      checked={editionDossier.sterilise === null}
                      onChange={() => setEditionDossier({ ...editionDossier, sterilise: null })}
                      className="text-[#c65335] focus:ring-0"
                    />
                    <span className="font-label-md text-label-md text-[#2b2118]">Non précisé</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Vaccins reçus
                </label>
                <input
                  type="text"
                  required
                  value={editionDossier.vaccins}
                  onChange={(e) => setEditionDossier({ ...editionDossier, vaccins: e.target.value })}
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Allergies
                </label>
                <input
                  type="text"
                  required
                  value={editionDossier.allergies}
                  onChange={(e) => setEditionDossier({ ...editionDossier, allergies: e.target.value })}
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Traitements en cours
                </label>
                <input
                  type="text"
                  value={editionDossier.traitementsEnCours}
                  onChange={(e) => setEditionDossier({ ...editionDossier, traitementsEnCours: e.target.value })}
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Observations médicales
                </label>
                <textarea
                  rows={3}
                  value={editionDossier.description}
                  onChange={(e) => setEditionDossier({ ...editionDossier, description: e.target.value })}
                  className="w-full bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl px-4 py-2.5 text-sm text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Ajouter des documents médicaux
                </label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.txt"
                  onChange={(e) => setFichiersDocuments(Array.from(e.target.files || []))}
                  className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] cursor-pointer"
                />
              </div>

              <div>
                <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                  Ajouter des photos médicales
                </label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => setFichiersPhotos(Array.from(e.target.files || []))}
                  className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] cursor-pointer"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#ebdcd5]">
                <button
                  type="button"
                  onClick={() => setModalEdition(null)}
                  className="rounded-xl px-5 py-2.5 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-all cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={actionEnCours}
                  className="rounded-xl px-6 py-2.5 text-sm font-semibold text-white bg-[#c65335] hover:bg-[#af4429] shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {actionEnCours ? 'Enregistrement...' : 'Enregistrer les modifications'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: CONFIRMATION DE SUPPRESSION */}
      {dossierASupprimer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
            onClick={() => setDossierASupprimer(null)}
          />
          <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl border border-[#c65335]/10 transform transition-all w-full max-w-md p-6 z-10">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-[24px]">delete_forever</span>
              </div>
              <div className="flex flex-col">
                <h3 className="text-xl text-[#2b2118] font-bold">
                  Supprimer le dossier de{' '}
                  <span className="text-[#c65335]">{dossierASupprimer.animal.nom}</span> ?
                </h3>
                <p className="text-xs text-[#786b62] mt-2 leading-relaxed">
                  Attention : cette action supprimera le dossier clinique de ce pensionnaire. Il redeviendra listé parmi les animaux sans dossier médical.
                </p>
                <div className="mt-4 p-3 rounded-xl bg-[#fdfaf8] border border-[#ebdcd5] text-[#786b62] text-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-[#9e4211]">
                    <span className="material-symbols-outlined text-[16px]">info</span>
                    <span>L'animal restera enregistré dans l'onglet "Animaux".</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDossierASupprimer(null)}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-all cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={actionEnCours}
                onClick={confirmerSuppression}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white bg-[#ba1a1a] hover:opacity-90 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              >
                {actionEnCours ? 'Suppression...' : 'Supprimer définitivement'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX PHOTO MODAL */}
      {photoAgrandie && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
            onClick={() => setPhotoAgrandie(null)}
          />
          <div className="relative bg-white rounded-3xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-2xl z-10">
            <div className="px-space-lg py-space-md bg-[#FDF1EC] flex items-center justify-between">
              <span className="font-label-md text-label-md text-on-surface font-bold">
                Photo médicale
              </span>
              <button
                type="button"
                onClick={() => setPhotoAgrandie(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#8D7B74] hover:text-[#201a18] hover:bg-[#F7ECE7] transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-space-md flex flex-col items-center justify-center bg-black/5">
              <img
                src={photoAgrandie.startsWith('http') ? photoAgrandie : `/api${photoAgrandie}`}
                alt="Photo médicale agrandie"
                className="max-h-[60vh] w-auto rounded-xl object-contain shadow-sm"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
