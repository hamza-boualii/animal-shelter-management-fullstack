import { useState, useMemo } from 'react'
import { useDons } from '../../hooks/useDons'
import { useAuth } from '../../hooks/useAuth'
import { animauxApi } from '../../api/animauxApi'
import PageHeader from '../../components/shared/PageHeader'
import StatCard from '../../components/shared/StatCard'
import DonFilters from '../../components/personnel/dons/DonFilters'
import DonsTable from '../../components/personnel/dons/DonsTable'
import DonFormModal from '../../components/personnel/dons/DonFormModal'
import DonDeleteModal from '../../components/personnel/dons/DonDeleteModal'
import DonPhotoModal from '../../components/personnel/dons/DonPhotoModal'

export default function GestionDonsPage() {
  const { dons, chargement, erreur, creerDon, modifierDon, supprimerDon } = useDons()
  const { utilisateur } = useAuth()

  const [recherche, setRecherche] = useState('')
  const [filtreType, setFiltreType] = useState('ALL')

  const [modalFormOuvert, setModalFormOuvert] = useState(false)
  const [donEnEdition, setDonEnEdition] = useState(null)
  const [donASupprimer, setDonASupprimer] = useState(null)
  const [photoAffichee, setPhotoAffichee] = useState(null)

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

  const donsFiltres = useMemo(() => {
    return dons.filter((don) => {

      if (filtreType !== 'ALL' && don.typeDon !== filtreType) {
        return false
      }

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
        <PageHeader
          titre="Gestion des dons"
          description="Enregistrez, suivez et coordonnez les contributions financières et matérielles pour le sanctuaire."
          action={
            <button
              onClick={ouvrirAjout}
              className="bg-[#C65335] hover:bg-[#B44629] active:bg-[#9D3A20] text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-all duration-200 inline-flex items-center gap-2 cursor-pointer flex-shrink-0 self-start md:self-center"
              type="button"
            >
              <span className="material-symbols-outlined text-[20px]">add</span>
              <span>Ajouter un don</span>
            </button>
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8 w-full">
          <StatCard
            label="TOTAL DES DONS"
            value={chargement ? '...' : stats.total}
            sublabel="Contributions enregistrées"
            icon="volunteer_activism"
          />
          <StatCard
            label="DONS FINANCIERS"
            value={chargement ? '...' : stats.argentCount}
            sublabel={stats.totalTnd > 0 ? `${stats.totalTnd.toLocaleString('fr-FR')} TND collectés` : 'Virements & espèces'}
            icon="payments"
          />
          <StatCard
            label="DONS EN NATURE"
            value={chargement ? '...' : stats.natureCount}
            sublabel="Dons matériels"
            icon="inventory_2"
          />
        </div>
      <DonFilters
        recherche={recherche}
        filtreType={filtreType}
        onRechercheChange={setRecherche}
        onFiltreTypeChange={setFiltreType}
        total={donsFiltres.length}
      />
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
          <DonsTable
            dons={donsFiltres}
            onVoirPhoto={setPhotoAffichee}
            onEdit={ouvrirEdition}
            onDelete={setDonASupprimer}
          />
        )}
      </div>
      {modalFormOuvert && (
        <DonFormModal
          donEnEdition={donEnEdition}
          formData={formData}
          setFormData={setFormData}
          fichierPhoto={fichierPhoto}
          setFichierPhoto={setFichierPhoto}
          chargementAction={chargementAction}
          onClose={fermerModalForm}
          onSubmit={soumettreForm}
        />
      )}
      {donASupprimer && (
        <DonDeleteModal
          don={donASupprimer}
          chargementAction={chargementAction}
          onCancel={() => setDonASupprimer(null)}
          onConfirm={confirmerSuppression}
        />
      )}
      {photoAffichee && (
        <DonPhotoModal
          photo={photoAffichee}
          onClose={() => setPhotoAffichee(null)}
        />
      )}
      </div>
    </main>
  )
}
