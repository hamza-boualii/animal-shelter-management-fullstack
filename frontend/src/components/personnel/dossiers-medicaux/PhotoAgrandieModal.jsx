export default function PhotoAgrandieModal({ photo, onClose }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
    >
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className="relative bg-white rounded-3xl text-left overflow-hidden shadow-2xl transform transition-all w-full max-w-2xl z-10">
        <div className="px-space-lg py-space-md bg-[#FDF1EC] flex items-center justify-between">
          <span className="font-label-md text-label-md text-on-surface font-bold">
            Photo médicale
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8D7B74] hover:text-[#201a18] hover:bg-[#F7ECE7] transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="p-space-md flex flex-col items-center justify-center bg-black/5">
          <img
            src={photo.startsWith('http') ? photo : `/api${photo}`}
            alt="Photo médicale agrandie"
            className="max-h-[60vh] w-auto rounded-xl object-contain shadow-sm"
          />
        </div>
      </div>
    </div>
  )
}
