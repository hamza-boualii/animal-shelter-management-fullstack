import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAnimaux } from '../../hooks/useAnimaux'
import { useDossiersMedicaux } from '../../hooks/useDossiersMedicaux'
import { animauxApi } from '../../api/animauxApi'
import { formaterDate } from '../../utils/dates'
import Notification from '../../components/ui/Notification'
import RafiqLogoIcon from '../../components/ui/RafiqLogoIcon'

export default function GestionAnimauxPage() {
  const navigate = useNavigate()
  const { tousLesAnimaux, chargement, creerAnimal, modifierAnimal, supprimerAnimal } = useAnimaux()
  const { dossiers } = useDossiersMedicaux()

  const [recherche, setRecherche] = useState('')
  const [filtreActif, setFiltreActif] = useState('all')

  const [notification, setNotification] = useState(null)
  const [actionEnCours, setActionEnCours] = useState(false)

  // Modals state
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

  // Statistiques calculées
  const stats = useMemo(() => {
    const total = tousLesAnimaux.length
    const enAttente = tousLesAnimaux.filter(
      (a) => a.statut === 'EN_ATTENTE' || a.statut === 'EN_ATTENTE_ADOPTION'
    ).length
    const enSoins = tousLesAnimaux.filter((a) => a.statut === 'EN_SOIN').length
    return { total, enAttente, enSoins }
  }, [tousLesAnimaux])

  // Filtrage des animaux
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

  // Gestion de l'ouverture du formulaire d'ajout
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

  // Gestion de l'ouverture du formulaire d'édition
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

  // Soumission du formulaire (Ajout ou Édition)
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

      // Mapper le statut vers les constantes backend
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

  // Suppression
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

  // Consulter le dossier complet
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

  const renderBadgeStatut = (statut) => {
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

        {/* Heading area */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-[32px] font-bold text-[#342E2B] tracking-[-0.015em] mb-1 leading-tight">
              Gestion des animaux
            </h1>
            <p className="text-[15px] text-[#8D7B74] font-normal leading-relaxed">
              Suivez, gérez et mettez à jour les profils, statuts et dossiers de soins des pensionnaires du sanctuaire.
            </p>
          </div>
          <button
            onClick={ouvrirAjout}
            type="button"
            className="bg-[#C65335] hover:bg-[#B44629] active:bg-[#9D3A20] text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 inline-flex items-center gap-2 cursor-pointer flex-shrink-0 self-start md:self-center"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            <span>Ajouter un animal</span>
          </button>
        </div>

        {/* Stat Cards (3 per page) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8 w-full">
          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                TOTAL DES PENSIONNAIRES
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {stats.total}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                Résidents actuels du sanctuaire
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <RafiqLogoIcon className="w-[22px] h-[22px] fill-current" />
            </div>
          </div>

          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                EN ATTENTE D'ADOPTION
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {stats.enAttente}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                Dossiers en cours d'évaluation
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <span className="material-symbols-outlined text-[22px]">hourglass_empty</span>
            </div>
          </div>

          <div className="bg-white border border-[#F0E6E0] rounded-2xl px-5 py-4 h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between">
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]">
                EN SOINS
              </span>
              <span className="text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]">
                {stats.enSoins}
              </span>
              <span className="text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate">
                Suivi vétérinaire actif
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]">
              <span className="material-symbols-outlined text-[22px]">medical_services</span>
            </div>
          </div>
        </div>

        {/* Toolbar de recherche et filtres */}
        <div className="bg-white border border-[#F0E6E0] rounded-2xl p-4 mb-6 shadow-[0_1px_3px_rgba(52,46,43,0.04)]">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
            <div className="relative w-full lg:w-80">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8D7B74]">
                <span className="material-symbols-outlined text-[18px]">search</span>
              </div>
              <input
                type="text"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher par nom, race ou mot-clé..."
                className="w-full pl-9 pr-3 py-2 text-[13px] bg-[#FFF8F5] border border-[#EADCD4] rounded-xl text-[#342E2B] placeholder:text-[#8D7B74]/70 focus:border-[#C65335] focus:ring-1 focus:ring-[#C65335] outline-none transition"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => setFiltreActif('all')}
                className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
                  filtreActif === 'all'
                    ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                    : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
                }`}
              >
                Tous
              </button>
              <span className="w-[1px] h-3.5 bg-[#E8DFD8] mx-0.5" />
              <button
                type="button"
                onClick={() => setFiltreActif('Chien')}
                className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
                  filtreActif === 'Chien'
                    ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                    : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
                }`}
              >
                Chiens
              </button>
              <button
                type="button"
                onClick={() => setFiltreActif('Chat')}
                className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
                  filtreActif === 'Chat'
                    ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                    : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
                }`}
              >
                Chats
              </button>
              <span className="w-[1px] h-3.5 bg-[#E8DFD8] mx-0.5" />
              <button
                type="button"
                onClick={() => setFiltreActif('DISPONIBLE')}
                className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
                  filtreActif === 'DISPONIBLE'
                    ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                    : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
                }`}
              >
                Disponible
              </button>
              <button
                type="button"
                onClick={() => setFiltreActif('EN ATTENTE')}
                className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
                  filtreActif === 'EN ATTENTE'
                    ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                    : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
                }`}
              >
                En attente
              </button>
              <button
                type="button"
                onClick={() => setFiltreActif('EN SOINS')}
                className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
                  filtreActif === 'EN SOINS'
                    ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                    : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
                }`}
              >
                En soins
              </button>
              <button
                type="button"
                onClick={() => setFiltreActif('ADOPTÉ')}
                className={`px-3 py-1.5 text-[13px] rounded-xl transition-all duration-200 cursor-pointer ${
                  filtreActif === 'ADOPTÉ'
                    ? 'bg-[#C65335] text-white font-semibold shadow-sm'
                    : 'bg-white border border-[#EADCD4] text-[#8D7B74] hover:text-[#342E2B] hover:bg-[#FFF5EF] font-medium'
                }`}
              >
                Adopté
              </button>
            </div>

            <div className="text-[13px] text-[#8D7B74] whitespace-nowrap self-end lg:self-center">
              <span className="font-semibold text-[#342E2B]">
                {animauxFiltres.length}
              </span>{' '}
              animaux répertoriés
            </div>
          </div>
        </div>

        {/* Grille de cartes des animaux */}
        {chargement ? (
          <div className="py-20 text-center flex flex-col items-center justify-center gap-3">
            <span className="material-symbols-outlined text-[32px] animate-spin text-[#C65335]">
              progress_activity
            </span>
            <span className="text-sm font-medium text-[#8D7B74]">
              Chargement des pensionnaires...
            </span>
          </div>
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
            {animauxFiltres.map((animal) => {
              const imageSrc =
                animal.photoUrl ||
                (animal.espece?.toLowerCase() === 'chat'
                  ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80'
                  : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80')

              const ageAffiche = typeof animal.age === 'number' ? `${animal.age} an${animal.age > 1 ? 's' : ''}` : animal.age || 'Âge non renseigné'
              const genreSymbole = animal.sexe === 'Femelle' ? '♀' : '♂'

              return (
                <article
                  key={animal.id}
                  className="animal-card bg-white border border-[#F0E6E0] rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200"
                >
                  <div>
                    {/* Zone Image */}
                    <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#FAF3EE]">
                      <img
                        src={imageSrc}
                        alt={animal.nom}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                      <div className="absolute top-3 left-3">
                        {renderBadgeStatut(animal.statut)}
                      </div>
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => ouvrirEdition(animal)}
                          title="Modifier"
                          className="w-7 h-7 rounded-full bg-white/95 hover:bg-white text-stone-700 shadow flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAnimalASupprimer(animal)}
                          title="Supprimer"
                          className="w-7 h-7 rounded-full bg-white/95 hover:bg-red-50 text-red-600 shadow flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">delete</span>
                        </button>
                      </div>
                      <div className="absolute bottom-2.5 right-2.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-sm shadow">
                          <span>{genreSymbole}</span> {animal.sexe || 'Mâle'}
                        </span>
                      </div>
                    </div>

                    {/* Contenu textuel */}
                    <div className="p-4">
                      <div className="flex items-baseline justify-between mb-0.5">
                        <h3 className="text-base font-bold text-[#342E2B]">{animal.nom}</h3>
                        <span className="text-xs text-[#8D7B74] font-medium">{ageAffiche}</span>
                      </div>
                      <p className="text-[11px] font-semibold text-[#C65335] uppercase tracking-wide mb-2">
                        {animal.espece?.toUpperCase()} • {animal.race || 'RACE MIXTE'}
                      </p>
                      <p className="text-xs leading-relaxed text-[#786b62] line-clamp-2">
                        {animal.description || "Aucune description renseignée pour le moment."}
                      </p>
                    </div>
                  </div>

                  {/* Bouton d'action Consulter */}
                  <div className="p-4 pt-0">
                    <button
                      type="button"
                      onClick={() => voirDossierComplet(animal)}
                      className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FFF5EF] border border-[#EADCD4] text-[#342E2B] font-semibold text-sm hover:bg-[#C65335] hover:text-white transition-all duration-200 cursor-pointer"
                    >
                      <span>Consulter le dossier</span>
                      <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}

      </div>

      {/* MODAL 1: Ajouter / Modifier un animal */}
      {modalFormOuvert && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
            onClick={() => setModalFormOuvert(false)}
          />
          <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-lg border border-[#c65335]/10 z-10">
            <div className="p-6 sm:p-7">
              <div className="flex items-center justify-between pb-4 border-b border-[#ebdcd5]">
                <h3 className="text-xl font-bold text-[#2b2118] tracking-tight">
                  {animalEnEdition ? `Modifier la fiche de ${animalEnEdition.nom}` : 'Ajouter un animal'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalFormOuvert(false)}
                  className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
                  aria-label="Fermer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <form onSubmit={soumettreFormulaire} className="mt-5 space-y-4">
                <div>
                  <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                    Nom de l'animal *
                  </label>
                  <input
                    type="text"
                    required
                    value={formDonnees.nom}
                    onChange={(e) => setFormDonnees({ ...formDonnees, nom: e.target.value })}
                    placeholder="Ex: Oscar"
                    className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                      Espèce *
                    </label>
                    <select
                      value={formDonnees.espece}
                      onChange={(e) => setFormDonnees({ ...formDonnees, espece: e.target.value })}
                      className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                    >
                      <option value="Chien">Chien</option>
                      <option value="Chat">Chat</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                      Race *
                    </label>
                    <input
                      type="text"
                      required
                      value={formDonnees.race}
                      onChange={(e) => setFormDonnees({ ...formDonnees, race: e.target.value })}
                      placeholder="Ex: Beagle"
                      className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                    >
                    </input>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                      Âge
                    </label>
                    <input
                      type="text"
                      value={formDonnees.age}
                      onChange={(e) => setFormDonnees({ ...formDonnees, age: e.target.value })}
                      placeholder="Ex: 1 an"
                      className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                      Genre *
                    </label>
                    <select
                      value={formDonnees.sexe}
                      onChange={(e) => setFormDonnees({ ...formDonnees, sexe: e.target.value })}
                      className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                    >
                      <option value="Mâle">Mâle</option>
                      <option value="Femelle">Femelle</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                      Poids (kg)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={formDonnees.poids}
                      onChange={(e) => setFormDonnees({ ...formDonnees, poids: e.target.value })}
                      placeholder="Ex: 9.4"
                      className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                      Statut *
                    </label>
                    <select
                      value={formDonnees.statut}
                      onChange={(e) => setFormDonnees({ ...formDonnees, statut: e.target.value })}
                      className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                    >
                      <option value="DISPONIBLE">DISPONIBLE</option>
                      <option value="EN ATTENTE">EN ATTENTE</option>
                      <option value="EN SOINS">EN SOINS</option>
                      <option value="ADOPTÉ">ADOPTÉ</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                    Photo (fichier ou URL)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFichierPhoto(e.target.files?.[0] || null)}
                    className="w-full text-xs text-[#786b62] file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#f6eee9] file:text-[#54463d] hover:file:bg-[#ebdcd5] cursor-pointer"
                  />
                  <input
                    type="url"
                    value={formDonnees.photoUrl}
                    onChange={(e) => setFormDonnees({ ...formDonnees, photoUrl: e.target.value })}
                    placeholder="Ou lien HTTPS vers l'image"
                    className="mt-2 w-full px-4 py-2 text-xs bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-1 focus:ring-[#c65335]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                    Description &amp; comportement
                  </label>
                  <textarea
                    rows={3}
                    value={formDonnees.description}
                    onChange={(e) => setFormDonnees({ ...formDonnees, description: e.target.value })}
                    placeholder="Caractère, habitudes, entente..."
                    className="w-full px-4 py-2.5 text-sm bg-[#fdfaf8] border border-[#ebdcd5] rounded-xl text-[#2b2118] placeholder-[#a6988f] focus:outline-none focus:ring-2 focus:ring-[#c65335]/25 focus:border-[#c65335] transition-all"
                  />
                </div>

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#ebdcd5]">
                  <button
                    type="button"
                    onClick={() => setModalFormOuvert(false)}
                    className="rounded-xl px-5 py-2.5 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={actionEnCours}
                    className="rounded-xl px-6 py-2.5 text-sm font-semibold text-white bg-[#c65335] hover:bg-[#af4429] shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {actionEnCours ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Confirmation de Suppression */}
      {animalASupprimer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
            onClick={() => setAnimalASupprimer(null)}
          />
          <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-md border border-[#c65335]/10 p-6 sm:p-7 z-10">
            <div className="flex items-start justify-between pb-3 border-b border-[#ebdcd5] mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">warning</span>
                </div>
                <h3 className="text-xl font-bold text-[#2b2118]">Supprimer un pensionnaire</h3>
              </div>
              <button
                type="button"
                onClick={() => setAnimalASupprimer(null)}
                className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
                aria-label="Fermer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div>
              <p className="text-sm font-semibold text-stone-800 leading-relaxed">
                Êtes-vous certain de vouloir supprimer la fiche de{' '}
                <span className="text-[#c65335] font-bold">{animalASupprimer.nom}</span> ?
              </p>
              <p className="text-xs text-stone-500 mt-2 leading-relaxed">
                Attention : cette action supprimera définitivement le profil du pensionnaire du sanctuaire.
              </p>
              <div className="mt-4 p-3 rounded-xl bg-red-50/70 border border-red-100 text-xs text-red-700 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>Vérification des demandes d'adoption en cours</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>Vérification des protocoles et dossiers médicaux</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#ebdcd5] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setAnimalASupprimer(null)}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold text-[#54463d] bg-[#f6eee9] hover:bg-[#ebdcd5] transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={actionEnCours}
                onClick={confirmerSuppression}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white bg-[#ba1a1a] hover:bg-[#93000a] transition-colors shadow-sm cursor-pointer disabled:opacity-50"
              >
                {actionEnCours ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Consulter le dossier complet (Fiche Détail) */}
      {animalDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
        >
          <div
            className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
            onClick={() => setAnimalDetail(null)}
          />
          <div className="relative bg-white rounded-2xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-2xl border border-[#c65335]/10 z-10">
            <div className="bg-[#fdfaf8] border-b border-[#ebdcd5] px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-[#2b2118] tracking-tight">Consulter le dossier</h3>
                <span className="text-stone-300 font-normal">/</span>
                <span className="text-sm font-semibold text-[#786b62]">
                  {animalDetail.animal.nom}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAnimalDetail(null)}
                className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
                aria-label="Fermer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="max-h-[calc(100vh-9rem)] overflow-y-auto p-6 pb-8">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-5 md:sticky md:top-0 h-fit">
                  <div className="relative rounded-2xl overflow-hidden shadow-sm aspect-[4/5] bg-[#FAF3EE]">
                    <img
                      src={
                        animalDetail.animal.photoUrl ||
                        (animalDetail.animal.espece?.toLowerCase() === 'chat'
                          ? 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80'
                          : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80')
                      }
                      alt={animalDetail.animal.nom}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5">
                      {renderBadgeStatut(animalDetail.animal.statut)}
                    </div>
                    <div className="absolute bottom-2.5 right-2.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-sm">
                        <span>{animalDetail.animal.sexe === 'Femelle' ? '♀' : '♂'}</span>{' '}
                        {animalDetail.animal.sexe || 'Mâle'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-7 space-y-5">
                  <div>
                    <h2 className="text-xl font-black text-[#2b2118]">
                      {animalDetail.animal.nom}
                    </h2>
                    <p className="text-xs font-bold text-[#C65335] uppercase tracking-wider mt-0.5">
                      {animalDetail.animal.espece?.toUpperCase()} • {animalDetail.animal.race || 'RACE NON PRÉCISÉE'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 bg-[#fdfaf8] p-4 rounded-xl border border-[#ebdcd5]">
                    <div>
                      <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                        Race
                      </span>
                      <span className="text-xs font-bold text-stone-700">
                        {animalDetail.animal.race || 'Mixte'}
                      </span>
                    </div>
                    <div>
                      <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                        Âge
                      </span>
                      <span className="text-xs font-bold text-stone-700">
                        {typeof animalDetail.animal.age === 'number'
                          ? `${animalDetail.animal.age} an${animalDetail.animal.age > 1 ? 's' : ''}`
                          : animalDetail.animal.age || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                        Arrivée
                      </span>
                      <span className="text-xs font-bold text-stone-700">
                        {animalDetail.animal.dateArrivee
                          ? formaterDate(animalDetail.animal.dateArrivee)
                          : 'Récemment'}
                      </span>
                    </div>
                    <div>
                      <span className="block font-medium text-[10px] text-[#786b62] uppercase tracking-wider">
                        Poids
                      </span>
                      <span className="text-xs font-bold text-stone-700">
                        {animalDetail.animal.poids ? `${animalDetail.animal.poids} kg` : 'Non renseigné'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-medium text-xs text-[#786b62] uppercase tracking-wider mb-1.5">
                      À PROPOS DE {animalDetail.animal.nom.toUpperCase()}
                    </h4>
                    <div className="bg-[#fdfaf8] p-3.5 rounded-xl border border-[#ebdcd5] text-xs text-stone-600 leading-relaxed">
                      <p>
                        {animalDetail.animal.description ||
                          'Aucune description détaillée enregistrée pour ce pensionnaire.'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-xs text-[#786b62] uppercase tracking-wider">
                        DOSSIER MÉDICAL &amp; SOINS
                      </h4>
                      {animalDetail.dossier ? (
                        <button
                          type="button"
                          onClick={() => {
                            const animalId = animalDetail.animal.id
                            const dossierId = animalDetail.dossier.id
                            setAnimalDetail(null)
                            navigate(`/personnel/dossiers-medicaux?animalId=${animalId}`, {
                              state: { animalId, ouvrirDossierId: dossierId },
                            })
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#C65335] hover:text-[#B44629] transition-colors cursor-pointer"
                        >
                          <span>Consulter le dossier médical</span>
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </button>
                      ) : null}
                    </div>
                    {animalDetail.dossier ? (
                      <div className="bg-[#fdfaf8] px-4 rounded-xl border border-[#ebdcd5] text-xs divide-y divide-stone-100">
                        <div className="flex items-center py-2.5">
                          <span className="text-stone-500 w-44 flex-shrink-0">Stérilisation</span>
                          <span className="font-semibold text-stone-700 flex-1">
                            {animalDetail.dossier.sterilise === true
                              ? 'Stérilisé(e)'
                              : animalDetail.dossier.sterilise === false
                                ? 'Non stérilisé(e)'
                                : 'Non précisé'}
                          </span>
                        </div>
                        <div className="flex items-center py-2.5">
                          <span className="text-stone-500 w-44 flex-shrink-0">Allergies</span>
                          <span className="font-semibold text-stone-700 flex-1">
                            {animalDetail.dossier.allergies || 'Aucune connue'}
                          </span>
                        </div>
                        <div className="flex items-center py-2.5">
                          <span className="text-stone-500 w-44 flex-shrink-0">Vaccins reçus</span>
                          <span className="font-semibold text-stone-700 flex-1">
                            {animalDetail.dossier.vaccinsRecus || animalDetail.dossier.vaccins || 'À jour du calendrier de base'}
                          </span>
                        </div>
                        <div className="flex items-center py-2.5">
                          <span className="text-stone-500 w-44 flex-shrink-0">Traitements en cours</span>
                          <span className="font-semibold text-stone-700 flex-1">
                            {animalDetail.dossier.traitementsEnCours || 'Aucun'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#fdfaf8] border border-dashed border-[#ebdcd5] rounded-xl px-5 py-6 text-center">
                        <div className="w-10 h-10 mx-auto mb-3 rounded-full bg-white flex items-center justify-center text-[#c65335] shadow-sm">
                          <span className="material-symbols-outlined text-[22px]">clinical_notes</span>
                        </div>
                        <p className="text-sm font-bold text-stone-700">Aucun dossier médical associé</p>
                        <p className="text-xs text-stone-500 mt-1 leading-relaxed max-w-sm mx-auto">
                          Ce pensionnaire ne possède pas encore de dossier médical enregistré dans le sanctuaire.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            const animalId = animalDetail.animal.id
                            setAnimalDetail(null)
                            navigate(`/personnel/dossiers-medicaux?creerAnimalId=${animalId}`, {
                              state: { creerPourAnimalId: animalId, animalId },
                            })
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C65335] hover:bg-[#B44629] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">add</span>
                          <span>Créer le dossier médical</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
