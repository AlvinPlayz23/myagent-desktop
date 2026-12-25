import { memo, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Message } from '../../../shared/protocol'
import Markdown from './LazyMarkdown'
import Thinking from './Thinking'
import MessageActions from './MessageActions'
import { Alert02, Check, ChevronDown, Copy01 } from './ui/icons'
import { parseProviderError } from '../errorMessage'
import { cn } from '../util'
import type { UserMessageVariant } from '../preferences'

function ErrorCard({ raw }: { raw: string }): JSX.Element {
  const [dismissed, setDismissed] = useState(false)
  const [copied, setCopied] = useState(false)
  const parsed = parseProviderError(raw)

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(parsed.raw)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      // Clipboard unavailable — keep the card as-is.
    }
  }

  if (dismissed) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-ui-sm text-muted-foreground">
        <Alert02 size={13} strokeWidth={1.8} className="shrink-0 text-destructive-foreground/70" />
        <span className="min-w-0 flex-1 truncate">
          Something went wrong{parsed.status ? ` (${parsed.status}${parsed.title && parsed.title !== `Request failed (${parsed.status})` ? ` · ${parsed.title}` : ''})` : ''} — dismissed
        </span>
        <button
          type="button"
          onClick={() => setDismissed(false)}
          className="shrink-0 rounded-md px-2 py-1 font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
        >
          Show
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-3">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-destructive/15 text-destructive-foreground">
        <Alert02 size={14} strokeWidth={1.8} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {parsed.status != null && (
            <span className="rounded-md bg-destructive/15 px-1.5 py-0.5 font-mono text-ui-sm font-semibold text-destructive-foreground">
              {parsed.status}
            </span>
          )}
          <span className="min-w-0 truncate text-ui-caption font-semibold text-foreground">{parsed.title}</span>
        </div>
        {(parsed.detail ?? parsed.hint) && (
          <p className="mt-1 text-ui-caption leading-relaxed text-muted-foreground">
            {parsed.detail}
            {parsed.detail && parsed.hint ? ` ${parsed.hint}` : parsed.hint}
          </p>
        )}
        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => void copy()}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-ui-sm font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
            title={copied ? 'Copied' : 'Copy full error'}
            aria-label={copied ? 'Copied' : 'Copy full error'}
          >
            {copied ? <Check size={13} strokeWidth={1.8} /> : <Copy01 size={13} strokeWidth={1.8} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-md px-2 py-1 text-ui-sm font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
            aria-label="Dismiss error"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  )
}

interface Props {
  msg: Message
  streaming?: boolean
  messageSize?: 'compact' | 'default' | 'large'
  showThinking?: boolean
  /**
   * Measured reasoning durations for this message, keyed by content-block
   * index. Supplied while streaming so a block that has finished reasoning can
   * show its elapsed time immediately, rather than reading a bare "Thought"
   * until the whole message finalizes.
   */
  thinkingDurations?: Record<number, number>
  /**
   * Show the hover copy affordance. Opt-in, and off by default, because this
   * component renders in two very different roles: the turn's final answer, and
   * intermediate commentary folded inside a "Worked for …" group (see
   * ToolGroup's EntryView). Only the former is a message the user thinks of as
   * copyable — offering it on every folded fragment would put a row of buttons
   * down the inside of the fold. Chat.tsx sets it on the final answer alone.
   */
  copyable?: boolean
  /** Centered transcript block or the right-aligned glass bubble (default). */
  userMessageVariant?: UserMessageVariant
}

/** Past this height a prompt is folded: a pasted wall of text would otherwise
 *  push the answer it asked for far below the fold. */
const USER_MESSAGE_MAX_HEIGHT = 320

/** Last couple of lines of a folded prompt dissolve out. */
const USER_MESSAGE_FADE = 'linear-gradient(to bottom, #000 calc(100% - 2.5rem), transparent)'

/**
 * Clamp a long prompt to `USER_MESSAGE_MAX_HEIGHT` with a View more / View
 * less toggle. While folded, the last lines dissolve so the message reads as
 * continuing past the fold instead of stopping at a hard cut.
 */
function UserMessageBody({ children }: { children: ReactNode }): JSX.Element {
  const [expanded, setExpanded] = useState(false)
  const [overflowing, setOverflowing] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  // Measured only while folded: an expanded body fits its box, so re-measuring
  // would report no overflow and take the toggle away with it.
  useLayoutEffect(() => {
    if (expanded) return
    const el = ref.current
    if (el) setOverflowing(el.scrollHeight > el.clientHeight + 1)
  })

  const toggle = (): void => setExpanded((value) => !value)

  return (
    <>
      <div
        ref={ref}
        // Masking fades the text itself rather than painting a band over it,
        // so it works on any bubble colour and stays soft in both themes. Only
        // a body that actually overflows is faded — a short prompt must look
        // untouched. The cap itself always applies: it is what the fold is
        // measured against.
        style={{
          maxHeight: expanded ? undefined : USER_MESSAGE_MAX_HEIGHT,
          maskImage: overflowing && !expanded ? USER_MESSAGE_FADE : undefined,
          WebkitMaskImage: overflowing && !expanded ? USER_MESSAGE_FADE : undefined
        }}
        className="flex flex-col gap-2.5 overflow-hidden"
      >
        {children}
      </div>
      {overflowing && (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={expanded}
          className="mt-1 inline-flex items-center gap-1 self-center rounded text-ui-2xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {expanded ? 'View less' : 'View more'}
          <span className={cn('transition-transform duration-150 ease-[var(--ease-smooth-out)]', expanded && 'rotate-180')}>
            <ChevronDown size={11} strokeWidth={2} />
          </span>
        </button>
      )}
    </>
  )
}

