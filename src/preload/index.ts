import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  minimize: (): void => ipcRenderer.send('window:minimize'),
  close: (): void => ipcRenderer.send('window:close'),
  togglePin: (): Promise<boolean> => ipcRenderer.invoke('window:toggle-pin'),
  setExpanded: (expanded: boolean): void => ipcRenderer.send('window:set-expanded', expanded),
  spotifyGetClientId: (): Promise<string> => ipcRenderer.invoke('spotify:get-client-id'),
  spotifyGetToken: (): Promise<string | null> => ipcRenderer.invoke('spotify:get-token'),
  spotifyLogin: (clientId?: string): Promise<string> =>
    ipcRenderer.invoke('spotify:login', clientId),
  spotifyLogout: (): Promise<boolean> => ipcRenderer.invoke('spotify:logout')
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
