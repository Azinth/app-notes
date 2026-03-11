import { describe, it, expect, vi } from 'vitest'

describe('i18n initialization', () => {
  it('initializes i18next with locale received from IPC (not navigator.language)', async () => {
    // Mock the window.api.locale.get IPC call that the renderer calls before React mounts
    ;(global as Record<string, unknown>).window = {
      api: {
        locale: {
          get: vi.fn().mockResolvedValue('pt-BR'),
        },
        on: vi.fn(),
      },
    }
    const { initI18n } = await import('@renderer/i18n/index')
    await initI18n()
    const i18n = (await import('i18next')).default
    expect(i18n.language).toBe('pt-BR')
  })
})
