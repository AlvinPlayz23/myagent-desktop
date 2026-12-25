export type ThemePreference = 'system' | 'dark' | 'light'

/** Named palettes. Each ships a light and a dark variant (see styles.css). */
export type ThemeId =
  | 'default'
  | 'perplexity'
  | 'nord'
  | 'catppuccin'
  | 'gruvbox'
  | 'solarized'
  | 'dracula'
  | 'zeron'
  | 'midnight'
  | 'tokyo-night'
  | 'github'
  | 'ayu'
  | 'rose-pine'
  | 'one-dark-pro'
  | 'night-owl'
  | 'synthwave-84'
  | 'cobalt2'
  | 'andromeda'
  | 'kanagawa'
  | 'everforest'
  | 'flexoki'
  | 'vesper'
  | 'poimandres'
  | 'osaka-jade'

export interface ThemeMeta {
  id: ThemeId
  name: string
  detail: string
  /** Swatch preview only — the real tokens live in styles.css. [canvas, ink, brand] per mode. */
  light: [string, string, string]
  dark: [string, string, string]
}

export const THEMES: readonly ThemeMeta[] = [
  { id: 'default', name: 'Neutral', detail: 'Quiet greys with a blue accent', light: ['#f7f7f7', '#383838', '#2563eb'], dark: ['#202020', '#d6d6d6', '#6aa3ff'] },
  { id: 'perplexity', name: 'Perplexity', detail: 'Deep charcoal glass with a teal accent', light: ['#f7f7f8', '#19191c', '#0e8f8f'], dark: ['#141416', '#f2f2f3', '#3ec4c4'] },
  { id: 'nord', name: 'Nord', detail: 'Cool, muted arctic blues', light: ['#eceff4', '#2e3440', '#4c6f9b'], dark: ['#2e3440', '#d8dee9', '#88c0d0'] },
  { id: 'catppuccin', name: 'Catppuccin', detail: 'Soft pastel — Latte and Mocha', light: ['#eff1f5', '#4c4f69', '#8839ef'], dark: ['#1e1e2e', '#cdd6f4', '#cba6f7'] },
  { id: 'gruvbox', name: 'Gruvbox', detail: 'Warm retro earth tones', light: ['#fbf1c7', '#3c3836', '#076678'], dark: ['#282828', '#ebdbb2', '#8ec07c'] },
  { id: 'solarized', name: 'Solarized', detail: 'Balanced low-glare contrast', light: ['#fdf6e3', '#3d535b', '#1f78b4'], dark: ['#002b36', '#a4b1b1', '#3aa0e0'] },
  { id: 'dracula', name: 'Dracula', detail: 'High-contrast purple on charcoal', light: ['#fbfaf7', '#2b2a33', '#6f4fd0'], dark: ['#282a36', '#f8f8f2', '#bd93f9'] },
  { id: 'zeron', name: 'Zeron', detail: 'Frosted neutrals with a violet accent', light: ['#ffffff', '#303035', '#5b43e8'], dark: ['#060606', '#e8e8ea', '#8b7cf6'] },
  { id: 'midnight', name: 'Midnight', detail: "Always dark, with Zeron's violet glow", light: ['#0b0912', '#ece8f7', '#a78bfa'], dark: ['#050408', '#f3f0fa', '#8b7cf6'] },
  { id: 'tokyo-night', name: 'Tokyo Night', detail: 'Neon city blues on deep indigo', light: ['#d5d6db', '#343b59', '#34548a'], dark: ['#1a1b26', '#c0caf5', '#7aa2f7'] },
  { id: 'github', name: 'GitHub', detail: 'Crisp developer neutrals and blue', light: ['#ffffff', '#1f2328', '#0969da'], dark: ['#0d1117', '#e6edf3', '#2f81f7'] },
  { id: 'ayu', name: 'Ayu', detail: 'Warm amber on soft graphite', light: ['#fcfcfc', '#5c6166', '#f29718'], dark: ['#10141c', '#bfbdb6', '#e6b450'] },
  { id: 'rose-pine', name: 'Rosé Pine', detail: 'Muted rose, pine and iris', light: ['#faf4ed', '#575279', '#907aa9'], dark: ['#232136', '#e0def4', '#c4a7e7'] },
  { id: 'one-dark-pro', name: 'One Dark Pro', detail: 'Balanced charcoal and blue', light: ['#fafafa', '#282c34', '#4078f2'], dark: ['#282c34', '#abb2bf', '#528bff'] },
  { id: 'night-owl', name: 'Night Owl', detail: 'Deep navy with vivid syntax', light: ['#fbfbfb', '#403f53', '#4876d6'], dark: ['#011627', '#d6deeb', '#82aaff'] },
  { id: 'synthwave-84', name: "SynthWave '84", detail: 'Neon pink and retro glow', light: ['#fdf7ff', '#262335', '#c93a9e'], dark: ['#262335', '#ffffff', '#ff7edb'] },
  { id: 'cobalt2', name: 'Cobalt2', detail: 'Deep ocean blue and amber', light: ['#f7fbff', '#193549', '#c99700'], dark: ['#193549', '#ffffff', '#ffc600'] },
  { id: 'andromeda', name: 'Andromeda', detail: 'Mint accent on cosmic grey', light: ['#f7fbfa', '#23262e', '#00a896'], dark: ['#23262e', '#d5ced9', '#00e8c6'] },
  { id: 'kanagawa', name: 'Kanagawa', detail: 'Japanese sumi-e ink and waves', light: ['#f2e9de', '#54433a', '#2d4f67'], dark: ['#1f1f28', '#dcd7ba', '#7e9cd8'] },
  { id: 'everforest', name: 'Everforest', detail: 'Soft forest greens and warm neutrals', light: ['#fdf6e3', '#5c6a72', '#8da101'], dark: ['#2d353b', '#d3c6aa', '#a7c080'] },
  { id: 'flexoki', name: 'Flexoki', detail: 'Paper and ink with vivid markers', light: ['#fffcf0', '#100f0f', '#205ea6'], dark: ['#100f0f', '#cecdc3', '#da702c'] },
  { id: 'vesper', name: 'Vesper', detail: 'Ember orange on near-black', light: ['#f5f4f2', '#101010', '#9c5319'], dark: ['#101010', '#ffffff', '#ffc799'] },
  { id: 'poimandres', name: 'Poimandres', detail: 'Deep blue with cool cyan light', light: ['#e8f0fa', '#182436', '#1a6fb5'], dark: ['#1b1e28', '#e4f0fb', '#5de4c7'] },
  { id: 'osaka-jade', name: 'Osaka Jade', detail: 'Jade greens over warm parchment', light: ['#f6f5dd', '#111c18', '#1faa90'], dark: ['#111c18', '#c1c497', '#2dd5b7'] }
]
export type MessageSize = 'compact' | 'default' | 'large'
/** How a human message is presented in the transcript. Right-aligned is the default. */
export type UserMessageVariant = 'centered' | 'legacy'

