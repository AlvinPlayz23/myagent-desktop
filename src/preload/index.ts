import { contextBridge, ipcRenderer } from 'electron'
import type { MyagentApi, ServerPush } from '../shared/protocol'

const api: MyagentApi = {
  connect: () => ipcRenderer.invoke('myagent:connect'),
  rpc: (method, params) => ipcRenderer.invoke('myagent:rpc', method, params),
  pickFolder: () => ipcRenderer.invoke('myagent:pickFolder'),
  setTheme: (theme) => ipcRenderer.invoke('myagent:setTheme', theme),
  setTransparency: (enabled, value) => ipcRenderer.invoke('myagent:setTransparency', enabled, value),
  backdrop: () => ipcRenderer.invoke('myagent:backdrop'),
  // Passed in by the main process (additionalArguments) so the renderer knows
  // on first paint whether the OS owns the caption buttons.
  nativeCaption: process.argv.includes('--native-caption'),
  minimizeWindow: () => ipcRenderer.invoke('myagent:window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('myagent:window:toggleMaximize'),
  closeWindow: () => ipcRenderer.invoke('myagent:window:close'),
  windowMaximized: () => ipcRenderer.invoke('myagent:window:isMaximized'),
  setCaptionColors: (color, symbolColor) =>
    ipcRenderer.invoke('myagent:window:captionColors', color, symbolColor),
  openWith: (target, dir) => ipcRenderer.invoke('myagent:openWith', target, dir),
  onWindowMaximized: (cb: (maximized: boolean) => void) => {
    const listener = (_e: unknown, maximized: boolean): void => cb(maximized)
    ipcRenderer.on('myagent:window:maximized', listener)
    return () => ipcRenderer.removeListener('myagent:window:maximized', listener)
  },
  // Pushes arrive as a batch: the main process coalesces the server's
  // per-event notifications into one IPC message per tick, so a streaming
  // answer costs one message per frame instead of one per token.
  onPush: (cb: (push: ServerPush[]) => void) => {
    const listener = (_e: unknown, push: ServerPush[]): void => cb(push)
    ipcRenderer.on('myagent:push', listener)
    return () => ipcRenderer.removeListener('myagent:push', listener)
  },
  notify: (payload) => ipcRenderer.invoke('myagent:notify', payload),
  onNotificationActivate: (cb: (sessionId: string) => void) => {
    const listener = (_e: unknown, sessionId: string): void => cb(sessionId)
    ipcRenderer.on('myagent:notification:activate', listener)
    return () => ipcRenderer.removeListener('myagent:notification:activate', listener)
  },
  git: {
    status: (cwd) => ipcRenderer.invoke('myagent:git:status', cwd),
    diff: (cwd, path, staged) => ipcRenderer.invoke('myagent:git:diff', cwd, path, staged),
    branches: (cwd) => ipcRenderer.invoke('myagent:git:branches', cwd),
    log: (cwd, limit) => ipcRenderer.invoke('myagent:git:log', cwd, limit),
    stage: (cwd, paths) => ipcRenderer.invoke('myagent:git:stage', cwd, paths),
    unstage: (cwd, paths) => ipcRenderer.invoke('myagent:git:unstage', cwd, paths),
    discard: (cwd, paths) => ipcRenderer.invoke('myagent:git:discard', cwd, paths),
    commit: (cwd, message, amend) => ipcRenderer.invoke('myagent:git:commit', cwd, message, amend),
    push: (cwd) => ipcRenderer.invoke('myagent:git:push', cwd),
    pull: (cwd) => ipcRenderer.invoke('myagent:git:pull', cwd),
    fetch: (cwd) => ipcRenderer.invoke('myagent:git:fetch', cwd),
    checkout: (cwd, branch) => ipcRenderer.invoke('myagent:git:checkout', cwd, branch),
    createBranch: (cwd, name) => ipcRenderer.invoke('myagent:git:createBranch', cwd, name),
    init: (cwd) => ipcRenderer.invoke('myagent:git:init', cwd)
  },
  files: {
    search: (cwd, query) => ipcRenderer.invoke('myagent:files:search', cwd, query),
    list: (cwd, path) => ipcRenderer.invoke('myagent:files:list', cwd, path),
    read: (cwd, path) => ipcRenderer.invoke('myagent:files:read', cwd, path),
    reveal: (cwd, path) => ipcRenderer.invoke('myagent:files:reveal', cwd, path),
    places: () => ipcRenderer.invoke('myagent:files:places'),
    listDirs: (path) => ipcRenderer.invoke('myagent:files:listDirs', path)
  },
  github: {
    status: (cwd) => ipcRenderer.invoke('myagent:github:status', cwd),
    pulls: (cwd, filter, state) => ipcRenderer.invoke('myagent:github:pulls', cwd, filter, state),
    pull: (cwd, number) => ipcRenderer.invoke('myagent:github:pull', cwd, number),
    diff: (cwd, number) => ipcRenderer.invoke('myagent:github:diff', cwd, number),
    comment: (cwd, number, body) => ipcRenderer.invoke('myagent:github:comment', cwd, number, body)
  }
}

contextBridge.exposeInMainWorld('myagent', api)
