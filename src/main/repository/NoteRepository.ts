// src/main/repository/NoteRepository.ts
import * as path from 'path'
import * as crypto from 'crypto'
import { parseNote, serializeNote, NoteMeta } from './frontmatter'

export interface StorageAdapter {
  write(filePath: string, content: string): Promise<void>
  read(filePath: string): Promise<string>
  delete(filePath: string): Promise<void>
  list(dirPath: string): Promise<string[]>
}

export interface CreateNoteInput {
  title: string
  folder: string
  tags: string[]
}

export interface UpdateNoteInput {
  title?: string
  folder?: string
  tags?: string[]
  trashed?: boolean
  isPinned?: boolean
  body?: string
}

export interface Note extends NoteMeta {
  body: string
  filePath: string
}

export interface NoteRepository {
  create(input: CreateNoteInput): Promise<Note>
  get(id: string): Promise<Note | null>
  update(id: string, input: UpdateNoteInput): Promise<Note>
  delete(id: string): Promise<void>
  list(folderId?: string): Promise<NoteMeta[]>
}

export function createNoteRepository(adapter: StorageAdapter, vaultPath: string): NoteRepository {
  return {
    async create(input) {
      const id = crypto.randomUUID()
      const now = new Date().toISOString()
      const meta: NoteMeta = {
        id,
        title: input.title,
        folder: input.folder,
        tags: input.tags,
        created: now,
        updated: now,
      }
      const filePath = path.join(vaultPath, `${id}.md`)
      const content = serializeNote(meta, '')
      await adapter.write(filePath, content)
      return { ...meta, body: '', filePath }
    },

    async get(id) {
      const filePath = path.join(vaultPath, `${id}.md`)
      try {
        const raw = await adapter.read(filePath)
        const { meta, body } = parseNote(raw)
        return { ...meta, body, filePath }
      } catch {
        return null
      }
    },

    async update(id, input) {
      const note = await this.get(id)
      if (!note) throw new Error(`Note not found: ${id}`)
      const updatedMeta: NoteMeta = {
        id: note.id,
        title: input.title ?? note.title,
        folder: input.folder ?? note.folder,
        tags: input.tags ?? note.tags,
        trashed: input.trashed ?? note.trashed ?? false,
        isPinned: input.isPinned ?? note.isPinned ?? false,
        created: note.created,
        updated: new Date().toISOString(),
      }
      const body = input.body ?? note.body
      const content = serializeNote(updatedMeta, body)
      await adapter.write(note.filePath, content)
      return { ...updatedMeta, body, filePath: note.filePath }
    },

    async delete(id) {
      const filePath = path.join(vaultPath, `${id}.md`)
      await adapter.delete(filePath)
    },

    async list(folderId) {
      const files = await adapter.list(vaultPath)
      const notes: NoteMeta[] = []
      for (const file of files) {
        if (!file.endsWith('.md')) continue
        try {
          const raw = await adapter.read(path.join(vaultPath, file))
          const { meta } = parseNote(raw)
          if (!meta.id) continue
          if (folderId !== undefined && meta.folder !== folderId) continue
          notes.push(meta)
        } catch {
          // Skip unreadable files
        }
      }
      return notes
    },
  }
}
