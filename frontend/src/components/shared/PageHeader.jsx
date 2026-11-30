export default function PageHeader({ titre, description, action }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
      <div>
        <h1 className="text-[32px] font-bold text-[#342E2B] tracking-[-0.015em] mb-1 leading-tight">
          {titre}
        </h1>
        <p className="text-[15px] text-[#8D7B74] leading-relaxed">
          {description}
        </p>
      </div>
      {action}
    </div>
  )
}
