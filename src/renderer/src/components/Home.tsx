import { memo, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Message01Icon } from '@hugeicons/core-free-icons'
import { ChevronDown, Folder01, FolderAdd, Rotate01 } from './ui/icons'
import type { ContentBlock, ProvidersInfo, ReasoningEffort, SessionMeta } from '../../../shared/protocol'
import Composer from './Composer'
import ProjectAvatar from './ProjectAvatar'
import { Button } from './ui/button'
import { cn, relTime } from '../util'
import type { CommandName } from '../commands'
import type { ComposerVariant, EffortSelectorVariant, ModelSelectorVariant } from '../preferences'
import { BLOOM_FAST, EASE_OUT } from '../motion'

interface Props {
  loading: boolean
  fatal: string | null
  projects: { cwd: string; name: string; explicit?: boolean }[]
  selected: string | null
  appName: string
  onSelect(cwd: string): void
  onAddProject(): void
  /** Drop a project from the composer's project settings menu. */
  onRemoveProject?(cwd: string): void
  onSend(content: ContentBlock[], model?: string, effort?: ReasoningEffort): Promise<void>
  onRetry(): void
  providers: ProvidersInfo
  onDiscoverModels?(name: string): void
  notice?: string | null
  onDismissNotice?(): void
  sendOnEnter?: boolean
  modelSelectorVariant?: ModelSelectorVariant
  effortSelectorVariant?: EffortSelectorVariant
  composerVariant?: ComposerVariant
  onCommand(name: CommandName, argument: string): void
  /** Recent sessions across all projects, newest first (drives the Recents row). */
  recentSessions?: SessionMeta[]
  onOpenSession?(id: string): void
  onSettings?(): void
}

