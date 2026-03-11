import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs/promises'
import * as path from 'path'
import * as os from 'os'

// Minimal valid 10x10 red PNG (raw bytes generated via sharp in a one-off script)
// Used as a real image fixture for sharp integration tests
async function makeSmallPng(): Promise<Buffer> {
  const sharp = (await import('sharp')).default
  return sharp({
    create: { width: 10, height: 10, channels: 3, background: { r: 255, g: 0, b: 0 } },
  })
    .png()
    .toBuffer()
}

async function makeWidePng(width: number): Promise<Buffer> {
  const sharp = (await import('sharp')).default
  return sharp({
    create: { width, height: 10, channels: 3, background: { r: 0, g: 255, b: 0 } },
  })
    .png()
    .toBuffer()
}

describe('imageService', () => {
  let tmpDir: string

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'imageService-'))
  })

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  it('saves buffer to .assets/<note-id>/ and returns a vault:// URI', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    const pngBuf = await makeSmallPng()
    const noteId = 'test-note-123'
    const result = await saveImageToVault(tmpDir, noteId, 'image/png', Array.from(pngBuf))
    expect(result.vaultUri).toMatch(/^vault:\/\/\.assets\/test-note-123\/[0-9a-f-]+\.png$/)
  })

  it('creates .assets/<note-id>/ directory if it does not exist', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    const pngBuf = await makeSmallPng()
    const noteId = 'dir-creation-test'
    await saveImageToVault(tmpDir, noteId, 'image/png', Array.from(pngBuf))
    const stat = await fs.stat(path.join(tmpDir, '.assets', noteId))
    expect(stat.isDirectory()).toBe(true)
  })

  it('uses a UUID filename so each save is unique', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    const pngBuf = await makeSmallPng()
    const noteId = 'uuid-test'
    const r1 = await saveImageToVault(tmpDir, noteId, 'image/png', Array.from(pngBuf))
    const r2 = await saveImageToVault(tmpDir, noteId, 'image/png', Array.from(pngBuf))
    expect(r1.vaultUri).not.toBe(r2.vaultUri)
  })

  it('passes image through sharp when width <= 1920 (no resize); wasResized is false', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    const pngBuf = await makeSmallPng() // 10px wide
    const result = await saveImageToVault(tmpDir, 'note-a', 'image/png', Array.from(pngBuf))
    expect(result.wasResized).toBe(false)
    // File should exist on disk
    const fileName = result.vaultUri.split('/').pop()!
    const filePath = path.join(tmpDir, '.assets', 'note-a', fileName)
    await expect(fs.access(filePath)).resolves.toBeUndefined()
  })

  it('resizes image to 1920px max width when source is wider; wasResized is true', async () => {
    const sharp = (await import('sharp')).default
    const { saveImageToVault } = await import('@main/images/imageService')
    const widePng = await makeWidePng(2000)
    const result = await saveImageToVault(tmpDir, 'note-b', 'image/png', Array.from(widePng))
    expect(result.wasResized).toBe(true)
    // Check output dimensions
    const fileName = result.vaultUri.split('/').pop()!
    const filePath = path.join(tmpDir, '.assets', 'note-b', fileName)
    const meta = await sharp(filePath).metadata()
    expect(meta.width).toBe(1920)
  })

  it('maps image/png mime type to .png extension', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    const pngBuf = await makeSmallPng()
    const result = await saveImageToVault(tmpDir, 'note-ext', 'image/png', Array.from(pngBuf))
    expect(result.vaultUri).toMatch(/\.png$/)
  })

  it('maps image/jpeg mime type to .jpg extension', async () => {
    const sharp = (await import('sharp')).default
    const { saveImageToVault } = await import('@main/images/imageService')
    const jpgBuf = await sharp({
      create: { width: 10, height: 10, channels: 3, background: { r: 0, g: 0, b: 255 } },
    })
      .jpeg()
      .toBuffer()
    const result = await saveImageToVault(tmpDir, 'note-jpg', 'image/jpeg', Array.from(jpgBuf))
    expect(result.vaultUri).toMatch(/\.jpg$/)
  })

  it('rejects file data larger than 10MB with a descriptive error', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    // 10MB + 1 byte
    const bigData = new Array(10 * 1024 * 1024 + 1).fill(0)
    await expect(
      saveImageToVault(tmpDir, 'note-big', 'image/png', bigData)
    ).rejects.toThrow(/10MB/)
  })
})
