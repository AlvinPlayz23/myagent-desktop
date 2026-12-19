"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import s from "./AgentRuns.module.css";
import { Count, TextSwap } from "./TextSwap";
import { CheckmarkCircle02, ChevronDown, Robot01 } from "./ui/icons";
import { useNow } from "../hooks/use-now";

/*
 * Agent Runs: sub-agents working in parallel. One card, one row per agent
 * with its status, its current step and a live timer.
 *
 * Adapted from the aicss.dev registry block onto this app's design system:
 * semantic tokens instead of a hardcoded palette, the text-ui-* scale, the
 * shared motion tokens, and Hugeicons for the chrome glyphs. The animated
 * bot stays: it is a status illustration, like Orb or PixelIndicator, not
 * an icon.
 */

export type AgentRunStatus = "queued" | "running" | "done" | "failed" | "stopped";

export type AgentRun = {
  id: string;
  name: string;
  status: AgentRunStatus;
  /** The current step while running; the outcome once done. */
  step?: string;
  /** One line under a failed run. */
  error?: string;
  /** Date.now() when the run started. The timer counts from here. */
  startedAt?: number;
  /** Date.now() when the run ended. Freezes the timer. */
  endedAt?: number;
};

export const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function cx(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(" ");
}

export function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** 12s, 1m 04s. */
export function formatElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  if (total < 60) return `${total}s`;
  return `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, "0")}s`;
}

export function isActive(status: AgentRunStatus) {
  return status === "running" || status === "queued";
}

export function elapsedOf(run: AgentRun, now: number) {
  if (run.startedAt === undefined) return 0;
  return (run.endedAt ?? now) - run.startedAt;
}

/** Wall time from the first start to the last end. */
export function totalOf(runs: AgentRun[], now: number) {
  const starts = runs.map((r) => r.startedAt).filter((t): t is number => t !== undefined);
  if (!starts.length) return 0;
  const ends = runs.map((r) => r.endedAt ?? now);
  return Math.max(...ends) - Math.min(...starts);
}

/* ------------------------------------------------------------------ */
/* Glyphs                                                              */
/* ------------------------------------------------------------------ */

/**
 * One 16px glyph per status. Running (and queued), a tiny AI Bot in its
 * round body whose eyes glance around the work. Once it ends, the bot
 * fades away into a plain mark: a circled check, a red alert or a grey stop.
 */
