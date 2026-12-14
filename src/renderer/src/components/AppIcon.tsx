import cursor from '../assets/app-icons/cursor.svg'
import fileExplorer from '../assets/app-icons/file-explorer.svg'
import powershell from '../assets/app-icons/powershell.svg'
import sublimetext from '../assets/app-icons/sublimetext.svg'
import terminal from '../assets/app-icons/terminal.png'
import vscode from '../assets/app-icons/vscode.svg'
import windowsTerminal from '../assets/app-icons/windows-terminal.svg'
import zed from '../assets/app-icons/zed.svg'
import zedDark from '../assets/app-icons/zed-dark.svg'

export type AppIconId =
  | 'vscode'
  | 'cursor'
  | 'zed'
  | 'file-explorer'
  | 'terminal'
  | 'powershell'
  | 'sublime-text'
  | 'windows-terminal'

const icons: Record<Exclude<AppIconId, 'zed'>, string> = {
  vscode,
  cursor,
  'file-explorer': fileExplorer,
  terminal,
  powershell,
  'sublime-text': sublimetext,
  'windows-terminal': windowsTerminal
}

export default function AppIcon({
  id,
  size = 16,
  className
}: {
  id: AppIconId
  size?: number
  className?: string
}): JSX.Element {
  const src = id === 'zed' ? (document.documentElement.classList.contains('dark') ? zedDark : zed) : icons[id]
  return (
    <img
      data-component="app-icon"
      src={src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={className}
      aria-hidden="true"
    />
  )
}
