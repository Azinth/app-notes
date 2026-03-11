import { Node, mergeAttributes } from '@tiptap/core'

export const ImagePlaceholder = Node.create({
  name: 'imagePlaceholder',

  group: 'block',

  atom: true,

  addAttributes() {
    return {
      src: {
        default: '',
      },
      alt: {
        default: '',
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-image-placeholder]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-image-placeholder': 'true',
        class: 'image-placeholder',
      }),
      'Image placeholder',
    ]
  },
})
