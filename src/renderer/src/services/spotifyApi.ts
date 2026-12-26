import {
  Playlist,
  RepeatMode,
  SpotifyConnectState,
  SpotifyDevice,
  SpotifyUserProfile,
  Track
} from '../types/music'
import { getVinylPaletteFromId } from '../utils/pixelCover'

const API_BASE = 'https://api.spotify.com/v1'

interface SpotifyImage {
  url: string
  width: number | null
  height: number | null
}

interface SpotifyApiTrack {
  id: string | null
  uri: string
  name: string
  duration_ms: number
  is_local?: boolean
  artists: Array<{ name: string }>
  album: {
    name: string
    images: SpotifyImage[]
  }
}

interface SpotifyApiPlaylist {
  id: string
  uri: string
  name: string
  description: string | null
  images?: SpotifyImage[] | null
  tracks?: {
    total: number
  }
  items?: {
    total: number
  }
}

interface SpotifyApiDevice {
  id: string | null
  name: string
  type: string
  is_active: boolean
  is_restricted: boolean
  volume_percent: number | null
}

interface SpotifyApiPlayerState {
  is_playing: boolean
  progress_ms: number | null
  shuffle_state: boolean
  repeat_state: 'off' | 'context' | 'track'
  device: SpotifyApiDevice | null
  item: SpotifyApiTrack | null
}

export class SpotifyApiError extends Error {
  status: number
  reason?: string

  constructor(status: number, message: string, reason?: string) {
    super(message)
    this.status = status
    this.reason = reason
  }
}

const BADGE_COLORS = ['#1db954', '#d9822b', '#c95b7b', '#5c7ea8', '#8c6bb1', '#5a9e6f']

async function spotifyFetch<T>(
  endpoint: string,
  token: string,
  init?: RequestInit
): Promise<T | null> {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {})
    }
  })

  if (res.status === 204) return null

  const text = await res.text().catch(() => '')

  if (!res.ok) {
    let reason: string | undefined
    let message = res.statusText
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string; reason?: string } }
      message = parsed.error?.message || message
      reason = parsed.error?.reason
    } catch {
      if (text) message = text
    }
    throw new SpotifyApiError(res.status, message, reason)
  }

  if (!text) return null
  try {
    return JSON.parse(text) as T
  } catch {
    return null
  }
}

function withDeviceParam(base: string, deviceId?: string | null): string {
  if (!deviceId) return base
  const sep = base.includes('?') ? '&' : '?'
  return `${base}${sep}device_id=${encodeURIComponent(deviceId)}`
}

export function mapSpotifyTrack(raw: SpotifyApiTrack): Track | null {
  if (!raw || raw.is_local || !raw.uri || !raw.id) return null
  const palette = getVinylPaletteFromId(raw.id)
  const images = raw.album?.images ?? []
  const coverUrl = images[images.length - 1]?.url ?? images[0]?.url

  return {
    id: raw.id,
    uri: raw.uri,
    title: raw.name,
    artist: raw.artists.map((a) => a.name).join(', ') || 'Artista desconhecido',
    album: raw.album?.name || 'Single',
    durationMs: raw.duration_ms || 0,
    ...palette,
    coverUrl
  }
}

function mapDevice(raw: SpotifyApiDevice): SpotifyDevice {
  return {
    id: raw.id,
    name: raw.name,
    type: raw.type,
    isActive: raw.is_active,
    isRestricted: raw.is_restricted,
    volumePercent: raw.volume_percent
  }
}

export async function getCurrentUser(token: string): Promise<SpotifyUserProfile> {
  const data = await spotifyFetch<{
    id: string
    display_name: string | null
    product?: string
    images?: SpotifyImage[]
  }>('/me', token)

  if (!data) throw new Error('Não foi possível obter perfil do Spotify.')

  return {
    id: data.id,
    displayName: data.display_name || data.id,
    product: data.product || 'unknown',
    avatarUrl: data.images?.[0]?.url
  }
}

