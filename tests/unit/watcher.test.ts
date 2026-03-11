import { describe, it, expect, vi } from 'vitest'

describe('chokidar watcher', () => {
  it('suppresses change events for files written by recordOwnWrite within 1 second', () => {
    const { recordOwnWrite, isOwnWrite } = require('@main/watcher')
    recordOwnWrite('/vault/abc.md')
    expect(isOwnWrite('/vault/abc.md')).toBe(true)
  })

  it('does not suppress change events after 1 second', async () => {
    const { recordOwnWrite, isOwnWrite } = require('@main/watcher')
    vi.useFakeTimers()
    recordOwnWrite('/vault/def.md')
    vi.advanceTimersByTime(1001)
    expect(isOwnWrite('/vault/def.md')).toBe(false)
    vi.useRealTimers()
  })
})
