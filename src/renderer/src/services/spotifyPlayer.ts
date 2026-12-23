export interface SpotifyPlaybackTrack {
  id: string | null
  uri: string
  name: string
  duration_ms: number
  artists: Array<{ name: string }>
  album: {
    name: string
    images: Array<{ url: string }>
  }
}

export interface SpotifyPlaybackState {
  paused: boolean
  position: number
  duration: number
  shuffle: boolean
  repeat_mode: 0 | 1 | 2 // 0 = off, 1 = context/all, 2 = track/one
  track_window: {
    current_track: SpotifyPlaybackTrack | null
  }
}

export interface SpotifyPlayerInstance {
  connect: () => Promise<boolean>
  disconnect: () => void
  addListener: (event: string, cb: (payload: never) => void) => boolean
  removeListener: (event: string, cb?: (payload: never) => void) => boolean
  getCurrentState: () => Promise<SpotifyPlaybackState | null>
  setVolume: (volume: number) => Promise<void>
  togglePlay: () => Promise<void>
  previousTrack: () => Promise<void>
  nextTrack: () => Promise<void>
  seek: (positionMs: number) => Promise<void>
  activateElement: () => Promise<void>
}

interface SpotifySDKNamespace {
  Player: new (options: {
    name: string
    getOAuthToken: (cb: (token: string) => void) => void
    volume?: number
  }) => SpotifyPlayerInstance
}

declare global {
  interface Window {
    Spotify?: SpotifySDKNamespace
    onSpotifyWebPlaybackSDKReady?: () => void
  }
}

let sdkLoadPromise: Promise<SpotifySDKNamespace> | null = null

export function loadSpotifyPlaybackSDK(): Promise<SpotifySDKNamespace> {
  if (window.Spotify) {
    return Promise.resolve(window.Spotify)
  }

  if (sdkLoadPromise) {
    return sdkLoadPromise
  }

  sdkLoadPromise = new Promise<SpotifySDKNamespace>((resolve, reject) => {
    window.onSpotifyWebPlaybackSDKReady = () => {
      if (window.Spotify) {
        resolve(window.Spotify)
      } else {
        reject(new Error('Spotify Web Playback SDK carregou sem expor window.Spotify.'))
      }
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.scdn.co/spotify-player.js"]'
    )
    if (existing) return

    const script = document.createElement('script')
    script.src = 'https://sdk.scdn.co/spotify-player.js'
    script.async = true
    script.onerror = () => {
      sdkLoadPromise = null
      reject(new Error('Falha ao baixar o Spotify Web Playback SDK (sdk.scdn.co).'))
    }
    document.body.appendChild(script)
  })

  return sdkLoadPromise
}
