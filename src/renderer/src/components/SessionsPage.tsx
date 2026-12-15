import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SessionMeta } from '../../../shared/protocol'
import { cn, baseName, relTime } from '../util'
import {
  Archive01,
  ArchiveRestore,
  Cancel01,
  CirclePlus,
  Edit01,
  FolderAdd,
  Message01,
  MoreHorizontal,
  Pin02,
  Search01
} from './ui/icons'
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from './ui/menu'
import { Select, SelectItem, SelectPopup, SelectTrigger } from './ui/select'
import SegmentedControl, { type SegmentedOption } from './ui/segmented-control'
import ProjectAvatar from './ProjectAvatar'
import RunIndicator from './RunIndicator'
import { runIndicatorColorValue, type RunIndicatorStyle, type SidebarRunColor } from '../preferences'
import { formatCombo } from '../shortcuts'

type Filter = 'recent' | 'working' | 'archived'

/** Rows mounted before the user asks for more. Folder scope keeps most lists
    under this; the cap is the difference between a fast page and a long one. */
const ROW_STEP = 80

interface Props {
  sessions: SessionMeta[]
  projects: { cwd: string; name: string; explicit?: boolean }[]
  activeId: string | null
  /** Folder to open on: the active session's cwd, else the Home selection. */
  initialCwd?: string | null
  runningIds: Set<string>
  pinnedIds: Set<string>
  archivedIds: Set<string>
  runIndicator?: RunIndicatorStyle
  sidebarRunColor?: SidebarRunColor
  onOpen(id: string): void
  onCompose(cwd: string): void
  onAddProject(): void
  onClose(): void
  onRename(id: string, currentTitle: string): void
  onPin(id: string, pinned: boolean): void
  onArchive(id: string): void
  onRestore(id: string): void
}

function sessionLabel(session: SessionMeta): string {
  return session.title || session.preview || `${session.messageCount} message${session.messageCount === 1 ? '' : 's'}`
}

/** OpenCode's search-list match mark: the first hit only, so a short query
    does not speckle the row. */
function Highlight({ text, query }: { text: string; query: string }): JSX.Element {
  const needle = query.trim().toLowerCase()
  if (!needle) return <>{text}</>
  const haystack = text.toLowerCase()
  const at = haystack.indexOf(needle)
  if (at < 0 || haystack.length !== text.length) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-medium text-brand">{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  )
}

interface RowProps {
  session: SessionMeta
  index: number
  projectName: string
  query: string
  active: boolean
  focused: boolean
  running: boolean
  pinned: boolean
  archived: boolean
  runIndicator: RunIndicatorStyle
  runIndicatorColor: string
  onOpen(id: string): void
  onHover(index: number): void
  onRename(id: string, currentTitle: string): void
  onPin(id: string, pinned: boolean): void
  onArchive(id: string): void
  onRestore(id: string): void
}

/**
 * One session row. Memoised on the values it paints so moving the cursor
 * (or a background session changing state) only re-renders the rows that
 * actually changed — the list used to repaint wholesale on every pointer move.
 */
