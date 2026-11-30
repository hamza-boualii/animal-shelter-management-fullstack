export default function DonPhotoModal({ photo, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1610]/70 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl overflow-hidden max-w-lg w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <img
            src={photo.photoUrl}
            alt="Don"
            className="w-full max-h-[70vh] object-contain bg-black/5"
          />
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="p-4 bg-white border-t border-[#F0E6E0]">
          <h4 className="font-semibold text-sm text-[#342E2B]">{photo.nom}</h4>
          <p className="text-xs text-[#8D7B74] mt-0.5">{photo.desc}</p>
        </div>
      </div>
    </div>
  )
}
