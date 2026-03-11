import chokidar from 'chokidar'
import type { FSWatcher } from 'chokidar'

const OWN_WRITE_SUPPRESS_MS = 2000
const ownWriteTimestamps = new Map<string, number>()

export function recordOwnWrite(filePath: string): void {
  ownWriteTimestamps.set(filePath, Date.now())
}

// Exported for testing only — do not call from production code
export function isOwnWrite(filePath: string): boolean {
  const lastWrite = ownWriteTimestamps.get(filePath)
  if (!lastWrite) return false
  if (Date.now() - lastWrite < OWN_WRITE_SUPPRESS_MS) {
    return true
  }
  // Expired — clean up
  ownWriteTimestamps.delete(filePath)
  return false
}

export function startWatcher(
  vaultPath: string,
  onExternalChange: (filePath: string, event: 'change' | 'add' | 'unlink') => void
): FSWatcher {
  const watcher = chokidar.watch(vaultPath, {
    // Ignore dot-files and dot-directories (.index/, .assets/, .tmp files)
    ignored: /(^|[/\\])\../,
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: {
      stabilityThreshold: 300,
      pollInterval: 100,
    },
  })

  const makeHandler = (event: 'change' | 'add' | 'unlink') => (filePath: string) => {
    // Only care about .md files
    if (!filePath.endsWith('.md')) return
    // Suppress own writes (don't delete timestamp — multiple events may fire for one write)
    if (isOwnWrite(filePath)) return
    onExternalChange(filePath, event)
  }

  watcher.on('change', makeHandler('change'))
  watcher.on('add', makeHandler('add'))
  watcher.on('unlink', makeHandler('unlink'))

  return watcher
}
