export default function ChatMessage({ message, nomUtilisateur }) {
  return (
    <div
      className={`p-5 rounded-2xl border transition-all duration-200 ${
        message.role === 'user'
          ? 'bg-white border-[#EADCD4] ml-auto max-w-[85%] shadow-sm'
          : message.estErreur
            ? 'bg-red-50/60 border-red-200 text-red-900 max-w-[92%]'
            : 'bg-white/95 border-[#EADCD4] shadow-sm max-w-[92%]'
      }`}
    >
      <div className="flex items-center justify-between mb-2 pb-1 border-b border-[#F0E6E0]">
        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold uppercase tracking-wider ${
              message.role === 'user' ? 'text-[#C65335]' : 'text-[#2E6F40]'
            }`}
          >
            {message.role === 'user' ? (nomUtilisateur || 'Vous') : 'Rafiq Assistant'}
          </span>
        </div>
        {message.date && (
          <span className="text-[11px] text-[#8D7B74]">{message.date}</span>
        )}
      </div>
      <div className="text-[14px] leading-relaxed whitespace-pre-wrap text-[#342E2B]">
        {message.content}
      </div>
    </div>
  )
}
