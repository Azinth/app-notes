import React, { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import type { Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'
import { useTranslation } from 'react-i18next'
import { useNoteStore } from '../store/noteStore'
import styles from './Toolbar.module.css'

interface ToolbarProps {
  editor: Editor | null
  onInsertImagePlaceholder?: () => void
}

// SVG icons for overflow dropdown items (reused from inline buttons)
const icons = {
  bulletList: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="2" cy="4" r="1.5" />
      <rect x="5" y="3" width="8" height="2" />
      <circle cx="2" cy="10" r="1.5" />
      <rect x="5" y="9" width="8" height="2" />
    </svg>
  ),
  orderedList: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <text x="1" y="6" fontSize="6" fontFamily="sans-serif">1.</text>
      <rect x="5" y="3" width="8" height="2" />
      <text x="1" y="12" fontSize="6" fontFamily="sans-serif">2.</text>
      <rect x="5" y="9" width="8" height="2" />
    </svg>
  ),
  taskList: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1" y="2" width="5" height="5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <polyline points="2,4.5 3.5,6 5.5,3.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="8" y="4" width="5" height="1.5" />
      <rect x="1" y="9" width="5" height="5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8" y="11" width="5" height="1.5" />
    </svg>
  ),
  link: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M5.5 8.5a3 3 0 0 0 4.243 0l2-2a3 3 0 0 0-4.243-4.243l-1 1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8.5 5.5a3 3 0 0 0-4.243 0l-2 2a3 3 0 0 0 4.243 4.243l1-1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  image: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1" y="2" width="12" height="10" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="4.5" cy="5.5" r="1" />
      <polyline points="1,10 4,7 7,9 10,6 13,9" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  ),
  horizontalRule: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="2" y="6" width="10" height="2" rx="1" />
    </svg>
  ),
  codeBlock: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1" y="2" width="12" height="10" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text x="3" y="11" fontSize="7" fontFamily="monospace">{'{ }'}</text>
    </svg>
  ),
  blockquote: (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1" y="2" width="2" height="10" />
      <rect x="5" y="2" width="8" height="2" />
      <rect x="5" y="6" width="6" height="2" />
      <rect x="5" y="10" width="7" height="2" />
    </svg>
  ),
}

const OVERFLOW_ENTER = 600
const OVERFLOW_EXIT = 620

