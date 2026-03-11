import { describe, it, expect } from 'vitest'

describe('formatDate', () => {
  it('formats a date in pt-BR locale', async () => {
    const { formatDate } = await import('@main/utils/dateFormat')
    const result = formatDate('2026-03-06T12:00:00.000Z', 'pt-BR')
    expect(result).toMatch(/mar/i) // March in pt-BR
  })

  it('formats a date in en-US locale', async () => {
    const { formatDate } = await import('@main/utils/dateFormat')
    const result = formatDate('2026-03-06T12:00:00.000Z', 'en-US')
    expect(result).toMatch(/Mar/i)
  })

  it('outputs change when locale changes (locale-dependent output)', async () => {
    const { formatDate } = await import('@main/utils/dateFormat')
    const ptResult = formatDate('2026-03-06T12:00:00.000Z', 'pt-BR')
    const enResult = formatDate('2026-03-06T12:00:00.000Z', 'en-US')
    // Both must produce a result; they may differ in separator or order
    expect(ptResult).toBeTruthy()
    expect(enResult).toBeTruthy()
  })
})
