import { useEffect, useState } from 'react'

export default function SplashScreen({ onComplete }) {
  const [progress, setProgress] = useState(0)
  const [fadeOut, setFadeOut] = useState(false)

  useEffect(() => {
    // Animate progress bar over 4.5 seconds
    const startTime = Date.now()
    const duration = 4500

    const tick = () => {
      const elapsed = Date.now() - startTime
      const pct = Math.min((elapsed / duration) * 100, 100)
      setProgress(pct)
      if (pct < 100) {
        requestAnimationFrame(tick)
      } else {
        // Bar full — fade out the splash, then unmount
        setTimeout(() => {
          setFadeOut(true)
          setTimeout(onComplete, 400)
        }, 300)
      }
    }

    requestAnimationFrame(tick)
  }, [onComplete])

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: '#1E2A6E',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '2.5rem',
        opacity: fadeOut ? 0 : 1,
        transition: 'opacity 0.4s ease',
        pointerEvents: fadeOut ? 'none' : 'auto',
      }}
    >
      {/* Logo text — matches exact brand colors from image */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 0 }}>
        <span
          style={{
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: 'clamp(2.5rem, 8vw, 4rem)',
            fontWeight: 800,
            color: '#F97316',   // orange
            letterSpacing: '-0.02em',
          }}
        >
          Quick
        </span>
        <span
          style={{
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: 'clamp(2.5rem, 8vw, 4rem)',
            fontWeight: 800,
            color: '#FFFFFF',   // white
            letterSpacing: '-0.02em',
          }}
        >
          Res
        </span>
        <span
          style={{
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: 'clamp(2.5rem, 8vw, 4rem)',
            fontWeight: 800,
            color: '#F97316',   // orange
            letterSpacing: '-0.02em',
          }}
        >
          Q
        </span>
      </div>

      {/* Loading bar */}
      <div style={{ width: 'min(320px, 70vw)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div
          style={{
            width: '100%',
            height: 5,
            backgroundColor: 'rgba(255,255,255,0.15)',
            borderRadius: 99,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              backgroundColor: '#F97316',   // burnt orange
              borderRadius: 99,
              transition: 'width 0.05s linear',
            }}
          />
        </div>
        <p
          style={{
            textAlign: 'center',
            fontSize: '0.75rem',
            fontWeight: 500,
            color: 'rgba(255,255,255,0.45)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          Loading…
        </p>
      </div>
    </div>
  )
}