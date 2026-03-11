import { app, dialog } from 'electron'
import type { BrowserWindow } from 'electron'

export function initUpdater(getWindow: () => BrowserWindow | null): void {
  if (!app.isPackaged) return

  // Lazy import to avoid requiring electron-updater in dev/test environments
  void (async () => {
    const { autoUpdater } = await import('electron-updater')

    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true

    autoUpdater.on('update-available', (info) => {
      const win = getWindow()
      const options = {
        type: 'info' as const,
        title: 'AnotaAqui',
        message: `Nova versão disponível: ${info.version}`,
        detail: 'Deseja baixar a atualização agora?',
        buttons: ['Baixar', 'Depois'],
        defaultId: 0,
      }
      const promise = win
        ? dialog.showMessageBox(win, options)
        : dialog.showMessageBox(options)
      promise.then(({ response }) => {
        if (response === 0) {
          autoUpdater.downloadUpdate().catch(console.error)
        }
      }).catch(console.error)
    })

    autoUpdater.on('update-downloaded', () => {
      const win = getWindow()
      const options = {
        type: 'info' as const,
        title: 'AnotaAqui',
        message: 'Atualização pronta',
        detail: 'A atualização foi baixada. Reinicie o aplicativo para instalar.',
        buttons: ['Reiniciar agora', 'Depois'],
        defaultId: 0,
      }
      const promise = win
        ? dialog.showMessageBox(win, options)
        : dialog.showMessageBox(options)
      promise.then(({ response }) => {
        if (response === 0) {
          autoUpdater.quitAndInstall()
        }
      }).catch(console.error)
    })

    autoUpdater.on('error', (err) => {
      console.error('[updater]', err.message)
    })

    autoUpdater.checkForUpdates().catch(console.error)
  })()
}
