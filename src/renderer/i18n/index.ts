import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import enUS from './locales/en-US.json'
import ptBR from './locales/pt-BR.json'

function resolveLocale(locale: string): 'en-US' | 'pt-BR' {
  return locale.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en-US'
}

export async function initI18n(): Promise<void> {
  if (i18n.isInitialized) {
    return
  }

  // Read stored settings language override first (fixes Pitfall 5 — language reverts after restart)
  const settings = await window.api.settings.get()
  const osLocale = await window.api.locale.get()
  const lang: string = (settings as { language?: string }).language ?? osLocale

  await i18n.use(initReactI18next).init({
    lng: resolveLocale(lang),
    fallbackLng: 'en-US',
    resources: {
      'en-US': { translation: enUS },
      'pt-BR': { translation: ptBR },
    },
    interpolation: {
      escapeValue: false,
    },
  })

  // Subscribe to language changes from settings panel
  window.api.on('settings:languageChanged', (newLang: string) => {
    void i18n.changeLanguage(resolveLocale(newLang))
  })
}
