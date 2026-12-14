import type { ReactNode } from 'react'
import { cn } from '../util'
import './project-avatar.css'

/**
 * Project identity mark, ported from OpenCode's `ProjectAvatar`.
 *
 * Every folder gets a stable letter tile: the initial of its name on one of
 * nine fixed hues, hashed from the folder path so the same project keeps the
 * same colour across restarts and across every surface that lists it (tabs,
 * the sessions page, the sidebar's grouped view). The palette is deliberately
 * theme-independent — the tint is an identity, not a semantic state — so it
 * does not move when the user switches palettes.
 */

export const PROJECT_AVATAR_VARIANTS = [
  'orange',
  'yellow',
  'cyan',
  'green',
  'red',
  'pink',
  'blue',
  'purple',
  'gray'
] as const

export type ProjectAvatarVariant = (typeof PROJECT_AVATAR_VARIANTS)[number]

/** FNV-1a: small, fast and stable for short strings such as folder paths. */
function hash(value: string): number {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return result >>> 0
}

export function projectAvatarVariant(key: string): ProjectAvatarVariant {
  return PROJECT_AVATAR_VARIANTS[hash(key) % PROJECT_AVATAR_VARIANTS.length]
}

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : undefined

export function projectInitial(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return '?'
  const first = segmenter
    ? segmenter.segment(trimmed)[Symbol.iterator]().next().value?.segment ?? trimmed[0]
    : Array.from(trimmed)[0]
  return (first ?? '?').toUpperCase()
}

interface Props {
  /** Folder path; the identity seed and the accessible label. */
  cwd: string
  /** Display name shown in tooltips; falls back to the folder name. */
  name?: string
  /** Pixel size of the square. Defaults to the 16px list mark. */
  size?: number
  /** Overlay slot, e.g. a running dot or a pin. */
  badge?: ReactNode
  className?: string
}

export default function ProjectAvatar({ cwd, name, size = 16, badge, className }: Props): JSX.Element {
  const label = name || cwd.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || cwd
  return (
    <span
      className={cn('project-avatar shrink-0', className)}
      style={{ width: size, height: size }}
      title={cwd}
      aria-hidden
    >
      <span
        className="project-avatar-surface"
        data-variant={projectAvatarVariant(cwd)}
        style={{ fontSize: Math.max(8, Math.round(size * 0.44)) }}
      >
        <span className="project-avatar-initial">{projectInitial(label)}</span>
      </span>
      {badge ? <span className="project-avatar-badge">{badge}</span> : null}
    </span>
  )
}
