import { useEffect, useRef, useState } from 'react'

const WORD = 'CODEX'
const DRIFT_MS = 1400
const FORMATION_MS = 2800
const HOLD_MS = 1500
const TRANSITION_MS = 900
const FONT_TIMEOUT_MS = 1200
const RESIZE_DEBOUNCE_MS = 250

const FORMATION_END_MS = DRIFT_MS + FORMATION_MS
const HOLD_END_MS = FORMATION_END_MS + HOLD_MS
const TOTAL_MS = HOLD_END_MS + TRANSITION_MS

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

/**
 * Render "CODEX" to an offscreen canvas and sample opaque pixel coordinates
 * as particle constellation targets.
 */
function sampleWordTargets(width, height) {
  const isMobile = width < 600
  const samplingGap = isMobile ? 7 : width > 1200 ? 6 : 5
  const maxTextWidth = width * (isMobile ? 0.88 : 0.82)

  let fontSize = isMobile
    ? Math.min(width * 0.21, 108)
    : Math.min(width * 0.145, 168)

  const offscreen = document.createElement('canvas')
  const offCtx = offscreen.getContext('2d', { willReadFrequently: true })
  if (!offCtx) {
    return { targets: [], samplingGap }
  }

  // Measure with manual letter spacing and scale down if needed to prevent horizontal overflow
  const measureSpacedWidth = (size) => {
    offCtx.font = `800 ${size}px "Sora", system-ui, -apple-system, sans-serif`
    const spacing = size * 0.08
    let total = 0
    for (let i = 0; i < WORD.length; i += 1) {
      total += offCtx.measureText(WORD[i]).width
      if (i < WORD.length - 1) total += spacing
    }
    return { total, spacing }
  }

  let { total: textWidth, spacing } = measureSpacedWidth(fontSize)
  if (textWidth > maxTextWidth && textWidth > 0) {
    fontSize = Math.floor(fontSize * (maxTextWidth / textWidth))
    ;({ total: textWidth, spacing } = measureSpacedWidth(fontSize))
  }

  const offWidth = Math.max(1, Math.ceil(width))
  const offHeight = Math.max(1, Math.ceil(height))
  offscreen.width = offWidth
  offscreen.height = offHeight

  offCtx.clearRect(0, 0, offWidth, offHeight)
  offCtx.font = `800 ${fontSize}px "Sora", system-ui, -apple-system, sans-serif`
  offCtx.fillStyle = '#ffffff'
  offCtx.textBaseline = 'middle'
  offCtx.textAlign = 'left'

  let cursorX = (offWidth - textWidth) / 2
  const centerY = offHeight / 2

  for (let i = 0; i < WORD.length; i += 1) {
    const ch = WORD[i]
    offCtx.fillText(ch, cursorX, centerY)
    cursorX += offCtx.measureText(ch).width + spacing
  }

  const { data } = offCtx.getImageData(0, 0, offWidth, offHeight)
  const targets = []
  const alphaThreshold = 128

  for (let y = 0; y < offHeight; y += samplingGap) {
    for (let x = 0; x < offWidth; x += samplingGap) {
      const alpha = data[(y * offWidth + x) * 4 + 3]
      if (alpha > alphaThreshold) {
        targets.push({ x, y })
      }
    }
  }

  return { targets, samplingGap }
}

function createParticle(target, width, height) {
  const x0 = Math.random() * width
  const y0 = Math.random() * height
  const angle = Math.random() * Math.PI * 2
  const speed = 10 + Math.random() * 14
  const vx = Math.cos(angle) * speed
  const vy = Math.sin(angle) * speed
  const driftSec = DRIFT_MS / 1000

  return {
    x0,
    y0,
    vx,
    vy,
    // Exact position at end of Drift phase for seamless handoff into Formation
    sx: clamp(x0 + vx * driftSec, 0, width),
    sy: clamp(y0 + vy * driftSec, 0, height),
    tx: target.x,
    ty: target.y,
    x: x0,
    y: y0,
    radius: 1 + Math.random() * 0.7,
    alpha: 0.68 + Math.random() * 0.32,
    delay: Math.random() * 0.35
  }
}

