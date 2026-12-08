import { useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Add01Icon } from '@hugeicons/core-free-icons'
import { Delete02, Folder01, Settings01, Tick01 } from './ui/icons'
import { cn } from '../util'

/** One project row's identity; `explicit` marks the ones the user added by
 *  hand — the only entries Settings may drop, since a folder that merely owns
 *  sessions would be merged straight back into the list. */
export interface ProjectEntry {
  cwd: string
  name: string
  explicit?: boolean
}

export interface ProjectMenuProps {
  /** Project the menu is currently pointed at, for the tick and the highlight. */
  cwd: string | null
  projects: ProjectEntry[]
  /** Point the selector at another project. All items can be picked. */
  onSelect(cwd: string): void
  /** Open the folder picker to register a new project. */
  onAddProject?(): void
  /** Drop a project from the list. Absent hides the Settings entry entirely. */
  onRemoveProject?(cwd: string): void
  /** Close the menu — every action that leaves the list calls this. */
  onClose(): void
  /** Row density: the footer bar runs tighter than the home header. */
  compact?: boolean
}

/**
 * The project selector's panel, shared by both composer variants: the footer
 * bar's chip and the home header's dropdown show the same list, the same
 * pinned actions and the same manage view.
 *
 * Two zones so the list can grow without ever hiding the actions: the rows
 * scroll (`min-h-0 flex-1`), while "New project…" and "Settings" sit outside
 * that pane and stay put. Settings turns the same rows into a manage view
 * where a project can be dropped from the list; reopening always starts on
 * the list because the caller unmounts this on close.
 *
 * Render it inside the caller's own positioned/blooming wrapper — the shell
 * differs (footer grows upward, header downward) but the contents do not.
 */
export default function ProjectMenu({
  cwd,
  projects,
  onSelect,
  onAddProject,
  onRemoveProject,
  onClose,
  compact = false
}: ProjectMenuProps): JSX.Element {
  const [managing, setManaging] = useState(false)
  const row = compact
    ? 'flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-ui-sm'
    : 'flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-ui-caption'
  const glyph = compact ? 13 : 14

  return (
    <>
      <div className="flex h-7 shrink-0 items-center justify-between px-2.5">
        <span className="text-ui-caption font-medium text-foreground-subtle">
          {managing ? 'Project settings' : 'Projects'}
        </span>
        {managing && (
          <span className="text-ui-caption text-foreground-subtlest">{projects.length}</span>
        )}
      </div>

      {/* Only this pane scrolls, so the actions below never move. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
        {projects.map((project) => {
          const active = project.cwd === cwd
          // Manage view: rows delete instead of navigating, so a stray click
          // cannot start a session in a project being tidied away.
          if (managing) {
            const removable = project.explicit !== false && Boolean(onRemoveProject)
            return (
              <div
                key={project.cwd}
                role="none"
                title={project.cwd}
                className={cn(row, active ? 'bg-selected font-medium text-foreground' : 'text-muted-foreground')}
              >
                <Folder01 size={glyph} strokeWidth={1.7} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">{project.name}</span>
                {removable && (
                  <button
                    type="button"
                    onClick={() => onRemoveProject?.(project.cwd)}
                    title={`Remove ${project.name} from the list`}
                    aria-label={`Remove ${project.name} from the list`}
                    className="grid size-5 shrink-0 place-items-center rounded text-foreground-subtlest outline-none transition-colors hover:bg-hover hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Delete02 size={12} strokeWidth={1.8} aria-hidden />
                  </button>
                )}
              </div>
            )
          }
          return (
            <button
              key={project.cwd}
              type="button"
              role="menuitem"
              onClick={() => {
                onClose()
                if (!active) onSelect(project.cwd)
              }}
              title={project.cwd}
              className={cn(
                row,
                'transition-colors',
                active
                  ? 'bg-selected font-medium text-foreground'
                  : 'text-muted-foreground hover:bg-hover hover:text-foreground'
              )}
            >
              <Folder01 size={glyph} strokeWidth={1.7} className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{project.name}</span>
              {active && <Tick01 size={12} className="shrink-0 text-muted-foreground" />}
            </button>
          )
        })}
        {projects.length === 0 && (
          <p className="px-2 py-3 text-center text-ui-sm text-muted-foreground">No projects</p>
        )}
      </div>

      {/* Pinned actions: outside the scroll pane on purpose. */}
      <div role="none" className="shrink-0 border-t border-border p-1">
        {onAddProject && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose()
              onAddProject()
            }}
            className={cn(
              row,
              'text-muted-foreground transition-colors hover:bg-hover hover:text-foreground'
            )}
          >
            <HugeiconsIcon icon={Add01Icon} size={glyph} strokeWidth={1.7} aria-hidden />
            <span className="min-w-0 flex-1 truncate">New project…</span>
          </button>
        )}
        {onRemoveProject && (
          <button
            type="button"
            role="menuitem"
            aria-pressed={managing}
            onClick={() => setManaging((value) => !value)}
            className={cn(
              row,
              'transition-colors hover:bg-hover hover:text-foreground',
              managing ? 'bg-hover text-foreground' : 'text-muted-foreground'
            )}
          >
            {managing ? (
              <Tick01 size={glyph} className="shrink-0" />
            ) : (
              <Settings01 size={glyph} strokeWidth={1.7} className="shrink-0" />
            )}
            <span className="min-w-0 flex-1 truncate">{managing ? 'Done' : 'Settings'}</span>
          </button>
        )}
      </div>
    </>
  )
}
