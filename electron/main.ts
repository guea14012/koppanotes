import { app, BrowserWindow, ipcMain, dialog, Menu, shell } from 'electron'
import { join, dirname } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'fs'
import Store from 'electron-store'

const store = new Store()
const isDev = !app.isPackaged
let win: BrowserWindow | null = null

// Notes stored as .knote JSON files in userData/notes/
const NOTES_DIR = join(app.getPath('userData'), 'notes')
if (!existsSync(NOTES_DIR)) mkdirSync(NOTES_DIR, { recursive: true })

app.whenReady().then(() => {
  const b = store.get('bounds', { width: 1280, height: 820 }) as { width: number; height: number }
  win = new BrowserWindow({
    ...b, minWidth: 900, minHeight: 600,
    frame: false, backgroundColor: '#07070f', show: false,
    webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  })
  isDev ? win.loadURL('http://localhost:5173') : win.loadFile(join(__dirname, '../dist/index.html'))
  win.once('ready-to-show', () => win?.show())
  win.on('resize', () => win && store.set('bounds', win.getBounds()))
  win.on('closed', () => win = null)

  const send = (ch:string) => () => win?.webContents.send(ch)
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [
      { label: 'New Note',     accelerator: 'CmdOrCtrl+N', click: send('menu-new') },
      { label: 'New Notebook', click: send('menu-new-notebook') },
      { type: 'separator' },
      { label: 'Export Note...', click: send('menu-export') },
      { label: 'Quit', accelerator: 'CmdOrCtrl+Q', click: () => app.quit() },
    ]},
    { label: 'Edit', submenu: [
      { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
      { role: 'cut' }, { role: 'copy' }, { role: 'paste' },
    ]},
    ...(isDev ? [{ label: 'Dev', submenu: [{ role: 'toggleDevTools' as const }] }] : []),
  ]))
})

ipcMain.handle('win:min',   () => win?.minimize())
ipcMain.handle('win:max',   () => win?.isMaximized() ? win.unmaximize() : win?.maximize())
ipcMain.handle('win:close', () => win?.close())
ipcMain.handle('win:ismax', () => win?.isMaximized() ?? false)

// Notes CRUD using file system
ipcMain.handle('notes:list', () => {
  try {
    const files = readdirSync(NOTES_DIR).filter(f => f.endsWith('.knote'))
    return files.map(f => {
      try { return JSON.parse(readFileSync(join(NOTES_DIR, f), 'utf-8')) } catch { return null }
    }).filter(Boolean)
  } catch { return [] }
})

ipcMain.handle('notes:save', (_, note: { id: string; [k: string]: unknown }) => {
  try {
    writeFileSync(join(NOTES_DIR, `${note.id}.knote`), JSON.stringify(note, null, 2), 'utf-8')
    return { success: true }
  } catch (e) { return { success: false, error: (e as Error).message } }
})

ipcMain.handle('notes:delete', (_, id: string) => {
  try { unlinkSync(join(NOTES_DIR, `${id}.knote`)); return { success: true } }
  catch (e) { return { success: false, error: (e as Error).message } }
})

ipcMain.handle('dialog:export', async (_, name: string) =>
  dialog.showSaveDialog(win!, { defaultPath: name, filters: [{ name: 'Markdown', extensions: ['md'] }, { name: 'HTML', extensions: ['html'] }] })
)
ipcMain.handle('file:write', (_, p: string, d: string) => {
  try { const dir = dirname(p); if (!existsSync(dir)) mkdirSync(dir,{recursive:true}); writeFileSync(p,d,'utf-8'); return {success:true} }
  catch(e){return{success:false,error:(e as Error).message}}
})
ipcMain.handle('store:get', (_, k:string) => store.get(k))
ipcMain.handle('store:set', (_, k:string, v:unknown) => store.set(k,v))
ipcMain.handle('app:version', () => app.getVersion())
ipcMain.handle('shell:open', (_, url:string) => shell.openExternal(url))

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
