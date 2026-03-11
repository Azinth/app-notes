// @vitest-environment jsdom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import i18next from 'i18next'
import enUS from '../../src/renderer/i18n/locales/en-US.json'
import { Editor } from '../../src/renderer/components/Editor'
import { useNoteStore } from '../../src/renderer/store/noteStore'

const noteBody = '```ts\nconst answer = 42\nconsole.log(answer)\n```'

function createI18n() {
  const instance = i18next.createInstance()
  void instance.use(initReactI18next).init({
    lng: 'en-US',
    fallbackLng: 'en-US',
    resources: {
      'en-US': { translation: enUS },
    },
    interpolation: {
      escapeValue: false,
    },
  })
  return instance
}

describe('Editor code block copy affordance', () => {
  const clipboardWriteText = vi.fn()

  beforeEach(() => {
    useNoteStore.setState({
      notes: [],
      selectedNoteId: 'note-1',
      isLoading: false,
      currentBody: null,
    })

    Object.defineProperty(window, 'api', {
      configurable: true,
      value: {
        notes: {
          get: vi.fn().mockResolvedValue({ body: noteBody }),
          update: vi.fn().mockResolvedValue(undefined),
          list: vi.fn().mockResolvedValue([]),
          create: vi.fn().mockResolvedValue({ id: 'note-1' }),
        },
        locale: {
          get: vi.fn().mockResolvedValue('en-US'),
        },
        on: vi.fn().mockReturnValue(vi.fn()),
      },
    })

    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: clipboardWriteText,
      },
    })
  })

  afterEach(() => {
    clipboardWriteText.mockReset()
  })

  it('renders a stable copy control on the code block wrapper', async () => {
    const i18n = createI18n()

    render(
      <I18nextProvider i18n={i18n}>
        <Editor />
      </I18nextProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('code-block-container')).not.toBeNull()
    })

    expect(
      screen.getByRole('button', {
        name: 'Copy code block',
      }),
    ).not.toBeNull()
  })

  it('copies only the current code block contents to the clipboard', async () => {
    const i18n = createI18n()

    render(
      <I18nextProvider i18n={i18n}>
        <Editor />
      </I18nextProvider>,
    )

    const copyButton = await screen.findByRole('button', {
      name: 'Copy code block',
    })

    fireEvent.click(copyButton)

    await waitFor(() => {
      expect(clipboardWriteText).toHaveBeenCalledWith('const answer = 42\nconsole.log(answer)')
    })
  })
})
