import { app, dialog, ipcMain, nativeTheme, shell } from 'electron'
import path from 'node:path'
import type { BrowserWindow } from 'electron'
import type { NoteMeta } from './repository/frontmatter'
import type { Note, NoteRepository, UpdateNoteInput } from './repository/NoteRepository'
import type { NoteIndexRow, SqliteIndex } from './repository/SqliteIndexAdapter'
import { getDefaultVaultPath, getVaultPath, setVaultPath } from './vaultStore'
import { recordOwnWrite } from './watcher'
import { saveImageToVault } from './images/imageService'
import { saveVideoToVault } from './images/videoService'
import { getSettings, updateSettings, type AppSettings } from './settingsStore'
import { reregisterGlobalHotkey } from './hotkey'

type ThemeMode = 'dark' | 'light'

type RegisterIpcHandlersOptions = {
  getMainWindow: () => BrowserWindow | null
  getRepository: () => NoteRepository
  getIndex: () => SqliteIndex
  onVaultPathSelected: (vaultPath: string) => Promise<void>
}

type IndexUpsertPayload = {
  id: string
  filePath: string
  title: string
  folder: string
  tags: string
  created: string
  updated: string
  isPinned: boolean
  contentPreview: string
}

function getTheme(): ThemeMode {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
}

function normalizeLocale(locale: string): string {
  if (locale.toLowerCase().startsWith('pt')) {
    return 'pt-BR'
  }

  return 'en-US'
}

function toIndexPayload(note: Note): IndexUpsertPayload & { trashed: boolean } {
  return {
    id: note.id,
    filePath: note.filePath,
    title: note.title,
    folder: note.folder,
    tags: JSON.stringify(note.tags),
    trashed: note.trashed ?? false,
    isPinned: note.isPinned ?? false,
    created: note.created,
    updated: note.updated,
    contentPreview: note.body.slice(0, 200),
  }
}

