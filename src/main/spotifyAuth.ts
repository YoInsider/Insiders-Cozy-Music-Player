import { app, safeStorage, shell, BrowserWindow } from 'electron'
import crypto from 'crypto'
import fs from 'fs'
import http from 'http'
import path from 'path'

declare const __SPOTIFY_CLIENT_ID__: string

const REDIRECT_URI = 'http://127.0.0.1:8888/callback'
const CALLBACK_PORT = 8888
const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read'
].join(' ')

export interface SpotifyTokenData {
  accessToken: string
  refreshToken: string
  expiresAt: number
  clientId: string
}

let activeAuthServer: http.Server | null = null
let cachedToken: SpotifyTokenData | null = null

function getSessionFilePath(): string {
  return path.join(app.getPath('userData'), 'spotify-session.dat')
}

function readEnvClientId(): string {
  if (typeof __SPOTIFY_CLIENT_ID__ === 'string' && __SPOTIFY_CLIENT_ID__.trim()) {
    return __SPOTIFY_CLIENT_ID__.trim()
  }
  if (process.env['VITE_SPOTIFY_CLIENT_ID']) return process.env['VITE_SPOTIFY_CLIENT_ID'].trim()
  if (process.env['SPOTIFY_CLIENT_ID']) return process.env['SPOTIFY_CLIENT_ID'].trim()

  // Fallback: read .env from project root in dev
  const envPath = path.join(process.cwd(), '.env')
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf-8')
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const match = trimmed.match(/^(?:VITE_)?SPOTIFY_CLIENT_ID\s*=\s*(.+)$/)
      if (match) {
        return match[1].trim().replace(/^["']|["']$/g, '')
      }
    }
  }
  return ''
}

function saveTokenData(data: SpotifyTokenData): void {
  cachedToken = data
  const json = JSON.stringify(data)
  const filePath = getSessionFilePath()
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(json)
    fs.writeFileSync(filePath, encrypted)
  } else {
    fs.writeFileSync(filePath, json, 'utf-8')
  }
}

function loadTokenData(): SpotifyTokenData | null {
  if (cachedToken) return cachedToken
  const filePath = getSessionFilePath()
  if (!fs.existsSync(filePath)) return null

  try {
    const raw = fs.readFileSync(filePath)
    const json = safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(raw)
      : raw.toString('utf-8')
    const parsed = JSON.parse(json) as SpotifyTokenData
    if (parsed.accessToken && parsed.refreshToken && parsed.clientId) {
      cachedToken = parsed
      return parsed
    }
  } catch {
    // Corrupted or incompatible stored session; ignore and re-login
  }
  return null
}

export function clearSpotifySession(): void {
  cachedToken = null
  const filePath = getSessionFilePath()
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath)
  }
}

function base64UrlEncode(buffer: Buffer): string {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = base64UrlEncode(crypto.randomBytes(64))
  const challenge = base64UrlEncode(crypto.createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}

async function exchangeCodeForToken(
  clientId: string,
  code: string,
  verifier: string
): Promise<SpotifyTokenData> {
  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier
  })

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Falha ao trocar código por token (${res.status}): ${errText}`)
  }

  const json = (await res.json()) as {
    access_token: string
    refresh_token: string
    expires_in: number
  }

  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: Date.now() + json.expires_in * 1000,
    clientId
  }
}

async function refreshAccessToken(current: SpotifyTokenData): Promise<SpotifyTokenData> {
  const body = new URLSearchParams({
    client_id: current.clientId,
    grant_type: 'refresh_token',
    refresh_token: current.refreshToken
  })

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  })

  if (!res.ok) {
    clearSpotifySession()
    throw new Error(`Sessão expirada (${res.status}). Faça login novamente.`)
  }

  const json = (await res.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
  }

  const updated: SpotifyTokenData = {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? current.refreshToken,
    expiresAt: Date.now() + json.expires_in * 1000,
    clientId: current.clientId
  }
  saveTokenData(updated)
  return updated
}

export async function getValidSpotifyToken(): Promise<string | null> {
  const data = loadTokenData()
  if (!data) return null

  // Refresh 2 minutes before expiry
  if (Date.now() < data.expiresAt - 120_000) {
    return data.accessToken
  }

  try {
    const refreshed = await refreshAccessToken(data)
    return refreshed.accessToken
  } catch {
    return null
  }
}

export function getConfiguredClientId(): string {
  return readEnvClientId() || loadTokenData()?.clientId || ''
}

function buildCallbackHtml(ok: boolean, message: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Insider's Vinyl — Spotify</title>
  <style>
    body {
      margin: 0; height: 100vh; display: flex; align-items: center; justify-content: center;
      background: #362011; color: #f5e6c8; font-family: monospace; text-align: center;
    }
    .card {
      background: #4e311d; border: 4px solid #1b0f08; padding: 28px 36px;
      box-shadow: inset 4px 4px 0 #7b5133, inset -4px -4px 0 #311c0f; max-width: 420px;
    }
    h1 { font-size: 18px; color: ${ok ? '#6ee787' : '#ff7b6b'}; margin-bottom: 12px; }
    p { font-size: 15px; color: #d8be98; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${ok ? 'SPOTIFY CONECTADO!' : 'ERRO AO CONECTAR'}</h1>
    <p>${message}</p>
  </div>
</body>
</html>`
}

