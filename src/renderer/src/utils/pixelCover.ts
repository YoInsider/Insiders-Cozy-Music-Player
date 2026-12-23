import { CoverPattern, Track } from '../types/music'

export const COVER_SIZE = 24

const COZY_VINYL_PALETTES = [
  { vinylColor: '#262124', vinylHighlight: '#4b4147', labelBg: '#f2b866', labelAccent: '#a8442a' },
  { vinylColor: '#5c2424', vinylHighlight: '#8c3d3d', labelBg: '#f5e6c8', labelAccent: '#6b3e26' },
  { vinylColor: '#1f3b4d', vinylHighlight: '#3b6782', labelBg: '#a9d6e5', labelAccent: '#1b3a4b' },
  { vinylColor: '#25422e', vinylHighlight: '#457353', labelBg: '#d8e8c5', labelAccent: '#2f5d3a' },
  { vinylColor: '#7a304d', vinylHighlight: '#b55679', labelBg: '#ffd6e4', labelAccent: '#9e2a55' },
  { vinylColor: '#2c224a', vinylHighlight: '#554487', labelBg: '#7fd1e8', labelAccent: '#392763' },
  { vinylColor: '#8c5319', vinylHighlight: '#c98236', labelBg: '#ffe6a7', labelAccent: '#803d00' },
  { vinylColor: '#1b2845', vinylHighlight: '#365085', labelBg: '#f4e3b2', labelAccent: '#1c2541' }
] as const

const PATTERNS: CoverPattern[] = [
  'sunset',
  'coffee',
  'rain',
  'forest',
  'cherry',
  'midnight',
  'amber',
  'moon'
]

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

