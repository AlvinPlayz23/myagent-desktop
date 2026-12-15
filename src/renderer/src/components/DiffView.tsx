import { Fragment, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDown01Icon } from '@hugeicons/core-free-icons'
import type { DiffBlock, DiffLine, ToolDiff } from '../diff'
import { cn } from '../util'
import { Cancel01, Message01 } from './ui/icons'
import { addReviewComment, removeReviewComment, useReviewComments, type ReviewComment } from '../reviewComments'

// GitHub-style unified diff: line-number gutter, red/green rows, collapsed
// context separators, per-block headers for multi-edit calls.
//
// Rows ride the dedicated diff tokens rather than success/destructive. A diff
// line is a change, not a system state, and borrowing the semantic pair made
// "added" read as "healthy". --diff-* is a solid color with inverse text, so
// the row is a tint of it rather than a low-opacity wash that muddies the code.

const MAX_LINES = 20

interface EditingComment {
  blockIndex: number
  lineIndex: number
  lineNo?: number
  side?: 'old' | 'new'
  snippet: string
}

function lineClasses(kind: DiffLine['kind']): string {
  switch (kind) {
    case 'add':
      return 'bg-diff-added/12 text-diff-added-foreground'
    case 'del':
      return 'bg-diff-removed/12 text-diff-removed-foreground'
    default:
      return 'text-muted-foreground'
  }
}

function gutterClasses(kind: DiffLine['kind']): string {
  switch (kind) {
    case 'add':
      return 'bg-diff-added/20 text-diff-added-foreground/70'
    case 'del':
      return 'bg-diff-removed/20 text-diff-removed-foreground/70'
    default:
      return 'text-foreground-subtlest'
  }
}

function marker(kind: DiffLine['kind']): string {
  if (kind === 'add') return '+'
  if (kind === 'del') return '-'
  return ' '
}

function commentTarget(line: DiffLine): Pick<EditingComment, 'lineNo' | 'side' | 'snippet'> {
  return {
    lineNo: line.newNo ?? line.oldNo,
    side: line.newNo !== undefined ? 'new' : line.oldNo !== undefined ? 'old' : undefined,
    snippet: line.text
  }
}

function Row({
  line,
  compact,
  commentCount,
  onComment
}: {
  line: DiffLine
  compact?: boolean
  commentCount: number
  onComment?: () => void
}): JSX.Element {
  if (line.kind === 'skip') {
    return (
      <div className="flex bg-info/8 text-ui-xs text-foreground-subtlest">
        <span className={cn('shrink-0 select-none border-r border-border/40 bg-muted/40', compact ? 'w-[44px]' : 'w-[68px]')} />
        <span className="px-2 py-0.5 italic">⋯ {line.text}</span>
      </div>
    )
  }
  return (
    <div className={cn('group/line relative flex', lineClasses(line.kind))}>
      <span
        className={cn(
          'flex shrink-0 select-none border-r border-border/40 text-ui-xs leading-[1.7]',
          compact ? 'w-[44px]' : 'w-[68px]',
          gutterClasses(line.kind)
        )}
      >
        <span className="w-1/2 pr-1 text-right">{line.oldNo ?? ''}</span>
        <span className="w-1/2 pr-1 text-right">{line.newNo ?? ''}</span>
      </span>
      {onComment && (
        <button
          type="button"
          title="Add review comment"
          aria-label="Add review comment"
          onClick={onComment}
          className={cn(
            'absolute top-0 grid h-full w-[18px] place-items-center rounded-sm text-foreground outline-none transition-opacity focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring',
            compact ? 'left-[44px]' : 'left-[68px]',
            commentCount > 0 ? 'opacity-100' : 'opacity-0 hover:bg-hover/70 group-hover/line:opacity-100'
          )}
        >
          <Message01 size={12} strokeWidth={1.8} aria-hidden />
          {commentCount > 1 && (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-3 place-items-center rounded-full bg-brand px-0.5 text-ui-2xs font-semibold leading-[12px] text-brand-foreground">
              {commentCount}
            </span>
          )}
        </button>
      )}
      <span className="select-none pl-1.5 pr-1 opacity-70">{marker(line.kind)}</span>
      <span className={cn('min-w-0 flex-1 pr-2', compact ? 'whitespace-pre' : 'whitespace-pre-wrap break-all')}>{line.text || ' '}</span>
    </div>
  )
}

