import { useState } from 'react'
import { motion } from 'motion/react'
import { AiBrain01, Archive01, ArchiveRestore, Cancel01, InformationCircle, Keyboard01, LayoutAlignLeft, Message01, PaintBoard, Search01 } from './ui/icons'
import type { ConnState } from '../state'
import { THEMES, INTERFACE_FONTS, normalizeAppName, normalizeFontSize, type ThemeId, type Preferences, type ThemePreference, type MessageSize, type UserMessageVariant, type InterfaceFont, type ToolActivityDisplay, type ModelSelectorVariant, type ComposerVariant, type EffortSelectorVariant, type SidebarVariant, type RunIndicatorStyle, type SidebarRunColor, type OrbVariant, ORB_VARIANTS } from '../preferences'
import type { ProviderInput, ProvidersInfo, SessionMeta } from '../../../shared/protocol'
import { cn } from '../util'
import { Switch } from './ui/switch'
import { SettingsModal } from './ui/settings-modal'
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from './ui/select'
import { shortcuts, shortcutCategories, formatCombo } from '../shortcuts'
import ProviderManager from './ProviderManager'
import Orb from './Orb'
import { SettingsHeader, SettingsRow, SettingsSection, SETTINGS_PAGE_CLASS } from './SettingsKit'

interface Props {
  preferences: Preferences
  onChange(patch: Partial<Preferences>): void
  conn: ConnState
  detail?: string
  serverVersion?: string
  onReconnect(): void
  archivedSessions: SessionMeta[]
  onOpenArchived(id: string): void
  onRestore(id: string): void
  providers: ProvidersInfo
  onSaveProvider(input: ProviderInput): Promise<void>
  onDeleteProvider(name: string): Promise<void>
  onDefaultProvider(name: string, model: string): Promise<void>
  onDiscoverProvider(name: string, apiKey: string): Promise<string[]>
  onClose?(): void
}

const themes: Array<{ value: ThemePreference; title: string }> = [
  { value: 'system', title: 'System' },
  { value: 'dark', title: 'Dark' },
  { value: 'light', title: 'Light' }
]

const themeOptions: Array<{ value: ThemeId; title: string }> = THEMES.map((theme) => ({
  value: theme.id,
  title: theme.name
}))

const fontOptions: Array<{ value: InterfaceFont; title: string; detail: string }> = INTERFACE_FONTS.map((font) => ({
  value: font.id,
  title: font.name,
  detail: ''
}))

const sizes: Array<{ value: MessageSize; title: string; detail: string }> = [
  { value: 'compact', title: 'Compact', detail: 'Tighter line spacing, more in view' },
  { value: 'default', title: 'Default', detail: 'Balanced reading scale' },
  { value: 'large', title: 'Large', detail: 'Comfortable presentation' }
]

const userMessageVariants: Array<{ value: UserMessageVariant; title: string; detail: string }> = [
  { value: 'centered', title: 'Centered', detail: 'Full-width message block in the transcript' },
  { value: 'legacy', title: 'Legacy bubble', detail: 'The original right-aligned message bubble' }
]

const toolDisplays: Array<{ value: ToolActivityDisplay; title: string; detail: string }> = [
  { value: 'expanded', title: 'Expanded', detail: 'Every tool execution as its own card' },
  { value: 'compact', title: 'Compact', detail: 'Tools inline while running; fold when done' },
  { value: 'hidden', title: 'Hidden', detail: 'Quiet chat stream; only show failures' }
]

const composerVariants: Array<{ value: ComposerVariant; title: string; detail: string }> = [
  { value: 'classic', title: 'Classic', detail: 'Model, effort and attach live inside the input card' },
  { value: 'footer', title: 'Footer', detail: 'Input card above a bar with permissions, project, branch and model' }
]

const modelSelectorVariants: Array<{ value: ModelSelectorVariant; title: string; detail: string }> = [
  { value: 'compact', title: 'Compact', detail: 'Classic dropdown with search and provider cycler' },
  { value: 'gallery', title: 'Gallery', detail: 'Provider rail with Quick Search and radio rows' }
]

const effortSelectorVariants: Array<{ value: EffortSelectorVariant; title: string; detail: string }> = [
  { value: 'slider', title: 'Slider', detail: 'Single rail — drag or step through every reasoning level' },
  { value: 'chips', title: 'Chips', detail: 'Click the control to cycle levels; right-click opens the JellyRadio row with every level visible' }
]

