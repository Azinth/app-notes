import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { diffWords } from 'diff'
import styles from './ConflictDialog.module.css'

type Props = {
  myVersion: string
  theirVersion: string
  onKeepMine: () => void
  onLoadTheirs: () => void
  onClose: () => void
}

export function ConflictDialog({ myVersion, theirVersion, onKeepMine, onLoadTheirs, onClose }: Props) {
  const { t } = useTranslation()
  const [showDiff, setShowDiff] = useState(false)

  const diffResult = showDiff ? diffWords(theirVersion, myVersion) : null

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.dialog}>
        <h2 className={styles.title}>{t('editor.conflict.title')}</h2>

        {showDiff && diffResult ? (
          <div className={styles.diffView}>
            {diffResult.map((part, i) => (
              <span
                key={i}
                className={
                  part.added
                    ? styles.diffAdded
                    : part.removed
                    ? styles.diffRemoved
                    : styles.diffUnchanged
                }
              >
                {part.value}
              </span>
            ))}
          </div>
        ) : null}

        <div className={styles.actions}>
          <button type="button" onClick={onKeepMine} className={styles.actionButton}>
            {t('editor.conflict.keepMine')}
          </button>
          <button type="button" onClick={onLoadTheirs} className={styles.actionButton}>
            {t('editor.conflict.loadTheirs')}
          </button>
          <button
            type="button"
            onClick={() => setShowDiff(v => !v)}
            className={styles.actionButton}
          >
            {showDiff ? t('editor.conflict.closeDiff') : t('editor.conflict.viewDiff')}
          </button>
        </div>
      </div>
    </div>
  )
}
