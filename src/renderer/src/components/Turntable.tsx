import { useEffect, useRef } from 'react'
import { Track } from '../types/music'
import { COVER_SIZE, createPixelCoverData, loadRemotePixelCover } from '../utils/pixelCover'

interface TurntableProps {
  track: Track
  isPlaying: boolean
  progressRatio: number
  onTogglePlay: () => void
  onNeedleDrop?: () => void
}

const VIRTUAL_W = 164
const VIRTUAL_H = 106
const PLATTER_CX = 60
const PLATTER_CY = 54
const VINYL_RADIUS = 38
const LABEL_RADIUS = 14.5

interface FloatingNote {
  x: number
  y: number
  age: number
  life: number
  double: boolean
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

function shadeRgb([r, g, b]: [number, number, number], delta: number): [number, number, number] {
  return [
    Math.max(0, Math.min(255, r + delta)),
    Math.max(0, Math.min(255, g + delta)),
    Math.max(0, Math.min(255, b + delta))
  ]
}

function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1
): void {
  ctx.fillStyle = color
  let ix0 = Math.round(x0)
  let iy0 = Math.round(y0)
  const ix1 = Math.round(x1)
  const iy1 = Math.round(y1)
  const dx = Math.abs(ix1 - ix0)
  const dy = Math.abs(iy1 - iy0)
  const sx = ix0 < ix1 ? 1 : -1
  const sy = iy0 < iy1 ? 1 : -1
  let err = dx - dy

  for (;;) {
    ctx.fillRect(ix0, iy0, thickness, thickness)
    if (ix0 === ix1 && iy0 === iy1) break
    const e2 = 2 * err
    if (e2 > -dy) {
      err -= dy
      ix0 += sx
    }
    if (e2 < dx) {
      err += dx
      iy0 += sy
    }
  }
}

function drawPixelCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string
): void {
  ctx.fillStyle = color
  const r2 = radius * radius
  const rInt = Math.ceil(radius)
  for (let dy = -rInt; dy <= rInt; dy++) {
    for (let dx = -rInt; dx <= rInt; dx++) {
      if (dx * dx + dy * dy <= r2) {
        ctx.fillRect(cx + dx, cy + dy, 1, 1)
      }
    }
  }
}

function drawPixelNote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  double: boolean,
  alpha: number
): void {
  const px = Math.round(x)
  const py = Math.round(y)
  ctx.save()
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
  ctx.fillStyle = '#f6d496'
  if (double) {
    // ♫ tiny pixel sprite
    ctx.fillRect(px, py + 3, 2, 2)
    ctx.fillRect(px + 1, py, 1, 4)
    ctx.fillRect(px + 2, py, 3, 1)
    ctx.fillRect(px + 4, py, 1, 4)
    ctx.fillRect(px + 3, py + 3, 2, 2)
  } else {
    // ♪ tiny pixel sprite
    ctx.fillRect(px, py + 3, 2, 2)
    ctx.fillRect(px + 1, py, 1, 4)
    ctx.fillRect(px + 2, py, 2, 1)
    ctx.fillRect(px + 3, py + 1, 1, 1)
  }
  ctx.restore()
}

