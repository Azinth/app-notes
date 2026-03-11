import React, { type ReactElement, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNoteStore } from '../store/noteStore'
import { usePrompt } from '../contexts/PromptContext'

interface SidebarProps {
  onOpenSettings?: () => void
  onClose?: () => void
}

export function Sidebar({ onOpenSettings, onClose }: SidebarProps): ReactElement {
  const { t } = useTranslation()
  const notes = useNoteStore((state) => state.notes)
  const selectedNoteId = useNoteStore((state) => state.selectedNoteId)
  const selectNote = useNoteStore((state) => state.selectNote)
  const createNote = useNoteStore((state) => state.createNote)
  const togglePinNote = useNoteStore((state) => state.togglePinNote)
  const prompt = usePrompt()

  const activeFolder = useNoteStore((state) => state.activeFolder)
  const activeTag = useNoteStore((state) => state.activeTag)
  const searchQuery = useNoteStore((state) => state.searchQuery)
  const isTrashMode = useNoteStore((state) => state.isTrashMode)

  const folderAggregates = useNoteStore((state) => state.folderAggregates)
  const tagAggregates = useNoteStore((state) => state.tagAggregates)

  const setFilter = useNoteStore((state) => state.setFilter)
  const loadAggregates = useNoteStore((state) => state.loadAggregates)

  const [localSearch, setLocalSearch] = useState(searchQuery)

  useEffect(() => {
    void loadAggregates()
  }, [notes, loadAggregates])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery !== localSearch) {
        setFilter({ searchQuery: localSearch })
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [localSearch, searchQuery, setFilter])

  const folderButtonStyle = (isActive: boolean): React.CSSProperties => ({
    width: '100%',
    textAlign: 'left',
    padding: '6px 12px',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    transition: 'background 0.2s',
    background: isActive ? 'rgba(19, 127, 236, 0.2)' : 'transparent',
    color: isActive ? 'var(--primary-color)' : 'var(--sidebar-text-muted)',
  })

  return (
    <aside
      style={{
        width: 320,
        borderRight: '1px solid var(--sidebar-border, rgba(255,255,255,0.05))',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--sidebar-bg, #1a242f)',
        color: 'var(--sidebar-text, #f1f5f9)',
        height: '100%',
      }}
    >
      {/* Search and Close */}
      <div style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <span
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              fontSize: 14,
              color: 'var(--sidebar-text-muted)',
              pointerEvents: 'none',
            }}
          >
            &#x26B2;
          </span>
          <input
            id="sidebar-search-input"
            type="search"
            placeholder={t('sidebar.search')}
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px 8px 32px',
              boxSizing: 'border-box',
              borderRadius: 8,
              border: 'none',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              color: 'var(--sidebar-text)',
              fontSize: 14,
              outline: 'none',
            }}
          />
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title={t('sidebar.collapse', 'Recolher')}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 8,
              color: 'var(--sidebar-text-muted)',
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
          >
            ◀
          </button>
        )}
      </div>

      {/* Scrollable content */}
      <div className="sidebar-scroll" style={{ flex: 1, overflowY: 'auto', padding: '0 8px' }}>
        {/* Folders Section */}
        <div style={{ marginBottom: 24 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '4px 8px',
              marginBottom: 4,
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--sidebar-text-muted)',
              }}
            >
              {t('sidebar.folders')}
            </span>
            <button
              type="button"
              onClick={async () => {
                const name = await prompt(t('sidebar.newFolderPrompt', 'New Folder Name:'))
                if (name) void createNote('', name)
              }}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.15)',
                borderRadius: 4,
                cursor: 'pointer',
                color: 'var(--sidebar-text-muted)',
                fontSize: 14,
                padding: '0 6px',
                lineHeight: '20px',
                transition: 'color 0.2s',
              }}
            >
              +
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* All Notes */}
            <button
              type="button"
              onClick={() => setFilter({ activeFolder: undefined, activeTag: undefined, isTrashMode: false })}
              style={folderButtonStyle(!activeFolder && !activeTag && !isTrashMode)}
            >
              <span style={{ fontSize: 18 }}>&#128194;</span>
              <span>{t('sidebar.allNotes')}</span>
            </button>
            {/* Unfiled */}
            <button
              type="button"
              onClick={() => setFilter({ activeFolder: '', activeTag: undefined, isTrashMode: false })}
              style={folderButtonStyle(activeFolder === '' && !isTrashMode)}
            >
              <span style={{ fontSize: 18 }}>&#128193;</span>
              <span>{t('sidebar.unfiled')}</span>
            </button>
            {/* User Folders */}
            {folderAggregates
              .filter((f) => f.folder !== '')
              .map((f) => (
                <div key={f.folder} style={{ display: 'flex', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setFilter({ activeFolder: f.folder, activeTag: undefined, isTrashMode: false })}
                    style={folderButtonStyle(activeFolder === f.folder && !isTrashMode)}
                  >
                    <span style={{ fontSize: 18 }}>&#128194;</span>
                    <span style={{ flex: 1 }}>{f.folder}</span>
                    <span style={{ fontSize: 10, opacity: 0.6 }}>{f.count}</span>
                  </button>
                  <button
                    type="button"
                    title="Rename"
                    onClick={async () => {
                      const newName = await prompt(t('sidebar.renameFolderPrompt', 'Rename to:'), f.folder)
                      if (newName && newName !== f.folder)
                        void useNoteStore.getState().renameFolder(f.folder, newName)
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      opacity: 0.5,
                      fontSize: 10,
                      padding: '0 4px',
                      color: 'inherit',
                    }}
                  >
                    &#9998;
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => {
                      if (
                        window.confirm(
                          t('sidebar.deleteFolderConfirm', 'Are you sure you want to delete this folder?')
                        )
                      )
                        void useNoteStore.getState().deleteFolder(f.folder)
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      opacity: 0.5,
                      fontSize: 10,
                      padding: '0 4px',
                      color: 'inherit',
                    }}
                  >
                    &#10007;
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* Recent Notes Section */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ padding: '4px 8px', marginBottom: 8 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--sidebar-text-muted)',
              }}
            >
              {t('sidebar.recent', 'Recentes')}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {notes.length === 0 ? (
              <div style={{ padding: 16, color: 'var(--sidebar-text-muted)', textAlign: 'center' }}>
                {searchQuery ? (
                  <>
                    <div style={{ marginBottom: 8 }}>{t('sidebar.noNotes')}</div>
                    <button
                      type="button"
                      onClick={() => {
                        void createNote(searchQuery)
                        setFilter({ searchQuery: '' })
                        setLocalSearch('')
                      }}
                      style={{
                        background: 'var(--primary-color)',
                        color: '#fff',
                        border: 'none',
                        padding: '8px 12px',
                        borderRadius: 4,
                        cursor: 'pointer',
                      }}
                    >
                      {t('sidebar.createFromQuery', { query: searchQuery })}
                    </button>
                  </>
                ) : (
                  t('sidebar.noNotes')
                )}
              </div>
            ) : (
              notes.map((note: any) => {
                const isSelected = selectedNoteId === note.id
                const titleText = note.title || t('editor.untitled')
                const titleNode = searchQuery ? (
                  <Highlight text={titleText} query={searchQuery} />
                ) : (
                  titleText
                )
                let rawSnippet = note.contentPreview || ''
                if (rawSnippet.startsWith(titleText)) {
                  rawSnippet = rawSnippet.slice(titleText.length)
                }
                rawSnippet = rawSnippet.replace(/^[\s#*-]+/, '').trim()
                
                const snippetNode =
                  searchQuery && rawSnippet ? (
                    <Highlight text={rawSnippet} query={searchQuery} />
                  ) : (
                    rawSnippet
                  )

                return (
                  <div
                    key={note.id}
                    className="sidebar-note"
                    role="button"
                    tabIndex={0}
                    onClick={() => selectNote(note.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') selectNote(note.id)
                    }}
                    style={{
                      cursor: 'pointer',
                      borderRadius: 8,
                      padding: 12,
                      background: isSelected ? 'rgba(255,255,255,0.05)' : 'transparent',
                      borderLeft: isSelected
                        ? '2px solid var(--primary-color)'
                        : '2px solid transparent',
                      transition: 'background 0.2s',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 4,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: isSelected ? '#f1f5f9' : '#cbd5e1',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6
                        }}
                      >
                        {note.isPinned && <span style={{ fontSize: 12, opacity: 0.8 }} title={t('sidebar.pinned', 'Fixado')}>&#128204;</span>}
                        {titleNode}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            fontSize: 10,
                            color: 'var(--sidebar-text-muted)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {formatRelativeDate(note.updated)}
                        </span>
                        {!isTrashMode && (
                          <div className="sidebar-note-actions" style={{ display: 'flex', gap: 4 }}>
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation()
                                void togglePinNote(note.id, !note.isPinned)
                              }}
                              onKeyDown={() => {}}
                              style={{ opacity: 0.7, fontSize: 12, cursor: 'pointer', filter: note.isPinned ? 'brightness(1.5)' : 'none' }}
                              title={note.isPinned ? t('sidebar.unpin', 'Desafixar') : t('sidebar.pin', 'Fixar')}
                            >
                              &#128204;
                            </span>
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={async (e) => {
                                e.stopPropagation()
                                const foldersList = folderAggregates.map((f) => f.folder).filter(Boolean)
                                const targetFolder = await prompt(
                                  t('sidebar.moveFolderPrompt', 'Move to folder:'),
                                  note.folder,
                                  foldersList
                                )
                                if (targetFolder !== null) {
                                  void window.api.notes
                                    .update(note.id, { folder: targetFolder })
                                    .then(() =>
                                      useNoteStore
                                        .getState()
                                        .loadNotes()
                                        .then(() => useNoteStore.getState().loadAggregates())
                                    )
                                }
                              }}
                              onKeyDown={() => {}}
                              style={{ opacity: 0.7, fontSize: 12, cursor: 'pointer' }}
                              title="Move to Folder"
                            >
                              &#10150;
                            </span>
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation()
                                void useNoteStore.getState().trashNote(note.id)
                              }}
                              onKeyDown={() => {}}
                              style={{ opacity: 0.7, fontSize: 12, cursor: 'pointer' }}
                              title="Move to Trash"
                            >
                              &#10007;
                            </span>
                          </div>
                        )}
                        {isTrashMode && (
                          <div className="sidebar-note-actions" style={{ display: 'flex', gap: 4 }}>
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation()
                                void useNoteStore.getState().restoreNote(note.id)
                              }}
                              onKeyDown={() => {}}
                              style={{ opacity: 0.7, fontSize: 12, cursor: 'pointer' }}
                              title="Restore"
                            >
                              &#10548;
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    {rawSnippet && (
                      <p
                        style={{
                          fontSize: 12,
                          color: 'var(--sidebar-text-muted)',
                          margin: 0,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {snippetNode}
                      </p>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Tags Section */}
        <div style={{ paddingBottom: 32 }}>
          <div style={{ padding: '4px 8px', marginBottom: 8 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--sidebar-text-muted)',
              }}
            >
              {t('sidebar.tags')}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '0 8px' }}>
            {tagAggregates.map((tData) => (
              <span
                key={tData.tag}
                role="button"
                tabIndex={0}
                onClick={() =>
                  setFilter({ activeTag: tData.tag, activeFolder: undefined, isTrashMode: false })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ')
                    setFilter({ activeTag: tData.tag, activeFolder: undefined, isTrashMode: false })
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  borderRadius: 9999,
                  background:
                    activeTag === tData.tag ? 'var(--primary-color)' : 'rgba(30, 41, 59, 0.8)',
                  padding: '2px 8px',
                  fontSize: 10,
                  fontWeight: 500,
                  color: activeTag === tData.tag ? '#fff' : 'var(--sidebar-text-muted)',
                  cursor: 'pointer',
                  transition: 'color 0.2s',
                }}
              >
                #{tData.tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Trash */}
      <div
        style={{
          padding: '8px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <button
          type="button"
          onClick={() => setFilter({ isTrashMode: true })}
          style={{
            background: isTrashMode ? 'rgba(217, 48, 37, 0.1)' : 'transparent',
            border: 'none',
            cursor: 'pointer',
            borderRadius: 8,
            padding: '6px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            color: 'var(--danger-color, #d93025)',
            fontSize: 14,
          }}
        >
          <span style={{ fontSize: 18 }}>&#128465;</span>
          {t('sidebar.trash')}
        </button>
        {isTrashMode && (
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  t('sidebar.emptyTrashConfirm', 'Permanently delete all items in trash?')
                )
              )
                void useNoteStore.getState().emptyTrash()
            }}
            style={{
              padding: '4px 8px',
              fontSize: 11,
              cursor: 'pointer',
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.2)',
              color: 'var(--sidebar-text-muted)',
              borderRadius: 4,
            }}
          >
            {t('sidebar.emptyTrashAction', 'Empty')}
          </button>
        )}
      </div>

      {/* User Footer */}
      <div
        style={{
          borderTop: '1px solid var(--sidebar-border, rgba(255,255,255,0.05))',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          background: 'rgba(0,0,0,0.1)',
        }}
      >
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: '#e2e8f0', margin: 0 }}>AnotaAqui</p>
          <p style={{ fontSize: 10, color: 'var(--sidebar-text-muted)', margin: 0 }}>
            {t('sidebar.version', 'Versão 1.0.0')}
          </p>
        </div>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--sidebar-text-muted)',
              fontSize: 18,
              padding: 4,
              transition: 'color 0.2s',
            }}
          >
            &#9881;
          </button>
        )}
      </div>
    </aside>
  )
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <span>{text}</span>

  const parts = text.split(new RegExp(`(${query})`, 'gi'))
  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark
            key={i}
            style={{ backgroundColor: 'var(--highlight-bg, #fce8b2)', color: 'inherit' }}
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  )
}

function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString)
  if (isNaN(date.getTime())) return ''
  const diffInSeconds = Math.floor((new Date().getTime() - date.getTime()) / 1000)

  let rtf: Intl.RelativeTimeFormat
  try {
    rtf = new Intl.RelativeTimeFormat(navigator.language, { numeric: 'auto' })
  } catch {
    rtf = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })
  }

  const minutes = Math.floor(diffInSeconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  const months = Math.floor(days / 30)
  const years = Math.floor(days / 365)

  if (years > 0) return rtf.format(-years, 'year')
  if (months > 0) return rtf.format(-months, 'month')
  if (days > 0) return rtf.format(-days, 'day')
  if (hours > 0) return rtf.format(-hours, 'hour')
  if (minutes > 0) return rtf.format(-minutes, 'minute')

  return rtf.format(Math.min(0, -diffInSeconds), 'second')
}