/**
 * Fullscreen Canvas 2D intro:
 * Drift (~1.4s) -> CODEX constellation formation (~2.8s) -> Hold (~1.5s) -> Fade transition (~0.9s).
 */
const CodexIntro = ({ onTransitionStart, onComplete }) => {
  const canvasRef = useRef(null)
  const [isFading, setIsFading] = useState(false)

  const transitionCallbackRef = useRef(onTransitionStart)
  const completeCallbackRef = useRef(onComplete)

  useEffect(() => {
    transitionCallbackRef.current = onTransitionStart
    completeCallbackRef.current = onComplete
  }, [onTransitionStart, onComplete])

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motionQuery.matches) {
      transitionCallbackRef.current?.()
      completeCallbackRef.current?.()
      return undefined
    }

    const canvas = canvasRef.current
    if (!canvas) {
      transitionCallbackRef.current?.()
      completeCallbackRef.current?.()
      return undefined
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      transitionCallbackRef.current?.()
      completeCallbackRef.current?.()
      return undefined
    }

    let cancelled = false
    let rafId = null
    let resizeTimerId = null
    let startTime = null
    let transitionFired = false

    let viewportWidth = window.innerWidth
    let viewportHeight = window.innerHeight
    let samplingGap = 6
    let particles = []

    const configureCanvasSize = () => {
      viewportWidth = window.innerWidth
      viewportHeight = window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      canvas.width = Math.floor(viewportWidth * dpr)
      canvas.height = Math.floor(viewportHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const buildParticles = (preserveDriftPositions = false) => {
      const { targets, samplingGap: nextGap } = sampleWordTargets(
        viewportWidth,
        viewportHeight
      )
      samplingGap = nextGap

      // Shuffle targets so particles converge organically across the word
      for (let i = targets.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1))
        const temp = targets[i]
        targets[i] = targets[j]
        targets[j] = temp
      }

      if (!preserveDriftPositions || particles.length === 0) {
        particles = targets.map((t) =>
          createParticle(t, viewportWidth, viewportHeight)
        )
        return
      }

      const nextParticles = targets.map((target, index) => {
        if (index < particles.length) {
          const p = particles[index]
          p.tx = target.x
          p.ty = target.y
          return p
        }
        return createParticle(target, viewportWidth, viewportHeight)
      })
      particles = nextParticles
    }

    const drawConstellationLines = (lineRamp) => {
      if (lineRamp <= 0 || particles.length === 0) return

      const maxDist = samplingGap * 1.9
      const maxDistSq = maxDist * maxDist
      const cellSize = maxDist
      const grid = new Map()

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        const cx = Math.floor(p.x / cellSize)
        const cy = Math.floor(p.y / cellSize)
        const key = `${cx},${cy}`
        let bucket = grid.get(key)
        if (!bucket) {
          bucket = []
          grid.set(key, bucket)
        }
        bucket.push(i)
      }

      ctx.lineWidth = 0.75

      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i]
        const cx = Math.floor(a.x / cellSize)
        const cy = Math.floor(a.y / cellSize)

        for (let ox = -1; ox <= 1; ox += 1) {
          for (let oy = -1; oy <= 1; oy += 1) {
            const neighbors = grid.get(`${cx + ox},${cy + oy}`)
            if (!neighbors) continue

            for (let n = 0; n < neighbors.length; n += 1) {
              const j = neighbors[n]
              if (j <= i) continue

              const b = particles[j]
              const dx = b.x - a.x
              const dy = b.y - a.y
              const distSq = dx * dx + dy * dy

              if (distSq > 0 && distSq < maxDistSq) {
                const dist = Math.sqrt(distSq)
                const alpha = (1 - dist / maxDist) * 0.24 * lineRamp
                if (alpha > 0.01) {
                  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`
                  ctx.beginPath()
                  ctx.moveTo(a.x, a.y)
                  ctx.lineTo(b.x, b.y)
                  ctx.stroke()
                }
              }
            }
          }
        }
      }
    }

    const renderFrame = (timestamp) => {
      if (cancelled) return
      if (startTime === null) startTime = timestamp

      const elapsed = timestamp - startTime
      ctx.clearRect(0, 0, viewportWidth, viewportHeight)

      // Phase 1: Drift fade-in; Phase 4: smooth canvas fade-out alongside CSS opacity
      const driftFade = clamp(elapsed / 500, 0, 1)
      const transitionFade =
        elapsed >= HOLD_END_MS
          ? 1 - clamp((elapsed - HOLD_END_MS) / TRANSITION_MS, 0, 1)
          : 1
      const visibilityFactor = driftFade * transitionFade

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]

        if (elapsed < DRIFT_MS) {
          const sec = elapsed / 1000
          p.x = clamp(p.x0 + p.vx * sec, 0, viewportWidth)
          p.y = clamp(p.y0 + p.vy * sec, 0, viewportHeight)
        } else if (elapsed < FORMATION_END_MS) {
          const phaseP = (elapsed - DRIFT_MS) / FORMATION_MS
          const localT = clamp((phaseP - p.delay) / (1 - p.delay), 0, 1)
          const eased = easeInOutCubic(localT)
          p.x = p.sx + (p.tx - p.sx) * eased
          p.y = p.sy + (p.ty - p.sy) * eased
        } else {
          p.x = p.tx
          p.y = p.ty
        }

        const dotAlpha = p.alpha * visibilityFactor
        ctx.fillStyle = `rgba(255, 255, 255, ${dotAlpha.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fill()
      }

      // Draw constellation links during the second half of formation onward
      const lineStart = DRIFT_MS + FORMATION_MS * 0.5
      if (elapsed >= lineStart) {
        const lineRamp =
          clamp((elapsed - lineStart) / (FORMATION_MS * 0.5), 0, 1) *
          transitionFade
        drawConstellationLines(lineRamp)
      }

      if (elapsed >= HOLD_END_MS && !transitionFired) {
        transitionFired = true
        setIsFading(true)
        transitionCallbackRef.current?.()
      }

      if (elapsed < TOTAL_MS) {
        rafId = window.requestAnimationFrame(renderFrame)
      } else {
        completeCallbackRef.current?.()
      }
    }

    const handleResize = () => {
      if (resizeTimerId !== null) {
        window.clearTimeout(resizeTimerId)
      }
      resizeTimerId = window.setTimeout(() => {
        if (cancelled) return
        configureCanvasSize()
        buildParticles(true)
      }, RESIZE_DEBOUNCE_MS)
    }

    const handleMotionChange = (event) => {
      if (event.matches && !cancelled) {
        cancelled = true
        if (rafId !== null) window.cancelAnimationFrame(rafId)
        transitionCallbackRef.current?.()
        completeCallbackRef.current?.()
      }
    }

    window.addEventListener('resize', handleResize)
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotionChange)
    }

    const waitForFont = async () => {
      if (document.fonts && typeof document.fonts.load === 'function') {
        await Promise.race([
          document.fonts.load('800 64px "Sora"').catch(() => []),
          new Promise((resolve) => window.setTimeout(resolve, FONT_TIMEOUT_MS))
        ])
      }
    }

    waitForFont().then(() => {
      if (cancelled) return
      configureCanvasSize()
      buildParticles(false)
      rafId = window.requestAnimationFrame(renderFrame)
    })

    return () => {
      cancelled = true
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      if (resizeTimerId !== null) window.clearTimeout(resizeTimerId)
      window.removeEventListener('resize', handleResize)
      if (typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', handleMotionChange)
      }
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={
        isFading
          ? 'codex-intro-canvas codex-intro-canvas--fading'
          : 'codex-intro-canvas'
      }
    />
  )
}

export default CodexIntro
