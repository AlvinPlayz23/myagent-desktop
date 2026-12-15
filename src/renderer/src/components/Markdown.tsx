import { memo, useMemo, isValidElement, ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Copy01, Check, Alert02 } from './ui/icons'
import { FilePathPill, normalizeInlinePath } from './FilePathPill'
import { languageLabel, tokenizeCode, type SyntaxNode } from '../highlight'
import { useCopyFeedback } from '../clipboard'

function extractText(node: ReactNode): string {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (isValidElement(node)) return extractText(node.props.children)
  return ''
}

function renderTokens(nodes: SyntaxNode[]): ReactNode[] {
  return nodes.map((node, i) =>
    typeof node === 'string' ? (
      node
    ) : (
      <span key={i} className={`token ${node.type}`}>
        {renderTokens(node.children)}
      </span>
    )
  )
}

function CodeBlock({ children }: { children?: ReactNode }): JSX.Element {
  const { state, copy } = useCopyFeedback()
  let lang = ''
  if (isValidElement(children)) {
    const cls = (children.props.className as string) || ''
    const m = cls.match(/language-(\S+)/)
    if (m) lang = m[1]
  }
  const code = extractText(children).replace(/\n$/, '')
  const tokens = useMemo(() => tokenizeCode(code, lang), [code, lang])
  const label = state === 'copied' ? 'Copied' : state === 'failed' ? 'Failed' : 'Copy'
  return (
    <div className="codeblock">
      <div className="codeblock-bar">
        <span className="codeblock-lang">{languageLabel(lang)}</span>
        <button
          type="button"
          className="codeblock-copy"
          data-state={state}
          onClick={() => void copy(code)}
          title={state === 'failed' ? 'Copy failed — try again' : 'Copy code'}
        >
          {state === 'copied' ? (
            <Check size={13} strokeWidth={1.8} aria-hidden />
          ) : state === 'failed' ? (
            <Alert02 size={13} strokeWidth={1.8} aria-hidden />
          ) : (
            <Copy01 size={13} strokeWidth={1.8} aria-hidden />
          )}
          <span className="codeblock-copy-label" aria-live="polite">
            {label}
          </span>
        </button>
      </div>
      <pre>
        <code>{tokens ? renderTokens(tokens) : code}</code>
      </pre>
    </div>
  )
}

const Markdown = memo(function Markdown({ text }: { text: string }): JSX.Element {
  return (
    <div className="chat-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          code: ({ className, children }) => {
            const text = extractText(children)
            const path = normalizeInlinePath(text)
            if (path) return <FilePathPill path={path} label={text.trim()} />
            return <code className={className}>{children}</code>
          },
          a: ({ href, children }) => {
            const path = href ? normalizeInlinePath(href) : null
            if (path) return <FilePathPill path={path} label={extractText(children) || path} />
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            )
          },
          table: ({ children }) => (
            <div className="table-scroll">
              <table>{children}</table>
            </div>
          )
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
})

export default Markdown
