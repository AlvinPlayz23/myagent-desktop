import Prism from 'prismjs'
import 'prismjs/components/prism-markup'
import 'prismjs/components/prism-css'
import 'prismjs/components/prism-clike'
import 'prismjs/components/prism-javascript'
import 'prismjs/components/prism-jsx'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-tsx'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-diff'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-python'
import 'prismjs/components/prism-go'
import 'prismjs/components/prism-rust'
import 'prismjs/components/prism-yaml'
import 'prismjs/components/prism-markdown'

// The app renders tokens itself, so Prism never needs to walk the document.
Prism.manual = true

/** A tokenised code block: plain strings and nested spans. */
export type SyntaxNode = string | { type: string; children: SyntaxNode[] }

const ALIASES: Record<string, string> = {
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'tsx',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  node: 'javascript',
  jsx: 'jsx',
  json: 'json',
  jsonc: 'json',
  json5: 'json',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  py: 'python',
  golang: 'go',
  rs: 'rust',
  html: 'markup',
  htm: 'markup',
  xml: 'markup',
  svg: 'markup',
  vue: 'markup',
  yml: 'yaml',
  md: 'markdown',
  mdx: 'markdown',
  patch: 'diff'
}

const LABELS: Record<string, string> = {
  typescript: 'TypeScript',
  tsx: 'TSX',
  javascript: 'JavaScript',
  jsx: 'JSX',
  json: 'JSON',
  bash: 'Bash',
  python: 'Python',
  go: 'Go',
  rust: 'Rust',
  css: 'CSS',
  markup: 'HTML',
  yaml: 'YAML',
  markdown: 'Markdown',
  diff: 'Diff'
}

function grammarName(lang: string): string {
  const key = lang.trim().toLowerCase()
  return ALIASES[key] ?? key
}

/** Human label for the code-block bar; unknown fences keep their own name. */
export function languageLabel(lang: string): string {
  if (!lang) return 'code'
  const name = grammarName(lang)
  return LABELS[name] ?? name
}

function convert(part: string | Prism.Token): SyntaxNode {
  if (typeof part === 'string') return part
  const content = Array.isArray(part.content) ? part.content : [part.content]
  const alias = Array.isArray(part.alias) ? part.alias.join(' ') : part.alias
  return {
    type: alias ? `${part.type} ${alias}` : part.type,
    children: content.map(convert)
  }
}

/**
 * Tokenise `code` with Prism and return a render tree, or null when the fence
 * names a language we do not ship. The caller falls back to plain text, so a
 * missing grammar degrades quietly instead of leaving the block blank.
 */
export function tokenizeCode(code: string, lang: string): SyntaxNode[] | null {
  const name = grammarName(lang)
  const grammar = (Prism.languages as Record<string, Prism.Grammar | undefined>)[name]
  if (!grammar) return null
  return Prism.tokenize(code, grammar).map(convert)
}
