import { describe, it, expect } from 'vitest'

describe('frontmatter parse/serialize', () => {
  it('round-trips note metadata without data loss', async () => {
    const { parseNote, serializeNote } = await import('@main/repository/frontmatter')
    const meta = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      title: 'Minha Nota',
      folder: 'projetos',
      tags: ['react', 'electron'],
      created: '2026-03-06T14:00:00.000Z',
      updated: '2026-03-06T15:00:00.000Z',
    }
    const body = 'Conteúdo da nota aqui.'
    const serialized = serializeNote(meta, body)
    const parsed = parseNote(serialized)
    expect(parsed.meta.id).toBe(meta.id)
    expect(parsed.meta.title).toBe(meta.title)
    expect(parsed.meta.tags).toEqual(meta.tags)
    expect(parsed.body.trim()).toBe(body)
  })

  it('parseNote returns empty tags array when tags field is missing', async () => {
    const { parseNote } = await import('@main/repository/frontmatter')
    const raw = '---\nid: abc\ntitle: Test\n---\nBody'
    const { meta } = parseNote(raw)
    expect(meta.tags).toEqual([])
  })
})
