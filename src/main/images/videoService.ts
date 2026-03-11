import * as path from 'path'
import { mkdir } from 'fs/promises'
import { randomUUID } from 'crypto'
import { writeFile } from 'fs/promises'

const MAX_BYTES = 50 * 1024 * 1024 // 50MB for video

const MIME_TO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogg',
}

export async function saveVideoToVault(
  vaultPath: string,
  noteId: string,
  mimeType: string,
  data: Uint8Array
): Promise<{ vaultUri: string }> {
  if (data.length > MAX_BYTES) {
    throw new Error(`Video too large: ${data.length} bytes exceeds 50MB limit`)
  }

  const buffer = Buffer.from(data)
  const ext = MIME_TO_EXT[mimeType] ?? 'mp4'
  const fileName = `${randomUUID()}.${ext}`
  const assetDir = path.join(vaultPath, '.assets', noteId)
  await mkdir(assetDir, { recursive: true })
  const outPath = path.join(assetDir, fileName)

  await writeFile(outPath, buffer)

  return {
    vaultUri: `vault://.assets/${noteId}/${fileName}`,
  }
}
