import { create } from 'zustand'

export type NoteMetaItem = {
  id: string
  title: string
  folder: string
  tags: string[]
  created: string
  updated: string
  isPinned?: boolean
  contentPreview?: string
}

export type FolderAggregate = { folder: string; count: number }
export type TagAggregate = { tag: string; count: number }

type CreatedNoteLike = {
  id: string
}

type NoteStore = {
  notes: NoteMetaItem[]
  selectedNoteId: string | null
  isLoading: boolean
  currentBody: string | null
  isSaving: boolean
  lastSavedAt: Date | null

  // Filters
  activeFolder?: string
  activeTag?: string
  searchQuery: string
  sortMode: 'updated' | 'created' | 'title'
  sortDir: 'asc' | 'desc'
  isTrashMode: boolean

  // Aggregates
  folderAggregates: FolderAggregate[]
  tagAggregates: TagAggregate[]

  setFilter: (filter: Partial<Pick<NoteStore, 'activeFolder' | 'activeTag' | 'searchQuery' | 'sortMode' | 'sortDir' | 'isTrashMode'>>) => void
  loadAggregates: () => Promise<void>

  loadNotes: () => Promise<void>
  selectNote: (id: string | null) => void
  createNote: (title?: string, overrideFolder?: string) => Promise<void>
  loadNote: (id: string) => Promise<void>
  saveNote: (id: string, body: string) => Promise<void>
  navigateNote: (offset: number) => void
  trashNote: (id: string) => Promise<void>
  restoreNote: (id: string) => Promise<void>
  renameFolder: (oldName: string, newName: string) => Promise<void>
  deleteFolder: (name: string) => Promise<void>
  emptyTrash: () => Promise<void>
  setSavingState: (saving: boolean) => void
  updateNoteTags: (id: string, tags: string[]) => Promise<void>
  togglePinNote: (id: string, isPinned: boolean) => Promise<void>
}

// Map the global API exposed via bridge
declare global {
  interface Window {
    api: any
  }
}