function Home(props: Props): JSX.Element {
  const {
    loading, fatal, projects, selected, appName,
    onSelect, onAddProject, onRemoveProject, onSend, onRetry,
    providers, onDiscoverModels, notice, onDismissNotice,
    sendOnEnter, modelSelectorVariant, effortSelectorVariant, composerVariant, onCommand,
    recentSessions = [], onOpenSession
  } = props
  const [open, setOpen] = useState(false)
  const [recentsOpen, setRecentsOpen] = useState(false)
  const [model, setModel] = useState(providers.defaultModel ?? '')
  const [effort, setEffort] = useState<ReasoningEffort>('medium')
  const pop = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: MouseEvent): void => {
      if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const current = projects.find((p) => p.cwd === selected) ?? projects[0] ?? null
  const recents = recentSessions.slice(0, 6)


  // Auto margins, not flex centering: a centered flex child that outgrows the
  // viewport is clipped at the top with no way to scroll to it, which cut the
  // heading off in short windows. `m-auto` still centers while it fits, and
  // lets the full column scroll once it does not.
  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto px-6">
      <div className="m-auto flex w-full max-w-2xl flex-col items-center gap-3 pb-16">
        {fatal ? (
          <div className="flex w-full max-w-xl flex-col items-center gap-4">
            <pre className="max-h-48 w-full overflow-auto rounded-lg border border-destructive/30 bg-destructive/8 p-4 font-mono text-ui-sm leading-relaxed text-destructive-foreground">
              {fatal}
            </pre>
            <Button onClick={onRetry}>
              <Rotate01 size={14} strokeWidth={1.8} />
              <span>Retry</span>
            </Button>
          </div>
        ) : loading ? (
          <div className="flex items-center gap-1.5 py-4">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1.5 rounded-full bg-primary [animation:work-pulse_1.2s_ease-in-out_infinite]"
                style={{ animationDelay: `${i * 0.18}s` }}
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <Button onClick={onAddProject} size="lg">
            <FolderAdd size={15} strokeWidth={1.8} />
            <span>Add a project</span>
          </Button>
        ) : (
          <div className="flex w-full flex-col gap-4">
            {/* Header row: app name left, project picker right  the original
                layout, kept quiet so the composer stays the focus. */}
            {/* Stacking: the composer's own popovers (model picker) must paint
                over the app-name text, so the composer sits above by default.
                The project picker is inside this header row — whose blur/filter
                variant makes it a stacking context — so the header only rises
                above the composer while that picker is open. */}
            <div
              className={cn(
                'flex flex-col items-center gap-3 px-5 pb-3',
                open ? 'relative z-30' : 'relative z-10'
              )}
            >
              <h1 className="m-0 min-w-0 max-w-full text-balance text-center text-ui-xl font-medium text-foreground">
                Where should we begin?
              </h1>
              {/* The footer composer owns the project control, so this header
                  picker steps aside instead of duplicating it. */}
              {composerVariant !== 'footer' && (
              <div className="relative shrink-0" ref={pop} aria-label={appName}>
                <button
                  className="flex h-7 max-w-[280px] items-center gap-2 rounded-md px-2 text-muted-foreground outline-none transition-colors duration-[var(--duration-instant)] hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setOpen(!open)}
                  title={current?.cwd}
                >
                  <Folder01 size={14} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
                  <span className="truncate text-ui-caption font-medium text-foreground">
                    {current?.name ?? 'project'}
                  </span>
                  <ChevronDown size={14} className="shrink-0 text-muted-foreground" />
                </button>

                <AnimatePresence>
                  {open && (
                    <motion.div
                      className="absolute left-1/2 top-9 z-50 max-h-[320px] w-[260px] -translate-x-1/2 origin-top overflow-y-auto rounded-lg border border-popover-border bg-menu p-1 shadow-[var(--shadow-pop)]"
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -3, scale: 0.99 }}
                      transition={BLOOM_FAST}
                    >
                      {projects.map((p) => (
                        <button
                          key={p.cwd}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors hover:bg-accent',
                            p.cwd === current?.cwd && 'bg-selected'
                          )}
                          onClick={() => {
                            onSelect(p.cwd)
                            setOpen(false)
                          }}
                          title={p.cwd}
                        >
                          <Folder01
                            size={13}
                            strokeWidth={1.8}
                            className={cn(
                              'shrink-0',
                              p.cwd === current?.cwd ? 'text-foreground' : 'text-muted-foreground'
                            )}
                          />
                          <span className="shrink-0 text-ui-caption font-medium text-foreground">
                            {p.name}
                          </span>
                        </button>
                      ))}
                      <button
                        className="mt-1 flex w-full items-center gap-2.5 rounded-md border-t border-border px-3 pb-2 pt-2.5 text-left text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        onClick={() => {
                          setOpen(false)
                          onAddProject()
                        }}
                      >
                        <FolderAdd size={13} strokeWidth={1.8} className="shrink-0" />
                        <span className="text-ui-caption">Add project…</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              )}
            </div>

            <div className="relative z-20">
              <Composer
                running={false}
                onSend={(content) => {
                  const modelRef = model || providers.defaultModel
                  const divider = modelRef.indexOf('/')
                  const provider = divider > 0 ? modelRef.slice(0, divider) : ''
                  const modelID = divider > 0 ? modelRef.slice(divider + 1) : modelRef
                  const detail = providers.providers
                    .find((entry) => entry.name === provider)
                    ?.modelDetails?.find((item) => item.id === modelID)
                  const effectiveEffort = detail?.reasoningKnown && !detail.reasoning ? '' : effort
                  return onSend(content, model || undefined, effectiveEffort)
                }}
                onStop={() => {}}
                cwd={current?.cwd ?? null}
                placeholder={`Start a session in ${current?.name ?? 'this project'}…`}
                model={model || providers.defaultModel}
                providers={providers}
                onDiscoverModels={onDiscoverModels}
                notice={notice}
                onDismissNotice={onDismissNotice}
                onModel={(provider, selectedModel) => {
                  setModel(`${provider}/${selectedModel}`)
                  const detail = providers.providers
                    .find((entry) => entry.name === provider)
                    ?.modelDetails?.find((item) => item.id === selectedModel)
                  if (detail?.reasoningKnown && !detail.reasoning) setEffort('')
                }}
                effort={effort}
                onSetEffort={setEffort}
                sendOnEnter={sendOnEnter}
                modelSelectorVariant={modelSelectorVariant}
                effortSelectorVariant={effortSelectorVariant}
                composerVariant={composerVariant}
                projects={projects}
                onSelectProject={onSelect}
                onAddProject={onAddProject}
                onRemoveProject={onRemoveProject}
                onCommand={onCommand}
              />
            </div>


            {recents.length > 0 && onOpenSession && (
              <section aria-label="Recent sessions" className="w-full max-w-xl self-center">
                <button
                  type="button"
                  onClick={() => setRecentsOpen((value) => !value)}
                  aria-expanded={recentsOpen}
                  className="flex min-h-8 w-full min-w-0 items-center gap-3 rounded-md px-2.5 py-1.5 text-left outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <HugeiconsIcon icon={Message01Icon} size={15} strokeWidth={1.5} className="shrink-0 text-foreground-subtlest" aria-hidden />
                  <span className="shrink-0 text-ui-sm text-foreground-subtlest">Recent</span>
                  <span className="min-w-0 flex-1 truncate text-ui-sm font-medium text-foreground">
                    {recents[0].title || recents[0].preview || `${recents[0].messageCount} messages`}
                  </span>
                  <ChevronDown
                    size={14}
                    className={cn('shrink-0 text-foreground-subtlest transition-transform duration-[var(--duration-fast)]', recentsOpen && 'rotate-180')}
                    aria-hidden
                  />
                </button>
                <AnimatePresence initial={false}>
                  {recentsOpen && (
                    <motion.ul
                      key="recent-list"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="m-0 list-none overflow-hidden p-0"
                    >
                      {recents.map((session) => (
                        <li key={session.id}>
                          <button
                            type="button"
                            onClick={() => onOpenSession(session.id)}
                            title={session.cwd}
                            className="group flex min-h-8 w-full min-w-0 items-center gap-3 rounded-md px-2.5 py-1.5 text-left outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <ProjectAvatar cwd={session.cwd} size={16} />
                            <span className="min-w-0 flex-1 truncate text-ui-sm text-foreground-subtle group-hover:text-foreground">
                              {session.title || session.preview || `${session.messageCount} messages`}
                            </span>
                            <span className="hidden max-w-36 shrink-0 truncate text-ui-xs text-foreground-subtlest sm:block">
                              {session.cwd.split(/[\\/]/).pop()}
                            </span>
                            <span className="w-12 shrink-0 text-right text-ui-xs text-foreground-subtlest">
                              {relTime(session.modified)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// The home screen stays mounted while a background session streams, and App
// re-renders on every delta. Its props are all identity-stable, so memo keeps
// the project picker and recent-session list out of that path.
export default memo(Home)
