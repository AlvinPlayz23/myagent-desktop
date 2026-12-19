# Plan: port 2desktop design into desktop

Target: `desktop/` (working myagent Electron client).
Source: `2desktop/` (design port of the Codex/Synara references, coss ui, mock data).

Goal: take the **look, colors, motion and layout** from `2desktop/` and apply it
to the real app in `desktop/`. Keep every real feature of `desktop/`:
the WebSocket API, sessions, providers, contenteditable composer (@file
mentions, slash commands, attachments, review comments, voice), themes,
preferences, tool cards, subagents, right dock, git, tabs mode.

Do **not** copy 2desktop's mock data, coss ui kit wholesale, or its
React 19-only code. Re-express the design with desktop's own primitives
(`components/ui/*`, `motion/react`, `styles.css` tokens).

Stack notes:

- 2desktop uses `framer-motion@11`; desktop uses `motion@12` (`motion/react`).
  Same API for what we need. Port motion values, import from `motion/react`.
- 2desktop sets `html { font-size: 14.4px }` (0.9 scale) and writes rem values
  against it. Desktop has `--ui-font-size` (user setting) and a `--text-ui-*`
  scale. Do **not** set root `font-size`. Convert 2desktop sizes to the real
  pixel values they render at (rem × 14.4) and express them in desktop tokens
  or px.
- Desktop already has `react-aria-components@1.17.0`, same as 2desktop.
- Desktop's `scripts/check-motion.mjs` and `scripts/check-design.mjs` must
  pass. No animated `filter`/`blur`; use desktop's motion vocabulary where a
  rule applies, or extend the checker with a documented exception.
- Desktop respects `preferences.reducedMotion` through `MotionConfig` in
  `App.tsx`; 2desktop checks `useReducedMotion()`. Desktop's wrapper covers it
  for motion components, keep it for new ones.

---

## Phase 0 — Tokens and overall coloring

Files: `src/renderer/src/styles.css` (default `:root` ~375–470 and `.dark`
~800–960), `src/renderer/src/App.tsx` (main panel corners).

Map 2desktop workspace tokens (`2desktop/src/renderer/src/assets/main.css`,
lines ~250–373) onto desktop's default theme:

| Role                       | Light (2desktop) | Dark (2desktop) |
| -------------------------- | ---------------- | --------------- |
| main panel                 | `#ffffff`        | `#131313`       |
| shell / sidebar            | `#dcdcdc`        | `#171717`       |
| selected row               | `#cbcbcb`        | `#262626`       |
| hover                      | `#f0f0f0`        | `#262626`       |
| text primary               | `#1d1d1f`        | `neutral-50`    |
| text secondary (`ink-soft`)| `#3a3a3c`        | `neutral-300`   |
| text muted                 | `#8e8e93`        | `neutral-500`   |
| text faint / placeholder   | `#b4b4b4`        | `neutral-600`   |
| hairline / border          | `#e6e6e8`, `#d4d4d8` | `neutral-800` |
| user bubble                | `#f2f2f3`        | `neutral-800`   |
| inline code chip           | `#f3f3f4`        | `neutral-800`   |
| chip bar under composer    | `#f4f4f4`        | `neutral-900`   |
| link                       | `#1a73e8`        | `accent-300`    |

- Desktop derives surfaces from anchors (`--canvas`, `--ink`, `--brand`) plus
  mix strengths (`--s1..--s4`, `--line`, `--line-strong`, `--rail-s`). Tune the
  default theme's anchors/mixes to land on the table above. Where a mix does
  not hit the exact value, add an explicit override for the default theme only.
- Keep the ~35 named themes working. They read the same anchors, so they adapt
  automatically. Only `themeId: 'default'` gets the new palette.
- Main panel left corners: 2desktop gives `<main>` `rounded-l-[0.625rem]` on
  the sidebar ground (`#dcdcdc` / `#171717`). Desktop currently uses a seamless
  canvas. Apply the inset rounded panel when the sidebar is visible and
  translucency is off. Keep the `[data-backdrop]`/acrylic path working; test it.
