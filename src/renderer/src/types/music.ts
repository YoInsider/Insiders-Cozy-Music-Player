export type CoverPattern =
  'sunset' | 'coffee' | 'rain' | 'forest' | 'moon' | 'cherry' | 'midnight' | 'amber'

export type RepeatMode = 'off' | 'all' | 'one'

export interface Track {
  id: string
  uri: string
  title: string
  artist: string
  album: string
  durationMs: number
  vinylColor: string
  vinylHighlight: string
  labelBg: string
  labelAccent: string
  coverPattern: CoverPattern
  coverUrl?: string
}

export interface Playlist {
  id: string
  name: string
  description: string
  badgeColor: string
  coverUrl?: string
  coverPattern?: CoverPattern | 'heart'
  tracks: Track[]
  spotifyUri?: string
  totalTracks?: number
  isLoaded?: boolean
}

export interface SpotifyUserProfile {
  id: string
  displayName: string
  product: string
  avatarUrl?: string
}

export interface SpotifyDevice {
  id: string | null
  name: string
  type: string
  isActive: boolean
  isRestricted: boolean
  volumePercent: number | null
}

export interface SpotifyConnectState {
  isPlaying: boolean
  progressMs: number
  shuffleState: boolean
  repeatMode: RepeatMode
  device: SpotifyDevice | null
  track: Track | null
}
