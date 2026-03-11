import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useNoteStore } from '../../src/renderer/store/noteStore'

// Mock the window.api
vi.stubGlobal('window', {
  api: {
    notes: {
      query: vi.fn(),
      getFolderAggregates: vi.fn(),
      getTagAggregates: vi.fn(),
    }
  }
})

describe('NoteStore Filters', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useNoteStore.setState({
      activeFolder: undefined,
      activeTag: undefined,
      searchQuery: '',
      sortMode: 'updated',
      sortDir: 'desc',
      isTrashMode: false,
      folderAggregates: [],
      tagAggregates: []
    })
  })

  it('initializes with default filter values', () => {
    const state = useNoteStore.getState()
    expect(state.activeFolder).toBeUndefined()
    expect(state.activeTag).toBeUndefined()
    expect(state.searchQuery).toBe('')
    expect(state.sortMode).toBe('updated')
    expect(state.sortDir).toBe('desc')
    expect(state.isTrashMode).toBe(false)
  })

  it('setFilter updates state without invoking loadNotes natively', () => {
    useNoteStore.getState().setFilter({ searchQuery: 'hello' })
    expect(useNoteStore.getState().searchQuery).toBe('hello')
  })

  it('loadNotes passes current filter state to api.notes.query', async () => {
    useNoteStore.setState({
      activeFolder: 'work',
      searchQuery: 'test',
      sortMode: 'title',
      sortDir: 'asc',
      isTrashMode: true
    })

    window.api.notes.query.mockResolvedValue([])
    
    await useNoteStore.getState().loadNotes()
    
    expect(window.api.notes.query).toHaveBeenCalledWith({
      folder: 'work',
      tag: undefined,
      search: 'test',
      sortBy: 'title',
      sortDir: 'asc',
      trashed: true
    })
  })

  it('loadAggregates populates folder and tag aggregates', async () => {
    window.api.notes.getFolderAggregates.mockResolvedValue([{ folder: 'work', count: 2 }])
    window.api.notes.getTagAggregates.mockResolvedValue([{ tag: 'urgent', count: 1 }])

    await useNoteStore.getState().loadAggregates()

    const state = useNoteStore.getState()
    expect(state.folderAggregates).toEqual([{ folder: 'work', count: 2 }])
    expect(state.tagAggregates).toEqual([{ tag: 'urgent', count: 1 }])
  })
})