export function AgentRunGlyph({ status }: { status: AgentRunStatus }) {
  const grad = `ar-bot-${useId().replace(/:/g, "")}`;
  return (
    <span className={s.indicator} data-status={status} aria-hidden>
      <svg className={s.bot} viewBox="-14.5 -14.5 29 29" width="16" height="16">
        <defs>
          <radialGradient id={grad} gradientUnits="userSpaceOnUse" cx="-4.8" cy="-6.4" r="24">
            <stop offset="0" className={s.botStop1} />
            <stop offset="1" className={s.botStop2} />
          </radialGradient>
        </defs>
        <circle className={s.botBrand} r="13" fill={`url(#${grad})`} />
        <g className={s.botEyes}>
          <g className={s.botLook}>
            <rect x="-4.6" y="-5.6" width="2.8" height="6" rx="1.4" />
            <rect x="1.8" y="-5.6" width="2.8" height="6" rx="1.4" />
          </g>
        </g>
        <path className={s.botMark} data-mark="done" strokeWidth="1.93" d="M-3.625 0.906-0.906 3.625 3.625-2.719M10.875 0a10.875 10.875 0 1 1-21.75 0 10.875 10.875 0 0 1 21.75 0Z" />
        <g className={s.botMark} data-mark="failed">
          <circle r="11" />
          <path d="M0 -5.6V0.8M0 5.2V5.3" />
        </g>
        <rect className={s.botMark} data-mark="stopped" x="-4.6" y="-4.6" width="9.2" height="9.2" rx="2" />
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Swap for one-line text that ellipsizes                              */
/* ------------------------------------------------------------------ */

const SWAP_MS = 340;

/**
 * Same motion as the shared TextSwap (out, then in), in one grid cell. Kept
 * local only because the step must ellipsize inside its column, and TextSwap
 * holds its natural width.
 */
export function LineSwap({ swapKey, children, className }: { swapKey: string; children: ReactNode; className?: string }) {
  const [out, setOut] = useState<{ key: string; node: ReactNode; n: number } | null>(null);
  const [n, setN] = useState(0);
  const last = useRef({ key: swapKey, node: children });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useIsoLayoutEffect(() => {
    if (last.current.key !== swapKey) {
      const next = n + 1;
      setOut({ ...last.current, n: next });
      setN(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setOut(null), SWAP_MS);
    }
    last.current = { key: swapKey, node: children };
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <span className={cx(s.swap, className)}>
      {out && (
        <span key={"out-" + out.n} className={s.swapOut} aria-hidden>
          {out.node}
        </span>
      )}
      <span key={"in-" + n} className={s.swapIn} data-enter={n > 0 || undefined}>
        {children}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Card, header and rows                                               */
/* ------------------------------------------------------------------ */

/** "halted": nothing runs any more, but a run failed or was stopped. */
export type AgentRunsPhase = "running" | "done" | "halted";

export function phaseOf(runs: AgentRun[]): AgentRunsPhase {
  if (runs.some((r) => isActive(r.status))) return "running";
  return runs.every((r) => r.status === "done") ? "done" : "halted";
}

export function AgentRunsCard({
  className,
  label = "Agent runs",
  cardRef,
  focusable,
  collapsed,
  children,
  ...rest
}: {
  className?: string;
  label?: string;
  cardRef?: Ref<HTMLElement>;
  /** Lets the card take focus, for controls that collapse away. */
  focusable?: boolean;
  /** Folded to its header: the bottom padding eases to match the top. */
  collapsed?: boolean;
  children: ReactNode;
  "data-phase"?: string;
}) {
  return (
    <section
      ref={cardRef}
      className={cx(s.card, focusable && s.focusless, className)}
      data-collapsed={collapsed || undefined}
      tabIndex={focusable ? -1 : undefined}
      aria-label={label}
      {...rest}
    >
      {children}
    </section>
  );
}

/** The header copy: "3 agents running" while working, "Ran 4 agents for 1m 06s" once done. */
export function AgentRunsTitle({
  runs,
  now,
  override,
}: {
  runs: AgentRun[];
  now: number;
  /** Replaces the copy, swapping in place. */
  override?: { value: string; node: ReactNode };
}) {
  const active = runs.filter((r) => isActive(r.status)).length;
  const failed = runs.filter((r) => r.status === "failed").length;
  const stopped = runs.filter((r) => r.status === "stopped").length;
  const halted = failed + stopped;
  const done = active === 0;
  const haltedText = failed && stopped ? "need attention" : failed ? "failed" : "stopped";
  const key =
    override?.value ??
    (done ? (halted ? `halted-${haltedText}-${halted === 1 ? "one" : "many"}` : "done") : active === 1 ? "one" : "many");
  return (
    <TextSwap value={key} className={s.title}>
      {override ? (
        override.node
      ) : done && halted ? (
        <>
          <Count value={halted} /> {halted === 1 ? "agent" : "agents"}{" "}
          {halted === 1 && haltedText === "need attention" ? "needs attention" : haltedText}
        </>
      ) : done ? (
        <>
          Ran {runs.length} {runs.length === 1 ? "agent" : "agents"}
          <span className={s.titleMuted}> for {formatElapsed(totalOf(runs, now))}</span>
        </>
      ) : (
        // While anything runs, the label shimmers. The valley is a mask, not
        // clipped text, so the rolling digits fade out cleanly.
        <span className={s.titleLive}>
          <Count value={active} /> {active === 1 ? "agent" : "agents"} running
        </span>
      )}
    </TextSwap>
  );
}

export function AgentRunsHeader({
  phase,
  title,
  meta,
  collapsed,
  onToggle,
}: {
  phase: AgentRunsPhase;
  title: ReactNode;
  /** Right side of the header. */
  meta?: ReactNode;
  /** With `onToggle`, the header folds the card. */
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const icon = (
    <span className={s.headIcon}>
      <Robot01 size={14} strokeWidth={1.75} className={cx(s.headGlyph, s.headFan)} aria-hidden />
      <CheckmarkCircle02 size={14} strokeWidth={1.75} className={cx(s.headGlyph, s.headCheck)} aria-hidden />
      {onToggle && <ChevronDown size={13} strokeWidth={1.8} className={s.headChevron} aria-hidden />}
    </span>
  );
  if (onToggle) {
    return (
      <button
        type="button"
        className={cx(s.head, s.headToggle)}
        data-phase={phase}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Show agent runs" : "Hide agent runs"}
        onClick={onToggle}
      >
        {icon}
        {title}
        {meta !== undefined && <span className={s.meta}>{meta}</span>}
      </button>
    );
  }
  return (
    <div className={s.head} data-phase={phase}>
      {icon}
      {title}
      {meta !== undefined && <span className={s.meta}>{meta}</span>}
    </div>
  );
}

/**
 * Folding state for the card. Uncontrolled by default; pass `collapsed` and
 * `onCollapsedChange` to control it. `collapseWhenDone` folds the card once
 * every run has finished and opens it again when a new run starts.
 */
export function useRunsCollapse({
  phase,
  collapsed: controlled,
  defaultCollapsed = false,
  onCollapsedChange,
  collapseWhenDone = false,
}: {
  phase: AgentRunsPhase;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  collapseWhenDone?: boolean;
}) {
  const [own, setOwn] = useState(defaultCollapsed);
  const collapsed = controlled ?? own;
  const set = useRef<(v: boolean) => void>(() => {});
  set.current = (v: boolean) => {
    if (controlled === undefined) setOwn(v);
    onCollapsedChange?.(v);
  };
  const last = useRef(phase);
  useEffect(() => {
    const prev = last.current;
    last.current = phase;
    if (!collapseWhenDone || prev === phase) return;
    if (phase === "done") set.current(true);
    else if (prev === "done" && phase === "running") set.current(false);
  }, [phase, collapseWhenDone]);
  return { collapsed, toggle: () => set.current(!collapsed) };
}

/** The step, right after the name: shimmers while running, swaps to the outcome once done. */
export function AgentRunStep({ run }: { run: AgentRun }) {
  const text =
    run.status === "failed"
      ? run.error ?? run.step ?? "Failed"
      : run.status === "stopped"
        ? "Stopped"
        : run.step ?? "";
  return (
    <LineSwap swapKey={run.status + ":" + text} className={s.step}>
      <span className={cx(s.ellipsis, run.status === "running" && s.shimmer)} data-status={run.status}>
        {text}
      </span>
    </LineSwap>
  );
}

export function AgentRunTime({ run, now }: { run: AgentRun; now: number }) {
  const on = run.startedAt !== undefined;
  return (
    <span className={s.time} data-on={on || undefined} aria-hidden={!on || undefined}>
      {formatElapsed(elapsedOf(run, now))}
    </span>
  );
}

/**
 * One row: glyph, name, step and time on a shared grid, so every name column
 * lines up. `as="button"` makes the whole row a toggle.
 */
export function AgentRunRow({
  run,
  now,
  as = "div",
  index = 0,
  trailing,
  below,
  className,
  buttonProps,
}: {
  run: AgentRun;
  now: number;
  as?: "div" | "button";
  index?: number;
  /** Right of the time, such as a chevron or a stop button. */
  trailing?: ReactNode;
  /** Under the row, full width: an error, actions, tool calls. */
  below?: ReactNode;
  className?: string;
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement>;
}) {
  const inner = (
    <>
      <AgentRunGlyph status={run.status} />
      <span className={s.main}>
        <span className={s.name} data-status={run.status}>
          {run.name}
        </span>
        <AgentRunStep run={run} />
      </span>
      <AgentRunTime run={run} now={now} />
    </>
  );
  return (
    <li className={cx(s.item, className)} style={{ "--ar-i": index } as CSSProperties} data-status={run.status}>
      {as === "button" ? (
        <button type="button" className={cx(s.row, s.rowButton)} {...buttonProps}>
          {inner}
          {trailing}
        </button>
      ) : (
        <div className={s.row}>
          {inner}
          {trailing}
        </div>
      )}
      {below}
    </li>
  );
}

export function AgentRunsList({
  children,
  className,
  trailing,
  flush,
}: {
  children: ReactNode;
  className?: string;
  trailing?: boolean;
  /** Drops the list's top inset, for a row used without the card. */
  flush?: boolean;
}) {
  return (
    <ol className={cx(s.list, flush && s.listFlush, className)} data-trailing={trailing || undefined}>
      {children}
    </ol>
  );
}

/** Collapses to zero height with a grid-rows transition. Sets `inert` while closed. */
export function AgentRunsCollapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useIsoLayoutEffect(() => {
    if (ref.current) (ref.current as HTMLElement & { inert: boolean }).inert = !open;
  }, [open]);
  return (
    <div ref={ref} className={cx(s.collapse, className)} data-open={open ? "true" : "false"} aria-hidden={!open || undefined}>
      <div className={s.collapseInner}>{children}</div>
    </div>
  );
}

export function Live({ children }: { children: ReactNode }) {
  return (
    <span className={s.srOnly} role="status" aria-live="polite">
      {children}
    </span>
  );
}

export function announce(runs: AgentRun[], now: number) {
  const active = runs.filter((r) => isActive(r.status)).length;
  const halted = runs
    .filter((r) => r.status === "failed" || r.status === "stopped")
    .map((r) => `${r.name} ${r.status}`);
  if (!active && !halted.length) return `Ran ${runs.length} agents for ${formatElapsed(totalOf(runs, now))}`;
  return [active ? `${active} of ${runs.length} agents running` : "No agents running", ...halted].join(". ");
}

/* ------------------------------------------------------------------ */
/* The component                                                       */
/* ------------------------------------------------------------------ */

export function AgentRuns({
  runs,
  label,
  collapsed,
  defaultCollapsed,
  onCollapsedChange,
  collapseWhenDone,
}: {
  runs: AgentRun[];
  label?: string;
  /** Controlled folding. Leave out to let the header toggle it. */
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Fold the card once every run is done. */
  collapseWhenDone?: boolean;
}) {
  const live = runs.some((r) => r.status === "running");
  const now = useNow(live);
  const phase = phaseOf(runs);
  const fold = useRunsCollapse({ phase, collapsed, defaultCollapsed, onCollapsedChange, collapseWhenDone });
  return (
    <AgentRunsCard label={label} data-phase={phase} collapsed={fold.collapsed}>
      <AgentRunsHeader
        phase={phase}
        title={<AgentRunsTitle runs={runs} now={now} />}
        collapsed={fold.collapsed}
        onToggle={fold.toggle}
      />
      <AgentRunsCollapse open={!fold.collapsed}>
        <AgentRunsList>
          {runs.map((run, i) => (
            <AgentRunRow key={run.id} run={run} now={now} index={i} />
          ))}
        </AgentRunsList>
      </AgentRunsCollapse>
      <Live>{announce(runs, now)}</Live>
    </AgentRunsCard>
  );
}
