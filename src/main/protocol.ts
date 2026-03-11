import { net, protocol, session } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { getVaultPath, setVaultPath } from './vaultStore'

export function registerVaultScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'vault',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        bypassCSP: true,
      },
    },
  ])
}

export function handleVaultProtocol(): void {
  // Register on the default session — this is what the renderer actually uses,
  // especially when sandbox: true or when loaded from a dev server URL.
  session.defaultSession.protocol.handle('vault', (request) => {
    const vaultPath = getVaultPath()
    if (!vaultPath) {
      return new Response('Vault not configured', { status: 404 })
    }

    const parsed = new URL(request.url)
    // With standard: true, Chromium parses the first segment as the host
    // vault://.assets/noteId/file.png -> host=".assets", pathname="/noteId/file.png"
    const relativePath = decodeURIComponent(parsed.host + parsed.pathname)
    const normalizedPath = path.normalize(relativePath)
    const absolutePath = path.resolve(vaultPath, normalizedPath)
    const relativeToVault = path.relative(vaultPath, absolutePath)

    if (relativeToVault.startsWith('..') || path.isAbsolute(relativeToVault)) {
      return new Response('Invalid vault path', { status: 400 })
    }

    return net.fetch(pathToFileURL(absolutePath).toString())
  })
}

export { setVaultPath }
