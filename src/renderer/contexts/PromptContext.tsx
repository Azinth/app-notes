import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react'

interface PromptContextType {
  prompt: (message: string, defaultValue?: string, options?: string[]) => Promise<string | null>
}

const PromptContext = createContext<PromptContextType | undefined>(undefined)

export function usePrompt() {
  const context = useContext(PromptContext)
  if (!context) {
    throw new Error('usePrompt must be used within a PromptProvider')
  }
  return context.prompt
}

export function PromptProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [value, setValue] = useState('')
  const [options, setOptions] = useState<string[] | undefined>(undefined)
  const [resolvePromise, setResolvePromise] = useState<((val: string | null) => void) | null>(null)

  const prompt = useCallback((msg: string, defaultValue: string = '', opts?: string[]) => {
    setMessage(msg)
    setValue(defaultValue)
    setOptions(opts)
    setIsOpen(true)
    return new Promise<string | null>((resolve) => {
      setResolvePromise(() => resolve)
    })
  }, [])

  const handleConfirm = () => {
    if (resolvePromise) resolvePromise(value)
    setIsOpen(false)
  }

  const handleCancel = () => {
    if (resolvePromise) resolvePromise(null)
    setIsOpen(false)
  }

  return (
    <PromptContext.Provider value={{ prompt }}>
      {children}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--sidebar-bg, #1a242f)',
              padding: '24px',
              borderRadius: '8px',
              width: '100%',
              maxWidth: '400px',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
              border: '1px solid var(--sidebar-border, rgba(255,255,255,0.05))',
            }}
          >
            <h3 style={{ marginTop: 0, marginBottom: '16px', color: 'var(--sidebar-text, #f1f5f9)', fontSize: '16px' }}>
              {message}
            </h3>
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirm()
                if (e.key === 'Escape') handleCancel()
              }}
              autoFocus
              list={options ? "prompt-datalist" : undefined}
              style={{
                width: '100%',
                padding: '8px 12px',
                boxSizing: 'border-box',
                borderRadius: '4px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                backgroundColor: 'rgba(0, 0, 0, 0.2)',
                color: 'var(--sidebar-text, #f1f5f9)',
                marginBottom: '24px',
                outline: 'none',
              }}
            />
            {options && (
              <datalist id="prompt-datalist">
                {options.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={handleCancel}
                style={{
                  padding: '8px 16px',
                  borderRadius: '4px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  backgroundColor: 'transparent',
                  color: 'var(--sidebar-text-muted)',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                style={{
                  padding: '8px 16px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: 'var(--primary-color, #137fec)',
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </PromptContext.Provider>
  )
}
