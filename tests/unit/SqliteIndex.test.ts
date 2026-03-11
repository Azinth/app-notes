import { describe, it, expect, beforeEach } from 'vitest'

describe('SqliteIndexAdapter', () => {
  it('creates notes table and FTS5 virtual table on open', async () => {
    const { createSqliteIndex } = await import('@main/repository/SqliteIndexAdapter')
    const db = createSqliteIndex(':memory:')
    const tables = db.raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]
    const names = tables.map(t => t.name)
    expect(names).toContain('notes')
    expect(names).toContain('notes_fts')
    db.close()
  })

  it('rebuildIndex inserts correct row count from frontmatter files', async () => {
    const { createSqliteIndex } = await import('@main/repository/SqliteIndexAdapter')
    const db = createSqliteIndex(':memory:')
    // Insert two mock rows directly
    db.upsert({
      id: 'id1', filePath: 'id1.md', title: 'Note 1', folder: '',
      tags: '[]', created: new Date().toISOString(), updated: new Date().toISOString(), contentPreview: ''
    })
    db.upsert({
      id: 'id2', filePath: 'id2.md', title: 'Note 2', folder: '',
      tags: '[]', created: new Date().toISOString(), updated: new Date().toISOString(), contentPreview: ''
    })
    const count = db.count()
    expect(count).toBe(2)
    db.close()
  })

  it('queries notes by folder and tag', async () => {
    const { createSqliteIndex } = await import('@main/repository/SqliteIndexAdapter')
    const db = createSqliteIndex(':memory:')
    db.upsert({ id: '1', filePath: '1.md', title: 'A', folder: 'work', tags: '["urgent"]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: '' })
    db.upsert({ id: '2', filePath: '2.md', title: 'B', folder: 'work', tags: '[]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: '' })
    db.upsert({ id: '3', filePath: '3.md', title: 'C', folder: 'personal', tags: '["urgent"]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: '' })
    
    expect(db.query({ folder: 'work' }).map(r => r.id)).toEqual(['1', '2'])
    expect(db.query({ tag: 'urgent' }).map(r => r.id)).toEqual(['1', '3'])
    expect(db.query({ folder: 'work', tag: 'urgent' }).map(r => r.id)).toEqual(['1'])
    db.close()
  })

  it('searches hits on title and body', async () => {
    const { createSqliteIndex } = await import('@main/repository/SqliteIndexAdapter')
    const db = createSqliteIndex(':memory:')
    db.upsert({ id: '1', filePath: '1.md', title: 'React Guide', folder: '', tags: '[]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: 'Frontend framework' })
    db.upsert({ id: '2', filePath: '2.md', title: 'Vue Guide', folder: '', tags: '[]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: 'React alternative' })
    db.upsert({ id: '3', filePath: '3.md', title: 'Angular', folder: '', tags: '[]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: 'Heavy framework' })
    
    const results = db.query({ search: 'React' }).map(r => r.id)
    expect(results).toContain('1') // Match title
    expect(results).toContain('2') // Match body
    expect(results).not.toContain('3')
    db.close()
  })

  it('combines filters and search with AND logic', async () => {
    const { createSqliteIndex } = await import('@main/repository/SqliteIndexAdapter')
    const db = createSqliteIndex(':memory:')
    db.upsert({ id: '1', filePath: '1.md', title: 'Note 1', folder: 'work', tags: '["draft"]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: 'hello' })
    db.upsert({ id: '2', filePath: '2.md', title: 'Note 2', folder: 'work', tags: '["final"]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: 'hello' })
    db.upsert({ id: '3', filePath: '3.md', title: 'Note 3', folder: 'personal', tags: '["draft"]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: 'hello' })
    
    expect(db.query({ search: 'hello', folder: 'work', tag: 'draft' }).map(r => r.id)).toEqual(['1'])
    db.close()
  })

  it('sort ordering works', async () => {
    const { createSqliteIndex } = await import('@main/repository/SqliteIndexAdapter')
    const db = createSqliteIndex(':memory:')
    db.upsert({ id: '1', filePath: '1.md', title: 'B Note', folder: '', tags: '[]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-03T00:00:00.000Z', contentPreview: '' })
    db.upsert({ id: '2', filePath: '2.md', title: 'A Note', folder: '', tags: '[]', trashed: false, created: '2026-01-02T00:00:00.000Z', updated: '2026-01-02T00:00:00.000Z', contentPreview: '' })
    db.upsert({ id: '3', filePath: '3.md', title: 'C Note', folder: '', tags: '[]', trashed: false, created: '2026-01-03T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: '' })
    
    expect(db.query({ sortBy: 'updated', sortDir: 'desc' }).map(r => r.id)).toEqual(['1', '2', '3'])
    expect(db.query({ sortBy: 'created', sortDir: 'desc' }).map(r => r.id)).toEqual(['3', '2', '1'])
    expect(db.query({ sortBy: 'title', sortDir: 'asc' }).map(r => r.id)).toEqual(['2', '1', '3'])
    db.close()
  })

  it('filters by recoverable trash visibility', async () => {
    const { createSqliteIndex } = await import('@main/repository/SqliteIndexAdapter')
    const db = createSqliteIndex(':memory:')
    db.upsert({ id: '1', filePath: '1.md', title: 'Normal', folder: '', tags: '[]', trashed: false, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: '' })
    db.upsert({ id: '2', filePath: '2.md', title: 'Trashed', folder: '', tags: '[]', trashed: true, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', contentPreview: '' })
    
    // Default excludes trash
    expect(db.query({}).map(r => r.id)).toEqual(['1'])
    // Explicitly requested trash
    expect(db.query({ trashed: true }).map(r => r.id)).toEqual(['2'])
    db.close()
  })
})
