import Database from 'better-sqlite3'
import * as path from 'path'
import * as fs from 'fs'

export interface NoteIndexRow {
  id: string
  filePath: string
  title: string
  folder: string
  tags: string
  trashed: boolean
  isPinned: boolean
  created: string
  updated: string
  contentPreview: string
}

export interface NoteQueryOptions {
  search?: string
  folder?: string
  tag?: string
  trashed?: boolean
  sortBy?: 'updated' | 'created' | 'title'
  sortDir?: 'asc' | 'desc'
}

export interface SqliteIndex {
  upsert(row: NoteIndexRow): void
  remove(id: string): void
  list(folderId?: string): NoteIndexRow[]
  query(options: NoteQueryOptions): NoteIndexRow[]
  getFolderAggregates(): { folder: string; count: number }[]
  getTagAggregates(): { tag: string; count: number }[]
  count(): number
  close(): void
  readonly raw: Database.Database
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    file_path TEXT NOT NULL,
    title TEXT NOT NULL,
    folder TEXT DEFAULT '',
    tags TEXT DEFAULT '[]',
    trashed INTEGER DEFAULT 0,
    is_pinned INTEGER DEFAULT 0,
    created TEXT NOT NULL,
    updated TEXT NOT NULL,
    content_preview TEXT DEFAULT ''
  );

  CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
    id UNINDEXED,
    title,
    content,
    content='notes',
    content_rowid='rowid'
  );

  CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
    INSERT INTO notes_fts(rowid, id, title, content) VALUES (new.rowid, new.id, new.title, new.content_preview);
  END;

  CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
    INSERT INTO notes_fts(notes_fts, rowid, id, title, content) VALUES('delete', old.rowid, old.id, old.title, old.content_preview);
  END;

  CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE ON notes BEGIN
    INSERT INTO notes_fts(notes_fts, rowid, id, title, content) VALUES('delete', old.rowid, old.id, old.title, old.content_preview);
    INSERT INTO notes_fts(rowid, id, title, content) VALUES (new.rowid, new.id, new.title, new.content_preview);
  END;