export const useNoteStore = create<NoteStore>((set, get) => ({
  notes: [],
  selectedNoteId: null,
  isLoading: false,
  currentBody: null,
  isSaving: false,
  lastSavedAt: null,

  activeFolder: undefined,
  activeTag: undefined,
  searchQuery: '',
  sortMode: 'updated',
  sortDir: 'desc',
  isTrashMode: false,

  folderAggregates: [],
  tagAggregates: [],

  setFilter: (filter) => {
    set(filter)
    void get().loadNotes()
  },

  loadAggregates: async () => {
    try {
      if (window.api?.notes?.getFolderAggregates && window.api?.notes?.getTagAggregates) {
        const [folderAggregates, tagAggregates] = await Promise.all([
          window.api.notes.getFolderAggregates(),
          window.api.notes.getTagAggregates()
        ])
        set({ folderAggregates, tagAggregates })
      }
    } catch {
      // ignore
    }
  },

  loadNotes: async () => {
    set({ isLoading: true })
    try {
      const state = get()
      
      const options = {
        folder: state.activeFolder,
        tag: state.activeTag,
        search: state.searchQuery || undefined, // undefined if empty to skip MATCH
        sortBy: state.sortMode,
        sortDir: state.sortDir,
        trashed: state.isTrashMode
      }

      // If api.notes.query isn't available (tests, earlier code), fallback to list
      const notes = window.api.notes.query 
        ? (await window.api.notes.query(options)) as NoteMetaItem[]
        : (await window.api.notes.list(state.activeFolder)) as NoteMetaItem[]

      set((state) => ({
        notes,
        isLoading: false,
        selectedNoteId:
          state.selectedNoteId && notes.some((note) => note.id === state.selectedNoteId)
            ? state.selectedNoteId
            : notes[0]?.id ?? null,
      }))
    } catch {
      set({ isLoading: false })
    }
  },

  selectNote: (id) => {
    set({ selectedNoteId: id })
  },

  loadNote: async (id) => {
    const note = (await window.api.notes.get(id)) as { body: string } | null
    set({ currentBody: note?.body ?? null })
  },

  saveNote: async (id, body) => {
    set({ isSaving: true })
    const lines = body.split('\n')
    const firstContentLine = lines.find(line => line.trim().length > 0)
    let extractedTitle = firstContentLine ? firstContentLine.replace(/^#+\s*/, '').trim() : 'Sem Título'
    if (extractedTitle.length > 50) extractedTitle = extractedTitle.substring(0, 50) + '...'
    
    await window.api.notes.update(id, { body, title: extractedTitle })
    const updatedDate = new Date().toISOString()
    
    // Update notes array locally so Sidebar is fast
    set((state) => {
      const updatedNotes = state.notes.map((n) => (n.id === id ? { ...n, title: extractedTitle, contentPreview: body.slice(0, 200), updated: updatedDate } : n))
      
      updatedNotes.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
        const aVal = a[state.sortMode] || ''
        const bVal = b[state.sortMode] || ''
        const comp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0
        return state.sortDir === 'asc' ? comp : -comp
      })

      return {
        notes: updatedNotes,
        isSaving: false,
        lastSavedAt: new Date()
      }
    })
  },
  
  setSavingState: (saving: boolean) => {
    set({ isSaving: saving })
  },

  createNote: async (title = '', overrideFolder?: string) => {
    const state = get()
    const folder = overrideFolder !== undefined ? overrideFolder : (state.activeFolder || '')
    const note = (await window.api.notes.create({
      title,
      folder,
      tags: [],
    })) as CreatedNoteLike

    await get().loadNotes()
    await get().loadAggregates()
    set({ selectedNoteId: note.id })
  },

  navigateNote: (offset) => {
    const { notes, selectedNoteId } = get()
    if (notes.length === 0) return
    const idx = notes.findIndex(n => n.id === selectedNoteId)
    if (idx === -1) {
      set({ selectedNoteId: notes[0].id })
      return
    }
    const nextIdx = Math.max(0, Math.min(notes.length - 1, idx + offset))
    set({ selectedNoteId: notes[nextIdx].id })
  },

  trashNote: async (id: string) => {
    await window.api.notes.update(id, { trashed: true })
    await get().loadNotes()
    await get().loadAggregates()
  },
  restoreNote: async (id: string) => {
    await window.api.notes.update(id, { trashed: false })
    await get().loadNotes()
    await get().loadAggregates()
  },
  renameFolder: async (oldName: string, newName: string) => {
    if (window.api.notes.renameFolder) {
      await window.api.notes.renameFolder(oldName, newName)
      await get().loadNotes()
      await get().loadAggregates()
      if (get().activeFolder === oldName) set({ activeFolder: newName })
    }
  },
  deleteFolder: async (name: string) => {
    if (window.api.notes.deleteFolder) {
      await window.api.notes.deleteFolder(name)
      await get().loadNotes()
      await get().loadAggregates()
      if (get().activeFolder === name) set({ activeFolder: undefined })
    }
  },
  emptyTrash: async () => {
    if (window.api.notes.emptyTrash) {
      await window.api.notes.emptyTrash()
      await get().loadNotes()
      await get().loadAggregates()
    }
  },
  updateNoteTags: async (id: string, tags: string[]) => {
    await window.api.notes.update(id, { tags })
    
    // Update local state for immediate feedback
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? { ...n, tags } : n))
    }))
    
    // Refresh aggregates so the sidebar updates
    await get().loadAggregates()
  },
  togglePinNote: async (id: string, isPinned: boolean) => {
    await window.api.notes.update(id, { isPinned })
    
    set((state) => {
      const updatedNotes = state.notes.map((n) => (n.id === id ? { ...n, isPinned } : n))
      
      updatedNotes.sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
        const aVal = a[state.sortMode] || ''
        const bVal = b[state.sortMode] || ''
        const comp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0
        return state.sortDir === 'asc' ? comp : -comp
      })

      return { notes: updatedNotes }
    })
  }
}))