export function Toolbar({ editor, onInsertImagePlaceholder }: ToolbarProps): ReactElement | null {
  const { t } = useTranslation()
  const createNote = useNoteStore((state) => state.createNote)
  const isSaving = useNoteStore((state) => state.isSaving)
  const lastSavedAt = useNoteStore((state) => state.lastSavedAt)
  const saveNote = useNoteStore((state) => state.saveNote)
  const selectedNoteId = useNoteStore((state) => state.selectedNoteId)

  const toolbarRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [overflowMode, setOverflowMode] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)

  // ResizeObserver with hysteresis
  useEffect(() => {
    const el = toolbarRef.current
    if (!el) return

    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      setOverflowMode((prev) => {
        if (!prev && width < OVERFLOW_ENTER) return true
        if (prev && width > OVERFLOW_EXIT) return false
        return prev
      })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return
    function handleMouseDown(e: MouseEvent): void {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        triggerRef.current && !triggerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [dropdownOpen])

  // Close dropdown on Escape
  useEffect(() => {
    if (!dropdownOpen) return
    function handleKeyDown(e: KeyboardEvent): void {
      if (e.key === 'Escape') {
        setDropdownOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [dropdownOpen])

  // Focus first item when dropdown opens
  useEffect(() => {
    if (dropdownOpen && dropdownRef.current) {
      const firstItem = dropdownRef.current.querySelector<HTMLButtonElement>('[role="menuitem"]')
      firstItem?.focus()
    }
  }, [dropdownOpen])

  // Arrow key navigation within dropdown
  const handleDropdownKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = dropdownRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
    if (!items || items.length === 0) return
    const current = document.activeElement as HTMLElement
    const idx = Array.from(items).indexOf(current as HTMLButtonElement)
    let next: number
    if (e.key === 'ArrowDown') {
      next = idx < items.length - 1 ? idx + 1 : 0
    } else {
      next = idx > 0 ? idx - 1 : items.length - 1
    }
    items[next].focus()
  }, [])

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      if (!ctx.editor) {
        return {
          isBold: false,
          isItalic: false,
          isStrike: false,
          isCode: false,
          isH1: false,
          isH2: false,
          isH3: false,
          isBulletList: false,
          isOrderedList: false,
          isTaskList: false,
          isCodeBlock: false,
          isBlockquote: false,
        }
      }
      return {
        isBold: ctx.editor.isActive('bold'),
        isItalic: ctx.editor.isActive('italic'),
        isStrike: ctx.editor.isActive('strike'),
        isCode: ctx.editor.isActive('code'),
        isH1: ctx.editor.isActive('heading', { level: 1 }),
        isH2: ctx.editor.isActive('heading', { level: 2 }),
        isH3: ctx.editor.isActive('heading', { level: 3 }),
        isBulletList: ctx.editor.isActive('bulletList'),
        isOrderedList: ctx.editor.isActive('orderedList'),
        isTaskList: ctx.editor.isActive('taskList'),
        isCodeBlock: ctx.editor.isActive('codeBlock'),
        isBlockquote: ctx.editor.isActive('blockquote'),
      }
    },
  })

  if (!editor) {
    return (
      <div ref={toolbarRef} className={styles.toolbar} role="toolbar" aria-label={t('editor.toolbar.heading')}>
        <div className={styles.toolbarLeft} />
        <div className={styles.toolbarRight}>
          <button
            type="button"
            className={styles.newNoteButton}
            onClick={() => void createNote()}
          >
            {t('sidebar.newNote')}
          </button>
        </div>
      </div>
    )
  }

  const {
    isBold,
    isItalic,
    isStrike,
    isCode,
    isH1,
    isH2,
    isH3,
    isBulletList,
    isOrderedList,
    isTaskList,
    isCodeBlock,
    isBlockquote,
  } = editorState ?? {
    isBold: false,
    isItalic: false,
    isStrike: false,
    isCode: false,
    isH1: false,
    isH2: false,
    isH3: false,
    isBulletList: false,
    isOrderedList: false,
    isTaskList: false,
    isCodeBlock: false,
    isBlockquote: false,
  }

  const currentHeading = isH1 ? '1' : isH2 ? '2' : isH3 ? '3' : '0'

  function handleHeadingChange(e: React.ChangeEvent<HTMLSelectElement>): void {
    const level = parseInt(e.target.value, 10)
    if (level === 0) {
      editor.chain().focus().setParagraph().run()
    } else {
      editor
        .chain()
        .focus()
        .toggleHeading({ level: level as 1 | 2 | 3 })
        .run()
    }
  }

  function closeAndRun(action: () => void): void {
    action()
    setDropdownOpen(false)
  }

  // Overflow dropdown items definition
  const overflowItems: Array<{
    key: string
    label: string
    icon: React.ReactNode
    active?: boolean
    action: () => void
    dividerBefore?: boolean
  }> = [
    {
      key: 'bulletList',
      label: t('editor.toolbar.bulletList'),
      icon: icons.bulletList,
      active: isBulletList,
      action: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      key: 'orderedList',
      label: t('editor.toolbar.numberedList'),
      icon: icons.orderedList,
      active: isOrderedList,
      action: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      key: 'taskList',
      label: t('editor.toolbar.taskList'),
      icon: icons.taskList,
      active: isTaskList,
      action: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      key: 'link',
      label: t('editor.toolbar.link'),
      icon: icons.link,
      action: () => {
        const url = window.prompt(t('editor.toolbar.link'))
        if (url) {
          editor.chain().focus().setLink({ href: url }).run()
        }
      },
      dividerBefore: true,
    },
    {
      key: 'image',
      label: t('editor.toolbar.image'),
      icon: icons.image,
      action: () => {
        if (onInsertImagePlaceholder) {
          onInsertImagePlaceholder()
        } else {
          const url = window.prompt(t('editor.toolbar.image'))
          if (url) {
            editor.chain().focus().setImage({ src: url }).run()
          }
        }
      },
    },
    {
      key: 'horizontalRule',
      label: t('editor.toolbar.horizontalRule'),
      icon: icons.horizontalRule,
      action: () => editor.chain().focus().setHorizontalRule().run(),
    },
    {
      key: 'codeBlock',
      label: t('editor.toolbar.codeBlock'),
      icon: icons.codeBlock,
      active: isCodeBlock,
      action: () => editor.chain().focus().toggleCodeBlock().run(),
    },
    {
      key: 'blockquote',
      label: t('editor.toolbar.blockquote'),
      icon: icons.blockquote,
      active: isBlockquote,
      action: () => editor.chain().focus().toggleBlockquote().run(),
    },
  ]

  // Group 2+3 buttons rendered inline (when not in overflow mode)
  const group2Inline = (
    <>
      <span className={styles.divider} />

      {/* Bullet list */}
      <button
        type="button"
        className={`${styles.button}${isBulletList ? ` ${styles.active}` : ''}`}
        aria-label={t('editor.toolbar.bulletList')}
        title={t('editor.toolbar.bulletList')}
        aria-pressed={isBulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        {icons.bulletList}
      </button>

      {/* Numbered list */}
      <button
        type="button"
        className={`${styles.button}${isOrderedList ? ` ${styles.active}` : ''}`}
        aria-label={t('editor.toolbar.numberedList')}
        title={t('editor.toolbar.numberedList')}
        aria-pressed={isOrderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        {icons.orderedList}
      </button>

      {/* Task list */}
      <button
        type="button"
        className={`${styles.button}${isTaskList ? ` ${styles.active}` : ''}`}
        aria-label={t('editor.toolbar.taskList')}
        title={t('editor.toolbar.taskList')}
        aria-pressed={isTaskList}
        onClick={() => editor.chain().focus().toggleTaskList().run()}
      >
        {icons.taskList}
      </button>

      <span className={styles.divider} />

      {/* Link */}
      <button
        type="button"
        className={styles.button}
        aria-label={t('editor.toolbar.link')}
        title={t('editor.toolbar.link')}
        onClick={() => {
          const url = window.prompt(t('editor.toolbar.link'))
          if (url) {
            editor.chain().focus().setLink({ href: url }).run()
          }
        }}
      >
        {icons.link}
      </button>

      {/* Image */}
      <button
        type="button"
        className={styles.button}
        aria-label={t('editor.toolbar.image')}
        title={t('editor.toolbar.image')}
        onClick={() => {
          if (onInsertImagePlaceholder) {
            onInsertImagePlaceholder()
          } else {
            const url = window.prompt(t('editor.toolbar.image'))
            if (url) {
              editor.chain().focus().setImage({ src: url }).run()
            }
          }
        }}
      >
        {icons.image}
      </button>

      {/* Horizontal rule */}
      <button
        type="button"
        className={styles.button}
        aria-label={t('editor.toolbar.horizontalRule')}
        title={t('editor.toolbar.horizontalRule')}
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      >
        {icons.horizontalRule}
      </button>

      {/* Code block */}
      <button
        type="button"
        className={`${styles.button}${isCodeBlock ? ` ${styles.active}` : ''}`}
        aria-label={t('editor.toolbar.codeBlock')}
        title={t('editor.toolbar.codeBlock')}
        aria-pressed={isCodeBlock}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
      >
        {icons.codeBlock}
      </button>

      {/* Blockquote */}
      <button
        type="button"
        className={`${styles.button}${isBlockquote ? ` ${styles.active}` : ''}`}
        aria-label={t('editor.toolbar.blockquote')}
        title={t('editor.toolbar.blockquote')}
        aria-pressed={isBlockquote}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        {icons.blockquote}
      </button>
    </>
  )

  return (
    <div ref={toolbarRef} className={styles.toolbar} role="toolbar" aria-label={t('editor.toolbar.heading')}>
      <div className={styles.toolbarLeft}>
        {/* Heading select */}
        <select
          aria-label={t('editor.toolbar.heading')}
          value={currentHeading}
          onChange={handleHeadingChange}
          className={styles.select}
        >
          <option value="0">{t('editor.toolbar.headingNormal')}</option>
          <option value="1">{t('editor.toolbar.headingH1')}</option>
          <option value="2">{t('editor.toolbar.headingH2')}</option>
          <option value="3">{t('editor.toolbar.headingH3')}</option>
        </select>

        <span className={styles.divider} />

        {/* Bold */}
        <button
          type="button"
          className={`${styles.button}${isBold ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.bold')}
          title={t('editor.toolbar.bold')}
          aria-pressed={isBold}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <text x="2" y="12" fontWeight="900" fontSize="13" fontFamily="serif">B</text>
          </svg>
        </button>

        {/* Italic */}
        <button
          type="button"
          className={`${styles.button}${isItalic ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.italic')}
          title={t('editor.toolbar.italic')}
          aria-pressed={isItalic}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <text x="4" y="12" fontStyle="italic" fontSize="13" fontFamily="serif">I</text>
          </svg>
        </button>

        {/* Strikethrough */}
        <button
          type="button"
          className={`${styles.button}${isStrike ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.strikethrough')}
          title={t('editor.toolbar.strikethrough')}
          aria-pressed={isStrike}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <text x="2" y="12" fontSize="12" fontFamily="sans-serif" textDecoration="line-through">S</text>
          </svg>
        </button>

        {/* Inline code */}
        <button
          type="button"
          className={`${styles.button}${isCode ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.code')}
          title={t('editor.toolbar.code')}
          aria-pressed={isCode}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <text x="1" y="12" fontSize="10" fontFamily="monospace">{'</>'}</text>
          </svg>
        </button>

        {overflowMode ? (
          <>
            <span className={styles.divider} />
            <div className={styles.overflowWrapper}>
              <button
                ref={triggerRef}
                type="button"
                className={styles.button}
                aria-label={t('editor.toolbar.moreOptions')}
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
                onClick={() => setDropdownOpen((prev) => !prev)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <circle cx="3" cy="7" r="1.5" />
                  <circle cx="7" cy="7" r="1.5" />
                  <circle cx="11" cy="7" r="1.5" />
                </svg>
              </button>
              {dropdownOpen && (
                <div
                  ref={dropdownRef}
                  className={styles.overflowDropdown}
                  role="menu"
                  onKeyDown={handleDropdownKeyDown}
                >
                  {overflowItems.map((item) => (
                    <React.Fragment key={item.key}>
                      {item.dividerBefore && <div className={styles.dropdownDivider} />}
                      <button
                        type="button"
                        role="menuitem"
                        className={`${styles.overflowItem}${item.active ? ` ${styles.active}` : ''}`}
                        onClick={() => closeAndRun(item.action)}
                      >
                        {item.icon}
                        {item.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          group2Inline
        )}
      </div>

      <div className={styles.toolbarRight}>
        <div className={styles.saveContainer}>
          {isSaving ? (
            <span className={styles.savingIndicator}>
              <svg className={styles.spinner} viewBox="0 0 50 50">
                <circle className={styles.path} cx="25" cy="25" r="20" fill="none" strokeWidth="5"></circle>
              </svg>
              {t('editor.toolbar.saving', 'Salvando...')}
            </span>
          ) : lastSavedAt ? (
            <span className={styles.saveStatus}>
              <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true" style={{ marginRight: '4px', display: 'inline-block', verticalAlign: 'middle' }}>
                <polyline points="2,7 6,11 12,3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {t('editor.toolbar.autoSaved', 'Salvo')} {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          className={styles.button}
          style={{ marginLeft: '4px', marginRight: '4px' }}
          aria-label={t('editor.toolbar.save', 'Salvar')}
          disabled={isSaving || !selectedNoteId}
          onClick={() => {
            if (editor && selectedNoteId) {
               const md = (editor as any).getMarkdown()
               void saveNote(selectedNoteId, md)
            }
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
            <polyline points="17 21 17 13 7 13 7 21"></polyline>
            <polyline points="7 3 7 8 15 8"></polyline>
          </svg>
        </button>

        <button
          type="button"
          className={styles.newNoteButton}
          onClick={() => void createNote()}
        >
          {t('sidebar.newNote')}
        </button>
      </div>
    </div>
  )
}
