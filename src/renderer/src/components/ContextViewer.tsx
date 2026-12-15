import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { SessionContext } from '../../../shared/protocol'
import { api, ApiError } from '../api'
import { cn } from '../util'
import { Popover, PopoverPopup, PopoverTrigger } from './ui/popover'
import HoverTooltip from './ui/HoverTooltip'
import { Alert02, Loading03 } from './ui/icons'

const compactNumber = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })

function ContextRing({ fraction, large = false }: { fraction: number | null; large?: boolean }): JSX.Element {
  const circumference = 2 * Math.PI * 15
  return (
    <svg viewBox="0 0 36 36" className={large ? 'size-16 shrink-0' : 'size-5 shrink-0'} aria-hidden>
      <circle cx="18" cy="18" r="15" fill="none" stroke="var(--border)" strokeWidth="3" />
      <circle
        cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - Math.min(1, Math.max(0, fraction ?? 0)))}
        transform="rotate(-90 18 18)"
      />
    </svg>
  )
}

const GRID_COLS = 30
const GRID_CELLS = GRID_COLS * 8
/** The whole ripple fits inside the compact press: every changed dot has
 *  started by this many ms, so the swap lands with the squeeze rather than
 *  trailing on after it. 1 rather than 0 for the first, since 0 reads as
 *  "unchanged". */
const RIPPLE_MS = 220

type KindId = 'system' | 'agents' | 'tools' | 'conversation'

/** The kinds as strengths of the ink, strongest first. */
const KIND_COLOUR: Record<KindId, string> = {
  system: 'var(--ctx-k-system)',
  agents: 'var(--ctx-k-agents)',
  tools: 'var(--ctx-k-tools)',
  conversation: 'var(--ctx-k-chat)'
}

/** The markers BuildSystemPrompt puts around the AGENTS.md section. */
const REPO_GUIDANCE_MARKER = '\n\nRepository instructions:\n'
const MODE_INSTRUCTIONS_MARKER = '\n\nMode instructions:\n'

/**
 * The AGENTS.md section of the system prompt, or "" when none was loaded. The
 * backend appends global then project guidance after the cwd line, so the
 * section runs from its marker to the profile's instructions (if any) at the
 * end of the prompt.
 */
function repositoryGuidance(prompt?: string): string {
  if (!prompt) return ''
  const start = prompt.indexOf(REPO_GUIDANCE_MARKER)
  if (start < 0) return ''
  const body = prompt.slice(start + REPO_GUIDANCE_MARKER.length)
  const end = body.indexOf(MODE_INSTRUCTIONS_MARKER)
  return (end < 0 ? body : body.slice(0, end)).trim()
}

/**
 * Which kind each dot is: one dot per slice of the window, filled in band
 * order. Dot i belongs to whichever kind's running total it falls inside, so a
 * dot never moves — compacting only changes which kind each index belongs to.
 */
function ownersFor(rows: ReadonlyArray<{ id: KindId; value: number }>, perCell: number): (KindId | null)[] {
  const owners: (KindId | null)[] = []
  if (perCell > 0) {
    for (const row of rows) {
      const count = row.value > 0 ? Math.max(1, Math.round(row.value / perCell)) : 0
      for (let i = 0; i < count && owners.length < GRID_CELLS; i++) owners.push(row.id)
    }
  }
  while (owners.length < GRID_CELLS) owners.push(null)
  return owners
}

/**
 * The odometer (taken from the context meter's figure): a digit that changes
 * rises a hair out of a 2px blur and lands a touch past its mark, left to
 * right 70ms apart — from below when the figure grows, from above when it
 * shrinks. Every digit is keyed by its place and its value, so one that did not
 * change never moves.
 */
function Roll({ text, up }: { text: string; up: boolean }): JSX.Element {
  const chars = text.split('')
  return (
    <span className="ctx-roll" aria-hidden="true">
      {chars.map((char, index) => {
        // Places counted from the right, so a new leading digit does not shift
        // the keys of the ones already there.
        const place = chars.length - 1 - index
        if (!/[0-9]/.test(char)) {
          return (
            <span key={`s${place}`} className="ctx-sym">
              {char}
            </span>
          )
        }
        return (
          <span key={`p${place}`} className="ctx-wheel">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span
                key={char}
                className="ctx-digit"
                initial={{ y: up ? '0.18em' : '-0.18em', opacity: 0, filter: 'blur(2px)' }} // motion:allow-blur — one-shot pop on a 30px figure
                animate={{ y: '0em', opacity: 1, filter: 'blur(0px)' }}
                exit={{ opacity: 0, filter: 'blur(2px)', transition: { duration: 0.16 } }}
                transition={{ duration: 0.5, ease: [0.34, 1.45, 0.64, 1], delay: index * 0.07 }} // motion:allow-long
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        )
      })}
    </span>
  )
}

