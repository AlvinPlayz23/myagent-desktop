import { useEffect, useRef } from 'react'
import type { WorkspaceFile } from '../../../shared/protocol'
import { cn } from '../util'
import { File01 } from './ui/icons'

/** Folder part of a relative path; empty for a root-level file. */
function folderOf(path: string): string {
  const at = path.lastIndexOf('/')
  return at > 0 ? path.slice(0, at) : ''
}

/** Small language badge for the file's extension. */
const FILE_TYPES: Record<string, { label: string; background: string; foreground: string }> = {
  ts: { label: 'TS', background: '#3178c6', foreground: '#ffffff' },
  tsx: { label: 'TS', background: '#3178c6', foreground: '#ffffff' },
  js: { label: 'JS', background: '#f7df1e', foreground: '#1a1a1a' },
  jsx: { label: 'JS', background: '#f7df1e', foreground: '#1a1a1a' },
  mjs: { label: 'JS', background: '#f7df1e', foreground: '#1a1a1a' },
  cjs: { label: 'JS', background: '#f7df1e', foreground: '#1a1a1a' },
  go: { label: 'GO', background: '#00add8', foreground: '#ffffff' },
  py: { label: 'PY', background: '#3776ab', foreground: '#ffffff' },
  rs: { label: 'RS', background: '#dea584', foreground: '#1a1a1a' },
  json: { label: '{}', background: '#6b7280', foreground: '#ffffff' },
  md: { label: 'MD', background: '#6b7280', foreground: '#ffffff' },
  mdx: { label: 'MD', background: '#6b7280', foreground: '#ffffff' },
  css: { label: 'CSS', background: '#264de4', foreground: '#ffffff' },
  scss: { label: 'SC', background: '#c6538c', foreground: '#ffffff' },
  html: { label: '<>', background: '#e34c26', foreground: '#ffffff' },
  sh: { label: 'SH', background: '#4eaa25', foreground: '#ffffff' },
  bash: { label: 'SH', background: '#4eaa25', foreground: '#ffffff' },
  zsh: { label: 'SH', background: '#4eaa25', foreground: '#ffffff' },
  yml: { label: 'YML', background: '#cb171e', foreground: '#ffffff' },
  yaml: { label: 'YML', background: '#cb171e', foreground: '#ffffff' },
  toml: { label: 'TML', background: '#9c4221', foreground: '#ffffff' },
  java: { label: 'JV', background: '#b07219', foreground: '#ffffff' },
  c: { label: 'C', background: '#555555', foreground: '#ffffff' },
  h: { label: 'H', background: '#555555', foreground: '#ffffff' },
  cpp: { label: 'C++', background: '#f34b7d', foreground: '#ffffff' },
  cc: { label: 'C++', background: '#f34b7d', foreground: '#ffffff' },
  cxx: { label: 'C++', background: '#f34b7d', foreground: '#ffffff' },
  php: { label: 'PHP', background: '#777bb4', foreground: '#ffffff' },
  rb: { label: 'RB', background: '#cc342d', foreground: '#ffffff' },
  swift: { label: 'SW', background: '#f05138', foreground: '#ffffff' },
  kt: { label: 'KT', background: '#7f52ff', foreground: '#ffffff' },
  sql: { label: 'SQL', background: '#336791', foreground: '#ffffff' },
  xml: { label: 'XML', background: '#0060ac', foreground: '#ffffff' },
  vue: { label: 'V', background: '#41b883', foreground: '#ffffff' },
  svelte: { label: 'SV', background: '#ff3e00', foreground: '#ffffff' }
}

function FileTypeIcon({ name }: { name: string }): JSX.Element {
  const extension = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : ''
  const type = FILE_TYPES[extension]
  if (!type) return <File01 size={12} strokeWidth={1.8} className="shrink-0 opacity-70" />
  return (
    <span
      aria-hidden
      className="grid h-4 min-w-4 shrink-0 place-items-center rounded-[4px] px-0.5 text-ui-2xs font-bold leading-none tracking-tighter"
      style={{ backgroundColor: type.background, color: type.foreground }}
    >
      {type.label}
    </span>
  )
}

/**
 * The `@` picker's result list, rendered as a tab of the composer's tray so it
 * reads as one surface with the draft (the same connected panel the `/` list
 * uses) rather than a floating card. The draft keeps focus the whole time: only
 * pointer selection and the highlight live here — typing, arrows, Enter and
 * Escape are handled by the editable node in Composer.
 */
export default function FileMentionPopup({
  files,
  activeIndex,
  loading,
  onHover,
  onPick
}: {
  files: WorkspaceFile[]
  activeIndex: number
  loading: boolean
  onHover(index: number): void
  onPick(file: WorkspaceFile): void
}): JSX.Element {
  const listRef = useRef<HTMLDivElement>(null)

  // Keyboard navigation can walk below the cut; keep the active row visible.
  // Scrolled by hand rather than scrollIntoView, which would also scroll the
  // transcript this tray hides behind.
  useEffect(() => {
    const list = listRef.current
    const row = list?.children[activeIndex] as HTMLElement | undefined
    if (!list || !row) return
    const top = row.offsetTop
    const bottom = top + row.offsetHeight
    if (top < list.scrollTop) list.scrollTop = top
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight
  }, [activeIndex])

  return (
    <div className="flex h-full flex-col pb-3 pt-1.5">
      <div
        ref={listRef}
        className="no-scrollbar relative flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1.5"
        role="listbox"
        aria-label="Project files"
      >
        {files.length === 0 ? (
          <div className="px-1.5 py-1 text-ui-sm text-foreground-subtlest">
            {loading ? 'Searching…' : 'No matching files'}
          </div>
        ) : (
          files.map((file, index) => (
            <button
              key={file.path}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => onHover(index)}
              onClick={() => onPick(file)}
              className={cn(
                'flex h-[30px] w-full shrink-0 items-center gap-2 rounded-lg px-2 text-left text-ui-caption transition-colors',
                index === activeIndex
                  ? 'bg-selected text-foreground'
                  : 'text-muted-foreground hover:bg-hover hover:text-foreground'
              )}
            >
              <FileTypeIcon name={file.name} />
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate font-medium text-foreground">{file.name}</span>
                {folderOf(file.path) && (
                  <span className="truncate text-ui-xs text-foreground-subtlest">{folderOf(file.path)}</span>
                )}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
