export type AppSettings = {
  vaultPath: string | null
  themeMode: 'system' | 'light' | 'dark'
  globalHotkey: string
  autosaveIntervalMs: number
  trashAutoEmptyDays: number
  language: 'pt-BR' | 'en-US'
  minimizeToTray: boolean
  startOnBoot: boolean
}

type ElectronStore = {
  get: <K extends keyof AppSettings>(key: K, defaultValue?: AppSettings[K]) => AppSettings[K]
  set: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void
}

const DEFAULTS: AppSettings = {
  vaultPath: null,
  themeMode: 'system',
  globalHotkey: 'Ctrl+Shift+N',
  autosaveIntervalMs: 500,
  trashAutoEmptyDays: 30,
  language: 'pt-BR',
  minimizeToTray: true,
  startOnBoot: false,
}

let storeInstance: ElectronStore | null = null
let cachedSettings: AppSettings | null = null

async function getStore(): Promise<ElectronStore> {
  if (storeInstance) {
    return storeInstance
  }

  const { default: Store } = await import('electron-store')
  storeInstance = new Store({
    name: 'settings',
    defaults: DEFAULTS,
  }) as unknown as ElectronStore

  return storeInstance
}

export async function initSettingsStore(): Promise<void> {
  const store = await getStore()
  cachedSettings = {
    vaultPath: store.get('vaultPath', DEFAULTS.vaultPath),
    themeMode: store.get('themeMode', DEFAULTS.themeMode),
    globalHotkey: store.get('globalHotkey', DEFAULTS.globalHotkey),
    autosaveIntervalMs: store.get('autosaveIntervalMs', DEFAULTS.autosaveIntervalMs),
    trashAutoEmptyDays: store.get('trashAutoEmptyDays', DEFAULTS.trashAutoEmptyDays),
    language: store.get('language', DEFAULTS.language),
    minimizeToTray: store.get('minimizeToTray', DEFAULTS.minimizeToTray),
    startOnBoot: store.get('startOnBoot', DEFAULTS.startOnBoot),
  }
}

export function getSettings(): AppSettings {
  if (cachedSettings === null) {
    throw new Error('settingsStore not initialized — call initSettingsStore() first')
  }
  return cachedSettings
}

export function getSettingsSync(): AppSettings {
  return getSettings()
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  const store = await getStore()
  const current = getSettings()
  const updated = { ...current, ...patch }

  for (const key of Object.keys(patch) as Array<keyof AppSettings>) {
    store.set(key, updated[key] as AppSettings[typeof key])
  }

  cachedSettings = updated
}
