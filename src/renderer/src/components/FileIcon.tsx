import { useEffect, useReducer } from 'react'

export type FileIconProps = {
  path: string
  type: 'file' | 'directory'
  expanded?: boolean
  size?: number
  className?: string
}

const FALLBACKS = new Set(['document', 'folder', 'folder-open'])
const LOAD_TIMEOUT_MS = 10_000

const fileNames: Record<string, string> = {
  'readme.md': 'readme',
  'changelog.md': 'changelog',
  'contributing.md': 'contributing',
  license: 'certificate',
  authors: 'authors',
  credits: 'credits',
  'package.json': 'nodejs',
  'package-lock.json': 'nodejs',
  'yarn.lock': 'yarn',
  'pnpm-lock.yaml': 'pnpm',
  'bun.lock': 'bun',
  'bun.lockb': 'bun',
  'bunfig.toml': 'bun',
  '.nvmrc': 'nodejs',
  '.node-version': 'nodejs',
  dockerfile: 'docker',
  'docker-compose.yml': 'docker',
  'docker-compose.yaml': 'docker',
  '.dockerignore': 'docker',
  'jest.config.js': 'jest',
  'jest.config.ts': 'jest',
  'vitest.config.js': 'vitest',
  'vitest.config.ts': 'vitest',
  'vitest.config.mts': 'vitest',
  'tailwind.config.js': 'tailwindcss',
  'tailwind.config.ts': 'tailwindcss',
  'tailwind.config.mjs': 'tailwindcss',
  'tsconfig.json': 'tsconfig',
  'jsconfig.json': 'jsconfig',
  '.eslintrc': 'eslint',
  '.eslintrc.js': 'eslint',
  '.eslintrc.json': 'eslint',
  '.prettierrc': 'prettier',
  '.prettierrc.js': 'prettier',
  '.prettierrc.json': 'prettier',
  'vite.config.js': 'vite',
  'vite.config.ts': 'vite',
  'vite.config.mjs': 'vite',
  '.gitignore': 'git',
  '.gitattributes': 'git',
  makefile: 'makefile',
  'cmakelists.txt': 'cmake',
  'cargo.toml': 'rust',
  'go.mod': 'go',
  'go.sum': 'go',
  'requirements.txt': 'python',
  'pyproject.toml': 'python',
  pipfile: 'python',
  'composer.json': 'php',
  'build.gradle': 'gradle',
  'pom.xml': 'maven',
  'vercel.json': 'vercel',
  '.env': 'tune',
  '.env.local': 'tune',
  '.env.development': 'tune',
  '.env.production': 'tune',
  '.env.example': 'tune',
  'robots.txt': 'robots',
  'favicon.ico': 'favicon'
}

const fileExtensions: Record<string, string> = {
  'spec.ts': 'test-ts',
  'test.ts': 'test-ts',
  'spec.tsx': 'test-jsx',
  'test.tsx': 'test-jsx',
  'spec.js': 'test-js',
  'test.js': 'test-js',
  'spec.jsx': 'test-jsx',
  'test.jsx': 'test-jsx',
  'js.map': 'javascript-map',
  'd.ts': 'typescript-def',
  ts: 'typescript',
  tsx: 'react_ts',
  js: 'javascript',
  jsx: 'react',
  mjs: 'javascript',
  cjs: 'javascript',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'sass',
  sass: 'sass',
  less: 'less',
  json: 'json',
  jsonc: 'json',
  xml: 'xml',
  yml: 'yaml',
  yaml: 'yaml',
  toml: 'toml',
  md: 'markdown',
  mdx: 'mdx',
  vue: 'vue',
  svelte: 'svelte',
  astro: 'astro',
  py: 'python',
  pyx: 'python',
  pyw: 'python',
  rs: 'rust',
  go: 'go',
  java: 'java',
  kt: 'kotlin',
  kts: 'kotlin',
  scala: 'scala',
  php: 'php',
  rb: 'ruby',
  cs: 'csharp',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  c: 'c',
  h: 'h',
  hpp: 'hpp',
  swift: 'swift',
  dart: 'dart',
  lua: 'lua',
  r: 'r',
  hs: 'haskell',
  ex: 'elixir',
  exs: 'elixir',
  sh: 'console',
  bash: 'console',
  zsh: 'console',
  fish: 'console',
  ps1: 'powershell',
  svg: 'svg',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  bmp: 'image',
  ico: 'favicon',
  mp4: 'video',
  mov: 'video',
  avi: 'video',
  webm: 'video',
  mp3: 'audio',
  wav: 'audio',
  flac: 'audio',
  zip: 'zip',
  tar: 'zip',
  gz: 'zip',
  rar: 'zip',
  '7z': 'zip',
  pdf: 'pdf',
  doc: 'word',
  docx: 'word',
  ppt: 'powerpoint',
  pptx: 'powerpoint',
  xls: 'document',
  xlsx: 'document',
  sql: 'database',
  db: 'database',
  sqlite: 'database',
  env: 'tune',
  lock: 'lock',
  pem: 'certificate',
  crt: 'certificate',
  proto: 'graphql',
  graphql: 'graphql',
  gql: 'graphql',
  dockerfile: 'docker'
}

