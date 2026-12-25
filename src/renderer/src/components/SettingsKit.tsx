import type { ReactNode } from 'react'
import { cn } from '../util'

/** Column every settings page sits in, so Providers and the rest share one measure. */
export const SETTINGS_PAGE_CLASS = 'mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 pb-8 pt-4'

/** A narrower centered column for focused setup and configuration flows. */
export const SETTINGS_FORM_PAGE_CLASS = 'mx-auto flex w-full max-w-xl flex-col gap-4 px-6 pb-8 pt-4'

/** A page's heading: the title, a quiet description, and actions. */
export function SettingsHeader({
  title,
  description,
  leading,
  action,
  className
}: {
  title: ReactNode
  description?: ReactNode
  leading?: ReactNode
  action?: ReactNode
  className?: string
}): JSX.Element {
  return (
    <header className={cn('flex flex-col gap-1.5', className)}>
      {leading}
      <div className="flex items-start gap-3 pe-8">
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-ui-lg font-semibold tracking-tight text-foreground">{title}</h1>
          {description && (
            <p className="mt-0.5 max-w-prose text-pretty text-ui-xs leading-relaxed text-foreground-subtle">{description}</p>
          )}
        </div>
        {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
      </div>
    </header>
  )
}

/** A section's quiet label above its rows. */
export function SettingsSectionLabel({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <h2 className="m-0 text-ui-xs font-medium text-foreground-subtle">{children}</h2>
    </div>
  )
}

/** A labelled card of settings rows, shared by every settings page. */
export function SettingsSection({
  title,
  children,
  headerAction,
  className
}: {
  title: string
  children: ReactNode
  headerAction?: ReactNode
  className?: string
}): JSX.Element {
  return (
    <section className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-3">
        <SettingsSectionLabel className="min-w-0 flex-1">{title}</SettingsSectionLabel>
        {headerAction && <div className="flex shrink-0 items-center justify-end">{headerAction}</div>}
      </div>
      <div className="settings-card overflow-hidden rounded-xl border border-border/70 bg-popover shadow-xs">
        <div className="divide-y divide-border/60">{children}</div>
      </div>
    </section>
  )
}

/** A single row inside a settings card: title/description on the left, control
 *  on the right. */
export function SettingsRow({
  title,
  description,
  control,
  children,
  className
}: {
  title?: ReactNode
  description?: ReactNode
  control?: ReactNode
  children?: ReactNode
  className?: string
}): JSX.Element {
  return (
    <div className={cn('px-4 py-3', className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          {title && <h3 className="text-ui-sm font-medium text-foreground">{title}</h3>}
          {description && (
            <p className="mt-0.5 max-w-prose text-pretty text-ui-xs leading-relaxed text-foreground-subtle">{description}</p>
          )}
        </div>
        {control && <div className="flex shrink-0 items-center gap-2 sm:justify-end">{control}</div>}
      </div>
      {children}
    </div>
  )
}