export function Turntable({
  track,
  isPlaying,
  progressRatio,
  onTogglePlay,
  onNeedleDrop
}: TurntableProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const isPlayingRef = useRef(isPlaying)
  const progressRef = useRef(progressRatio)
  const onNeedleDropRef = useRef(onNeedleDrop)
  const waitingNeedleDropRef = useRef(false)
  const displayedTrackRef = useRef<Track>(track)
  const pendingTrackRef = useRef<Track | null>(null)
  const coverDataRef = useRef<ImageData>(createPixelCoverData(track))
  const pendingCoverRef = useRef<ImageData | null>(null)

  // Animation state
  const stateRef = useRef({
    angle: 0,
    armAngle: 0.02, // 0.02 = parked on rest, ~0.46..0.68 = playing on vinyl
    swapPhase: 'idle' as 'idle' | 'out' | 'in',
    swapOffsetX: 0,
    noteTimer: 0,
    notes: [] as FloatingNote[]
  })

  useEffect(() => {
    isPlayingRef.current = isPlaying
  }, [isPlaying])

  useEffect(() => {
    progressRef.current = progressRatio
  }, [progressRatio])

  useEffect(() => {
    onNeedleDropRef.current = onNeedleDrop
  }, [onNeedleDrop])

  // Trigger cozy vinyl swap animation when track changes
  useEffect(() => {
    if (track.id === displayedTrackRef.current.id) return

    pendingTrackRef.current = track
    pendingCoverRef.current = createPixelCoverData(track)
    waitingNeedleDropRef.current = true
    stateRef.current.swapPhase = 'out'

    if (track.coverUrl) {
      return loadRemotePixelCover(track.coverUrl, (data, colors) => {
        if (displayedTrackRef.current.id === track.id) {
          coverDataRef.current = data
          displayedTrackRef.current = { ...displayedTrackRef.current, ...colors }
        } else if (pendingTrackRef.current?.id === track.id) {
          pendingCoverRef.current = data
          pendingTrackRef.current = { ...pendingTrackRef.current, ...colors }
        }
      })
    }
    return undefined
  }, [track])

  // Also load remote cover for initial track if Spotify URL is provided
  useEffect(() => {
    if (!track.coverUrl) return undefined
    return loadRemotePixelCover(track.coverUrl, (data, colors) => {
      if (displayedTrackRef.current.id === track.id) {
        coverDataRef.current = data
        displayedTrackRef.current = { ...displayedTrackRef.current, ...colors }
      }
    })
  }, [track.id, track.coverUrl])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    // Scratch buffer for crisp per-pixel vinyl rendering
    const vinylCanvas = document.createElement('canvas')
    const vinylBox = (VINYL_RADIUS + 2) * 2
    vinylCanvas.width = vinylBox
    vinylCanvas.height = vinylBox
    const vinylCtx = vinylCanvas.getContext('2d')!
    const vinylImg = vinylCtx.createImageData(vinylBox, vinylBox)

    let rafId = 0
    let lastTime = performance.now()

    const renderFrame = (now: number): void => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      const st = stateRef.current

      // 1. Update vinyl swap animation
      if (st.swapPhase === 'out') {
        st.swapOffsetX -= 260 * dt
        if (st.swapOffsetX <= -108) {
          st.swapOffsetX = -108
          if (pendingTrackRef.current) {
            displayedTrackRef.current = pendingTrackRef.current
            pendingTrackRef.current = null
          }
          if (pendingCoverRef.current) {
            coverDataRef.current = pendingCoverRef.current
            pendingCoverRef.current = null
          }
          st.swapPhase = 'in'
        }
      } else if (st.swapPhase === 'in') {
        st.swapOffsetX += 260 * dt
        if (st.swapOffsetX >= 0) {
          st.swapOffsetX = 0
          st.swapPhase = 'idle'
        }
      }

      const activePlaying = isPlayingRef.current && st.swapPhase === 'idle'

      // 2. Spin platter & animate tonearm
      if (activePlaying) {
        st.angle = (st.angle + dt * 1.95) % (Math.PI * 2)
      }

      const targetArm = activePlaying ? 0.42 + progressRef.current * 0.24 : 0.02
      st.armAngle += (targetArm - st.armAngle) * Math.min(1, dt * 8)

      // Notify parent at the exact moment the new vinyl is seated and needle touches the groove
      if (waitingNeedleDropRef.current && activePlaying && st.armAngle >= 0.3) {
        waitingNeedleDropRef.current = false
        onNeedleDropRef.current?.()
      }

      // 3. Update floating pixel notes
      if (activePlaying && st.armAngle > 0.32) {
        st.noteTimer += dt
        if (st.noteTimer > 1.15) {
          st.noteTimer = 0
          st.notes.push({
            x: 92 + (Math.random() * 6 - 3),
            y: 66 + (Math.random() * 4 - 2),
            age: 0,
            life: 1.9,
            double: Math.random() > 0.45
          })
        }
      }
      st.notes = st.notes
        .map((n) => ({
          ...n,
          age: n.age + dt,
          y: n.y - 12 * dt,
          x: n.x + Math.sin(n.age * 4) * 4 * dt
        }))
        .filter((n) => n.age < n.life)

      // --- DRAW WOODEN DECK ---
      ctx.fillStyle = '#1b0f08'
      ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H)

      ctx.fillStyle = '#5a3922'
      ctx.fillRect(2, 2, VIRTUAL_W - 4, VIRTUAL_H - 4)

      // Subtle wood grain strips
      ctx.fillStyle = '#51321d'
      for (let gy = 6; gy < VIRTUAL_H - 4; gy += 7) {
        ctx.fillRect(3, gy, VIRTUAL_W - 6, 1)
      }
      ctx.fillStyle = '#664128'
      for (let gy = 10; gy < VIRTUAL_H - 4; gy += 11) {
        ctx.fillRect(4, gy, VIRTUAL_W - 8, 1)
      }

      // Deck bevel highlight & shadow
      ctx.fillStyle = '#855736'
      ctx.fillRect(2, 2, VIRTUAL_W - 4, 2)
      ctx.fillRect(2, 2, 2, VIRTUAL_H - 4)
      ctx.fillStyle = '#331d10'
      ctx.fillRect(2, VIRTUAL_H - 4, VIRTUAL_W - 4, 2)
      ctx.fillRect(VIRTUAL_W - 4, 2, 2, VIRTUAL_H - 4)

      // Top dust-cover hinges
      ctx.fillStyle = '#30241e'
      ctx.fillRect(22, 1, 14, 3)
      ctx.fillRect(126, 1, 14, 3)
      ctx.fillStyle = '#9c8672'
      ctx.fillRect(23, 2, 12, 1)
      ctx.fillRect(127, 2, 12, 1)

      // Brass corner screws
      const screws = [
        [6, 6],
        [VIRTUAL_W - 8, 6],
        [6, VIRTUAL_H - 8],
        [VIRTUAL_W - 8, VIRTUAL_H - 8]
      ]
      for (const [sx, sy] of screws) {
        ctx.fillStyle = '#2b180d'
        ctx.fillRect(sx, sy, 2, 2)
        ctx.fillStyle = '#c9a66b'
        ctx.fillRect(sx, sy, 1, 1)
      }

      // 33 RPM badge (top-left)
      ctx.fillStyle = '#2b190e'
      ctx.fillRect(6, 12, 11, 7)
      ctx.fillStyle = activePlaying ? '#6ee787' : '#85654a'
      ctx.fillRect(8, 14, 2, 3)
      ctx.fillRect(12, 14, 3, 3)

      // Power / Playing LED (bottom-left)
      ctx.fillStyle = '#24140b'
      ctx.fillRect(8, 88, 6, 6)
      if (activePlaying) {
        ctx.fillStyle = 'rgba(255, 179, 71, 0.35)'
        ctx.fillRect(7, 87, 8, 8)
        ctx.fillStyle = '#ff9f2e'
        ctx.fillRect(9, 89, 4, 4)
        ctx.fillStyle = '#fff0b8'
        ctx.fillRect(10, 90, 2, 1)
      } else {
        ctx.fillStyle = '#5c261d'
        ctx.fillRect(9, 89, 4, 4)
      }

      // --- PLATTER WELL & STROBE RIM ---
      drawPixelCircle(ctx, PLATTER_CX, PLATTER_CY, 44, '#1b0f08')
      drawPixelCircle(ctx, PLATTER_CX, PLATTER_CY, 42, '#7d6c5d')
      drawPixelCircle(ctx, PLATTER_CX, PLATTER_CY, 40, '#241914')

      // Strobe dots around platter rim
      ctx.fillStyle = '#d9c5ab'
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + st.angle * 0.5
        const sx = Math.round(PLATTER_CX + Math.cos(a) * 41)
        const sy = Math.round(PLATTER_CY + Math.sin(a) * 41)
        ctx.fillRect(sx, sy, 1, 1)
      }

      // Center felt spindle (visible while vinyl swaps)
      drawPixelCircle(ctx, PLATTER_CX, PLATTER_CY, 4, '#36271f')
      ctx.fillStyle = '#d8be98'
      ctx.fillRect(PLATTER_CX - 1, PLATTER_CY - 1, 2, 2)

      // --- SPINNING PIXEL-PERFECT VINYL ---
      const activeTrack = displayedTrackRef.current
      const baseRgb = hexToRgb(activeTrack.vinylColor)
      const hiRgb = hexToRgb(activeTrack.vinylHighlight)
      const darkGroove = shadeRgb(baseRgb, -14)
      const lightGroove = shadeRgb(baseRgb, 10)
      const cover = coverDataRef.current.data

      const cosA = Math.cos(-st.angle)
      const sinA = Math.sin(-st.angle)
      const half = vinylBox / 2
      const data = vinylImg.data
      const shimmer = Math.sin(st.angle * 2) * 0.08

      for (let py = 0; py < vinylBox; py++) {
        const dy = py - half + 0.5
        for (let px = 0; px < vinylBox; px++) {
          const dx = px - half + 0.5
          const dist = Math.sqrt(dx * dx + dy * dy)
          const idx = (py * vinylBox + px) * 4

          if (dist > VINYL_RADIUS + 0.5) {
            data[idx + 3] = 0
            continue
          }

          let r = baseRgb[0]
          let g = baseRgb[1]
          let b = baseRgb[2]

          if (dist >= VINYL_RADIUS - 0.8) {
            // Crisp dark pixel outline
            r = 27
            g = 15
            b = 8
          } else if (dist <= 1.8) {
            // Spindle hole
            r = 232
            g = 207
            b = 160
          } else if (dist <= 2.9) {
            r = 27
            g = 15
            b = 8
          } else if (dist <= LABEL_RADIUS) {
            if (dist >= LABEL_RADIUS - 1.0) {
              // Crisp label rim
              r = 27
              g = 15
              b = 8
            } else {
              // Nearest-neighbor rotated pixel cover art
              const rx = dx * cosA - dy * sinA
              const ry = dx * sinA + dy * cosA
              const u = Math.floor(((rx / (LABEL_RADIUS - 1)) * 0.5 + 0.5) * COVER_SIZE)
              const v = Math.floor(((ry / (LABEL_RADIUS - 1)) * 0.5 + 0.5) * COVER_SIZE)
              const cu = Math.max(0, Math.min(COVER_SIZE - 1, u))
              const cv = Math.max(0, Math.min(COVER_SIZE - 1, v))
              const cIdx = (cv * COVER_SIZE + cu) * 4
              r = cover[cIdx]
              g = cover[cIdx + 1]
              b = cover[cIdx + 2]
            }
          } else {
            // Vinyl grooves + fixed diagonal lamp specular sheen
            const ring = Math.floor(dist)
            if (ring === 24 || ring === 32) {
              // Track separator groove
              ;[r, g, b] = shadeRgb(baseRgb, -20)
            } else if (ring % 3 === 0) {
              ;[r, g, b] = darkGroove
            } else if (ring % 5 === 1) {
              ;[r, g, b] = lightGroove
            }

            // Diagonal light sheen anchored to ~ -45 deg and +135 deg
            const normSum = Math.abs((dx + dy) / dist + shimmer)
            if (normSum < 0.34 && ring % 2 === 0) {
              r = hiRgb[0]
              g = hiRgb[1]
              b = hiRgb[2]
            } else if (normSum < 0.16) {
              ;[r, g, b] = shadeRgb(hiRgb, 18)
            }
          }

          data[idx] = r
          data[idx + 1] = g
          data[idx + 2] = b
          data[idx + 3] = 255
        }
      }

      vinylCtx.putImageData(vinylImg, 0, 0)
      ctx.drawImage(
        vinylCanvas,
        Math.round(PLATTER_CX - half + st.swapOffsetX),
        Math.round(PLATTER_CY - half)
      )

      // --- PITCH FADER (FAR RIGHT) ---
      ctx.fillStyle = '#24140b'
      ctx.fillRect(149, 48, 5, 44)
      ctx.fillStyle = '#140a05'
      ctx.fillRect(151, 50, 1, 40)
      // Tick marks
      ctx.fillStyle = '#a8855c'
      for (let ty = 52; ty <= 88; ty += 6) {
        ctx.fillRect(147, ty, 1, 1)
        ctx.fillRect(155, ty, 1, 1)
      }
      // Fader knob
      const knobY = activePlaying ? 67 : 74
      ctx.fillStyle = '#1b0f08'
      ctx.fillRect(147, knobY, 9, 6)
      ctx.fillStyle = '#c9a66b'
      ctx.fillRect(148, knobY + 1, 7, 4)
      ctx.fillStyle = '#f5e6c8'
      ctx.fillRect(149, knobY + 2, 5, 1)

      // --- TONEARM REST ---
      ctx.fillStyle = '#1b0f08'
      ctx.fillRect(128, 72, 7, 5)
      ctx.fillStyle = '#8c7a6b'
      ctx.fillRect(129, 73, 5, 3)

      // --- TONEARM PIVOT BASE ---
      const pivotX = 132
      const pivotY = 21
      drawPixelCircle(ctx, pivotX, pivotY, 10, '#1b0f08')
      drawPixelCircle(ctx, pivotX, pivotY, 8, '#544337')
      drawPixelCircle(ctx, pivotX, pivotY, 6, '#b8945a')
      drawPixelCircle(ctx, pivotX, pivotY, 3, '#f0d8a8')

      // --- ANIMATED TONEARM ---
      const armLen = 48
      const armAngle = Math.PI / 2 + st.armAngle
      const elbowX = pivotX + Math.cos(armAngle) * armLen
      const elbowY = pivotY + Math.sin(armAngle) * armLen

      const headAngle = armAngle + 0.34
      const headX = elbowX + Math.cos(headAngle) * 11
      const headY = elbowY + Math.sin(headAngle) * 11

      // Counterweight behind pivot
      const backX = pivotX - Math.cos(armAngle) * 8
      const backY = pivotY - Math.sin(armAngle) * 8

      // Drop shadow under tonearm
      const shadowShift = activePlaying ? 1 : 2
      drawPixelLine(
        ctx,
        pivotX + shadowShift,
        pivotY + shadowShift + 1,
        elbowX + shadowShift,
        elbowY + shadowShift + 1,
        'rgba(18, 9, 4, 0.55)',
        2
      )
      drawPixelLine(
        ctx,
        elbowX + shadowShift,
        elbowY + shadowShift + 1,
        headX + shadowShift,
        headY + shadowShift + 1,
        'rgba(18, 9, 4, 0.55)',
        3
      )

      // Counterweight
      drawPixelLine(ctx, pivotX, pivotY, backX, backY, '#3a2b22', 3)

      // Metallic arm tube
      drawPixelLine(ctx, pivotX, pivotY, elbowX, elbowY, '#75665a', 2)
      drawPixelLine(ctx, pivotX, pivotY, elbowX, elbowY, '#e3d4c0', 1)

      // Headshell & cartridge
      drawPixelLine(ctx, elbowX, elbowY, headX, headY, '#1b0f08', 4)
      drawPixelLine(ctx, elbowX, elbowY, headX, headY, '#47362b', 2)

      // Red stylus tip
      ctx.fillStyle = '#e85d4a'
      ctx.fillRect(Math.round(headX), Math.round(headY), 2, 2)

      // Re-draw pivot cap on top
      drawPixelCircle(ctx, pivotX, pivotY, 2, '#f5e6c8')

      // --- FLOATING COZY NOTES ---
      for (const note of st.notes) {
        const fade = note.age < 0.3 ? note.age / 0.3 : 1 - (note.age - 0.3) / (note.life - 0.3)
        drawPixelNote(ctx, note.x, note.y, note.double, fade)
      }

      rafId = requestAnimationFrame(renderFrame)
    }

    rafId = requestAnimationFrame(renderFrame)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return (
    <div className="relative flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={VIRTUAL_W}
        height={VIRTUAL_H}
        onClick={onTogglePlay}
        title={isPlaying ? 'Clique para pausar' : 'Clique para tocar'}
        className="w-[328px] h-[212px] cursor-pointer block"
      />
    </div>
  )
}