const folderNames: Record<string, string> = {
  src: 'folder-src',
  source: 'folder-src',
  lib: 'folder-lib',
  libs: 'folder-lib',
  test: 'folder-test',
  tests: 'folder-test',
  testing: 'folder-test',
  spec: 'folder-test',
  specs: 'folder-test',
  __tests__: 'folder-test',
  e2e: 'folder-test',
  node_modules: 'folder-node',
  vendor: 'folder-packages',
  packages: 'folder-packages',
  deps: 'folder-packages',
  dist: 'folder-dist',
  out: 'folder-dist',
  output: 'folder-dist',
  build: 'folder-dist',
  config: 'folder-config',
  configs: 'folder-config',
  configuration: 'folder-config',
  settings: 'folder-config',
  docs: 'folder-docs',
  doc: 'folder-docs',
  documentation: 'folder-docs',
  readme: 'folder-docs',
  public: 'folder-public',
  static: 'folder-public',
  assets: 'folder-images',
  images: 'folder-images',
  img: 'folder-images',
  icons: 'folder-images',
  media: 'folder-images',
  styles: 'folder-css',
  stylesheets: 'folder-css',
  css: 'folder-css',
  scripts: 'folder-scripts',
  script: 'folder-scripts',
  utils: 'folder-utils',
  utilities: 'folder-utils',
  components: 'folder-components',
  component: 'folder-components',
  services: 'folder-api',
  service: 'folder-api',
  api: 'folder-api',
  apis: 'folder-api',
  types: 'folder-typescript',
  typing: 'folder-typescript',
  '@types': 'folder-typescript',
  hooks: 'folder-hook',
  app: 'folder-app',
  server: 'folder-server',
  javascript: 'folder-javascript',
  js: 'folder-javascript',
  typescript: 'folder-typescript',
  ts: 'folder-typescript',
  '.github': 'folder-github',
  '.git': 'folder-git'
}

function basenameOf(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? ''
}

function dottedSuffixesDesc(name: string): string[] {
  const out = new Set<string>([name])
  for (let i = 0; i < name.length; i++) if (name[i] === '.') out.add(name.slice(i + 1))
  return [...out].sort((a, b) => b.length - a.length)
}

function openVariant(icon: string, available: Set<string>): string {
  if (!icon.startsWith('folder')) return icon
  const open = `${icon}-open`
  return available.has(open) ? open : 'folder-open'
}

/**
 * Choose the copied OpenCode file-type icon for a path. This intentionally
 * covers the common project files and languages in the lazy asset subset;
 * anything else falls back to the document/folder glyphs.
 */
export function chooseFileIconName(path: string, type: 'file' | 'directory', expanded: boolean, available: Set<string>): string {
  const base = basenameOf(path)
  const lower = base.toLowerCase()
  if (type === 'directory') {
    for (const candidate of [lower, `.${lower}`, `_${lower}`, `__${lower}__`]) {
      const icon = folderNames[candidate]
      if (icon) return expanded ? openVariant(icon, available) : icon
    }
    return expanded ? 'folder-open' : 'folder'
  }
  const byName = fileNames[lower]
  if (byName) return byName
  for (const suffix of dottedSuffixesDesc(lower)) {
    const icon = fileExtensions[suffix]
    if (icon) return icon
  }
  return 'document'
}

