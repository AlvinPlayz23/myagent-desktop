// Loads the browser preview of the renderer in a hidden Electron window and
// saves PNG captures. Run the preview server first:
//   npm exec -- vite --config scripts/renderer-preview.vite.config.mts --port 3000
// then:  npx electron scripts/capture-preview.mjs [outDir]
import { app, BrowserWindow } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(process.argv[2] || join(root, '.ui-review'))
mkdirSync(outDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function shot(win, name) {
  const img = await win.webContents.capturePage()
  const file = join(outDir, name + '.png')
  writeFileSync(file, img.toPNG())
  console.log('saved', file)
}

async function makeWindow(width, height, dark) {
  const win = new BrowserWindow({
    show: false,
    width,
    height,
    backgroundColor: dark ? '#111111' : '#ffffff',
    webPreferences: { offscreen: true, contextIsolation: true }
  })
  win.webContents.setZoomFactor(1)
  await win.loadURL('http://localhost:3000/')
  await sleep(900)
  await win.webContents.executeJavaScript(`(() => {
    try {
      const KEY = 'myagent.desktop.preferences'
      const prefs = JSON.parse(localStorage.getItem(KEY) || '{}')
      prefs.theme = ${dark ? "'dark'" : "'light'"}
      localStorage.setItem(KEY, JSON.stringify(prefs))
    } catch {}
  })()`)
  await win.webContents.reload()
  await sleep(1400)
  await win.webContents.executeJavaScript(`document.documentElement.classList.toggle('dark', ${dark})`)
  await sleep(500)
  return win
}

app.whenReady().then(async () => {
  try {
    const light = await makeWindow(1280, 860, false)
    await shot(light, 'home-1280-light')

    const dark = await makeWindow(1280, 860, true)
    await shot(dark, 'home-1280-dark')

    // Open a session so the chat, tool cards and composer render.
    const clicked = await dark.webContents.executeJavaScript(`(() => {
      const rows = [...document.querySelectorAll('button, [role="button"], a')]
      const row = rows.find((el) => /Rework session tabs/.test(el.textContent || ''))
      if (row) { row.click(); return true }
      return false
    })()`)
    console.log('session row clicked:', clicked)
    await sleep(1500)
    await shot(dark, 'session-1280-dark')

    // Same session in light mode, so the code block and tool rows can be
    // compared across both palettes.
    const lightClicked = await light.webContents.executeJavaScript(`(() => {
      const rows = [...document.querySelectorAll('button, [role="button"], a')]
      const row = rows.find((el) => /Rework session tabs/.test(el.textContent || ''))
      if (row) { row.click(); return true }
      return false
    })()`)
    console.log('light session row clicked:', lightClicked)
    await sleep(1500)
    await shot(light, 'session-1280-light')

    // Unfold the tool group and put the pointer on the first tool row so the
    // hover-revealed actions are part of the capture.
    const unfolded = await dark.webContents.executeJavaScript(`(() => {
      const rows = [...document.querySelectorAll('button')]
      const group = rows.find((el) => /tool calls?/.test(el.textContent || ''))
      if (!group) return false
      group.click()
      return true
    })()`)
    console.log('tool group unfolded:', unfolded)
    await sleep(900)
    const hover = await dark.webContents.executeJavaScript(`(() => {
      const row = document.querySelector('.tool-row button')
      if (!row) return null
      const r = row.getBoundingClientRect()
      return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }
    })()`)
    if (hover) {
      dark.webContents.sendInputEvent({ type: 'mouseMove', x: hover.x, y: hover.y })
      await sleep(400)
    }
    console.log('tool row hovered:', Boolean(hover))
    await shot(dark, 'session-1280-dark-tools')

    // Sidebar settings, if reachable.
    const settings = await dark.webContents.executeJavaScript(`(() => {
      const rows = [...document.querySelectorAll('button')]
      const b = rows.find((el) => /settings/i.test(el.getAttribute('aria-label') || el.title || ''))
      if (b) { b.click(); return true }
      return false
    })()`)
    console.log('settings clicked:', settings)
    await sleep(1200)
    await shot(dark, 'settings-1280-dark')

    const narrow = await makeWindow(900, 760, true)
    await shot(narrow, 'home-900-dark')
  } catch (err) {
    console.error(err)
    process.exitCode = 1
  } finally {
    app.quit()
  }
})