`

export function createSqliteIndex(dbPath: string): SqliteIndex {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  }

  const db = new Database(dbPath)

  // Migration fallback: If table exists but is missing new columns, drop it to force a rebuild from source of truth
  try {
    const tableInfo = db.prepare("PRAGMA table_info(notes)").all() as Array<{ name: string }>
    if (tableInfo.length > 0) {
      const hasTrashed = tableInfo.some(c => c.name === 'trashed')
      const hasIsPinned = tableInfo.some(c => c.name === 'is_pinned')
      const hasContentPreview = tableInfo.some(c => c.name === 'content_preview')
      if (!hasTrashed || !hasIsPinned || !hasContentPreview) {
        db.exec(`
          DROP TABLE IF EXISTS notes;
          DROP TABLE IF EXISTS notes_fts;
          DROP TRIGGER IF EXISTS notes_ai;
          DROP TRIGGER IF EXISTS notes_ad;
          DROP TRIGGER IF EXISTS notes_au;
        `)
      }
    }
  } catch {
    // Fallback if errors in pragma
  }

  db.exec(SCHEMA)

  const stmtUpsert = db.prepare(`
    INSERT OR REPLACE INTO notes
      (id, file_path, title, folder, tags, trashed, is_pinned, created, updated, content_preview)
    VALUES
      (@id, @filePath, @title, @folder, @tags, @trashed, @isPinned, @created, @updated, @contentPreview)
  `)

  const stmtRemove = db.prepare('DELETE FROM notes WHERE id = ?')

  const stmtList = db.prepare('SELECT * FROM notes')
  const stmtListByFolder = db.prepare('SELECT * FROM notes WHERE folder = ?')
  const stmtCount = db.prepare('SELECT COUNT(*) as count FROM notes')

  function mapRow(row: any): NoteIndexRow {
    return {
      id: row.id,
      filePath: row.file_path,
      title: row.title,
      folder: row.folder,
      tags: row.tags,
      trashed: row.trashed === 1,
      isPinned: row.is_pinned === 1,
      created: row.created,
      updated: row.updated,
      contentPreview: row.content_preview
    }
  }

  return {
    upsert(row: NoteIndexRow): void {
      stmtUpsert.run({
        ...row,
        trashed: row.trashed ? 1 : 0,
        isPinned: row.isPinned ? 1 : 0,
      })
    },

    remove(id: string): void {
      stmtRemove.run(id)
    },

    list(folderId?: string): NoteIndexRow[] {
      const rows = folderId !== undefined
        ? stmtListByFolder.all(folderId)
        : stmtList.all()
      return rows.map(mapRow)
    },

    query(options: NoteQueryOptions): NoteIndexRow[] {
      let sql = `SELECT DISTINCT notes.* FROM notes `
      const params: any[] = []
      const where: string[] = []

      where.push(`trashed = ?`)
      params.push(options.trashed ? 1 : 0)

      if (options.search) {
        sql += ` INNER JOIN notes_fts ON notes.rowid = notes_fts.rowid `
        where.push(`notes_fts MATCH ?`)
        params.push(options.search.replace(/"/g, '""')) // basic sanitize, or use simple prefix matching
      }

      if (options.folder !== undefined) {
        where.push(`folder = ?`)
        params.push(options.folder)
      }

      if (options.tag) {
        // Simple LIKE query for tags right now for MVP.
        where.push(`tags LIKE ?`)
        params.push(`%"${options.tag}"%`)
      }

      if (where.length > 0) {
        sql += ' WHERE ' + where.join(' AND ')
      }

      const orderCol = options.sortBy || 'updated'
      const orderDir = options.sortDir || 'desc'
      
      const sortMap: Record<string, string> = {
        'updated': 'updated',
        'created': 'created',
        'title': 'title'
      }
      
      sql += ` ORDER BY is_pinned DESC, ${sortMap[orderCol]} ${orderDir === 'asc' ? 'ASC' : 'DESC'}`

      const rows = db.prepare(sql).all(...params)
      return rows.map(mapRow)
    },

    getFolderAggregates(): { folder: string; count: number }[] {
      const rows = db.prepare(`SELECT folder, COUNT(*) as count FROM notes WHERE trashed = 0 GROUP BY folder`).all() as any[]
      return rows.map(r => ({ folder: r.folder, count: r.count }))
    },

    getTagAggregates(): { tag: string; count: number }[] {
      const rows = db.prepare(`SELECT tags FROM notes WHERE trashed = 0`).all() as any[]
      const tagCount = new Map<string, number>()
      for (const row of rows) {
        try {
          const tags = JSON.parse(row.tags) as string[]
          for (const t of tags) {
            if (t) tagCount.set(t, (tagCount.get(t) || 0) + 1)
          }
        } catch {}
      }
      return Array.from(tagCount.entries()).map(([tag, count]) => ({ tag, count }))
    },

    count(): number {
      const result = stmtCount.get() as { count: number }
      return result.count
    },

    close(): void {
      db.close()
    },

    get raw() {
      return db
    },
  }
}

export async function rebuildIndexFromVault(
  index: SqliteIndex,
  vaultPath: string,
  parseNote: (raw: string) => {
    meta: {
      id?: string
      title?: string
      folder?: string
      tags?: string[]
      trashed?: boolean
      isPinned?: boolean
      created?: string
      updated?: string
    }
    body: string
  }
): Promise<number> {
  const files = fs.readdirSync(vaultPath, { encoding: 'utf8' })
    .filter(f => f.endsWith('.md'))

  index.raw.exec('DELETE FROM notes')

  let count = 0
  for (const file of files) {
    const absPath = path.join(vaultPath, file)
    try {
      const raw = fs.readFileSync(absPath, 'utf8')
      const { meta, body } = parseNote(raw)
      if (!meta.id) continue
      index.upsert({
        id: meta.id,
        filePath: file,
        title: meta.title ?? '',
        folder: meta.folder ?? '',
        tags: JSON.stringify(meta.tags ?? []),
        trashed: meta.trashed ?? false,
        isPinned: meta.isPinned ?? false,
        created: meta.created ?? new Date().toISOString(),
        updated: meta.updated ?? new Date().toISOString(),
        contentPreview: body.slice(0, 200),
      })
      count++
    } catch {
      // Skip unreadable / malformed files
    }
  }

  return count
}
