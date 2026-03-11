import { describe, it, expect } from 'vitest'
import { MarkdownManager } from '@tiptap/markdown'
import { StarterKit } from '@tiptap/starter-kit'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { CustomVideo } from '../../src/renderer/components/VideoNodeView'

// MarkdownManager is created once at describe scope to avoid re-registration overhead.
// Extensions are passed via constructor options (v3 API — do not use registerExtension).
const manager = new MarkdownManager({
  extensions: [StarterKit, TaskList, TaskItem, CustomVideo],
})

function roundTrip(input: string): string {
  return manager.serialize(manager.parse(input))
}

describe('Markdown round-trip fidelity', () => {
  it('bold', () => {
    expect(roundTrip('**bold**')).toBe('**bold**')
  })

  it('italic', () => {
    expect(roundTrip('*italic*')).toBe('*italic*')
  })

  it('strikethrough', () => {
    expect(roundTrip('~~strike~~')).toBe('~~strike~~')
  })

  it('inline code', () => {
    expect(roundTrip('`code`')).toBe('`code`')
  })

  it('heading h1', () => {
    expect(roundTrip('# Heading')).toBe('# Heading')
  })

  it('heading h2', () => {
    expect(roundTrip('## Heading')).toBe('## Heading')
  })

  it('heading h3', () => {
    expect(roundTrip('### Heading')).toBe('### Heading')
  })

  it('blockquote', () => {
    expect(roundTrip('> quote')).toBe('> quote')
  })

  it('bullet list', () => {
    expect(roundTrip('- item')).toBe('- item')
  })

  it('numbered list', () => {
    expect(roundTrip('1. item')).toBe('1. item')
  })

  it('checkbox task', () => {
    expect(roundTrip('- [ ] task')).toBe('- [ ] task')
  })

  it('fenced code block', () => {
    expect(roundTrip('```js\nconst x = 1\n```')).toBe('```js\nconst x = 1\n```')
  })

  it('horizontal rule', () => {
    expect(roundTrip('---')).toBe('---')
  })

  it('video tag', () => {
    // Note: markdown-it html block parsing may add extra newlines, but the core tag should remain.
    const result = roundTrip('<video controls src="vault://.assets/test.mp4"></video>')
    expect(result).toContain('<video controls src="vault://.assets/test.mp4"></video>')
  })
})
