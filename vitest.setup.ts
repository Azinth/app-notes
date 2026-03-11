import { vi } from 'vitest'
import { createRequire } from 'module'
import path from 'path'
import { TextDecoder, TextEncoder } from 'util'

if (!(new TextEncoder().encode('') instanceof Uint8Array)) {
  Object.defineProperty(globalThis, 'TextEncoder', {
    configurable: true,
    writable: true,
    value: TextEncoder,
  })
}

if (typeof globalThis.TextDecoder === 'undefined') {
  Object.defineProperty(globalThis, 'TextDecoder', {
    configurable: true,
    writable: true,
    value: TextDecoder,
  })
}

// Node-environment tests use CJS require('@main/...') in a few places.
// Renderer jsdom tests do not need the tsx hook, and loading it there breaks esbuild invariants.
if (typeof window === 'undefined') {
  const _require = createRequire(import.meta.url)
  _require('tsx/cjs')
  const moduleAlias = _require('module-alias')
  moduleAlias.addAliases({
    '@main': path.resolve(process.cwd(), 'src/main'),
    '@renderer': path.resolve(process.cwd(), 'src/renderer/src'),
  })
}

vi.mock('electron', () => ({
  app: {
    getPath: vi.fn((name: string) => `/mock/${name}`),
    getLocale: vi.fn(() => 'pt-BR'),
    on: vi.fn(),
  },
  ipcMain: {
    handle: vi.fn(),
    removeHandler: vi.fn(),
    on: vi.fn(),
  },
  BrowserWindow: vi.fn(() => ({
    loadURL: vi.fn(),
    webContents: { send: vi.fn() },
    show: vi.fn(),
    once: vi.fn(),
  })),
  globalShortcut: {
    register: vi.fn(() => true),
    unregisterAll: vi.fn(),
  },
  protocol: {
    handle: vi.fn(),
    registerSchemesAsPrivileged: vi.fn(),
  },
  net: {
    fetch: vi.fn(),
  },
  Notification: vi.fn(() => ({ show: vi.fn() })),
  dialog: {
    showOpenDialog: vi.fn(),
  },
  nativeTheme: {
    shouldUseDarkColors: false,
    on: vi.fn(),
    removeAllListeners: vi.fn(),
  },
}))
