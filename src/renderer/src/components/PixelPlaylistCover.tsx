import { useEffect, useRef, useState } from 'react'
import { Playlist, Track } from '../types/music'
import { createPixelCoverData } from '../utils/pixelCover'

interface PixelPlaylistCoverProps {
  playlist: Playlist
  size?: number
  className?: string
}

const GRID_RES = 28

function drawHeartCover(ctx: CanvasRenderingContext2D, s: number): void {
  // Cozy retro emerald-to-plum gradient stripes
  ctx.fillStyle = '#251a3b'
  ctx.fillRect(0, 0, s, s)
  ctx.fillStyle = '#2c2957'
  ctx.fillRect(0, 0, s, Math.floor(s * 0.68))
  ctx.fillStyle = '#284b63'
  ctx.fillRect(0, 0, s, Math.floor(s * 0.42))
  ctx.fillStyle = '#1f6f54'
  ctx.fillRect(0, 0, s, Math.floor(s * 0.22))

  // Pixel heart centered on 28x28 grid
  const heart = [
    '..XXX..XXX..',
    '.XXXXX.XXXX.',
    'XXXXXXXXXXXX',
    'XXXXXXXXXXXX',
    'XXXXXXXXXXXX',
    '.XXXXXXXXXX.',
    '..XXXXXXXX..',
    '...XXXXXX...',
    '....XXXX....',
    '.....XX.....'
  ]

  const ox = 8
  const oy = 9

  // Dark pixel outline/shadow
  ctx.fillStyle = '#1b0f08'
  heart.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] === 'X') {
        ctx.fillRect(ox + rx + 1, oy + ry + 1, 1, 1)
      }
    }
  })

  // Main bright pixel heart
  ctx.fillStyle = '#6ee787'
  heart.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] === 'X') {
        ctx.fillRect(ox + rx, oy + ry, 1, 1)
      }
    }
  })

  // Specular pixel sparkle on heart
  ctx.fillStyle = '#e8ffe8'
  ctx.fillRect(ox + 2, oy + 2, 2, 1)
  ctx.fillRect(ox + 2, oy + 3, 1, 1)
}

function drawFallbackCover(ctx: CanvasRenderingContext2D, playlist: Playlist): void {
  if (playlist.coverPattern === 'heart') {
    drawHeartCover(ctx, GRID_RES)
    return
  }

  if (playlist.coverPattern) {
    const mockData = createPixelCoverData({
      id: playlist.id,
      uri: '',
      title: '',
      artist: '',
      album: '',
      durationMs: 0,
      vinylColor: '#262124',
      vinylHighlight: '#4b4147',
      labelBg: playlist.badgeColor,
      labelAccent: '#1b0f08',
      coverPattern: playlist.coverPattern
    })
    const tmp = document.createElement('canvas')
    tmp.width = mockData.width
    tmp.height = mockData.height
    tmp.getContext('2d')!.putImageData(mockData, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(tmp, 0, 0, GRID_RES, GRID_RES)
    return
  }

  // Generic cozy pixel vinyl sleeve pattern with playlist badge color
  ctx.fillStyle = '#2d1c12'
  ctx.fillRect(0, 0, GRID_RES, GRID_RES)
  ctx.fillStyle = playlist.badgeColor
  ctx.fillRect(2, 2, GRID_RES - 4, GRID_RES - 4)
  ctx.fillStyle = '#1b0f08'
  ctx.fillRect(6, 6, GRID_RES - 12, GRID_RES - 12)
  ctx.fillStyle = '#f5e6c8'
  ctx.fillRect(9, 9, GRID_RES - 18, GRID_RES - 18)
  ctx.fillStyle = playlist.badgeColor
  ctx.fillRect(12, 12, 4, 4)
}

export function PixelPlaylistCover({
  playlist,
  size = 84,
  className = ''
}: PixelPlaylistCoverProps): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const corsFailed = Boolean(playlist.coverUrl && failedUrl === playlist.coverUrl)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    // Draw instant placeholder first so sleeves never flash empty
    drawFallbackCover(ctx, playlist)

    if (!playlist.coverUrl) return undefined

    const coverUrl = playlist.coverUrl
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled) return
      ctx.imageSmoothingEnabled = false
      // Center-crop square cover into 28x28 crisp pixel art
      const minDim = Math.min(img.naturalWidth, img.naturalHeight)
      const sx = (img.naturalWidth - minDim) / 2
      const sy = (img.naturalHeight - minDim) / 2
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, GRID_RES, GRID_RES)
    }
    img.onerror = () => {
      if (!cancelled) setFailedUrl(coverUrl)
    }
    img.src = coverUrl

    return () => {
      cancelled = true
    }
  }, [playlist])

  if (corsFailed && playlist.coverUrl) {
    return (
      <img
        src={playlist.coverUrl}
        alt={playlist.name}
        style={{ width: size, height: size }}
        className={`object-cover block ${className}`}
      />
    )
  }

  return (
    <canvas
      ref={canvasRef}
      width={GRID_RES}
      height={GRID_RES}
      style={{ width: size, height: size }}
      className={`block ${className}`}
    />
  )
}

export function PixelTrackCover({
  track,
  size = 32,
  className = ''
}: {
  track: Track
  size?: number
  className?: string
}): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const corsFailed = Boolean(track.coverUrl && failedUrl === track.coverUrl)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false

    const fallback = createPixelCoverData(track)
    ctx.putImageData(fallback, 0, 0)

    if (!track.coverUrl) return undefined

    const coverUrl = track.coverUrl
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled) return
      ctx.imageSmoothingEnabled = false
      const minDim = Math.min(img.naturalWidth, img.naturalHeight)
      const sx = (img.naturalWidth - minDim) / 2
      const sy = (img.naturalHeight - minDim) / 2
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, fallback.width, fallback.height)
    }
    img.onerror = () => {
      if (!cancelled) setFailedUrl(coverUrl)
    }
    img.src = coverUrl

    return () => {
      cancelled = true
    }
  }, [track])

  if (corsFailed && track.coverUrl) {
    return (
      <img
        src={track.coverUrl}
        alt={track.title}
        style={{ width: size, height: size }}
        className={`object-cover block ${className}`}
      />
    )
  }

  return (
    <canvas
      ref={canvasRef}
      width={24}
      height={24}
      style={{ width: size, height: size }}
      className={`block ${className}`}
    />
  )
}
