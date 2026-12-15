import { memo, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowExpand01Icon } from '@hugeicons/core-free-icons'
import {
  Archive01,
  ArrowShrink01,
  Cpu,
  Edit01,
  FolderTree01,
  GitBranch01,
  HelpCircle,
  MoreHorizontal,
  Robot01,
  Settings01
} from './ui/icons'
import type { ChatState } from '../state'
import { BLOOM_FAST, bloomDown } from '../motion'
import { baseName, cn, relTime } from '../util'
import Slash from './ui/slash'

/**
 * Unified top strip. Owns the window drag region (the TabBar inside it is the
 * drag surface) and gathers every chrome action that used to live in a separate,
 * mostly-empty ChatHeader row: Git, the LLM debug drawer, the session overflow
 * menu, and a profile menu for app-level actions (Settings, Shortcuts).
 *
 * `chat` is null on the Home screen — then only the profile menu renders and the
 * session actions disappear entirely.
 */
interface Props {
  chat: ChatState | null
  title?: string
  /** Last activity of the open session, shown as an age in the session menu. */
  modified?: string
  onCompact(): void
  onRename(): void
  onArchive(): void
  onToggleDebug(): void
  debugOpen: boolean
  onToggleGit(): void
  gitOpen: boolean
  /** Open the project file tree in the right dock. */
  onToggleFiles(): void
  filesOpen: boolean
  /** Open the full-window source-control screen. */
  onOpenGitWindow(): void
  onToggleSubagents(): void
  subagentsOpen: boolean
  /** Background subagents still running in this session. */
  runningSubagents: number
  onSettings(): void
  settingsOpen: boolean
  onHelp(): void
}

function iconButton(active: boolean): string {
  return cn(
    'grid size-7 shrink-0 place-items-center rounded-md outline-none transition-colors duration-[var(--duration-instant)]',
    'focus-visible:ring-2 focus-visible:ring-ring',
    active ? 'bg-selected text-foreground' : 'text-muted-foreground hover:bg-hover hover:text-foreground'
  )
}

/** Small shared avatar so the trigger and menu header read as one identity. */
function Avatar({ size }: { size: number }): JSX.Element {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--brand)_16%,transparent)] font-semibold text-brand"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      M
    </span>
  )
}

