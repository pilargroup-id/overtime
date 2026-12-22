import { useEffect } from 'react'
import { createPortal } from 'react-dom'

import { XClose } from '../template/TemplateIcons.jsx'

function DrawerFilter({
  isOpen = false,
  eyebrow = 'Filter',
  title = 'Filter Data',
  onClose,
  onReset,
  children,
}) {
  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen || typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <div className="filter-drawer-overlay" role="presentation" onClick={onClose}>
      <aside
        className="filter-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-drawer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dashboard-popup__header filter-drawer__header">
          <div>
            <p className="dashboard-popup__eyebrow">{eyebrow}</p>
            <h2 className="dashboard-popup__title" id="filter-drawer-title">
              {title}
            </h2>
          </div>

          <button
            type="button"
            className="dashboard-popup__close"
            aria-label="Tutup filter"
            onClick={onClose}
          >
            <XClose size={18} />
          </button>
        </div>

        <div className="filter-drawer__body">{children}</div>

        <div className="filter-drawer__footer">
          {onReset ? (
            <button type="button" className="report-export-drawer__reset" onClick={onReset}>
              Reset
            </button>
          ) : null}
          <button
            type="button"
            className="users-table-card__action filter-drawer__submit"
            onClick={onClose}
          >
            <span>Tutup</span>
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  )
}

export default DrawerFilter
