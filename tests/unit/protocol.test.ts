import { describe, it, expect, vi } from 'vitest'

describe('vault:// protocol', () => {
  it('resolves vault://image.png to vault/.assets/image.png absolute path', async () => {
    const { handleVaultProtocol, setVaultPath } = await import('@main/protocol')
    const { net, protocol } = await import('electron')
    setVaultPath('/my/vault')
    handleVaultProtocol()
    // Extract the handler that was registered
    const registeredHandler = vi.mocked(protocol.handle).mock.calls.find(
      ([scheme]) => scheme === 'vault'
    )?.[1]
    expect(registeredHandler).toBeDefined()
    const mockRequest = { url: 'vault://.assets/img.png' }
    await registeredHandler!(mockRequest as Request)
    expect(net.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/my/vault')
    )
  })
})

describe('.assets/ path resolution', () => {
  it.todo('resolves vault://.assets/<note-id>/image.png to absolute path inside vault')
  it.todo('returns 404 when the vault is not configured')
  it.todo('returns 400 for path traversal attempts (../)')
})
