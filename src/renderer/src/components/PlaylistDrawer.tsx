import { useMemo, useState } from 'react'
import { Playlist, Track } from '../types/music'
import { PixelPlaylistCover, PixelTrackCover } from './PixelPlaylistCover'

interface PlaylistDrawerProps {
  playlists: Playlist[]
  openedPlaylistId: string | null
  currentTrackId: string
  isPlaying: boolean
  loadingPlaylistId?: string | null
  onOpenPlaylist: (playlistId: string) => void
  onBackToPlaylists: () => void
  onSelectTrack: (track: Track, playlist: Playlist) => void
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function PeekingVinyl({ accent }: { accent: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 10 26"
      shapeRendering="crispEdges"
      className="w-[22px] h-[74px] shrink-0 transition-transform duration-150 group-hover:translate-x-[3px]"
    >
      {/* Black pixel rim */}
      <rect x="0" y="1" width="4" height="24" fill="#1b0f08" />
      <rect x="4" y="2" width="2" height="22" fill="#1b0f08" />
      <rect x="6" y="4" width="2" height="18" fill="#1b0f08" />
      <rect x="8" y="7" width="2" height="12" fill="#1b0f08" />
      {/* Dark vinyl body */}
      <rect x="0" y="2" width="4" height="22" fill="#262124" />
      <rect x="4" y="3" width="2" height="20" fill="#262124" />
      <rect x="6" y="5" width="2" height="16" fill="#262124" />
      <rect x="8" y="8" width="1" height="10" fill="#262124" />
      {/* Subtle groove highlight */}
      <rect x="5" y="5" width="1" height="4" fill="#52484e" />
      <rect x="7" y="9" width="1" height="3" fill="#52484e" />
      <rect x="4" y="17" width="1" height="3" fill="#3a3237" />
      {/* Peeking center label */}
      <rect x="0" y="9" width="2" height="8" fill={accent} />
      <rect x="2" y="10" width="1" height="6" fill={accent} />
    </svg>
  )
}

export function PlaylistDrawer({
  playlists,
  openedPlaylistId,
  currentTrackId,
  isPlaying,
  loadingPlaylistId,
  onOpenPlaylist,
  onBackToPlaylists,
  onSelectTrack
}: PlaylistDrawerProps): React.JSX.Element {
  const [playlistQuery, setPlaylistQuery] = useState('')
  const [trackQuery, setTrackQuery] = useState('')

  const openedPlaylist = useMemo(
    () => (openedPlaylistId ? (playlists.find((p) => p.id === openedPlaylistId) ?? null) : null),
    [playlists, openedPlaylistId]
  )

  const filteredPlaylists = useMemo(() => {
    const q = playlistQuery.trim().toLowerCase()
    if (!q) return playlists
    return playlists.filter((pl) => pl.name.toLowerCase().includes(q))
  }, [playlists, playlistQuery])

  const filteredTracks = useMemo(() => {
    if (!openedPlaylist) return []
    const q = trackQuery.trim().toLowerCase()
    if (!q) return openedPlaylist.tracks
    return openedPlaylist.tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    )
  }, [openedPlaylist, trackQuery])

  const handleOpen = (playlistId: string): void => {
    setTrackQuery('')
    onOpenPlaylist(playlistId)
  }

  const handleBack = (): void => {
    setTrackQuery('')
    onBackToPlaylists()
  }

