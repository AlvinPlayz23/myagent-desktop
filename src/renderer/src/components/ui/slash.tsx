import type { CSSProperties } from 'react'

/**
 * The "/" between path segments, such as project / session or provider / model:
 * the neighbouring text's height in its regular weight, with `gap` px of
 * visible space on each side (6 by default). `gap={0}` leaves spacing to the parent.
 */
export default function Slash({ gap, className }: { gap?: number; className?: string }): JSX.Element {
  return (
    <span
      data-component="slash"
      className={className}
      style={gap === undefined ? undefined : ({ '--slash-gap': `${gap}px` } as CSSProperties)}
      aria-hidden="true"
    />
  )
}
