import React from 'react'
import type { ReactElement } from 'react'
import type { Editor } from '@tiptap/react'
import { useEditorState } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { useTranslation } from 'react-i18next'
import { usePrompt } from '../contexts/PromptContext'
import styles from './FloatingToolbar.module.css'

interface FloatingToolbarProps {
  editor: Editor | null
}

export function FloatingToolbar({ editor }: FloatingToolbarProps): ReactElement | null {
  const { t } = useTranslation()
  const prompt = usePrompt()

  const editorState = useEditorState({
    editor,
    selector: (ctx) => {
      if (!ctx.editor) {
        return {
          isBold: false,
          isItalic: false,
          isStrike: false,
          isCode: false,
        }
      }
      return {
        isBold: ctx.editor.isActive('bold'),
        isItalic: ctx.editor.isActive('italic'),
        isStrike: ctx.editor.isActive('strike'),
        isCode: ctx.editor.isActive('code'),
      }
    },
  })

  if (!editor) return null

  const { isBold, isItalic, isStrike, isCode } = editorState ?? {
    isBold: false,
    isItalic: false,
    isStrike: false,
    isCode: false,
  }

  return (
    <BubbleMenu
      editor={editor}
      shouldShow={({ state, editor, view }) => {
        // Do not show bubble menu for image or video selections
        if (editor.isActive('image') || editor.isActive('video')) {
          return false
        }
        
        // Show if there is a non-empty text selection
        const { from, to } = state.selection
        const isEmpty = from === to
        if (isEmpty) return false

        // Do not show if the document has no content or selection is just whitespace
        const text = state.doc.textBetween(from, to, ' ')
        if (!text.trim()) return false

        return true
      }}
    >
      <div className={styles.floatingToolbar}>
        {/* Bold */}
        <button
          type="button"
          className={`${styles.button}${isBold ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.bold')}
          aria-pressed={isBold}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
            <text x="2" y="12" fontWeight="900" fontSize="13" fontFamily="serif">B</text>
          </svg>
        </button>

        {/* Italic */}
        <button
          type="button"
          className={`${styles.button}${isItalic ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.italic')}
          aria-pressed={isItalic}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
            <text x="4" y="12" fontStyle="italic" fontSize="13" fontFamily="serif">I</text>
          </svg>
        </button>

        {/* Strikethrough */}
        <button
          type="button"
          className={`${styles.button}${isStrike ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.strikethrough')}
          aria-pressed={isStrike}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
            <text x="2" y="12" fontSize="12" fontFamily="sans-serif" textDecoration="line-through">S</text>
          </svg>
        </button>

        {/* Inline code */}
        <button
          type="button"
          className={`${styles.button}${isCode ? ` ${styles.active}` : ''}`}
          aria-label={t('editor.toolbar.code')}
          aria-pressed={isCode}
          onClick={() => editor.chain().focus().toggleCode().run()}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
            <text x="1" y="12" fontSize="10" fontFamily="monospace">{'</>'}</text>
          </svg>
        </button>

        {/* Link */}
        <button
          type="button"
          className={styles.button}
          aria-label={t('editor.toolbar.link')}
          onClick={async () => {
            const url = await prompt(t('editor.toolbar.link'))
            if (url) {
              editor.chain().focus().setLink({ href: url }).run()
            }
          }}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
            <path
              d="M5.5 8.5a3 3 0 0 0 4.243 0l2-2a3 3 0 0 0-4.243-4.243l-1 1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M8.5 5.5a3 3 0 0 0-4.243 0l-2 2a3 3 0 0 0 4.243 4.243l1-1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </BubbleMenu>
  )
}
