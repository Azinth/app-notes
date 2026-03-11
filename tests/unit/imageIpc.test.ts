import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ipcMain } from 'electron'

// Mock the imageService so the IPC test is pure logic (no filesystem/sharp)
vi.mock('@main/images/imageService', () => ({
  saveImageToVault: vi.fn(),
}))

// Mock vaultStore so getVaultPath returns a predictable path
vi.mock('@main/vaultStore', () => ({
  getVaultPath: vi.fn(() => '/mock/vault'),
  getDefaultVaultPath: vi.fn(() => '/mock/default-vault'),
  setVaultPath: vi.fn(),
}))

// IPC handler registered in src/main/ipc.ts — tested via mock
describe('images:save IPC handler', () => {
  let registeredHandlers: Map<string, Function>
  let mockWebContentsSend: ReturnType<typeof vi.fn>
  let mockGetMainWindow: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    vi.resetModules()
    registeredHandlers = new Map()

    mockWebContentsSend = vi.fn()
    mockGetMainWindow = vi.fn(() => ({
      webContents: { send: mockWebContentsSend },
    }))

    // Capture handlers as registerIpcHandlers calls ipcMain.handle
    vi.mocked(ipcMain.handle).mockImplementation((channel: string, handler: Function) => {
      registeredHandlers.set(channel, handler)
    })
    vi.mocked(ipcMain.removeHandler).mockImplementation(() => {})

    // Re-import after vi.resetModules so mocks are fresh
    const { registerIpcHandlers } = await import('@main/ipc')
    registerIpcHandlers({
      getMainWindow: mockGetMainWindow,
      getRepository: vi.fn() as any,
      getIndex: vi.fn() as any,
      onVaultPathSelected: vi.fn(),
    })
  })

  it('calls imageService.saveImageToVault with correct vaultPath, noteId, mimeType, data', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    vi.mocked(saveImageToVault).mockResolvedValue({
      vaultUri: 'vault://.assets/note-1/abc.png',
      wasResized: false,
    })

    const handler = registeredHandlers.get('images:save')!
    const payload = { noteId: 'note-1', mimeType: 'image/png', data: [1, 2, 3] }
    await handler({} as any, payload)

    expect(saveImageToVault).toHaveBeenCalledWith('/mock/vault', 'note-1', 'image/png', [1, 2, 3])
  })

  it('returns the vault:// URI from imageService', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    vi.mocked(saveImageToVault).mockResolvedValue({
      vaultUri: 'vault://.assets/note-2/xyz.jpg',
      wasResized: false,
    })

    const handler = registeredHandlers.get('images:save')!
    const payload = { noteId: 'note-2', mimeType: 'image/jpeg', data: [4, 5, 6] }
    const result = await handler({} as any, payload)

    expect(result).toBe('vault://.assets/note-2/xyz.jpg')
  })

  it('sends images:resized push event to renderer when wasResized is true', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    vi.mocked(saveImageToVault).mockResolvedValue({
      vaultUri: 'vault://.assets/note-3/big.png',
      wasResized: true,
    })

    const handler = registeredHandlers.get('images:save')!
    const payload = { noteId: 'note-3', mimeType: 'image/png', data: [7, 8, 9] }
    await handler({} as any, payload)

    expect(mockWebContentsSend).toHaveBeenCalledWith('images:resized')
  })

  it('rejects with an error message when imageService throws', async () => {
    const { saveImageToVault } = await import('@main/images/imageService')
    vi.mocked(saveImageToVault).mockRejectedValue(new Error('Image too large: 11MB exceeds 10MB limit'))

    const handler = registeredHandlers.get('images:save')!
    const payload = { noteId: 'note-4', mimeType: 'image/png', data: [] }

    await expect(handler({} as any, payload)).rejects.toThrow('10MB limit')
  })
})
