import { describe, it, expect, vi } from 'vitest'

describe('vaultStore', () => {
  it('getVaultPath returns stored path after setVaultPath', async () => {
    vi.mock('electron-store', () => {
      const store: Record<string, unknown> = {}
      return {
        default: vi.fn().mockImplementation(() => ({
          get: vi.fn((key: string, def: unknown) => store[key] ?? def),
          set: vi.fn((key: string, val: unknown) => { store[key] = val }),
        })),
      }
    })
    const { setVaultPath, getVaultPath } = await import('@main/vaultStore')
    setVaultPath('/my/notes')
    expect(getVaultPath()).toBe('/my/notes')
  })

  it('getVaultPath returns null when no vault has been set', async () => {
    vi.resetModules()
    vi.mock('electron-store', () => ({
      default: vi.fn().mockImplementation(() => ({
        get: vi.fn(() => null),
        set: vi.fn(),
      })),
    }))
    const { getVaultPath } = await import('@main/vaultStore')
    expect(getVaultPath()).toBeNull()
  })
})