function MessageView({
  msg,
  streaming,
  messageSize = 'default',
  showThinking = true,
  thinkingDurations,
  copyable = false,
  userMessageVariant = 'legacy'
}: Props): JSX.Element | null {
  // User bubbles keep the interface scale; assistant prose reads its own
  // --assistant-font-size token (Settings > Chat > Assistant messages).
  const messageClass = messageSize === 'compact' ? 'text-ui-xs' : messageSize === 'large' ? 'text-ui-base' : 'text-ui-sm'
  // The wire can deliver `"content": null` (Go nil slice), e.g. a streaming
  // partial that never produced a block before stop/abort. Never let that
  // throw during render — an empty transcript row is always preferable to a
  // blank app.
  if (!msg) return null
  const blocks = Array.isArray(msg.content) ? msg.content : []
  if (msg.role === 'user') {
    const text = blocks.filter((block) => block.type === 'text').map((block) => block.text ?? '').join('')
    const images = blocks.filter((block) => block.type === 'image' && block.data && block.mimeType)
    const media =
      images.length > 0 ? (
        <div className={cn('grid gap-2', images.length > 1 && 'grid-cols-2')}>
          {images.map((image, index) => (
            <img
              key={index}
              src={`data:${image.mimeType};base64,${image.data}`}
              alt={`Attached image ${index + 1}`}
              className="attachment-image max-h-64 max-w-full rounded-lg object-cover"
            />
          ))}
        </div>
      ) : null

    if (userMessageVariant === 'legacy') {
      const multiline = text.includes('\n') || text.length > 84 || images.length > 0
      return (
        <div className="flex justify-end">
          {/* Right-aligned glass bubble: a full pill for a short line, a
              softer 20px rounded card once the prompt wraps. */}
          <div
            className={cn(
              'user-bubble-pill flex max-w-[78%] flex-col leading-relaxed text-foreground',
              multiline ? 'multiline rounded-[20px]' : 'rounded-full',
              messageClass
            )}
          >
            <UserMessageBody>
              {media}
              {text && <Markdown text={text} />}
            </UserMessageBody>
          </div>
        </div>
      )
    }

    return (
      <div className={cn('user-bubble-centered flex w-full flex-col rounded-2xl p-3 leading-relaxed text-foreground', messageClass)}>
        <UserMessageBody>
          {media}
          {text && <Markdown text={text} />}
        </UserMessageBody>
      </div>
    )
  }

  // Prose only, and only once the message is settled: a copy button on a
  // half-streamed answer would hand over a truncated one.
  const copyText = streaming
    ? ''
    : blocks
        .filter((b) => b.type === 'text' && b.text)
        .map((b) => b.text!.trim())
        .join('\n\n')

  return (
    <div className="group flex">
      <div className="flex w-full min-w-0 flex-col gap-0.5">
        {blocks.map((block, i) => {
          if (showThinking && block.type === 'thinking' && (block.thinking || block.redacted)) {
            // Reasoning is still arriving only while its block is the last one:
            // any block after it means the model has moved on to prose or a tool.
            return (
              <Thinking
                key={i}
                text={block.redacted ? '[redacted]' : block.thinking!}
                live={!!streaming && i === blocks.length - 1}
                durationMs={thinkingDurations?.[i]}
              />
            )
          }
          if (block.type === 'text' && block.text) {
            // While the message is still streaming the text is rendered as a
            // plain pre-wrapped node: react-markdown would re-parse the whole
            // growing transcript on every delta. The full parse runs once the
            // message finalizes and this branch stops matching.
            if (streaming) {
              return (
                <div key={i} className="chat-markdown msg-content whitespace-pre-wrap">
                  {block.text}
                </div>
              )
            }
            return <div key={i} className="msg-content"><Markdown text={block.text} /></div>
          }
          if (block.type === 'image' && block.data && block.mimeType) {
            return (
              <img
                key={i}
                src={`data:${block.mimeType};base64,${block.data}`}
                alt="Shared image"
				className="attachment-image max-h-[520px] max-w-full rounded-xl"
              />
            )
          }
          // Tool calls are rendered as first-class timeline rows (see
          // ToolGroup), not inline inside the assistant message.
          return null
        })}
        {streaming && (
          <span className="inline-block h-[15px] w-[7px] rounded-[2px] bg-foreground/70 align-text-bottom [animation:blink_1s_steps(1)_infinite]" />
        )}
        {msg.stopReason === 'error' && msg.errorMessage && <ErrorCard raw={msg.errorMessage} />}
        {copyText.length > 0 && copyable && <MessageActions msg={msg} copyText={copyText} />}
      </div>
    </div>
  )
}

export default memo(MessageView)
