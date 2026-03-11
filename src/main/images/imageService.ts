import sharp from 'sharp'
import * as path from 'path'
import { mkdir } from 'fs/promises'
import { randomUUID } from 'crypto'
import { writeFile } from 'fs/promises'

const MAX_WIDTH = 1920
const MAX_BYTES = 10 * 1024 * 1024 // 10MB

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
}

export async function saveImageToVault(
  vaultPath: string,
  noteId: string,
  mimeType: string,
  data: Uint8Array
): Promise<{ vaultUri: string; wasResized: boolean }> {
  if (data.length > MAX_BYTES) {
    throw new Error(`Image too large: ${data.length} bytes exceeds 10MB limit`)
  }

  const buffer = Buffer.from(data)
  const ext = MIME_TO_EXT[mimeType] ?? 'png'
  const fileName = `${randomUUID()}.${ext}`
  const assetDir = path.join(vaultPath, '.assets', noteId)
  await mkdir(assetDir, { recursive: true })
  const outPath = path.join(assetDir, fileName)

  const meta = await sharp(buffer).metadata()
  const wasResized = (meta.width ?? 0) > MAX_WIDTH

  if (wasResized) {
    await sharp(buffer).resize({ width: MAX_WIDTH }).toFile(outPath)
  } else {
    // Write via sharp to normalize format (ensures valid image output)
    const outputBuffer = await sharp(buffer).toBuffer()
    await writeFile(outPath, outputBuffer)
  }

  return {
    vaultUri: `vault://.assets/${noteId}/${fileName}`,
    wasResized,
  }
}
