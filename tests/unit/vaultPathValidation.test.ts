import { describe, it, expect } from 'vitest'
import { validateVaultPath } from '@main/ipc'

describe('validateVaultPath', () => {
  it('returns null for a valid short path with <= 5 nesting levels', () => {
    // 5 separators: C:\Users\docs\vault = C: + \ + Users + \ + docs + \ + vault = 3 sep
    const result = validateVaultPath('C:\\Users\\docs\\vault')
    expect(result).toBeNull()
  })

  it('returns vault_path_too_long for a path longer than 240 characters', () => {
    const longPath = 'C:\\' + 'a'.repeat(238)
    expect(longPath.length).toBeGreaterThan(240)
    expect(validateVaultPath(longPath)).toBe('vault_path_too_long')
  })

  it('returns vault_path_too_deep for a path with more than 5 path separators', () => {
    // 6 separators
    const deepPath = 'C:\\a\\b\\c\\d\\e\\f'
    const separatorCount = (deepPath.match(/[/\\]/g) ?? []).length
    expect(separatorCount).toBeGreaterThan(5)
    expect(validateVaultPath(deepPath)).toBe('vault_path_too_deep')
  })

  it('accepts exactly 5 nesting levels (boundary)', () => {
    // Exactly 5 separators: C:\a\b\c\d\e
    const path5 = 'C:\\a\\b\\c\\d\\e'
    const separatorCount = (path5.match(/[/\\]/g) ?? []).length
    expect(separatorCount).toBe(5)
    expect(validateVaultPath(path5)).toBeNull()
  })

  it('accepts exactly 240 characters (boundary)', () => {
    // Exactly 240 chars with 1 separator — valid
    const path240 = 'C:\\' + 'a'.repeat(237)
    expect(path240.length).toBe(240)
    expect(validateVaultPath(path240)).toBeNull()
  })
})
