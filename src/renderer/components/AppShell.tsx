import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Editor } from './Editor'
import { Sidebar } from './Sidebar'
import { useNoteStore } from '../store/noteStore'

interface AppShellProps {
  openSettings: () => void
}

export function AppShell({ openSettings }: AppShellProps): ReactElement {
  const { t } = useTranslation()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const createNote = useNoteStore((state) => state.createNote)
  const loadNotes = useNoteStore((state) => state.loadNotes)

  useEffect(() => {
    void loadNotes()
  }, [loadNotes])

  useEffect(() => {
    void window.api.theme.get().then((theme: string) => {
      document.documentElement.setAttribute('data-theme', theme)
    })

    return window.api.on('theme:changed', (theme: string) => {
      document.documentElement.setAttribute('data-theme', theme)
    })
  }, [])

  useEffect(() => {
    return window.api.on('hotkey:newNote', () => {
      void createNote()
    })
  }, [createNote])

  useEffect(() => {
    rootRef.current?.focus()
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey) {
        return
      }

      if (!event.shiftKey && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        void createNote()
      }

      if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        document.getElementById('sidebar-search-input')?.focus()
      }

      if (event.key === ',') {
        event.preventDefault()
        openSettings()
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault()
        useNoteStore.getState().navigateNote(1)
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault()
        useNoteStore.getState().navigateNote(-1)
      }

      if (event.key === '\\') {
        event.preventDefault()
        setSidebarOpen((value) => !value)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [createNote, openSettings])

  const handleShellKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey && event.key === '\\') {
      event.preventDefault()
      setSidebarOpen((value) => !value)
    }
  }

  return (
    <div
      ref={rootRef}
      onKeyDown={handleShellKeyDown}
      tabIndex={-1}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        outline: 'none',
        backgroundColor: 'var(--app-bg, #ffffff)',
      }}
    >
      {/* Windows Title Bar Placeholder */}
      <header
        style={{
          display: 'flex',
          height: '40px',
          width: '100%',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--sidebar-bg, #1a242f)',
          padding: '0 16px',
          userSelect: 'none',
          borderBottom: '1px solid var(--sidebar-border, rgba(255,255,255,0.05))',
          WebkitAppRegion: 'drag',
        } as React.CSSProperties}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: 'var(--primary-color)', fontSize: '18px' }}>✎</span>
          <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '0.025em', color: '#cbd5e1' }}>
            AnotaAqui - Notas Locais
          </span>
        </div>
      </header>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
        {sidebarOpen ? (
          <Sidebar onOpenSettings={openSettings} onClose={() => setSidebarOpen(false)} />
        ) : null}
        
        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            title={t('sidebar.toggle', 'Expandir menu lateral')}
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              zIndex: 10,
              background: 'var(--app-bg)',
              border: '1px solid var(--border-color)',
              boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
              borderRadius: '4px',
              padding: '4px',
              cursor: 'pointer',
            }}
          >
            ▶
          </button>
        )}
        <Editor />
      </div>
    </div>
  )
}