function parseTags(value: string): string[] {
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

function toNoteMeta(row: NoteIndexRow): NoteMeta {
  return {
    id: row.id,
    title: row.title,
    folder: row.folder,
    tags: parseTags(row.tags),
    trashed: row.trashed,
    isPinned: row.isPinned,
    created: row.created,
    updated: row.updated,
    contentPreview: (row as any).contentPreview,
  }
}

function replaceHandler(
  channel: string,
  listener: Parameters<typeof ipcMain.handle>[1]
): void {
  ipcMain.removeHandler(channel)
  ipcMain.handle(channel, listener)
}

export function validateVaultPath(selectedPath: string): string | null {
  if (selectedPath.length > 240) return 'vault_path_too_long'
  const separators = (selectedPath.match(/[/\\]/g) ?? []).length
  if (separators > 5) return 'vault_path_too_deep'
  return null
}

export function registerIpcHandlers(options: RegisterIpcHandlersOptions): void {
  const { getMainWindow, getRepository, getIndex, onVaultPathSelected } = options

  replaceHandler('notes:list', async (_event, folderId?: string) => {
    return getIndex().list(folderId).map(toNoteMeta)
  })

  replaceHandler('notes:query', async (_event, options: any) => {
    return getIndex().query(options).map(toNoteMeta)
  })

  replaceHandler('notes:getFolderAggregates', async () => {
    return getIndex().getFolderAggregates()
  })

  replaceHandler('notes:getTagAggregates', async () => {
    return getIndex().getTagAggregates()
  })

  replaceHandler('notes:emptyTrash', async () => {
    const trashedNotes = getIndex().query({ trashed: true })
    for (const row of trashedNotes) {
      const note = await getRepository().get(row.id)
      if (note?.filePath) {
        await shell.trashItem(note.filePath)
      }
      getIndex().remove(row.id)
    }
  })

  replaceHandler('notes:renameFolder', async (_event, oldFolder: string, newFolder: string) => {
    const notesInFolder = getIndex().query({ folder: oldFolder })
    for (const row of notesInFolder) {
      const vaultPath = getVaultPath()
      if (vaultPath) recordOwnWrite(path.join(vaultPath, `${row.id}.md`))
      const updated = await getRepository().update(row.id, { folder: newFolder })
      getIndex().upsert(toIndexPayload(updated))
    }
  })

  replaceHandler('notes:deleteFolder', async (_event, folder: string) => {
    const notesInFolder = getIndex().query({ folder })
    for (const row of notesInFolder) {
      const vaultPath = getVaultPath()
      if (vaultPath) recordOwnWrite(path.join(vaultPath, `${row.id}.md`))
      const updated = await getRepository().update(row.id, { trashed: true })
      getIndex().upsert(toIndexPayload(updated))
    }
  })

  replaceHandler('notes:get', async (_event, id: string) => {
    return getRepository().get(id)
  })

  replaceHandler('notes:create', async (_event, data: Parameters<NoteRepository['create']>[0]) => {
    const note = await getRepository().create(data)
    const vaultPath = getVaultPath()
    if (vaultPath) {
      recordOwnWrite(path.join(vaultPath, `${note.id}.md`))
    }
    getIndex().upsert(toIndexPayload(note))
    return note
  })

  replaceHandler('notes:update', async (_event, id: string, data: UpdateNoteInput) => {
    const vaultPath = getVaultPath()
    if (vaultPath) {
      recordOwnWrite(path.join(vaultPath, `${id}.md`))
    }

    const note = await getRepository().update(id, data)
    getIndex().upsert(toIndexPayload(note))
    return note
  })

  replaceHandler('notes:delete', async (_event, id: string) => {
    await getRepository().delete(id)
    getIndex().remove(id)
  })

  replaceHandler('vault:getPath', async () => {
    return getVaultPath()
  })

  replaceHandler('vault:selectPath', async () => {
    const mainWindow = getMainWindow()
    const options = {
      title: 'Selecionar pasta do vault',
      properties: ['openDirectory', 'createDirectory'] as any,
      defaultPath: getVaultPath() ?? getDefaultVaultPath(),
    }
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }

    const selectedPath = result.filePaths[0]
    const validationError = validateVaultPath(selectedPath)
    if (validationError) {
      return { error: validationError }
    }
    setVaultPath(selectedPath)
    await onVaultPathSelected(selectedPath)
    return selectedPath
  })

  replaceHandler('locale:get', async () => {
    const settings = getSettings()
    return settings.language ?? normalizeLocale(app.getLocale())
  })

  replaceHandler('theme:get', async () => {
    return getTheme()
  })

  replaceHandler('images:save', async (_event, payload: {
    noteId: string
    mimeType: string
    data: Uint8Array
  }) => {
    const vaultPath = getVaultPath()
    if (!vaultPath) throw new Error('Vault not configured')
    const result = await saveImageToVault(vaultPath, payload.noteId, payload.mimeType, payload.data)
    if (result.wasResized) {
      getMainWindow()?.webContents.send('images:resized')
    }
    return result.vaultUri
  })

  replaceHandler('videos:save', async (_event, payload: {
    noteId: string
    mimeType: string
    data: Uint8Array
  }) => {
    const vaultPath = getVaultPath()
    if (!vaultPath) throw new Error('Vault not configured')
    const result = await saveVideoToVault(vaultPath, payload.noteId, payload.mimeType, payload.data)
    return result.vaultUri
  })

  // REQ-009, REQ-031, REQ-033, REQ-034
  replaceHandler('settings:get', async () => {
    return getSettings()
  })

  replaceHandler('settings:set', async (_event, patch: Partial<AppSettings>) => {
    await updateSettings(patch)
    if (patch.themeMode) {
      nativeTheme.themeSource = patch.themeMode
    }
    if (patch.globalHotkey) {
      const win = getMainWindow()
      const send = win?.webContents.send.bind(win.webContents)
      if (send) reregisterGlobalHotkey(patch.globalHotkey, send)
    }
    if (patch.language) {
      getMainWindow()?.webContents.send('settings:languageChanged', patch.language)
    }
    if (patch.startOnBoot !== undefined) {
      app.setLoginItemSettings({ openAtLogin: patch.startOnBoot })
    }
  })

  // REQ-031: direct theme set (for explicit theme toggle)
  replaceHandler('theme:set', async (_event, mode: 'system' | 'light' | 'dark') => {
    nativeTheme.themeSource = mode
    await updateSettings({ themeMode: mode })
  })

  nativeTheme.removeAllListeners('updated')
  nativeTheme.on('updated', () => {
    getMainWindow()?.webContents.send('theme:changed', getTheme())
  })
}