/**
 * Interface typeface. Only the sans/interface family is swappable — code, diffs
 * and terminal output stay on IBM Plex Mono (see styles.css).
 */
export type InterfaceFont = 'inter' | 'inter-static' | 'geist' | 'geist-serif' | 'sentient' | 'arial'

export interface FontMeta {
  id: InterfaceFont
  name: string
  detail: string
  /** Full CSS stack written to --font-ui, including the fallbacks. */
  stack: string
}

export const INTERFACE_FONTS: readonly FontMeta[] = [
  {
    id: 'inter',
    name: 'Inter Variable',
    detail: 'The default face — neutral, even and legible at every size',
    stack: '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
  },
  {
    id: 'inter-static',
    name: 'Inter',
    detail: 'The classic static cut — four pinned weights instead of the variable axis',
    stack: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
  },
  {
    id: 'geist',
    name: 'Geist',
    detail: "Vercel's sans — crisp, geometric and compact",
    stack: '"Geist Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
  },
  {
    id: 'geist-serif',
    name: 'Geist Serif',
    detail: "Vercel's serif companion to Geist — an editorial tone across the UI",
    stack: '"Geist Serif", Georgia, "Times New Roman", serif'
  },
  {
    id: 'sentient',
    name: 'Sentient',
    detail: 'A warm Fontshare serif with calligraphic details and a soft rhythm',
    stack: 'Sentient, Georgia, serif'
  },
  {
    id: 'arial',
    name: 'Arial',
    detail: 'The system classic — nothing to download, predictable metrics',
    stack: 'Arial, Helvetica, sans-serif'
  }
]