  // --- VIEW 1: PLAYLIST VINYL SLEEVE GRID ---
  if (!openedPlaylist) {
    return (
      <aside className="w-[280px] shrink-0 h-full flex flex-col bg-[#3d2515] border-l-4 border-ink p-2.5 gap-2">
        <div className="flex items-center justify-between">
          <span className="font-pixel text-[8px] text-amber-light tracking-wider">
            CAIXA DE VINIS
          </span>
          <span className="text-[15px] leading-none text-cream-300">
            {playlists.length} {playlists.length === 1 ? 'capa' : 'capas'}
          </span>
        </div>

        <input
          type="text"
          value={playlistQuery}
          onChange={(e) => setPlaylistQuery(e.target.value)}
          placeholder="Buscar playlist..."
          className="w-full bg-[#22150c] border-2 border-ink px-2 py-1 text-[17px] leading-none text-cream-100 placeholder:text-cream-300/50 focus:outline-none focus:border-amber-warm"
        />

        <div className="flex-1 overflow-y-auto px-scroll pr-1">
          {filteredPlaylists.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-[18px] text-cream-300/75 px-3">
              Nenhuma playlist encontrada.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 pb-1">
              {filteredPlaylists.map((pl) => {
                const count = pl.totalTracks ?? pl.tracks.length
                return (
                  <button
                    key={pl.id}
                    onClick={() => handleOpen(pl.id)}
                    title={pl.name}
                    className="group text-left bg-[#2c1a0f] hover:bg-[#472b18] border-2 border-ink p-1.5 flex flex-col gap-1.5 cursor-pointer transition-none shadow-[inset_2px_2px_0_#3f2616]"
                  >
                    {/* Vinyl Jacket + Peeking Vinyl Record */}
                    <div className="flex items-center justify-center pt-0.5">
                      <div className="relative flex items-center">
                        <div className="relative z-10 border-[3px] border-ink bg-[#1b0f08] shadow-[2px_2px_0_rgba(0,0,0,0.45)]">
                          <PixelPlaylistCover playlist={pl} size={80} />
                          {/* Left vinyl sleeve spine crease */}
                          <span className="absolute inset-y-0 left-[3px] w-[2px] bg-white/15 pointer-events-none" />
                        </div>
                        <div className="-ml-1.5 z-0">
                          <PeekingVinyl accent={pl.badgeColor} />
                        </div>
                      </div>
                    </div>

                    {/* Playlist Title & Count */}
                    <div className="min-w-0 w-full px-0.5">
                      <div className="text-[17px] leading-none text-cream-100 group-hover:text-amber-light truncate">
                        {pl.name}
                      </div>
                      <div className="text-[14px] leading-tight text-cream-300/80">
                        {count} {count === 1 ? 'disco' : 'discos'}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </aside>
    )
  }

  // --- VIEW 2: OPENED PLAYLIST TRACKS ---
  const isLoading = loadingPlaylistId === openedPlaylist.id
  const count = openedPlaylist.totalTracks ?? openedPlaylist.tracks.length

  return (
    <aside className="w-[280px] shrink-0 h-full flex flex-col bg-[#3d2515] border-l-4 border-ink p-2.5 gap-2">
      {/* Header with Back Button + Playlist Title */}
      <div className="flex items-center gap-2 pb-1.5 border-b-2 border-ink/70">
        <button
          onClick={handleBack}
          title="Voltar para playlists"
          className="px-btn h-7 px-2 font-pixel text-[8px] bg-wood-600 hover:bg-[#805332] text-cream-100 border-2 border-ink cursor-pointer shrink-0"
        >
          &lt;
        </button>

        <div className="border-2 border-ink bg-[#1b0f08] shrink-0">
          <PixelPlaylistCover playlist={openedPlaylist} size={28} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="font-pixel text-[8px] leading-tight text-amber-light truncate [text-shadow:1px_1px_0_#1b0f08]">
            {openedPlaylist.name}
          </div>
          <div className="text-[14px] leading-none text-cream-300 mt-0.5">
            {count} {count === 1 ? 'música' : 'músicas'}
          </div>
        </div>
      </div>

      {/* Quick Track Filter */}
      <input
        type="text"
        value={trackQuery}
        onChange={(e) => setTrackQuery(e.target.value)}
        placeholder="Filtrar faixa ou artista..."
        className="w-full bg-[#22150c] border-2 border-ink px-2 py-1 text-[17px] leading-none text-cream-100 placeholder:text-cream-300/50 focus:outline-none focus:border-amber-warm"
      />

      {/* Track List */}
      <div className="flex-1 overflow-y-auto px-scroll pr-1 flex flex-col gap-1.5">
        {isLoading && openedPlaylist.tracks.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center text-[18px] text-amber-light px-3">
            Carregando vinis...
          </div>
        ) : filteredTracks.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-center text-[18px] text-cream-300/75 px-3">
            Nenhum vinil encontrado nessa caixa.
          </div>
        ) : (
          <>
            {isLoading && (
              <div className="text-center text-[15px] text-amber-light bg-[#22150c] border-2 border-amber-warm/60 py-0.5">
                Carregando todas as músicas...
              </div>
            )}
            {filteredTracks.map((track, idx) => {
              const isCurrent = track.id === currentTrackId
              return (
                <button
                  key={`${track.id}-${idx}`}
                  onClick={() => onSelectTrack(track, openedPlaylist)}
                  className={`w-full text-left p-1.5 border-2 border-ink flex items-center gap-2 cursor-pointer transition-none ${
                    isCurrent
                      ? 'bg-[#5c3921] border-amber-warm shadow-[inset_2px_2px_0_#855736]'
                      : 'bg-[#2c1a0f] hover:bg-[#422817]'
                  }`}
                >
                  <div
                    className={`relative shrink-0 border-2 bg-[#1b0f08] ${
                      isCurrent ? 'border-amber-light' : 'border-ink'
                    }`}
                  >
                    <PixelTrackCover track={track} size={32} />
                    {isCurrent && isPlaying && (
                      <div className="absolute inset-0 bg-[#1b0f08]/45 flex items-end justify-center gap-[2px] pb-1">
                        <span className="w-[3px] bg-amber-light eq-bar eq-bar-0" />
                        <span className="w-[3px] bg-amber-light eq-bar eq-bar-1" />
                        <span className="w-[3px] bg-amber-light eq-bar eq-bar-2" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-[18px] leading-none truncate ${
                        isCurrent ? 'text-amber-light' : 'text-cream-100'
                      }`}
                    >
                      {track.title}
                    </div>
                    <div className="text-[15px] leading-tight text-cream-300 truncate">
                      {track.artist}
                    </div>
                  </div>

                  <span className="text-[15px] text-cream-300/80 tabular-nums shrink-0">
                    {formatDuration(track.durationMs)}
                  </span>
                </button>
              )
            })}
          </>
        )}
      </div>
    </aside>
  )
}
