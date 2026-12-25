import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Message01Icon } from '@hugeicons/core-free-icons'
import {
  Archive01,
  ArchiveRestore,
  ChevronDown,
  ChevronRight,
  Edit01,
  Folder01,
  Folder02,
  FolderAdd,
  GitBranch01,
  LayoutAlignLeft,
  Message01,
  Pin02,
  CirclePlus,
  Search01,
  Settings01,
  Tick01
} from './ui/icons'
import type { GitBranch, SessionMeta } from '../../../shared/protocol'
import { BLOOM_FAST, EASE_IN, EASE_OUT, bloomDown } from '../motion'
import { cn, relTime } from '../util'
import { runIndicatorColorValue, type RunIndicatorStyle, type SidebarRunColor, type SidebarVariant } from '../preferences'
import RunIndicator from './RunIndicator'
import ProjectAvatar from './ProjectAvatar'
import { formatCombo } from '../shortcuts'
import { Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger } from './ui/tooltip'
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuSection,
  ContextMenuTrigger
} from './ui/context-menu-custom'

interface Props {
  sessions: SessionMeta[]
  projects: { cwd: string; name: string }[]
  activeId: string | null
  /** Sessions currently streaming a turn (background runs included). */
  runningIds: Set<string>
  onOpen(id: string): void
  onCompose(cwd: string): void
  onAddProject(): void
  onHome(): void
  collapsed: boolean
  onToggle(): void
  settingsOpen: boolean
  onSettings(): void
  onHelp?(): void
  appName?: string
  archivedSessionIds: Set<string>
  onRename(id: string, currentTitle: string): void
  onArchive(id: string): void
  onRestore(id: string): void
  pinnedSessionIds?: Set<string>
  onPin?(id: string, pinned: boolean): void
  /** Sidebar presentation: the flat inbox list, or projects grouped with expandable sections. */
  sidebarVariant?: SidebarVariant
  runIndicator?: RunIndicatorStyle
  sidebarRunColor?: SidebarRunColor
}

const ARCHIVED_INITIAL = 8
const ARCHIVED_PAGE = 25

function label(session: SessionMeta): string {
  return session.title || session.preview || `${session.messageCount} messages`
}