export type ToolActivityDisplay = 'expanded' | 'compact' | 'hidden'
export type ModelSelectorVariant = 'compact' | 'gallery'
/**
 * Composer presentation: the original card with every control inside it, or
 * the footer layout where the input card sits above a bar carrying the
 * permission, project, branch and model controls.
 */
export type ComposerVariant = 'classic' | 'footer'
export type EffortSelectorVariant = 'slider' | 'chips'
export type SidebarVariant = 'inbox' | 'grouped'
/**
 * How sessions are reached. `sidebar` keeps a persistent session rail; `tabs`
 * drops the rail and uses the top strip as the navigation, opening the full
 * sessions page from a button (the OpenCode model).
 */
export type NavigationMode = 'sidebar' | 'tabs'
/** Dot-matrix animation patterns; see Orb.tsx for how each one moves. */
export type OrbVariant = 'S1' | 'S2' | 'S3' | 'S4' | 'S5'
export const ORB_VARIANTS: readonly { id: OrbVariant; name: string; detail: string }[] = [
  { id: 'S1', name: 'Radiate', detail: 'A round wave spreading from the centre' },
  { id: 'S2', name: 'Sweep', detail: 'A broad band crossing the grid on the diagonal' },
  { id: 'S3', name: 'Orbit', detail: 'One comet with a fading tail around the edge' },
  { id: 'S4', name: 'Scan', detail: 'A soft column travelling left to right' },
  { id: 'S5', name: 'Scatter', detail: 'The edge pulse jumping in scrambled order' }
]
/** Tabs and sidebar rows: an orb pattern, the square pixel grid, or a plain busy-coloured dot. */
export type RunIndicatorStyle = OrbVariant | 'pixel' | 'color'
export type SidebarRunColor = 'yellow' | 'blue' | 'green' | 'red' | 'neutral'

/** Resolve the shared sidebar-and-tab running indicator color. */
export function runIndicatorColorValue(color: SidebarRunColor): string {
  switch (color) {
    case 'blue': return '#60a5fa'
    case 'green': return '#4ade80'
    case 'red': return '#f87171'
    case 'neutral': return 'var(--muted-foreground)'
    default: return 'var(--busy)'
  }
}

