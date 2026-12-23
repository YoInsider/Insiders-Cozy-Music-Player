import { useEffect, useState } from 'react'
import { SpotifyDevice, SpotifyUserProfile } from '../types/music'
import { MiniVinyl } from './PixelIcons'

interface AccountModalProps {
  user: SpotifyUserProfile | null
  activeDevice: SpotifyDevice | null
  hasEnvClientId: boolean
  initialClientId: string
  isLoggingIn: boolean
  statusMessage?: string | null
  onClose: () => void
  onConnectSpotify: (clientId?: string) => void
  onLogout: () => void
}

export function LoginView({
  user,
  activeDevice,
  hasEnvClientId,
  initialClientId,
  isLoggingIn,
  statusMessage,
  onClose,
  onConnectSpotify,
  onLogout
}: AccountModalProps): React.JSX.Element {
  const [clientIdInput, setClientIdInput] = useState(initialClientId)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#140b06]/65 backdrop-blur-[3px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-shell w-full max-w-[300px] bg-wood-700 border-4 border-ink shadow-[0_8px_0_rgba(14,7,3,0.65)] flex flex-col"
      >
        {/* Modal Header */}
        <div className="h-8 px-2.5 flex items-center justify-between bg-wood-800 border-b-4 border-ink">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 border border-ink ${user ? 'bg-[#1db954]' : 'bg-amber-warm'}`}
            />
            <span className="font-pixel text-[8px] text-amber-light [text-shadow:1px_1px_0_#1b0f08]">
              {user ? 'CONTA SPOTIFY' : 'CONECTAR SPOTIFY'}
            </span>
          </div>
          <button
            onClick={onClose}
            title="Fechar"
            className="px-btn font-pixel text-[7px] px-1.5 py-0.5 bg-wood-600 hover:bg-crimson text-cream-100 border-2 border-ink cursor-pointer"
          >
            X
          </button>
        </div>

        {/* Modal Body */}
        {user ? (
          <div className="p-3.5 flex flex-col items-center text-center gap-3">
            <div className="w-full p-2.5 bg-[#24160d] border-[3px] border-ink shadow-[inset_2px_2px_0_#3d2515] flex items-center gap-3 text-left">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.displayName}
                  className="w-11 h-11 object-cover border-2 border-ink shrink-0"
                />
              ) : (
                <div className="w-11 h-11 bg-[#1b110a] border-2 border-ink flex items-center justify-center shrink-0">
                  <MiniVinyl
                    vinylColor="#1f3b2c"
                    labelBg="#1db954"
                    spinning={Boolean(activeDevice)}
                  />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <span className="font-pixel text-[7px] text-[#6ee787] block">CONECTADO</span>
                <p className="text-[21px] leading-tight text-cream-100 truncate">
                  {user.displayName}
                </p>
                <p className="text-[14px] leading-none text-cream-300/80 truncate">@{user.id}</p>
              </div>
            </div>

            <div className="w-full px-2.5 py-2 bg-[#23160d] border-2 border-ink text-left">
              <div className="flex items-center justify-between text-[16px] leading-none">
                <span className="text-cream-300">Dispositivo:</span>
                <span
                  className={`truncate max-w-[150px] ${
                    activeDevice ? 'text-[#6ee787]' : 'text-amber-light'
                  }`}
                >
                  {activeDevice ? activeDevice.name : 'Nenhum ativo'}
                </span>
              </div>
            </div>

            {statusMessage && (
              <div className="w-full px-2.5 py-1.5 bg-[#23160d] border-2 border-amber-warm text-[15px] leading-tight text-amber-light">
                {statusMessage}
              </div>
            )}

            <button
              onClick={onLogout}
              className="px-btn w-full py-2 font-pixel text-[8px] bg-wood-600 hover:bg-crimson text-cream-100 border-2 border-ink cursor-pointer"
            >
              DESCONECTAR CONTA
            </button>
          </div>
        ) : (
          <div className="p-3.5 flex flex-col items-center text-center gap-3">
            <div className="p-2 bg-[#24160d] border-[3px] border-ink shadow-[inset_2px_2px_0_#3d2515] flex items-center gap-2.5 w-full text-left">
              <MiniVinyl vinylColor="#262124" labelBg="#1db954" spinning={isLoggingIn} />
              <div className="min-w-0">
                <p className="text-[19px] leading-none text-cream-100">Entrar com Spotify</p>
                <p className="text-[14px] leading-tight text-cream-300 mt-0.5">
                  Controle suas playlists e discos no app.
                </p>
              </div>
            </div>

            {!hasEnvClientId && (
              <div className="w-full text-left space-y-1">
                <label className="font-pixel text-[7px] text-cream-300 block">
                  CLIENT ID (ou use .env):
                </label>
                <input
                  type="text"
                  value={clientIdInput}
                  onChange={(e) => setClientIdInput(e.target.value)}
                  placeholder="Cole seu Client ID aqui..."
                  className="w-full bg-[#22150c] border-2 border-ink px-2 py-1.5 text-[16px] leading-none text-cream-100 placeholder:text-cream-300/45 focus:outline-none focus:border-[#1db954]"
                />
              </div>
            )}

            {statusMessage && (
              <div className="w-full px-2.5 py-1.5 bg-[#23160d] border-2 border-amber-warm text-[15px] leading-tight text-amber-light">
                {statusMessage}
              </div>
            )}

            <button
              disabled={isLoggingIn}
              onClick={() => onConnectSpotify(clientIdInput.trim() || undefined)}
              className="px-btn w-full py-2.5 font-pixel text-[8px] bg-[#1db954] hover:bg-[#25d366] disabled:opacity-60 text-ink border-[3px] border-ink cursor-pointer shadow-[inset_2px_2px_0_#6ff29d,inset_-2px_-2px_0_#117a37]"
            >
              {isLoggingIn ? 'AGUARDANDO NAVEGADOR...' : 'CONECTAR SPOTIFY'}
            </button>

            <p className="text-[14px] leading-none text-cream-300/75">
              Requer Spotify Premium • OAuth PKCE
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
