// src/main/repository/bakRecovery.ts
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { Dirent } from 'node:fs'
import { parseNote } from './frontmatter'

export async function detectRecoverableNotes(
  vaultPath: string
): Promise<Array<{ id: string; bakPath: string }>> {
  const recoverable: Array<{ id: string; bakPath: string }> = []
  let entries: Dirent[]
  try {
    entries = await readdir(vaultPath, { withFileTypes: true })
  } catch {
    return []
  }
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue
    const id = entry.name.replace(/\.md$/, '')
    const mdPath = join(vaultPath, entry.name)
    const bakPath = `${mdPath}.bak`
    // Check if .bak exists first — skip if not
    try {
      await stat(bakPath)
    } catch {
      continue
    }
    // Check for 0-byte file
    const s = await stat(mdPath)
    if (s.size === 0) {
      recoverable.push({ id, bakPath })
      continue
    }
    // Check for frontmatter parse failure — parseNote never returns null but
    // an empty/missing id indicates invalid or missing frontmatter
    try {
      const content = await readFile(mdPath, 'utf8')
      const result = parseNote(content)
      if (!result.meta.id) {
        recoverable.push({ id, bakPath })
      }
    } catch {
      recoverable.push({ id, bakPath })
    }
  }
  return recoverable
}
