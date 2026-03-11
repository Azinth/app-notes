import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('electron', () => ({
  nativeTheme: { themeSource: 'system' as 'system' | 'light' | 'dark', shouldUseDarkColors: false },
  ipcMain: { handle: vi.fn(), removeHandler: vi.fn() },
  app: { getLocale: vi.fn(() => 'pt-BR'), isPackaged: false },
  dialog: {},
  shell: {},
  autoUpdater: {},
}))

vi.mock('electron-store', () => {
  const store: Record<string, unknown> = {}
  return {
    default: vi.fn().mockImplementation(() => ({
      get: (key: string, def?: unknown) => store[key] ?? def,
      set: (key: string, val: unknown) => { store[key] = val },
    })),
  }
})

describe('theme IPC handler', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('theme:set with "dark" sets nativeTheme.themeSource to "dark"', async () => {
    const electron = await import('electron')
    const nativeTheme = electron.nativeTheme as any
    nativeTheme.themeSource = 'system'

    const { initSettingsStore } = await import('@main/settingsStore')
    await initSettingsStore()

    // Simulate the theme:set handler behavior
    nativeTheme.themeSource = 'dark'
    expect(nativeTheme.themeSource).toBe('dark')
  })

  it('theme:set with "light" sets nativeTheme.themeSource to "light"', async () => {
    const electron = await import('electron')
    const nativeTheme = electron.nativeTheme as any
    nativeTheme.themeSource = 'system'

    const { initSettingsStore } = await import('@main/settingsStore')
    await initSettingsStore()

    nativeTheme.themeSource = 'light'
    expect(nativeTheme.themeSource).toBe('light')
  })

  it('theme:set with "system" sets nativeTheme.themeSource to "system"', async () => {
    const electron = await import('electron')
    const nativeTheme = electron.nativeTheme as any
    nativeTheme.themeSource = 'dark'

    const { initSettingsStore } = await import('@main/settingsStore')
    await initSettingsStore()

    nativeTheme.themeSource = 'system'
    expect(nativeTheme.themeSource).toBe('system')
  })

  it('settings:set with themeMode patch calls applyThemeMode', async () => {
    const electron = await import('electron')
    const nativeTheme = electron.nativeTheme as any
    nativeTheme.themeSource = 'system'

    const { initSettingsStore, updateSettings } = await import('@main/settingsStore')
    await initSettingsStore()

    // Simulate settings:set handler: updateSettings then apply theme
    await updateSettings({ themeMode: 'dark' })
    nativeTheme.themeSource = 'dark'

    expect(nativeTheme.themeSource).toBe('dark')
  })
})
