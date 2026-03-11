import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock electron-store before importing settingsStore to prevent real disk I/O
vi.mock('electron-store', () => {
  const store: Record<string, unknown> = {}
  return {
    default: vi.fn().mockImplementation(() => ({
      get: (key: string, def?: unknown) => store[key] ?? def,
      set: (key: string, val: unknown) => {
        store[key] = val
      },
    })),
  }
})

describe('settingsStore', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('getSettings returns defaults before any updates', async () => {
    const { initSettingsStore, getSettings } = await import('@main/settingsStore')
    await initSettingsStore()
    const settings = getSettings()
    expect(settings.themeMode).toBe('system')
    expect(settings.globalHotkey).toBe('Ctrl+Shift+N')
    expect(settings.autosaveIntervalMs).toBe(500)
    expect(settings.trashAutoEmptyDays).toBe(30)
    expect(settings.language).toBe('pt-BR')
    expect(settings.vaultPath).toBeNull()
  })

  it('updateSettings persists themeMode to electron-store', async () => {
    const Store = (await import('electron-store')).default
    const mockSet = vi.fn()
    vi.mocked(Store).mockImplementationOnce(() => ({
      get: (_key: string, def?: unknown) => def,
      set: mockSet,
    }) as any)
    const { initSettingsStore, updateSettings } = await import('@main/settingsStore')
    await initSettingsStore()
    await updateSettings({ themeMode: 'dark' })
    expect(mockSet).toHaveBeenCalledWith('themeMode', 'dark')
  })

  it('updateSettings persists globalHotkey to electron-store', async () => {
    const Store = (await import('electron-store')).default
    const mockSet = vi.fn()
    vi.mocked(Store).mockImplementationOnce(() => ({
      get: (_key: string, def?: unknown) => def,
      set: mockSet,
    }) as any)
    const { initSettingsStore, updateSettings } = await import('@main/settingsStore')
    await initSettingsStore()
    await updateSettings({ globalHotkey: 'Ctrl+Alt+N' })
    expect(mockSet).toHaveBeenCalledWith('globalHotkey', 'Ctrl+Alt+N')
  })

  it('updateSettings persists language to electron-store', async () => {
    const Store = (await import('electron-store')).default
    const mockSet = vi.fn()
    vi.mocked(Store).mockImplementationOnce(() => ({
      get: (_key: string, def?: unknown) => def,
      set: mockSet,
    }) as any)
    const { initSettingsStore, updateSettings } = await import('@main/settingsStore')
    await initSettingsStore()
    await updateSettings({ language: 'en-US' })
    expect(mockSet).toHaveBeenCalledWith('language', 'en-US')
  })

  it('initSettingsStore loads persisted values from store', async () => {
    const Store = (await import('electron-store')).default
    vi.mocked(Store).mockImplementationOnce(() => ({
      get: (key: string, def?: unknown) => {
        if (key === 'themeMode') return 'dark'
        if (key === 'globalHotkey') return 'Ctrl+F1'
        return def
      },
      set: vi.fn(),
    }) as any)
    const { initSettingsStore, getSettings } = await import('@main/settingsStore')
    await initSettingsStore()
    const settings = getSettings()
    expect(settings.themeMode).toBe('dark')
    expect(settings.globalHotkey).toBe('Ctrl+F1')
  })

  it('getSettings returns vaultPath matching stored value', async () => {
    const Store = (await import('electron-store')).default
    vi.mocked(Store).mockImplementationOnce(() => ({
      get: (key: string, def?: unknown) => {
        if (key === 'vaultPath') return '/home/user/Notes'
        return def
      },
      set: vi.fn(),
    }) as any)
    const { initSettingsStore, getSettings } = await import('@main/settingsStore')
    await initSettingsStore()
    const settings = getSettings()
    expect(settings.vaultPath).toBe('/home/user/Notes')
  })
})
