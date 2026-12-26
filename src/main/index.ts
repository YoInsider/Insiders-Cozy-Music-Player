import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import {
  clearSpotifySession,
  getConfiguredClientId,
  getValidSpotifyToken,
  startSpotifyLogin
} from './spotifyAuth'

const COMPACT_WIDTH = 360
const EXPANDED_WIDTH = 640
const WINDOW_HEIGHT = 460

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: COMPACT_WIDTH,
    height: WINDOW_HEIGHT,
    resizable: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    show: false,
    autoHideMenuBar: true,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      backgroundThrottling: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.insiders.vinylplayer')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Controles customizados da janela
  ipcMain.on('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })

  ipcMain.on('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })

  ipcMain.handle('window:toggle-pin', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    const next = !win.isAlwaysOnTop()
    win.setAlwaysOnTop(next)
    return next
  })

  ipcMain.on('window:set-expanded', (event, expanded: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return
    const targetWidth = expanded ? EXPANDED_WIDTH : COMPACT_WIDTH
    win.setResizable(true)
    win.setSize(targetWidth, WINDOW_HEIGHT, true)
    win.setResizable(false)
  })

  // Autenticação Spotify (OAuth 2.0 + PKCE)
  ipcMain.handle('spotify:get-client-id', () => getConfiguredClientId())

  ipcMain.handle('spotify:get-token', () => getValidSpotifyToken())

  ipcMain.handle('spotify:login', (event, clientId?: string) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    return startSpotifyLogin(clientId, win)
  })

  ipcMain.handle('spotify:logout', () => {
    clearSpotifySession()
    return true
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
