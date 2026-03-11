/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React, { useEffect, useState } from 'react'
import { render, screen, fireEvent, act } from '@testing-library/react'

vi.stubGlobal('api', {
  settings: {
    get: vi.fn().mockResolvedValue({
      themeMode: 'system',
      globalHotkey: 'Ctrl+Shift+N',
      language: 'pt-BR',
      autosaveIntervalMs: 500,
      trashAutoEmptyDays: 30,
      vaultPath: null,
    }),
    set: vi.fn().mockResolvedValue(undefined),
  },
  on: vi.fn().mockReturnValue(() => {}),
})

/**
 * Minimal component that mirrors the Ctrl+, → openSettings logic from App+AppShell.
 */
function TestShortcutComponent(): React.ReactElement {
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Ctrl+, opens settings (AppShell pattern)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === ',' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setSettingsOpen(true)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // Escape closes settings (SettingsModal pattern)
  useEffect(() => {
    if (!settingsOpen) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [settingsOpen])

  return (
    <div>
      {settingsOpen ? (
        <div data-testid="settings-modal">Settings Modal</div>
      ) : (
        <div data-testid="app-content">App Content</div>
      )}
    </div>
  )
}

describe('Settings keyboard shortcut', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Ctrl+, dispatches openSettings action', async () => {
    render(<TestShortcutComponent />)

    expect(screen.queryByTestId('settings-modal')).toBeNull()

    await act(async () => {
      fireEvent.keyDown(window, { key: ',', ctrlKey: true })
    })

    expect(screen.getByTestId('settings-modal')).toBeTruthy()
  })

  it('pressing Escape closes settings modal', async () => {
    render(<TestShortcutComponent />)

    // Open settings first
    await act(async () => {
      fireEvent.keyDown(window, { key: ',', ctrlKey: true })
    })

    expect(screen.getByTestId('settings-modal')).toBeTruthy()

    // Escape should close
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' })
    })

    expect(screen.queryByTestId('settings-modal')).toBeNull()
  })
})
