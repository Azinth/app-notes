// src/main/repository/LocalFileAdapter.ts
import * as fs from 'fs/promises'
import * as path from 'path'
import { atomicWrite } from './atomicWrite'
import type { StorageAdapter } from './NoteRepository'

export function createLocalFileAdapter(): StorageAdapter {
  return {
    async write(filePath: string, content: string): Promise<void> {
      // Ensure directory exists
      await fs.mkdir(path.dirname(filePath), { recursive: true })
      await atomicWrite(filePath, content)
    },

    async read(filePath: string): Promise<string> {
      return fs.readFile(filePath, 'utf8')
    },

    async delete(filePath: string): Promise<void> {
      await fs.unlink(filePath)
    },

    async list(dirPath: string): Promise<string[]> {
      try {
        const entries = await fs.readdir(dirPath, { withFileTypes: true })
        return entries
          .filter(e => e.isFile() && e.name.endsWith('.md'))
          .map(e => e.name)
      } catch {
        return []
      }
    },
  }
}