function CommentEditor({
  draft,
  onDraftChange,
  onCancel,
  onSubmit
}: {
  draft: string
  onDraftChange(value: string): void
  onCancel(): void
  onSubmit(): void
}): JSX.Element {
  return (
    <div className="mx-2 my-1.5 max-w-[520px] rounded-lg border border-border bg-background p-2 shadow-sm">
      <textarea
        autoFocus
        value={draft}
        rows={2}
        placeholder="Add a review comment…"
        aria-label="Review comment"
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') {
            event.preventDefault()
            onCancel()
          } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            onSubmit()
          }
        }}
        className="max-h-[120px] w-full resize-y rounded-md border border-input bg-transparent px-2 py-1.5 text-ui-sm leading-relaxed text-foreground outline-none placeholder:text-foreground-subtlest focus:border-ring/50"
      />
      <div className="mt-1.5 flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-6 rounded-md px-2 text-ui-sm text-muted-foreground outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!draft.trim()}
          onClick={onSubmit}
          className="h-6 rounded-md bg-brand px-2.5 text-ui-sm font-medium text-brand-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-[var(--disabled-opacity)]"
        >
          Add comment
        </button>
      </div>
    </div>
  )
}

function SavedComment({ comment }: { comment: ReviewComment }): JSX.Element {
  const location = comment.lineNo ? `${comment.filePath}:${comment.lineNo}` : comment.filePath
  return (
    <div className="mx-2 my-1 max-w-[520px] rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1.5">
      <div className="flex items-start gap-2">
        <Message01 size={12} strokeWidth={1.8} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="m-0 break-words text-ui-sm leading-relaxed text-foreground">{comment.text}</p>
          <p className="m-0 mt-0.5 truncate font-mono text-ui-xs text-foreground-subtlest" title={location}>
            {location}
            {comment.snippet ? ` · ${comment.snippet}` : ''}
          </p>
        </div>
        <button
          type="button"
          aria-label="Delete review comment"
          title="Delete review comment"
          onClick={() => removeReviewComment(comment.id)}
          className="grid size-5 shrink-0 place-items-center rounded-md text-foreground-subtlest outline-none transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Cancel01 size={11} strokeWidth={1.8} aria-hidden />
        </button>
      </div>
    </div>
  )
}

function Block({
  block,
  blockIndex,
  startIndex = 0,
  budget,
  compact,
  filePath,
  comments,
  editing,
  draft,
  onDraftChange,
  onStartComment,
  onCancelComment,
  onSubmitComment
}: {
  block: DiffBlock
  blockIndex: number
  startIndex?: number
  budget: number
  compact?: boolean
  filePath: string
  comments: ReviewComment[]
  editing: EditingComment | null
  draft: string
  onDraftChange(value: string): void
  onStartComment(target: EditingComment): void
  onCancelComment(): void
  onSubmitComment(): void
}): JSX.Element {
  const lines = budget >= block.lines.length ? block.lines : block.lines.slice(0, budget)
  return (
    <div>
      {block.header && (
        <div className="border-b border-border/40 bg-muted/50 px-2 py-0.5 text-ui-xs font-medium text-muted-foreground">
          {block.header}
        </div>
      )}
      {lines.map((line, i) => {
        const lineIndex = startIndex + i
        const lineComments = comments.filter(
          (comment) => comment.filePath === filePath && comment.blockIndex === blockIndex && comment.lineIndex === lineIndex
        )
        const isEditing = editing?.blockIndex === blockIndex && editing.lineIndex === lineIndex
        return (
          <Fragment key={lineIndex}>
            <Row
              line={line}
              compact={compact}
              commentCount={lineComments.length}
              onComment={line.kind === 'skip' ? undefined : () => onStartComment({ blockIndex, lineIndex, ...commentTarget(line) })}
            />
            {isEditing && (
              <CommentEditor draft={draft} onDraftChange={onDraftChange} onCancel={onCancelComment} onSubmit={onSubmitComment} />
            )}
            {lineComments.map((comment) => (
              <SavedComment key={comment.id} comment={comment} />
            ))}
          </Fragment>
        )
      })}
    </div>
  )
}

