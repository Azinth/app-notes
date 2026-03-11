// src/main/repository/atomicWrite.ts
import { writeFile, rename as fsRename, stat, unlink, readFile } from 'fs/promises'

export const RETRY_DELAYS = [100, 200, 400, 800, 1600]

type RenameFn = (oldPath: string, newPath: string) => Promise<void>
type SleepFn = (ms: number) => Promise<void>

const defaultSleep: SleepFn = (ms) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Internal implementation that accepts injectable rename and sleep functions.
 * Exported for unit testing of retry/EPERM/EBUSY behavior.
 * Production callers use the public `atomicWrite` which passes real fs.rename + setTimeout.
 */
export async function _atomicWriteWithRename(
  filePath: string,
  content: string,
  renameFn: RenameFn,
  sleepFn: SleepFn = defaultSleep
): Promise<void> {
  // Write .bak from existing content before overwriting.
  // Skip silently if file does not exist yet (new note — no previous version to back up).
  try {
    const existing = await readFile(filePath, 'utf8')
    await writeFile(`${filePath}.bak`, existing, 'utf8')
  } catch (err: any) {
    if (err.code !== 'ENOENT') throw err
    // ENOENT: first save — no .bak needed
  }

  // Atomic write with EPERM/EBUSY retry
  for (let i = 0; i <= RETRY_DELAYS.length; i++) {
    try {
      const tmp = `${filePath}.tmp`
      await writeFile(tmp, content, 'utf8')
      if (content.length > 0) {
        const s = await stat(tmp)
        if (s.size === 0) {
          await unlink(tmp).catch(() => undefined)
          throw new Error(`atomicWrite: verification failed for ${filePath}`)
        }
      }
      await renameFn(tmp, filePath)
      return
    } catch (err: any) {
      if ((err.code === 'EPERM' || err.code === 'EBUSY') && i < RETRY_DELAYS.length) {
        await sleepFn(RETRY_DELAYS[i])
        continue
      }
      throw err
    }
  }
}

export async function atomicWrite(filePath: string, content: string): Promise<void> {
  return _atomicWriteWithRename(filePath, content, fsRename, defaultSleep)
}
