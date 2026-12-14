import type { CSSProperties } from 'react'
import styles from './PixelIndicator.module.css'

/**
 * A square dot-matrix run glyph. The wave travels diagonally across a 5×5
 * pixel lattice, so it reads as a tiny retro activity light rather than the
 * round Orb patterns.
 */
export default function PixelIndicator({
  size = 16,
  className,
  style
}: {
  size?: number
  className?: string
  style?: CSSProperties
}): JSX.Element {
  return (
    <span
      className={[styles.root, className].filter(Boolean).join(' ')}
      aria-hidden="true"
      style={{ width: size, height: size, ...style }}
    >
      <span className={styles.grid}>
        {Array.from({ length: 25 }, (_, index) => {
          const x = index % 5
          const y = Math.floor(index / 5)
          const distance = Math.hypot(x - 2, y - 2)
          return (
            <span
              key={index}
              className={styles.pixel}
              style={{ animationDelay: `${-(((x + y) / 8) * 1350 + distance * 28)}ms` }}
            />
          )
        })}
      </span>
    </span>
  )
}
