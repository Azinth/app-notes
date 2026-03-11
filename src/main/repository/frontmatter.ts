// src/main/repository/frontmatter.ts
import matter from 'gray-matter'

export interface NoteMeta {
  id: string
  title: string
  folder: string
  tags: string[]
  trashed?: boolean
  isPinned?: boolean
  created: string   // ISO-8601 UTC — never a formatted string
  updated: string   // ISO-8601 UTC — never a formatted string
  contentPreview?: string
}

export function parseNote(raw: string): { meta: NoteMeta; body: string } {
  const { data, content } = matter(raw)
  return {
    meta: {
      id: data.id ?? '',
      title: data.title ?? '',
      folder: data.folder ?? '',
      tags: Array.isArray(data.tags) ? data.tags : [],
      trashed: data.trashed ?? false,
      isPinned: data.isPinned ?? false,
      created: data.created ?? new Date().toISOString(),
      updated: data.updated ?? new Date().toISOString(),
    },
    body: content,
  }
}

export function serializeNote(meta: NoteMeta, body: string): string {
  // Build frontmatter manually to avoid gray-matter.stringify parsing
  // the body as YAML (which fails on markdown content like ``` or &nbsp;)
  const fmLines = [
    '---',
    `id: ${yamlStr(meta.id)}`,
    `title: ${yamlStr(meta.title)}`,
    `folder: ${yamlStr(meta.folder)}`,
    meta.tags.length > 0
      ? `tags:\n${meta.tags.map((t) => `  - ${yamlStr(t)}`).join('\n')}`
      : 'tags: []',
    ...(meta.trashed ? ['trashed: true'] : []),
    ...(meta.isPinned ? ['isPinned: true'] : []),
    `created: ${yamlStr(meta.created)}`,
    `updated: ${yamlStr(meta.updated)}`,
    '---',
  ]
  return fmLines.join('\n') + '\n' + body
}

function yamlStr(s: string): string {
  if (s === '') return "''"
  // Quote if it contains special YAML characters
  if (/[:#{}[\],&*?|>!%@`'"\n]/.test(s)) {
    return JSON.stringify(s)
  }
  return s
}