- Fonts: Inter Variable is already the default UI face. Decide on mono:
  2desktop uses Geist Mono, desktop uses IBM Plex Mono. Default: keep IBM Plex
  Mono (it is a Settings option and used in code/diff/terminal).

## Phase 1 — Sidebar open/close transition and look

Files: `src/renderer/src/App.tsx` (sidebar mount ~1043), `components/Sidebar.tsx`
(~578–596, groups ~753–830).

- Current: CSS `transition-[width]`, 160ms collapse / 180ms expand, 0/w-264px.
- 2desktop recipe (`2desktop/src/renderer/src/App.tsx` + `Sidebar.tsx`):
  outer wrapper animates `width: 0 ↔ 18.75rem` + `opacity: 0 ↔ 1`, inner
  wrapper animates `x: '-100%' ↔ 0`, duration **0.32s**, ease
  `[0.23, 1, 0.32, 1]`, `will-change: width, opacity` / `transform`,
  `AnimatePresence initial={false}`, reduced motion → duration 0.
- Apply the same width + translateX recipe to desktop's sidebar. Keep the
  sidebar mounted (animate the mounted element, no unmount) so search state,
  scroll position and focus survive a toggle. Keep desktop's 264px width (or
  bump to the 270px that 18.75rem × 14.4 renders at — pick one).
- Keep the expand button in the top strip; adjust fade delays if the timing
  changes.
- Folder/group expand: 2desktop uses `AnimatePresence` with
  `height: 0 ↔ auto`, `opacity 0 ↔ 1`, 0.2s, ease `[0.23, 1, 0.32, 1]`.
  Use it for desktop's project/group lists and pinned/running groups.
- Rows and header: 2desktop rows are rounded 0.5rem, 1.875rem/2rem tall,
  text 0.8125–0.875rem, muted icons. Restyle desktop rows with the Phase 0
  tokens; keep desktop's extras (search, menus, pin/archive, rename, run
  indicators, project avatars, tabs mode).
- 2desktop sidebar bottom has a `Settings` row (h 3.25rem, opens the modal).
  Desktop already has a Settings button; restyle it and move it to the footer
  if it is not there already.

## Phase 2 — Composer

Files: `components/Composer.tsx`, `components/Home.tsx`, `styles.css`.

- Keep all behavior: contenteditable with `@file` mention chips, slash
  commands, file attachments, review comments, drag-drop, voice record,
  stop/send, queued follow-ups, drafts, variants (`classic` / `footer`),
  model + effort pickers, Home composer.
- Shell from `2desktop/.../workspace/Composer.tsx`:
  - card: `rounded-[1rem]` (16px), light border `#d4d4d8`, bg white, shadow
    `0 2px 12px rgba(0,0,0,0.09), 0 1px 3px rgba(0,0,0,0.05)`;
    dark: no border, bg `#262626`, larger shadow.
  - input text: 0.9375rem / 1.5 line height, padding `0.875rem 0.875rem 0`,
    placeholder `#b4b4b4`. Keep desktop auto-grow.
  - bottom row: round ghost icon buttons 2rem (32px), ghost text pills
    0.8125rem, model trigger pill, voice/send primary circle 1.75rem (28px),
    dark fill `#222` (light) / `#262626` (dark).
- "Approve for me" pill in 2desktop: map to desktop's permission mode control
  (Shield icon button) and render it in the same pill style, or omit if no
  matching state exists.
- New-chat chip bar (2desktop `NewChat.tsx`): bar attached under the composer,
  `mx-[0.625rem] -mt-px h-[2.0625rem] rounded-b-[0.75rem] border-t-0
  bg-#f4f4f4 px-3 text-[0.8125rem]` with project / environment / branch items.
  Map to desktop's real project picker (`Home.tsx` header row) and the
  composer's folder/branch chips. `environment` has no desktop concept —
  show "Local" only if a concept exists, otherwise omit.
- Both `classic` and `footer` variants get the new shell. Compact (session
  header) composer only gets the token colors.

## Phase 3 — Model selector

