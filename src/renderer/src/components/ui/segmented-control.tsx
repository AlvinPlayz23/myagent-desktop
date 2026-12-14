import { useId } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../util'
import { EASE_OUT } from '../../motion'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Optional trailing count, e.g. how many sessions a filter holds. */
  count?: number
}

interface Props<T extends string> {
  value: T
  options: ReadonlyArray<SegmentedOption<T>>
  onChange(value: T): void
  /** Accessible name for the group. */
  label: string
  className?: string
}

/**
 * A compact segmented filter, ported from OpenCode's v2 segmented control:
 * a 28px rail on the layer-01 fill with a single raised pill that glides
 * between options instead of fading each one in place. Arrow keys move the
 * selection, matching the tab strip's keyboard model.
 */
export default function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  className
}: Props<T>): JSX.Element {
  const id = useId()

  const move = (direction: 1 | -1): void => {
    const index = options.findIndex((option) => option.value === value)
    const next = options[(index + direction + options.length) % options.length]
    if (next) onChange(next.value)
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'relative flex h-7 shrink-0 items-center rounded-md bg-hover/60 p-0.5',
        'shadow-[0_0_0_0.5px_var(--border)]',
        className
      )}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault()
          move(1)
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault()
          move(-1)
        }
      }}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative flex h-6 min-w-0 items-center justify-center gap-1.5 rounded-sm px-2.5 outline-none',
              'text-ui-caption font-medium transition-colors duration-[var(--duration-instant)]',
              'focus-visible:ring-2 focus-visible:ring-ring',
              active ? 'text-foreground' : 'text-foreground-subtle hover:text-foreground'
            )}
          >
            {active && (
              <motion.span
                layoutId={`segmented-indicator-${id}`}
                aria-hidden
                className="absolute inset-0 rounded-sm bg-background shadow-[0_0_0_0.5px_var(--border)]"
                transition={{ duration: 0.16, ease: EASE_OUT }}
              />
            )}
            <span className="relative truncate">{option.label}</span>
            {option.count !== undefined && (
              <span
                className={cn(
                  'relative shrink-0 rounded px-1 font-mono text-ui-2xs tabular-nums',
                  active ? 'bg-hover text-foreground-subtle' : 'text-foreground-subtlest'
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
