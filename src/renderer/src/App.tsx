import { useCallback, useEffect, useRef, useState } from 'react'
import { MOCK_PLAYLISTS } from './data/mockLibrary'
import { Playlist, RepeatMode, SpotifyDevice, SpotifyUserProfile, Track } from './types/music'
import { Turntable } from './components/Turntable'
import { PlayerControls } from './components/PlayerControls'
import { PlaylistDrawer } from './components/PlaylistDrawer'
import { LoginView } from './components/LoginView'
import { PinIcon } from './components/PixelIcons'
import {
  getAvailableDevices,
  getCurrentUser,
  getLikedTracks,
  getNextQueuedTrack,
  getPlaybackState,
  getPlaylistTracks,
  getUserPlaylists,
  nextSpotifyTrack,
  pauseSpotifyPlayback,
  playOnSpotifyDevice,
  previousSpotifyTrack,
  seekSpotifyPlayback,
  setSpotifyRepeat,
  setSpotifyShuffle,
  setSpotifyVolume,
  SpotifyApiError
} from './services/spotifyApi'

function pickPreferredDevice(devices: SpotifyDevice[]): SpotifyDevice | null {
  if (devices.length === 0) return null
  return (
    devices.find((d) => d.isActive) ??
    devices.find((d) => d.type.toLowerCase() === 'computer') ??
    devices[0]
  )
}

function formatSpotifyError(err: unknown): string {
  if (err instanceof SpotifyApiError) {
    if (err.reason === 'NO_ACTIVE_DEVICE' || err.status === 404) {
      return 'Abra o Spotify no PC ou celular e dê play em algo para ativar o áudio.'
    }
    if (err.reason === 'PREMIUM_REQUIRED') {
      return 'O Spotify exige conta Premium para controlar a reprodução.'
    }
    if (err.status === 403) {
      if (/not registered|dashboard|user may not/i.test(err.message)) {
        return 'Conta não liberada no User Management do Spotify Dashboard (verifique o e-mail exato).'
      }
      if (/restriction/i.test(err.message)) {
        return 'O Spotify não permitiu essa ação agora neste dispositivo.'
      }
      return `Acesso negado pelo Spotify (403): ${err.message}`
    }
    return `Spotify (${err.status}): ${err.message}`
  }
  return err instanceof Error ? err.message : 'Erro ao comunicar com o Spotify.'
}

