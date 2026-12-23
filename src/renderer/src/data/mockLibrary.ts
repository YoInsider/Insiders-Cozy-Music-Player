import { Playlist } from '../types/music'

export const MOCK_PLAYLISTS: Playlist[] = [
  {
    id: 'pl-lofi',
    name: 'Late Night',
    description: 'Beats quentinhos pra madrugada',
    badgeColor: '#d9822b',
    coverPattern: 'sunset',
    tracks: [
      {
        id: 't-1',
        uri: 'spotify:track:mock1',
        title: 'Warm Cassette Glow',
        artist: 'Milo & The Pines',
        album: 'Midnight Desk',
        durationMs: 174000,
        vinylColor: '#262124',
        vinylHighlight: '#4b4147',
        labelBg: '#f2b866',
        labelAccent: '#a8442a',
        coverPattern: 'sunset'
      },
      {
        id: 't-2',
        uri: 'spotify:track:mock2',
        title: 'Espresso Steam',
        artist: 'Nora Cafe',
        album: 'Corner Booth',
        durationMs: 158000,
        vinylColor: '#5c2424',
        vinylHighlight: '#8c3d3d',
        labelBg: '#f5e6c8',
        labelAccent: '#6b3e26',
        coverPattern: 'coffee'
      },
      {
        id: 't-3',
        uri: 'spotify:track:mock3',
        title: 'Windowpane Drizzle',
        artist: 'Koji Beats',
        album: 'November Tape',
        durationMs: 192000,
        vinylColor: '#1f3b4d',
        vinylHighlight: '#3b6782',
        labelBg: '#a9d6e5',
        labelAccent: '#1b3a4b',
        coverPattern: 'rain'
      },
      {
        id: 't-4',
        uri: 'spotify:track:mock4',
        title: 'Mossy Cabin Radio',
        artist: 'Fern & Wool',
        album: 'Woodland Loops',
        durationMs: 166000,
        vinylColor: '#25422e',
        vinylHighlight: '#457353',
        labelBg: '#d8e8c5',
        labelAccent: '#2f5d3a',
        coverPattern: 'forest'
      }
    ]
  },
  {
    id: 'pl-citypop',
    name: 'City Pop 84',
    description: 'Vinis coloridos e neon retrô',
    badgeColor: '#c95b7b',
    coverPattern: 'cherry',
    tracks: [
      {
        id: 't-5',
        uri: 'spotify:track:mock5',
        title: 'Sakura Boulevard',
        artist: 'Haruka Sato',
        album: 'Spring FM',
        durationMs: 215000,
        vinylColor: '#7a304d',
        vinylHighlight: '#b55679',
        labelBg: '#ffd6e4',
        labelAccent: '#9e2a55',
        coverPattern: 'cherry'
      },
      {
        id: 't-6',
        uri: 'spotify:track:mock6',
        title: 'Shibuya 2AM Drive',
        artist: 'Tatsuro Wave',
        album: 'Neon Express',
        durationMs: 231000,
        vinylColor: '#2c224a',
        vinylHighlight: '#554487',
        labelBg: '#7fd1e8',
        labelAccent: '#392763',
        coverPattern: 'midnight'
      },
      {
        id: 't-7',
        uri: 'spotify:track:mock7',
        title: 'Golden Vinyl Groove',
        artist: 'Sunbeam Club',
        album: 'Amber Coast',
        durationMs: 184000,
        vinylColor: '#8c5319',
        vinylHighlight: '#c98236',
        labelBg: '#ffe6a7',
        labelAccent: '#803d00',
        coverPattern: 'amber'
      }
    ]
  },
  {
    id: 'pl-sleep',
    name: 'Starlight',
    description: 'Acordes suaves pra relaxar',
    badgeColor: '#5c7ea8',
    coverPattern: 'moon',
    tracks: [
      {
        id: 't-8',
        uri: 'spotify:track:mock8',
        title: 'Crescent Lullaby',
        artist: 'Luna Press',
        album: 'Quiet Orbit',
        durationMs: 204000,
        vinylColor: '#1b2845',
        vinylHighlight: '#365085',
        labelBg: '#f4e3b2',
        labelAccent: '#1c2541',
        coverPattern: 'moon'
      },
      {
        id: 't-9',
        uri: 'spotify:track:mock9',
        title: 'Rain on Vinyl',
        artist: 'Sora & Kin',
        album: 'Soft Static',
        durationMs: 149000,
        vinylColor: '#262124',
        vinylHighlight: '#4b4147',
        labelBg: '#b8d8e8',
        labelAccent: '#25445c',
        coverPattern: 'rain'
      }
    ]
  }
]
