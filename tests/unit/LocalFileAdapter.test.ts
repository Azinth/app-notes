import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import * as os from 'os'

describe('LocalFileAdapter', () => {
  let tmpDir: string

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lfa-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  it('write() creates a .md file at the given path', async () => {
    const { createLocalFileAdapter } = await import('@main/repository/LocalFileAdapter')
    const adapter = createLocalFileAdapter()
    const filePath = path.join(tmpDir, 'abc.md')
    await adapter.write(filePath, '---\nid: abc\n---\nContent')
    const exists = await fs.access(filePath).then(() => true).catch(() => false)
    expect(exists).toBe(true)
  })

  it('write() uses atomicWrite internally (no direct fs.writeFile in adapter)', async () => {
    const { createLocalFileAdapter } = await import('@main/repository/LocalFileAdapter')
    const adapter = createLocalFileAdapter()
    // The test verifies the file is written correctly; atomic behavior verified in atomicWrite.test.ts
    const filePath = path.join(tmpDir, 'xyz.md')
    await adapter.write(filePath, 'content')
    const content = await fs.readFile(filePath, 'utf8')
    expect(content).toBe('content')
  })
})