function MenuItem({
  icon,
  label,
  onClick,
  disabled,
  title
}: {
  icon: JSX.Element
  label: string
  onClick(): void
  disabled?: boolean
  title?: string
}): JSX.Element {
  return (
    <button
      role="menuitem"
      className="flex h-7 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-ui-sm text-foreground outline-none transition-colors duration-[var(--duration-instant)] hover:bg-hover focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-[var(--disabled-opacity)]"
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

/** Shared bloom-down popover shell used by both menus. */
function Popover({
  anchorRef,
  width,
  children
}: {
  anchorRef: React.RefObject<HTMLDivElement>
  width: number
  children: React.ReactNode
}): JSX.Element {
  return (
    <motion.div
      ref={anchorRef}
      variants={bloomDown}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={BLOOM_FAST}
      role="menu"
      className="absolute right-0 top-8 z-50 origin-top-right overflow-hidden rounded-lg border border-popover-border bg-menu p-1 shadow-[var(--shadow-pop)]"
      style={{ width }}
    >
      {children}
    </motion.div>
  )
}

function TopBar(props: Props): JSX.Element {
  const {
    chat, title, modified, onCompact, onRename, onArchive,
    onToggleDebug, debugOpen, onToggleGit, gitOpen, onToggleFiles, filesOpen, onOpenGitWindow,
    onToggleSubagents, subagentsOpen, runningSubagents,
    onSettings, onHelp
  } = props
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen && !profileOpen) return
    const close = (): void => { setMenuOpen(false); setProfileOpen(false) }
    const onDown = (e: MouseEvent): void => {
      const t = e.target as Node
      if (menuRef.current?.contains(t) || profileRef.current?.contains(t)) return
      close()
    }
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('blur', close)
    return () => {
      document.removeEventListener('mousedown', onDown, true)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', close)
    }
  }, [menuOpen, profileOpen])

  const project = chat ? baseName(chat.cwd) : null
  const sessionLabel = title || project || ''

  return (
    <div className="no-drag ml-auto flex shrink-0 items-center gap-1">
      {chat && (
        <>
          <button
            className={iconButton(filesOpen)}
            title={filesOpen ? 'Close files' : 'Open files'}
            aria-pressed={filesOpen}
            aria-label="Files"
            onClick={onToggleFiles}
          >
            <FolderTree01 size={15} strokeWidth={1.8} />
          </button>
          <button
            className={iconButton(gitOpen)}
            title={gitOpen ? 'Close source control' : 'Open source control'}
            aria-pressed={gitOpen}
            aria-label="Source control"
            onClick={onToggleGit}
          >
            <GitBranch01 size={15} strokeWidth={1.8} />
          </button>
          {/* Subagents: the background tasks this session delegated. Badged
              while any are still running, because they outlive the turn that
              launched them and would otherwise be silent. */}
          <button
            className={cn(iconButton(subagentsOpen), 'relative')}
            title={subagentsOpen ? 'Close subagents' : 'Open subagents'}
            aria-pressed={subagentsOpen}
            aria-label="Subagents"
            onClick={onToggleSubagents}
          >
            <Robot01 size={15} strokeWidth={1.8} />
            {runningSubagents > 0 && (
              <span
                className="absolute -right-0.5 -top-0.5 grid min-w-3 place-items-center rounded-full bg-busy px-1 text-ui-2xs font-semibold leading-[14px] text-foreground-inverse"
                aria-label={`${runningSubagents} running`}
              >
                {runningSubagents}
              </span>
            )}
          </button>
          {/* debug-panel: toggle button for the LLM debug drawer */}
          <button
            className={iconButton(debugOpen)}
            title={debugOpen ? 'Close LLM debug panel' : 'Open LLM debug panel'}
            aria-pressed={debugOpen}
            aria-label="LLM debug panel"
            onClick={onToggleDebug}
          >
            <Cpu size={15} strokeWidth={1.8} />
          </button>

          <div className="relative">
            <button
              className={iconButton(menuOpen)}
              title="Session actions"
              aria-label="Session actions"
              aria-expanded={menuOpen}
              onClick={() => { setProfileOpen(false); setMenuOpen((v) => !v) }}
            >
              <MoreHorizontal size={16} strokeWidth={1.8} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <Popover anchorRef={menuRef} width={224}>
                  <div className="mb-1 border-b border-border px-2.5 pb-2 pt-1.5">
                    <div
                      className="flex min-w-0 items-baseline text-ui-caption"
                      title={title && project && title !== project ? `${project} / ${title}` : sessionLabel}
                    >
                      {title && project && title !== project ? (
                        <>
                          <span className="min-w-0 truncate font-medium text-muted-foreground">{project}</span>
                          <Slash gap={4} />
                          <span className="min-w-0 truncate font-semibold text-foreground">{title}</span>
                        </>
                      ) : (
                        <span className="min-w-0 truncate font-semibold text-foreground">{sessionLabel}</span>
                      )}
                      {modified && (
                        <span className="ml-auto shrink-0 pl-2 text-ui-xs tabular-nums text-foreground-subtlest">
                          {relTime(modified)}
                        </span>
                      )}
                    </div>
                  </div>
                  <MenuItem
                    icon={<HugeiconsIcon icon={ArrowExpand01Icon} size={15} strokeWidth={1.5} className="shrink-0 text-muted-foreground" aria-hidden />}
                    label="Source control window"
                    title="Pull requests, commit history and diffs"
                    onClick={() => { onOpenGitWindow(); setMenuOpen(false) }}
                  />
                  <MenuItem
                    icon={<Edit01 size={15} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />}
                    label="Rename"
                    onClick={() => { onRename(); setMenuOpen(false) }}
                  />
                  <MenuItem
                    icon={<ArrowShrink01 size={15} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />}
                    label="Compact context"
                    disabled={chat.running}
                    title={chat.running ? 'Stop the active run before compacting' : undefined}
                    onClick={() => { onCompact(); setMenuOpen(false) }}
                  />
                  <MenuItem
                    icon={<Archive01 size={15} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />}
                    label="Archive"
                    onClick={() => { onArchive(); setMenuOpen(false) }}
                  />
                </Popover>
              )}
            </AnimatePresence>
          </div>

          <div className="mx-1 h-4 w-px shrink-0 bg-border" aria-hidden />
        </>
      )}
      {/* Profile / app menu. Always present, so Home and a session share the
          same top-right anchor — the mockups put Settings and help here. */}
      <div className="relative">
        <button
          className={cn(
            'grid size-7 shrink-0 place-items-center rounded-md outline-none transition-colors duration-[var(--duration-quick)]',
            'focus-visible:ring-2 focus-visible:ring-ring',
            profileOpen ? 'bg-selected' : 'hover:bg-hover'
          )}
          title="Account & settings"
          aria-label="Account & settings"
          aria-expanded={profileOpen}
          onClick={() => { setMenuOpen(false); setProfileOpen((v) => !v) }}
        >
          <Avatar size={20} />
        </button>
        <AnimatePresence>
          {profileOpen && (
            <Popover anchorRef={profileRef} width={224}>
              <div className="mb-1 flex items-center gap-2.5 border-b border-border px-2.5 pb-2.5 pt-1.5">
                <Avatar size={30} />
                <div className="min-w-0">
                  <div className="truncate text-ui-caption font-semibold text-foreground">Local workspace</div>
                  <div className="truncate text-ui-sm text-muted-foreground">this device</div>
                </div>
              </div>
              <MenuItem
                icon={<Settings01 size={15} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />}
                label="Settings"
                onClick={() => { onSettings(); setProfileOpen(false) }}
              />
              <MenuItem
                icon={<HelpCircle size={15} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />}
                label="Shortcuts & commands"
                onClick={() => { onHelp(); setProfileOpen(false) }}
              />
            </Popover>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

// `chat` gets a new identity on every streaming delta, which defeats the
// default shallow compare and repainted this strip dozens of times a second.
// It only ever reads the session id, the folder name and the running flag —
// all of which move on turn boundaries, not per token — so compare those by
// value and everything else by reference.
function propsEqual(prev: Props, next: Props): boolean {
  if (prev.chat !== next.chat) {
    if (
      prev.chat?.sessionId !== next.chat?.sessionId ||
      prev.chat?.cwd !== next.chat?.cwd ||
      prev.chat?.running !== next.chat?.running
    ) {
      return false
    }
  }
  for (const key of Object.keys(prev) as (keyof Props)[]) {
    if (key === 'chat') continue
    if (prev[key] !== next[key]) return false
  }
  return true
}

export default memo(TopBar, propsEqual)

