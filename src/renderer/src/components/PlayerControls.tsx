import { useRef, useState } from 'react'
import { RepeatMode, Track } from '../types/music'
import {
  CrateIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RepeatIcon,
  ShuffleIcon,
  SpeakerIcon
} from './PixelIcons'

interface PlayerControlsProps {
  track: Track
  isPlaying: boolean
  positionMs: number
  volume: number
  muted: boolean
  shuffle: boolean
  repeatMode: RepeatMode
  drawerOpen: boolean
  onTogglePlay: () => void
  onPrev: () => void
  onNext: () => void
  onSeek: (positionMs: number) => void
  onVolumeChange: (volume: number) => void
  onToggleMute: () => void
  onToggleShuffle: () => void
  onCycleRepeat: () => void
  onToggleDrawer: () => void
}

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function PlayerControls({
  track,
  isPlaying,
  positionMs,
  volume,
  muted,
  shuffle,
  repeatMode,
  drawerOpen,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleDrawer
}: PlayerControlsProps): React.JSX.Element {
  const progressBarRef = useRef<HTMLDivElement | null>(null)
  const volumeBarRef = useRef<HTMLDivElement | null>(null)
  const [scrubMs, setScrubMs] = useState<number | null>(null)

  const displayedMs = scrubMs ?? positionMs
  const progressPct =
    track.durationMs > 0 ? Math.min(100, (displayedMs / track.durationMs) * 100) : 0
  const effectiveVolume = muted ? 0 : volume
  const activeBars = Math.round(effectiveVolume * 8)

  const getSeekMsFromClientX = (clientX: number): number => {
    const el = progressBarRef.current
    if (!el || track.durationMs <= 0) return 0
    const rect = el.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return Math.round(ratio * track.durationMs)
  }

  const handleProgressPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setScrubMs(getSeekMsFromClientX(e.clientX))
  }

  const handleProgressPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (scrubMs === null) return
    setScrubMs(getSeekMsFromClientX(e.clientX))
  }

  const handleProgressPointerUp = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (scrubMs === null) return
    const finalMs = getSeekMsFromClientX(e.clientX)
    setScrubMs(null)
    onSeek(finalMs)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const getVolumeFromClientX = (clientX: number): number => {
    const el = volumeBarRef.current
    if (!el) return volume
    const rect = el.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return Math.round(ratio * 8) / 8
  }

  const handleVolumePointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    e.currentTarget.setPointerCapture(e.pointerId)
    onVolumeChange(getVolumeFromClientX(e.clientX))
  }

  const handleVolumePointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    onVolumeChange(getVolumeFromClientX(e.clientX))
  }

  const handleVolumePointerUp = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  return (
    <div className="flex flex-col gap-2.5 w-full">
      {/* Retro Recessed LCD Now-Playing Screen */}
      <div className="px-lcd bg-[#1d1610] border-[3px] border-ink px-2.5 py-1.5 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-pixel text-[9px] leading-tight text-amber-light truncate [text-shadow:1px_1px_0_#000]">
            {track.title}
          </div>
          <div className="text-[17px] leading-none text-cream-300 truncate mt-1">
            {track.artist} <span className="text-wood-400">•</span> {track.album}
          </div>
        </div>

        {/* Tiny 4-bar Pixel EQ */}
        <div className="flex items-end gap-[2px] h-5 shrink-0 pb-0.5" aria-hidden="true">
          {[0, 1, 2, 3].map((bar) => (
            <span
              key={bar}
              className={`w-[3px] bg-amber-warm ${
                isPlaying ? `eq-bar eq-bar-${bar}` : 'h-[3px] opacity-40'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Seekable Pixel Progress Bar */}
      <div className="flex items-center gap-2">
        <span className="text-[15px] leading-none text-cream-300 w-8 text-right tabular-nums">
          {formatTime(displayedMs)}
        </span>
        <div
          ref={progressBarRef}
          onPointerDown={handleProgressPointerDown}
          onPointerMove={handleProgressPointerMove}
          onPointerUp={handleProgressPointerUp}
          onPointerCancel={() => setScrubMs(null)}
          className="relative flex-1 h-3.5 bg-[#23160d] border-2 border-ink cursor-pointer p-[2px] touch-none"
          title="Clique ou arraste para avançar ou voltar"
        >
          <div
            className={`h-full bg-amber-warm ${scrubMs === null ? 'transition-[width] duration-150' : ''}`}
            style={{ width: `${progressPct}%` }}
          />
          <div
            className="absolute top-[-3px] w-2 h-4 bg-cream-100 border-2 border-ink -translate-x-1/2 pointer-events-none"
            style={{ left: `${progressPct}%` }}
          />
        </div>
        <span className="text-[15px] leading-none text-cream-300 w-8 tabular-nums">
          {formatTime(track.durationMs)}
        </span>
      </div>

      {/* Main Transport Controls */}
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={onToggleShuffle}
          title="Aleatório"
          className={`px-btn w-8 h-8 flex items-center justify-center border-2 border-ink cursor-pointer ${
            shuffle
              ? 'px-btn-active bg-amber-warm text-ink'
              : 'bg-wood-600 text-cream-300 hover:bg-[#805332]'
          }`}
        >
          <ShuffleIcon className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onPrev}
          title="Anterior"
          className="px-btn w-9 h-9 flex items-center justify-center bg-wood-600 text-cream-100 hover:bg-[#805332] border-2 border-ink cursor-pointer"
        >
          <PrevIcon className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onTogglePlay}
          title={isPlaying ? 'Pausar' : 'Tocar'}
          className="px-btn px-btn-active w-12 h-10 flex items-center justify-center bg-amber-warm hover:bg-amber-light text-ink border-[3px] border-ink cursor-pointer"
        >
          {isPlaying ? <PauseIcon className="w-4 h-4" /> : <PlayIcon className="w-4 h-4" />}
        </button>

        <button
          onClick={onNext}
          title="Próxima"
          className="px-btn w-9 h-9 flex items-center justify-center bg-wood-600 text-cream-100 hover:bg-[#805332] border-2 border-ink cursor-pointer"
        >
          <NextIcon className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onCycleRepeat}
          title={`Repetir: ${repeatMode}`}
          className={`px-btn relative w-8 h-8 flex items-center justify-center border-2 border-ink cursor-pointer ${
            repeatMode !== 'off'
              ? 'px-btn-active bg-amber-warm text-ink'
              : 'bg-wood-600 text-cream-300 hover:bg-[#805332]'
          }`}
        >
          <RepeatIcon className="w-3.5 h-3.5" />
          {repeatMode === 'one' && (
            <span className="absolute -top-1.5 -right-1.5 font-pixel text-[6px] bg-ink text-amber-light px-1 py-0.5 leading-none">
              1
            </span>
          )}
        </button>
      </div>

      {/* Bottom Row: Segmented Pixel Volume + Record Crate Drawer Toggle */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleMute}
            title={muted ? 'Ativar som' : 'Mutar'}
            className="px-btn w-7 h-7 flex items-center justify-center bg-wood-600 text-cream-100 hover:bg-[#805332] border-2 border-ink cursor-pointer"
          >
            <SpeakerIcon muted={muted || volume === 0} className="w-3.5 h-3.5" />
          </button>

          <div
            ref={volumeBarRef}
            onPointerDown={handleVolumePointerDown}
            onPointerMove={handleVolumePointerMove}
            onPointerUp={handleVolumePointerUp}
            className="flex items-end gap-[3px] bg-[#23160d] border-2 border-ink px-1.5 py-1 cursor-pointer touch-none"
            title={`Volume ${Math.round(effectiveVolume * 100)}%`}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((step) => {
              const filled = step <= activeBars
              return (
                <span
                  key={step}
                  className={`w-2 block pointer-events-none ${
                    filled ? 'bg-amber-warm' : 'bg-wood-800'
                  }`}
                  style={{ height: `${5 + step}px` }}
                />
              )
            })}
          </div>
        </div>

        <button
          onClick={onToggleDrawer}
          className={`px-btn h-7 px-2.5 flex items-center gap-1.5 font-pixel text-[8px] border-2 border-ink cursor-pointer ${
            drawerOpen
              ? 'px-btn-active bg-amber-warm text-ink'
              : 'bg-wood-600 text-cream-100 hover:bg-[#805332]'
          }`}
        >
          <CrateIcon className="w-3.5 h-3.5" />
          <span>DISCOS</span>
        </button>
      </div>
    </div>
  )
}