function ContextCard({ snapshot, limit, percent, remaining, color, canCompact, compacting, onCompact }: {
  snapshot: SessionContext
  limit: number | null
  percent: number | null
  remaining: number | null
  color: string
  canCompact: boolean
  compacting: boolean
  onCompact: () => void
}): JSX.Element {
  // The backend reports only a total, so the per-category split is estimated
  // (~4 characters per token) and conversation takes whatever remains. The
  // AGENTS.md section gets its own row — carved out of the system prompt — so
  // loaded repository guidance is visible at a glance, and omitted entirely
  // when none was loaded.
  const total = snapshot.estimatedTokens
  const guidance = repositoryGuidance(snapshot.systemPrompt)
  const systemChars = Math.max(0, (snapshot.systemPrompt?.length ?? 0) - guidance.length)
  const system = Math.min(total, Math.round(systemChars / 4))
  const agents = guidance ? Math.min(total - system, Math.round(guidance.length / 4)) : 0
  const tools = Math.min(total - system - agents, Math.round((snapshot.tools ?? []).reduce((sum, t) => sum + t.name.length + t.description.length, 0) / 4))
  const conversation = Math.max(0, total - system - agents - tools)
  const rows = [
    { id: 'system' as const, label: 'System prompt', value: system, dot: 'bg-foreground' },
    ...(guidance ? [{ id: 'agents' as const, label: 'AGENTS.md', value: agents, dot: 'bg-foreground/70' }] : []),
    { id: 'tools' as const, label: 'Tools', value: tools, dot: 'bg-foreground/50' },
    { id: 'conversation' as const, label: 'Conversation', value: conversation, dot: 'bg-primary' }
  ]
  const perCell = limit ? limit / GRID_CELLS : 0
  const [active, setActive] = useState<KindId | null>(null)
  const owners = ownersFor(rows, perCell)
  const ownersKey = owners.join(',')

  // ── COMPACTING IS A RIPPLE, NOT A CUT ─────────────────────────────────
  // Compacting changes which kind each dot belongs to; a delay that grows along
  // the indices that changed turns that swap into a ripple from the near end.
  // Only a shrink ripples — ordinary growth just eases each dot's colour.
  const [swap, setSwap] = useState<{
    was: (KindId | null)[]
    delays: number[]
    mark: string
  } | null>(null)
  const [wave, setWave] = useState(0)
  const previous = useRef<{ owners: (KindId | null)[]; total: number } | null>(null)
  useEffect(() => {
    const before = previous.current
    previous.current = { owners, total }
    if (!before) return
    const changed = owners.map((owner, index) => owner !== before.owners[index])
    if (!changed.includes(true) || total >= before.total) return
    const first = changed.indexOf(true)
    const last = changed.lastIndexOf(true)
    const delays = changed.map((isChanged, index) =>
      isChanged ? 1 + Math.round(((index - first) / (last - first || 1)) * RIPPLE_MS) : 0
    )
    setSwap({ was: before.owners, delays, mark: String(total) })
    setWave((value) => value + 1)
  }, [ownersKey, total])

  // Which way the wheels turn: up for more, down for less.
  const lastTotal = useRef(total)
  const up = useRef(true)
  if (total !== lastTotal.current) {
    up.current = total > lastTotal.current
    lastTotal.current = total
  }

  const figure = compactNumber.format(total)
  return (
    <div>
      <div className="px-4 pb-4 pt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-ui-sm font-medium text-foreground">Context window</span>
          <span className="max-w-[60%] truncate rounded-md bg-hover px-2 py-1 font-mono text-ui-xs text-muted-foreground" title={snapshot.model}>{snapshot.model}</span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <div className="text-ui-xl font-semibold tabular-nums text-foreground">
            <span className="ctx-num">
              <span className="sr-only">{figure}</span>
              <Roll text={figure} up={up.current} />
            </span>
            <span className="ml-2 text-ui-sm font-normal text-muted-foreground">of {limit ? compactNumber.format(limit) : 'unknown'} tokens</span>
          </div>
          {percent !== null && <span className={cn('text-ui-sm font-medium tabular-nums', color)}>{percent}%</span>}
        </div>
        {/* The field gives under the press as the figure rolls: a/b flips on
            every ripple so the keyframes restart. */}
        <div
          className="ctx-grid mt-3 grid gap-[3px]"
          data-wave={wave ? (wave % 2 ? 'a' : 'b') : undefined}
          style={{ gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))` }}
          role="img"
          aria-label={`${percent ?? 0}% of the context window used`}
        >
          {owners.map((owner, index) => {
            const delay = swap?.delays[index] ?? 0
            const swapping = Boolean(swap && delay > 0)
            const was = swap?.was[index] ?? null
            return (
              <span
                // A dot that changes kind is a new element, so its swap
                // animation starts again; the rest keep theirs.
                key={swapping ? `${index}-${swap?.mark}` : index}
                className="ctx-dot aspect-square"
                data-kind={owner ?? undefined}
                data-swap={swapping ? (owner === null ? 'drain' : 'fill') : undefined}
                data-dim={active !== null && owner !== active ? true : undefined}
                style={
                  swapping
                    ? ({
                        transitionDelay: `${delay}ms`,
                        animationDelay: `${delay}ms`,
                        '--ctx-was': was ? KIND_COLOUR[was] : 'var(--ctx-empty)',
                        '--ctx-now': owner ? KIND_COLOUR[owner] : 'var(--ctx-empty)'
                      } as CSSProperties)
                    : undefined
                }
              />
            )
          })}
        </div>
        <ul className="m-0 mt-4 flex list-none flex-col gap-1 p-0">
          {rows.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 text-ui-sm text-foreground">
              <span
                tabIndex={0}
                onMouseEnter={() => setActive(row.id)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(row.id)}
                onBlur={() => setActive(null)}
                data-on={active === row.id || undefined}
                className="ctx-chip -mx-2 cursor-default outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className={cn('size-2 rounded-[2px]', row.dot)} />
                {row.label}
              </span>
              <span className="font-medium tabular-nums">{compactNumber.format(row.value)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-center justify-between border-t border-border bg-hover/50 px-4 py-3 text-ui-sm text-muted-foreground">
        <span className="tabular-nums">{remaining !== null ? `${compactNumber.format(remaining)} left` : 'Capacity unknown'}</span>
        <button
          type="button"
          onClick={onCompact}
          disabled={!canCompact}
          className="ctx-act rounded-md px-2 py-1 font-medium text-foreground outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-[var(--disabled-opacity)]"
        >
          {compacting ? 'Compacting…' : 'Compact'}
        </button>
      </div>
    </div>
  )
}

export default function ContextViewer({
  sessionId, running, revision, model
}: {
  sessionId: string
  running: boolean
  revision: number
  model?: string
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [snapshot, setSnapshot] = useState<SessionContext | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [compacting, setCompacting] = useState(false)

  useEffect(() => {
    let cancelled = false
    let pending = false
    const fetchContext = async (): Promise<void> => {
      if (pending) return
      pending = true
      try {
        const data = await api.sessionContext(sessionId, open)
        if (!cancelled) {
          if (!data || !Number.isFinite(data.estimatedTokens)) throw new Error('The backend did not return a context snapshot.')
          setSnapshot(data)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiError && err.code === -32601
            ? 'This server does not support the context viewer yet. Update the myagent backend to enable it.'
            : err instanceof Error ? err.message : 'Could not load context.')
        }
      } finally {
        pending = false
        if (!cancelled) setLoading(false)
      }
    }
    setLoading(true)
    // Coalesce message updates; streaming text does not change revision.
    const timer = window.setTimeout(() => void fetchContext(), 200)
    const interval = running || open ? window.setInterval(() => void fetchContext(), 10000) : undefined
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      if (interval !== undefined) window.clearInterval(interval)
    }
  }, [sessionId, open, running, revision, model, refresh])

  const limit = snapshot?.modelContextWindow || snapshot?.harnessContextWindow || null
  const fraction = snapshot && limit ? snapshot.estimatedTokens / limit : null
  const percent = fraction === null ? null : Math.round(fraction * 100)
  const color = fraction !== null && fraction >= 0.95 ? 'text-destructive-foreground'
    : fraction !== null && fraction >= 0.7 ? 'text-warning-foreground' : 'text-primary'
  const remaining = snapshot && limit ? Math.max(0, limit - snapshot.estimatedTokens) : null

  const compact = async (): Promise<void> => {
    setCompacting(true)
    try {
      await api.compact(sessionId)
      setRefresh((value) => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not compact context.')
    } finally {
      setCompacting(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <HoverTooltip
        label={percent !== null ? `${percent}% used` : error ? 'Context usage unavailable' : 'Loading context usage'}
      >
        <PopoverTrigger
          render={
            <button
              type="button"
              aria-label="Session context window"
              className={cn('grid size-8 shrink-0 place-items-center rounded-full outline-none transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring', error ? 'text-muted-foreground' : color)}
            />
          }
        >
          <ContextRing fraction={fraction} />
        </PopoverTrigger>
      </HoverTooltip>
      <PopoverPopup
        align="end"
        sideOffset={8}
        className="w-[340px] overflow-hidden rounded-xl border-popover-border bg-popover p-0 text-ui-base text-popover-foreground shadow-md"
        viewportClassName="p-0"
      >
        {snapshot ? (
          <ContextCard
            snapshot={snapshot}
            limit={limit}
            percent={percent}
            remaining={remaining}
            color={color}
            canCompact={!error && !running && !compacting}
            compacting={compacting}
            onCompact={() => void compact()}
          />
        ) : (
          <p role={error ? 'alert' : 'status'} className="m-0 flex items-start gap-2 p-4 text-ui-sm text-muted-foreground">
            {error ? <Alert02 size={16} className="shrink-0 text-destructive-foreground" /> : <Loading03 size={14} className="animate-spin" />}
            {error ?? 'Loading context…'}
          </p>
        )}
      </PopoverPopup>
    </Popover>
  )
}
