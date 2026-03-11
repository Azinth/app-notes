import { app } from 'electron'
import path from 'node:path'

type ElectronStore = {
  get: (key: string, defaultValue?: string | null) => string | null
  set: (key: string, value: string | null) => void
}

let storeInstance: ElectronStore | null = null
let cachedVaultPath: string | null = null

async function getStore(): Promise<ElectronStore> {
  if (storeInstance) {
    return storeInstance
  }

  const { default: Store } = await import('electron-store')
  storeInstance = new Store({
    name: 'config',
    defaults: {
      vaultPath: null,
    },
  }) as ElectronStore

  return storeInstance
}

export async function initVaultStore(): Promise<void> {
  const store = await getStore()
  cachedVaultPath = store.get('vaultPath', null)
}

export function getVaultPath(): string | null {
  return cachedVaultPath
}

export function setVaultPath(newPath: string | null): void {
  cachedVaultPath = newPath

  void getStore()
    .then((store) => {
      store.set('vaultPath', newPath)
    })
    .catch((error: unknown) => {
      console.error('Failed to persist vault path', error)
    })
}

export function getDefaultVaultPath(): string {
  return path.join(app.getPath('documents'), 'AnotaAqui')
}
