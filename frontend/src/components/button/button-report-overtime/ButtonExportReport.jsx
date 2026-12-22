import { useCallback, useState } from 'react'

import DrawerExportReport from '../../Dialog/dialog-report-overtime/DrawerExportReport.jsx'
import { Download } from '../../template/TemplateIcons.jsx'

function ButtonExportReport({ className = '', children = 'Export', searchQuery = '', iconSize = 18 }) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const handleClose = useCallback(() => setIsDrawerOpen(false), [])

  return (
    <>
      <button
        type="button"
        className={['users-table-card__action report-export-button', className].filter(Boolean).join(' ')}
        onClick={() => setIsDrawerOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isDrawerOpen}
      >
        <Download size={iconSize} aria-hidden="true" />
        <span>{children}</span>
      </button>

      <DrawerExportReport isOpen={isDrawerOpen} searchQuery={searchQuery} onClose={handleClose} />
    </>
  )
}

export default ButtonExportReport