export async function getLikedTracks(
  token: string,
  options?: { allPages?: boolean }
): Promise<Playlist> {
  type LikedPage = {
    total: number
    next: string | null
    items: Array<{ track: SpotifyApiTrack | null }>
  }

  const allTracks: Track[] = []
  let nextUrl: string | null = '/me/tracks?limit=50'
  let total = 0
  let pageCount = 0
  const maxPages = options?.allPages ? 40 : 1

  while (nextUrl && pageCount < maxPages) {
    const page: LikedPage | null = await spotifyFetch<LikedPage>(nextUrl, token)
    if (!page) break
    total = page.total ?? total
    for (const item of page.items ?? []) {
      const mapped = item.track ? mapSpotifyTrack(item.track) : null
      if (mapped) allTracks.push(mapped)
    }
    nextUrl = page.next
    pageCount++
  }

  return {
    id: 'liked-songs',
    name: 'Curtidas',
    description: 'Suas músicas curtidas no Spotify',
    badgeColor: '#1db954',
    coverPattern: 'heart',
    tracks: allTracks,
    totalTracks: total || allTracks.length,
    isLoaded: Boolean(options?.allPages || !nextUrl)
  }
}

export async function getUserPlaylists(token: string): Promise<Playlist[]> {
  type PlaylistsPage = {
    next: string | null
    items: Array<SpotifyApiPlaylist | null>
  }

  const rawPlaylists: SpotifyApiPlaylist[] = []
  let nextUrl: string | null = '/me/playlists?limit=50'
  let pageCount = 0

  while (nextUrl && pageCount < 20) {
    const page: PlaylistsPage | null = await spotifyFetch<PlaylistsPage>(nextUrl, token)
    if (!page) break
    for (const pl of page.items ?? []) {
      if (pl && pl.id) rawPlaylists.push(pl)
    }
    nextUrl = page.next
    pageCount++
  }

  return rawPlaylists.map((pl, index) => {
    const imgs = pl.images ?? []
    const coverUrl = imgs[imgs.length - 1]?.url ?? imgs[0]?.url
    return {
      id: pl.id,
      name: pl.name,
      description: pl.description?.replace(/<[^>]*>/g, '').trim() || 'Playlist do Spotify',
      badgeColor: BADGE_COLORS[(index + 1) % BADGE_COLORS.length],
      coverUrl,
      tracks: [],
      spotifyUri: pl.uri,
      totalTracks: pl.items?.total ?? pl.tracks?.total ?? 0,
      isLoaded: false
    }
  })
}

export async function getPlaylistTracks(token: string, playlistId: string): Promise<Track[]> {
  type PlaylistItemsResponse = {
    next: string | null
    items: Array<{ item?: SpotifyApiTrack | null; track?: SpotifyApiTrack | null }>
  }

  const fetchPage = async (url: string): Promise<PlaylistItemsResponse | null> => {
    return spotifyFetch<PlaylistItemsResponse>(url, token)
  }

  let firstPage: PlaylistItemsResponse | null
  try {
    firstPage = await fetchPage(`/playlists/${playlistId}/items?limit=100`)
  } catch {
    firstPage = await fetchPage(`/playlists/${playlistId}/tracks?limit=100`)
  }

  const allTracks: Track[] = []
  let page: PlaylistItemsResponse | null = firstPage
  let pageCount = 0

  while (page && pageCount < 30) {
    for (const entry of page.items ?? []) {
      const raw = entry.item ?? entry.track
      const mapped = raw ? mapSpotifyTrack(raw) : null
      if (mapped) allTracks.push(mapped)
    }
    pageCount++
    page = page.next ? await fetchPage(page.next) : null
  }

  return allTracks
}

export async function getNextQueuedTrack(token: string): Promise<Track | null> {
  try {
    const data = await spotifyFetch<{ queue?: Array<SpotifyApiTrack | null> }>(
      '/me/player/queue',
      token
    )
    const first = data?.queue?.[0]
    return first ? mapSpotifyTrack(first) : null
  } catch {
    return null
  }
}

