import { useEffect, useRef, useState, type MutableRefObject, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './SettingsModal.module.css'

type AppSettings = {
  vaultPath: string | null
  themeMode: 'system' | 'light' | 'dark'
  globalHotkey: string
  autosaveIntervalMs: number
  trashAutoEmptyDays: number
  language: 'pt-BR' | 'en-US'
  minimizeToTray: boolean
  startOnBoot: boolean
}

type SectionId = 'general' | 'theme' | 'vault' | 'hotkey' | 'autosave' | 'trash' | 'language'

interface SettingsModalProps {
  onClose: () => void
  initialSection?: SectionId
}

function buildAccelerator(e: KeyboardEvent): string {
  const parts: string[] = []
  if (e.ctrlKey) parts.push('Ctrl')
  if (e.shiftKey) parts.push('Shift')
  if (e.altKey) parts.push('Alt')
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key
  if (!['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) parts.push(key)
  return parts.join('+')
}

export function SettingsModal({ onClose, initialSection }: SettingsModalProps): ReactElement {
  const { t } = useTranslation()
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [hotkeyCapturing, setHotkeyCapturing] = useState(false)
  const [hotkeyConflict, setHotkeyConflict] = useState(false)

  // Section refs for deep-link scroll
  const generalRef = useRef<HTMLElement | null>(null)
  const themeRef = useRef<HTMLElement | null>(null)
  const vaultRef = useRef<HTMLElement | null>(null)
  const hotkeyRef = useRef<HTMLElement | null>(null)
  const autosaveRef = useRef<HTMLElement | null>(null)
  const trashRef = useRef<HTMLElement | null>(null)
  const languageRef = useRef<HTMLElement | null>(null)

  // Load settings on mount
  useEffect(() => {
    void window.api.settings.get().then((s) => {
      setSettings(s as AppSettings)
    })
  }, [])

  // Scroll to initialSection on mount
  useEffect(() => {
    if (!initialSection || !settings) return
    const refMap: Record<SectionId, MutableRefObject<HTMLElement | null>> = {
      general: generalRef,
      theme: themeRef,
      vault: vaultRef,
      hotkey: hotkeyRef,
      autosave: autosaveRef,
      trash: trashRef,
      language: languageRef,
    }
    refMap[initialSection]?.current?.scrollIntoView({ behavior: 'smooth' })
  }, [initialSection, settings])

  // Close on Escape (but not while capturing a hotkey)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hotkeyCapturing) {
        onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose, hotkeyCapturing])

  const handleThemeChange = (mode: 'system' | 'light' | 'dark') => {
    setSettings((prev) => (prev ? { ...prev, themeMode: mode } : prev))
    void window.api.settings.set({ themeMode: mode })
    void window.api.theme.set(mode)
  }

  const handleVaultChange = () => {
    void window.api.vault.selectPath().then((result) => {
      if (typeof result === 'string') {
        setSettings((prev) => (prev ? { ...prev, vaultPath: result } : prev))
      }
    })
  }

  const handleHotkeyKeyDown = (e: KeyboardEvent) => {
    e.preventDefault()
    const accelerator = buildAccelerator(e)
    // Only accept combos with at least one non-modifier key
    if (accelerator && !['', 'Ctrl', 'Shift', 'Alt', 'Meta', 'Ctrl+Shift', 'Ctrl+Alt', 'Shift+Alt', 'Ctrl+Shift+Alt'].includes(accelerator)) {
      setHotkeyConflict(false)
      setSettings((prev) => (prev ? { ...prev, globalHotkey: accelerator } : prev))
      void window.api.settings.set({ globalHotkey: accelerator })
      setHotkeyCapturing(false)

      // Listen for registration failure for this accelerator (one-time)
      const unsub = window.api.on('hotkey:registrationFailed', () => {
        setHotkeyConflict(true)
        unsub()
      })
      // Auto-cleanup after 3s if no failure event
      setTimeout(() => unsub(), 3000)
    }
  }

  const handleAutosaveBlur = (value: string) => {
    const ms = Number(value)
    if (!isNaN(ms) && ms >= 100) {
      setSettings((prev) => (prev ? { ...prev, autosaveIntervalMs: ms } : prev))
      void window.api.settings.set({ autosaveIntervalMs: ms })
    }
  }

  const handleTrashBlur = (value: string) => {
    const days = Number(value)
    if (!isNaN(days) && days >= 1) {
      setSettings((prev) => (prev ? { ...prev, trashAutoEmptyDays: days } : prev))
      void window.api.settings.set({ trashAutoEmptyDays: days })
    }
  }

  const handleLanguageChange = (lang: 'pt-BR' | 'en-US') => {
    setSettings((prev) => (prev ? { ...prev, language: lang } : prev))
    void window.api.settings.set({ language: lang })
  }

  if (!settings) {
    return (
      <div className={styles.overlay}>
        <div className={styles.modal}>
          <p className={styles.loading}>{t('settings.title')}...</p>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={t('settings.title')}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>{t('settings.title')}</h2>
          <button type="button" className={styles.closeButton} onClick={onClose} aria-label={t('settings.close')}>
            ✕
          </button>
        </div>

        {/* General section */}
        <section id="general" className={styles.section} ref={generalRef}>
          <h3 className={styles.sectionTitle}>{t('settings.general.label')}</h3>
          <label className={styles.toggleRow}>
            <span>{t('settings.general.minimizeToTray')}</span>
            <span className={styles.toggleSwitch}>
              <input
                type="checkbox"
                checked={settings.minimizeToTray}
                onChange={(e) => {
                  const val = e.currentTarget.checked
                  setSettings((prev) => (prev ? { ...prev, minimizeToTray: val } : prev))
                  void window.api.settings.set({ minimizeToTray: val })
                }}
              />
              <span className={styles.toggleSlider} />
            </span>
          </label>
          <label className={styles.toggleRow}>
            <span>{t('settings.general.startOnBoot')}</span>
            <span className={styles.toggleSwitch}>
              <input
                type="checkbox"
                checked={settings.startOnBoot}
                onChange={(e) => {
                  const val = e.currentTarget.checked
                  setSettings((prev) => (prev ? { ...prev, startOnBoot: val } : prev))
                  void window.api.settings.set({ startOnBoot: val })
                }}
              />
              <span className={styles.toggleSlider} />
            </span>
          </label>
        </section>

        {/* Theme section */}
        <section id="theme" className={styles.section} ref={themeRef}>
          <h3 className={styles.sectionTitle}>{t('settings.theme.label')}</h3>
          <div className={styles.themeToggle}>
            {(['system', 'light', 'dark'] as const).map((mode) => (
              <label key={mode} className={styles.themeOption}>
                <input
                  type="radio"
                  name="themeMode"
                  value={mode}
                  checked={settings.themeMode === mode}
                  onChange={() => handleThemeChange(mode)}
                />
                {t(`settings.theme.${mode}`)}
              </label>
            ))}
          </div>
        </section>

        {/* Vault section */}
        <section id="vault" className={styles.section} ref={vaultRef}>
          <h3 className={styles.sectionTitle}>{t('settings.vault.label')}</h3>
          <p className={styles.vaultPath}>{settings.vaultPath ?? '—'}</p>
          <button type="button" className={styles.vaultButton} onClick={handleVaultChange}>
            {t('settings.vault.change')}
          </button>
        </section>

        {/* Hotkey section */}
        <section id="hotkey" className={styles.section} ref={hotkeyRef}>
          <h3 className={styles.sectionTitle}>{t('settings.hotkey.label')}</h3>
          <input
            type="text"
            readOnly
            className={styles.hotkeyInput}
            value={hotkeyCapturing ? '' : (settings.globalHotkey ?? '')}
            placeholder={hotkeyCapturing ? t('settings.hotkey.capturing') : t('settings.hotkey.hint')}
            onFocus={() => {
              setHotkeyCapturing(true)
              setHotkeyConflict(false)
            }}
            onBlur={() => setHotkeyCapturing(false)}
            onKeyDown={(e) => {
              if (hotkeyCapturing) {
                handleHotkeyKeyDown(e.nativeEvent)
              }
            }}
          />
          {hotkeyConflict && (
            <p className={styles.hotkeyConflict}>{t('settings.hotkey.conflict')}</p>
          )}
        </section>

        {/* Autosave section */}
        <section id="autosave" className={styles.section} ref={autosaveRef}>
          <h3 className={styles.sectionTitle}>{t('settings.autosave.label')}</h3>
          <div className={styles.numberRow}>
            <input
              type="number"
              min={100}
              max={5000}
              step={100}
              className={styles.numberInput}
              defaultValue={settings.autosaveIntervalMs}
              onBlur={(e) => handleAutosaveBlur(e.currentTarget.value)}
            />
            <span className={styles.unitLabel}>{t('settings.autosave.unit')}</span>
          </div>
          <p className={styles.settingNote}>{t('settings.autosave.restartNote')}</p>
        </section>

        {/* Trash section */}
        <section id="trash" className={styles.section} ref={trashRef}>
          <h3 className={styles.sectionTitle}>{t('settings.trash.label')}</h3>
          <div className={styles.numberRow}>
            <input
              type="number"
              min={1}
              max={365}
              step={1}
              className={styles.numberInput}
              defaultValue={settings.trashAutoEmptyDays}
              onBlur={(e) => handleTrashBlur(e.currentTarget.value)}
            />
            <span className={styles.unitLabel}>{t('settings.trash.unit')}</span>
          </div>
        </section>

        {/* Language section */}
        <section id="language" className={styles.section} ref={languageRef}>
          <h3 className={styles.sectionTitle}>{t('settings.language.label')}</h3>
          <select
            className={styles.langSelect}
            value={settings.language}
            onChange={(e) => handleLanguageChange(e.currentTarget.value as 'pt-BR' | 'en-US')}
          >
            <option value="pt-BR">{t('settings.language.ptBR')}</option>
            <option value="en-US">{t('settings.language.enUS')}</option>
          </select>
        </section>
      </div>
    </div>
  )
}