Files: `components/ModelEffortPicker.tsx` (611 lines),
`components/ModelSelectorGallery.tsx`, `components/EffortSlider.tsx`, used in
`Composer.tsx` and `Home.tsx`. Reference: `2desktop/.../ModelSelector.tsx`.

Port the look and interaction:

- Trigger pill: ghost, rounded-full, 0.8125rem; zap icon; model name with
  `AnimatePresence mode="popLayout"` + y/opacity swap 0.16s; effort text in
  faint color; chevron rotates 180° in 0.18s. Active state bg hover.
- Popover: anchored `bottom-full right-0`, width `min(17rem, 100vw-2rem)`,
  margin-bottom 0.5rem, radius 0.875rem, shadow, open
  `opacity 0→1, scale .96→1, y 5.4px→0` 0.2s, exit 0.14s, origin bottom
  right; search row 2.5rem with 0.875rem icon; list rows ~30.6px (2desktop
  ROW constant), active row highlight, keyboard nav (↑ ↓ Enter Esc),
  outside click closes.
- Detail card to the left of the list (`right-full mr-2`, 17rem, lg+ only):
  model name, description, and a bottom strip with Intelligence/Speed meters
  and context window. Card top follows the active row (2desktop:
  `LIST_TOP + active * ROW - 7.2`).
- Data mapping: build rows from `ProvidersInfo` models (real providers).
  Use description/context only if protocol metadata has it; check
  `shared/protocol.ts`. Intelligence/Speed have no backend data — hide those
  meters when absent, do not hardcode fake values. Default model and effort
  selection must keep writing through the existing `onSelectModel`/effort
  callbacks.
- Keep the effort control: the `slider`/`chips` preference and
  `ModelEffortPicker`'s logic stay; restyle to the same popover language.
- `ModelSelectorGallery` variant: retheme to the same tokens/motion, keep the
  variant selectable in Settings → Appearance.
- Motion values use `motion/react`, ease `[0.23, 1, 0.32, 1]`.

## Phase 4 — Model response text (conversation / thread)

Files: `components/Chat.tsx`, `components/MessageView.tsx`,
`components/Markdown.tsx` / `LazyMarkdown.tsx`, `styles.css` (transcript,
prose, message bubble rules). Reference: `2desktop/.../workspace/Thread.tsx`
and `main.css` `.composer-input`.

- Reading column: max width **47.5rem** (684px at 16px, ×0.9 ≈ 684px —
  confirm at 14.4px scale: 47.5 × 14.4 = 684px), horizontal padding 20px
  (40px ≥ sm), top padding 28px, bottom padding 180px. Desktop currently uses
  its own column width; align it.
- Body text: 0.90625rem (≈13px at 90% / 14.5px raw) at line-height **1.75**,
  color ink. Apply to markdown prose in transcript. Compare against desktop's
  current message body size and keep `preferences.messageSize` working.
- User message bubble: right aligned, max-width 85%, radius 1rem (16px), bg
  `#f2f2f3` (dark `#262626`), padding 0.75rem 0.375rem, text ink.
- Inline code chip: radius 0.375rem, bg `#f3f3f4` (dark `#262626`), padding
  `0.125rem 0.375rem`, mono 0.8125rem, margin-x 1px.
- Links: `#1a73e8` (dark accent-300).
- Paragraph/block rhythm: the 2desktop mock uses very large margins
  (~2.8–3.1rem between paragraphs, 3.125rem after the user bubble). Verify
  against the real 2desktop screen; if it reads as mock spacing, use a
  moderate token (~1rem) instead and note the deviation.
- Lists: `flex flex-col gap-2 pl-[1.125rem] list-disc`, marker ink.
- Scroll-to-latest: centered 32px circle, 1px hairline border, white bg
  (dark `#262626`), small shadow, positioned above the composer.
- Bottom fade: gradient from transparent to panel color above the composer;
  composer wrapper max-width 46.5rem, centered, bottom padding 12px.
- Keep desktop's tool cards, reasoning rail, subagents, turn summaries,
  message actions, diff blocks, attachments. They pick up the new palette
  through tokens; only fix hard-coded colors that clash.

## Phase 5 — Settings modal

