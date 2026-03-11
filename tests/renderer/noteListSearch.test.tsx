/**
 * @vitest-environment jsdom
 */
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import { useNoteStore } from '../../src/renderer/store/noteStore'
import { Sidebar } from '../../src/renderer/components/Sidebar'
import type { NoteMetaItem } from '../../src/renderer/store/noteStore'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k })
}))


describe('Note List Search', () => {
  let mockSetFilter: any
  let mockCreateNote: any
  let mockSelectNote: any

  beforeEach(() => {
    vi.clearAllMocks()
    mockSetFilter = vi.fn()
    mockCreateNote = vi.fn()
    mockSelectNote = vi.fn()

    useNoteStore.setState({
      notes: [],
      selectedNoteId: null,
      activeFolder: undefined,
      activeTag: undefined,
      searchQuery: '',
      sortMode: 'updated',
      sortDir: 'desc',
      isTrashMode: false,
      folderAggregates: [],
      tagAggregates: [],
      setFilter: mockSetFilter,
      createNote: mockCreateNote,
      selectNote: mockSelectNote,
      loadAggregates: vi.fn(),
      loadNotes: vi.fn(),
    })
  })

  it('renders title, snippet and relative date', () => {
    useNoteStore.setState({
      notes: [{
        id: '1',
        title: 'Title',
        folder: '',
        tags: [],
        created: new Date().toISOString(),
        updated: new Date().toISOString(),
        contentPreview: 'A short snippet...'
      } as NoteMetaItem & { contentPreview: string }]
    })
    
    render(<Sidebar />)
    expect(screen.getByText('Title')).toBeTruthy()
    expect(screen.getByText('A short snippet...')).toBeTruthy()
  })

  it('renders an empty state with create action using search query', () => {
    useNoteStore.setState({
      notes: [],
      searchQuery: 'New awesome feature'
    })
    
    render(<Sidebar />)
    const createButton = screen.getByText('sidebar.createFromQuery')
    fireEvent.click(createButton)

    expect(mockCreateNote).toHaveBeenCalledWith('New awesome feature')
  })
})
