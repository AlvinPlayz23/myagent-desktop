import type { RunIndicatorStyle } from '../preferences'
import Orb from './Orb'
import PixelIndicator from './PixelIndicator'

/** Live-run glyph: an Orb pattern, the pixel grid, or a plain busy-coloured dot. */
export default function RunIndicator({ variant, color = 'var(--busy)' }: { variant: RunIndicatorStyle; color?: string }): JSX.Element {
  if (variant === 'color') {
    return <span className="size-[7px] rounded-full" style={{ backgroundColor: color }} aria-hidden />
  }
  if (variant === 'pixel') {
    return <PixelIndicator size={16} style={{ color }} />
  }
  return <Orb variant={variant} size={16} style={{ color }} />
}