Files: `components/Settings.tsx`, `App.tsx` (~view `'settings'`),
`components/SettingsKit.tsx`, lazy import at `App.tsx:46`.
Reference: `2desktop/.../workspace/settings/settings-modal.tsx` +
`settings-rows.tsx`, `settings-general.tsx`, `settings-appearance.tsx`,
`assets/theme.css`, `assets/ui.css`.

- Change Settings from a full-window view to a modal overlay:
  - backdrop: black at 20% (`--overlay`), click closes; Esc closes.
  - panel: centered, **871×614** max, `max-h-[calc(100dvh-2rem)]`,
    `max-w-[calc(100vw-2rem)]`, radius 1.5rem, bg panel, subtle shadow.
  - rail: 15rem wide, secondary bg (`#f5f5f5` / dark), right border, rows
    rounded 0.5rem with icon + label, selected row bg secondary hover.
  - content: 2rem horizontal padding, fixed title row, scroll region below
    (use desktop's existing ScrollFade if it fits).
  - open: backdrop fades, panel `opacity 0→1, scale 0.85→1` 300ms; close
    reverses. 2desktop also blurs the panel — skip the blur (desktop's
    `check-motion.mjs` forbids animated filters). Reduced motion = no scale.
  - aria: role dialog, `aria-modal`, focus trap, restore focus on close.
- Keep desktop's real pages, controls and search index: Appearance,
  Navigation, Chat, Providers, Archive, Shortcuts, About. Re-group under
  rail headings if useful (Preferences / Services / System already exist).
- Do **not** port 2desktop's mock-only pages (Profile, Billing, Rules,
  Storage, Tools, Plugins, Developer, Skills, Git, Marketplace). They have no
  backend in desktop. Only style the real pages with 2desktop's page
  primitives: row recipe, section headers, switch, segmented control, inputs,
  buttons, toasts.
- Keep shortcuts (`mod+,`), sidebar Settings button, and `view === 'settings'`
  behavior. In tabs mode Settings still opens as a modal.
- `SettingsModal` from 2desktop is ~full coss/remix-icons stack. Do not copy
  it. Copy only the shell layout/metrics/motion into `Settings.tsx`.

## Phase 6 — Verification

- `cd desktop && pnpm typecheck`
- `cd desktop && pnpm lint` (motion + design scripts)
- `cd desktop && pnpm build`
- Visual check against 2desktop: run `pnpm dev` in both, or use
  `desktop/scripts/capture-preview.mjs` / `screenshot.ps1` and inspect the
  PNGs. Check light and dark, sidebar open/closed, composer empty/filled,
  model menu open with detail card, transcript with long answer, Settings
  modal open.
- Keep existing smoke checks if runnable (`desktop/scripts/smoke.mjs`).

## Order of work

1. Phase 0 tokens (base for everything)
2. Phase 1 sidebar motion + look
3. Phase 2 composer
4. Phase 3 model selector
5. Phase 4 response text
6. Phase 5 settings modal (largest surface, last)

## Open decisions (defaults chosen)

1. **Themes**: keep the ~35 named themes; only restyle the default theme.
   (Default: keep.)
2. **Window translucency/acrylic**: keep the feature; new palette applies
   when it is off, and as the base under translucency. (Default: keep.)
3. **2desktop mock settings pages**: omit. Only real pages. (Default: omit.)
4. **Mono font**: keep IBM Plex Mono. (Default: keep.)
5. **Model detail meters**: show only when real data exists; no fake values.
   (Default: hide when absent.)
6. **Transcript paragraph gap**: match 2desktop if it reads right in the real
   app; otherwise use a moderate gap. (Default: verify visually.)

## Do not touch

- Existing uncommitted work in `desktop/` (`AgentRuns.*`, `SubagentRunsCard.tsx`,
  modified `App.tsx`/`Composer.tsx`/`Home.tsx`/`SubagentNotice.tsx`/
  `SubagentToolCard.tsx`/`ToolGroup.tsx`). Work around it; do not revert or
  overwrite it.
- The Go backend, TUI, and `2desktop/` files (reference only, keep untouched).
