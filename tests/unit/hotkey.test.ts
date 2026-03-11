import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('electron', () => ({
  globalShortcut: {
    register: vi.fn(),
    unregister: vi.fn(),
  },
  Notification: vi.fn().mockImplementation(() => ({ show: vi.fn() })),
}))

describe('global hotkey registration', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('registers Ctrl+Shift+N and returns true when successful', async () => {
    const { globalShortcut } = await import('electron')
    vi.mocked(globalShortcut.register).mockReturnValue(true)
    const { registerGlobalHotkey } = await import('@main/hotkey')
    const result = registerGlobalHotkey(vi.fn())
    expect(result).toBe(true)
    expect(globalShortcut.register).toHaveBeenCalledWith('Ctrl+Shift+N', expect.any(Function))
  })

  it('sends hotkey:registrationFailed IPC event when registration fails', async () => {
    const { globalShortcut } = await import('electron')
    vi.mocked(globalShortcut.register).mockReturnValue(false)
    const mockSend = vi.fn()
    const { registerGlobalHotkey } = await import('@main/hotkey')
    registerGlobalHotkey(mockSend)
    expect(mockSend).toHaveBeenCalledWith('hotkey:registrationFailed', 'Ctrl+Shift+N')
  })
})

describe('reregisterGlobalHotkey', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('unregisters the old accelerator before registering the new one', async () => {
    const { globalShortcut } = await import('electron')
    vi.mocked(globalShortcut.register).mockReturnValue(true)
    const { registerGlobalHotkey, reregisterGlobalHotkey } = await import('@main/hotkey')
    // First register the default hotkey to set currentHotkey
    registerGlobalHotkey(vi.fn())
    vi.mocked(globalShortcut.unregister).mockClear()
    vi.mocked(globalShortcut.register).mockClear()
    vi.mocked(globalShortcut.register).mockReturnValue(true)
    reregisterGlobalHotkey('Ctrl+Alt+N', vi.fn())
    expect(globalShortcut.unregister).toHaveBeenCalledWith('Ctrl+Shift+N')
  })

  it('registers the new accelerator string successfully', async () => {
    const { globalShortcut } = await import('electron')
    vi.mocked(globalShortcut.register).mockReturnValue(true)
    const { registerGlobalHotkey, reregisterGlobalHotkey, getCurrentHotkey } = await import('@main/hotkey')
    registerGlobalHotkey(vi.fn())
    vi.mocked(globalShortcut.register).mockClear()
    vi.mocked(globalShortcut.register).mockReturnValue(true)
    const result = reregisterGlobalHotkey('Ctrl+Alt+N', vi.fn())
    expect(result).toBe(true)
    expect(globalShortcut.register).toHaveBeenCalledWith('Ctrl+Alt+N', expect.any(Function))
    expect(getCurrentHotkey()).toBe('Ctrl+Alt+N')
  })

  it('restores the old hotkey and fires hotkey:registrationFailed if new registration fails', async () => {
    const { globalShortcut } = await import('electron')
    // First call (register old) succeeds, second call (register new) fails, third call (restore old) succeeds
    vi.mocked(globalShortcut.register)
      .mockReturnValueOnce(true)  // initial registerGlobalHotkey
      .mockReturnValueOnce(false) // reregister new fails
      .mockReturnValueOnce(true)  // restore old succeeds
    const mockSend = vi.fn()
    const { registerGlobalHotkey, reregisterGlobalHotkey, getCurrentHotkey } = await import('@main/hotkey')
    registerGlobalHotkey(vi.fn())
    const result = reregisterGlobalHotkey('Ctrl+Alt+N', mockSend)
    expect(result).toBe(false)
    expect(mockSend).toHaveBeenCalledWith('hotkey:registrationFailed', 'Ctrl+Alt+N')
    // Old hotkey should be restored
    expect(getCurrentHotkey()).toBe('Ctrl+Shift+N')
  })

  it('persists the new accelerator to settingsStore on success', async () => {
    const { globalShortcut } = await import('electron')
    vi.mocked(globalShortcut.register).mockReturnValue(true)
    const { registerGlobalHotkey, reregisterGlobalHotkey, getCurrentHotkey } = await import('@main/hotkey')
    registerGlobalHotkey(vi.fn())
    reregisterGlobalHotkey('Ctrl+Shift+A', vi.fn())
    expect(getCurrentHotkey()).toBe('Ctrl+Shift+A')
  })
})
