import { ElectronAPI } from '@electron-toolkit/preload'

export interface WindowAPI {
  minimize: () => void
  close: () => void
  togglePin: () => Promise<boolean>
  setExpanded: (expanded: boolean) => void
  spotifyGetClientId: () => Promise<string>
  spotifyGetToken: () => Promise<string | null>
  spotifyLogin: (clientId?: string) => Promise<string>
  spotifyLogout: () => Promise<boolean>
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: WindowAPI
  }
}
