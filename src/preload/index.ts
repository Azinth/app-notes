import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Typed API surface exposed to renderer — renderer never imports electron or fs directly
contextBridge.exposeInMainWorld('api', {
  // Notes
  notes: {
    list: (folderId?: string) => ipcRenderer.invoke('notes:list', folderId),
    query: (options: unknown) => ipcRenderer.invoke('notes:query', options),
    getFolderAggregates: () => ipcRenderer.invoke('notes:getFolderAggregates'),
    getTagAggregates: () => ipcRenderer.invoke('notes:getTagAggregates'),
    emptyTrash: () => ipcRenderer.invoke('notes:emptyTrash'),
    get: (id: string) => ipcRenderer.invoke('notes:get', id),
    create: (data: unknown) => ipcRenderer.invoke('notes:create', data),
    update: (id: string, data: unknown) => ipcRenderer.invoke('notes:update', id, data),
    delete: (id: string) => ipcRenderer.invoke('notes:delete', id),
    renameFolder: (oldName: string, newName: string) => ipcRenderer.invoke('notes:renameFolder', oldName, newName),
    deleteFolder: (name: string) => ipcRenderer.invoke('notes:deleteFolder', name),
  },
  // Vault
  vault: {
    getPath: () => ipcRenderer.invoke('vault:getPath'),
    selectPath: () => ipcRenderer.invoke('vault:selectPath'),
  },
  // Locale (REQ-038)
  locale: {
    get: () => ipcRenderer.invoke('locale:get'),
  },
  // Theme
  theme: {
    get: () => ipcRenderer.invoke('theme:get'),
    set: (mode: string) => ipcRenderer.invoke('theme:set', mode),
  },
  // Settings (REQ-009, REQ-031, REQ-033, REQ-034)
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (patch: unknown) => ipcRenderer.invoke('settings:set', patch),
  },
  // Images
  images: {
    save: (payload: { noteId: string; mimeType: string; data: Uint8Array }) =>
      ipcRenderer.invoke('images:save', payload),
  },
  // Videos
  videos: {
    save: (payload: { noteId: string; mimeType: string; data: Uint8Array }) =>
      ipcRenderer.invoke('videos:save', payload),
  },
  // Push events from main → renderer
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.on(channel, (_event, ...args) => callback(...args))
    return () => ipcRenderer.removeAllListeners(channel)
  },
})

// Also expose electron toolkit API for dev tools
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
  } catch {
    // already exposed
  }
}
