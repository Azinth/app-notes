// @vitest-environment jsdom
import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import i18next from 'i18next'
import enUS from '../../src/renderer/i18n/locales/en-US.json'
import { Toolbar } from '../../src/renderer/components/Toolbar'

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

describe('Toolbar block controls', () => {
  it('wires the horizontal-rule button to the editor command chain', () => {
    const run = vi.fn()
    const setHorizontalRule = vi.fn(() => ({ run }))
    const focus = vi.fn(() => ({ setHorizontalRule }))
    const chain = vi.fn(() => ({ focus }))

    const editor = {
      chain,
      isActive: vi.fn(() => false),
      on: vi.fn(),
      off: vi.fn(),
      state: {},
      view: {},
    }

    render(
      <I18nextProvider i18n={createI18n()}>
        <Toolbar editor={editor as never} />
      </I18nextProvider>,
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Horizontal rule',
      }),
    )

    expect(chain).toHaveBeenCalled()
    expect(focus).toHaveBeenCalled()
    expect(setHorizontalRule).toHaveBeenCalled()
    expect(run).toHaveBeenCalled()
  })
})
