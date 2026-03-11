import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import * as os from 'os'

// Valid note content with proper frontmatter (id is required for a non-recoverable note)
const VALID_NOTE = `---
id: test-note-id
title: Test Note
folder: ''
tags: []
created: '2026-03-07T00:00:00.000Z'
updated: '2026-03-07T00:00:00.000Z'
---

Note body here.
`

// Invalid note: frontmatter missing id field
const INVALID_NOTE = `---
title: Broken Note
---

Content here.
`

describe('launch-time .bak recovery', () => {
  let tmpDir: string

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bakRecovery-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  it('detectRecoverableNotes returns list of note IDs with 0-byte .md files', async () => {
    const { detectRecoverableNotes } = await import('@main/repository/bakRecovery')

    const noteId = 'zero-byte-note'
    const mdPath = path.join(tmpDir, `${noteId}.md`)
    const bakPath = `${mdPath}.bak`

    // 0-byte .md file + matching .bak
    await fs.writeFile(mdPath, '', 'utf8')
    await fs.writeFile(bakPath, VALID_NOTE, 'utf8')

    const result = await detectRecoverableNotes(tmpDir)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(noteId)
    expect(result[0].bakPath).toBe(bakPath)
  })

  it('detectRecoverableNotes returns list of note IDs with frontmatter-parse-failed .md files', async () => {
    const { detectRecoverableNotes } = await import('@main/repository/bakRecovery')

    const noteId = 'broken-frontmatter-note'
    const mdPath = path.join(tmpDir, `${noteId}.md`)
    const bakPath = `${mdPath}.bak`

    // Note with missing id in frontmatter (parse failure indicator) + matching .bak
    await fs.writeFile(mdPath, INVALID_NOTE, 'utf8')
    await fs.writeFile(bakPath, VALID_NOTE, 'utf8')

    const result = await detectRecoverableNotes(tmpDir)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe(noteId)
    expect(result[0].bakPath).toBe(bakPath)
  })

  it('detectRecoverableNotes skips notes where .bak does not exist', async () => {
    const { detectRecoverableNotes } = await import('@main/repository/bakRecovery')

    // 0-byte note but no .bak — should be skipped
    const noteId = 'no-bak-note'
    const mdPath = path.join(tmpDir, `${noteId}.md`)
    await fs.writeFile(mdPath, '', 'utf8')

    const result = await detectRecoverableNotes(tmpDir)
    expect(result).toHaveLength(0)
  })

  it('detectRecoverableNotes returns empty array when all notes are valid', async () => {
    const { detectRecoverableNotes } = await import('@main/repository/bakRecovery')

    // Valid note with .bak present — should NOT be returned (note is healthy)
    const noteId = 'valid-note'
    const mdPath = path.join(tmpDir, `${noteId}.md`)
    const bakPath = `${mdPath}.bak`
    await fs.writeFile(mdPath, VALID_NOTE, 'utf8')
    await fs.writeFile(bakPath, VALID_NOTE, 'utf8')

    const result = await detectRecoverableNotes(tmpDir)
    expect(result).toHaveLength(0)
  })
})
