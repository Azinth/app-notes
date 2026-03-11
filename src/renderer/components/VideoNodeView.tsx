import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react'
import React, { useRef } from 'react'
import type { ReactElement } from 'react'
import styles from './ImageNodeView.module.css'

export interface SetVideoOptions {
  src: string
  width?: number | null
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    video: {
      setVideo: (options: SetVideoOptions) => ReturnType
    }
  }
}

export const CustomVideo = Node.create({
  name: 'video',
  group: 'block',
  atom: true, // Prevents ProseMirror from trying to parse content inside the node
  draggable: true,

  inline() {
    return false
  },

  addAttributes() {
    return {
      src: {
        default: null,
      },
      width: {
        default: null,
        parseHTML: element => {
          const w = element.getAttribute('width')
          return w ? parseInt(w, 10) : null
        },
      },
    }
  },

  addStorage() {
    return {
      markdown: {
        serialize(state: any, node: any) {
          const widthAttr = node.attrs.width ? ` width="${node.attrs.width}"` : ''
          state.write(`<video controls src="${node.attrs.src}"${widthAttr}></video>`)
        },
        parse: {
          setup(markdownit: any) {
            markdownit.set({ html: true })
          },
        },
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'video[src]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['video', mergeAttributes({ controls: true, style: 'max-width: 100%; border-radius: 8px;' }, HTMLAttributes)]
  },

  addCommands() {
    return {
      setVideo: options => ({ commands }) => {
        return commands.insertContent({
          type: this.name,
          attrs: options,
        })
      },
    }
  },

  addNodeView() {
    return ReactNodeViewRenderer(VideoView)
  },
})

function VideoView(props: any): ReactElement {
  const { node, updateAttributes, selected } = props
  const src = node.attrs.src
  const videoRef = useRef<HTMLVideoElement>(null)

  const handleResize = (e: React.MouseEvent, direction: 'left' | 'right') => {
    e.preventDefault()
    e.stopPropagation()
    if (!videoRef.current) return

    const startX = e.clientX
    const startWidth = videoRef.current.getBoundingClientRect().width

    const onMouseMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX
      let newWidth = startWidth

      if (direction === 'right') {
        newWidth = startWidth + dx
      } else if (direction === 'left') {
        newWidth = startWidth - dx
      }

      updateAttributes({ width: Math.max(newWidth, 100) }) // Minimum width of 100px for video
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
      <div className={styles.imageContainer}>
        <video
          ref={videoRef}
          src={src}
          controls
          width={node.attrs.width || undefined}
          className={styles.image}
          style={{
            width: node.attrs.width ? `${node.attrs.width}px` : 'auto',
            maxHeight: '600px',
            borderRadius: '8px',
            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
          }}
        />
        {selected && (
          <div className={styles.resizer}>
            <div className={styles.handleLeft} onMouseDown={(e) => handleResize(e, 'left')} />
            <div className={styles.handleRight} onMouseDown={(e) => handleResize(e, 'right')} />
          </div>
        )}
      </div>
    </NodeViewWrapper>
  )
}

