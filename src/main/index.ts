import { app, BrowserWindow, dialog, globalShortcut, Menu, shell, Tray, nativeImage } from 'electron'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { is } from '@electron-toolkit/utils'
import type { FSWatcher } from 'chokidar'
import { registerGlobalHotkey } from './hotkey'
import { registerIpcHandlers } from './ipc'
import { handleVaultProtocol, registerVaultScheme } from './protocol'
import { createLocalFileAdapter } from './repository/LocalFileAdapter'
import { createNoteRepository, type NoteRepository } from './repository/NoteRepository'
import { parseNote } from './repository/frontmatter'
import { createSqliteIndex, rebuildIndexFromVault, type SqliteIndex } from './repository/SqliteIndexAdapter'
import { getDefaultVaultPath, getVaultPath, initVaultStore, setVaultPath } from './vaultStore'
import { initSettingsStore, getSettingsSync } from './settingsStore'
import { initUpdater } from './updater'
import { detectRecoverableNotes } from './repository/bakRecovery'
import { startWatcher } from './watcher'

registerVaultScheme()

// Ensure only one instance of the app can run at a time.
// If a second instance is launched, focus the existing window.
const gotTheLock = app.requestSingleInstanceLock()
if (!gotTheLock) {
  app.quit()
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false
let watcher: FSWatcher | null = null
let noteRepository: NoteRepository | null = null
let sqliteIndex: SqliteIndex | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 680,
    minHeight: 480,
    show: false, // Show only after ready-to-show for startup performance (REQ-010)
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    icon: join(__dirname, '../../resources/icon.ico'),
    titleBarOverlay: {
      color: '#1a242f',
      symbolColor: '#f1f5f9',
      height: 40,
    },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,    // Required (REQ-005)
      nodeIntegration: false,    // Required — never enable
      sandbox: true,             // Recommended
    },
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
    setImmediate(() => initUpdater(() => mainWindow))
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function requireRepository(): NoteRepository {
  if (!noteRepository) {
    throw new Error('Note repository has not been initialized')
  }

  return noteRepository
}

function requireIndex(): SqliteIndex {
  if (!sqliteIndex) {
    throw new Error('SQLite index has not been initialized')
  }

  return sqliteIndex
}

async function promptForVaultPath(): Promise<string | null> {
  const options = {
    title: 'Selecionar pasta do vault',
    properties: ['openDirectory', 'createDirectory'] as any,
    defaultPath: getDefaultVaultPath(),
  }

  const result = mainWindow
    ? await dialog.showOpenDialog(mainWindow, options)
    : await dialog.showOpenDialog(options)

  if (result.canceled || result.filePaths.length === 0) {
    return null
  }

  return result.filePaths[0]
}

async function activateVault(vaultPath: string): Promise<void> {
  await mkdir(vaultPath, { recursive: true })
  await mkdir(join(vaultPath, '.index'), { recursive: true })

  watcher?.close()
  sqliteIndex?.close()

  const adapter = createLocalFileAdapter()
  const nextIndex = createSqliteIndex(join(vaultPath, '.index', 'notes.db'))
  const nextRepository = createNoteRepository(adapter, vaultPath)

  if (nextIndex.count() === 0) {
    await rebuildIndexFromVault(nextIndex, vaultPath, parseNote)
  }

  watcher = startWatcher(vaultPath, (filePath: string, eventType?: string) => {
    mainWindow?.webContents.send('note:externalChange', filePath, eventType)
  })

  noteRepository = nextRepository
  sqliteIndex = nextIndex

  const bakRecoveryList = await detectRecoverableNotes(vaultPath)
  if (bakRecoveryList.length > 0) {
    mainWindow?.webContents.send('vault:bakRecovery', bakRecoveryList)
  }

  void maintainTrash(nextIndex, nextRepository)
}

async function maintainTrash(index: SqliteIndex, repository: NoteRepository): Promise<void> {
  try {
    const trashedNotes = index.query({ trashed: true })
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    
    for (const row of trashedNotes) {
      if (row.updated < thirtyDaysAgo) {
        const note = await repository.get(row.id)
        if (note?.filePath) {
          await shell.trashItem(note.filePath)
        }
        index.remove(row.id)
      }
    }
  } catch (err) {
    console.error('Failed to maintain trash:', err)
  }
}

app.on('before-quit', () => {
  isQuitting = true
})

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
})

app.whenReady().then(() => {
  return (async () => {
    // Register the vault:// protocol handler BEFORE creating the window
    // so it's ready when the renderer starts loading content
    handleVaultProtocol()

    createWindow()
    await initVaultStore()
    await initSettingsStore()

    // System tray
    const iconPath = join(__dirname, '../../resources/icon.ico')
    tray = new Tray(nativeImage.createFromPath(iconPath))
    tray.setToolTip('AnotaAqui')
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir', click: () => { mainWindow?.show(); mainWindow?.focus() } },
      { type: 'separator' },
      { label: 'Sair', click: () => { isQuitting = true; app.quit() } },
    ]))
    tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus() })

    // Intercept close to minimize to tray
    mainWindow!.on('close', (e) => {
      if (!isQuitting && getSettingsSync().minimizeToTray) {
        e.preventDefault()
        mainWindow?.hide()
      }
    })

    let vaultPath = getVaultPath()
    if (!vaultPath) {
      vaultPath = (await promptForVaultPath()) ?? getDefaultVaultPath()
      setVaultPath(vaultPath)
    }

    const t0 = performance.now()
    await activateVault(vaultPath)
    console.log(`[perf] activateVault: ${(performance.now() - t0).toFixed(1)}ms`)

    registerIpcHandlers({
      getMainWindow: () => mainWindow,
      getRepository: requireRepository,
      getIndex: requireIndex,
      onVaultPathSelected: activateVault,
    })

    if (mainWindow) {
      registerGlobalHotkey(
        mainWindow.webContents.send.bind(mainWindow.webContents),
        () => {
          mainWindow?.show()
          mainWindow?.focus()
        },
        getSettingsSync().globalHotkey
      )
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      }
    })
  })()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('will-quit', () => {
  watcher?.close()
  sqliteIndex?.close()
  globalShortcut.unregisterAll()
})
