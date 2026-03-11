import { useEffect, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { AppShell } from './components/AppShell'
import { ConflictDialog } from './components/ConflictDialog'
import { SettingsModal } from './components/SettingsModal'
import { useNoteStore } from './store/noteStore'
import { PromptProvider } from './contexts/PromptContext'

export function App(): ReactElement {
  const { t } = useTranslation()
  const [vaultReady, setVaultReady] = useState(false)
  const [bakRecoveryCount, setBakRecoveryCount] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [conflictState, setConflictState] = useState<{
    filePath: string
    myVersion: string
    theirVersion: string
  } | null>(null)

  useEffect(() => {
    void window.api.vault.getPath().then((path: string | null) => {
      if (path) {
        setVaultReady(true)
      }
    })
  }, [])

  useEffect(() => {
    const unsubConflict = window.api.on('note:externalChange', (filePath: string) => {
      // Async so we can fetch their note, though we can't await directly in the event handler wrapper neatly without a minor arrow func:
      void (async () => {
        const noteId = useNoteStore.getState().selectedNoteId
        if (!noteId || !filePath.includes(noteId)) return
        // Do not show conflict if one is already pending
        setConflictState((prev) => {
          if (prev) return prev
          return null // We will set it later outside this sync update
        })
        const currentConflictState = await new Promise((resolve) => setConflictState((prev) => { resolve(prev); return prev }))
        if (currentConflictState) return

        const myVersion = useNoteStore.getState().currentBody ?? ''
        const theirNote = await window.api.notes.get(noteId)
        const theirVersion = (theirNote as any)?.body ?? ''

        // Skip dialog if content is identical (own-write that slipped past suppression)
        if (myVersion === theirVersion) return

        setConflictState({ filePath, myVersion, theirVersion })
      })()
    })

    const unsubBak = window.api.on('vault:bakRecovery', (list: { id: string; bakPath: string }[]) => {
      setBakRecoveryCount(list.length)
    })

    const unsubHotkeyFailed = window.api.on('hotkey:registrationFailed', () => {
      setSettingsOpen(true)
    })

    return () => {
      unsubConflict()
      unsubBak()
      unsubHotkeyFailed()
    }
  }, [])

  if (!vaultReady) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            alignItems: 'center',
          }}
        >
          <p>{t('vault.notConfigured')}</p>
          <button
            type="button"
            onClick={() => {
              void window.api.vault.selectPath().then((path: string | null) => {
                if (path) {
                  setVaultReady(true)
                }
              })
            }}
          >
            {t('vault.selectButton')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <PromptProvider>
      {bakRecoveryCount > 0 ? (
        <div style={{ background: '#fff3cd', padding: '8px 16px', display: 'flex', justifyContent: 'space-between', color: '#856404' }}>
          <span>{t('vault.bakRecovery.message', { count: bakRecoveryCount })}</span>
          <button type="button" onClick={() => setBakRecoveryCount(0)} style={{ background: 'transparent', border: 'none', color: '#856404', fontWeight: 'bold', cursor: 'pointer' }}>
            {t('vault.bakRecovery.confirm')}
          </button>
        </div>
      ) : null}
      <AppShell openSettings={() => setSettingsOpen(true)} />
      {settingsOpen ? (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          initialSection={undefined}
        />
      ) : null}
      {conflictState ? (
        <ConflictDialog
          myVersion={conflictState.myVersion}
          theirVersion={conflictState.theirVersion}
          onKeepMine={() => setConflictState(null)}
          onLoadTheirs={async () => {
            const noteId = useNoteStore.getState().selectedNoteId
            if (noteId) await useNoteStore.getState().loadNote(noteId)
            setConflictState(null)
          }}
          onClose={() => setConflictState(null)}
        />
      ) : null}
    </PromptProvider>
  )
}

export default App