const sidebarVariants: Array<{ value: SidebarVariant; title: string; detail: string }> = [
  { value: 'inbox', title: 'Inbox', detail: 'Flat filtered list with project picker and live-run pinning' },
  { value: 'grouped', title: 'Grouped', detail: 'All folders in one place with expandable project sections' }
]

/** A flat settings row whose control is the app's own select. The section label
 *  already names the setting, so the row carries only the selected option's
 *  explanation rather than repeating that name twice. */
function SelectRow<T extends string>({
  title,
  options,
  current,
  onSelect
}: {
  title: string
  options: ReadonlyArray<{ value: T; title: string; detail?: string }>
  current: T
  onSelect(value: T): void
}): JSX.Element {
  const active = options.find((item) => item.value === current)
  return (
    <SettingsRow
      title={title}
      description={active?.detail}
      control={
        <div className="w-48 shrink-0">
          <Select
            value={current}
            onValueChange={(value) => {
              if (value != null) onSelect(value as T)
            }}
            items={options.map((item) => ({ value: item.value, label: item.title }))}
            modal={false}
          >
            <SelectTrigger aria-label={title} size="sm" className="h-8 rounded-md text-ui-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectPopup className="w-64">
              {options.map((item) => (
                <SelectItem key={item.value} value={item.value} label={item.title}>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-ui-sm font-medium text-foreground">{item.title}</span>
                    <span className="text-pretty text-ui-xs leading-snug text-foreground-subtle">{item.detail}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
      }
    />
  )
}

/** A settings row whose select shows a small visual preview beside each option. */
function PreviewSelectRow<T extends string>({
  title,
  options,
  current,
  onSelect,
  renderPreview
}: {
  title: string
  options: ReadonlyArray<{ value: T; title: string; detail?: string }>
  current: T
  onSelect(value: T): void
  renderPreview(value: T): React.ReactNode
}): JSX.Element {
  const active = options.find((item) => item.value === current)
  return (
    <SettingsRow
      title={title}
      description={active?.detail}
      control={
        <div className="w-48 shrink-0">
          <Select
            value={current}
            onValueChange={(value) => {
              if (value != null) onSelect(value as T)
            }}
            items={options.map((item) => ({ value: item.value, label: item.title }))}
            modal={false}
          >
            <SelectTrigger aria-label={title} size="sm" className="h-8 rounded-md text-ui-sm">
              <SelectValue>
                {(value) => {
                  const option = options.find((item) => item.value === value)
                  if (!option) return null
                  return (
                    <span className="flex min-w-0 items-center gap-2">
                      {renderPreview(option.value)}
                      <span className="truncate">{option.title}</span>
                    </span>
                  )
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectPopup className="w-64">
              {options.map((item) => (
                <SelectItem key={item.value} value={item.value} label={item.title}>
                  <span className="flex min-w-0 items-center gap-2">
                    {renderPreview(item.value)}
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-ui-sm font-medium text-foreground">{item.title}</span>
                      {item.detail && (
                        <span className="text-pretty text-ui-xs leading-snug text-foreground-subtle">{item.detail}</span>
                      )}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
      }
    />
  )
}

const sidebarRunColors: Array<{ id: SidebarRunColor; name: string; value: string }> = [
  { id: 'yellow', name: 'Yellow', value: 'var(--busy)' },
  { id: 'blue', name: 'Blue', value: '#60a5fa' },
  { id: 'green', name: 'Green', value: '#4ade80' },
  { id: 'red', name: 'Red', value: '#f87171' },
  { id: 'neutral', name: 'Neutral', value: 'var(--muted-foreground)' }
]

const workingOrbOptions: Array<{ value: OrbVariant; title: string }> = ORB_VARIANTS.map((variant) => ({
  value: variant.id,
  title: variant.name
}))

const indicatorOptions: Array<{ value: RunIndicatorStyle; title: string }> = [
  ...workingOrbOptions,
  { value: 'color', title: 'Color dot' }
]

const sidebarRunColorOptions: Array<{ value: SidebarRunColor; title: string }> = sidebarRunColors.map((color) => ({
  value: color.id,
  title: color.name
}))

function SettingsSwitch({
  checked,
  label,
  onChange
}: {
  checked: boolean
  label: string
  onChange(value: boolean): void
}): JSX.Element {
  return (
    <Switch
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      style={{ '--thumb-size': '18px' } as React.CSSProperties}
      className="data-checked:bg-brand data-unchecked:bg-input [&_[data-slot=switch-thumb]]:bg-white [&_[data-slot=switch-thumb]]:shadow-sm"
    />
  )
}

function ToggleRow({
  checked,
  title,
  detail,
  onChange
}: {
  checked: boolean
  title: string
  detail: string
  onChange(value: boolean): void
}): JSX.Element {
  return (
    <SettingsRow
      title={title}
      description={detail}
      control={<SettingsSwitch checked={checked} label={title} onChange={onChange} />}
    />
  )
}

type SectionId = 'appearance' | 'sidebar' | 'chat' | 'providers' | 'archive' | 'shortcuts' | 'about'

interface SettingsSearchEntry {
  section: SectionId
  page: string
  group: string
  sectionTitle: string
  title: string
  description?: string
  options?: string[]
  keywords?: string[]
}

const settingsPages: Record<SectionId, { page: string; group: string }> = {
  appearance: { page: 'Appearance', group: 'Preferences' },
  sidebar: { page: 'Sidebar', group: 'Preferences' },
  chat: { page: 'Chat', group: 'Preferences' },
  providers: { page: 'Providers', group: 'Services' },
  archive: { page: 'Archive', group: 'Services' },
  shortcuts: { page: 'Keyboard Shortcuts', group: 'System' },
  about: { page: 'About', group: 'System' }
}

function searchEntry(
  section: SectionId,
  sectionTitle: string,
  title: string,
  description: string,
  options?: ReadonlyArray<{ title: string; detail?: string }>,
  keywords?: string[]
): SettingsSearchEntry {
  const meta = settingsPages[section]
  return {
    section,
    page: meta.page,
    group: meta.group,
    sectionTitle,
    title,
    description,
    options: options?.map((option) => option.title),
    keywords: [
      ...(options?.flatMap((option) => (option.detail ? [option.detail] : [])) ?? []),
      ...(keywords ?? [])
    ]
  }
}

const settingsSearchIndex: SettingsSearchEntry[] = [
  searchEntry('appearance', 'Appearance', 'Appearance', 'Customize theme, font, window transparency, and desktop presentation.'),
  searchEntry('appearance', 'Mode', 'Light or dark', 'Choose between system, dark, and light appearance.', themes),
  searchEntry('appearance', 'Color theme', 'Palette', 'Choose the interface color palette.', themeOptions),
  searchEntry('appearance', 'Interface font', 'Font', 'Choose the interface typeface.', fontOptions, ['Typography', 'Typeface', 'Font family']),
  searchEntry('appearance', 'Window & Interface', 'Desktop transparency', 'Show the desktop material through the app window. Turn this off for a solid, lower-compositing surface.'),
  searchEntry('appearance', 'Window & Interface', 'Window transparency', 'Adjust desktop backdrop blending intensity for acrylic and mica materials.', undefined, ['Solid', 'Clear', '0%', '100%']),
  searchEntry('appearance', 'Window & Interface', 'Reduce motion', 'Minimize UI animations, blurs, and transitional effects.'),
  searchEntry('appearance', 'Window & Interface', 'Interface size', 'Scale all interface text. Spacing, radii, and icons stay fixed.', undefined, ['Small', 'Large', '12px', '18px']),
  searchEntry('appearance', 'Window & Interface', 'App title', 'Custom label displayed in the desktop window titlebar strip.', undefined, ['App name', 'Title']),

  searchEntry('sidebar', 'Sidebar', 'Sidebar', 'Choose how sessions are listed and how running work is shown.'),
  searchEntry('sidebar', 'Layout', 'Sidebar layout', 'Choose how sessions are listed in the sidebar.', sidebarVariants),
  searchEntry('sidebar', 'Running indicator', 'Indicator style', 'Choose how running sessions are marked in the sidebar and tabs.', indicatorOptions),
  searchEntry('sidebar', 'Running indicator color', 'Sidebar color', 'Choose the color for running session indicators in both the sidebar and tabs.', sidebarRunColorOptions),

  searchEntry('chat', 'Chat', 'Chat', 'Configure message density, tool activity visualization, and input behavior.'),
  searchEntry('chat', 'Message density', 'Message density', 'Choose how tightly chat messages are spaced.', sizes),
  searchEntry('chat', 'User messages', 'User messages', 'Choose how your messages appear in the transcript.', userMessageVariants),
  searchEntry('chat', 'Tool execution cards', 'Tool execution cards', 'Choose how tool activity is displayed in the chat stream.', toolDisplays),
  searchEntry('chat', 'Composer layout', 'Composer layout', 'Choose where model and permission controls live around the composer.', composerVariants),
  searchEntry('chat', 'Model selector', 'Model selector', 'Choose the model picker used in the composer.', modelSelectorVariants),
  searchEntry('chat', 'Effort selector', 'Effort selector', 'Choose how reasoning effort is selected.', effortSelectorVariants),
  searchEntry('chat', 'Working indicator', 'Working indicator', 'Choose the orb pattern shown while a response is running.', ORB_VARIANTS.map((variant) => ({ title: variant.name, detail: variant.detail }))),
  searchEntry('chat', 'Behavior', 'Auto-scroll to latest', 'Automatically scroll down as new tokens and tool outputs arrive while at the bottom.'),
  searchEntry('chat', 'Behavior', 'Enter sends prompt', 'Press Enter to send message, or Shift+Enter to insert a new line.'),
  searchEntry('chat', 'Notifications', 'Task notifications', 'Show an in-app toast when a run finishes or fails in a session you are not viewing.'),
  searchEntry('chat', 'Notifications', 'Desktop notifications', 'Show a system notification when a task settles while the window is in the background. Clicking it opens that session.'),
  searchEntry('chat', 'Experimental', 'Diff counts on tabs', "Show uncommitted +added −removed line counts for each tab's folder."),
  searchEntry('chat', 'Experimental', 'Compact turn summary', 'Fold finished work into “N tool calls · M messages” instead of “Worked for …”.'),
  searchEntry('chat', 'Experimental', 'Running subagent button', 'Show a robot shortcut in the composer while a subagent is running.'),

  searchEntry('providers', 'Providers', 'Providers', 'Connect model providers and custom endpoints. Keys stay on this device.', undefined, ['API keys', 'Models', 'Custom endpoint', 'Catalog']),
  searchEntry('archive', 'Archive', 'Archive', 'Archived threads remain stored locally and can be restored at any time.', undefined, ['Archived sessions', 'Restore']),

  searchEntry('shortcuts', 'Keyboard Shortcuts', 'Keyboard Shortcuts', 'Global hotkeys for fast keyboard navigation.'),
  ...shortcutCategories.flatMap((category) =>
    shortcuts
      .filter((shortcut) => shortcut.category === category)
      .map((shortcut) =>
        searchEntry('shortcuts', category, shortcut.description, `Shortcut ${formatCombo(shortcut.combo)}`, undefined, [formatCombo(shortcut.combo)])
      )
  ),

  searchEntry('about', 'About', 'About', 'Desktop runtime environment and server status.'),
  searchEntry('about', 'System Information', 'Connection status', 'Current server connection state.', undefined, ['connected', 'disconnected', 'connecting']),
  searchEntry('about', 'System Information', 'Myagent server', 'Server version and command.', undefined, ['serve', 'version']),
  searchEntry('about', 'System Information', 'Desktop app', 'Desktop application version.', undefined, ['version', '0.1.0']),
  searchEntry('about', 'About', 'Reconnect server', 'Reconnect to the local server.', undefined, ['reconnect', 'connection'])
]

export default function Settings({
  preferences,
  onChange,
  conn,
  detail,
  serverVersion,
  onReconnect,
  archivedSessions,
  onOpenArchived,
  onRestore,
  providers,
  onSaveProvider,
  onDeleteProvider,
  onDefaultProvider,
  onDiscoverProvider,
  onClose
}: Props): JSX.Element {
  const [section, setSection] = useState<SectionId>('appearance')
  const [search, setSearch] = useState('')

  const categories = [
    {
      group: 'Preferences',
      items: [
        { id: 'appearance' as const, label: 'Appearance', icon: PaintBoard },
        { id: 'sidebar' as const, label: 'Sidebar', icon: LayoutAlignLeft },
        { id: 'chat' as const, label: 'Chat', icon: Message01 }
      ]
    },
    {
      group: 'Services',
      items: [
        { id: 'providers' as const, label: 'Providers', icon: AiBrain01 },
        { id: 'archive' as const, label: 'Archive', icon: Archive01 }
      ]
    },
    {
      group: 'System',
      items: [
        { id: 'shortcuts' as const, label: 'Shortcuts', icon: Keyboard01 },
        { id: 'about' as const, label: 'About', icon: InformationCircle }
      ]
    }
  ]

  const query = search.trim().toLowerCase()
  const searchResults = query
    ? settingsSearchIndex.flatMap((entry) => {
        const haystack = [
          entry.page,
          entry.group,
          entry.sectionTitle,
          entry.title,
          entry.description ?? '',
          ...(entry.options ?? []),
          ...(entry.keywords ?? [])
        ].join(' ').toLowerCase()
        if (!haystack.includes(query)) return []
        return [{
          ...entry,
          matchedOptions: entry.options?.filter((option) => option.toLowerCase().includes(query)) ?? [],
          matchedKeywords: entry.keywords?.filter((keyword) => keyword.toLowerCase().includes(query)) ?? []
        }]
      })
    : []
  const matchedSections = new Set(searchResults.map((result) => result.section))
  const filteredCategories = categories
    .map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => !query || matchedSections.has(item.id))
    }))
    .filter((cat) => cat.items.length > 0)

  return (
    <SettingsModal
      isOpen
      onClose={() => onClose?.()}
      contentClassName="px-0 pb-0"
      rail={
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div role="search" className="group relative flex shrink-0 items-center">
            <Search01
              size={13}
              strokeWidth={1.5}
              className="pointer-events-none absolute left-2 text-foreground-subtlest transition-colors group-focus-within:text-foreground"
              aria-hidden
            />
            <input
              type="search"
              aria-label="Search all settings"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  if (search) {
                    event.preventDefault()
                    setSearch('')
                  } else {
                    event.currentTarget.blur()
                  }
                }
              }}
              placeholder="Search settings…"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className={cn(
                'h-8 w-full rounded-md border border-input bg-background pl-7 text-ui-sm text-foreground outline-none transition-colors duration-[var(--duration-instant)] placeholder:text-foreground-subtlest hover:border-input-border-hover focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:appearance-none',
                search ? 'pr-8' : 'pr-2'
              )}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="absolute right-1.5 grid size-5 place-items-center rounded text-foreground-subtlest outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Cancel01 size={12} strokeWidth={1.8} aria-hidden />
              </button>
            )}
          </div>

          <nav aria-label="Settings sections" className="no-scrollbar flex-1 space-y-4 overflow-y-auto pt-0.5">
            {filteredCategories.map((group) => (
              <div key={group.group} className="flex flex-col gap-0.5">
                <div className="px-2 pb-1 pt-1 text-ui-xs font-medium text-foreground-subtle">{group.group}</div>
                {group.items.map(({ id, label, icon: Icon }) => {
                  const active = !query && section === id
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-label={label}
                      title={label}
                      onClick={() => {
                        setSection(id)
                        setSearch('')
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left text-ui-sm leading-4 outline-none',
                        'transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'bg-selected font-medium text-foreground' : 'text-foreground-subtle hover:bg-hover/60'
                      )}
                    >
                      <Icon size={15} strokeWidth={1.5} className="relative shrink-0" aria-hidden />
                      <span className="relative hidden min-w-0 truncate sm:block">{label}</span>
                    </button>
                  )
                })}
              </div>
            ))}
            {filteredCategories.length === 0 && (
              <p className="px-2 text-ui-xs leading-relaxed text-foreground-subtle">No pages match “{search.trim()}”.</p>
            )}
          </nav>
        </div>
      }
    >
        <div className="min-w-0 flex-1 text-foreground">
          {query ? (
            <motion.div
              key="search"
              id="settings-search-results"
              className={SETTINGS_PAGE_CLASS}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              <SettingsHeader
                title="Search"
                description={
                  searchResults.length === 0
                    ? `No settings match “${search.trim()}”.`
                    : `${searchResults.length} ${searchResults.length === 1 ? 'setting' : 'settings'} match “${search.trim()}”.`
                }
              />

              {searchResults.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-popover px-6 py-10 text-center shadow-xs">
                  <p className="m-0 text-ui-sm font-medium text-foreground">No settings found</p>
                  <p className="mt-1 text-pretty text-ui-xs leading-relaxed text-foreground-subtle">
                    Try a setting, option, or page name like “dark”, “font”, or “notifications”.
                  </p>
                </div>
              ) : (
                <SettingsSection title="Results">
                  {searchResults.map((result, index) => {
                    const context =
                      result.sectionTitle && result.sectionTitle !== result.page
                        ? `${result.page} · ${result.sectionTitle}`
                        : result.page
                    const detail =
                      result.matchedOptions.length > 0
                        ? `Options: ${result.matchedOptions.join(', ')}`
                        : result.matchedKeywords.length > 0
                          ? result.matchedKeywords[0]
                          : result.description
                    return (
                      <button
                        key={`${result.section}-${result.title}-${index}`}
                        type="button"
                        onClick={() => {
                          setSection(result.section)
                          setSearch('')
                        }}
                        className="flex w-full cursor-pointer flex-col gap-0.5 px-4 py-3 text-left outline-none transition-colors duration-[var(--duration-instant)] hover:bg-hover focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <span className="flex min-w-0 items-baseline justify-between gap-3">
                          <span className="truncate text-ui-sm font-medium text-foreground">{result.title}</span>
                          <span className="shrink-0 text-ui-2xs text-foreground-subtlest">{context}</span>
                        </span>
                        {detail && (
                          <span className="line-clamp-2 text-pretty text-ui-xs leading-relaxed text-foreground-subtle">{detail}</span>
                        )}
                      </button>
                    )
                  })}
                </SettingsSection>
              )}
            </motion.div>
          ) : section === 'providers' ? (
            <motion.div
              key="providers"
              className="flex flex-col min-w-0 flex-1"
              initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <ProviderManager
              providers={providers}
              onSave={onSaveProvider}
              onDelete={onDeleteProvider}
              onDefault={onDefaultProvider}
              onDiscover={onDiscoverProvider}
            />
          </motion.div>
        ) : (
          <motion.div
            key={section}
            className={SETTINGS_PAGE_CLASS}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            {section === 'appearance' && (
              <>
                <SettingsHeader title="Appearance" description="Customize theme, font, window transparency, and desktop presentation." />

                <SettingsSection title="Mode">
                  <SelectRow
                    title="Light or dark"
                    options={themes}
                    current={preferences.theme}
                    onSelect={(theme) => onChange({ theme })}
                  />
                </SettingsSection>

                <SettingsSection title="Color theme">
                  <SelectRow
                    title="Palette"
                    options={themeOptions}
                    current={preferences.themeId}
                    onSelect={(themeId) => onChange({ themeId })}
                  />
                </SettingsSection>

                <SettingsSection title="Interface font">
                  <SelectRow
                    title="Font"
                    options={fontOptions}
                    current={preferences.interfaceFont}
                    onSelect={(interfaceFont) => onChange({ interfaceFont })}
                  />
                </SettingsSection>

                <SettingsSection title="Window & Interface">
                  <ToggleRow
                    checked={preferences.transparencyEnabled}
                    title="Desktop transparency"
                    detail="Show the desktop material through the app window. Turn this off for a solid, lower-compositing surface."
                    onChange={(transparencyEnabled) => onChange({ transparencyEnabled })}
                  />

                  <SettingsRow
                    title="Window transparency"
                    description="Adjust desktop backdrop blending intensity for acrylic and mica materials."
                    control={
                      <div className="flex items-center gap-2.5">
                        <span className="text-ui-2xs font-medium text-foreground-subtlest">Solid</span>
                        <input
                          aria-label="Window transparency"
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          value={preferences.transparency}
                          disabled={!preferences.transparencyEnabled}
                          onChange={(event) => onChange({ transparency: Number(event.target.value) })}
                          className="transparency-slider w-32 shrink-0 sm:w-36"
                        />
                        <span className="text-ui-2xs font-medium text-foreground-subtlest">Clear</span>
                        <output className="w-8 text-right font-mono text-ui-xs tabular-nums text-muted-foreground">
                          {preferences.transparency}%
                        </output>
                      </div>
                    }
                  />

                  <ToggleRow
                    checked={preferences.reducedMotion}
                    title="Reduce motion"
                    detail="Minimize UI animations, blurs, and transitional effects."
                    onChange={(reducedMotion) => onChange({ reducedMotion })}
                  />

                  <SettingsRow
                    title="Interface size"
                    description="Scale all interface text. Spacing, radii, and icons stay fixed."
                    control={
                      <div className="flex items-center gap-2.5">
                        <span className="text-ui-2xs font-medium text-foreground-subtlest">Small</span>
                        <input
                          aria-label="Interface size"
                          type="range"
                          min="12"
                          max="18"
                          step="0.5"
                          value={preferences.interfaceFontSize}
                          onChange={(event) => onChange({ interfaceFontSize: normalizeFontSize(Number(event.target.value)) })}
                          className="transparency-slider w-32 shrink-0 sm:w-36"
                        />
                        <span className="text-ui-2xs font-medium text-foreground-subtlest">Large</span>
                        <output className="w-9 text-right font-mono text-ui-xs tabular-nums text-muted-foreground">
                          {preferences.interfaceFontSize}px
                        </output>
                      </div>
                    }
                  />

                  <SettingsRow
                    title="App title"
                    description="Custom label displayed in the desktop window titlebar strip."
                    control={
                      <input
                        type="text"
                        value={preferences.appName}
                        maxLength={32}
                        placeholder="myagent"
                        spellCheck={false}
                        autoComplete="off"
                        onChange={(e) => onChange({ appName: e.target.value })}
                        onBlur={(e) => onChange({ appName: normalizeAppName(e.target.value) })}
                        className="h-8 w-44 rounded-md border border-border bg-background px-2.5 font-mono text-ui-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-input focus:ring-1 focus:ring-ring/30"
                      />
                    }
                  />
                </SettingsSection>
              </>
            )}

            {section === 'sidebar' && (
              <>
                <SettingsHeader title="Sidebar" description="Choose how sessions are listed and how running work is shown." />

                <SettingsSection title="Layout">
                  <SelectRow
                    title="Sidebar layout"
                    options={sidebarVariants}
                    current={preferences.sidebarVariant}
                    onSelect={(sidebarVariant) => onChange({ sidebarVariant })}
                  />
                </SettingsSection>

                <SettingsSection title="Running indicator">
                  <PreviewSelectRow
                    title="Indicator style"
                    options={indicatorOptions}
                    current={preferences.runIndicator}
                    onSelect={(runIndicator) => onChange({ runIndicator })}
                    renderPreview={(value) =>
                      value === 'color' ? (
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: sidebarRunColors.find((color) => color.id === preferences.sidebarRunColor)?.value }}
                        />
                      ) : (
                        <Orb variant={value} size={16} className="shrink-0" />
                      )
                    }
                  />
                </SettingsSection>

                <SettingsSection title="Running indicator color">
                  <PreviewSelectRow
                    title="Sidebar color"
                    options={sidebarRunColorOptions}
                    current={preferences.sidebarRunColor}
                    onSelect={(sidebarRunColor) => onChange({ sidebarRunColor })}
                    renderPreview={(value) => (
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: sidebarRunColors.find((color) => color.id === value)?.value }}
                      />
                    )}
                  />
                </SettingsSection>
              </>
            )}

            {section === 'chat' && (
              <>
                <SettingsHeader title="Chat" description="Configure message density, tool activity visualization, and input behavior." />

                <SettingsSection title="Message density">
                  <SelectRow
                    title="Message density"
                    options={sizes}
                    current={preferences.messageSize}
                    onSelect={(messageSize) => onChange({ messageSize })}
                  />
                </SettingsSection>

                <SettingsSection title="User messages">
                  <SelectRow
                    title="User messages"
                    options={userMessageVariants}
                    current={preferences.userMessageVariant}
                    onSelect={(userMessageVariant) => onChange({ userMessageVariant })}
                  />
                </SettingsSection>

                <SettingsSection title="Tool execution cards">
                  <SelectRow
                    title="Tool execution cards"
                    options={toolDisplays}
                    current={preferences.toolActivityDisplay}
                    onSelect={(toolActivityDisplay) => onChange({ toolActivityDisplay })}
                  />
                </SettingsSection>

                <SettingsSection title="Composer layout">
                  <SelectRow
                    title="Composer layout"
                    options={composerVariants}
                    current={preferences.composerVariant}
                    onSelect={(composerVariant) => onChange({ composerVariant })}
                  />
                </SettingsSection>

                <SettingsSection title="Model selector">
                  <SelectRow
                    title="Model selector"
                    options={modelSelectorVariants}
                    current={preferences.modelSelectorVariant}
                    onSelect={(modelSelectorVariant) => onChange({ modelSelectorVariant })}
                  />
                </SettingsSection>

                <SettingsSection title="Effort selector">
                  <SelectRow
                    title="Effort selector"
                    options={effortSelectorVariants}
                    current={preferences.effortSelectorVariant}
                    onSelect={(effortSelectorVariant) => onChange({ effortSelectorVariant })}
                  />
                </SettingsSection>

                <SettingsSection title="Working indicator">
                  <PreviewSelectRow
                    title="Working indicator"
                    options={workingOrbOptions}
                    current={preferences.workingOrb}
                    onSelect={(workingOrb) => onChange({ workingOrb })}
                    renderPreview={(value) => <Orb variant={value} size={16} className="shrink-0 text-muted-foreground" />}
                  />
                </SettingsSection>

                <SettingsSection title="Behavior">
                  <ToggleRow
                    checked={preferences.autoScroll}
                    title="Auto-scroll to latest"
                    detail="Automatically scroll down as new tokens and tool outputs arrive while at the bottom."
                    onChange={(autoScroll) => onChange({ autoScroll })}
                  />
                  <ToggleRow
                    checked={preferences.sendOnEnter}
                    title="Enter sends prompt"
                    detail="Press Enter to send message, or Shift+Enter to insert a new line."
                    onChange={(sendOnEnter) => onChange({ sendOnEnter })}
                  />
                </SettingsSection>

                <SettingsSection title="Notifications">
                  <ToggleRow
                    checked={preferences.notifyOnFinish}
                    title="Task notifications"
                    detail="Show an in-app toast when a run finishes or fails in a session you are not viewing."
                    onChange={(notifyOnFinish) => onChange({ notifyOnFinish })}
                  />
                  <ToggleRow
                    checked={preferences.desktopNotifications}
                    title="Desktop notifications"
                    detail="Show a system notification when a task settles while the window is in the background. Clicking it opens that session."
                    onChange={(desktopNotifications) => onChange({ desktopNotifications })}
                  />
                </SettingsSection>

                <SettingsSection title="Experimental">
                  <ToggleRow
                    checked={preferences.tabDiffCounts}
                    title="Diff counts on tabs"
                    detail="Show uncommitted +added −removed line counts for each tab's folder."
                    onChange={(tabDiffCounts) => onChange({ tabDiffCounts })}
                  />
                  <ToggleRow
                    checked={preferences.compactTurnSummary}
                    title="Compact turn summary"
                    detail="Fold finished work into “N tool calls · M messages” instead of “Worked for …”."
                    onChange={(compactTurnSummary) => onChange({ compactTurnSummary })}
                  />
                  <ToggleRow
                    checked={preferences.subagentsChip}
                    title="Running subagent button"
                    detail="Show a robot shortcut in the composer while a subagent is running."
                    onChange={(subagentsChip) => onChange({ subagentsChip })}
                  />
                </SettingsSection>
              </>
            )}

            {section === 'archive' && (
              <>
                <SettingsHeader title="Archive" description="Archived threads remain stored locally and can be restored at any time." />

                <SettingsSection title="Archived Threads">
                  {archivedSessions.length === 0 ? (
                    <div className="px-4 py-8 text-center text-ui-xs text-foreground-subtlest">
                      No archived sessions found.
                    </div>
                  ) : (
                    <div>
                      {archivedSessions.map((session) => (
                        <SettingsRow
                          key={session.id}
                          title={session.title || session.preview || `${session.messageCount} messages`}
                          description={session.cwd}
                          control={
                            <button
                              type="button"
                              onClick={() => onRestore(session.id)}
                              className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-ui-xs font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
                            >
                              <ArchiveRestore size={13} strokeWidth={1.8} /> Restore
                            </button>
                          }
                        />
                      ))}
                    </div>
                  )}
                </SettingsSection>
              </>
            )}

            {section === 'shortcuts' && (
              <>
                <SettingsHeader title="Keyboard Shortcuts" description="Global hotkeys for fast keyboard navigation." />

                {shortcutCategories.map((category) => (
                  <SettingsSection key={category} title={category}>
                    {shortcuts
                      .filter((s) => s.category === category)
                      .map((s) => (
                        <SettingsRow
                          key={s.id}
                          title={<span className="font-normal text-muted-foreground">{s.description}</span>}
                          control={<kbd className="shortcut-key">{formatCombo(s.combo)}</kbd>}
                        />
                      ))}
                  </SettingsSection>
                ))}
              </>
            )}

            {section === 'about' && (
              <>
                <SettingsHeader title="About" description="Desktop runtime environment and server status." />

                <SettingsSection title="System Information">
                  <SettingsRow
                    title="Connection status"
                    control={
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-ui-xs font-semibold capitalize',
                          conn === 'connected' ? 'bg-success/15 text-success-foreground' : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {conn}
                      </span>
                    }
                  />
                  <SettingsRow
                    title="Myagent server"
                    control={<code className="rounded bg-muted px-2 py-0.5 font-mono text-ui-xs text-muted-foreground">{serverVersion ? `serve ${serverVersion}` : 'detecting...'}</code>}
                  />
                  <SettingsRow
                    title="Desktop app"
                    control={<code className="rounded bg-muted px-2 py-0.5 font-mono text-ui-xs text-muted-foreground">0.1.0</code>}
                  />
                </SettingsSection>

                {detail && (
                  <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 font-mono text-ui-xs text-destructive-foreground">
                    {detail}
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    onClick={onReconnect}
                    className="h-8 rounded-md border border-border bg-background px-3 text-ui-xs font-semibold text-foreground transition-colors hover:bg-hover"
                  >
                    Reconnect server
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
        </div>
    </SettingsModal>
  )
}
