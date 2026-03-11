import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import * as os from 'os'
import { rename as realRename } from 'fs/promises'

// No-op sleep — makes retry tests instant without fake timer complexity
const noSleep = () => Promise.resolve()

describe('atomicWrite', () => {
  let tmpDir: string

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'atomicWrite-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  it('writes content to the target file', async () => {
    const { atomicWrite } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'test.md')
    await atomicWrite(filePath, 'hello world')
    const content = await fs.readFile(filePath, 'utf8')
    expect(content).toBe('hello world')
  })

  it('does not leave a .tmp file on success', async () => {
    const { atomicWrite } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'test.md')
    await atomicWrite(filePath, 'content')
    await expect(fs.access(filePath + '.tmp')).rejects.toThrow()
  })

  it('accepts empty string content without throwing', async () => {
    const { atomicWrite } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'test.md')
    // Empty string skips the size verification branch — must resolve successfully
    await expect(atomicWrite(filePath, '')).resolves.toBeUndefined()
  })
})

describe('Phase 4 hardening — .bak write behavior', () => {
  let tmpDir: string

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'atomicWrite-bak-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  it('writes a .bak file from the existing content before overwriting', async () => {
    const { atomicWrite } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'note.md')
    // First write — creates the file
    await atomicWrite(filePath, 'original content')
    // Second write — should create .bak from original
    await atomicWrite(filePath, 'new content')
    const bak = await fs.readFile(filePath + '.bak', 'utf8')
    expect(bak).toBe('original content')
    const current = await fs.readFile(filePath, 'utf8')
    expect(current).toBe('new content')
  })

  it('does not write .bak when the target file does not yet exist (first save)', async () => {
    const { atomicWrite } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'new-note.md')
    await atomicWrite(filePath, 'first content')
    await expect(fs.access(filePath + '.bak')).rejects.toThrow()
  })

  it('keeps exactly one .bak per note (overwrites previous .bak on each save)', async () => {
    const { atomicWrite } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'note.md')
    await atomicWrite(filePath, 'v1')
    await atomicWrite(filePath, 'v2')
    await atomicWrite(filePath, 'v3')
    // .bak should hold the content just before v3 was written (i.e. v2)
    const bak = await fs.readFile(filePath + '.bak', 'utf8')
    expect(bak).toBe('v2')
  })
})

describe('Phase 4 hardening — EPERM/EBUSY retry loop', () => {
  // Uses _atomicWriteWithRename (internal helper exported for testability) to inject
  // a controllable rename function and a no-op sleep to keep tests instant.
  // This sidesteps the Node.js 20+ restriction that makes vi.spyOn non-configurable
  // fs/promises properties impossible (as documented in STATE.md 2026-03-07/01-03).
  let tmpDir: string

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'atomicWrite-retry-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  it('retries 5 times on EPERM and succeeds when lock releases on 2nd attempt', async () => {
    const { _atomicWriteWithRename } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'note.md')
    let renameCallCount = 0

    const mockRename = async (src: string, dest: string): Promise<void> => {
      renameCallCount++
      if (renameCallCount === 1) {
        const err: NodeJS.ErrnoException = new Error('EPERM')
        err.code = 'EPERM'
        throw err
      }
      return realRename(src, dest)
    }

    await _atomicWriteWithRename(filePath, 'content', mockRename, noSleep)

    expect(renameCallCount).toBe(2)
    const actual = await fs.readFile(filePath, 'utf8')
    expect(actual).toBe('content')
  })

  it('retries 5 times on EBUSY and throws after exhausting all attempts', async () => {
    const { _atomicWriteWithRename, RETRY_DELAYS } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'note.md')
    let renameCallCount = 0

    const mockRename = async (): Promise<void> => {
      renameCallCount++
      const err: NodeJS.ErrnoException = new Error('EBUSY')
      err.code = 'EBUSY'
      throw err
    }

    await expect(
      _atomicWriteWithRename(filePath, 'content', mockRename, noSleep)
    ).rejects.toMatchObject({ code: 'EBUSY' })

    // Initial attempt + one per each retry delay
    expect(renameCallCount).toBe(RETRY_DELAYS.length + 1)
  })

  it('does not retry on unrelated errors (e.g. ENOENT in the rename path)', async () => {
    const { _atomicWriteWithRename } = await import('@main/repository/atomicWrite')
    const filePath = path.join(tmpDir, 'note.md')
    let renameCallCount = 0

    const mockRename = async (): Promise<void> => {
      renameCallCount++
      const err: NodeJS.ErrnoException = new Error('ENOENT')
      err.code = 'ENOENT'
      throw err
    }

    await expect(
      _atomicWriteWithRename(filePath, 'content', mockRename, noSleep)
    ).rejects.toMatchObject({ code: 'ENOENT' })

    // Should only be called once — no retries for ENOENT
    expect(renameCallCount).toBe(1)
  })
})