export async function getAvailableDevices(token: string): Promise<SpotifyDevice[]> {
  const data = await spotifyFetch<{ devices: SpotifyApiDevice[] }>('/me/player/devices', token)
  return (data?.devices ?? []).filter((d) => Boolean(d.id) && !d.is_restricted).map(mapDevice)
}

export async function getPlaybackState(token: string): Promise<SpotifyConnectState | null> {
  const data = await spotifyFetch<SpotifyApiPlayerState>('/me/player', token)
  if (!data) return null

  const repeatMode: RepeatMode =
    data.repeat_state === 'track' ? 'one' : data.repeat_state === 'context' ? 'all' : 'off'

  return {
    isPlaying: data.is_playing,
    progressMs: data.progress_ms ?? 0,
    shuffleState: data.shuffle_state,
    repeatMode,
    device: data.device ? mapDevice(data.device) : null,
    track: data.item ? mapSpotifyTrack(data.item) : null
  }
}

export async function playOnSpotifyDevice(
  token: string,
  deviceId?: string | null,
  options?: {
    contextUri?: string
    uris?: string[]
    offsetUri?: string
  }
): Promise<void> {
  const body: Record<string, unknown> = {}
  if (options?.contextUri) {
    body.context_uri = options.contextUri
    if (options.offsetUri) {
      body.offset = { uri: options.offsetUri }
    }
  } else if (options?.uris && options.uris.length > 0) {
    body.uris = options.uris
    if (options.offsetUri) {
      body.offset = { uri: options.offsetUri }
    }
  }

  const hasBody = Object.keys(body).length > 0
  await spotifyFetch(withDeviceParam('/me/player/play', deviceId), token, {
    method: 'PUT',
    ...(hasBody ? { body: JSON.stringify(body) } : {})
  })
}

export async function pauseSpotifyPlayback(token: string, deviceId?: string | null): Promise<void> {
  await spotifyFetch(withDeviceParam('/me/player/pause', deviceId), token, {
    method: 'PUT'
  })
}

export async function nextSpotifyTrack(token: string, deviceId?: string | null): Promise<void> {
  await spotifyFetch(withDeviceParam('/me/player/next', deviceId), token, {
    method: 'POST'
  })
}

export async function previousSpotifyTrack(token: string, deviceId?: string | null): Promise<void> {
  await spotifyFetch(withDeviceParam('/me/player/previous', deviceId), token, {
    method: 'POST'
  })
}

export async function seekSpotifyPlayback(
  token: string,
  positionMs: number,
  deviceId?: string | null
): Promise<void> {
  const ms = Math.max(0, Math.round(positionMs))
  await spotifyFetch(withDeviceParam(`/me/player/seek?position_ms=${ms}`, deviceId), token, {
    method: 'PUT'
  })
}

export async function setSpotifyVolume(
  token: string,
  volume0to1: number,
  deviceId?: string | null
): Promise<void> {
  const percent = Math.max(0, Math.min(100, Math.round(volume0to1 * 100)))
  await spotifyFetch(
    withDeviceParam(`/me/player/volume?volume_percent=${percent}`, deviceId),
    token,
    { method: 'PUT' }
  )
}

export async function setSpotifyShuffle(
  token: string,
  state: boolean,
  deviceId?: string | null
): Promise<void> {
  await spotifyFetch(withDeviceParam(`/me/player/shuffle?state=${state}`, deviceId), token, {
    method: 'PUT'
  })
}

export async function setSpotifyRepeat(
  token: string,
  mode: RepeatMode,
  deviceId?: string | null
): Promise<void> {
  const apiState = mode === 'one' ? 'track' : mode === 'all' ? 'context' : 'off'
  await spotifyFetch(withDeviceParam(`/me/player/repeat?state=${apiState}`, deviceId), token, {
    method: 'PUT'
  })
}
