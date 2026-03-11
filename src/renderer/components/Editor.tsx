import React from 'react'
import type { ReactElement } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useEditor, useEditorState, EditorContent } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { Markdown } from '@tiptap/markdown'
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { FileHandler } from '@tiptap/extension-file-handler'
import { Extension } from '@tiptap/core'
import Placeholder from '@tiptap/extension-placeholder'
import { createLowlight } from 'lowlight'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import bash from 'highlight.js/lib/languages/bash'
import json from 'highlight.js/lib/languages/json'
import sql from 'highlight.js/lib/languages/sql'
import html from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import 'highlight.js/styles/github.css'
import 'highlight.js/styles/github-dark.css'
import { useNoteStore } from '../store/noteStore'
import { CustomImage } from './ImageNodeView'
import { CustomVideo } from './VideoNodeView'
import { Toolbar } from './Toolbar'
import { FloatingToolbar } from './FloatingToolbar'
import styles from './Editor.module.css'

const lowlight = createLowlight()
lowlight.register('javascript', javascript)
lowlight.register('js', javascript)
lowlight.register('typescript', typescript)
lowlight.register('ts', typescript)
lowlight.register('python', python)
lowlight.register('bash', bash)
lowlight.register('sh', bash)
lowlight.register('json', json)
lowlight.register('sql', sql)
lowlight.register('html', html)
lowlight.register('css', css)

// Extension to add Ctrl+Y redo binding (StarterKit does not bind Ctrl+Y by default on Windows)
const RedoKeyboard = Extension.create({
  name: 'redoKeyboard',
  addKeyboardShortcuts() {
    return {
      'Mod-y': () => this.editor.commands.redo(),
    }
  },
})

