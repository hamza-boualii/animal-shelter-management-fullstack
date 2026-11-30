export default function DossierDetailModal({ dossier, onClose, onEdit, onPhotoAgrandie }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
    >
      <div
        className="fixed inset-0 bg-[#1f1610]/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className="relative bg-white rounded-3xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-2xl border border-[#ebdcd5] z-10">
        <div className="px-6 py-4 bg-[#fdfaf8] border-b border-[#ebdcd5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-[#2b2118]">Dossier médical</h3>
            <span className="text-[#786b62]">—</span>
            <span className="font-label-md text-label-md text-[#2b2118] font-semibold">
              {dossier.animal.nom}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#fdfaf8] hover:bg-[#f6eee9] text-[#786b62] hover:text-[#2b2118] flex items-center justify-center transition-colors text-lg font-medium cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-space-lg max-h-[calc(100vh-10rem)] overflow-y-auto space-y-space-lg">
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#FFF8F5] border border-[#EADCD4]">
            <img
              src={
                dossier.animal.photoUrl ||
                'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80'
              }
              alt={dossier.animal.nom}
              className="w-16 h-16 rounded-2xl object-cover border border-[#E8DFD8]"
            />
            <div>
              <h4 className="text-lg font-bold text-[#2b2118]">{dossier.animal.nom}</h4>
              <p className="text-xs text-[#C65335] font-semibold uppercase tracking-wider">
                {dossier.animal.espece} • {dossier.animal.race || 'Mixte'} • {dossier.animal.age || 'Âge non précisé'}
              </p>
              <p className="text-xs text-[#786b62] mt-0.5">
                Poids : {dossier.animal.poids ? `${dossier.animal.poids} kg` : 'Non renseigné'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-space-sm">
            <div className="bg-[#FDF1EC] p-space-md rounded-2xl">
              <span className="block font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                Stérilisation
              </span>
              <span className="font-label-md text-label-md text-on-surface font-bold">
                {dossier.sterilise === true
                  ? 'Stérilisé(e)'
                  : dossier.sterilise === false
                    ? 'Non stérilisé(e)'
                    : 'Information non précisée'}
              </span>
            </div>
            <div className="bg-[#FDF1EC] p-space-md rounded-2xl">
              <span className="block font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                Vaccins reçus
              </span>
              <span className="font-label-md text-label-md text-on-surface font-bold">
                {dossier.vaccins || dossier.vaccinations || 'À jour'}
              </span>
            </div>
            <div className="bg-[#FDF1EC] p-space-md rounded-2xl col-span-2">
              <span className="block font-label-sm text-label-sm text-[#8D7B74] uppercase tracking-wider mb-1">
                Allergies &amp; Restrictions
              </span>
              <span className="font-body-sm text-body-sm text-on-surface">
                {dossier.allergies || 'Aucune connue'}
              </span>
            </div>
          </div>
          <div>
            <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
              Traitements &amp; Soins en cours
            </span>
            <div className="bg-[#FDF1EC] p-space-md rounded-2xl font-body-sm text-body-sm text-on-surface leading-relaxed">
              {dossier.traitementsEnCours || 'Aucun traitement actif prescrit actuellement.'}
            </div>
          </div>
          <div>
            <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
              Observations médicales &amp; Évolution
            </span>
            <div className="bg-[#FDF1EC] p-space-md rounded-2xl font-body-sm text-body-sm text-on-surface leading-relaxed">
              {dossier.description || dossier.observations || 'Bilan de santé régulier du sanctuaire.'}
            </div>
          </div>
          {dossier.documentUrls && (
            <div>
              <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
                Documents médicaux
              </span>
              <div className="space-y-2">
                {dossier.documentUrls.split('\n').filter(Boolean).map((doc, idx) => (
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
          {dossier.photoUrls && (
            <div>
              <span className="block font-label-sm text-label-sm text-[#c65335] font-bold uppercase tracking-wider mb-2">
                Photos médicales
              </span>
              <div className="grid grid-cols-4 gap-3">
                {dossier.photoUrls.split('\n').filter(Boolean).map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onPhotoAgrandie(img)}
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
              onEdit(dossier)
            }}
            className="rounded-xl px-5 py-2 text-sm font-semibold text-white bg-[#c65335] hover:bg-[#af4429] shadow-sm transition-all cursor-pointer"
          >
            Modifier
          </button>
        </div>
      </div>
    </div>
  )
}
