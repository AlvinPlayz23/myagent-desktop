import { useSyncExternalStore } from 'react'

export interface ReviewComment {
  id: string
  filePath: string
  blockIndex: number
  lineIndex: number
  lineNo?: number
  side?: 'old' | 'new'
  snippet: string
  text: string
  createdAt: number
}

export type ReviewCommentInput = Omit<ReviewComment, 'id' | 'createdAt'>

let comments: ReviewComment[] = []
const listeners = new Set<() => void>()

function notify(): void {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): ReviewComment[] {
  return comments
}

/** All queued diff comments, in the order they were written. */
export function useReviewComments(): ReviewComment[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function addReviewComment(input: ReviewCommentInput): ReviewComment {
  const comment: ReviewComment = {
    ...input,
    text: input.text.trim(),
    snippet: input.snippet.trim(),
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    createdAt: Date.now()
  }
  if (!comment.text) return comment
  comments = [...comments, comment]
  notify()
  return comment
}

export function removeReviewComment(id: string): void {
  const next = comments.filter((comment) => comment.id !== id)
  if (next.length === comments.length) return
  comments = next
  notify()
}

export function clearReviewComments(ids?: string[]): void {
  if (!ids) {
    if (comments.length === 0) return
    comments = []
  } else {
    const remove = new Set(ids)
    const next = comments.filter((comment) => !remove.has(comment.id))
    if (next.length === comments.length) return
    comments = next
  }
  notify()
}

function truncate(value: string, max = 180): string {
  const flat = value.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/** The queued comments as a prompt-ready block for the next message. */
export function formatReviewComments(items: ReviewComment[]): string {
  if (items.length === 0) return ''
  const lines = ['Review comments on the diff:']
  for (const comment of items) {
    const location = comment.lineNo ? `${comment.filePath}:${comment.lineNo}` : comment.filePath
    const side = comment.side ? ` (${comment.side})` : ''
    lines.push(`- ${location}${side}: ${comment.text}`)
    if (comment.snippet) lines.push(`  > ${truncate(comment.snippet)}`)
  }
  return lines.join('\n')
}