export interface Preferences {
  theme: ThemePreference
  /** Named palette; light/dark is chosen separately by `theme`. */
  themeId: ThemeId
  messageSize: MessageSize
  /** Text size in px for the assistant's final response. */
  assistantFontSize: number
  /** Centered transcript block or the right-aligned glass bubble (default). */
  userMessageVariant: UserMessageVariant
  /** Frosted translucent surfaces, backdrop blur, and soft glass highlights. */
  glassEffect: boolean
  reducedMotion: boolean
  autoScroll: boolean
  sendOnEnter: boolean
  toolActivityDisplay: ToolActivityDisplay
  modelSelectorVariant: ModelSelectorVariant
  /**
   * Composer presentation: `classic` keeps model, effort and attach inside the
   * input card; `footer` moves them to a bar under the card.
   */
  composerVariant: ComposerVariant
  /**
   * Effort picker presentation: the slider rail, or the original row of level
   * chips. The chips variant also restores click-to-cycle on the trigger.
   */
  effortSelectorVariant: EffortSelectorVariant
  /**
   * Sidebar presentation: the inbox-style flat filtered list, or the original
   * grouped view with every project folder expanded in one place.
   */
  sidebarVariant: SidebarVariant
  /** Session navigation: a persistent sidebar, or the tab strip with a sessions page. */
  navigationMode: NavigationMode
  /** How a running session is marked on tabs and sidebar rows. */
  runIndicator: RunIndicatorStyle
  /** Color for a running session glyph in the sidebar; tabs retain busy yellow. */
  sidebarRunColor: SidebarRunColor
  /** Orb pattern beside "Working" in the chat. */
  workingOrb: OrbVariant
  /** Experimental: +N −M uncommitted-change counts on tabs. */
  tabDiffCounts: boolean
  /** Experimental: folded turn reads "N tool calls · M messages". */
  compactTurnSummary: boolean
  /** Experimental: "Subagents N" chip above the composer. */
  subagentsChip: boolean
  /** Whether the desktop material should be visible through the app shell. */
  transparencyEnabled: boolean
  /** 0 is more opaque; 100 lets more of the desktop material show through. */
  transparency: number
  /**
   * Interface font size in px. Drives --ui-font-size, so every text-ui-* token
   * scales while spacing, radii and icons stay fixed. See DESIGN.md.
   */
  interfaceFontSize: number
  /** Interface typeface; drives --font-ui. See INTERFACE_FONTS. */
  interfaceFont: InterfaceFont
  /** Display name shown in the window's titlebar strip. */
  appName: string
  /**
   * In-app toast when a task settles in a session the user is not looking at.
   * This is the agent-workspace signal: another run finished, or failed, while
   * the window was showing something else.
   */
  notifyOnFinish: boolean
  /** OS notification when a task settles while the window is in the background. */
  desktopNotifications: boolean
}

const KEY = 'myagent.desktop.preferences'
const PREFERENCES_VERSION = 2
const DEFAULT_APP_NAME = 'myagent'
const APP_NAME_MAX = 32
const FONT_SIZE_MIN = 12
const FONT_SIZE_MAX = 18
const ASSISTANT_FONT_SIZE_MIN = 12
const ASSISTANT_FONT_SIZE_MAX = 18

export const defaults: Preferences = {
  theme: 'system',
  themeId: 'default',
  messageSize: 'default',
  assistantFontSize: 14,
  userMessageVariant: 'legacy',
  glassEffect: true,
  reducedMotion: false,
  autoScroll: true,
  sendOnEnter: true,
  toolActivityDisplay: 'compact',
  modelSelectorVariant: 'compact',
  composerVariant: 'classic',
  effortSelectorVariant: 'slider',
  sidebarVariant: 'inbox',
  navigationMode: 'sidebar',
  runIndicator: 'color',
  sidebarRunColor: 'yellow',
  workingOrb: 'S1',
  tabDiffCounts: true,
  compactTurnSummary: true,
  subagentsChip: true,
  transparencyEnabled: false,
  transparency: 50,
  interfaceFontSize: 13,
  interfaceFont: 'inter',
  appName: DEFAULT_APP_NAME,
  notifyOnFinish: true,
  desktopNotifications: true
}

/** Keep the visual preference safe when localStorage contains old or invalid data. */
export function normalizeTransparency(value: number | undefined | null): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value as number))) : defaults.transparency
}

/** Clamp the interface font size to a readable band; invalid input falls back. */
export function normalizeFontSize(value: number | undefined | null): number {
  return Number.isFinite(value)
    ? Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round((value as number) * 2) / 2))
    : defaults.interfaceFontSize
}

/** Clamp the assistant response size; invalid input falls back to the default. */
export function normalizeAssistantFontSize(value: number | undefined | null): number {
  return Number.isFinite(value)
    ? Math.min(ASSISTANT_FONT_SIZE_MAX, Math.max(ASSISTANT_FONT_SIZE_MIN, Math.round((value as number) * 2) / 2))
    : defaults.assistantFontSize
}