const SessionRow = memo(function SessionRow({
  session,
  index,
  projectName,
  query,
  active,
  focused,
  running,
  pinned,
  archived,
  runIndicator,
  runIndicatorColor,
  onOpen,
  onHover,
  onRename,
  onPin,
  onArchive,
  onRestore
}: RowProps): JSX.Element {
  const label = sessionLabel(session)
  return (
    <div
      data-session-id={session.id}
      className={cn(
        'group/row relative flex items-center rounded-md',
        'transition-colors duration-[var(--duration-instant)]',
        focused ? 'bg-selected' : 'hover:bg-hover',
        active && !focused && 'bg-selected/60'
      )}
    >
      <button
        type="button"
        onClick={() => onOpen(session.id)}
        onMouseMove={(event) => {
          if (event.movementX === 0 && event.movementY === 0) return
          onHover(index)
        }}
        title={`${label} · ${projectName}`}
        aria-current={active ? 'true' : undefined}
        className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <ProjectAvatar
          cwd={session.cwd}
          name={projectName}
          size={18}
          badge={
            running ? (
              <span className="grid size-2 place-items-center rounded-full bg-busy">
                <span className="sr-only">Running</span>
              </span>
            ) : undefined
          }
        />
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span
            className={cn(
              'min-w-0 truncate text-ui-base',
              active ? 'font-medium text-foreground' : 'text-foreground/90'
            )}
          >
            <Highlight text={label} query={query} />
          </span>
          {pinned && (
            <Pin02
              size={11}
              strokeWidth={1.7}
              className="shrink-0 text-foreground-subtlest"
              aria-hidden
            />
          )}
          {running && (
            <span className="flex shrink-0 items-center gap-1.5 text-ui-2xs font-medium text-[color:var(--busy)]">
              <RunIndicator variant={runIndicator} color={runIndicatorColor} />
              Working
            </span>
          )}
        </span>
        <span className="hidden shrink-0 text-ui-2xs tabular-nums text-foreground-subtlest sm:block">
          {session.messageCount} msg
        </span>
        <span className="w-8 shrink-0 text-right text-ui-2xs tabular-nums text-foreground-subtlest">
          {relTime(session.modified)}
        </span>
      </button>

      <Menu>
        <MenuTrigger
          className={cn(
            'mr-1 grid size-6 shrink-0 place-items-center rounded-md text-foreground-subtlest outline-none transition-opacity',
            'hover:bg-hover hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring',
            focused ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100'
          )}
          aria-label={`Actions for ${label}`}
        >
          <MoreHorizontal size={14} strokeWidth={1.8} />
        </MenuTrigger>
        <MenuPopup align="end" side="bottom" sideOffset={4} className="w-[180px]">
          <MenuItem
            className="gap-2 text-ui-caption"
            onClick={() => onRename(session.id, session.title || session.preview || '')}
          >
            <Edit01 size={14} strokeWidth={1.7} />
            Rename
          </MenuItem>
          {!archived && (
            <MenuItem className="gap-2 text-ui-caption" onClick={() => onPin(session.id, !pinned)}>
              <Pin02 size={14} strokeWidth={1.7} />
              {pinned ? 'Unpin' : 'Pin'}
            </MenuItem>
          )}
          <MenuSeparator />
          {archived ? (
            <MenuItem className="gap-2 text-ui-caption" onClick={() => onRestore(session.id)}>
              <ArchiveRestore size={14} strokeWidth={1.7} />
              Restore
            </MenuItem>
          ) : (
            <MenuItem className="gap-2 text-ui-caption" onClick={() => onArchive(session.id)}>
              <Archive01 size={14} strokeWidth={1.7} />
              Archive
            </MenuItem>
          )}
        </MenuPopup>
      </Menu>
    </div>
  )
})

/**
 * The full-page session browser used by the tab navigation. It is the whole
 * content surface (not an overlay), scoped to one project folder at a time:
 * the folder selector defaults to the session in view, so opening the page
 * never mounts every session the app has ever seen.
 *
 * Within the folder there is search, a Recent / Working / Archived filter, and
 * a single sticky project header. The pointer and keyboard both land on the
 * same row, Enter opens it, Escape returns to the transcript.
 */
