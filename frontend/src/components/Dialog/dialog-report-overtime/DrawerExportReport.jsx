import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

import api from '../../../services/api.js'
import Dropdown from '../../forms/dropdown/Dropdown.jsx'
import DropdownSearch from '../../forms/dropdown/DropdownSearch.jsx'
import { Download, XClose } from '../../template/TemplateIcons.jsx'

const EMPTY_EXPORT_FILTERS = {
  departmentId: '',
  requestDateFrom: '',
  requestDateTo: '',
  compensationTypeId: '',
  status: '',
}

const DEFAULT_STATUSES = ['SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELED']

function toTitleCase(value) {
  const text = String(value ?? '').toLowerCase()

  return text.charAt(0).toUpperCase() + text.slice(1)
}

function createOptions(rows = []) {
  return rows
    .filter((row) => row?.id !== null && row?.id !== undefined)
    .map((row) => ({
      value: String(row.id),
      label: String(row.name || row.code || row.id),
    }))
    .sort((first, second) => first.label.localeCompare(second.label, 'id'))
}

function getTodayDate() {
  const now = new Date()
  const offsetDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000)

  return offsetDate.toISOString().slice(0, 10)
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function DrawerExportReport({ isOpen = false, searchQuery = '', onClose }) {
  const [filters, setFilters] = useState(EMPTY_EXPORT_FILTERS)
  const [options, setOptions] = useState({ departments: [], compensations: [], statuses: [] })
  const [isLoadingOptions, setIsLoadingOptions] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    let isMounted = true

    const loadOptions = async () => {
      setIsLoadingOptions(true)

      try {
        const response = await api.overtimeReports.exportOptions()
        const data = response?.data ?? response ?? {}

        if (!isMounted) {
          return
        }

        setOptions({
          departments: createOptions(data.departments),
          compensations: createOptions(data.compensation_types),
          statuses: Array.isArray(data.statuses) && data.statuses.length
            ? data.statuses
            : DEFAULT_STATUSES,
        })
      } catch (error) {
        if (isMounted) {
          setOptions({ departments: [], compensations: [], statuses: DEFAULT_STATUSES })
          setErrorMessage(error?.message || 'Gagal memuat opsi filter export.')
        }
      } finally {
        if (isMounted) {
          setIsLoadingOptions(false)
        }
      }
    }

    loadOptions()

    return () => {
      isMounted = false
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isExporting) {
        onClose?.()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isExporting, isOpen, onClose])

  const statusOptions = useMemo(
    () => [
      { value: '', label: 'Semua status' },
      ...options.statuses.map((status) => ({ value: status, label: toTitleCase(status) })),
    ],
    [options.statuses],
  )

  const updateFilter = (filterName) => (value) => {
    setErrorMessage('')
    setFilters((currentFilters) => {
      const nextFilters = { ...currentFilters, [filterName]: value }

      if (
        filterName === 'requestDateFrom' &&
        nextFilters.requestDateTo &&
        value &&
        nextFilters.requestDateTo < value
      ) {
        nextFilters.requestDateTo = value
      }

      return nextFilters
    })
  }

  const handleReset = () => {
    setFilters(EMPTY_EXPORT_FILTERS)
    setErrorMessage('')
  }

  const handleClose = () => {
    if (!isExporting) {
      onClose?.()
    }
  }

  const handleExport = async () => {
    setIsExporting(true)
    setErrorMessage('')

    try {
      const blob = await api.overtimeReports.exportCsv({
        type: 'history',
        search: searchQuery,
        department_id: filters.departmentId,
        request_date_from: filters.requestDateFrom,
        request_date_to: filters.requestDateTo,
        compensation_type_id: filters.compensationTypeId,
        status: filters.status,
      })

      downloadBlob(blob, `overtime-report-${getTodayDate()}.csv`)
      onClose?.()
    } catch (error) {
      const detail = error?.data?.errors ? Object.values(error.data.errors)[0] : ''
      setErrorMessage(detail || error?.message || 'Gagal export report overtime.')
    } finally {
      setIsExporting(false)
    }
  }

  if (!isOpen || typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <div className="report-export-drawer-overlay" role="presentation" onClick={handleClose}>
      <aside
        className="report-export-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-export-drawer-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dashboard-popup__header report-export-drawer__header">
          <div>
            <p className="dashboard-popup__eyebrow">Report Overtime</p>
            <h2 className="dashboard-popup__title" id="report-export-drawer-title">
              Export Data
            </h2>
          </div>

          <button
            type="button"
            className="dashboard-popup__close"
            aria-label="Tutup drawer export"
            onClick={handleClose}
            disabled={isExporting}
          >
            <XClose size={18} />
          </button>
        </div>

        <div className="report-export-drawer__body">
          <p className="report-export-drawer__hint">
            Pilih filter data yang ingin di-export. Kosongkan filter untuk export semua data.
          </p>

          <DropdownSearch
            id="report-export-department"
            label="Department"
            value={filters.departmentId}
            options={[{ value: '', label: 'Semua department' }, ...options.departments]}
            placeholder={isLoadingOptions ? 'Memuat department...' : 'Semua department'}
            searchPlaceholder="Cari department..."
            disabled={isExporting}
            onChange={updateFilter('departmentId')}
          />

          <div className="report-export-drawer__field">
            <label className="form-control__label" htmlFor="report-export-request-date-from">
              <span>Tanggal pengajuan</span>
            </label>
            <div className="approval-overtime-filter-date">
              <input
                id="report-export-request-date-from"
                className="approval-overtime-filter-date__input"
                type="date"
                value={filters.requestDateFrom}
                max={filters.requestDateTo || undefined}
                disabled={isExporting}
                onChange={(event) => updateFilter('requestDateFrom')(event.target.value)}
                aria-label="Tanggal pengajuan dari"
              />
              <span className="approval-overtime-filter-date__separator">s/d</span>
              <input
                className="approval-overtime-filter-date__input"
                type="date"
                value={filters.requestDateTo}
                min={filters.requestDateFrom || undefined}
                disabled={isExporting}
                onChange={(event) => updateFilter('requestDateTo')(event.target.value)}
                aria-label="Tanggal pengajuan sampai"
              />
            </div>
          </div>

          <Dropdown
            id="report-export-compensation"
            label="Kompensasi"
            value={filters.compensationTypeId}
            options={[{ value: '', label: 'Semua kompensasi' }, ...options.compensations]}
            disabled={isExporting}
            onChange={updateFilter('compensationTypeId')}
          />

          <Dropdown
            id="report-export-status"
            label="Status"
            value={filters.status}
            options={statusOptions}
            disabled={isExporting}
            onChange={updateFilter('status')}
          />

          {errorMessage ? (
            <p className="register-user-popup__hint report-export-drawer__error" role="alert">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <div className="report-export-drawer__footer">
          <button
            type="button"
            className="report-export-drawer__reset"
            onClick={handleReset}
            disabled={isExporting}
          >
            Reset
          </button>
          <button
            type="button"
            className="users-table-card__action report-export-drawer__submit"
            onClick={handleExport}
            disabled={isExporting}
          >
            <Download size={18} aria-hidden="true" />
            <span>{isExporting ? 'Mengexport...' : 'Export CSV'}</span>
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  )
}

export default DrawerExportReport