/** Unknown or legacy font ids fall back to Inter. */
export function normalizeInterfaceFont(value: string | undefined | null): InterfaceFont {
  return INTERFACE_FONTS.some((font) => font.id === value) ? (value as InterfaceFont) : defaults.interfaceFont
}

/** Normalize the app title; empty/whitespace falls back to default. */
export function normalizeAppName(value: string | undefined | null): string {
  const trimmed = (value ?? '').trim().slice(0, APP_NAME_MAX)
  return trimmed || DEFAULT_APP_NAME
}

function isOrbVariant(value: unknown): value is OrbVariant {
  return ORB_VARIANTS.some((variant) => variant.id === value)
}

export function loadPreferences(): Preferences {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences> & {
      preferencesVersion?: number
    }
    // Before version 2 the centered block was the shipped default, so stored
    // localStorage captured `centered` even for people who never picked it.
    // Migrate that legacy record once; a later explicit choice is preserved
    // because saves now carry the current version.
    const rightSideDefault = stored.preferencesVersion === PREFERENCES_VERSION
    return {
      ...defaults,
      ...stored,
      themeId: THEMES.some((t) => t.id === stored.themeId) ? (stored.themeId as ThemeId) : 'default',
      assistantFontSize: normalizeAssistantFontSize(stored.assistantFontSize),
      userMessageVariant:
        rightSideDefault && stored.userMessageVariant === 'centered' ? 'centered' : 'legacy',
      glassEffect: stored.glassEffect !== false,
      toolActivityDisplay: stored.toolActivityDisplay === 'expanded' || stored.toolActivityDisplay === 'hidden' ? stored.toolActivityDisplay : 'compact',
      modelSelectorVariant: stored.modelSelectorVariant === 'gallery' ? 'gallery' : 'compact',
      composerVariant: stored.composerVariant === 'footer' ? 'footer' : 'classic',
      effortSelectorVariant: stored.effortSelectorVariant === 'chips' ? 'chips' : 'slider',
      sidebarVariant: stored.sidebarVariant === 'grouped' ? 'grouped' : 'inbox',
      navigationMode: stored.navigationMode === 'tabs' ? 'tabs' : 'sidebar',
      // 'dotmatrix' was the pre-variant name for the radiating pattern.
      runIndicator:
        stored.runIndicator === 'color' || stored.runIndicator === 'pixel'
          ? stored.runIndicator
          : isOrbVariant(stored.runIndicator)
            ? stored.runIndicator
            : 'S1',
      sidebarRunColor: ['yellow', 'blue', 'green', 'red', 'neutral'].includes(stored.sidebarRunColor as string)
        ? stored.sidebarRunColor as SidebarRunColor
        : 'yellow',
      workingOrb: isOrbVariant(stored.workingOrb) ? stored.workingOrb : 'S1',
      tabDiffCounts: stored.tabDiffCounts !== false,
      compactTurnSummary: stored.compactTurnSummary !== false,
      subagentsChip: stored.subagentsChip !== false,
      transparencyEnabled: stored.transparencyEnabled !== false,
      transparency: normalizeTransparency(stored.transparency),
      interfaceFontSize: normalizeFontSize(stored.interfaceFontSize),
      interfaceFont: normalizeInterfaceFont(stored.interfaceFont),
      appName: normalizeAppName(stored.appName ?? defaults.appName),
      notifyOnFinish: stored.notifyOnFinish !== false,
      desktopNotifications: stored.desktopNotifications !== false
    }
  } catch {
    return defaults
  }
}

export function savePreferences(preferences: Preferences): void {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      ...preferences,
      assistantFontSize: normalizeAssistantFontSize(preferences.assistantFontSize),
      appName: normalizeAppName(preferences.appName),
      preferencesVersion: PREFERENCES_VERSION
    })
  )
}

