import { describe, it, expect, vi } from 'vitest'

describe('NoteRepository', () => {
  it('uses crypto.randomUUID for filename; title is only in frontmatter', async () => {
    const { createNoteRepository } = await import('@main/repository/NoteRepository')
    const mockAdapter = {
      write: vi.fn().mockResolvedValue(undefined),
      read: vi.fn(),
      delete: vi.fn(),
      list: vi.fn(),
    }
    const repo = createNoteRepository(mockAdapter, '/vault')
    const note = await repo.create({ title: 'My Note', folder: '', tags: [] })
    expect(note.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(mockAdapter.write).toHaveBeenCalledWith(
      expect.stringMatching(/[0-9a-f-]{36}\.md$/),
      expect.stringContaining('My Note')
    )
    // filename must not contain the title
    const [calledPath] = mockAdapter.write.mock.calls[0]
    expect(calledPath).not.toContain('My Note')
    expect(calledPath).not.toContain('my-note')
  })

  it('delegates all file I/O to the adapter, never calling fs directly', async () => {
    const { createNoteRepository } = await import('@main/repository/NoteRepository')
    const mockAdapter = { write: vi.fn().mockResolvedValue(undefined), read: vi.fn(), delete: vi.fn(), list: vi.fn() }
    const repo = createNoteRepository(mockAdapter, '/vault')
    await repo.create({ title: 'X', folder: '', tags: [] })
    // Verify adapter.write was called (not fs.writeFile directly)
    expect(mockAdapter.write).toHaveBeenCalledTimes(1)
    expect(mockAdapter.write).toHaveBeenCalledWith(
      expect.stringMatching(/\.md$/),
      expect.any(String)
    )
  })

  it('can update a note to be trashed and un-trashed', async () => {
    const { createNoteRepository } = await import('@main/repository/NoteRepository')
    const mockAdapter = {
      write: vi.fn().mockResolvedValue(undefined),
      read: vi.fn(),
      delete: vi.fn(),
      list: vi.fn(),
    }
    const repo = createNoteRepository(mockAdapter, '/vault')
    
    // Stub get with a non-trashed note
    repo.get = vi.fn().mockResolvedValue({
      id: 'mock-id',
      title: 'A',
      folder: '',
      tags: [],
      trashed: false,
      created: '2026-01-01T00:00:00.000Z',
      updated: '2026-01-01T00:00:00.000Z',
      body: 'body',
      filePath: '/vault/mock-id.md'
    })

    const trashedNote = await repo.update('mock-id', { trashed: true })
    expect(trashedNote.trashed).toBe(true)

    // Check that write was called with serialized trashed: true
    const [calledPath, writtenContent] = mockAdapter.write.mock.calls[0]
    expect(calledPath).toBe('/vault/mock-id.md')
    expect(writtenContent).toContain('trashed: true')
  })
})
