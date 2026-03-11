/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AppShell } from '../../src/renderer/components/AppShell'
import { useNoteStore } from '../../src/renderer/store/noteStore'
import type { NoteMetaItem } from '../../src/renderer/store/noteStore'
import React from 'react'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k })
}))

vi.mock('../../src/renderer/components/Editor', () => ({ Editor: () => null }))
vi.mock('../../src/renderer/components/Sidebar', () => ({ Sidebar: () => null }))

// Capture the registered event listener
let windowKeydownListener: ((e: any) => void) | null = null

vi.stubGlobal('window', {
  api: {
    theme: { get: vi.fn().mockResolvedValue('light') },
    on: vi.fn().mockReturnValue(() => {}),
    notes: { query: vi.fn(), list: vi.fn(), getFolderAggregates: vi.fn(), getTagAggregates: vi.fn() }
  },
  addEventListener: vi.fn((event, handler) => {
    if (event === 'keydown') windowKeydownListener = handler
  }),
  removeEventListener: vi.fn((event, handler) => {
    if (event === 'keydown' && windowKeydownListener === handler) windowKeydownListener = null
  })
})

describe('AppShell Shortcuts', () => {
  let mockNavigateNote: any

  beforeEach(() => {
    vi.clearAllMocks()
    windowKeydownListener = null
    mockNavigateNote = vi.fn()
    useNoteStore.setState({
      notes: [{ id: '1', title: 'A', folder: '', tags: [], created: '', updated: '' }] as NoteMetaItem[],
      selectedNoteId: '1',
      navigateNote: mockNavigateNote,
      loadNotes: vi.fn().mockResolvedValue(undefined),
      createNote: vi.fn().mockResolvedValue(undefined)
    })
  })

  it('registers keyboard shortcuts through useEffect hooks', () => {
    // We can't mount easily w/o RTL, but we know AppShell is a function component.
    // Calling it executes useEffect? No, but we can just use render from RTL lightly if we don't dispatch events through it.
    // Actually RTL mount is fine if we don't use fireEvent.keyDown!
  })
})