/**
 * `compact` is for narrow hosts (the git panel): slim gutter, no wrapping,
 * horizontal scroll. `maxLines` and `viewportClassName` are for the reader
 * hosts (the pull-request diff viewer), which render a whole file and scroll
 * the page instead of folding after twenty lines. `bare` drops the wrapper's
 * own border for hosts that already sit inside a card.
 */
export default function DiffView({
  diff,
  compact,
  maxLines = MAX_LINES,
  viewportClassName,
  bare,
  filePath = 'diff'
}: {
  diff: ToolDiff
  compact?: boolean
  maxLines?: number
  viewportClassName?: string
  bare?: boolean
  filePath?: string
}): JSX.Element {
  const [full, setFull] = useState(false)
  const [editing, setEditing] = useState<EditingComment | null>(null)
  const [draft, setDraft] = useState('')
  const comments = useReviewComments()
  const total = diff.blocks.reduce((n, b) => n + b.lines.length, 0)
  const truncated = !full && total > maxLines

  const startComment = (target: EditingComment): void => {
    setEditing(target)
    setDraft('')
  }
  const cancelComment = (): void => {
    setEditing(null)
    setDraft('')
  }
  const submitComment = (): void => {
    if (!editing || !draft.trim()) return
    addReviewComment({
      filePath,
      blockIndex: editing.blockIndex,
      lineIndex: editing.lineIndex,
      lineNo: editing.lineNo,
      side: editing.side,
      snippet: editing.snippet,
      text: draft
    })
    cancelComment()
  }

  const blockProps = {
    compact,
    filePath,
    comments,
    editing,
    draft,
    onDraftChange: setDraft,
    onStartComment: startComment,
    onCancelComment: cancelComment,
    onSubmitComment: submitComment
  }

  // Distribute the visible-line budget across blocks in order. The
  // first maxLines stay mounted; the remainder lives in the
  // collapsible t-acc panel so "show more" grows via grid-rows.
  let budget = maxLines
  const rendered = diff.blocks.map((block, i) => {
    if (budget <= 0) return null
    const el = <Block key={i} block={block} blockIndex={i} budget={budget} {...blockProps} />
    budget -= block.lines.length
    return el
  })
  let skip = maxLines
  const rest = diff.blocks.flatMap((block, i) => {
    if (skip >= block.lines.length) {
      skip -= block.lines.length
      return []
    }
    const startIndex = skip
    const el = (
      <Block key={i} block={{ ...block, lines: block.lines.slice(skip) }} blockIndex={i} startIndex={startIndex} budget={Infinity} {...blockProps} />
    )
    skip = 0
    return [el]
  })

  const viewport = cn(
    'overflow-auto font-mono leading-[1.7]',
    compact ? 'max-h-[360px] text-ui-xs' : 'max-h-[420px] text-ui-sm',
    viewportClassName
  )

  return (
    <div className={cn('t-acc overflow-hidden', !bare && 'rounded-md border border-border/60')} data-open={String(full)}>
      <div className={viewport}>
        <div className={cn(compact && 'w-max min-w-full')}>{rendered}</div>
      </div>
      <div className="t-acc-panel">
        <div className="t-acc-panel-inner">
          <div className={viewport}>
            <div className={cn(compact && 'w-max min-w-full')}>{rest}</div>
          </div>
        </div>
      </div>
      {truncated && (
        <button
          className="t-acc-head block w-full border-t border-border/60 bg-muted/40 px-2 py-1 text-left text-ui-xs text-muted-foreground transition-colors hover:bg-hover/60 hover:text-foreground"
          aria-expanded={full}
          onClick={() => setFull(true)}
        >
          <span className="inline-flex items-center gap-1.5">
            show {total - maxLines} more lines
            <span className="t-acc-chevron" aria-hidden>
              <HugeiconsIcon icon={ArrowDown01Icon} size={13} strokeWidth={1.75} aria-hidden />
            </span>
          </span>
        </button>
      )}
    </div>
  )
}