// Chromium parses an external `<use href="sprite.svg#id">` target as a whole
// isolated SVG document, so each icon is a lazy chunk copied once into a
// hidden in-document sprite (the OpenCode approach).
const spriteID = 'file-icon-sprite'
const symbolID = (name: string): string => `file-icon-${name}`

type LoadState = 'loading' | 'ready' | 'failed'
const states = new Map<string, LoadState>()
const listeners = new Set<() => void>()

let sourcesCache: Record<string, () => Promise<string>> | null = null
function sources(): Record<string, () => Promise<string>> {
  sourcesCache ??= Object.fromEntries(
    Object.entries(
      import.meta.glob<string>('../assets/file-icons/*.svg', { query: '?raw', import: 'default' })
    ).map(([path, load]) => [path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), load])
  )
  return sourcesCache
}

function symbolNames(): Set<string> {
  return new Set(Object.keys(sources()))
}

function notify(): void {
  listeners.forEach((listener) => listener())
}

function sprite(): SVGSVGElement {
  const existing = document.getElementById(spriteID) as SVGSVGElement | null
  if (existing) return existing
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.id = spriteID
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.style.position = 'absolute'
  svg.style.overflow = 'hidden'
  document.body.insertBefore(svg, document.body.firstChild)

  const fallbacks = import.meta.glob<string>(
    [
      '../assets/file-icons/document.svg',
      '../assets/file-icons/folder.svg',
      '../assets/file-icons/folder-open.svg'
    ],
    { query: '?raw', import: 'default', eager: true }
  )
  Object.entries(fallbacks).forEach(([path, text]) => {
    const name = path.slice(path.lastIndexOf('/') + 1, -'.svg'.length)
    insertSymbol(name, text)
    states.set(name, 'ready')
  })
  return svg
}

function insertSymbol(name: string, text: string): void {
  const id = symbolID(name)
  const scoped = text
    .replace(/\sclass="[^"]*"/g, '')
    .replace(/\sid="([^"]*)"/g, ` id="${id}-$1"`)
    .replace(/url\(#([^)]*)\)/g, `url(#${id}-$1)`)
    .replace(/href="#([^"]*)"/g, `href="#${id}-$1"`)
  const parsed = new DOMParser().parseFromString(scoped, 'image/svg+xml').documentElement
  const symbol = document.createElementNS('http://www.w3.org/2000/svg', 'symbol')
  Array.from(parsed.attributes)
    .filter((attr) => !attr.name.startsWith('xmlns') && !['version', 'width', 'height'].includes(attr.name))
    .forEach((attr) => symbol.setAttributeNS(attr.namespaceURI, attr.name, attr.value))
  symbol.id = id
  symbol.append(...Array.from(parsed.childNodes, (node) => document.importNode(node, true)))
  document.getElementById(id)?.remove()
  sprite().append(symbol)
}

function requestIcon(name: string): void {
  if (FALLBACKS.has(name)) {
    sprite()
    return
  }
  const current = states.get(name)
  if (current) return
  const load = sources()[name]
  if (!load) {
    states.set(name, 'failed')
    notify()
    return
  }
  states.set(name, 'loading')
  let settled = false
  const timer = window.setTimeout(() => {
    if (settled) return
    settled = true
    if (states.get(name) === 'loading') {
      states.set(name, 'failed')
      notify()
    }
  }, LOAD_TIMEOUT_MS)
  void load()
    .then((svg) => {
      settled = true
      window.clearTimeout(timer)
      insertSymbol(name, svg)
      states.set(name, 'ready')
      notify()
    })
    .catch(() => {
      settled = true
      window.clearTimeout(timer)
      states.set(name, 'failed')
      notify()
    })
}

export default function FileIcon({ path, type, expanded = false, size = 16, className }: FileIconProps): JSX.Element {
  const [, bump] = useReducer((value: number) => value + 1, 0)
  const name = chooseFileIconName(path, type, expanded, symbolNames())
  const fallback = type === 'directory' ? (expanded ? 'folder-open' : 'folder') : 'document'
  const shown = states.get(name) === 'failed' ? fallback : name

  useEffect(() => {
    const listener = (): void => bump()
    listeners.add(listener)
    requestIcon(name)
    return () => {
      listeners.delete(listener)
    }
  }, [name])

  return (
    <svg
      data-component="file-icon"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <use href={`#${symbolID(shown)}`} />
    </svg>
  )
}