export default function SessionsPage({
  sessions,
  projects,
  activeId,
  initialCwd = null,
  runningIds,
  pinnedIds,
  archivedIds,
  runIndicator = 'S1',
  sidebarRunColor = 'yellow',
  onOpen,
  onCompose,
  onAddProject,
  onClose,
  onRename,
  onPin,
  onArchive,
  onRestore
}: Props): JSX.Element {
  const [filter, setFilter] = useState<Filter>('recent')
  const [query, setQuery] = useState('')
  const [folder, setFolder] = useState(initialCwd ?? '')
  const [cursor, setCursor] = useState(0)
  const [renderLimit, setRenderLimit] = useState(ROW_STEP)
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const knownProjects = useMemo(() => {
    const result = [...projects]
    const seen = new Set(result.map((project) => project.cwd))
    for (const session of sessions) {
      if (seen.has(session.cwd)) continue
      seen.add(session.cwd)
      result.push({ cwd: session.cwd, name: baseName(session.cwd) })
    }
    return result
  }, [projects, sessions])

  // Exactly one folder is always selected: the user's choice while it still
  // exists, otherwise the active/Home folder, otherwise the first project.
  const selectedCwd = useMemo(() => {
    if (folder && knownProjects.some((project) => project.cwd === folder)) return folder
    return knownProjects[0]?.cwd ?? null
  }, [folder, knownProjects])

  const selectedProject = useMemo(
    () => knownProjects.find((project) => project.cwd === selectedCwd) ?? null,
    [knownProjects, selectedCwd]
  )

  // Scope before filtering or sorting: this is the whole point of the folder
  // selector — a thousand sessions elsewhere never reach the row renderer.
  const folderSessions = useMemo(
    () => (selectedCwd ? sessions.filter((session) => session.cwd === selectedCwd) : []),
    [sessions, selectedCwd]
  )

  const counts = useMemo(() => {
    let recent = 0
    let working = 0
    let archived = 0
    for (const session of folderSessions) {
      if (archivedIds.has(session.id)) {
        archived += 1
        continue
      }
      recent += 1
      if (runningIds.has(session.id)) working += 1
    }
    return { recent, working, archived }
  }, [folderSessions, archivedIds, runningIds])

  const filters: ReadonlyArray<SegmentedOption<Filter>> = useMemo(
    () => [
      { value: 'recent', label: 'Recent', count: counts.recent },
      { value: 'working', label: 'Working', count: counts.working },
      { value: 'archived', label: 'Archived', count: counts.archived }
    ],
    [counts]
  )

  const needle = query.trim().toLowerCase()
  const visible = useMemo(() => {
    return folderSessions.filter((session) => {
      const archived = archivedIds.has(session.id)
      if (filter === 'archived' ? !archived : archived) return false
      if (filter === 'working' && !runningIds.has(session.id)) return false
      if (!needle) return true
      return `${session.title ?? ''} ${session.preview ?? ''} ${selectedProject?.name ?? ''} ${session.cwd}`
        .toLowerCase()
        .includes(needle)
    })
  }, [folderSessions, archivedIds, runningIds, filter, needle, selectedProject])

  // Pinned rows lead the folder; everything else is newest first, matching the
  // rail.
  const flat = useMemo(
    () =>
      [...visible].sort((a, b) => {
        const pinA = pinnedIds.has(a.id) ? 1 : 0
        const pinB = pinnedIds.has(b.id) ? 1 : 0
        if (pinA !== pinB) return pinB - pinA
        return a.modified < b.modified ? 1 : -1
      }),
    [visible, pinnedIds]
  )

  // The cursor is clamped rather than reset so a run finishing in the
  // background does not move the row under the keyboard.
  useEffect(() => {
    setCursor((current) => Math.min(current, Math.max(0, flat.length - 1)))
  }, [flat.length])

  // A new folder, filter or query starts from the first row and a short page.
  useEffect(() => {
    setCursor(0)
    setRenderLimit(ROW_STEP)
  }, [selectedCwd, filter, needle])

  useEffect(() => {
    searchRef.current?.focus()
  }, [])

  // Keep the keyboard cursor inside the mounted window: reaching the edge
  // pulls in the next page instead of aiming at a row that is not rendered.
  useEffect(() => {
    if (cursor >= renderLimit) setRenderLimit(cursor + ROW_STEP)
  }, [cursor, renderLimit])

  useEffect(() => {
    const target = flat[cursor]
    if (!target) return
    const element = scrollRef.current?.querySelector<HTMLElement>(`[data-session-id="${CSS.escape(target.id)}"]`)
    element?.scrollIntoView({ block: 'nearest' })
  }, [cursor, flat, renderLimit])

  // Stable row callbacks: the memoised rows keep their identity while only the
  // cursor or a session's state moves.
  const openRow = useCallback((id: string) => onOpen(id), [onOpen])
  const hoverRow = useCallback((index: number) => setCursor(index), [])
  const renameRow = useCallback((id: string, title: string) => onRename(id, title), [onRename])
  const pinRow = useCallback((id: string, pinned: boolean) => onPin(id, pinned), [onPin])
  const archiveRow = useCallback((id: string) => onArchive(id), [onArchive])
  const restoreRow = useCallback((id: string) => onRestore(id), [onRestore])

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (flat.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setCursor((current) => (current + 1) % flat.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setCursor((current) => (current - 1 + flat.length) % flat.length)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setCursor(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setCursor(flat.length - 1)
    } else if (event.key === 'Enter') {
      const session = flat[cursor]
      if (!session) return
      event.preventDefault()
      onOpen(session.id)
    }
  }

  const emptyCopy = !selectedCwd
    ? 'Add a project folder to see its sessions.'
    : filter === 'working'
      ? 'Nothing is running in this folder.'
      : filter === 'archived'
        ? 'No archived sessions in this folder.'
        : needle
          ? 'No sessions match that search.'
          : 'No sessions in this folder yet.'

  const runColor = runIndicatorColorValue(sidebarRunColor)

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden" onKeyDown={onKeyDown}>
      <header className="shrink-0 px-6 pb-3 pt-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="m-0 text-ui-xl font-semibold tracking-tight text-foreground">Sessions</h1>
              <p className="mt-0.5 text-ui-xs leading-relaxed text-foreground-subtle">
                {counts.recent} active · {counts.working} working · {counts.archived} archived
                {selectedProject ? ` in ${selectedProject.name}` : ''}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectedCwd && onCompose(selectedCwd)}
                disabled={!selectedCwd}
                className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-ui-sm font-medium text-foreground outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-[var(--disabled-opacity)]"
                title="Start a new session in this folder"
              >
                <CirclePlus size={15} />
                <span>New session</span>
              </button>
              <button
                type="button"
                onClick={onAddProject}
                className="grid size-7 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Add folder"
                title="Add folder"
              >
                <FolderAdd size={15} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="grid size-7 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Close sessions"
                title="Close sessions"
              >
                <Cancel01 size={15} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedCwd ?? undefined}
              onValueChange={(value) => {
                if (value) setFolder(value)
              }}
            >
              <SelectTrigger
                size="sm"
                aria-label="Folder"
                className="h-8 w-48 shrink-0 rounded-md text-ui-sm"
              >
                {selectedProject ? (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <ProjectAvatar cwd={selectedProject.cwd} size={14} />
                    <span className="truncate">{selectedProject.name}</span>
                  </span>
                ) : (
                  <span className="truncate text-muted-foreground">Select folder</span>
                )}
              </SelectTrigger>
              <SelectPopup className="w-64">
                {knownProjects.map((project) => (
                  <SelectItem key={project.cwd} value={project.cwd} label={project.name}>
                    <span className="flex min-w-0 items-center gap-2">
                      <ProjectAvatar cwd={project.cwd} size={14} />
                      <span className="truncate">{project.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>

            <div className="group relative flex h-8 min-w-0 flex-1 items-center rounded-md bg-hover/60 pl-2.5 shadow-[0_0_0_0.5px_var(--border)] transition-colors focus-within:bg-hover focus-within:shadow-[0_0_0_1px_var(--ring)]">
              <Search01
                size={13}
                strokeWidth={1.6}
                className="pointer-events-none shrink-0 text-foreground-subtlest transition-colors group-focus-within:text-foreground"
                aria-hidden
              />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search this folder…"
                aria-label="Search sessions in this folder"
                autoComplete="off"
                spellCheck={false}
                className="h-8 min-w-0 flex-1 bg-transparent px-2 text-ui-sm text-foreground outline-none placeholder:text-foreground-subtlest"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    searchRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="mr-1 grid size-5 place-items-center rounded text-foreground-subtlest outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Cancel01 size={11} strokeWidth={1.8} />
                </button>
              ) : (
                <span className="mr-2 hidden shrink-0 items-center gap-1 sm:flex">
                  <kbd className="rounded border border-border/70 bg-background px-1 font-mono text-ui-2xs leading-4 text-foreground-subtlest">
                    ↑↓
                  </kbd>
                  <kbd className="rounded border border-border/70 bg-background px-1 font-mono text-ui-2xs leading-4 text-foreground-subtlest">
                    ⏎
                  </kbd>
                </span>
              )}
            </div>
            <SegmentedControl<Filter> value={filter} options={filters} onChange={setFilter} label="Session filter" />
          </div>
        </div>
      </header>

      <div ref={scrollRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col px-6 pb-12">
          {flat.length === 0 ? (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/70 px-6 py-12 text-center">
              <Message01
                size={22}
                strokeWidth={1.5}
                className="text-foreground-subtlest"
                aria-hidden
              />
              <p className="m-0 text-ui-base font-medium text-foreground">{emptyCopy}</p>
              {!selectedCwd ? (
                <button
                  type="button"
                  onClick={onAddProject}
                  className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-ui-sm font-medium text-foreground transition-colors hover:bg-hover"
                >
                  <FolderAdd size={15} strokeWidth={1.8} />
                  Add a folder
                </button>
              ) : filter === 'recent' && !needle ? (
                <button
                  type="button"
                  onClick={() => onCompose(selectedCwd)}
                  className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-ui-sm font-medium text-foreground transition-colors hover:bg-hover"
                >
                  <CirclePlus size={15} />
                  Start a session
                </button>
              ) : null}
            </div>
          ) : (
            <section className="flex flex-col gap-px pb-4" aria-label={selectedProject?.name ?? 'Sessions'}>
              <div className="sticky top-0 z-10 -mx-2 flex h-8 items-center gap-2 bg-background px-2 text-ui-sm text-foreground-subtle">
                {selectedProject && (
                  <ProjectAvatar cwd={selectedProject.cwd} name={selectedProject.name} size={14} />
                )}
                <span className="min-w-0 truncate font-medium">
                  <Highlight text={selectedProject?.name ?? ''} query={query} />
                </span>
                <span className="shrink-0 rounded-full bg-hover px-1.5 font-mono text-ui-2xs tabular-nums text-foreground-subtlest">
                  {flat.length}
                </span>
                <span className="h-px min-w-0 flex-1 bg-border/50" />
                <span className="shrink-0 font-mono text-ui-2xs text-foreground-subtlest">
                  {relTime(flat[0].modified)}
                </span>
              </div>

              {flat.slice(0, renderLimit).map((session, index) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  index={index}
                  projectName={selectedProject?.name ?? ''}
                  query={query}
                  active={session.id === activeId}
                  focused={flat[cursor]?.id === session.id}
                  running={runningIds.has(session.id)}
                  pinned={pinnedIds.has(session.id)}
                  archived={archivedIds.has(session.id)}
                  runIndicator={runIndicator}
                  runIndicatorColor={runColor}
                  onOpen={openRow}
                  onHover={hoverRow}
                  onRename={renameRow}
                  onPin={pinRow}
                  onArchive={archiveRow}
                  onRestore={restoreRow}
                />
              ))}

              {flat.length > renderLimit && (
                <button
                  type="button"
                  onClick={() => setRenderLimit((limit) => limit + ROW_STEP)}
                  className="mx-auto mt-2 flex h-7 items-center rounded-md border border-border bg-background px-2.5 text-ui-sm font-medium text-foreground outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Show {Math.min(ROW_STEP, flat.length - renderLimit)} more
                </button>
              )}
            </section>
          )}

          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-ui-2xs text-foreground-subtlest">
            <span>
              <kbd className="rounded border border-border/60 bg-background px-1 font-mono leading-4">↑↓</kbd>{' '}
              move
            </span>
            <span>
              <kbd className="rounded border border-border/60 bg-background px-1 font-mono leading-4">⏎</kbd>{' '}
              open
            </span>
            <span>
              <kbd className="rounded border border-border/60 bg-background px-1 font-mono leading-4">esc</kbd>{' '}
              close
            </span>
            <span className="text-foreground-subtlest/80">{formatCombo('mod+n')} new session</span>
          </p>
        </div>
      </div>
    </div>
  )
}
