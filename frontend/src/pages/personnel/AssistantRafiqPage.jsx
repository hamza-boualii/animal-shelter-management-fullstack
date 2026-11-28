import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useAnimaux } from '../../hooks/useAnimaux'
import { useDemandes } from '../../hooks/useDemandes'
import { useDossiersMedicaux } from '../../hooks/useDossiersMedicaux'
import { useDons } from '../../hooks/useDons'
import { assistantApi } from '../../api/assistantApi'

export default function AssistantRafiqPage() {
  const { utilisateur } = useAuth()
  const location = useLocation()

  const { tousLesAnimaux } = useAnimaux()
  const { demandes } = useDemandes()
  const { dossiers } = useDossiersMedicaux()
  const { dons } = useDons()

  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState([])
  const [chargement, setChargement] = useState(false)
  const [statutOllama, setStatutOllama] = useState({
    disponible: true,
    modele: 'Ollama Llama-3-70B',
    message: 'Prêt • Modèle local connecté (Ollama Llama-3-70B)',
  })
  const [fichierJoint, setFichierJoint] = useState(null)

  const textareaRef = useRef(null)
  const chatBottomRef = useRef(null)
  const fileInputRef = useRef(null)

  // Vérifier le statut de l'assistant au montage
  useEffect(() => {
    let annule = false
    async function verifierStatut() {
      try {
        const res = await assistantApi.statut()
        if (!annule && res) {
          setStatutOllama({
            disponible: !!res.disponible,
            modele: res.modele || 'Ollama Llama-3-70B',
            message: res.message || 'Prêt • Modèle local connecté',
          })
        }
      } catch {
        if (!annule) {
          setStatutOllama({
            disponible: false,
            modele: 'Ollama local',
            message: 'Ollama local en attente de démarrage (port 11434)',
          })
        }
      }
    }
    verifierStatut()
    return () => {
      annule = true
    }
  }, [])

  // Gérer les suggestions passées via location.state
  useEffect(() => {
    if (location.state?.promptPredefini) {
      const timer = setTimeout(() => {
        setPrompt(location.state.promptPredefini)
        if (textareaRef.current) {
          textareaRef.current.focus()
        }
      }, 0)
      return () => clearTimeout(timer)
    } else if (location.state?.reset) {
      const timer = setTimeout(() => {
        setPrompt('')
        setMessages([])
        setFichierJoint(null)
      }, 0)
      return () => clearTimeout(timer)
    }
  }, [location.state])

  // Défilement automatique vers le bas lors de nouveaux messages
  useEffect(() => {
    if (messages.length > 0) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, chargement])

  // Ajustement de la hauteur du textarea
  const ajusterHauteur = (e) => {
    const el = e.target
    setPrompt(el.value)
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }

  // Préparation du contexte réel pour enrichir les réponses
  const construireContexte = () => {
    const resumeAnimaux = (tousLesAnimaux || [])
      .map((a) => `${a.nom} (${a.espece}, ${a.race || 'Race indéterminée'}, statut: ${a.statut})`)
      .slice(0, 15)
      .join(' ; ')

    const resumeDemandes = (demandes || [])
      .map((d) => `Demande #${d.id} pour animal #${d.animalId} (${d.statut})`)
      .slice(0, 10)
      .join(' ; ')

    const resumeDossiers = (dossiers || [])
      .map((m) => `Dossier #${m.id} animal #${m.animalId} (${m.traitementsEnCours || 'Aucun traitement'})`)
      .slice(0, 10)
      .join(' ; ')

    const resumeDons = `Total dons: ${(dons || []).length} dons enregistrés.`

    return `Animaux : ${resumeAnimaux || 'Aucun'}. Demandes : ${resumeDemandes || 'Aucune'}. Dossiers médicaux : ${resumeDossiers || 'Aucun'}. Dons : ${resumeDons}`
  }

  const envoyerMessage = async (texteAEnvoyer = prompt) => {
    const texteNettoye = (texteAEnvoyer || '').trim()
    if (!texteNettoye || chargement) return

    let contenuFinal = texteNettoye
    if (fichierJoint) {
      contenuFinal += `\n[Document joint : ${fichierJoint.name}]`
    }

    const nouveauMessageUtilisateur = {
      role: 'user',
      content: contenuFinal,
      date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    const nouveauxMessages = [...messages, nouveauMessageUtilisateur]
    setMessages(nouveauxMessages)
    setPrompt('')
    setFichierJoint(null)
    setChargement(true)

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    try {
      const payloadMessages = nouveauxMessages.map((m) => ({
        role: m.role,
        content: m.content,
      }))

      const reponse = await assistantApi.discuter({
        messages: payloadMessages,
        contexte: construireContexte(),
      })

      const reponseAssistant = {
        role: 'assistant',
        content: reponse.contenu,
        modele: reponse.modele,
        date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }

      setMessages((prev) => [...prev, reponseAssistant])
    } catch (err) {
      const messageErreur =
        err.message || 'Le service Ollama est temporairement indisponible.'
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `⚠️ ${messageErreur}\n\n*Note : Assurez-vous qu'Ollama est démarré sur votre machine avec un modèle compatible (ex: \`ollama run llama3.1\`).*`,
          date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          estErreur: true,
        },
      ])
    } finally {
      setChargement(false)
    }
  }

  const gererToucheEntree = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      envoyerMessage()
    }
  }

  const gererFichier = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      setFichierJoint(file)
    }
  }

  const prenom = utilisateur?.nom?.split(' ')?.[0] || 'Hamza'

  const suggestions = [
    {
      titre: "Résume l'activité du refuge cette semaine",
      sousTitre: 'Adoptions, admissions récentes et soins prioritaires',
      prompt: "Résume l'activité du refuge cette semaine en détaillant les adoptions récentes, les admissions et les soins prioritaires.",
      icone: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
          <line x1="18" x2="18" y1="20" y2="10" />
          <line x1="12" x2="12" y1="20" y2="4" />
          <line x1="6" x2="6" y1="20" y2="14" />
        </svg>
      ),
    },
    {
      titre: "Quelles demandes d'adoption sont en attente ?",
      sousTitre: 'Consulter les dossiers de candidatures récents',
      prompt: "Quelles sont les demandes d'adoption actuellement en attente d'évaluation par l'équipe ?",
      icone: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect height="4" rx="1" ry="1" width="8" x="8" y="2" />
          <path d="M9 12h6M9 16h6" />
        </svg>
      ),
    },
    {
      titre: 'Quels animaux sont actuellement en soin ?',
      sousTitre: 'Suivi des traitements vétérinaires et convalescences',
      prompt: 'Quels animaux sont actuellement sous protocole de soin vétérinaire ou en période de convalescence ?',
      icone: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
          <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
          <circle cx="20" cy="10" r="2" />
        </svg>
      ),
    },
    {
      titre: 'Aide-moi à enregistrer un nouvel animal',
      sousTitre: "Génération guidée de fiche d'admission",
      prompt: "Aide-moi à enregistrer un nouvel animal au sanctuaire. Pose-moi les questions pas à pas pour établir la fiche d'admission.",
      icone: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="12" x2="12" y1="18" y2="12" />
          <line x1="9" x2="15" y1="15" y2="15" />
        </svg>
      ),
    },
  ]

  return (
    <main className="relative pt-16 flex-1 w-full bg-[#FFF5EF] flex flex-col justify-between">
      <div className="w-full pt-10 sm:pt-14 px-6 md:px-10 pb-12 max-w-5xl mx-auto flex flex-col items-center justify-center min-h-[calc(100vh-8rem)]">
        {/* Zone centrale de concentration (max 820px) */}
        <div className="w-full max-w-[820px] flex flex-col items-center text-center">
          {/* Badge de statut du modèle local Ollama */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#EADCD4] shadow-[0_1px_3px_rgba(52,46,43,0.04)] mb-space-md transition-all duration-200 whitespace-nowrap text-[#342E2B] text-[13px] font-medium">
            <span className="relative flex h-2 w-2">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  statutOllama.disponible ? 'bg-[#2E6F40]' : 'bg-[#C65335]'
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  statutOllama.disponible ? 'bg-[#2E6F40]' : 'bg-[#C65335]'
                }`}
              />
            </span>
            <span className="tracking-wide">{statutOllama.message}</span>
            <span className="material-symbols-outlined text-[15px] text-[#8D7B74]">lock</span>
          </div>

          <h1 className="font-display-lg text-display-lg text-[#342E2B] tracking-tight mb-2 font-bold">
            Bonjour, {prenom}.
          </h1>
          <p className="font-headline-sm text-headline-sm text-[#C65335] font-semibold mb-4">
            Comment puis-je vous aider aujourd'hui ?
          </p>

          <div className="max-w-xl mx-auto px-5 py-3 bg-white/90 border border-[#EADCD4] shadow-[0_1px_3px_rgba(52,46,43,0.03)] backdrop-blur-sm mb-8 rounded-2xl">
            <p className="font-body-md text-body-md text-[#57423C] leading-relaxed text-center">
              Je suis <span className="font-semibold text-[#342E2B]">Rafiq</span>, votre assistant au quotidien pour faciliter la gestion et le suivi bienveillant des résidents du sanctuaire.
            </p>
          </div>

          {/* Discussion interactive si des messages existent */}
          {messages.length > 0 && (
            <div className="w-full text-left space-y-4 mb-8">
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`p-5 rounded-2xl border transition-all duration-200 ${
                    msg.role === 'user'
                      ? 'bg-white border-[#EADCD4] ml-auto max-w-[85%] shadow-sm'
                      : msg.estErreur
                        ? 'bg-red-50/60 border-red-200 text-red-900 max-w-[92%]'
                        : 'bg-white/95 border-[#EADCD4] shadow-sm max-w-[92%]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2 pb-1 border-b border-[#F0E6E0]">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          msg.role === 'user' ? 'text-[#C65335]' : 'text-[#2E6F40]'
                        }`}
                      >
                        {msg.role === 'user' ? (utilisateur?.nom || 'Vous') : 'Rafiq Assistant'}
                      </span>
                    </div>
                    {msg.date && (
                      <span className="text-[11px] text-[#8D7B74]">{msg.date}</span>
                    )}
                  </div>
                  <div className="text-[14px] leading-relaxed whitespace-pre-wrap text-[#342E2B]">
                    {msg.content}
                  </div>
                </div>
              ))}
              {chargement && (
                <div className="p-4 rounded-2xl bg-white border border-[#EADCD4] shadow-sm flex items-center gap-3 text-sm text-[#8D7B74]">
                  <span className="material-symbols-outlined text-[20px] animate-spin text-[#C65335]">
                    progress_activity
                  </span>
                  <span>Rafiq synthétise les données du sanctuaire...</span>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>
          )}

          {/* Boîte de saisie principale */}
          <div className="w-full mb-8 relative">
            <div
              id="input-container"
              className="w-full bg-white border border-[#EADCD4] rounded-2xl shadow-[0_2px_8px_rgba(52,46,43,0.04)] focus-within:border-[#C65335] focus-within:ring-2 focus-within:ring-[#C65335]/15 transition-all duration-200 p-4 flex flex-col gap-3 text-left"
            >
              <div className="relative w-full">
                <textarea
                  ref={textareaRef}
                  value={prompt}
                  onChange={ajusterHauteur}
                  onKeyDown={gererToucheEntree}
                  rows={3}
                  id="prompt-input"
                  placeholder="Posez une question sur un pensionnaire, rédigez un suivi de soins, ou demandez un résumé opérationnel..."
                  className="w-full bg-transparent resize-none border-0 focus:outline-none font-body-md text-body-md text-[#342E2B] placeholder:text-[#8D7B74]/70 leading-relaxed max-h-48 overflow-y-auto"
                />
              </div>

              {fichierJoint && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-[#FFF5EF] rounded-xl border border-[#EADCD4] text-xs text-[#57423C]">
                  <span className="truncate flex items-center gap-1.5 font-medium">
                    <span className="material-symbols-outlined text-[16px] text-[#C65335]">
                      description
                    </span>
                    {fichierJoint.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFichierJoint(null)}
                    className="text-[#8D7B74] hover:text-[#ba1a1a] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={gererFichier}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    id="btn-attach"
                    title="Joindre un dossier ou carnet vétérinaire"
                    className="group flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#57423C] hover:text-[#C65335] hover:bg-[#FFF5EF] transition-all duration-200 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px] group-hover:scale-105 transition-transform">
                      attach_file
                    </span>
                    <span className="font-label-md text-label-md">Dossier / Image</span>
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span id="char-count" className="hidden sm:inline font-label-sm text-label-sm text-[#8D7B74]">
                    {prompt.length} / 2000
                  </span>
                  <button
                    id="send-button"
                    type="button"
                    disabled={!prompt.trim() || chargement}
                    onClick={() => envoyerMessage()}
                    title="Envoyer la requête"
                    className={`w-10 h-10 rounded-xl bg-[#C65335] text-white flex items-center justify-center shadow-sm transition-all duration-200 cursor-pointer ${
                      !prompt.trim() || chargement
                        ? 'opacity-40 cursor-not-allowed'
                        : 'hover:bg-[#B44629] active:scale-95'
                    }`}
                  >
                    {chargement ? (
                      <span className="material-symbols-outlined text-[20px] animate-spin">
                        progress_activity
                      </span>
                    ) : (
                      <span className="material-symbols-outlined text-[22px]">arrow_upward</span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Grille de suggestions si la conversation débute */}
          {messages.length === 0 && (
            <div className="w-full text-left mb-6">
              <div className="flex items-center justify-between mb-3 px-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-[#57423C] font-semibold">
                  Actions et questions suggérées
                </span>
                <span className="font-label-sm text-label-sm text-[#6F5A53]">
                  Cliquez pour charger la requête
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full">
                {suggestions.map((card, idx) => (
                  <div
                    key={idx}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setPrompt(card.prompt)
                      if (textareaRef.current) {
                        textareaRef.current.focus()
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setPrompt(card.prompt)
                        textareaRef.current?.focus()
                      }
                    }}
                    className="suggestion-card group relative p-5 rounded-2xl bg-white border border-[#EADCD4] shadow-[0_2px_8px_rgba(52,46,43,0.06)] hover:shadow-[0_8px_20px_rgba(52,46,43,0.10)] hover:border-[#C65335]/50 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FBE9E1] flex items-center justify-center text-[#C65335] flex-shrink-0">
                          {card.icone}
                        </div>
                        <span className="font-label-lg text-label-lg text-[#342E2B] group-hover:text-[#C65335] transition-colors font-semibold">
                          {card.titre}
                        </span>
                      </div>
                      <div className="w-7 h-7 rounded-lg bg-[#F7ECE7] flex items-center justify-center text-[#57423C] group-hover:bg-[#C65335] group-hover:text-white transition-all duration-200 flex-shrink-0">
                        <span className="material-symbols-outlined text-[16px]">north_east</span>
                      </div>
                    </div>
                    <p className="font-body-sm text-body-sm text-[#57423C] pl-10">
                      {card.sousTitre}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Avis de non-responsabilité */}
          <div className="flex items-center justify-center gap-2 text-center max-w-xl pb-4">
            <span className="material-symbols-outlined text-[16px] text-[#8D7B74] flex-shrink-0">
              info
            </span>
            <p className="font-label-sm text-label-sm text-[#6F5A53] leading-tight">
              Rafiq AI peut faire des erreurs de synthèse. Vérifiez toujours les ordonnances et décisions officielles.
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
