import { useEffect, useRef } from 'react'
import { animate } from 'animejs'

const MASCOTTE_ACTIVEE = false

export default function MascotCameo({
  mode = 'float',
  taille = 60,
  bulle = null,
  titreBulle = 'Rafiq Scout',
  className = '',
}) {
  const conteneurRef = useRef(null)
  const animRef = useRef(null)

  useEffect(() => {
    if (!MASCOTTE_ACTIVEE) return
    const el = conteneurRef.current
    if (!el) return

    try {
      if (mode === 'float') {
        animRef.current = animate(el, {
          translateY: [-4, 4],
          duration: 2200,
          loop: true,
          alternate: true,
          ease: 'inOutQuad',
        })
      } else if (mode === 'bounce') {
        animRef.current = animate(el, {
          translateY: [0, -12, 0],
          scale: [1, 1.05, 1],
          duration: 950,
          loop: true,
          ease: 'outQuad',
        })
      } else if (mode === 'wag') {
        animRef.current = animate(el, {
          rotate: [-6, 6],
          duration: 650,
          loop: true,
          alternate: true,
          ease: 'inOutSine',
        })
      } else if (mode === 'peek') {
        animRef.current = animate(el, {
          translateX: [-10, 0],
          rotate: [-4, 2],
          duration: 1600,
          loop: true,
          alternate: true,
          ease: 'inOutCubic',
        })
      } else if (mode === 'sit') {
        animRef.current = animate(el, {
          scale: [1, 1.03, 1],
          translateY: [0, -2, 0],
          duration: 2400,
          loop: true,
          ease: 'inOutQuad',
        })
      }
    } catch {
      animRef.current = null
    }

    return () => {
      try {
        if (animRef.current && typeof animRef.current.pause === 'function') {
          animRef.current.pause()
        }
      } catch {
        animRef.current = null
      }
    }
  }, [mode])

  if (!MASCOTTE_ACTIVEE) {
    return null
  }

  return (
    <div className={`inline-flex items-center gap-3.5 ${className}`}>
      <div
        ref={conteneurRef}
        className="shrink-0 select-none flex items-center justify-center will-change-transform cursor-pointer transition-transform hover:scale-110 active:scale-95 duration-200"
        style={{ width: `${taille}px`, height: `${taille}px` }}
      >
        <img
          src="/images/mascot/rafiq-mascot.png"
          alt="Mascotte Rafiq Scout"
          className="w-full h-full object-contain filter drop-shadow-md pointer-events-none"
          loading="lazy"
        />
      </div>
      {bulle && (
        <div className="bg-white p-3.5 rounded-2xl shadow-warm-lg border border-brand-burnt/15 max-w-xs transition-all duration-300 hover:shadow-warm-md">
          {titreBulle && (
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-burnt mb-0.5">
              {titreBulle}
            </p>
          )}
          <p className="text-xs font-semibold text-brand-dark leading-snug">{bulle}</p>
        </div>
      )}
    </div>
  )
}
