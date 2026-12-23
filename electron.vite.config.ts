import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const bakedClientId =
    env.VITE_SPOTIFY_CLIENT_ID || env.MAIN_VITE_SPOTIFY_CLIENT_ID || env.SPOTIFY_CLIENT_ID || ''

  return {
    main: {
      define: {
        __SPOTIFY_CLIENT_ID__: JSON.stringify(bakedClientId.trim())
      }
    },
    preload: {},
    renderer: {
      resolve: {
        alias: {
          '@renderer': resolve('src/renderer/src')
        }
      },
      server: {
        host: '127.0.0.1',
        port: 5173
      },
      plugins: [react(), tailwindcss()]
    }
  }
})