function Sidebar({
  sessions,
  projects,
  activeId,
  runningIds,
  onOpen,
  onCompose,
  onAddProject,
  onHome,
  collapsed,
  onToggle,
  settingsOpen,
  onSettings,
  onHelp,
  appName,
  archivedSessionIds,
  onRename,
  onArchive,
  onRestore,
  pinnedSessionIds,
  onPin,
  sidebarVariant = 'inbox',
  runIndicator = 'S1',
  sidebarRunColor = 'yellow'
}: Props): JSX.Element {
  const isGrouped = sidebarVariant === 'grouped'
  const [selectedCwd, setSelectedCwd] = useState<string | null>(null)
  const [projectMenuOpen, setProjectMenuOpen] = useState(false)
  const [projectQuery, setProjectQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [archivedOpen, setArchivedOpen] = useState(false)
  const [archivedShown, setArchivedShown] = useState(ARCHIVED_INITIAL)
  const [branchByCwd, setBranchByCwd] = useState<Record<string, string | null>>({})
  const [settling, setSettling] = useState(false)
  // Grouped variant: per-project section open state, overriding the
  // follow-the-active-project default once the user toggles a section.
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const [hoveredProjectAction, setHoveredProjectAction] = useState<string | null>(null)
  const [focusedProjectAction, setFocusedProjectAction] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [showTopFade, setShowTopFade] = useState(false)
  const [showBottomFade, setShowBottomFade] = useState(false)
  const projectButtonRef = useRef<HTMLButtonElement>(null)
  const projectMenuRef = useRef<HTMLDivElement>(null)
  const branchRequests = useRef(new Set<string>())
  const firstRender = useRef(true)
  const innerRef = useRef<HTMLDivElement>(null)

  // Keep the fixed-width panel out of the tab order and pointer events while
  // the outer rail is collapsed. The panel stays mounted so its fade/slide can
  // run instead of unmounting the instant the toggle is pressed.
  useEffect(() => {
    innerRef.current?.toggleAttribute('inert', collapsed)
  }, [collapsed])

  // Suppress row hover fills while the rail animates; the fixed-width inner
  // panel keeps row geometry stable throughout the width tween.
  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    setProjectMenuOpen(false)
    setSettling(true)
    const timer = window.setTimeout(() => setSettling(false), 300)
    return () => window.clearTimeout(timer)
  }, [collapsed])

  // Explicit projects first, then any session cwd not already covered.
  const knownProjects = useMemo(() => {
    const result = [...projects]
    const seen = new Set(result.map((project) => project.cwd))
    for (const session of sessions) {
      if (seen.has(session.cwd)) continue
      seen.add(session.cwd)
      const parts = session.cwd.replace(/[\\/]+$/, '').split(/[\\/]/)
      result.push({ cwd: session.cwd, name: parts.at(-1) || session.cwd })
    }
    return result
  }, [projects, sessions])

  // Branch per project folder, resolved once per cwd. `branchRequests` dedupes
  // in-flight calls so a re-render mid-request cannot fire a second one.
  // Results are applied unconditionally whenever they land: the cache is
  // keyed by cwd, so a completed lookup stays valid even if `knownProjects`
  // changed while the request was in flight — cancelling it here would leave
  // the row blank with no effect rerun left to refill it.
  useEffect(() => {
    for (const { cwd } of knownProjects) {
      if (branchByCwd[cwd] !== undefined || branchRequests.current.has(cwd)) continue
      branchRequests.current.add(cwd)
      void window.myagent.git
        .branches(cwd)
        .then((result) => {
          const current = result.ok
            ? result.result.find((branch: GitBranch) => branch.current)?.name ?? null
            : null
          setBranchByCwd((previous) => ({ ...previous, [cwd]: current }))
        })
        .catch(() => {
          setBranchByCwd((previous) => ({ ...previous, [cwd]: null }))
        })
        .finally(() => {
          branchRequests.current.delete(cwd)
        })
    }
  }, [knownProjects, branchByCwd])

  // Source Control mutations (checkout above all) can move the current
  // branch; drop that cwd's cache entry so the lookup effect refetches it.
  useEffect(() => {
    const onGitMutated = (event: Event): void => {
      const detail = (event as CustomEvent<{ cwd?: string }>).detail
      const cwd = detail?.cwd
      if (!cwd) return
      setBranchByCwd((previous) => {
        if (!(cwd in previous)) return previous
        const next = { ...previous }
        delete next[cwd]
        return next
      })
    }
    window.addEventListener('myagent:git-mutated', onGitMutated)
    return () => window.removeEventListener('myagent:git-mutated', onGitMutated)
  }, [])

  useEffect(() => {
    if (!projectMenuOpen) return
    const dismiss = (): void => setProjectMenuOpen(false)
    const onDown = (event: MouseEvent): void => {
      const target = event.target as Node
      if (projectMenuRef.current?.contains(target) || projectButtonRef.current?.contains(target)) {
        return
      }
      dismiss()
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') dismiss()
    }
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('blur', dismiss)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('mousedown', onDown, true)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', dismiss)
      window.removeEventListener('resize', dismiss)
    }
  }, [projectMenuOpen])

  // A removed project must not leave the list filtered to nothing.
  useEffect(() => {
    if (selectedCwd && !knownProjects.some((project) => project.cwd === selectedCwd)) {
      setSelectedCwd(null)
    }
  }, [knownProjects, selectedCwd])

  /** The right-click actions for one session, shared by every row variant. */
  const sessionMenu = (session: SessionMeta): JSX.Element => {
    const archived = archivedSessionIds.has(session.id)
    return (
      <ContextMenu
        aria-label="Session actions"
        onAction={(key) => {
          if (key === 'rename') onRename(session.id, session.title || session.preview || '')
          else if (key === 'pin') onPin?.(session.id, !isPinned(session.id))
          else if (key === 'archive') onArchive(session.id)
          else if (key === 'restore') onRestore(session.id)
        }}
      >
        <ContextMenuSection title={`session · ${session.id.slice(0, 8)}`}>
          <ContextMenuItem id="rename" icon={Edit01}>
            Rename
          </ContextMenuItem>
          {onPin && !archived && (
            <ContextMenuItem id="pin" icon={Pin02}>
              {isPinned(session.id) ? 'Unpin' : 'Pin'}
            </ContextMenuItem>
          )}
          <ContextMenuItem
            id={archived ? 'restore' : 'archive'}
            icon={archived ? ArchiveRestore : Archive01}
          >
            {archived ? 'Restore' : 'Archive'}
          </ContextMenuItem>
        </ContextMenuSection>
      </ContextMenu>
    )
  }

  const currentProject = knownProjects.find((project) => project.cwd === selectedCwd)
  // "New session" is only a project-targeted compose when the sidebar filter
  // names a folder. Unfiltered, it must not silently retarget the Home
  // composer to the first known project — going Home preserves whatever the
  // user already picked there.
  const newSessionAction = (): void => {
    if (selectedCwd) onCompose(selectedCwd)
    else if (knownProjects.length > 0) onHome()
    else onAddProject()
  }

  // Session search spans every project, so an active query overrides the
  // project filter instead of silently narrowing it.
  const query = searchQuery.trim().toLowerCase()
  const searching = query.length > 0
  const matchesSearch = (session: SessionMeta): boolean => {
    if (!searching) return true
    const project = knownProjects.find((item) => item.cwd === session.cwd)
    return `${session.title ?? ''} ${session.preview ?? ''} ${project?.name ?? ''}`.toLowerCase().includes(query)
  }

  const toggleSearch = (): void => {
    if (searchOpen) {
      setSearchOpen(false)
      setSearchQuery('')
    } else {
      setSearchOpen(true)
    }
  }

  useEffect(() => {
    if (searchOpen && !collapsed) searchInputRef.current?.focus()
  }, [searchOpen, collapsed])

  // Live runs, ACROSS every project. This list deliberately ignores
  // `selectedCwd`: a run you started in another folder is exactly the thing the
  // project filter would otherwise hide from you, so urgency outranks scope.
  const isPinned = (id: string): boolean => pinnedSessionIds?.has(id) ?? false

  // Pinned rows lead the list. Like running rows they ignore the project
  // filter, so a pin is never hidden by narrowing scope.
  const pinnedSessions = useMemo(
    () => sessions.filter((session) => pinnedSessionIds?.has(session.id) && !archivedSessionIds.has(session.id) && matchesSearch(session)),
    [sessions, pinnedSessionIds, archivedSessionIds, query, knownProjects]
  )

  const runningSessions = useMemo(
    () =>
      sessions.filter(
        (session) =>
          runningIds.has(session.id) &&
          !pinnedSessionIds?.has(session.id) &&
          !archivedSessionIds.has(session.id) &&
          matchesSearch(session)
      ),
    [sessions, runningIds, pinnedSessionIds, archivedSessionIds, query, knownProjects]
  )

  // Running rows are pinned above the header, so they must not also appear
  // here — one row per session, never two.
  const visibleSessions = useMemo(
    () =>
      sessions.filter(
        (session) =>
          !archivedSessionIds.has(session.id) &&
          !runningIds.has(session.id) &&
          !pinnedSessionIds?.has(session.id) &&
          (searching || !selectedCwd || session.cwd === selectedCwd) &&
          matchesSearch(session)
      ),
    [sessions, archivedSessionIds, runningIds, pinnedSessionIds, selectedCwd, query, knownProjects]
  )

  const archived = useMemo(
    () =>
      sessions.filter(
        (session) =>
          archivedSessionIds.has(session.id) &&
          (searching || !selectedCwd || session.cwd === selectedCwd) &&
          matchesSearch(session)
      ),
    [sessions, archivedSessionIds, selectedCwd, query, knownProjects]
  )

  const filteredProjects = useMemo(() => {
    const query = projectQuery.trim().toLowerCase()
    if (!query) return knownProjects
    return knownProjects.filter(
      (project) =>
        project.name.toLowerCase().includes(query) || project.cwd.toLowerCase().includes(query)
    )
  }, [knownProjects, projectQuery])

  // Grouped variant: every project folder in one place, sorted by latest
  // activity. Deliberately ignores `selectedCwd` — the inbox filter does not
  // apply here.
  const grouped = useMemo(() => {
    const byCwd = new Map<string, SessionMeta[]>()
    for (const session of sessions) {
      if (archivedSessionIds.has(session.id) || !matchesSearch(session)) continue
      const list = byCwd.get(session.cwd)
      if (list) list.push(session)
      else byCwd.set(session.cwd, [session])
    }
    const out = knownProjects.filter((project) => !searching || byCwd.has(project.cwd)).map((project) => ({
      cwd: project.cwd,
      name: project.name,
      sessions: byCwd.get(project.cwd) ?? [],
      latest: byCwd.get(project.cwd)?.[0]?.modified ?? ''
    }))
    out.sort((a, b) => {
      if (!a.latest && !b.latest) return 0
      if (!a.latest) return -1
      if (!b.latest) return 1
      return a.latest < b.latest ? 1 : -1
    })
    return out
  }, [sessions, archivedSessionIds, knownProjects, query])

  const activeCwd = useMemo(
    () => sessions.find((session) => session.id === activeId)?.cwd ?? null,
    [sessions, activeId]
  )

  // A section stays open while its project is active until the user overrides
  // it; with nothing active, the first section leads.
  const isGroupOpen = (cwd: string, index: number): boolean => {
    if (searching) return true
    if (cwd in toggled) return toggled[cwd]
    if (activeCwd) return cwd === activeCwd
    return index === 0
  }

  const handleGroupToggle = (index: number, nextOpen: boolean): void => {
    const cwd = grouped[index]?.cwd
    if (!cwd) return
    setToggled((previous) => ({ ...previous, [cwd]: nextOpen }))
  }

  // Comet edge_fade: 32px band, gated by scroll position (scrolled>1 && not at bottom)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = (): void => {
      const top = el.scrollTop > 1
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1
      setShowTopFade(top)
      setShowBottomFade(bottom)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [visibleSessions, archived, collapsed, runningSessions])

  /** Dense single-line session row: title. The project name is revealed on
      hover at the right edge (truncated) so the row stays one line; the age
      lives in the session menu instead. Branch stays in the tooltip so the row
      does not turn into a metadata stack. */
  const sessionRow = (session: SessionMeta, muted = false): JSX.Element => {
    const running = runningIds.has(session.id)
    const project = knownProjects.find((item) => item.cwd === session.cwd)
    const branch = branchByCwd[session.cwd]
    const active = session.id === activeId
    const detail = [label(session), project?.name, branch].filter(Boolean).join(' · ')
    return (
      <ContextMenuTrigger key={session.id} onOpenChange={(open) => open && setProjectMenuOpen(false)}>
        {({ isOpen: held }) => (
          <>
            <motion.button
              initial={false}
              exit={{ opacity: 0 }}
              transition={BLOOM_FAST}
              className={cn(
                'session-item group relative flex w-full min-h-8 items-center gap-2 rounded-lg px-2 py-1 text-left outline-none',
                'transition-[background-color] duration-[var(--duration-instant)]',
                'focus-visible:ring-2 focus-visible:ring-ring',
                active && 'active',
                held && !active && 'bg-hover',
                muted && 'opacity-70 hover:opacity-100'
              )}
              onClick={() => onOpen(session.id)}
              title={detail}
              aria-current={active ? 'true' : undefined}
            >
            <span className="pointer-events-none grid size-4 shrink-0 place-items-center" aria-hidden>
              {running ? (
                <RunIndicator variant={runIndicator} color={runIndicatorColorValue(sidebarRunColor)} />
              ) : (
                isPinned(session.id) ? (
                  <Pin02 size={14} strokeWidth={1.6} className={active ? 'text-foreground' : 'text-foreground-subtle'} />
                ) : project ? (
                  // Every folder has a stable colour and letter, so a flat
                  // cross-project list still says which project a row belongs
                  // to without spending a second text line on it.
                  <ProjectAvatar cwd={session.cwd} name={project.name} size={16} />
                ) : (
                  <HugeiconsIcon
                    icon={Message01Icon}
                    size={13}
                    strokeWidth={1.5}
                    className={active ? 'text-foreground' : 'text-foreground-subtlest'}
                  />
                )
              )}
            </span>
            {/* 13px is one step above the ui-xs token the row sits on;
                design:allow — the session title reads as content, not chrome,
                so it keeps a fixed size instead of following the ui scale. */}
            <span
              className={cn(
                'session-title min-w-0 flex-1 truncate text-ui-sm leading-[17px]',
                active ? 'font-medium text-foreground' : 'text-foreground/85'
              )}
            >
              {label(session)}
            </span>
            {/* One metadata slot on the right: the live state when there is one,
                otherwise when the session last moved. Fixed, never reflowing the
                title on hover. */}
            {running ? (
              <span className="shrink-0 text-ui-xs leading-[15px] font-medium text-[color:var(--busy)]">
                Working
              </span>
            ) : (
              <span className={cn('shrink-0 text-ui-xs leading-[15px] tabular-nums', active ? 'text-foreground-subtle' : 'text-foreground-subtlest')}>
                {relTime(session.modified)}
              </span>
            )}
            </motion.button>
            {sessionMenu(session)}
          </>
        )}
      </ContextMenuTrigger>
    )
  }

  /** Compact rectangle session row for the grouped variant (ported from
      the original grouped sidebar): single-line title + timestamp inside a
      left-border indent. Keeps a small status dot so live runs stay visible
      without the inbox row's 3-line bulk. */
  const groupedSessionRow = (session: SessionMeta): JSX.Element => {
    const running = runningIds.has(session.id)
    const active = session.id === activeId
    return (
      <ContextMenuTrigger key={session.id} onOpenChange={(open) => open && setProjectMenuOpen(false)}>
        {({ isOpen: held }) => (
          <>
          <button
            className={cn(
              'session-item flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left outline-none transition-colors',
              'focus-visible:ring-2 focus-visible:ring-ring',
              active && 'active',
              held && 'bg-hover'
            )}
            onClick={() => onOpen(session.id)}
            title={label(session)}
          >
            <span className="pointer-events-none grid size-4 shrink-0 place-items-center" aria-hidden>
              {running ? (
                <RunIndicator variant={runIndicator} color={runIndicatorColorValue(sidebarRunColor)} />
              ) : isPinned(session.id) ? (
                <Pin02 size={13} strokeWidth={1.6} className={active ? 'text-foreground' : 'text-foreground-subtle'} />
              ) : (
                <span className="size-1.5 rounded-full bg-muted-foreground/40" />
              )}
            </span>
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-ui-sm',
                active ? 'font-medium text-foreground' : 'text-muted-foreground'
              )}
            >
              {label(session)}
            </span>
            <span className="shrink-0 text-ui-xs leading-[15px] tabular-nums text-foreground-subtlest">
              {relTime(session.modified)}
            </span>
          </button>
          {sessionMenu(session)}
          </>
        )}
      </ContextMenuTrigger>
    )
  }

  // Top-strip button with a right-side tooltip (coss/ui/tooltip).
  const stripButton = (
    key: string,
    icon: JSX.Element,
    title: string,
    onClick: () => void,
    selected = false
  ): JSX.Element => (
    <Tooltip key={key}>
      <TooltipTrigger
        render={
          <button
            className={cn(
              'sidebar-icon-btn grid size-7 shrink-0 place-items-center rounded-[10px] outline-none transition-colors',
              'focus-visible:ring-2 focus-visible:ring-ring',
              selected ? 'bg-selected text-foreground' : 'text-muted-foreground hover:bg-hover hover:text-foreground'
            )}
            aria-label={title}
            onClick={onClick}
          >
            {icon}
          </button>
        }
      />
      <TooltipPopup side="right" sideOffset={8} className="max-w-[220px] truncate">
        {title}
      </TooltipPopup>
    </Tooltip>
  )

  return (
    <TooltipProvider>
      <aside
        data-collapsed={collapsed ? 'true' : 'false'}
        aria-hidden={collapsed || undefined}
        className="app-sidebar flex shrink-0 flex-col overflow-hidden"
      >
        <div ref={innerRef} className="sidebar-inner flex h-full w-[248px] shrink-0 flex-col">
        <div className="drag-region sidebar-header flex h-[52px] shrink-0 items-center justify-between gap-2 pl-4 pr-2.5">
            <div className="no-drag flex min-w-0 flex-1 items-center gap-1" onDoubleClick={(event) => event.stopPropagation()}>
              <AnimatePresence initial={false} mode="popLayout">
                {searchOpen ? (
                  <motion.div
                    key="session-search"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12, ease: 'easeOut' }}
                    className="sidebar-search flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg px-2"
                  >
                    <Search01 size={14} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
                    <input
                      ref={searchInputRef}
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') toggleSearch()
                      }}
                      placeholder="Search sessions…"
                      aria-label="Search sessions"
                      className="h-8 min-w-0 flex-1 bg-transparent text-ui-sm text-foreground outline-none placeholder:text-foreground-subtlest"
                    />
                  </motion.div>
                ) : (
                  <motion.span
                    key="wordmark"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12, ease: 'easeOut' }}
                    className="wordmark min-w-0 truncate select-none text-foreground"
                    title={appName ?? 'myagent'}
                  >
                    {appName ?? 'myagent'}
                  </motion.span>
                )}
              </AnimatePresence>
              <div className="ml-auto flex shrink-0 items-center gap-0.5">
                {stripButton('search', <Search01 size={15} strokeWidth={1.8} />, 'Search sessions', toggleSearch, searchOpen)}
                {stripButton('collapse', <LayoutAlignLeft size={16} strokeWidth={1.8} />, 'Collapse sidebar', onToggle)}
              </div>
            </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-2">
          {/* Header. Expanded it is the new-session action; the whole inner
              panel fades away when the rail collapses. */}
            <div className={cn('flex shrink-0 items-center gap-1', isGrouped ? 'h-[52px]' : 'pb-0.5')}>
              {isGrouped ? (
                <button
                  className={cn(
                    'nav-item flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] px-2.5 text-left text-ui-caption font-medium text-foreground outline-none',
                    'focus-visible:ring-2 focus-visible:ring-ring',
                    !settling && 'transition-colors'
                  )}
                  title={knownProjects.length > 0 ? 'New session' : 'Add a project first'}
                  onClick={() => {
                    if (knownProjects.length > 0) onHome()
                    else onAddProject()
                  }}
                >
                  <CirclePlus size={17} />
                  <span className="min-w-0 flex-1 truncate text-foreground">New session</span>
                </button>
              ) : (
                <div className="flex h-9 w-full items-center justify-between gap-2">
                  <button
                    className={cn(
                      'nav-item flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] px-2.5 text-left outline-none',
                      'focus-visible:ring-2 focus-visible:ring-ring',
                      !settling && 'transition-colors'
                    )}
                    title={knownProjects.length > 0 ? 'New session' : 'Add a project'}
                    onClick={newSessionAction}
                  >
                    <CirclePlus size={17} />
                    <span className="min-w-0 flex-1 truncate text-ui-caption font-medium text-foreground">
                      {knownProjects.length > 0 ? 'New session' : 'Add project'}
                    </span>
                    {knownProjects.length > 0 && (
                      <span className="shrink-0 pr-0.5 text-ui-xs text-foreground-subtlest">{formatCombo('mod+n')}</span>
                    )}
                  </button>
                </div>
              )}
            </div>

          {!isGrouped && (
            <div className="shrink-0 px-2 pb-1 pt-1">
              <div className="flex items-center gap-2">
            <button
              ref={projectButtonRef}
              className={cn(
                'sidebar-project flex h-7 max-w-full self-start items-center gap-1.5 rounded-lg px-2 text-left outline-none',
                'focus-visible:ring-2 focus-visible:ring-ring',
                !settling && 'transition-colors',
                projectMenuOpen ? 'bg-selected' : !settling && 'hover:bg-hover'
              )}
              title="Switch project"
              aria-haspopup="listbox"
              aria-expanded={projectMenuOpen}
              onClick={() => {
                setProjectQuery('')
                setProjectMenuOpen((value) => !value)
              }}
            >
              <span className="min-w-0 truncate text-ui-sm text-foreground-subtle">
                {currentProject?.name ?? 'All projects'}
              </span>
              <ChevronDown
                size={12}
                className={cn(
                  'shrink-0 text-foreground-subtlest transition-transform duration-200',
                  projectMenuOpen && 'rotate-180'
                )}
              />
            </button>
                <span className="ml-auto shrink-0 rounded-full bg-[var(--glass-pill)] px-1.5 py-px text-ui-xs tabular-nums text-muted-foreground">
                  {visibleSessions.length + runningSessions.length + pinnedSessions.length}
                </span>
              </div>
            </div>
          )}

          {!isGrouped && (
            <div className="sidebar-section-title shrink-0 px-2.5 pb-1.5 pt-2 text-ui-sm font-medium text-foreground-subtle">
              Sessions
            </div>
          )}

          {!isGrouped && pinnedSessions.length > 0 && (
            <div className="w-full shrink-0 space-y-px pb-1">
              <AnimatePresence initial={false}>{pinnedSessions.map((session) => sessionRow(session))}</AnimatePresence>
            </div>
          )}

          {/* Running sessions sit right under the header so a run in another
              folder stays visible. No header and no container of its own: the
              rows are identical to every other row, they just come first, and
              the group collapses away entirely when the last run finishes. */}
          <AnimatePresence initial={false}>
            {!isGrouped && runningSessions.length > 0 && (
              <motion.div
                key="running-sessions"
                className="w-full shrink-0 space-y-px overflow-hidden pb-1.5 pt-0.5"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <div className="no-scrollbar max-h-[280px] overflow-y-auto">
                  <AnimatePresence initial={false}>
                    {runningSessions.map((session) => sessionRow(session))}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* The project picker stays fixed. Only the session/archive canvas
              below it scrolls, so changing the list never moves the picker or
              the running-session rows. Comet edge_fade: 28px mask gated by scroll. */}
          <div
            ref={scrollRef}
            className={cn(
              'no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden',
              showTopFade && showBottomFade && 'sidebar-fade',
              showTopFade && !showBottomFade && 'sidebar-fade-top',
              !showTopFade && showBottomFade && 'sidebar-fade-bottom'
            )}
          >
            {/* Everything below the header is expanded-only, under one fade that
                clears before the width animates. The inner panel is pinned to
                the rail's full width, so rows never re-wrap mid-tween. */}
              <motion.div
                key="expanded"
                className="w-full shrink-0 pb-2"
                initial={{ opacity: 0 }}
                animate={{
                  opacity: 1,
                  transition: { duration: 0.16, delay: 0.02, ease: 'easeOut' }
                }}
                exit={{ opacity: 0, transition: { duration: 0.08, ease: 'easeIn' } }}
              >
                {isGrouped ? (
                  <>
                    <div className="flex items-center justify-between px-2 py-2">
                      <span className="text-ui-sm font-medium text-muted-foreground">
                        Projects
                      </span>
                      <button
                        className="grid size-6 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-hover hover:text-foreground active:bg-selected focus-visible:ring-2 focus-visible:ring-ring"
                        title="Add project…"
                        aria-label="Add project…"
                        onClick={onAddProject}
                      >
                        <FolderAdd size={14} strokeWidth={1.8} />
                      </button>
                    </div>

                    {grouped.map((project, index) => {
                      const open = isGroupOpen(project.cwd, index)
                      const showProjectAction =
                        hoveredProjectAction === project.cwd || focusedProjectAction === project.cwd
                      return (
                        <motion.div
                          key={project.cwd}
                          className="pb-1"
                        >
                          <div
                            className={cn(
                              'group/proj relative flex items-center gap-1 rounded-lg pr-1 transition-colors hover:bg-hover',
                              open && 'bg-hover'
                            )}
                            title={project.cwd}
                            onPointerEnter={() => setHoveredProjectAction(project.cwd)}
                            onPointerLeave={() => setHoveredProjectAction(null)}
                            onFocusCapture={(event) => {
                              if (
                                event.target instanceof HTMLElement &&
                                event.target.matches(':focus-visible')
                              ) {
                                setFocusedProjectAction(project.cwd)
                              }
                            }}
                            onBlurCapture={(event) => {
                              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                                setFocusedProjectAction(null)
                              }
                            }}
                          >
                            <button
                              type="button"
                              className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={() => handleGroupToggle(index, !open)}
                              aria-expanded={open}
                            >
                              <ChevronRight
                                size={13}
                                strokeWidth={1.8}
                                className={cn(
                                  'shrink-0 text-muted-foreground transition-transform',
                                  open && 'rotate-90'
                                )}
                              />
                              {open ? (
                                <Folder02
                                  size={13}
                                  strokeWidth={1.8}
                                  className="shrink-0 text-foreground transition-opacity duration-[var(--duration-instant)]"
                                  style={{ opacity: showProjectAction ? 0 : 1 }}
                                />
                              ) : (
                                <Folder01
                                  size={13}
                                  strokeWidth={1.8}
                                  className="shrink-0 text-muted-foreground transition-opacity duration-[var(--duration-instant)]"
                                  style={{ opacity: showProjectAction ? 0 : 1 }}
                                />
                              )}
                              <span className="min-w-0 flex-1 truncate text-ui-caption font-medium">
                                {project.name}
                              </span>
                              <span className="shrink-0 rounded-full bg-muted px-1.5 py-px font-mono text-ui-xs text-muted-foreground">
                                {project.sessions.length}
                              </span>
                            </button>
                            <button
                              type="button"
                              className={cn(
                                'absolute left-[25.5px] top-1 z-10 grid size-5 place-items-center rounded-md text-muted-foreground transition-opacity duration-[var(--duration-instant)] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                                !showProjectAction && 'pointer-events-none'
                              )}
                              style={{ opacity: showProjectAction ? 1 : 0 }}
                              title={`New session in ${project.name}`}
                              aria-label={`New session in ${project.name}`}
                              onClick={() => onCompose(project.cwd)}
                            >
                              <CirclePlus size={16} className="absolute" />
                            </button>
                          </div>

                          <AnimatePresence initial={false}>
                            {open && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.15, ease: 'easeOut' }}
                                className="overflow-hidden"
                              >
                                {project.sessions.length > 0 ? (
                                  <div className="ml-4 border-l border-border pl-2">
                                    {project.sessions.map((session) => groupedSessionRow(session))}
                                  </div>
                                ) : (
                                  <div className="ml-4 border-l border-border pl-2">
                                    <button
                                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
                                      onClick={() => onCompose(project.cwd)}
                                    >
                                      <CirclePlus size={16} />
                                      <span className="text-ui-sm">Start first session</span>
                                    </button>
                                  </div>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      )
                    })}

                    {grouped.every((project) => project.sessions.length === 0) && (
                      <div className="mt-2 rounded-lg border border-dashed border-border/70 px-3 py-5 text-center">
                        <Message01
                          size={18}
                          strokeWidth={1.6}
                          className="mx-auto mb-2 text-foreground-subtlest"
                        />
                        <p className="text-ui-sm text-foreground-subtlest">
                          {knownProjects.length === 0 ? 'No projects yet' : 'No sessions yet'}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                <div className="space-y-px pt-0.5">
                  <AnimatePresence initial={false}>
                    {visibleSessions.map((session) => sessionRow(session))}
                  </AnimatePresence>
                </div>

                {visibleSessions.length === 0 && runningSessions.length === 0 && pinnedSessions.length === 0 && (
                  <div className="mt-2 rounded-lg border border-dashed border-border/70 px-3 py-5 text-center">
                    <Message01
                      size={18}
                      strokeWidth={1.6}
                      className="mx-auto mb-2 text-foreground-subtlest"
                    />
                    <p className="text-ui-sm text-foreground-subtlest">
                      {searching ? 'No matching sessions' : knownProjects.length === 0 ? 'No projects yet' : 'No sessions here'}
                    </p>
                    <button
                      className="mt-2.5 inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2.5 text-ui-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-hover hover:text-foreground active:bg-selected focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={newSessionAction}
                    >
                      <CirclePlus size={16} />
                      {knownProjects.length > 0 ? 'New session' : 'Add project'}
                    </button>
                  </div>
                )}
                  </>
                )}

                {/* Archived shelf. Lives in the expanded canvas only. */}
                {archived.length > 0 && (
                  <div className="mt-3">
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-foreground-subtlest outline-none transition-colors hover:bg-hover hover:text-foreground active:bg-selected focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => {
                        setArchivedShown(ARCHIVED_INITIAL)
                        setArchivedOpen((value) => !value)
                      }}
                    >
                      <Archive01 size={12} strokeWidth={1.8} className="shrink-0" />
                      <span className="whitespace-nowrap text-ui-sm">
                        {archivedOpen ? 'Archived' : `Archived · ${archived.length}`}
                      </span>
                      <span className="h-px min-w-0 flex-1 bg-border/60" />
                      <ChevronRight
                        size={11}
                        className={cn(
                          'shrink-0 transition-transform duration-200',
                          archivedOpen && 'rotate-90'
                        )}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {archivedOpen && (
                        <motion.div
                          variants={{
                            open: {
                              height: 'auto',
                              opacity: 1,
                              transition: {
                                height: { duration: 0.24, ease: EASE_OUT },
                                opacity: { duration: 0.18, ease: 'easeOut' }
                              }
                            },
                            closed: {
                              height: 0,
                              opacity: 0,
                              transition: {
                                height: { duration: 0.2, ease: EASE_IN },
                                opacity: { duration: 0.14, ease: 'easeIn', delay: 0.04 }
                              }
                            }
                          }}
                          initial="closed"
                          animate="open"
                          exit="closed"
                          className="w-[248px] overflow-hidden"
                        >
                          <motion.div
                            variants={{
                              open: { y: 0, transition: { duration: 0.24, ease: EASE_OUT } },
                              closed: { y: -8, transition: { duration: 0.2, ease: EASE_IN } }
                            }}
                            className="mt-0.5 space-y-px pl-1.5"
                          >
                            {archived.slice(0, archivedShown).map((session) => (
                              <motion.div
                                key={session.id}
                                variants={{
                                  open: { opacity: 1, transition: { duration: 0.18, ease: EASE_OUT } },
                                  closed: { opacity: 0, transition: { duration: 0.1, ease: EASE_IN } }
                                }}
                              >
                                {sessionRow(session, true)}
                              </motion.div>
                            ))}

                            {archived.length > archivedShown && (
                              <motion.button
                                variants={{
                                  open: { opacity: 1, transition: { duration: 0.18, ease: EASE_OUT } },
                                  closed: { opacity: 0, transition: { duration: 0.1, ease: EASE_IN } }
                                }}
                                className="flex h-8 w-full items-center rounded-lg px-2.5 text-left text-ui-sm text-foreground-subtlest outline-none transition-colors hover:bg-hover hover:text-foreground active:bg-selected focus-visible:ring-2 focus-visible:ring-ring"
                                onClick={() => setArchivedShown((value) => value + ARCHIVED_PAGE)}
                              >
                                Show {Math.min(ARCHIVED_PAGE, archived.length - archivedShown)} more
                              </motion.button>
                            )}
                          </motion.div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
          </div>
        </div>

        {/* Footer: settings only; the inner panel fades out when collapsed. */}
          <div className="sidebar-footer flex shrink-0 items-center justify-between gap-2 px-3 py-2.5">
            <button
              className={cn(
                'sidebar-footer-link flex h-8 min-w-0 items-center gap-2 rounded-lg px-1.5 text-left text-ui-sm font-medium outline-none',
                'focus-visible:ring-2 focus-visible:ring-ring',
                settingsOpen ? 'bg-selected text-foreground' : 'text-foreground',
                !settingsOpen && !settling && 'transition-colors'
              )}
              title="Settings"
              aria-label="Settings"
              onClick={onSettings}
            >
              <Settings01 size={15} strokeWidth={1.8} />
              <span className="whitespace-nowrap">Settings</span>
            </button>
            {onHelp && (
              <button
                type="button"
                className="sidebar-footer-pill h-7 shrink-0 rounded-full px-2.5 text-ui-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                title={`Keyboard shortcuts (${formatCombo('mod+/')})`}
                onClick={onHelp}
              >
                Shortcuts
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Project picker. Fixed-positioned so the sidebar's collapse clip cannot
          cut it off. */}
      <AnimatePresence>
        {projectMenuOpen && !collapsed && !isGrouped && (
          <motion.div
            ref={projectMenuRef}
            variants={bloomDown}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={BLOOM_FAST}
            className="glass-menu fixed z-[60] w-[252px] origin-top-left overflow-hidden rounded-2xl border border-popover-border bg-menu p-1.5 shadow-[var(--shadow-pop)]"
            style={{
              left: projectButtonRef.current?.getBoundingClientRect().left ?? 12,
              top: (projectButtonRef.current?.getBoundingClientRect().bottom ?? 80) + 6
            }}
          >
            <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/50 px-2.5">
              <Search01 size={12} strokeWidth={1.8} className="shrink-0 text-foreground-subtlest" />
              <input
                autoFocus
                value={projectQuery}
                onChange={(event) => setProjectQuery(event.target.value)}
                placeholder="Search projects…"
                className="h-7 min-w-0 flex-1 bg-transparent text-ui-sm text-foreground outline-none placeholder:text-foreground-subtlest"
              />
            </div>

            <div className="no-scrollbar mt-1 max-h-[240px] overflow-y-auto">
              <button
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-ui-sm transition-colors hover:bg-hover',
                  selectedCwd === null && 'bg-selected'
                )}
                onClick={() => {
                  setSelectedCwd(null)
                  setProjectMenuOpen(false)
                }}
              >
                <Folder02 size={14} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">All projects</span>
                {selectedCwd === null && <Tick01 size={12} className="shrink-0 text-muted-foreground" />}
              </button>

              {filteredProjects.map((project) => (
                <button
                  key={project.cwd}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-ui-sm transition-colors hover:bg-hover',
                    selectedCwd === project.cwd && 'bg-selected'
                  )}
                  title={project.cwd}
                  onClick={() => {
                    setSelectedCwd(project.cwd)
                    setProjectMenuOpen(false)
                  }}
                >
                  <Folder01 size={14} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{project.name}</span>
                  {selectedCwd === project.cwd && (
                    <Tick01 size={12} className="shrink-0 text-muted-foreground" />
                  )}
                </button>
              ))}

              {filteredProjects.length === 0 && (
                <p className="px-2.5 py-3 text-center text-ui-sm text-muted-foreground">
                  No match
                </p>
              )}
            </div>

            <div className="mt-1 border-t border-border/60 pt-1">
              <button
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-ui-sm text-muted-foreground outline-none transition-colors hover:bg-hover hover:text-foreground active:bg-selected focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  setProjectMenuOpen(false)
                  onAddProject()
                }}
              >
                <FolderAdd size={14} strokeWidth={1.8} className="shrink-0" />
                <span>Add project…</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </TooltipProvider>
  )
}

export default memo(Sidebar)