export function Editor(): ReactElement {
  const { t } = useTranslation()
  const selectedNoteId = useNoteStore((state) => state.selectedNoteId)
  const currentBody = useNoteStore((state) => state.currentBody)
  const loadNote = useNoteStore((state) => state.loadNote)
  const saveNote = useNoteStore((state) => state.saveNote)
  const notes = useNoteStore((state) => state.notes)
  const updateNoteTags = useNoteStore((state) => state.updateNoteTags)

  const [tagInput, setTagInput] = useState('')
  const currentNote = notes.find((n) => n.id === selectedNoteId)
  const tags = currentNote?.tags || []

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const newTag = tagInput.trim().replace(/^#/, '').toLowerCase()
      if (newTag && selectedNoteId && !tags.includes(newTag)) {
        void updateNoteTags(selectedNoteId, [...tags, newTag])
        setTagInput('')
      }
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    if (selectedNoteId) {
      void updateNoteTags(selectedNoteId, tags.filter((t) => t !== tagToRemove))
    }
  }

  // Use a ref to avoid stale closure in onUpdate / setInterval callbacks
  const selectedNoteIdRef = useRef(selectedNoteId)
  useEffect(() => {
    selectedNoteIdRef.current = selectedNoteId
  }, [selectedNoteId])

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fallbackRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const editorHostRef = useRef<HTMLDivElement | null>(null)

  function getFirstCodeBlock(markdown: string | null): string | null {
    if (!markdown) return null

    const match = markdown.match(/```[^\n]*\n([\s\S]*?)```/)
    return match ? match[1].trimEnd() : null
  }

  const firstCodeBlock = getFirstCodeBlock(currentBody)

  // Word/character counts for footer
  const editorStats = { words: 0, chars: 0 }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        undoRedo: {},
      }),
      Markdown,
      CodeBlockLowlight.configure({ lowlight }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: t('editor.placeholder'),
      }),
      CustomImage,
      CustomVideo,
      FileHandler.configure({
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/ogg'],
        onPaste: (_editor, files, _htmlContent) => {
          console.log('[paste-debug] onPaste called with', files.length, 'files')
          files.forEach(async (file) => {
            console.log('[paste-debug] Processing file:', file.type, file.size, 'bytes')
            try {
              const ab = await file.arrayBuffer()
              const data = new Uint8Array(ab)
              console.log('[paste-debug] ArrayBuffer size:', ab.byteLength, 'Uint8Array length:', data.length)
              
              const isVideo = file.type.startsWith('video/')
              const limit = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024
              
              if (data.length > limit) {
                console.warn(`${isVideo ? 'Video' : 'Image'} exceeds limit`) // TODO: use toast
                return
              }
              const noteId = selectedNoteIdRef.current
              console.log('[paste-debug] noteId:', noteId)
              if (!noteId) return
              
              let vaultUri: string
              if (isVideo) {
                 vaultUri = await window.api.videos.save({ noteId, mimeType: file.type, data })
                 console.log('[paste-debug] Video saved, URI:', vaultUri)
                 editor?.commands.setVideo({ src: vaultUri })
              } else {
                 console.log('[paste-debug] Calling images.save...')
                 vaultUri = await window.api.images.save({ noteId, mimeType: file.type, data })
                 console.log('[paste-debug] Image saved, URI:', vaultUri)
                 editor?.commands.setImage({ src: vaultUri })
              }
            } catch (err) {
              console.error('[paste-debug] Failed to save pasted image:', err)
            }
          })
        },
        onDrop: (_editor, files, pos) => {
          files.forEach(async (file) => {
            try {
              const ab = await file.arrayBuffer()
              const data = new Uint8Array(ab)
              
              const isVideo = file.type.startsWith('video/')
              const limit = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024
              
              if (data.length > limit) {
                console.warn(`${isVideo ? 'Video' : 'Image'} exceeds limit`)
                return
              }
              const noteId = selectedNoteIdRef.current
              if (!noteId) return
              
              let vaultUri: string
              if (isVideo) {
                vaultUri = await window.api.videos.save({ noteId, mimeType: file.type, data })
                editor?.chain().insertContentAt(pos, { type: 'video', attrs: { src: vaultUri } }).run()
              } else {
                vaultUri = await window.api.images.save({ noteId, mimeType: file.type, data })
                editor?.chain().insertContentAt(pos, { type: 'image', attrs: { src: vaultUri } }).run()
              }
            } catch (err) {
              console.error('Failed to save dropped image', err)
            }
          })
        },
      }),
      RedoKeyboard,
    ],
    content: '',
    onUpdate: ({ editor: ed }) => {
      if (!selectedNoteIdRef.current) return
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        const md = (ed as unknown as { getMarkdown: () => string }).getMarkdown()
        
        // DEBUG: Output the structure of the document to help diagnose Checkbox styling
        console.log("Current TipTap node JSON:", ed.getJSON())
        
        void saveNote(selectedNoteIdRef.current!, md)
      }, 300)
    },
  })

  // Load note body when selectedNoteId or editor changes
  useEffect(() => {
    if (!selectedNoteId || !editor) return
    void loadNote(selectedNoteId).then(() => {
      const body = useNoteStore.getState().currentBody
      if (editor && !editor.isDestroyed) {
        editor.commands.setContent(body ?? '', {
          contentType: 'markdown',
          emitUpdate: false,
        })
        if (!body) {
          editor.commands.focus('end')
        }
      }
    })
  }, [selectedNoteId, editor, loadNote])

  // 30-second fallback interval — cancelled on note switch or unmount
  useEffect(() => {
    fallbackRef.current = setInterval(() => {
      if (editor && !editor.isDestroyed && selectedNoteIdRef.current) {
        const md = (editor as unknown as { getMarkdown: () => string }).getMarkdown()
        void saveNote(selectedNoteIdRef.current, md)
      }
    }, 30_000)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      if (fallbackRef.current) clearInterval(fallbackRef.current)
    }
  }, [selectedNoteId, editor, saveNote])

  // Listen for images:resized push event to show a notification toast
  useEffect(() => {
    return window.api.on('images:resized', () => {
      // TODO: Use real toast API in Phase 5
      console.info(t('editor.imageResized'))
    })
  }, [t])

  const statsState = useEditorState({
    editor,
    selector: (ctx) => {
      if (!ctx.editor) return { words: 0, chars: 0 }
      const text = ctx.editor.getText()
      const words = text.trim() ? text.trim().split(/\s+/).length : 0
      const chars = text.length
      return { words, chars }
    },
  })
  const stats = statsState ?? editorStats

  return (
    <main className={styles.editorWrapper}>
      <Toolbar editor={editor} />
      {selectedNoteId ? (
        <>
          <FloatingToolbar editor={editor} />
          <div ref={editorHostRef} className={styles.editorHost}>
            {firstCodeBlock ? (
              <div className={styles.codeBlockOverlay} data-testid="code-block-container">
                <button
                  type="button"
                  className={styles.codeBlockCopyButton}
                  aria-label={t('editor.codeBlock.copy')}
                  onMouseDown={(event) => {
                    event.preventDefault()
                  }}
                  onClick={() => {
                    void window.navigator.clipboard?.writeText(firstCodeBlock)
                  }}
                >
                  {t('editor.codeBlock.copy')}
                </button>
              </div>
            ) : null}
            <EditorContent editor={editor} />
          </div>
          <div className={styles.editorFooter}>
            <div className={styles.editorFooterLeft}>
              <span>{stats.words} {t('editor.footer.words', 'Palavras')}</span>
              <span>{stats.chars} {t('editor.footer.chars', 'Caracteres')}</span>
              <div className={styles.editorTags} style={{ marginLeft: 16 }}>
                {tags.map((tag) => (
                  <span key={tag} className={styles.tagChip}>
                    #{tag}
                    <button
                      type="button"
                      className={styles.tagRemove}
                      onClick={() => handleRemoveTag(tag)}
                      aria-label="Remove tag"
                    >
                      ×
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  className={styles.tagInput}
                  placeholder={t('editor.tags.placeholder', 'Adicionar tag...')}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={handleTagKeyDown}
                />
              </div>
            </div>
          </div>
        </>
      ) : (
        <div
          style={{
            margin: 'auto',
            color: 'var(--text-muted, #5f6368)',
          }}
        >
          {t('editor.empty')}
        </div>
      )}
    </main>
  )
}
