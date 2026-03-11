import React, { useState } from 'react'
import { NodeViewWrapper, NodeViewProps } from '@tiptap/react'
import { Image } from '@tiptap/extension-image'
import { ReactNodeViewRenderer } from '@tiptap/react'
import { useTranslation } from 'react-i18next'
import styles from './ImageNodeView.module.css'

const ImageNodeViewComponent = ({ node, updateAttributes, selected }: NodeViewProps) => {
  const { t } = useTranslation()
  const [broken, setBroken] = useState(false)
  const imageRef = React.useRef<HTMLImageElement>(null)

  const handleResize = (e: React.MouseEvent, direction: 'left' | 'right') => {
    e.preventDefault()
    e.stopPropagation()
    if (!imageRef.current) return

    const startX = e.clientX
    const startWidth = imageRef.current.clientWidth

    const onMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX
      let newWidth = startWidth

      if (direction === 'right') {
        newWidth = startWidth + dx
      } else if (direction === 'left') {
        newWidth = startWidth - dx
      }

      updateAttributes({ width: Math.max(newWidth, 50) }) // Minimum width of 50px
    }

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
  }

  return (
    <NodeViewWrapper className={`${styles.nodeWrapper} ${selected ? styles.selected : ''}`}>
      {broken ? (
        <div className={styles.brokenImage}>
          <span>{t('editor.brokenImage')}</span>
          <button type="button" className={styles.relinkButton}>
            {t('editor.relinkImage')}
          </button>
        </div>
      ) : (
        <div className={styles.imageContainer}>
          <img
            ref={imageRef}
            src={node.attrs.src}
            alt={node.attrs.alt ?? ''}
            className={styles.image}
            style={{ width: node.attrs.width ? `${node.attrs.width}px` : 'auto' }}
            onError={() => setBroken(true)}
          />
          {selected && (
            <div className={styles.resizer}>
              <div className={styles.handleLeft} onMouseDown={(e) => handleResize(e, 'left')} />
              <div className={styles.handleRight} onMouseDown={(e) => handleResize(e, 'right')} />
            </div>
          )}
        </div>
      )}
    </NodeViewWrapper>
  )
}

export const CustomImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: null },
      height: { default: null },
    }
  },
  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeViewComponent)
  },
})
