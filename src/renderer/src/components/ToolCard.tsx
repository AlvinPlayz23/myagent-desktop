import { memo, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, Alert02, Loading03, Copy01, Check, File01 } from './ui/icons'
import type { ToolRun } from '../state'
import { buildToolDiff } from '../diff'
import DiffView from './DiffView'
import { cn } from '../util'
import { disclosure } from '../motion'
import { useFileNavigation } from '../fileNavigation'
import { useCopyFeedback } from '../clipboard'
import { TOOL_LABELS, TOOL_RUNNING_LABELS, toolIcon, toolSummary } from '../toolMeta'

function summaryOf(run: ToolRun): string {
  return toolSummary(run.args)
}

function filePathOf(run: ToolRun): string | undefined {
  for (const key of ['path', 'file_path', 'filePath']) {
    const value = run.args[key]
    if (typeof value === 'string' && value) return value
  }
  return undefined
}

function resultText(run: ToolRun): string {
  const res = run.partial ?? run.result
  if (!res || !Array.isArray(res.content)) return ''
  return res.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('\n')
}

const MAX_PREVIEW = 5000

function ToolCard({ run }: { run: ToolRun }): JSX.Element {
  const [open, setOpen] = useState(false)
  const [full, setFull] = useState(false)
  const Icon = toolIcon(run.name)
  const text = resultText(run)
  // GitHub-style diff for edit/write, derived from the tool-call args. A
  // failed run falls back to the error text — the change never applied.
  const diff = useMemo(
    () => (run.status === 'error' ? null : buildToolDiff(run)),
    [run.name, run.args, run.status]
  )
  const isDiff = useMemo(() => !diff && /^(\+|-|@@)/m.test(text) && /^@@/m.test(text), [text, diff])
  const shown = full || text.length <= MAX_PREVIEW ? text : text.slice(0, MAX_PREVIEW)
  const openFile = useFileNavigation()
  const path = filePathOf(run)
  const { state: copyState, copy } = useCopyFeedback()
  const canOpen = Boolean(openFile && path)
  const canCopy = text.length > 0
  const actionCount = (canOpen ? 1 : 0) + (canCopy ? 1 : 0)

  return (
    <div className="tool-row my-0 flex flex-col text-ui-base">
      <div className="group/row relative -mx-1.5 rounded-xl transition-colors hover:bg-hover active:bg-selected">
        <button
          className={cn(
            'flex min-h-8 w-full items-center gap-2.5 rounded-xl px-1.5 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
            actionCount === 2 ? 'pr-14' : actionCount === 1 ? 'pr-9' : ''
          )}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          <span className="relative grid size-4 shrink-0 place-items-center">
            <Icon
              size={16}
              strokeWidth={1.5}
              className={cn(run.status === 'error' ? 'text-destructive-foreground' : 'text-foreground-subtle')}
            />
          </span>
          <span
            className={cn(
              'shrink-0',
              run.status === 'running' ? 'font-medium text-foreground' : 'text-foreground-subtle'
            )}
          >
            {(run.status === 'running' ? TOOL_RUNNING_LABELS[run.name] : TOOL_LABELS[run.name]) ?? run.name}
          </span>
          {run.status === 'running' && <Loading03 size={13} strokeWidth={1.75} className="shrink-0 animate-spin text-foreground-subtle" aria-label="Running" />}
          {run.status === 'error' && (
            <span className="flex shrink-0 items-center gap-1 text-ui-sm text-destructive-foreground">
              <Alert02 size={13} strokeWidth={1.75} aria-hidden />
              Failed
            </span>
          )}
          {diff && (
            <span className="flex shrink-0 items-center gap-1 font-mono text-ui-xs tabular-nums">
              {diff.additions > 0 && <span className="text-diff-added-foreground">+{diff.additions}</span>}
              {diff.deletions > 0 && <span className="text-diff-removed-foreground">−{diff.deletions}</span>}
            </span>
          )}
          <span className="ml-auto flex min-w-0 items-center gap-1.5">
            {summaryOf(run) && (
              <span className="min-w-0 max-w-[26rem] truncate rounded-md bg-muted px-2 py-0.5 font-mono text-ui-sm text-foreground-subtle">
                {summaryOf(run)}
              </span>
            )}
            <ChevronRight
              size={13}
              strokeWidth={1.75}
              className={cn(
                'shrink-0 text-foreground-subtlest transition-transform duration-[var(--duration-quick)] ease-[var(--ease-smooth-out)]',
                open && 'rotate-90'
              )}
              aria-hidden
            />
          </span>
        </button>
        {/* Hover actions live beside the toggle, not inside it: a button cannot
            contain another button, and keeping them as siblings means clicking
            copy/open never also expands the row. The header reserves their
            width in `pr-*` so the summary never slides underneath them. */}
        {actionCount > 0 && (
          <div className="pointer-events-none invisible absolute inset-y-0 right-1 z-10 flex items-center gap-0.5 opacity-0 transition-opacity duration-[var(--duration-quick)] ease-[var(--ease-smooth-out)] group-hover/row:visible group-hover/row:pointer-events-auto group-hover/row:opacity-100 group-focus-within/row:visible group-focus-within/row:pointer-events-auto group-focus-within/row:opacity-100">
            {canOpen && openFile && path && (
              <button
                type="button"
                className="grid size-6 place-items-center rounded-md text-foreground-subtlest outline-none transition-colors hover:bg-selected hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                title={`Open ${path}`}
                aria-label={`Open ${path}`}
                onClick={() => openFile(path)}
              >
                <File01 size={13} strokeWidth={1.7} aria-hidden />
              </button>
            )}
            {canCopy && (
              <button
                type="button"
                className="grid size-6 place-items-center rounded-md text-foreground-subtlest outline-none transition-colors hover:bg-selected hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                title={copyState === 'failed' ? 'Copy failed — try again' : 'Copy output'}
                aria-label={copyState === 'copied' ? 'Output copied' : copyState === 'failed' ? 'Copy failed' : 'Copy output'}
                onClick={() => void copy(text)}
              >
                {copyState === 'copied' ? (
                  <Check size={13} strokeWidth={1.8} aria-hidden />
                ) : copyState === 'failed' ? (
                  <Alert02 size={13} strokeWidth={1.8} className="text-destructive-foreground" aria-hidden />
                ) : (
                  <Copy01 size={13} strokeWidth={1.7} aria-hidden />
                )}
              </button>
            )}
            <span role="status" aria-live="polite" className="sr-only">
              {copyState === 'copied' ? 'Output copied' : copyState === 'failed' ? 'Copy failed' : ''}
            </span>
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {(open || (run.status === 'running' && run.partial)) && (
          <motion.div
            variants={disclosure}
            initial="initial"
            animate="animate"
            exit="exit"
            className="ml-6 overflow-hidden"
          >
            <div className="py-1 font-mono text-ui-sm">
              {run.name === 'bash' && typeof run.args.command === 'string' && (
                <div className="mb-1.5 whitespace-pre-wrap break-all rounded-md bg-surface px-2.5 py-1.5 text-foreground">
                  <span className="font-bold text-foreground">$</span> {run.args.command}
                </div>
              )}
              {diff ? (
                <DiffView diff={diff} filePath={filePathOf(run)} />
              ) : text ? (
                <pre className="m-0 max-h-[360px] overflow-auto whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">
                  {isDiff
                    ? shown.split('\n').map((line, i) => (
                        <span
                          key={i}
                          className={cn(
                            'block rounded-sm px-1 py-0.2',
                            line.startsWith('+') && 'bg-diff-added/15 text-diff-added-foreground font-medium',
                            line.startsWith('-') && 'bg-diff-removed/15 text-diff-removed-foreground font-medium',
                            line.startsWith('@@') && 'text-foreground font-semibold opacity-90 my-0.5'
                          )}
                        >
                          {line}
                        </span>
                      ))
                    : shown}
                </pre>
              ) : (
                <div className="italic text-foreground-subtlest">
                  {run.status === 'running' ? 'running…' : 'no output'}
                </div>
              )}
              {text.length > MAX_PREVIEW && !full && (
                <button
                  className="mt-1 block font-mono text-ui-sm text-foreground underline-offset-2 hover:underline"
                  onClick={() => setFull(true)}
                >
                  show {(text.length - MAX_PREVIEW).toLocaleString()} more chars
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default memo(ToolCard)
