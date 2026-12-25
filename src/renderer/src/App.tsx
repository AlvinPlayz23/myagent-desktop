import { Suspense, lazy, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { bloomPanel } from './motion'
import { api, ApiError } from './api'
import { activeChat, contentText, initialState, loadHistory, newChat, reducer, type ChatState } from './state'
import { createStreamCoalescer, type StreamCoalescer } from './streamCoalescer'
import { baseName, cn } from './util'
import { startChromeAnimation } from './chromeAnimation'
import Sidebar from './components/Sidebar'
import Chat from './components/Chat'
import ChatErrorBoundary from './components/ChatErrorBoundary'
import Composer, { type QueuedFollowUpItem } from './components/Composer'
import StatusBar from './components/StatusBar'
import Home from './components/Home'
import TopBar from './components/TopBar'
import WindowControls from './components/WindowControls'
import { LayoutAlignRight, ListIcon } from './components/ui/icons'
import TabBar from './components/TabBar'
import SessionsPage from './components/SessionsPage'
import ProjectAvatar from './components/ProjectAvatar'
import Slash from './components/ui/slash'
import OpenWith from './components/OpenWith'
import SubagentPanel from './components/SubagentPanel'
import FilePreview from './components/FilePreview'
import FileTree from './components/FileTree'
import RightDock, { type DockTab } from './components/RightDock'
import { FileNavigationProvider } from './fileNavigation'
import { useDiffStats } from './hooks/use-diff-stats'
import { subagentTaskIndex, subagentTaskList, revealSubagentInTranscript, type SubagentTask } from './subagents'
import { applyTheme, applyGlassEffect, applyFontSize, applyAssistantFontSize, applyInterfaceFont, loadPreferences, normalizeAppName, normalizeTransparency, runIndicatorColorValue, savePreferences, type Preferences } from './preferences'
import { toastManager } from './components/ui/toast'
import { loadSessionPreferences, saveSessionPreferences, type SessionPreferences } from './sessionPreferences'
// debug-panel: see debug-panel/README.md for what this is and how to remove it
import DebugPanel from './debug-panel/DebugPanel'
import type { CommandName } from './commands'
import { matchShortcut, composerFocus, composerModelPicker, formatCombo, transcriptFind, type ShortcutId } from './shortcuts'
import type { PaletteCommand } from './components/CommandPalette'
import type { ContentBlock, ReasoningEffort } from '../../shared/protocol'

// Surfaces the user has to ask for. They are large (Settings alone drags in
// ProviderManager; GitWindow pulls the whole PR/pull-request screen) and at any
// moment at most one is open, so shipping them in the entry chunk meant every
// cold start parsed ~4k lines of code that mostly never runs. Splitting them
// out is the single biggest win on first paint; each chunk is read from disk
// the first time its surface opens.
const Settings = lazy(() => import('./components/Settings'))
const GitWindow = lazy(() => import('./git/GitWindow'))
const GitPanel = lazy(() => import('./components/GitPanel'))
const CommandModal = lazy(() => import('./components/CommandModal'))
const RenameSessionModal = lazy(() => import('./components/RenameSessionModal'))
const ToolsModal = lazy(() => import('./components/ToolsModal'))
const FolderPicker = lazy(() => import('./components/FolderPicker'))
const CommandPalette = lazy(() => import('./components/CommandPalette'))

// Chunk loads resolve off local disk in single-digit milliseconds, so these
// fallbacks are deliberately near-invisible: a spinner that flashes once is
// worse than a moment of empty panel. They exist to avoid a layout jump, not
// to announce progress.
function PanelFallback(): JSX.Element {
  return <div className="h-full w-full" aria-hidden />
}

function ScreenFallback(): JSX.Element {
  return <div className="fixed inset-0 z-50 bg-background/80" aria-hidden />
}

interface FileTab {
  id: string
  cwd: string
  path: string
  name: string
}

const NO_SUBAGENTS: SubagentTask[] = []
const NO_CWDS: string[] = []
const NO_QUEUED: QueuedFollowUpItem[] = []

export default function App(): JSX.Element {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  // In tabs mode the sidebar is gone, so the sessions browser is a full page
  // that the titlebar button toggles. Mutually exclusive by construction.
  const [sessionsOpen, setSessionsOpen] = useState(false)
  const [view, setView] = useState<'content' | 'settings'>('content')
  // debug-panel: drawer open/closed state
  const [debugOpen, setDebugOpen] = useState(false)
  const [gitOpen, setGitOpen] = useState(false)
  // The full-window source-control screen. Separate from `gitOpen` (the source
  // control tab in the right dock): they answer different questions and are
  // used at different moments, so neither replaces the other.
  const [gitWindowOpen, setGitWindowOpen] = useState(false)
  const [subagentsOpen, setSubagentsOpen] = useState(false)
  const [filesOpen, setFilesOpen] = useState(false)
  const [fileTabs, setFileTabs] = useState<FileTab[]>([])
  const [dockActive, setDockActive] = useState('')
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences)
  // Two navigation models share one shell: the persistent sidebar rail, or the
  // titlebar tab strip with the full-page sessions browser behind a button.
  const tabMode = preferences.navigationMode === 'tabs'
  const [queuedFollowUps, setQueuedFollowUps] = useState<{ id: string; sessionId: string; content: ContentBlock[]; label: string }[]>([])
  // Read inside the stable push listener and composer callbacks, which outlive
  // the render that created them. The ref is updated together with the state
  // so a `done` push that lands before the next render still sees the queue.
  const queuedFollowUpsRef = useRef(queuedFollowUps)
  const updateQueuedFollowUps = useCallback(
    (updater: (current: { id: string; sessionId: string; content: ContentBlock[]; label: string }[]) => { id: string; sessionId: string; content: ContentBlock[]; label: string }[]) => {
      const next = updater(queuedFollowUpsRef.current)
      queuedFollowUpsRef.current = next
      setQueuedFollowUps(next)
    },
    []
  )
  const [homeNotice, setHomeNotice] = useState<string | null>(null)
  const [sessionPreferences, setSessionPreferences] = useState<SessionPreferences>(loadSessionPreferences)
  const [modal, setModal] = useState<'help' | 'tools' | null>(null)
  const [projectPickerOpen, setProjectPickerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [renameTarget, setRenameTarget] = useState<{ id: string; title: string } | null>(null)
  // The subagent shown in the side panel's detail view, by task key. Resolved
  // against the live index on every render (not stored as an object) so a
  // detail left open on a running child fills in when its report lands.
  // launchError rides along because only the transcript card holds the tool run
  // that produced it. Null means the panel shows its list.
  const [subagentDetail, setSubagentDetail] = useState<{ key: string; launchError?: string } | null>(null)
  const chat = activeChat(state)
  const activeSession = useRef<string | null>(null)
  // Streaming deltas replace the active ChatState object on every frame. The
  // callbacks passed down to Composer/TopBar read it through this ref instead
  // of closing over it, so their identity survives a whole run and memoised
  // children can actually bail out mid-stream.
  const chatRef = useRef<ChatState | null>(chat)
  chatRef.current = chat
  // Same idea for the session list: title lookups happen at click time, so the
  // handlers that need them never change identity.
  const sessionsRef = useRef(state.sessions)
  sessionsRef.current = state.sessions
  const conn = useRef(state.conn)
  const chats = useRef(state.chats)
  // Read inside the once-subscribed push listener: whether to announce a run
  // must reflect the current preference, not the one from mount time.
  const preferencesRef = useRef(preferences)
  preferencesRef.current = preferences
  // Sessions whose last run the user stopped by hand. `session.done` for those
  // must not announce "finished" — it is an answer to the stop button.
  const stoppedSessions = useRef(new Set<string>())
  const openSessionRef = useRef<(id: string) => void>(() => {})
  activeSession.current = chat?.sessionId ?? null
  chats.current = state.chats
  // Refs read inside the stable keydown listener so it never resubscribes.
  const modalRef = useRef(modal)
  modalRef.current = modal
  const renameRef = useRef(renameTarget)
  renameRef.current = renameTarget
  // Same pattern for the active notice: the once-subscribed keydown listener
  // must see the latest value without resubscribing on every state change.
  const noticeRef = useRef<string | null>(null)
  noticeRef.current = chat?.notice ?? null
  // Same for the palette: while it is open it owns the keyboard, so global
  // shortcuts must not fire behind it.
  const paletteRef = useRef(false)
  paletteRef.current = paletteOpen
  // Whether the transcript is actually on screen. A run settling in the open
  // session still needs attention while Settings, the source-control window or
  // the palette covers it.
  const transcriptVisibleRef = useRef(true)
  transcriptVisibleRef.current =
    view === 'content' && !gitWindowOpen && !paletteOpen && !(tabMode && sessionsOpen)

  useEffect(() => {
    applyTheme(preferences.theme, preferences.themeId)
    applyGlassEffect(preferences.glassEffect)
    applyFontSize(preferences.interfaceFontSize)
    applyAssistantFontSize(preferences.assistantFontSize)
    applyInterfaceFont(preferences.interfaceFont)
    savePreferences(preferences)
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (): void => {
      if (preferences.theme === 'system') applyTheme('system', preferences.themeId)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [preferences])

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', preferences.reducedMotion)
  }, [preferences.reducedMotion])

  // Leaving tabs mode removes the navigation this page belongs to; never show
  // a full-page browser behind a freshly restored sidebar.
  useEffect(() => {
    if (!tabMode) setSessionsOpen(false)
  }, [tabMode])

  // Native Acrylic, Mica, Vibrancy, and transparent windows all use the same
  // renderer-controlled tint. The OS still owns the blur/material effect;
  // this variable controls how strongly our shell is painted over it.
  useEffect(() => {
    const transparency = normalizeTransparency(preferences.transparency)
    // A zero slider reads as Solid: fully opaque shell, no blur request.
    const opacity = preferences.transparencyEnabled && transparency > 0 ? 0.94 - transparency / 100 * 0.56 : 1
    document.documentElement.style.setProperty('--shell-opacity', opacity.toFixed(3))
    // Windows 10 needs a native DWM call for actual desktop blur. Other hosts
    // ignore this renderer-to-main update and keep their native material.
    void window.myagent.setTransparency(preferences.transparencyEnabled, transparency)
  }, [preferences.transparency, preferences.transparencyEnabled])

  // How the window blends with the desktop is fixed for the process lifetime —
  // resolve it once and hand it to CSS, which owns every visual consequence.
  // Also drives the window corner radius, which has to square off when
  // maximized, so the maximized state is mirrored onto <html> alongside it.
  useEffect(() => {
    // Synchronous, so CSS knows about the native caption on the first frame.
    document.documentElement.dataset.nativeCaption = String(window.myagent.nativeCaption)
    window.myagent
      .backdrop()
      .then((mode) => {
        document.documentElement.dataset.backdrop = mode
      })
      .catch(() => {
        document.documentElement.dataset.backdrop = 'none'
      })
    const setMaximized = (maximized: boolean): void => {
      document.documentElement.classList.toggle('window-maximized', maximized)
    }
    window.myagent.windowMaximized().then(setMaximized).catch(() => {})
    const offMaximized = window.myagent.onWindowMaximized(setMaximized)
    // A transparent (Win10 fallback) window repaints in software while DWM
    // animates a maximize/resize — the "fills left, then right" stutter. The
    // sidebar blur and panel grain dominate that repaint cost, so drop them
    // while the size is settling and restore them once it stops changing.
    let resizeTimer: number | null = null
    const onResize = (): void => {
      document.documentElement.classList.add('window-resizing')
      if (resizeTimer !== null) window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null
        document.documentElement.classList.remove('window-resizing')
      }, 250)
    }
    window.addEventListener('resize', onResize)
    // Re-sync after focus: a missed maximize event must not stick forever.
    const onFocus = (): void => {
      window.myagent.windowMaximized().then(setMaximized).catch(() => {})
    }
    window.addEventListener('focus', onFocus)
    return () => {
      offMaximized()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('focus', onFocus)
      if (resizeTimer !== null) window.clearTimeout(resizeTimer)
      document.documentElement.classList.remove('window-resizing')
    }
  }, [])

  useEffect(() => {
    saveSessionPreferences(sessionPreferences)
  }, [sessionPreferences])

  // Switching tabs drops any open subagent detail with it: the panel remounts
  // on the new session, and a key resolved against the old chat is meaningless.
  useEffect(() => {
    setSubagentDetail(null)
  }, [chat?.sessionId])

  // Settled (non-retry) notices auto-dismiss after a few seconds so they don't
  // linger in the composer. Live retry notices persist until the run resolves.
  const noticeText = chat?.notice ?? null
  useEffect(() => {
    if (!noticeText || /retry/i.test(noticeText)) return
    const timer = setTimeout(() => dispatch({ type: 'notice', text: null }), 5000)
    return () => clearTimeout(timer)
  }, [noticeText])

  const refreshSessions = useCallback(async () => {
    try {
      const sessions = await api.listSessions()
      sessions.sort((a, b) => (a.modified < b.modified ? 1 : -1))
      dispatch({ type: 'sessions', sessions })
    } catch {
      // transient; status bar reflects connection problems
    }
  }, [])

  const bootstrap = useCallback(async () => {
    dispatch({ type: 'fatal', message: null })
    try {
      await api.connect()
      dispatch({ type: 'providers', providers: await api.providers() })
      await refreshSessions()
    } catch (err) {
      dispatch({ type: 'fatal', message: err instanceof Error ? err.message : String(err) })
    }
  }, [refreshSessions])

  const coalescerRef = useRef<StreamCoalescer | null>(null)
  if (coalescerRef.current === null) {
    coalescerRef.current = createStreamCoalescer({
      emit: (sessionId, event) => dispatch({ type: 'event', sessionId, event }),
      isActive: (sessionId) => sessionId === activeSession.current
    })
  }
  const coalescer = coalescerRef.current

  useEffect(() => () => coalescer.dispose(), [coalescer])

  // Focus moved; pending background work for the newly active session must
  // move to the per-frame schedule instead of waiting out the slow timer.
  useEffect(() => {
    if (chat?.sessionId) coalescer.activate(chat.sessionId)
  }, [chat?.sessionId, coalescer])

  useEffect(() => {
    // Pushes arrive batched: the main process coalesces per-event server
    // notifications into one IPC message per tick. The whole batch is handled
    // inside one listener call, so React 18 folds the resulting dispatches
    // into a single render pass — one wake-up per tick instead of per token.
    const off = api.onPush((batch) => {
      for (const push of batch) {
        switch (push.kind) {
          case 'hello':
            dispatch({ type: 'hello', version: push.version })
            break
          case 'status': {
            const prev = conn.current
            conn.current = push.state
            dispatch({ type: 'conn', state: push.state, detail: push.detail })
            // Ownership is dropped server-side on disconnect; re-claim the open
            // session after a successful reconnect.
            if (push.state === 'connected' && prev !== 'connected' && activeSession.current) {
              const id = activeSession.current
              api
                .resumeSession(id)
                .then((info) =>
                  dispatch({
                    type: 'openChat',
                    chat: loadHistory(newChat(info.sessionId, info.cwd, info.model, info.effort ?? ''), info.messages)
                  })
                )
                .catch(() => {})
            }
            break
          }
          case 'event':
            coalescer.push(push.sessionId, push.event)
            break
          case 'done': {
            coalescer.drop(push.sessionId)
            // Follow-ups are held in the renderer so they can be edited, removed
            // or sent now. They are not in the transcript until sent. When a
            // run settles cleanly, the next one becomes the next prompt.
            const pending = queuedFollowUpsRef.current.find((item) => item.sessionId === push.sessionId)
            if (pending && !push.error && !stoppedSessions.current.has(push.sessionId)) {
              updateQueuedFollowUps((current) => current.filter((item) => item.id !== pending.id))
              // Show the bubble only now that this message is actually sent.
              dispatch({ type: 'localUser', sessionId: push.sessionId, localId: pending.id, content: pending.content })
              api.prompt(push.sessionId, pending.content).catch((err) => {
                updateQueuedFollowUps((current) => current.filter((item) => item.sessionId !== push.sessionId))
                dispatch({ type: 'rollbackLocalUser', sessionId: push.sessionId, localId: pending.id })
                dispatch({ type: 'done', sessionId: push.sessionId, error: err instanceof Error ? err.message : String(err) })
                refreshSessions()
              })
              break
            }
            updateQueuedFollowUps((current) => current.filter((item) => item.sessionId !== push.sessionId))
            // Announce before the state update: `chats` still holds this run's
            // last model and cwd, and the session list still has its title.
            if (chats.current[push.sessionId]) announceSettled(push.sessionId, push.error)
            dispatch({ type: 'done', sessionId: push.sessionId, error: push.error })
            refreshSessions()
            break
          }
        }
      }
    })
    bootstrap()
    return off
  }, [bootstrap, refreshSessions])

  const openSession = useCallback(async (id: string) => {
    setView('content')
    // Any route into a session leaves the browser behind it.
    setSessionsOpen(false)
    // Already tracked live on this connection (possibly mid-run in the
    // background): its state is fresher than disk, just switch to it.
    if (chats.current[id]) {
      dispatch({ type: 'focusChat', sessionId: id })
      return
    }
    dispatch({ type: 'loading', value: true })
    try {
      const info = await api.resumeSession(id)
      dispatch({
        type: 'openChat',
        chat: loadHistory(newChat(info.sessionId, info.cwd, info.model, info.effort ?? ''), info.messages)
      })
    } catch (err) {
      dispatch({ type: 'loading', value: false })
      dispatch({ type: 'fatal', message: err instanceof Error ? err.message : String(err) })
    }
  }, [])

  openSessionRef.current = (id) => void openSession(id)

  // A click on an OS notification lands the window on the run it was about.
  useEffect(() => window.myagent.onNotificationActivate((id) => openSessionRef.current(id)), [])

  /**
   * Decide whether a settled run deserves attention, and where it is shown.
   *
   * In-app toast answers "another run moved while I was reading this one" — the
   * agent workspace's core problem. The OS notification answers "the window is
   * not in front of me", which is the only moment a system banner can beat the
   * transcript. Both carry the session so opening it is one click.
   */
  const announceSettled = useCallback((sessionId: string, error?: string) => {
    if (stoppedSessions.current.delete(sessionId)) return
    const prefs = preferencesRef.current
    const session = sessionsRef.current.find((entry) => entry.id === sessionId)
    const task = session?.title || session?.preview || 'Untitled task'
    const project = session ? baseName(session.cwd) : ''
    const viewing = activeSession.current === sessionId && transcriptVisibleRef.current
    const focused = document.hasFocus()
    if (prefs.notifyOnFinish && !viewing && focused) {
      toastManager.add({
        type: error ? 'error' : 'success',
        title: error ? 'Run failed' : 'Run finished',
        description: project ? `${task} · ${project}` : task,
        actionProps: { children: 'Open', onClick: () => openSessionRef.current(sessionId) }
      })
    }
    if (prefs.desktopNotifications && !focused) {
      // Independent of the in-app toggle: a user who muted toasts can still
      // want the OS banner while the app is behind something else.
      void window.myagent
        .notify({
          title: error ? 'Run failed' : task,
          body: error
            ? `${task}${project ? ` · ${project}` : ''} — ${error}`.slice(0, 300)
            : `${task}${project ? ` · ${project}` : ''} — finished`,
          sessionId
        })
        .catch(() => {})
    }
  }, [])

  // Explicit projects first (insertion order), then any session cwds not
  // already covered — the single ordered list used by sidebar + home dropdown.
  // `explicit` distinguishes the entries the user added by hand (removable in
  // the composer's project settings) from folders pulled in by sessions.
  const projectList = useMemo(() => {
    const seen = new Set<string>()
    const out: { cwd: string; name: string; explicit: boolean }[] = []
    for (const cwd of state.projects) {
      if (!seen.has(cwd)) {
        seen.add(cwd)
        out.push({ cwd, name: baseName(cwd), explicit: true })
      }
    }
    for (const s of state.sessions) {
      if (!seen.has(s.cwd)) {
        seen.add(s.cwd)
        out.push({ cwd: s.cwd, name: baseName(s.cwd), explicit: false })
      }
    }
    return out
  }, [state.projects, state.sessions])

  // "+" next to the Projects title: open the in-app folder picker, then register
  // the chosen folder as a project and land on the home screen with it selected.
  // The native dialog is avoided on purpose: it cannot wear the app's own surface
  // and cannot show these folders the way every other list does.
  const addProject = useCallback(() => setProjectPickerOpen(true), [])
  // Drop a project from the selector. Sessions that live there keep the folder
  // alive via the merged list, so this only unpins the entry.
  const removeProject = useCallback((cwd: string) => dispatch({ type: 'removeProject', cwd }), [])
  const chooseProject = useCallback((cwd: string) => {
    setProjectPickerOpen(false)
    dispatch({ type: 'addProject', cwd })
    dispatch({ type: 'home', cwd })
  }, [])

  // Per-project "+": go to the home/compose screen with that project selected.
  const composeIn = useCallback((cwd: string) => {
    if (!cwd) return
    setSessionsOpen(false)
    setView('content')
    dispatch({ type: 'addProject', cwd })
    dispatch({ type: 'home', cwd })
  }, [])

  const goHome = useCallback(() => {
    setSessionsOpen(false)
    setView('content')
    dispatch({ type: 'home' })
  }, [])

  const selectHomeCwd = useCallback((cwd: string) => dispatch({ type: 'home', cwd }), [])

  // Both of these animate the width of a panel that sits next to the chat
  // column, which reflows the transcript and repaints the shell around it — see
  // chromeAnimation.ts for what gets masked while they run. The duration passed
  // here matches each animation's own token.
  const toggleSidebar = useCallback(() => {
    startChromeAnimation(240)
    setSidebarCollapsed((value) => !value)
  }, [])
  // mod+b / the palette mean "toggle the app's navigation", whichever model is
  // active. In tabs mode that is the sessions browser, not a hidden rail.
  const toggleSessions = useCallback(() => setSessionsOpen((value) => !value), [])
  const closeSessions = useCallback(() => setSessionsOpen(false), [])
  const toggleNavigation = useCallback(() => {
    if (tabMode) toggleSessions()
    else toggleSidebar()
  }, [tabMode, toggleSessions, toggleSidebar])
  // Every right-dock surface is a tab. Closing the active one activates the
  // most recent file tab, then the next tool tab, so the dock never goes blank
  // while another tab is still open.
  const closeGit = useCallback(() => {
    setGitOpen(false)
    if (dockActive === 'git') {
      setDockActive(fileTabs[fileTabs.length - 1]?.id ?? (subagentsOpen ? 'subagents' : filesOpen ? 'files' : ''))
    }
  }, [dockActive, fileTabs, subagentsOpen, filesOpen])
  // Closing also drops the detail: reopening should land on the list, not on
  // whatever task was last inspected.
  const closeSubagents = useCallback(() => {
    setSubagentsOpen(false)
    setSubagentDetail(null)
    if (dockActive === 'subagents') {
      setDockActive(fileTabs[fileTabs.length - 1]?.id ?? (gitOpen ? 'git' : filesOpen ? 'files' : ''))
    }
  }, [dockActive, fileTabs, gitOpen, filesOpen])
  const closeFiles = useCallback(() => {
    setFilesOpen(false)
    if (dockActive === 'files') {
      setDockActive(fileTabs[fileTabs.length - 1]?.id ?? (gitOpen ? 'git' : subagentsOpen ? 'subagents' : ''))
    }
  }, [dockActive, fileTabs, gitOpen, subagentsOpen])
  const toggleGit = useCallback(() => {
    startChromeAnimation(240)
    if (gitOpen && dockActive === 'git') {
      closeGit()
      return
    }
    setGitOpen(true)
    setDockActive('git')
  }, [gitOpen, dockActive, closeGit])
  const toggleSubagents = useCallback(() => {
    startChromeAnimation(240)
    if (subagentsOpen && dockActive === 'subagents') {
      closeSubagents()
      return
    }
    setSubagentsOpen(true)
    setSubagentDetail(null)
    setDockActive('subagents')
  }, [subagentsOpen, dockActive, closeSubagents])
  const toggleFiles = useCallback(() => {
    startChromeAnimation(240)
    if (filesOpen && dockActive === 'files') {
      closeFiles()
      return
    }
    setFilesOpen(true)
    setDockActive('files')
  }, [filesOpen, dockActive, closeFiles])
  // Clicking any subagent row (transcript card, completion notice, side-panel
  // row) drills the side panel into that task's detail, opening the panel if it
  // is closed. Stored by key so the detail always reads the latest task object —
  // including a report that lands while it is open.
  const openSubagent = useCallback((task: SubagentTask, launchError?: string) => {
    setSubagentsOpen(true)
    setDockActive('subagents')
    setSubagentDetail({ key: task.key, launchError })
  }, [])
  const closeSubagentDetail = useCallback(() => setSubagentDetail(null), [])
  const showSubagentInConversation = useCallback((task: SubagentTask) => {
    setSubagentDetail(null)
    // Let the detail swap out of the panel before the transcript jumps.
    window.setTimeout(() => revealSubagentInTranscript(task.key), 60)
  }, [])
  const toggleSettings = useCallback(() => setView((v) => (v === 'settings' ? 'content' : 'settings')), [])
  const openSettings = useCallback(() => setView('settings'), [])
  const togglePalette = useCallback(() => setPaletteOpen((value) => !value), [])
  const closePalette = useCallback(() => setPaletteOpen(false), [])

  // Home composer: create a session in the selected project, then prompt.
  const homeSend = useCallback(
    async (content: ContentBlock[], modelRef?: string, effort?: ReasoningEffort) => {
      const cwd = state.homeCwd ?? projectList[0]?.cwd
      if (!cwd) return
      setHomeNotice(null)
      try {
        const divider = modelRef?.indexOf('/') ?? -1
        const provider = divider > 0 ? modelRef?.slice(0, divider) : undefined
        const model = divider > 0 ? modelRef?.slice(divider + 1) : undefined
        const info = await api.createSession(cwd, provider, model, effort)
        const sessionId = info.sessionId
        const localId = crypto.randomUUID()
        dispatch({ type: 'trackChat', chat: newChat(sessionId, info.cwd, info.model, info.effort ?? effort) })
        dispatch({ type: 'localUser', sessionId, localId, content })
        try {
          await api.prompt(sessionId, content)
        } catch (err) {
          dispatch({ type: 'rollbackLocalUser', sessionId, localId })
          throw err
        }
        dispatch({ type: 'focusChat', sessionId })
        refreshSessions()
      } catch (err) {
        setHomeNotice(err instanceof Error ? err.message : String(err))
        throw err
      }
    },
    [state.homeCwd, projectList, refreshSessions]
  )

  const send = useCallback(
    async (content: ContentBlock[], queue: boolean) => {
      // Read through the ref: the callback then keeps one identity for the
      // whole session, and `running` is evaluated at call time — the more
      // correct reading if the turn started while the user was still typing.
      const chat = chatRef.current
      if (!chat) return
      const sessionId = chat.sessionId
      const localId = crypto.randomUUID()
      const text = contentText(content)
      const imageCount = content.filter((block) => block.type === 'image').length
      const label = text || `${imageCount} image${imageCount === 1 ? '' : 's'} attached`
      let queued = false
      try {
        // `awaitingStart` covers the short window after a prompt is sent but
        // before the server emits `agent_start`: a second message in that
        // window must steer the starting run, not send a second prompt.
        if (chat.running || chat.awaitingStart) {
          if (queue) {
            // Hold the follow-up in the renderer so it can be edited, removed,
            // or sent now. It stays out of the transcript (only the queue pill
            // and card show it) until it is actually sent. The run's `done`
            // push starts the next queued item.
            queued = true
            updateQueuedFollowUps((current) => [...current, { id: localId, sessionId, content, label }])
          } else {
            dispatch({ type: 'localUser', sessionId, localId, content })
            await api.steer(sessionId, content)
          }
        } else {
          dispatch({ type: 'localUser', sessionId, localId, content })
          await api.prompt(sessionId, content)
        }
      } catch (err) {
        if (queued) {
          updateQueuedFollowUps((current) => current.filter((pending) => pending.id !== localId))
        } else {
          dispatch({ type: 'rollbackLocalUser', sessionId, localId })
        }
        dispatch({
          type: 'chatNotice',
          sessionId,
          text: err instanceof ApiError ? err.message : String(err)
        })
        throw err
      }
    },
    [updateQueuedFollowUps]
  )

  const stop = useCallback(() => {
    const chat = chatRef.current
    if (!chat) return
    stoppedSessions.current.add(chat.sessionId)
    api.abort(chat.sessionId).catch(() => {})
  }, [])

  /** Send one queued follow-up now: steer an active run, else start a prompt. */
  const sendQueuedNow = useCallback(
    (id: string) => {
      const item = queuedFollowUpsRef.current.find((pending) => pending.id === id)
      if (!item) return
      updateQueuedFollowUps((current) => current.filter((pending) => pending.id !== id))
      const target = chats.current[item.sessionId]
      const busy = !!target && (target.running || target.awaitingStart)
      const fail = (err: unknown): void => {
        dispatch({ type: 'rollbackLocalUser', sessionId: item.sessionId, localId: item.id })
        // Keep the message in the queue so the user can try again.
        updateQueuedFollowUps((current) => [item, ...current])
        dispatch({
          type: 'chatNotice',
          sessionId: item.sessionId,
          text: err instanceof Error ? err.message : String(err)
        })
      }
      // The bubble appears now because the message is being sent now.
      dispatch({ type: 'localUser', sessionId: item.sessionId, localId: item.id, content: item.content })
      if (busy) {
        api.steer(item.sessionId, item.content).catch(fail)
      } else {
        api.prompt(item.sessionId, item.content).catch(fail)
      }
    },
    [updateQueuedFollowUps]
  )

  /** Drop one queued follow-up. It has no transcript bubble yet. */
  const removeQueued = useCallback(
    (id: string) => {
      updateQueuedFollowUps((current) => current.filter((pending) => pending.id !== id))
    },
    [updateQueuedFollowUps]
  )

  const compact = useCallback(() => {
    const chat = chatRef.current
    if (!chat) return
    api.compact(chat.sessionId).catch((err) => {
      dispatch({ type: 'notice', text: err instanceof Error ? err.message : String(err) })
    })
  }, [])

  const changeModel = useCallback(
    async (provider: string, model: string) => {
      const chat = chatRef.current
      if (!chat) return
      try {
        const result = await api.setModel(chat.sessionId, provider, model)
        dispatch({ type: 'model', model: `${provider}/${model}` })
        dispatch({ type: 'effort', sessionId: chat.sessionId, effort: result.effort })
      } catch (err) {
        dispatch({ type: 'notice', text: err instanceof Error ? err.message : String(err) })
      }
    },
    []
  )

  // Live-refreshes one provider's model list from its /v1/models endpoint and
  // merges the discovered IDs into the provider list state. Failures are
  // silent: the catalog-backed list stays usable on its own.
  const discoverModels = useCallback((name: string) => {
    void api
      .discoverProviderModels(name)
      .then(async () => dispatch({ type: 'providers', providers: await api.providers() }))
      .catch(() => {})
  }, [])

  const changeEffort = useCallback(
    async (effort: ReasoningEffort) => {
      const chat = chatRef.current
      if (!chat) return
      const previous = chat.effort
      dispatch({ type: 'effort', sessionId: chat.sessionId, effort })
      try {
        const result = await api.setEffort(chat.sessionId, effort)
        dispatch({ type: 'effort', sessionId: chat.sessionId, effort: result.effort })
      } catch (err) {
        dispatch({ type: 'effort', sessionId: chat.sessionId, effort: previous })
        dispatch({ type: 'chatNotice', sessionId: chat.sessionId, text: err instanceof Error ? err.message : String(err) })
      }
    },
    []
  )

  // Stable wrappers so the memoised composer is never handed a fresh arrow on
  // a streaming delta.
  const setEffort = useCallback((effort: ReasoningEffort) => void changeEffort(effort), [changeEffort])
  const dismissChatNotice = useCallback(() => dispatch({ type: 'notice', text: null }), [])

  // Every handler below is a stable reference: they are re-created only when
  // their real dependencies move, never when a streaming delta lands. Without
  // this the memoised Composer/TopBar/TabBar receive fresh arrows every frame
  // and re-render anyway, which is what made the old `memo()` calls no-ops.
  const toggleDebug = useCallback(() => setDebugOpen((value) => !value), [])
  const closeDebug = useCallback(() => setDebugOpen(false), [])
  const openGitWindow = useCallback(() => setGitWindowOpen(true), [])
  const closeGitWindow = useCallback(() => setGitWindowOpen(false), [])
  const openHelp = useCallback(() => setModal('help'), [])
  const closeModal = useCallback(() => setModal(null), [])
  // A file path from a message, tree row or markdown link becomes a dock tab.
  // Relative paths resolve against the active session; the tab keeps its cwd so
  // it still previews correctly after switching sessions.
  const openFileTab = useCallback((rawPath: string, cwdOverride?: string) => {
    const cwd = cwdOverride ?? chatRef.current?.cwd
    if (!cwd) return
    const path = rawPath.trim().replace(/\\/g, '/').replace(/^\.\//, '')
    if (!path) return
    const id = `file:${cwd}:${path}`
    setFileTabs((current) =>
      current.some((tab) => tab.id === id)
        ? current
        : [...current, { id, cwd, path, name: baseName(path) }]
    )
    setDockActive(id)
  }, [])
  const closeFileTab = useCallback((id: string) => {
    const index = fileTabs.findIndex((tab) => tab.id === id)
    if (index < 0) return
    const next = fileTabs.filter((tab) => tab.id !== id)
    setFileTabs(next)
    if (dockActive === id) {
      setDockActive(
        next[Math.max(0, index - 1)]?.id ?? (filesOpen ? 'files' : gitOpen ? 'git' : subagentsOpen ? 'subagents' : '')
      )
    }
  }, [dockActive, fileTabs, filesOpen, gitOpen, subagentsOpen])
  const addDockTab = useCallback((kind: 'files' | 'git' | 'subagents') => {
    if (kind === 'files') setFilesOpen(true)
    else if (kind === 'git') setGitOpen(true)
    else {
      setSubagentsOpen(true)
      setSubagentDetail(null)
    }
    setDockActive(kind)
  }, [])
  const closeDockTab = useCallback((id: string) => {
    if (id === 'git') closeGit()
    else if (id === 'subagents') closeSubagents()
    else if (id === 'files') closeFiles()
    else closeFileTab(id)
  }, [closeGit, closeSubagents, closeFiles, closeFileTab])
  const closeSettings = useCallback(() => setView('content'), [])
  const dismissHomeNotice = useCallback(() => setHomeNotice(null), [])
  const focusTab = useCallback((id: string) => {
    // Picking a tab is an explicit "show me this session", so it also leaves
    // the sessions browser if that is what the content pane is showing.
    setSessionsOpen(false)
    dispatch({ type: 'focusChat', sessionId: id })
  }, [])
  const closeTab = useCallback((id: string) => dispatch({ type: 'closeTab', sessionId: id }), [])

  // Title/rename read the session list at call time (via sessionsRef) instead
  // of being rebuilt from `state.sessions` on every render.
  const topBarTitle = useMemo(() => {
    const id = chat?.sessionId
    if (!id) return undefined
    const session = state.sessions.find((s) => s.id === id)
    return session?.title || session?.preview
  }, [state.sessions, chat?.sessionId])

  // Sidebar rows no longer carry an age, so the session menu shows it.
  const topBarModified = useMemo(() => {
    const id = chat?.sessionId
    if (!id) return undefined
    return state.sessions.find((s) => s.id === id)?.modified
  }, [state.sessions, chat?.sessionId])

  const renameActiveSession = useCallback(() => {
    const id = chatRef.current?.sessionId
    if (!id) return
    const session = sessionsRef.current.find((s) => s.id === id)
    setRenameTarget({ id, title: session?.title || session?.preview || '' })
  }, [])

  // The server rejects a tools change with ErrBusy while a run is in flight
  // (the registry swap must not land mid-turn), so refuse it here too rather
  // than letting the user stage toggles that cannot be saved.
  const applyTools = useCallback((disabled: string[]) => {
    const chat = chatRef.current
    if (!chat) return
    dispatch({
      type: 'chatNotice',
      sessionId: chat.sessionId,
      text: disabled.length === 0 ? 'All tools enabled.' : `Tools updated globally: ${disabled.length} disabled.`
    })
  }, [])

  const handleCommand = useCallback(async (name: CommandName, argument: string) => {
    const chat = chatRef.current
    if (name === 'help') {
      if (argument) dispatch({ type: 'notice', text: argument })
      setModal('help')
      return
    }
    // Checked before the `!chat` bail: /tools is reachable from the home
    // composer too, where it needs an explanation rather than silence.
    if (name === 'tools') {
      if (!chat) {
        dispatch({ type: 'notice', text: 'Open a chat to change tools.' })
        return
      }
      if (chat.running) {
        dispatch({ type: 'notice', text: 'Stop the active run before changing tools.' })
        return
      }
      setModal('tools')
      return
    }
    if (!chat) return
    if (name === 'clear') { dispatch({ type: 'clearVisible' }); return }
    if (name === 'compact') {
      if (chat.running) dispatch({ type: 'notice', text: 'Stop the active run before compacting context.' })
      else compact()
    }
  }, [compact])

  const renameSession = useCallback((id: string, currentTitle: string) => {
    setRenameTarget({ id, title: currentTitle })
  }, [])

  const saveSessionRename = useCallback(async (title: string) => {
    if (!renameTarget) return
    await api.renameSession(renameTarget.id, title)
    await refreshSessions()
  }, [refreshSessions, renameTarget])

  const archiveSession = useCallback((id: string) => {
    setSessionPreferences((current) => ({ ...current, [id]: { ...current[id], archived: true } }))
    if (chatRef.current?.sessionId === id) dispatch({ type: 'home' })
  }, [])

  const archiveActiveSession = useCallback(() => {
    const id = chatRef.current?.sessionId
    if (id) archiveSession(id)
  }, [archiveSession])

  const restoreSession = useCallback((id: string) => {
    setSessionPreferences((current) => ({ ...current, [id]: { ...current[id], archived: false } }))
  }, [])

  const archivedSessions = useMemo(
    () => state.sessions.filter((session) => sessionPreferences[session.id]?.archived),
    [sessionPreferences, state.sessions]
  )

  const pinSession = useCallback((id: string, pinned: boolean) => {
    setSessionPreferences((current) => ({ ...current, [id]: { ...current[id], pinned } }))
  }, [])

  const pinnedKey = useMemo(
    () =>
      Object.entries(sessionPreferences)
        .filter(([, pref]) => pref.pinned)
        .map(([id]) => id)
        .sort()
        .join(','),
    [sessionPreferences]
  )
  const pinnedSessionIds = useMemo(() => new Set(pinnedKey ? pinnedKey.split(',') : []), [pinnedKey])

  const archivedSessionIds = useMemo(
    () => new Set(archivedSessions.map((session) => session.id)),
    [archivedSessions]
  )

  // Keyed through a string so the Set keeps its identity while chats churn on
  // every streaming event; memoized panes (Sidebar, TabBar) then skip
  // re-rendering for deltas that do not change which sessions are running.
  const runningKey = useMemo(
    () =>
      Object.values(state.chats)
        .filter((c) => c.running)
        .map((c) => c.sessionId)
        .sort()
        .join(','),
    [state.chats]
  )
  const runningIds = useMemo(() => new Set(runningKey ? runningKey.split(',') : []), [runningKey])

  // Background subagents outlive the turn that launched them, so the active
  // session is the only scope that answers "what is this session doing now".
  // subagentTaskList is memoized on chat identity, so this is free per token.
  const subagentTasks = chat ? subagentTaskList(chat) : NO_SUBAGENTS
  const runningSubagents = subagentTasks.reduce((n, t) => (t.state === 'running' ? n + 1 : n), 0)
  // Same string-key trick for the folder list: `chats` churns on every delta,
  // but which folders the tabs point at only changes when a tab moves, so the
  // array handed to useDiffStats keeps its identity mid-stream.
  const tabCwdKey = useMemo(
    () => state.tabOrder.map((id) => state.chats[id]?.cwd).filter((cwd): cwd is string => !!cwd).join('\n'),
    [state.tabOrder, state.chats]
  )
  const tabCwds = useMemo(() => (tabCwdKey ? tabCwdKey.split('\n') : NO_CWDS), [tabCwdKey])
  const diffStats = useDiffStats(tabCwds, preferences.tabDiffCounts, runningKey)
  // Projections handed to memoised children. Each is rebuilt only when its
  // inputs really change, so a streaming delta leaves their identity alone.
  const queuedFollowUpItems = useMemo(
    () =>
      chat
        ? queuedFollowUps
            .filter((pending) => pending.sessionId === chat.sessionId)
            .map(({ id, label, content }): QueuedFollowUpItem => ({ id, label, content }))
        : NO_QUEUED,
    [queuedFollowUps, chat?.sessionId]
  )
  const recentSessions = useMemo(
    () => state.sessions.filter((session) => !archivedSessionIds.has(session.id)).slice(0, 6),
    [state.sessions, archivedSessionIds]
  )

  // The detail's task, resolved live by key. Undefined (tab closed, session
  // switched) falls the panel back to its list rather than a stale snapshot.
  const subagentDetailTask =
    subagentDetail && chat ? subagentTaskIndex(chat).get(subagentDetail.key) : undefined

  const dockCwd = chat?.cwd ?? state.homeCwd ?? null
  const dockTabs: DockTab[] = [
    ...(filesOpen ? [{ id: 'files', kind: 'files' as const, label: 'Files' }] : []),
    ...(gitOpen ? [{ id: 'git', kind: 'git' as const, label: 'Git' }] : []),
    ...(subagentsOpen ? [{ id: 'subagents', kind: 'subagents' as const, label: 'Subagents' }] : []),
    ...fileTabs.map((tab) => ({
      id: tab.id,
      kind: 'file' as const,
      label: tab.name,
      path: tab.path,
      cwd: tab.cwd
    }))
  ]
  const dockActiveId = dockTabs.some((tab) => tab.id === dockActive) ? dockActive : dockTabs[0]?.id ?? ''
  const activeDockTab = dockTabs.find((tab) => tab.id === dockActiveId)
  const dockOpen = dockTabs.length > 0
  const wasDockOpen = useRef(dockOpen)
  // Opening or closing the last right-dock tab tweens its width, which reflows
  // the transcript and repaints the shell just like the sidebar toggle. Mask
  // the expensive backdrop blur/grain for the length of that tween.
  useEffect(() => {
    if (wasDockOpen.current === dockOpen) return
    wasDockOpen.current = dockOpen
    startChromeAnimation(240)
  }, [dockOpen])

  // Palette contents are app capabilities, not palette knowledge: every entry
  // routes to something this component already owns. Keyed on the booleans
  // that actually change availability, so streaming does not rebuild the list.
  const chatId = chat?.sessionId ?? null
  const chatRunning = !!chat?.running
  const chatHasItems = !!chat?.items.length
  const paletteCommands = useMemo<PaletteCommand[]>(() => {
    const list: PaletteCommand[] = [
      { id: 'new-task', label: 'Start a new task', hint: formatCombo('mod+n'), run: goHome },
      { id: 'settings', label: 'Open settings', hint: formatCombo('mod+,'), run: openSettings },
      tabMode
        ? {
            id: 'sessions',
            label: sessionsOpen ? 'Close sessions page' : 'Open sessions page',
            hint: formatCombo('mod+b'),
            run: toggleSessions
          }
        : { id: 'toggle-sidebar', label: 'Toggle sidebar', hint: formatCombo('mod+b'), run: toggleSidebar },
      { id: 'commands', label: 'Commands reference', hint: formatCombo('mod+/'), run: openHelp },
      { id: 'files', label: 'Toggle files panel', run: toggleFiles },
      { id: 'git', label: 'Toggle source control panel', run: toggleGit },
      { id: 'git-window', label: 'Open source control window', hint: formatCombo('mod+shift+g'), run: openGitWindow },
      { id: 'debug', label: 'Toggle LLM debug panel', hint: formatCombo('mod+j'), run: toggleDebug }
    ]
    if (chatId) {
      list.push(
        { id: 'subagents', label: 'Toggle subagents panel', hint: formatCombo('mod+shift+a'), run: toggleSubagents },
        { id: 'model', label: 'Choose model', hint: formatCombo('mod+m'), run: () => composerModelPicker.current?.() }
      )
      if (chatRunning) {
        list.push({ id: 'stop', label: 'Stop the active run', hint: formatCombo('mod+.'), run: stop })
      } else if (chatHasItems) {
        list.push({ id: 'compact', label: 'Compact context', hint: formatCombo('mod+shift+c'), run: compact })
      }
    }
    return list
  }, [chatId, chatRunning, chatHasItems, compact, goHome, openGitWindow, openHelp, openSettings, stop, toggleDebug, toggleFiles, toggleGit, tabMode, sessionsOpen, toggleSessions, toggleSidebar, toggleSubagents])

  const paletteSessions = useMemo(
    () => state.sessions.filter((session) => !archivedSessionIds.has(session.id)),
    [state.sessions, archivedSessionIds]
  )

  // Map each global shortcut id to the callback that should run. Held in a ref
  // so the keydown listener (subscribed once) always calls the latest closures
  // without resubscribing on every state change.
  const shortcutsRef = useRef<Partial<Record<ShortcutId, (() => void) | null>>>({})
  shortcutsRef.current = {
    newTask: goHome,
    commandPalette: togglePalette,
    findInTranscript: () => transcriptFind.current?.(),
    toggleSidebar: toggleNavigation,
    openSettings,
    focusComposer: () => composerFocus.current?.(),
    stop: () => { if (chat?.running) stop() },
    compact: () => { if (chat && !chat.running) compact() },
    modelPicker: () => composerModelPicker.current?.(),
    toggleDebug: () => setDebugOpen((value) => !value),
    toggleGitWindow: () => setGitWindowOpen((value) => !value),
    toggleSubagents: () => { if (chat) toggleSubagents() },
    closeTab: () => { if (chat) dispatch({ type: 'closeTab', sessionId: chat.sessionId }) },
    switchTab1: () => { const id = state.tabOrder[0]; if (id) focusTab(id) },
    switchTab2: () => { const id = state.tabOrder[1]; if (id) focusTab(id) },
    switchTab3: () => { const id = state.tabOrder[2]; if (id) focusTab(id) },
    switchTab4: () => { const id = state.tabOrder[3]; if (id) focusTab(id) },
    switchTab5: () => { const id = state.tabOrder[4]; if (id) focusTab(id) },
    switchTab6: () => { const id = state.tabOrder[5]; if (id) focusTab(id) },
    switchTab7: () => { const id = state.tabOrder[6]; if (id) focusTab(id) },
    switchTab8: () => { const id = state.tabOrder[7]; if (id) focusTab(id) },
    switchTab9: () => { const id = state.tabOrder[8]; if (id) focusTab(id) },
    commands: () => setModal('help')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // The palette owns every key while it is open (arrows, enter, escape);
      // nothing global may fire behind it.
      if (paletteRef.current) return
      // Pause global shortcuts while a modal dialog is open so its own Esc
      // handling and focus stay predictable.
      if (modalRef.current !== null || renameRef.current !== null) return
      // Esc dismisses the current notice (same as the ✕ on the notice tab).
      if (e.key === 'Escape' && noticeRef.current) {
        dispatch({ type: 'notice', text: null })
        return
      }
      const id = matchShortcut(e)
      if (!id) return
      const handler = shortcutsRef.current[id]
      if (!handler) return
      e.preventDefault()
      handler()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <MotionConfig reducedMotion={preferences.reducedMotion ? 'always' : 'user'}>
    <FileNavigationProvider value={openFileTab}>
    <div className="app-shell flex h-screen w-full overflow-hidden">
      {!tabMode && (
        <Sidebar
          sessions={state.sessions}
          projects={projectList}
          activeId={chat?.sessionId ?? null}
          runningIds={runningIds}
          onOpen={openSession}
          onCompose={composeIn}
          onAddProject={addProject}
          onHome={goHome}
          collapsed={sidebarCollapsed}
          onToggle={toggleSidebar}
          settingsOpen={view === 'settings'}
          onSettings={toggleSettings}
          onHelp={openHelp}
          appName={normalizeAppName(preferences.appName)}
          archivedSessionIds={archivedSessionIds}
          onRename={renameSession}
          onArchive={archiveSession}
          pinnedSessionIds={pinnedSessionIds}
          onPin={pinSession}
          onRestore={restoreSession}
          sidebarVariant={preferences.sidebarVariant}
          runIndicator={preferences.runIndicator}
          sidebarRunColor={preferences.sidebarRunColor}
        />
      )}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Floating top bar: transparent over the canvas while a sidebar is
            present, with a hairline seam only when the tab strip owns the
            window chrome. The drag region and window-control clearance stay. */}
        <div
          className={cn(
            'drag-region app-topstrip relative flex h-11 shrink-0 items-center gap-2 overflow-visible pl-2',
            tabMode && 'border-b border-border-seam',
            'pr-[140px]'
          )}
          onDoubleClick={(e) => {
            // Tabs, buttons and inputs own their double-clicks — only empty
            // titlebar area toggles maximize, like a native caption.
            if ((e.target as HTMLElement).closest('button, input, textarea, select, a, [role="button"]')) return
            window.myagent.toggleMaximizeWindow().catch(() => {})
          }}
        >
          <AnimatePresence initial={false}>
            {!tabMode && sidebarCollapsed && (
              <motion.button
                key="expand-sidebar"
                type="button"
                className="no-drag sidebar-icon-btn absolute left-2 top-1 z-10 grid size-7 place-items-center text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Expand sidebar"
                title="Expand sidebar"
                initial={{ opacity: 0, scale: 0.86 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  transition: { duration: 0.16, delay: 0.06, ease: 'easeOut' }
                }}
                exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.08, ease: 'easeIn' } }}
                onClick={toggleSidebar}
              >
                <LayoutAlignRight size={16} strokeWidth={1.8} />
              </motion.button>
            )}
          </AnimatePresence>
          {tabMode && (
            <span className="flex shrink-0 select-none items-center pl-2">
              <span className="wordmark truncate text-foreground">
                {normalizeAppName(preferences.appName)}
              </span>
            </span>
          )}
          {tabMode ? (
            <>
              <button
                type="button"
                aria-label="Sessions"
                aria-pressed={sessionsOpen}
                title={sessionsOpen ? `Close sessions (${formatCombo('mod+b')})` : `Sessions (${formatCombo('mod+b')})`}
                onClick={toggleSessions}
                className={cn(
                  'no-drag ml-1 grid size-7 shrink-0 place-items-center rounded-md outline-none',
                  'transition-colors duration-[var(--duration-instant)] focus-visible:ring-2 focus-visible:ring-ring',
                  sessionsOpen
                    ? 'bg-selected text-foreground'
                    : 'text-muted-foreground hover:bg-hover hover:text-foreground'
                )}
              >
                <ListIcon size={16} strokeWidth={1.8} />
              </button>
              <TabBar
                tabOrder={state.tabOrder}
                chats={state.chats}
                sessions={state.sessions}
                activeId={state.activeId}
                runningIds={runningIds}
                appName={normalizeAppName(preferences.appName)}
                runIndicator={preferences.runIndicator}
                runIndicatorColor={runIndicatorColorValue(preferences.sidebarRunColor)}
                pinnedIds={pinnedSessionIds}
                diffStats={preferences.tabDiffCounts ? diffStats : undefined}
                onSelect={focusTab}
                onClose={closeTab}
                onNew={goHome}
              />
            </>
          ) : (
            // With the rail carrying navigation, the strip's remaining job is
            // to say which session the window is showing. Collapsed, the rail
            // leaves only the expand toggle, so the trail slides clear of it.
            <div
              className={cn(
                'flex min-w-0 flex-1 items-center gap-2 transition-[padding] duration-200 ease-[var(--ease-smooth-out)]',
                sidebarCollapsed ? 'pl-10' : 'pl-1'
              )}
            >
              {chat && (
                <>
                  <span className="h-4 w-px shrink-0 bg-border/70" aria-hidden />
                  <ProjectAvatar cwd={chat.cwd} size={14} />
                  <span
                    className="flex min-w-0 select-none items-baseline text-ui-caption"
                    title={topBarTitle ? `${baseName(chat.cwd)} / ${topBarTitle}` : baseName(chat.cwd)}
                  >
                    {topBarTitle ? (
                      <>
                        <span className="min-w-0 truncate font-medium text-muted-foreground">{baseName(chat.cwd)}</span>
                        <Slash gap={4} />
                        <span className="min-w-0 truncate font-medium text-foreground">{topBarTitle}</span>
                      </>
                    ) : (
                      <span className="min-w-0 truncate font-medium text-foreground">{baseName(chat.cwd)}</span>
                    )}
                  </span>
                </>
              )}
            </div>
          )}
          {chat && (
            <div className="no-drag ml-auto flex shrink-0 items-center gap-2">
              <div className="h-5 w-px shrink-0 bg-border/60" aria-hidden />
              <OpenWith cwd={chat.cwd} />
            </div>
          )}
          <TopBar
            chat={chat}
            title={topBarTitle}
            modified={topBarModified}
            onCompact={compact}
            onRename={renameActiveSession}
            onArchive={archiveActiveSession}
            onToggleDebug={toggleDebug}
            debugOpen={debugOpen}
            onToggleGit={toggleGit}
            gitOpen={gitOpen && dockActiveId === 'git'}
            onOpenGitWindow={openGitWindow}
            onToggleFiles={toggleFiles}
            filesOpen={filesOpen && dockActiveId === 'files'}
            onToggleSubagents={toggleSubagents}
            subagentsOpen={subagentsOpen && dockActiveId === 'subagents'}
            runningSubagents={runningSubagents}
            onSettings={toggleSettings}
            settingsOpen={view === 'settings'}
            onHelp={openHelp}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1">
        <div className="main-panel relative flex min-w-0 flex-1 overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <AnimatePresence mode="popLayout">
        <motion.div
          key={tabMode && sessionsOpen ? 'sessions-page' : chat ? `chat-${chat.sessionId}` : 'home'}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          variants={bloomPanel}
          initial="initial"
          animate="animate"
          exit="exit"
        >
        {tabMode && sessionsOpen ? (
          <SessionsPage
            sessions={state.sessions}
            projects={projectList}
            activeId={chat?.sessionId ?? null}
            initialCwd={chat?.cwd ?? state.homeCwd ?? null}
            runningIds={runningIds}
            pinnedIds={pinnedSessionIds}
            archivedIds={archivedSessionIds}
            runIndicator={preferences.runIndicator}
            sidebarRunColor={preferences.sidebarRunColor}
            onOpen={openSession}
            onCompose={composeIn}
            onAddProject={addProject}
            onClose={closeSessions}
            onRename={renameSession}
            onPin={pinSession}
            onArchive={archiveSession}
            onRestore={restoreSession}
          />
        ) : chat ? (
          <>
            <ChatErrorBoundary key={chat.sessionId}>
              <Chat key={chat.sessionId} chat={chat} autoScroll={preferences.autoScroll} messageSize={preferences.messageSize} userMessageVariant={preferences.userMessageVariant} toolActivityDisplay={preferences.toolActivityDisplay} compactSummary={preferences.compactTurnSummary} workingOrb={preferences.workingOrb} onOpenSubagent={openSubagent} />
            </ChatErrorBoundary>
            <div className="composer-dock shrink-0 px-4 pb-3 pt-2 sm:px-6">
              <Composer
                running={chat.running}
                onSend={send}
                onStop={stop}
                model={chat.model}
                providers={state.providers}
                onModel={changeModel}
                onDiscoverModels={discoverModels}
                effort={chat.effort}
                onSetEffort={setEffort}
                sendOnEnter={preferences.sendOnEnter}
                modelSelectorVariant={preferences.modelSelectorVariant}
                effortSelectorVariant={preferences.effortSelectorVariant}
                composerVariant={preferences.composerVariant}
                projects={projectList}
                onSelectProject={composeIn}
                onAddProject={addProject}
                onRemoveProject={removeProject}
                queuedFollowUps={queuedFollowUpItems}
                onSendQueued={sendQueuedNow}
                onRemoveQueued={removeQueued}
                notice={chat.notice}
                onDismissNotice={dismissChatNotice}
                onCommand={handleCommand}
                contextSessionId={chat.sessionId}
                contextRevision={chat.items.length + chat.lastTokens}
                subagentTasks={preferences.subagentsChip ? subagentTasks : NO_SUBAGENTS}
                onOpenSubagent={openSubagent}
                cwd={chat.cwd}
                compact={chat.items.length > 0 || chat.streaming != null || chat.running || chat.awaitingStart}
              />
            </div>
            {/* debug-panel: LLM request/retry timeline drawer */}
            <DebugPanel sessionId={chat.sessionId} open={debugOpen} onClose={closeDebug} />
          </>
        ) : (
          <Home
            loading={state.loading || state.conn === 'starting'}
            fatal={state.fatal}
            projects={projectList}
            selected={state.homeCwd}
            appName={normalizeAppName(preferences.appName)}
            onSelect={selectHomeCwd}
            onAddProject={addProject}
            onRemoveProject={removeProject}
            onSend={homeSend}
            onRetry={bootstrap}
            providers={state.providers}
            onDiscoverModels={discoverModels}
            notice={homeNotice}
            onDismissNotice={dismissHomeNotice}
            sendOnEnter={preferences.sendOnEnter}
            modelSelectorVariant={preferences.modelSelectorVariant}
            effortSelectorVariant={preferences.effortSelectorVariant}
            composerVariant={preferences.composerVariant}
            onCommand={handleCommand}
            recentSessions={recentSessions}
            onOpenSession={openSession}
            onSettings={toggleSettings}
          />
        )}
        </motion.div>
        </AnimatePresence>

        <StatusBar
          conn={state.conn}
          detail={state.connDetail}
          version={state.serverVersion}
          chat={chat}
        />
        </div>

        <RightDock
          open={dockOpen}
          tabs={dockTabs}
          activeId={dockActiveId}
          onActivate={setDockActive}
          onClose={closeDockTab}
          onAdd={addDockTab}
        >
          {activeDockTab?.kind === 'file' ? (
            <FilePreview
              key={activeDockTab.id}
              cwd={activeDockTab.cwd ?? dockCwd ?? ''}
              path={activeDockTab.path ?? ''}
              name={activeDockTab.label}
              onOpenFile={openFileTab}
            />
          ) : activeDockTab?.kind === 'git' ? (
            <Suspense fallback={<PanelFallback />}>
              <GitPanel
                key={chat?.cwd ?? 'none'}
                cwd={chat?.cwd ?? null}
                onClose={closeGit}
                onExpand={openGitWindow}
              />
            </Suspense>
          ) : activeDockTab?.kind === 'subagents' ? (
            <SubagentPanel
              key={chat?.sessionId ?? 'none'}
              tasks={subagentTasks}
              onOpen={openSubagent}
              detailTask={subagentDetailTask}
              detailLaunchError={subagentDetail?.launchError}
              onBack={closeSubagentDetail}
              onShowInConversation={showSubagentInConversation}
            />
          ) : activeDockTab?.kind === 'files' ? (
            <FileTree
              cwd={dockCwd}
              activePath={fileTabs.find((tab) => tab.id === dockActiveId)?.path}
              onOpenFile={openFileTab}
            />
          ) : null}
        </RightDock>
        </div>
        </div>
      </main>
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            commands={paletteCommands}
            sessions={paletteSessions}
            projects={projectList}
            runningIds={runningIds}
            onOpenSession={(id) => void openSession(id)}
            onCompose={composeIn}
            onAddProject={addProject}
            onClose={closePalette}
          />
        </Suspense>
      )}
      {/* The window controls move into the source-control window while it is
          open, so exactly one set exists and it stays above whatever is on top. */}
      {!gitWindowOpen && <WindowControls />}
      <AnimatePresence>
        {gitWindowOpen && (
          <Suspense fallback={<ScreenFallback />}>
            <GitWindow
              key="git-window"
              projects={projectList}
              initialCwd={chat?.cwd ?? state.homeCwd ?? null}
              onClose={closeGitWindow}
            />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {view === 'settings' && (
          <Suspense fallback={<ScreenFallback />}>
          <Settings
            key="settings-modal"
            preferences={preferences}
            onChange={(patch) => setPreferences((current) => ({ ...current, ...patch }))}
            conn={state.conn}
            detail={state.connDetail}
            serverVersion={state.serverVersion}
            onReconnect={bootstrap}
            archivedSessions={archivedSessions}
            onOpenArchived={openSession}
            onRestore={restoreSession}
            providers={state.providers}
            onSaveProvider={async (input) => { const providers = await api.saveProvider(input); dispatch({ type: 'providers', providers }) }}
            onDeleteProvider={async (name) => { const providers = await api.deleteProvider(name); dispatch({ type: 'providers', providers }) }}
            onDefaultProvider={async (name, model) => { const providers = await api.setDefaultProvider(name, model); dispatch({ type: 'providers', providers }) }}
            onDiscoverProvider={async (name, apiKey) => { const models = await api.discoverProviderModels(name, apiKey); const providers = await api.providers(); dispatch({ type: 'providers', providers }); return models }}
            onClose={closeSettings}
          />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {modal === 'help' && (
          <Suspense fallback={null}>
            <CommandModal key="help" onClose={closeModal} />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {modal === 'tools' && chat && (
          <Suspense fallback={null}>
            <ToolsModal key="tools" sessionId={chat.sessionId} onClose={closeModal} onSaved={applyTools} />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {renameTarget && (
          <Suspense fallback={null}>
            <RenameSessionModal key="rename" initialTitle={renameTarget.title} onClose={() => setRenameTarget(null)} onSave={saveSessionRename} />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {projectPickerOpen && (
          <Suspense fallback={null}>
            <FolderPicker
              key="folder-picker"
              startPath={state.homeCwd ?? projectList[0]?.cwd ?? null}
              onClose={() => setProjectPickerOpen(false)}
              onSelect={chooseProject}
            />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
    </FileNavigationProvider>
    </MotionConfig>
  )
}