export function getVinylPaletteFromId(id: string): {
  vinylColor: string
  vinylHighlight: string
  labelBg: string
  labelAccent: string
  coverPattern: CoverPattern
} {
  const idx = hashString(id) % COZY_VINYL_PALETTES.length
  return {
    ...COZY_VINYL_PALETTES[idx],
    coverPattern: PATTERNS[idx]
  }
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number): string =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`
}

export function extractVinylColorsFromCover(data: ImageData): {
  vinylColor: string
  vinylHighlight: string
} {
  let sumR = 0
  let sumG = 0
  let sumB = 0
  let weightTotal = 0

  for (let i = 0; i < data.data.length; i += 4) {
    const r = data.data[i]
    const g = data.data[i + 1]
    const b = data.data[i + 2]
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const sat = max === 0 ? 0 : (max - min) / max
    // Favor saturated, mid-brightness pixels so vinyl gets rich cozy color
    const weight = 0.25 + sat * 2.5
    sumR += r * weight
    sumG += g * weight
    sumB += b * weight
    weightTotal += weight
  }

  const avgR = weightTotal > 0 ? sumR / weightTotal : 42
  const avgG = weightTotal > 0 ? sumG / weightTotal : 34
  const avgB = weightTotal > 0 ? sumB / weightTotal : 38

  // Deepen into rich pressed-vinyl shade so grooves & sheen stay readable
  const vR = avgR * 0.48 + 14
  const vG = avgG * 0.48 + 12
  const vB = avgB * 0.48 + 14

  return {
    vinylColor: toHex(vR, vG, vB),
    vinylHighlight: toHex(vR + 48, vG + 46, vB + 48)
  }
}

function drawPattern(ctx: CanvasRenderingContext2D, pattern: CoverPattern): void {
  const s = COVER_SIZE
  const rect = (x: number, y: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }

  switch (pattern) {
    case 'sunset': {
      rect(0, 0, s, 6, '#3a224a')
      rect(0, 6, s, 5, '#8c3b5c')
      rect(0, 11, s, 4, '#d96b43')
      rect(0, 15, s, 3, '#f2b866')
      rect(9, 9, 6, 6, '#ffe599')
      rect(8, 10, 8, 4, '#ffe599')
      rect(0, 17, s, 7, '#223354')
      rect(9, 18, 6, 1, '#f2b866')
      rect(10, 20, 4, 1, '#d96b43')
      rect(11, 22, 2, 1, '#f2b866')
      break
    }
    case 'coffee': {
      rect(0, 0, s, s, '#e8cfa6')
      rect(0, 17, s, 7, '#7b4f32')
      rect(7, 10, 9, 8, '#f5efe6')
      rect(8, 11, 7, 2, '#4a2511')
      rect(16, 11, 2, 5, '#f5efe6')
      rect(16, 12, 1, 3, '#e8cfa6')
      rect(9, 5, 1, 3, '#c7a480')
      rect(12, 4, 1, 4, '#c7a480')
      rect(14, 6, 1, 2, '#c7a480')
      break
    }
    case 'rain': {
      rect(0, 0, s, s, '#1b3a4b')
      rect(3, 3, 18, 18, '#2b5870')
      rect(11, 3, 2, 18, '#132733')
      rect(3, 11, 18, 2, '#132733')
      const drops = [
        [5, 5],
        [8, 7],
        [15, 5],
        [18, 8],
        [6, 14],
        [9, 16],
        [15, 15],
        [17, 18]
      ]
      for (const [dx, dy] of drops) {
        rect(dx, dy, 1, 3, '#a9d6e5')
      }
      break
    }
    case 'forest': {
      rect(0, 0, s, 14, '#c5dec0')
      rect(0, 14, s, 10, '#3a6342')
      const drawTree = (tx: number, ty: number, c: string): void => {
        rect(tx + 2, ty, 2, 2, c)
        rect(tx + 1, ty + 2, 4, 3, c)
        rect(tx, ty + 5, 6, 3, c)
        rect(tx + 2, ty + 8, 2, 3, '#4a2f1d')
      }
      drawTree(3, 7, '#274a30')
      drawTree(10, 5, '#1d3b25')
      drawTree(16, 8, '#274a30')
      break
    }
    case 'moon': {
      rect(0, 0, s, s, '#141b38')
      rect(8, 6, 7, 7, '#f7e5a8')
      rect(11, 6, 5, 5, '#141b38')
      const stars = [
        [4, 5],
        [18, 6],
        [5, 16],
        [17, 15],
        [12, 18],
        [19, 11]
      ]
      for (const [sx, sy] of stars) {
        rect(sx, sy, 1, 1, '#fff3cc')
      }
      break
    }
    case 'cherry': {
      rect(0, 0, s, s, '#ffd6e4')
      rect(0, 14, 14, 2, '#5c332b')
      rect(12, 12, 7, 2, '#5c332b')
      const blooms = [
        [5, 10],
        [10, 8],
        [15, 9],
        [18, 12],
        [8, 15]
      ]
      for (const [bx, by] of blooms) {
        rect(bx, by, 3, 3, '#ff85b3')
        rect(bx + 1, by + 1, 1, 1, '#fff0f5')
      }
      break
    }
    case 'midnight': {
      rect(0, 0, s, 16, '#1f163b')
      rect(0, 16, s, 8, '#100b21')
      rect(3, 9, 4, 9, '#32245e')
      rect(8, 6, 5, 12, '#402c78')
      rect(14, 10, 4, 8, '#32245e')
      rect(19, 8, 3, 10, '#2a1d4f')
      rect(9, 8, 1, 1, '#6ef2ff')
      rect(11, 10, 1, 1, '#ff6ec7')
      rect(4, 11, 1, 1, '#ffe066')
      rect(15, 12, 1, 1, '#6ef2ff')
      rect(0, 18, s, 1, '#ff6ec7')
      break
    }
    case 'amber': {
      rect(0, 0, s, s, '#f2b866')
      rect(2, 2, s - 4, s - 4, '#d97828')
      rect(5, 5, s - 10, s - 10, '#ffe6a7')
      rect(8, 8, s - 16, s - 16, '#8c3b19')
      break
    }
  }
}

export function createPixelCoverData(track: Track): ImageData {
  const canvas = document.createElement('canvas')
  canvas.width = COVER_SIZE
  canvas.height = COVER_SIZE
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  drawPattern(ctx, track.coverPattern)
  return ctx.getImageData(0, 0, COVER_SIZE, COVER_SIZE)
}

export function loadRemotePixelCover(
  url: string,
  onReady: (data: ImageData, colors: { vinylColor: string; vinylHighlight: string }) => void
): () => void {
  let cancelled = false
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    if (cancelled) return
    const canvas = document.createElement('canvas')
    canvas.width = COVER_SIZE
    canvas.height = COVER_SIZE
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(img, 0, 0, COVER_SIZE, COVER_SIZE)
    const data = ctx.getImageData(0, 0, COVER_SIZE, COVER_SIZE)
    const colors = extractVinylColorsFromCover(data)
    onReady(data, colors)
  }
  img.src = url
  return () => {
    cancelled = true
  }
}