export default function App(): React.JSX.Element {
  const [pinned, setPinned] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [loginStatus, setLoginStatus] = useState<string | null>(null)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [configuredClientId, setConfiguredClientId] = useState('')

  // Spotify Connect state
  const [spotifyUser, setSpotifyUser] = useState<SpotifyUserProfile | null>(null)
  const [activeDevice, setActiveDevice] = useState<SpotifyDevice | null>(null)
  const [playerBanner, setPlayerBanner] = useState<string | null>(null)
  const [loadingPlaylistId, setLoadingPlaylistId] = useState<string | null>(null)

  const lastUserActionAtRef = useRef(0)
  const lastSeekAtRef = useRef(0)
  const lastVolumeAtRef = useRef(0)
  const actionSeqRef = useRef(0)
  const hasActiveSpotifyPlaybackRef = useRef(false)
  const volumeTimerRef = useRef<number | null>(null)
  const syncTimerRef = useRef<number | null>(null)
  const pendingNeedleActionRef = useRef<(() => Promise<void>) | null>(null)
  const trackHistoryRef = useRef<Track[]>([])
  const skipNextHistoryPushRef = useRef(false)
  const prevTrackRef = useRef<Track | null>(null)

  // Library & playback state
  const [playlists, setPlaylists] = useState<Playlist[]>(MOCK_PLAYLISTS)
  const [openedPlaylistId, setOpenedPlaylistId] = useState<string | null>(null)
  const [playingPlaylistId, setPlayingPlaylistId] = useState(MOCK_PLAYLISTS[0].id)
  const [currentTrack, setCurrentTrack] = useState<Track>(MOCK_PLAYLISTS[0].tracks[0])

  const [isPlaying, setIsPlaying] = useState(false)
  const [positionMs, setPositionMs] = useState(0)
  const [volume, setVolume] = useState(0.75)
  const [muted, setMuted] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all')

  const isSpotifyMode = spotifyUser !== null
  const playingPlaylist = playlists.find((p) => p.id === playingPlaylistId) ?? playlists[0]

  const setExpanded = useCallback((open: boolean) => {
    setDrawerOpen(open)
    window.api.setExpanded(open)
  }, [])

  const resolveDeviceId = useCallback(
    async (token: string): Promise<string | null> => {
      if (activeDevice?.id) return activeDevice.id
      const devices = await getAvailableDevices(token)
      const picked = pickPreferredDevice(devices)
      setActiveDevice(picked)
      return picked?.id ?? null
    },
    [activeDevice]
  )

  const syncSpotifyState = useCallback(async (force = false): Promise<void> => {
    // Never interrupt an active vinyl swap waiting for the needle to drop
    if (pendingNeedleActionRef.current) return
    // Avoid overwriting optimistic UI immediately after user clicks/drags
    if (!force && Date.now() - lastUserActionAtRef.current < 1400) return

    const startedSeq = actionSeqRef.current
    const token = await window.api.spotifyGetToken()
    if (!token || startedSeq !== actionSeqRef.current) return

    try {
      const state = await getPlaybackState(token)

      // Discard stale in-flight poll if user interacted while waiting for response
      if (startedSeq !== actionSeqRef.current) return

      if (state) {
        const now = Date.now()
        hasActiveSpotifyPlaybackRef.current = Boolean(state.track)
        setActiveDevice(state.device)
        setIsPlaying(state.isPlaying)
        if (now - lastSeekAtRef.current > 2500) {
          setPositionMs(state.progressMs)
        }
        setShuffle(state.shuffleState)
        setRepeatMode(state.repeatMode)
        if (
          now - lastVolumeAtRef.current > 2000 &&
          state.device?.volumePercent !== null &&
          state.device?.volumePercent !== undefined
        ) {
          const nextVol = state.device.volumePercent / 100
          setVolume(nextVol)
          setMuted(nextVol === 0)
        }
        if (state.track) {
          const remoteTrack = state.track
          setCurrentTrack((prev) =>
            prev.uri === remoteTrack.uri
              ? { ...prev, durationMs: remoteTrack.durationMs || prev.durationMs }
              : remoteTrack
          )
        }
        setPlayerBanner(null)
        return
      }

      // No active playback right now: check if Spotify is open on any device
      hasActiveSpotifyPlaybackRef.current = false
      setIsPlaying(false)
      const devices = await getAvailableDevices(token)
      const picked = pickPreferredDevice(devices)
      setActiveDevice(picked)
      if (!picked) {
        setPlayerBanner('Abra o Spotify no PC ou celular para ativar o áudio.')
      } else {
        setPlayerBanner(null)
      }
    } catch {
      // Silently ignore transient polling hiccups
    }
  }, [])

  const scheduleSyncSoon = useCallback(
    (delayMs = 500) => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)
      syncTimerRef.current = window.setTimeout(() => {
        void syncSpotifyState(true)
      }, delayMs)
    },
    [syncSpotifyState]
  )

  const initializeSpotifySession = useCallback(
    async (initialToken: string) => {
      try {
        setPlayerBanner('Carregando sua biblioteca do Spotify...')
        const profile = await getCurrentUser(initialToken)
        setSpotifyUser(profile)

        const [likedRes, playlistsRes] = await Promise.allSettled([
          getLikedTracks(initialToken),
          getUserPlaylists(initialToken)
        ])

        const mergedPlaylists: Playlist[] = []
        if (likedRes.status === 'fulfilled') mergedPlaylists.push(likedRes.value)
        if (playlistsRes.status === 'fulfilled') mergedPlaylists.push(...playlistsRes.value)

        trackHistoryRef.current = []
        skipNextHistoryPushRef.current = true

        if (mergedPlaylists.length > 0) {
          setPlaylists(mergedPlaylists)
          setOpenedPlaylistId(null)
          setPlayingPlaylistId(mergedPlaylists[0].id)
          if (mergedPlaylists[0].tracks.length > 0) {
            setCurrentTrack(mergedPlaylists[0].tracks[0])
            setPositionMs(0)
          }
        }

        await syncSpotifyState(true)
      } catch (err) {
        console.error('[Spotify init error]', err)
        const msg = formatSpotifyError(err)
        setLoginStatus(msg)
        setPlayerBanner(msg)
      }
    },
    [syncSpotifyState]
  )

  // Auto-restore saved session on app launch
  useEffect(() => {
    let active = true
    ;(async () => {
      const envId = await window.api.spotifyGetClientId()
      if (active) setConfiguredClientId(envId)

      const token = await window.api.spotifyGetToken()
      if (active && token) {
        await initializeSpotifySession(token)
      }
    })()

    return () => {
      active = false
      if (volumeTimerRef.current) window.clearTimeout(volumeTimerRef.current)
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)
      pendingNeedleActionRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Poll Spotify Connect state every 3s while connected
  useEffect(() => {
    if (!isSpotifyMode) return undefined
    const interval = window.setInterval(() => {
      void syncSpotifyState(false)
    }, 3000)
    return () => window.clearInterval(interval)
  }, [isSpotifyMode, syncSpotifyState])

  const handleConnectSpotify = async (customClientId?: string): Promise<void> => {
    setIsLoggingIn(true)
    setLoginStatus('Abrindo o Spotify no seu navegador...')
    try {
      const token = await window.api.spotifyLogin(customClientId)
      if (customClientId) setConfiguredClientId(customClientId)
      setLoginStatus(null)
      setShowLogin(false)
      await initializeSpotifySession(token)
    } catch (err) {
      setLoginStatus(formatSpotifyError(err))
    } finally {
      setIsLoggingIn(false)
    }
  }

  const handleLogout = async (): Promise<void> => {
    pendingNeedleActionRef.current = null
    trackHistoryRef.current = []
    skipNextHistoryPushRef.current = true
    await window.api.spotifyLogout()
    setSpotifyUser(null)
    setActiveDevice(null)
    hasActiveSpotifyPlaybackRef.current = false
    setPlayerBanner(null)
    setLoginStatus(null)
    setIsPlaying(false)
    setPositionMs(0)
    setPlaylists(MOCK_PLAYLISTS)
    setOpenedPlaylistId(null)
    setPlayingPlaylistId(MOCK_PLAYLISTS[0].id)
    setCurrentTrack(MOCK_PLAYLISTS[0].tracks[0])
  }

  const handleOpenPlaylist = async (playlistId: string): Promise<void> => {
    setOpenedPlaylistId(playlistId)
    if (!isSpotifyMode) return

    const target = playlists.find((p) => p.id === playlistId)
    if (!target || target.isLoaded) return

    setLoadingPlaylistId(playlistId)
    try {
      const token = await window.api.spotifyGetToken()
      if (!token) return
      if (playlistId === 'liked-songs') {
        const fullLiked = await getLikedTracks(token, { allPages: true })
        setPlaylists((prev) => prev.map((pl) => (pl.id === 'liked-songs' ? fullLiked : pl)))
      } else {
        const fetchedTracks = await getPlaylistTracks(token, playlistId)
        setPlaylists((prev) =>
          prev.map((pl) =>
            pl.id === playlistId
              ? { ...pl, tracks: fetchedTracks, totalTracks: fetchedTracks.length, isLoaded: true }
              : pl
          )
        )
      }
    } catch (err) {
      setPlayerBanner(formatSpotifyError(err))
    } finally {
      setLoadingPlaylistId(null)
    }
  }

  const runSpotifyAction = useCallback(
    async (
      action: (token: string, deviceId: string | null) => Promise<void>,
      syncDelayMs = 600
    ) => {
      actionSeqRef.current++
      lastUserActionAtRef.current = Date.now()
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)

      const token = await window.api.spotifyGetToken()
      if (!token) {
        setPlayerBanner('Sessão expirada. Reconecte sua conta no botão CONTA.')
        return
      }

      try {
        setPlayerBanner(null)
        const devId = await resolveDeviceId(token)
        await action(token, devId)
        scheduleSyncSoon(syncDelayMs)
      } catch (err) {
        // Retry once after refreshing device list if previous device went stale
        if (
          err instanceof SpotifyApiError &&
          (err.status === 404 || err.reason === 'NO_ACTIVE_DEVICE')
        ) {
          try {
            const devices = await getAvailableDevices(token)
            const fresh = pickPreferredDevice(devices)
            setActiveDevice(fresh)
            if (fresh?.id) {
              await action(token, fresh.id)
              scheduleSyncSoon(syncDelayMs)
              return
            }
          } catch {
            // Fall through to show user-friendly message
          }
        }
        setPlayerBanner(formatSpotifyError(err))
      }
    },
    [resolveDeviceId, scheduleSyncSoon]
  )

  const handleNeedleDrop = useCallback(() => {
    const pending = pendingNeedleActionRef.current
    if (!pending) return
    pendingNeedleActionRef.current = null
    void pending()
  }, [])

  const pauseCurrentQuietly = useCallback(async () => {
    const token = await window.api.spotifyGetToken()
    if (!token) return
    const devId = await resolveDeviceId(token)
    await pauseSpotifyPlayback(token, devId).catch(() => {})
  }, [resolveDeviceId])

  const playTrackFromPlaylist = useCallback(
    async (track: Track, playlist: Playlist) => {
      const isSameVinyl = track.id === currentTrack.id
      const wasPlaying = isPlaying

      setPlayingPlaylistId(playlist.id)
      setCurrentTrack(track)
      setPositionMs(0)
      setIsPlaying(true)

      if (!isSpotifyMode) return

      const startPlayback = async (): Promise<void> => {
        await runSpotifyAction(async (token, devId) => {
          if (playlist.spotifyUri) {
            await playOnSpotifyDevice(token, devId, {
              contextUri: playlist.spotifyUri,
              offsetUri: track.uri
            })
          } else {
            // Spotify limits the URIs array on /me/player/play, so queue up to 100 from the clicked track
            const idx = Math.max(
              0,
              playlist.tracks.findIndex((t) => t.uri === track.uri)
            )
            const windowUris = playlist.tracks.slice(idx, idx + 100).map((t) => t.uri)
            await playOnSpotifyDevice(token, devId, {
              uris: windowUris.length > 0 ? windowUris : [track.uri],
              offsetUri: track.uri
            })
          }
          hasActiveSpotifyPlaybackRef.current = true
        }, 900)
      }

      if (isSameVinyl) {
        pendingNeedleActionRef.current = null
        await startPlayback()
        return
      }

      // Lock out stale polls, lift the needle (pause old track), and play new track only when needle drops
      actionSeqRef.current++
      lastUserActionAtRef.current = Date.now()
      lastSeekAtRef.current = Date.now()
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)
      pendingNeedleActionRef.current = startPlayback

      if (wasPlaying && hasActiveSpotifyPlaybackRef.current) {
        void pauseCurrentQuietly()
      }
    },
    [currentTrack.id, isPlaying, isSpotifyMode, pauseCurrentQuietly, runSpotifyAction]
  )

  const handleTogglePlay = useCallback(async () => {
    if (!isSpotifyMode) {
      setIsPlaying((prev) => !prev)
      return
    }

    if (isPlaying) {
      pendingNeedleActionRef.current = null
      setIsPlaying(false)
      await runSpotifyAction((token, devId) => pauseSpotifyPlayback(token, devId))
    } else if (!hasActiveSpotifyPlaybackRef.current && playingPlaylist) {
      await playTrackFromPlaylist(currentTrack, playingPlaylist)
    } else {
      setIsPlaying(true)
      await runSpotifyAction((token, devId) => playOnSpotifyDevice(token, devId))
    }
  }, [
    isSpotifyMode,
    isPlaying,
    playingPlaylist,
    currentTrack,
    playTrackFromPlaylist,
    runSpotifyAction
  ])

  const handleNext = useCallback(async () => {
    if (isSpotifyMode && hasActiveSpotifyPlaybackRef.current) {
      let nextTrack: Track | null = null
      const tracks = playingPlaylist?.tracks ?? []
      const idx = tracks.findIndex((t) => t.uri === currentTrack.uri)

      if (!shuffle && idx !== -1 && tracks.length > 1) {
        nextTrack = tracks[(idx + 1) % tracks.length]
      } else {
        const token = await window.api.spotifyGetToken()
        if (token) nextTrack = await getNextQueuedTrack(token)
      }

      if (nextTrack && nextTrack.id !== currentTrack.id) {
        const wasPlaying = isPlaying
        setCurrentTrack(nextTrack)
        setPositionMs(0)
        setIsPlaying(true)
        actionSeqRef.current++
        lastUserActionAtRef.current = Date.now()
        lastSeekAtRef.current = Date.now()
        if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)

        pendingNeedleActionRef.current = async () => {
          await runSpotifyAction((token, devId) => nextSpotifyTrack(token, devId), 800)
        }
        if (wasPlaying) void pauseCurrentQuietly()
        return
      }

      await runSpotifyAction((token, devId) => nextSpotifyTrack(token, devId), 450)
      return
    }

    const tracks = playingPlaylist?.tracks ?? []
    if (tracks.length === 0) return

    if (shuffle && tracks.length > 1) {
      const others = tracks.filter((t) => t.id !== currentTrack.id)
      const random = others[Math.floor(Math.random() * others.length)]
      await playTrackFromPlaylist(random, playingPlaylist)
      return
    }

    const idx = tracks.findIndex((t) => t.id === currentTrack.id)
    const nextIdx = (idx + 1) % tracks.length
    await playTrackFromPlaylist(tracks[nextIdx], playingPlaylist)
  }, [
    isSpotifyMode,
    isPlaying,
    playingPlaylist,
    shuffle,
    currentTrack.id,
    currentTrack.uri,
    pauseCurrentQuietly,
    playTrackFromPlaylist,
    runSpotifyAction
  ])

  const handlePrev = useCallback(async () => {
    if (isSpotifyMode && hasActiveSpotifyPlaybackRef.current) {
      if (positionMs > 3000) {
        lastSeekAtRef.current = Date.now()
        setPositionMs(0)
        await runSpotifyAction((token, devId) => seekSpotifyPlayback(token, 0, devId), 2600)
      } else {
        const tracks = playingPlaylist?.tracks ?? []
        const idx = tracks.findIndex((t) => t.uri === currentTrack.uri)
        const prevTrack: Track | null =
          !shuffle && idx !== -1 && tracks.length > 1
            ? tracks[(idx - 1 + tracks.length) % tracks.length]
            : (trackHistoryRef.current.pop() ?? null)

        if (prevTrack && prevTrack.id !== currentTrack.id) {
          const wasPlaying = isPlaying
          skipNextHistoryPushRef.current = true
          setCurrentTrack(prevTrack)
          setPositionMs(0)
          setIsPlaying(true)
          actionSeqRef.current++
          lastUserActionAtRef.current = Date.now()
          lastSeekAtRef.current = Date.now()
          if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current)

          pendingNeedleActionRef.current = async () => {
            await runSpotifyAction((token, devId) => previousSpotifyTrack(token, devId), 800)
          }
          if (wasPlaying) void pauseCurrentQuietly()
          return
        }

        await runSpotifyAction((token, devId) => previousSpotifyTrack(token, devId), 450)
      }
      return
    }

    if (positionMs > 3000) {
      setPositionMs(0)
      return
    }
    const tracks = playingPlaylist?.tracks ?? []
    if (tracks.length === 0) return
    const idx = tracks.findIndex((t) => t.id === currentTrack.id)
    const prevIdx = (idx - 1 + tracks.length) % tracks.length
    await playTrackFromPlaylist(tracks[prevIdx], playingPlaylist)
  }, [
    isSpotifyMode,
    isPlaying,
    positionMs,
    playingPlaylist,
    shuffle,
    currentTrack.id,
    currentTrack.uri,
    pauseCurrentQuietly,
    playTrackFromPlaylist,
    runSpotifyAction
  ])

  const handleSeek = async (ms: number): Promise<void> => {
    lastSeekAtRef.current = Date.now()
    actionSeqRef.current++
    setPositionMs(ms)
    if (isSpotifyMode && hasActiveSpotifyPlaybackRef.current) {
      await runSpotifyAction((token, devId) => seekSpotifyPlayback(token, ms, devId), 2600)
    }
  }

  const handleVolumeChange = (nextVol: number): void => {
    lastVolumeAtRef.current = Date.now()
    actionSeqRef.current++
    setVolume(nextVol)
    if (muted && nextVol > 0) setMuted(false)
    if (!isSpotifyMode) return

    lastUserActionAtRef.current = Date.now()
    if (volumeTimerRef.current) window.clearTimeout(volumeTimerRef.current)
    volumeTimerRef.current = window.setTimeout(() => {
      void runSpotifyAction((token, devId) => setSpotifyVolume(token, nextVol, devId), 2100)
    }, 180)
  }

  const handleToggleMute = async (): Promise<void> => {
    lastVolumeAtRef.current = Date.now()
    const nextMuted = !muted
    setMuted(nextMuted)
    if (isSpotifyMode) {
      await runSpotifyAction(
        (token, devId) => setSpotifyVolume(token, nextMuted ? 0 : volume, devId),
        2100
      )
    }
  }

  const handleToggleShuffle = async (): Promise<void> => {
    const next = !shuffle
    setShuffle(next)
    if (isSpotifyMode) {
      await runSpotifyAction((token, devId) => setSpotifyShuffle(token, next, devId))
    }
  }

  const handleCycleRepeat = async (): Promise<void> => {
    const next: RepeatMode = repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off'
    setRepeatMode(next)
    if (isSpotifyMode) {
      await runSpotifyAction((token, devId) => setSpotifyRepeat(token, next, devId))
    }
  }

  // Track recently played songs so Previous in Shuffle mode can swap the vinyl before audio plays
  useEffect(() => {
    const prev = prevTrackRef.current
    if (prev && prev.uri !== currentTrack.uri) {
      if (skipNextHistoryPushRef.current) {
        skipNextHistoryPushRef.current = false
      } else if (!prev.uri.startsWith('spotify:track:mock')) {
        const hist = trackHistoryRef.current
        if (hist[hist.length - 1]?.uri !== prev.uri) {
          hist.push(prev)
          if (hist.length > 30) hist.shift()
        }
      }
    }
    prevTrackRef.current = currentTrack
  }, [currentTrack])

  // Smooth progress clock (interpolates real Spotify playback OR drives demo mode)
  useEffect(() => {
    if (!isPlaying) return undefined
    const timer = window.setInterval(() => {
      setPositionMs((prev) => {
        const next = prev + 250
        if (next >= currentTrack.durationMs) {
          if (isSpotifyMode) {
            scheduleSyncSoon(300)
            return currentTrack.durationMs
          }
          if (repeatMode === 'one') return 0
          if (repeatMode === 'off') {
            const idx = playingPlaylist.tracks.findIndex((t) => t.id === currentTrack.id)
            if (idx === playingPlaylist.tracks.length - 1 && !shuffle) {
              setIsPlaying(false)
              return currentTrack.durationMs
            }
          }
          void handleNext()
          return 0
        }
        return next
      })
    }, 250)

    return () => window.clearInterval(timer)
  }, [
    isPlaying,
    isSpotifyMode,
    currentTrack,
    repeatMode,
    playingPlaylist,
    shuffle,
    handleNext,
    scheduleSyncSoon
  ])

  // Spacebar toggles Play/Pause when not typing in inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.code !== 'Space') return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      e.preventDefault()
      void handleTogglePlay()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleTogglePlay])

  const handleTogglePin = async (): Promise<void> => {
    const next = await window.api.togglePin()
    setPinned(next)
  }

  const handleToggleLoginScreen = (): void => {
    setShowLogin((prev) => !prev)
    setLoginStatus(null)
  }

  const baseTitleBtn =
    'px-btn font-pixel text-[8px] px-1.5 py-1 border-2 border-ink cursor-pointer transition-none'

  return (
    <div className="px-shell w-full h-full flex flex-col bg-wood-700 border-4 border-ink">
      {/* Draggable Pixel Title Bar */}
      <header className="drag-region h-9 px-2 flex items-center justify-between gap-2 bg-wood-800 border-b-4 border-ink shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 border border-ink shrink-0 ${
              isSpotifyMode && activeDevice
                ? 'bg-[#1db954]'
                : isPlaying
                  ? 'bg-[#6ee787]'
                  : 'bg-amber-warm'
            }`}
            title={
              isSpotifyMode
                ? activeDevice
                  ? `Spotify Connect: ${activeDevice.name}`
                  : 'Abra o Spotify no PC ou celular'
                : 'Modo Demo'
            }
          />
          <span className="font-pixel text-[8px] text-cream-100 truncate [text-shadow:2px_2px_0_#1b0f08]">
            Insider&apos;s Vinyl Player
          </span>
        </div>

        <div className="no-drag flex items-center gap-1 shrink-0">
          <button
            className={`${baseTitleBtn} ${
              showLogin || isSpotifyMode
                ? 'px-btn-active bg-[#1db954] text-ink'
                : 'bg-wood-600 text-[#6ee787] hover:bg-[#805332]'
            }`}
            onClick={handleToggleLoginScreen}
            title={
              spotifyUser
                ? `${spotifyUser.displayName}${activeDevice ? ` • ${activeDevice.name}` : ''}`
                : 'Conectar Spotify'
            }
          >
            {spotifyUser ? 'CONTA' : 'SPOTIFY'}
          </button>
          <button
            className={`${baseTitleBtn} flex items-center justify-center px-1.5 py-[3px] ${
              pinned
                ? 'px-btn-active bg-amber-warm text-ink'
                : 'bg-wood-600 text-cream-100 hover:bg-[#805332]'
            }`}
            onClick={() => void handleTogglePin()}
            title={pinned ? 'Desafixar janela' : 'Fixar janela no topo'}
          >
            <PinIcon className="w-3 h-3" />
          </button>
          <button
            className={`${baseTitleBtn} bg-wood-600 text-cream-100 hover:bg-[#805332]`}
            onClick={() => window.api.minimize()}
            title="Minimizar"
          >
            _
          </button>
          <button
            className={`${baseTitleBtn} bg-wood-600 text-cream-100 hover:bg-crimson`}
            onClick={() => window.api.close()}
            title="Fechar"
          >
            X
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="relative flex-1 flex min-h-0">
        {/* Fixed Compact Turntable Column */}
        <main className="relative w-[352px] shrink-0 h-full px-3 py-2 flex flex-col items-center justify-between">
          {playerBanner && (
            <div
              onClick={() => setPlayerBanner(null)}
              title="Clique para fechar aviso"
              className="absolute top-2.5 left-4 right-4 z-10 bg-[#23160d]/95 border-2 border-amber-warm px-2 py-1 text-center text-[15px] leading-tight text-amber-light cursor-pointer"
            >
              {playerBanner}
            </div>
          )}

          <Turntable
            track={currentTrack}
            isPlaying={isPlaying}
            progressRatio={currentTrack.durationMs > 0 ? positionMs / currentTrack.durationMs : 0}
            onTogglePlay={() => void handleTogglePlay()}
            onNeedleDrop={handleNeedleDrop}
          />

          <PlayerControls
            track={currentTrack}
            isPlaying={isPlaying}
            positionMs={positionMs}
            volume={volume}
            muted={muted}
            shuffle={shuffle}
            repeatMode={repeatMode}
            drawerOpen={drawerOpen}
            onTogglePlay={() => void handleTogglePlay()}
            onPrev={() => void handlePrev()}
            onNext={() => void handleNext()}
            onSeek={(ms) => void handleSeek(ms)}
            onVolumeChange={handleVolumeChange}
            onToggleMute={() => void handleToggleMute()}
            onToggleShuffle={() => void handleToggleShuffle()}
            onCycleRepeat={() => void handleCycleRepeat()}
            onToggleDrawer={() => setExpanded(!drawerOpen)}
          />
        </main>

        {/* Expandable Record Crate (Playlists) */}
        {drawerOpen && (
          <PlaylistDrawer
            playlists={playlists}
            openedPlaylistId={openedPlaylistId}
            currentTrackId={currentTrack.id}
            isPlaying={isPlaying}
            loadingPlaylistId={loadingPlaylistId}
            onOpenPlaylist={(id) => void handleOpenPlaylist(id)}
            onBackToPlaylists={() => setOpenedPlaylistId(null)}
            onSelectTrack={(track, pl) => void playTrackFromPlaylist(track, pl)}
          />
        )}

        {/* Centered Blurred Account Modal */}
        {showLogin && (
          <LoginView
            user={spotifyUser}
            activeDevice={activeDevice}
            hasEnvClientId={Boolean(configuredClientId)}
            initialClientId={configuredClientId}
            isLoggingIn={isLoggingIn}
            statusMessage={loginStatus}
            onClose={() => setShowLogin(false)}
            onConnectSpotify={handleConnectSpotify}
            onLogout={handleLogout}
          />
        )}
      </div>
    </div>
  )
}
