import { globalShortcut, Notification } from 'electron'

let currentHotkey: string = 'Ctrl+Shift+N'

export function getCurrentHotkey(): string {
  return currentHotkey
}

export function registerGlobalHotkey(
  send: (channel: string, ...args: unknown[]) => void,
  onNewNote?: () => void,
  accelerator?: string
): boolean {
  const hotkey = accelerator ?? currentHotkey
  const registered = globalShortcut.register(hotkey, () => {
    send('hotkey:newNote')
    onNewNote?.()
  })

  if (registered) {
    currentHotkey = hotkey
  } else {
    new Notification({
      title: 'AnotaAqui',
      body: `O atalho global ${hotkey} não pôde ser registrado. Outro programa está usando este atalho.`,
    }).show()
    send('hotkey:registrationFailed', hotkey)
  }

  return registered
}

export function reregisterGlobalHotkey(
  newAccelerator: string,
  send: (channel: string, ...args: unknown[]) => void,
  onNewNote?: () => void
): boolean {
  const oldHotkey = currentHotkey
  globalShortcut.unregister(oldHotkey)

  const handler = () => {
    send('hotkey:newNote')
    onNewNote?.()
  }

  const registered = globalShortcut.register(newAccelerator, handler)

  if (registered) {
    currentHotkey = newAccelerator
    return true
  }

  // Failed — fire event and attempt to restore old hotkey
  send('hotkey:registrationFailed', newAccelerator)
  new Notification({
    title: 'AnotaAqui',
    body: `O atalho global ${newAccelerator} não pôde ser registrado. Outro programa está usando este atalho.`,
  }).show()
  // Best-effort restore
  globalShortcut.register(oldHotkey, handler)
  // currentHotkey stays as oldHotkey (already set)
  return false
}