/**
 * Native caption buttons are painted by the OS over a fill we supply, so they
 * have to follow the live theme — including the accent themes, whose canvas is
 * not derivable from light/dark alone. A probe resolves the tokens through
 * computed style, which is the only way to read color-mix() results.
 */
// Electron's native color parser only understands the classic sRGB forms, but
// getComputedStyle reports whatever the theme authored — here color-mix comes
// back as color(srgb ...), and reading fillStyle straight back preserves that
// form. Painting one pixel and reading it out gives real sRGB bytes instead.
let colorCanvas: CanvasRenderingContext2D | null | undefined
function toNativeColor(color: string): string | null {
  if (colorCanvas === undefined) {
    colorCanvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  }
  if (!colorCanvas) return null
  // A sentinel: an unparseable color leaves fillStyle untouched, so a value
  // still equal to it means the probe failed rather than a near-black theme.
  colorCanvas.fillStyle = '#010203'
  colorCanvas.fillStyle = color
  if (colorCanvas.fillStyle === '#010203') return null
  colorCanvas.clearRect(0, 0, 1, 1)
  colorCanvas.fillRect(0, 0, 1, 1)
  const [r, g, b] = colorCanvas.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

function syncCaptionColors(): void {
  if (!window.myagent.nativeCaption) return
  const probe = document.createElement('span')
  probe.style.cssText =
    'position:absolute;left:-9999px;top:0;width:0;height:0;background:var(--background);color:color-mix(in srgb, var(--foreground) 60%, var(--background))'
  document.documentElement.appendChild(probe)
  const style = getComputedStyle(probe)
  const color = toNativeColor(style.backgroundColor)
  const symbolColor = toNativeColor(style.color)
  probe.remove()
  if (!color || !symbolColor) return
  void window.myagent.setCaptionColors(color, symbolColor).catch(() => {})
}

/** Toggle the glass skin at the root so CSS can swap in flat opaque surfaces. */
export function applyGlassEffect(enabled: boolean): void {
  document.documentElement.dataset.glass = enabled ? 'on' : 'off'
}

export function applyTheme(theme: ThemePreference, themeId: ThemeId = 'default'): void {
  const root = document.documentElement
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const dark = theme === 'dark' || (theme === 'system' && systemDark)
  if (root.classList.contains('dark') !== dark || root.dataset.theme !== themeId) {
    // A theme flip repaints colour, background, border and shadow on nearly
    // every element; without this the per-element transitions smear the swap.
    const freeze = document.createElement('style')
    freeze.textContent = '*,*::before,*::after{transition:none !important}'
    document.head.appendChild(freeze)
    root.classList.toggle('dark', dark)
    root.dataset.theme = themeId
    void root.offsetHeight
    requestAnimationFrame(() => freeze.remove())
  }
  void window.myagent.setTheme(dark ? 'dark' : 'light')
  syncCaptionColors()
}

/**
 * Apply the interface font size. Only --ui-font-size moves — never the root
 * html font size — so the text-ui-* scale grows while layout geometry holds.
 */
export function applyFontSize(size: number): void {
  document.documentElement.style.setProperty('--ui-font-size', `${normalizeFontSize(size)}px`)
}

/** Apply the assistant response size; only --assistant-font-size moves. */
export function applyAssistantFontSize(size: number): void {
  document.documentElement.style.setProperty(
    '--assistant-font-size',
    `${normalizeAssistantFontSize(size)}px`
  )
}

/**
 * Apply the interface typeface. --font-ui is the only variable that moves;
 * --font-sans (and therefore Tailwind's font-sans utility) follows it, so
 * mono content and layout geometry are untouched.
 */
export function applyInterfaceFont(font: InterfaceFont): void {
  const stack = INTERFACE_FONTS.find((option) => option.id === font)?.stack ?? INTERFACE_FONTS[0].stack
  document.documentElement.style.setProperty('--font-ui', stack)
}
