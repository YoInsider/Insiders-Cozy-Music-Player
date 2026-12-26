interface IconProps {
  className?: string
}

export function PlayIcon({ className = 'w-3.5 h-3.5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 10 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="2" y="1" width="2" height="8" />
      <rect x="4" y="2" width="2" height="6" />
      <rect x="6" y="3" width="2" height="4" />
      <rect x="8" y="4" width="1" height="2" />
    </svg>
  )
}

export function PauseIcon({ className = 'w-3.5 h-3.5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 10 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="2" y="1" width="2" height="8" />
      <rect x="6" y="1" width="2" height="8" />
    </svg>
  )
}

export function PrevIcon({ className = 'w-3.5 h-3.5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 11 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="1" y="1" width="2" height="8" />
      <rect x="8" y="1" width="2" height="8" />
      <rect x="6" y="2" width="2" height="6" />
      <rect x="4" y="3" width="2" height="4" />
      <rect x="3" y="4" width="1" height="2" />
    </svg>
  )
}

export function NextIcon({ className = 'w-3.5 h-3.5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 11 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="1" y="1" width="2" height="8" />
      <rect x="3" y="2" width="2" height="6" />
      <rect x="5" y="3" width="2" height="4" />
      <rect x="7" y="4" width="1" height="2" />
      <rect x="8" y="1" width="2" height="8" />
    </svg>
  )
}

export function ShuffleIcon({ className = 'w-3.5 h-3.5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 12 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="1" y="2" width="3" height="2" />
      <rect x="4" y="3" width="2" height="2" />
      <rect x="6" y="5" width="2" height="2" />
      <rect x="8" y="6" width="3" height="2" />
      <rect x="9" y="5" width="1" height="4" />
      <rect x="1" y="6" width="3" height="2" />
      <rect x="6" y="3" width="2" height="2" />
      <rect x="8" y="2" width="3" height="2" />
      <rect x="9" y="1" width="1" height="4" />
    </svg>
  )
}

export function RepeatIcon({ className = 'w-3.5 h-3.5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 12 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="2" y="1" width="7" height="2" />
      <rect x="8" y="0" width="2" height="4" />
      <rect x="10" y="3" width="1" height="4" />
      <rect x="3" y="7" width="7" height="2" />
      <rect x="2" y="6" width="2" height="4" />
      <rect x="1" y="3" width="1" height="4" />
    </svg>
  )
}

export function SpeakerIcon({
  muted = false,
  className = 'w-3.5 h-3.5'
}: IconProps & { muted?: boolean }): React.JSX.Element {
  return (
    <svg viewBox="0 0 12 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="1" y="3" width="2" height="4" />
      <rect x="3" y="2" width="2" height="6" />
      <rect x="5" y="1" width="2" height="8" />
      {muted ? (
        <>
          <rect x="8" y="3" width="1" height="1" />
          <rect x="10" y="3" width="1" height="1" />
          <rect x="9" y="4" width="1" height="2" />
          <rect x="8" y="6" width="1" height="1" />
          <rect x="10" y="6" width="1" height="1" />
        </>
      ) : (
        <>
          <rect x="8" y="3" width="1" height="4" />
          <rect x="10" y="2" width="1" height="6" />
        </>
      )}
    </svg>
  )
}

export function CrateIcon({ className = 'w-3.5 h-3.5' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 12 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      <rect x="2" y="1" width="8" height="2" opacity="0.65" />
      <rect x="1" y="3" width="10" height="6" />
      <rect x="4" y="5" width="4" height="2" fill="#1b0f08" />
    </svg>
  )
}

export function PinIcon({ className = 'w-3 h-3' }: IconProps): React.JSX.Element {
  return (
    <svg viewBox="0 0 10 10" shapeRendering="crispEdges" className={className} fill="currentColor">
      {/* Pixel thumbtack head & neck */}
      <rect x="3" y="1" width="4" height="2" />
      <rect x="4" y="3" width="2" height="2" />
      {/* Wide rim */}
      <rect x="2" y="5" width="6" height="2" />
      {/* Needle tip */}
      <rect x="4" y="7" width="2" height="1" />
      <rect x="4" y="8" width="1" height="2" />
    </svg>
  )
}

export function MiniVinyl({
  vinylColor,
  labelBg,
  spinning = false
}: {
  vinylColor: string
  labelBg: string
  spinning?: boolean
}): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className={`w-6 h-6 shrink-0 ${spinning ? 'animate-spin-pixel' : ''}`}
    >
      <rect x="3" y="0" width="6" height="12" fill="#1b0f08" />
      <rect x="1" y="1" width="10" height="10" fill="#1b0f08" />
      <rect x="0" y="3" width="12" height="6" fill="#1b0f08" />
      <rect x="3" y="1" width="6" height="10" fill={vinylColor} />
      <rect x="1" y="3" width="10" height="6" fill={vinylColor} />
      <rect x="2" y="2" width="8" height="8" fill={vinylColor} />
      {/* Tiny highlight */}
      <rect x="3" y="2" width="2" height="1" fill="#ffffff" opacity="0.28" />
      <rect x="2" y="3" width="1" height="2" fill="#ffffff" opacity="0.28" />
      {/* Center label */}
      <rect x="4" y="4" width="4" height="4" fill={labelBg} />
      <rect x="5" y="5" width="2" height="2" fill="#1b0f08" />
    </svg>
  )
}
