export default function StatCard({
  label,
  value,
  sublabel,
  icon,
  containerClassName,
  innerClassName,
  labelClassName,
  valueClassName,
  sublabelClassName,
  sublabelTag = 'span',
  iconWrapperClassName,
}) {
  const SublabelEl = sublabelTag === 'p' ? 'p' : 'span'

  return (
    <div
      className={`bg-white border border-[#F0E6E0] rounded-2xl h-[112px] shadow-[0_1px_4px_rgba(52,46,43,0.04)] hover:shadow-[0_4px_12px_rgba(52,46,43,0.06)] transition-all duration-200 flex items-center justify-between ${containerClassName || 'px-5 py-4'}`}
    >
      <div className={innerClassName || 'flex flex-col min-w-0'}>
        <span className={labelClassName || 'text-[11px] leading-4 font-semibold uppercase tracking-wider text-[#8D7B74]'}>
          {label}
        </span>
        <span className={valueClassName || 'text-[30px] font-bold leading-none mt-1.5 text-[#342E2B]'}>
          {value}
        </span>
        <SublabelEl className={sublabelClassName || 'text-[12px] leading-4 text-[#8D7B74] mt-1.5 truncate'}>
          {sublabel}
        </SublabelEl>
      </div>
      <div className={iconWrapperClassName || 'w-11 h-11 rounded-xl bg-[#FBF5F2] border border-[#F1E6E1] flex items-center justify-center flex-shrink-0 ml-3 text-[#C65335]'}>
        <span className="material-symbols-outlined text-[22px] text-[#C65335]">{icon}</span>
      </div>
    </div>
  )
}
