import { memo, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, Folder01, FolderAdd, Rotate01 } from './ui/icons'
import type { ContentBlock, ProvidersInfo, ReasoningEffort, SessionMeta } from '../../../shared/protocol'
import Composer from './Composer'
import ProjectAvatar from './ProjectAvatar'
import { Button } from './ui/button'
import { cn, relTime } from '../util'
import type { CommandName } from '../commands'
import type { ComposerVariant, EffortSelectorVariant, ModelSelectorVariant } from '../preferences'
import { BLOOM_FAST } from '../motion'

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

/** Eight-ray asterisk mark shown above the home title. */
function HeroMark(): JSX.Element {
  return (
    <svg className="hero-logo" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      {[0, 45, 90, 135].map((deg) => (
        <line
          key={deg}
          x1="14"
          y1="3.2"
          x2="14"
          y2="24.8"
          transform={`rotate(${deg} 14 14)`}
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}

function Home(props: Props): JSX.Element {
  const {
    loading, fatal, projects, selected,
    onSelect, onAddProject, onRemoveProject, onSend, onRetry,
    providers, onDiscoverModels, notice, onDismissNotice,
    sendOnEnter, modelSelectorVariant, effortSelectorVariant, composerVariant, onCommand,
    recentSessions = [], onOpenSession
  } = props
  const [open, setOpen] = useState(false)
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
  const recents = recentSessions.slice(0, 4)

  // Auto margins, not flex centering: a centered flex child that outgrows the
  // viewport is clipped at the top with no way to scroll to it, which cut the
  // heading off in short windows. `m-auto` still centers while it fits, and
  // lets the full column scroll once it does not.
  return (
    <div className="home-view flex min-h-0 flex-1 overflow-y-auto px-6">
      <div className="hero-stack m-auto flex w-full max-w-[636px] flex-col items-center pb-12">
        {fatal ? (
          <div className="flex w-full max-w-xl flex-col items-center gap-4">
            <pre className="max-h-48 w-full overflow-auto rounded-2xl border border-destructive/30 bg-destructive/8 p-4 font-mono text-ui-sm leading-relaxed text-destructive-foreground">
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
          <div className="flex flex-col items-center gap-5">
            <HeroMark />
            <h1 className="hero-title">Where should we begin?</h1>
            <Button onClick={onAddProject} size="lg">
              <FolderAdd size={15} strokeWidth={1.8} />
              <span>Add a project</span>
            </Button>
          </div>
        ) : (
          <div className="flex w-full flex-col items-center">
            <HeroMark />
            <h1 className="hero-title">Where should we begin?</h1>

            {/* Project context sits quietly above the glass composer. The
                footer composer owns the project control, so this picker steps
                aside instead of duplicating it. Stacking: the composer's own
                popovers (model picker) must paint over this row, so the picker
                rises only while open. */}
            {composerVariant !== 'footer' && (
              <div
                className={cn('relative z-10 mb-3 flex justify-center', open && 'z-30')}
                ref={pop}
                aria-label={props.appName}
              >
                <button
                  type="button"
                  className="hero-project inline-flex h-8 max-w-[280px] items-center gap-2 rounded-full px-3 text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setOpen(!open)}
                  title={current?.cwd}
                  aria-haspopup="listbox"
                  aria-expanded={open}
                >
                  <Folder01 size={14} strokeWidth={1.8} className="shrink-0 text-muted-foreground" />
                  <span className="truncate text-ui-caption font-medium text-foreground">
                    {current?.name ?? 'project'}
                  </span>
                  <ChevronDown size={14} className={cn('shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
                </button>

                <AnimatePresence>
                  {open && (
                    <motion.div
                      className="glass-menu absolute left-1/2 top-10 z-50 max-h-[320px] w-[268px] -translate-x-1/2 origin-top overflow-y-auto rounded-2xl border border-popover-border bg-menu p-1.5 shadow-[var(--shadow-pop)]"
                      initial={{ opacity: 0, y: -6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -3, scale: 0.99 }}
                      transition={BLOOM_FAST}
                    >
                      {projects.map((p) => (
                        <button
                          key={p.cwd}
                          className={cn(
                            'glass-menu-row flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left transition-colors',
                            p.cwd === current?.cwd && 'bg-selected'
                          )}
                          onClick={() => {
                            onSelect(p.cwd)
                            setOpen(false)
                          }}
                          title={p.cwd}
                        >
                          <Folder01
                            size={14}
                            strokeWidth={1.8}
                            className={cn(
                              'shrink-0',
                              p.cwd === current?.cwd ? 'text-foreground' : 'text-muted-foreground'
                            )}
                          />
                          <span className="min-w-0 flex-1 truncate text-ui-base font-medium text-foreground">
                            {p.name}
                          </span>
                        </button>
                      ))}
                      <div className="mx-1 my-1 h-px bg-border/70" aria-hidden />
                      <button
                        className="glass-menu-row flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-muted-foreground transition-colors hover:text-foreground"
                        onClick={() => {
                          setOpen(false)
                          onAddProject()
                        }}
                      >
                        <FolderAdd size={14} strokeWidth={1.8} className="shrink-0" />
                        <span className="text-ui-base">Add project…</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="relative z-20 w-full">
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
                placeholder="Ask anything…"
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
              <section aria-label="Recent sessions" className="home-recents mt-5 w-full">
                <div className="home-recents-heading flex w-full items-center gap-3 px-1">
                  <span className="h-px flex-1 bg-[var(--glass-border)]" aria-hidden="true" />
                  <span className="shrink-0 text-ui-xs font-medium text-foreground-subtle">Recent</span>
                  <span className="h-px flex-1 bg-[var(--glass-border)]" aria-hidden="true" />
                </div>
                <ul className="home-recent-list m-0 mt-1.5 flex w-full list-none flex-col gap-0.5 p-0">
                  {recents.map((session) => (
                    <li key={session.id}>
                      <button
                        type="button"
                        onClick={() => onOpenSession(session.id)}
                        title={session.cwd}
                        className="home-recent-row group flex min-h-9 w-full min-w-0 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ProjectAvatar cwd={session.cwd} size={16} />
                        <span className="min-w-0 flex-1 truncate text-ui-sm text-foreground-subtle transition-colors group-hover:text-foreground">
                          {session.title || session.preview || `${session.messageCount} messages`}
                        </span>
                        <span className="hidden max-w-32 shrink-0 truncate text-ui-xs text-foreground-subtlest sm:block">
                          {session.cwd.split(/[\\/]/).pop()}
                        </span>
                        <span className="w-10 shrink-0 text-right text-ui-xs tabular-nums text-foreground-subtlest">
                          {relTime(session.modified)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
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