export async function startSpotifyLogin(
  providedClientId?: string,
  targetWindow?: BrowserWindow | null
): Promise<string> {
  const clientId = (providedClientId || readEnvClientId()).trim()
  if (!clientId) {
    throw new Error(
      'Client ID não encontrado. Coloque VITE_SPOTIFY_CLIENT_ID no arquivo .env ou informe no campo de login.'
    )
  }

  if (activeAuthServer) {
    activeAuthServer.close()
    activeAuthServer = null
  }

  const { verifier, challenge } = generatePkcePair()
  const state = base64UrlEncode(crypto.randomBytes(16))

  const authUrl = new URL('https://accounts.spotify.com/authorize')
  authUrl.searchParams.set('client_id', clientId)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('redirect_uri', REDIRECT_URI)
  authUrl.searchParams.set('scope', SCOPES)
  authUrl.searchParams.set('code_challenge_method', 'S256')
  authUrl.searchParams.set('code_challenge', challenge)
  authUrl.searchParams.set('state', state)
  authUrl.searchParams.set('show_dialog', 'true')

  return new Promise<string>((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      if (!req.url) return
      const parsed = new URL(req.url, `http://127.0.0.1:${CALLBACK_PORT}`)
      if (parsed.pathname !== '/callback') {
        res.writeHead(404)
        res.end()
        return
      }

      const error = parsed.searchParams.get('error')
      const code = parsed.searchParams.get('code')
      const returnedState = parsed.searchParams.get('state')

      const cleanup = (): void => {
        server.close()
        if (activeAuthServer === server) activeAuthServer = null
        if (targetWindow && !targetWindow.isDestroyed()) {
          if (targetWindow.isMinimized()) targetWindow.restore()
          targetWindow.focus()
        }
      }

      if (error || !code || returnedState !== state) {
        const msg =
          error === 'access_denied'
            ? 'Autorização cancelada. Você pode tentar novamente no app.'
            : 'Resposta inválida do Spotify. Tente conectar novamente.'
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(buildCallbackHtml(false, msg))
        cleanup()
        reject(new Error(msg))
        return
      }

      try {
        const tokenData = await exchangeCodeForToken(clientId, code, verifier)
        saveTokenData(tokenData)
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(
          buildCallbackHtml(
            true,
            "Tudo certo! Você já pode fechar esta aba e voltar para o Insider's Vinyl."
          )
        )
        cleanup()
        resolve(tokenData.accessToken)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido ao autenticar.'
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(buildCallbackHtml(false, msg))
        cleanup()
        reject(err)
      }
    })

    activeAuthServer = server

    server.on('error', (err) => {
      activeAuthServer = null
      reject(
        new Error(`Não foi possível abrir a porta ${CALLBACK_PORT} (127.0.0.1): ${err.message}`)
      )
    })

    server.listen(CALLBACK_PORT, '127.0.0.1', () => {
      shell.openExternal(authUrl.toString())
    })
  })
}
