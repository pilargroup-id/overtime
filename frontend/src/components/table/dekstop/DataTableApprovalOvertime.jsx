import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'

import api from '../../../services/api.js'
import DataTable, {
  DataTableIdentity,
  DataTableStatus,
} from '../DataTable.jsx'

// import-button
import ButtonApprove from '../../button/button-approval-overtime/ButtonApprove.jsx'
import ButtonReject from '../../button/button-approval-overtime/ButtonReject.jsx'

// import-dialog
import DialogValidationApproveRO from '../../Dialog/dialog-approval-overtime/DialogValidationApproveRO.jsx'

// import-timeline
import TimelineHorizontal from '../../timeline/TimelineHorizontal.jsx'

function ButtonApproveWithLabel(props) {
  return <ButtonApprove {...props} showLabel />
}

function ButtonRejectWithLabel(props) {
  return <ButtonReject {...props} showLabel />
}

const DEFAULT_PAGE_SIZE = 25
const PAGE_SIZE_OPTIONS = [25, 50, 100]
const APPROVABLE_REQUEST_STATUS = 'SUBMITTED'
const TABLE_MODES = {
  APPROVAL: 'approval',
  HISTORY: 'history',
}

function noop() {}

function normalizeResponseRows(responseData) {
  if (Array.isArray(responseData)) {
    return responseData
  }

  if (Array.isArray(responseData?.data)) {
    return responseData.data
  }

  if (Array.isArray(responseData?.rows)) {
    return responseData.rows
  }

  if (Array.isArray(responseData?.results)) {
    return responseData.results
  }

  return []
}

function normalizeResponseMeta(responseData, fallbackRowsLength, pageSize) {
  const meta = responseData?.meta ?? {}

  return {
    total: Number(meta.total ?? fallbackRowsLength),
    totalPages: Math.max(1, Number(meta.totalPages ?? Math.ceil(fallbackRowsLength / pageSize))),
  }
}

function formatValue(value) {
  const displayValue = String(value ?? '').trim()

  return displayValue || '-'
}

function formatDate(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return formatValue(value)
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function formatDateTime(value) {
  if (!value) {
    return '-'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return formatValue(value)
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatTime(value) {
  return String(value ?? '').slice(0, 5) || '-'
}

function formatDuration(totalMinutes) {
  const minutes = Number(totalMinutes)

  if (!Number.isFinite(minutes) || minutes <= 0) {
    return '-'
  }

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (hours && remainingMinutes) {
    return `${hours}j ${remainingMinutes}m`
  }

  if (hours) {
    return `${hours}j`
  }

  return `${remainingMinutes}m`
}

function getNestedValue(source, path) {
  return path.split('.').reduce((value, key) => value?.[key], source)
}

function formatSubmittedBy(row) {
  const submittedByFields = [
    'submitted_by_name',
    'submittedBy.name',
    'submitted_by_username',
    'submittedBy.username',
    'submitted_by_email',
    'submittedBy.email',
  ]

  for (const field of submittedByFields) {
    const value = getNestedValue(row, field)

    if (String(value ?? '').trim()) {
      return formatValue(value)
    }
  }

  return '-'
}

function formatSubmittedByMeta(row) {
  const submittedByMetaFields = [
    'submitted_by_email',
    'submittedBy.email',
    'submitted_by_username',
    'submittedBy.username',
  ]

  for (const field of submittedByMetaFields) {
    const value = getNestedValue(row, field)

    if (String(value ?? '').trim()) {
      return formatValue(value)
    }
  }

  return ''
}

function formatNumber(value) {
  const numberValue = Number(value)

  if (!Number.isFinite(numberValue)) {
    return null
  }

  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(numberValue)
}

function getCompensationName(row, compensationTypeMap) {
  const compensationNameFields = [
    'compensation_name',
    'compensation_type_name',
    'compensationType.name',
    'compensationType.code',
    'compensation_type.name',
    'compensation_type.code',
  ]

  for (const field of compensationNameFields) {
    const value = getNestedValue(row, field)

    if (String(value ?? '').trim()) {
      return formatValue(value)
    }
  }

  const mappedName = compensationTypeMap.get(String(row.compensation_type_id))

  return mappedName ? formatValue(mappedName) : formatValue(row.compensation_type_id)
}

function getCompensationLeaveDays(row) {
  const leaveDays =
    row?.final_compensation_leave_days ??
    row?.compensation_leave_days_snapshot ??
    row?.compensation_leave_days

  const numberValue = Number(leaveDays)

  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : null
}

function getCompensationMultiplier(row) {
  const multiplier = Number(row?.compensation_multiplier)

  return Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1
}

function getCompensationBaseAmount(row) {
  const baseAmount = row?.compensation_amount_snapshot ?? row?.compensation_amount

  const numberValue = Number(baseAmount)

  return Number.isFinite(numberValue) ? numberValue : null
}

function getFinalCompensationAmount(row) {
  const finalAmount = Number(row?.final_compensation_amount)

  if (Number.isFinite(finalAmount)) {
    return finalAmount
  }

  const baseAmount = getCompensationBaseAmount(row)

  return baseAmount !== null ? baseAmount * getCompensationMultiplier(row) : null
}

function formatCompensation(row, compensationTypeMap) {
  const name = getCompensationName(row, compensationTypeMap)
  const leaveDays = getCompensationLeaveDays(row)

  if (leaveDays !== null) {
    return `${name} (${formatNumber(leaveDays)} hari)`
  }

  const amount = getFinalCompensationAmount(row)

  if (amount !== null && amount > 0) {
    return `${name} (Rp${formatNumber(amount)})`
  }

  return name
}

function getRequestStatus(row) {
  const requestStatus = row?.request_status ?? row?.overtime_request_status ?? row?.request?.status

  if (requestStatus) {
    return requestStatus
  }

  const status = String(row?.status ?? '').toUpperCase()

  return ['SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELED'].includes(status) ? row.status : ''
}

function getApprovalStatus(row) {
  const approvalStatus = row?.approval_status ?? row?.approval?.status

  if (approvalStatus) {
    return approvalStatus
  }

  const status = String(row?.status ?? '').toUpperCase()

  return ['PENDING', 'APPROVED', 'REJECTED', 'CANCELED'].includes(status) ? row.status : ''
}

function normalizeStatus(value) {
  return String(value ?? '').trim().toUpperCase()
}

function getApprovalId(row) {
  return row?.approval_id ?? row?.id
}

function getApprovalRowId(row, index) {
  return row.id ?? row.approval_id ?? row.request_id ?? index
}

function getApprovalTimeValue(row) {
  return row?.acted_at ?? row?.approved_at ?? row?.rejected_at ?? row?.updated_at ?? null
}

function getApprovalProgressTimelineSteps(row) {
  const approvalStatus = getApprovalStatus(row)
  const requestStatus = getRequestStatus(row)

  return [
    {
      key: 'submitted',
      title: 'Diajukan',
      description: formatSubmittedBy(row),
      status: 'Submitted',
      variant: 'active',
    },
    {
      key: 'approval',
      title: `Approval Level ${formatValue(row.approval_level)}`,
      description: formatValue(row.approver_name_snapshot),
      status: formatValue(approvalStatus),
      variant: getStatusVariant(approvalStatus),
    },
    {
      key: 'result',
      title: 'Hasil Akhir',
      description: formatDateTime(getApprovalTimeValue(row)),
      status: formatValue(requestStatus),
      variant: getStatusVariant(requestStatus),
    },
  ]
}

function getResultSectionFields(row) {
  return [
    { label: 'Task', value: formatValue(row.task_description) },
    { label: 'Result', value: formatValue(row.result_description) },
    { label: 'Talenta Status', value: formatValue(row.talenta_status) },
    { label: 'Note', value: formatValue(row.note) },
  ]
}

function getMobileOverviewFields(row, compensationTypeMap) {
  return [
    { label: 'Department', value: formatValue(row.department_name_snapshot) },
    { label: 'Company', value: formatValue(row.company_name_snapshot) },
    { label: 'Day Type', value: formatValue(row.day_type) },
    { label: 'Approval Time', value: formatDateTime(getApprovalTimeValue(row)) },
    { label: 'Compensation', value: formatCompensation(row, compensationTypeMap) },
    { label: 'Submitted By', value: formatSubmittedBy(row) },
  ]
}

function getStatusVariant(status) {
  const normalizedStatus = String(status ?? '').toUpperCase()

  if (normalizedStatus === 'APPROVED') {
    return 'active'
  }

  if (normalizedStatus === 'SUBMITTED' || normalizedStatus === 'PENDING') {
    return 'pending'
  }

  if (normalizedStatus === 'REJECTED' || normalizedStatus === 'CANCELED') {
    return 'inactive'
  }

  return 'app'
}

function isPendingRow(row) {
  const approvalStatus = normalizeStatus(getApprovalStatus(row))
  const requestStatus = normalizeStatus(getRequestStatus(row))
  const finalStatuses = ['APPROVED', 'REJECTED', 'CANCELED']

  if (finalStatuses.includes(approvalStatus) || finalStatuses.includes(requestStatus)) {
    return false
  }

  return approvalStatus === 'PENDING' || requestStatus === 'SUBMITTED' || !approvalStatus
}

function isSubmittedRequestRow(row) {
  return normalizeStatus(getRequestStatus(row)) === APPROVABLE_REQUEST_STATUS
}

function getPaginationSummary(firstItem, lastItem, totalItems) {
  if (totalItems === 0) {
    return '0 dari 0 approval'
  }

  return `${firstItem}-${lastItem} dari ${totalItems} approval`
}

function DataTableSelectionCheckbox({
  checked,
  indeterminate = false,
  disabled = false,
  ariaLabel,
  onChange,
}) {
  const checkboxRef = useRef(null)

  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = indeterminate
    }
  }, [indeterminate])

  return (
    <input
      ref={checkboxRef}
      type="checkbox"
      className="approval-overtime-table__checkbox"
      checked={checked}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={(event) => event.stopPropagation()}
      onChange={onChange}
    />
  )
}

function createColumns(
  compensationTypeMap,
  {
    showSelection,
    selectedApprovalIds,
    isAllCurrentPageSelected,
    isSomeCurrentPageSelected,
    hasCurrentPageRows,
    onToggleAllCurrentPage,
    onToggleRow,
  },
) {
  return [
    ...(showSelection
      ? [
          {
            key: 'select',
            header: (
              <DataTableSelectionCheckbox
                checked={isAllCurrentPageSelected}
                indeterminate={isSomeCurrentPageSelected}
                disabled={!hasCurrentPageRows}
                ariaLabel="Pilih semua approval overtime di halaman ini"
                onChange={(event) => onToggleAllCurrentPage(event.target.checked)}
              />
            ),
            headerClassName: 'approval-overtime-table__select-header',
            cellClassName: 'approval-overtime-table__select-cell',
            headerStyle: { width: '30px', minWidth: '30px', textAlign: 'center' },
            cellStyle: { width: '30px', minWidth: '30px', textAlign: 'center' },
            render: (row, index) => {
              const rowId = String(getApprovalRowId(row, index))
              const isSelectable = isPendingRow(row) && Boolean(getApprovalId(row))

              return (
                <DataTableSelectionCheckbox
                  checked={selectedApprovalIds.has(rowId)}
                  disabled={!isSelectable}
                  ariaLabel={`Pilih approval overtime ${formatValue(row.request_number)}`}
                  onChange={(event) => onToggleRow(row, index, event.target.checked)}
                />
              )
            },
          },
        ]
      : []),
    {
      key: 'request',
      header: 'Request',
      headerClassName: 'approval-overtime-table__request-header',
      cellClassName: 'approval-overtime-table__request-cell',
      headerStyle: { width: '23%' },
      cellStyle: { width: '23%' },
      render: (row) => (
        <DataTableIdentity
          title={formatValue(row.employee_name_snapshot)}
          subtitle={formatValue(row.request_number)}
        />
      ),
    },
    {
      key: 'department',
      header: 'Department & Company',
      headerStyle: { width: '15%' },
      cellStyle: { width: '15%' },
      render: (row) => (
        <DataTableIdentity
          title={formatValue(row.department_name_snapshot)}
          subtitle={formatValue(row.company_name_snapshot)}
        />
      ),
    },
    {
      key: 'dayType',
      header: 'Day Type',
      headerStyle: { width: '10%' },
      render: (row) => formatValue(row.day_type),
    },
    {
      key: 'workDate',
      header: 'Work Date',
      headerStyle: { width: '15%' },
      cellStyle: { width: '15%' },
      render: (row) => formatDate(row.work_date),
    },
    {
      key: 'timeDuration',
      header: 'Time & Duration',
      headerStyle: { width: '15%' },
      cellStyle: { width: '15%' },
      render: (row) =>
        `${formatTime(row.start_time)} - ${formatTime(row.end_time)} (${formatDuration(
          row.total_minutes,
        )})`,
    },
    {
      key: 'approvalTime',
      header: 'Approval Time',
      headerStyle: { width: '16%' },
      cellStyle: { width: '16%' },
      render: (row) => formatDateTime(getApprovalTimeValue(row)),
    },
    {
      key: 'compensation',
      header: 'Compensation',
      headerStyle: { width: '10%' },
      render: (row) => formatCompensation(row, compensationTypeMap),
    },
    {
      key: 'submittedBy',
      header: 'Submitted By',
      headerStyle: { width: '13%' },
      cellStyle: { width: '13%' },
      render: (row) => (
        <DataTableIdentity
          title={formatSubmittedBy(row)}
          subtitle={formatSubmittedByMeta(row)}
        />
      ),
    },
    {
      key: 'status',
      header: 'Status',
      headerStyle: { width: '22%' },
      cellStyle: { width: '22%' },
      render: (row) => (
        <DataTableStatus inline variant={getStatusVariant(getRequestStatus(row))}>
          {formatValue(getRequestStatus(row))}
        </DataTableStatus>
      ),
    },
  ]
}

const DataTableApprovalOvertime = forwardRef(function DataTableApprovalOvertime(
  {
    searchQuery = '',
    filters = {},
    mode = TABLE_MODES.APPROVAL,
    tableLabel = 'Approval Overtime table',
    refreshKey = 0,
    onSelectionChange = noop,
  },
  ref,
) {
  const [approvalRows, setApprovalRows] = useState([])
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [processingApprovalAction, setProcessingApprovalAction] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [errorMessage, setErrorMessage] = useState('')
  const [compensationTypeMap, setCompensationTypeMap] = useState(() => new Map())
  const [selectedApprovalIds, setSelectedApprovalIds] = useState(() => new Set())
  const [approvalDialog, setApprovalDialog] = useState({
    action: 'approve',
    request: null,
    requests: [],
    errorMessage: '',
  })
  const isHistoryMode = mode === TABLE_MODES.HISTORY
  const showSelection = !isHistoryMode

  useEffect(() => {
    setCurrentPage(1)
    setSelectedApprovalIds(new Set())
  }, [mode, searchQuery])

  const selectableApprovalRows = useMemo(
    () =>
      showSelection
        ? approvalRows
            .map((row, index) => ({ row, index, rowId: String(getApprovalRowId(row, index)) }))
            .filter(({ row }) => isPendingRow(row) && Boolean(getApprovalId(row)))
        : [],
    [approvalRows, showSelection],
  )
  const currentPageApprovalIds = useMemo(
    () => selectableApprovalRows.map(({ rowId }) => rowId),
    [selectableApprovalRows],
  )

  useEffect(() => {
    const currentPageIdSet = new Set(currentPageApprovalIds)

    setSelectedApprovalIds((currentSelectedIds) => {
      const nextSelectedIds = new Set(
        [...currentSelectedIds].filter((approvalId) => currentPageIdSet.has(approvalId)),
      )

      return nextSelectedIds.size === currentSelectedIds.size
        ? currentSelectedIds
        : nextSelectedIds
    })
  }, [currentPageApprovalIds])

  useEffect(() => {
    let isMounted = true

    const loadCompensationTypes = async () => {
      try {
        const response = await api.overtimeRequests.compensationOptions()
        const rows = normalizeResponseRows(response)
        const nextMap = new Map()

        rows.forEach((compensationType) => {
          if (compensationType?.id === undefined || compensationType?.id === null) {
            return
          }

          nextMap.set(
            String(compensationType.id),
            compensationType.name ?? compensationType.code ?? compensationType.id,
          )
        })

        if (isMounted) {
          setCompensationTypeMap(nextMap)
        }
      } catch {
        if (isMounted) {
          setCompensationTypeMap(new Map())
        }
      }
    }

    loadCompensationTypes()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const loadApprovals = async () => {
      setIsLoading(true)
      setErrorMessage('')

      try {
        const response = await api.overtimeApprovals.list({
          page: currentPage,
          limit: pageSize,
          search: searchQuery,
          ...(isHistoryMode ? {} : { request_status: APPROVABLE_REQUEST_STATUS }),
          request_id: filters.requestId,
          day_type: filters.dayType,
          work_date_from: filters.workDateFrom,
          work_date_to: filters.workDateTo,
          compensation_type_id: filters.compensationTypeId,
          submitted_by: filters.submittedBy,
        })

        if (!isMounted) {
          return
        }

        const rows = normalizeResponseRows(response)
        const displayRows = isHistoryMode
          ? rows.filter((row) => !isPendingRow(row))
          : rows.filter(isSubmittedRequestRow)
        const meta = normalizeResponseMeta(response, displayRows.length, pageSize)
        const totalDisplayRows = displayRows.length === rows.length ? meta.total : displayRows.length

        setApprovalRows(displayRows)
        setTotalItems(totalDisplayRows)
        setTotalPages(
          displayRows.length === rows.length
            ? meta.totalPages
            : Math.max(1, Math.ceil(totalDisplayRows / pageSize)),
        )
      } catch (error) {
        if (!isMounted) {
          return
        }

        setApprovalRows([])
        setTotalItems(0)
        setTotalPages(1)
        setErrorMessage(error?.message || 'Gagal memuat data approval overtime.')
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadApprovals()

    return () => {
      isMounted = false
    }
  }, [currentPage, filters, isHistoryMode, pageSize, refreshKey, reloadKey, searchQuery])

  const handleOpenApprovalDialog = (row, action) => {
    if (!isPendingRow(row)) {
      setErrorMessage('Hanya approval dengan status PENDING dan request SUBMITTED yang bisa diproses.')
      return
    }

    const approvalId = getApprovalId(row)

    if (!approvalId) {
      setErrorMessage('Approval ID untuk row ini tidak ditemukan.')
      return
    }

    setErrorMessage('')
    setApprovalDialog({
      action,
      request: row,
      requests: [],
      errorMessage: '',
    })
  }

  const handleOpenBulkApprovalDialog = (action) => {
    const selectedRows = selectableApprovalRows
      .filter(({ rowId }) => selectedApprovalIds.has(rowId))
      .map(({ row }) => row)

    if (selectedRows.length === 0) {
      setErrorMessage('Pilih minimal satu approval overtime yang masih PENDING.')
      return
    }

    setErrorMessage('')
    setApprovalDialog({
      action,
      request: selectedRows[0] ?? null,
      requests: selectedRows,
      errorMessage: '',
    })
  }

  useImperativeHandle(ref, () => ({
    approveSelected: () => handleOpenBulkApprovalDialog('approve'),
    rejectSelected: () => handleOpenBulkApprovalDialog('reject'),
  }))

  const handleToggleAllCurrentPage = (checked) => {
    setSelectedApprovalIds(() => (checked ? new Set(currentPageApprovalIds) : new Set()))
  }

  const handleToggleApprovalRow = (row, index, checked) => {
    const rowId = String(getApprovalRowId(row, index))

    setSelectedApprovalIds((currentSelectedIds) => {
      const nextSelectedIds = new Set(currentSelectedIds)

      if (checked) {
        nextSelectedIds.add(rowId)
      } else {
        nextSelectedIds.delete(rowId)
      }

      return nextSelectedIds
    })
  }

  const handleCloseApprovalDialog = () => {
    if (processingApprovalAction) {
      return
    }

    setApprovalDialog({
      action: 'approve',
      request: null,
      requests: [],
      errorMessage: '',
    })
  }

  const handleConfirmApprovalAction = async (note) => {
    const row = approvalDialog.request
    const action = approvalDialog.action
    const bulkRows = approvalDialog.requests ?? []
    const isBulkAction = bulkRows.length > 1
    const approvalId = getApprovalId(row)

    if (!isBulkAction && !approvalId) {
      setApprovalDialog((currentDialog) => ({
        ...currentDialog,
        errorMessage: 'Approval ID untuk request ini tidak ditemukan.',
      }))
      return
    }

    const trimmedNote = String(note ?? '').trim()

    if (action === 'reject' && !trimmedNote) {
      setApprovalDialog((currentDialog) => ({
        ...currentDialog,
        errorMessage: 'Note wajib diisi sebelum melanjutkan approval.',
      }))
      return
    }

    if (isBulkAction) {
      const approvalIds = bulkRows.map(getApprovalId).filter(Boolean)

      if (approvalIds.length === 0) {
        setApprovalDialog((currentDialog) => ({
          ...currentDialog,
          errorMessage: 'Approval ID untuk request terpilih tidak ditemukan.',
        }))
        return
      }

      setProcessingApprovalAction(`bulk:${action}`)
      setErrorMessage('')
      setApprovalDialog((currentDialog) => ({
        ...currentDialog,
        errorMessage: '',
      }))

      try {
        await (action === 'approve'
          ? api.overtimeApprovals.bulkApprove({ ids: approvalIds })
          : api.overtimeApprovals.bulkReject({ ids: approvalIds, note: trimmedNote }))

        setSelectedApprovalIds(new Set())
        setApprovalDialog({
          action: 'approve',
          request: null,
          requests: [],
          errorMessage: '',
        })
        setReloadKey((key) => key + 1)
      } catch (error) {
        setApprovalDialog((currentDialog) => ({
          ...currentDialog,
          errorMessage:
            error?.message ||
            `Gagal ${action === 'approve' ? 'menyetujui' : 'menolak'} approval overtime.`,
        }))
      } finally {
        setProcessingApprovalAction('')
      }

      return
    }

    setProcessingApprovalAction(`${action}:${approvalId}`)
    setErrorMessage('')
    setApprovalDialog((currentDialog) => ({
      ...currentDialog,
      errorMessage: '',
    }))

    try {
      const response =
        action === 'approve'
          ? await api.overtimeApprovals.approve(approvalId)
          : await api.overtimeApprovals.reject(approvalId, { note: trimmedNote })

      const nextRow = response?.data ?? null

      // Backend hanya mengembalikan status FINAL request yang sebenarnya (bisa tetap
      // SUBMITTED untuk intermediate approval). Jangan menebak APPROVED/REJECTED di
      // client saat response tidak membawa data — biarkan refetch (setReloadKey di
      // bawah) yang mengoreksi baris ini.
      if (nextRow) {
        setApprovalRows((rows) =>
          rows.map((currentRow) =>
            String(getApprovalId(currentRow)) === String(approvalId)
              ? {
                  ...currentRow,
                  ...nextRow,
                  id: currentRow.id ?? nextRow.approval_id,
                  approval_id: nextRow.approval_id ?? currentRow.approval_id,
                  status: nextRow.approval_status ?? nextRow.status ?? currentRow.status,
                  request_status: nextRow.request_status ?? currentRow.request_status,
                  note: action === 'reject' ? trimmedNote : currentRow.note,
                  acted_at: nextRow.acted_at ?? nextRow.updated_at ?? new Date().toISOString(),
                }
              : currentRow,
          ),
        )
      }

      setApprovalDialog({
        action: 'approve',
        request: null,
        requests: [],
        errorMessage: '',
      })
      setSelectedApprovalIds((currentSelectedIds) => {
        const nextSelectedIds = new Set(currentSelectedIds)
        nextSelectedIds.delete(String(getApprovalRowId(row, 0)))
        nextSelectedIds.delete(String(approvalId))
        return nextSelectedIds
      })
      setReloadKey((key) => key + 1)
    } catch (error) {
      setApprovalDialog((currentDialog) => ({
        ...currentDialog,
        errorMessage:
          error?.message ||
          `Gagal ${action === 'approve' ? 'menyetujui' : 'menolak'} approval overtime.`,
      }))
    } finally {
      setProcessingApprovalAction('')
    }
  }

  const safeCurrentPage = Math.min(currentPage, totalPages)
  const firstItem = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1
  const lastItem = totalItems === 0 ? 0 : Math.min(firstItem + approvalRows.length - 1, totalItems)

  const pagination = useMemo(
    () => ({
      summary: getPaginationSummary(firstItem, lastItem, totalItems),
      currentPage: safeCurrentPage,
      totalPages,
      pageSize,
      pageSizeOptions: PAGE_SIZE_OPTIONS,
      pageSizeLabel: 'Tampilkan',
      pageSizeSuffix: 'baris',
      previousLabel: 'Sebelumnya',
      nextLabel: 'Berikutnya',
      ariaLabel: 'Approval overtime pagination',
      pageSizeAriaLabel: 'Jumlah approval overtime per halaman',
      onPrevious: () => setCurrentPage((page) => Math.max(1, page - 1)),
      onNext: () => setCurrentPage((page) => Math.min(totalPages, page + 1)),
      onSelect: setCurrentPage,
      onPageSizeChange: (nextPageSize) => {
        setPageSize(nextPageSize)
        setCurrentPage(1)
      },
    }),
    [firstItem, lastItem, pageSize, safeCurrentPage, totalItems, totalPages],
  )

  const emptyMessage = isLoading
    ? 'Memuat data approval overtime...'
    : errorMessage || 'Belum ada approval overtime untuk ditampilkan.'

  const selectedCurrentPageCount = currentPageApprovalIds.filter((approvalId) =>
    selectedApprovalIds.has(approvalId),
  ).length
  const hasCurrentPageRows = currentPageApprovalIds.length > 0
  const isAllCurrentPageSelected =
    hasCurrentPageRows && selectedCurrentPageCount === currentPageApprovalIds.length
  const isSomeCurrentPageSelected =
    selectedCurrentPageCount > 0 && selectedCurrentPageCount < currentPageApprovalIds.length

  useEffect(() => {
    onSelectionChange({
      count: selectedCurrentPageCount,
      isApproving: processingApprovalAction === 'bulk:approve',
      isRejecting: processingApprovalAction === 'bulk:reject',
    })
  }, [onSelectionChange, processingApprovalAction, selectedCurrentPageCount])

  const columns = useMemo(
    () =>
      createColumns(compensationTypeMap, {
        showSelection,
        selectedApprovalIds,
        isAllCurrentPageSelected,
        isSomeCurrentPageSelected,
        hasCurrentPageRows,
        onToggleAllCurrentPage: handleToggleAllCurrentPage,
        onToggleRow: handleToggleApprovalRow,
      }),
    [
      compensationTypeMap,
      hasCurrentPageRows,
      isAllCurrentPageSelected,
      isSomeCurrentPageSelected,
      selectedApprovalIds,
      showSelection,
    ],
  )

  const approvalRowActions = isHistoryMode
    ? []
    : [
        {
          key: 'approve',
          label: 'Approve',
          buttonComponent: ButtonApprove,
          disabled: (row) =>
            processingApprovalAction === `approve:${getApprovalId(row)}`,
          onClick: (row) => handleOpenApprovalDialog(row, 'approve'),
        },
        {
          key: 'reject',
          label: 'Reject',
          variant: 'danger',
          buttonComponent: ButtonReject,
          disabled: (row) =>
            processingApprovalAction === `reject:${getApprovalId(row)}`,
          onClick: (row) => handleOpenApprovalDialog(row, 'reject'),
        },
      ]

  const approvalMobileActions = approvalRowActions.map((action) => ({
    ...action,
    buttonComponent:
      action.key === 'approve' ? ButtonApproveWithLabel : ButtonRejectWithLabel,
  }))

  return (
    <>
      {errorMessage && approvalRows.length > 0 ? (
        <p className="register-user-popup__hint" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <div className="mtickets-table-shell req-overtime-table-shell approval-overtime-table-shell overtime-pagination-bottom">
        <DataTable
          className="mtickets-table"
          rows={approvalRows}
          columns={columns}
          getRowId={getApprovalRowId}
          getRowClassName={(row, index) =>
            showSelection && selectedApprovalIds.has(String(getApprovalRowId(row, index)))
              ? 'approval-overtime-table__row--selected'
              : ''
          }
          tableLabel={tableLabel}
          emptyMessage={emptyMessage}
          pagination={pagination}
          detail={{
            buttonLabel: 'Detail request',
            buttonHidden: true,
            columnLabel: 'Action',
            indicatorColumnKey: 'request',
            headerStyle: { width: '18%', minWidth: '204px', textAlign: 'center' },
            cellStyle: { width: '18%', minWidth: '204px', textAlign: 'center' },
            eyebrow: 'Approval Overtime',
            title: (row) => formatValue(row.request_number),
            actions: approvalRowActions,
            sections: (row) => [
              {
                title: 'Approval Progress',
                render: () => <TimelineHorizontal steps={getApprovalProgressTimelineSteps(row)} />,
              },
              {
                title: 'Result',
                fields: getResultSectionFields(row),
              },
            ],
          }}
          mobileCard={{
            actions: approvalMobileActions,
            actionsPosition: 'beforeDetails',
            title: (row) => formatValue(row.employee_name_snapshot),
            subtitle: (row) => formatValue(row.request_number),
            expandableTitle: 'Detail',
            header: {
              status: {
                label: (row) => formatValue(getRequestStatus(row)),
                variant: (row) => getStatusVariant(getRequestStatus(row)),
              },
            },
            rows: (row) => [
              { key: 'workDate', label: 'Work Date', value: formatDate(row.work_date) },
              {
                key: 'timeDuration',
                label: 'Time & Duration',
                value: `${formatTime(row.start_time)} - ${formatTime(row.end_time)} (${formatDuration(
                  row.total_minutes,
                )})`,
              },
            ],
            sections: (row) => [
              { title: 'Overview', fields: getMobileOverviewFields(row, compensationTypeMap) },
              {
                title: 'Approval Progress',
                wide: true,
                render: () => <TimelineHorizontal steps={getApprovalProgressTimelineSteps(row)} />,
              },
              { title: 'Result', wide: true, fields: getResultSectionFields(row) },
            ],
          }}
        />
      </div>

      <DialogValidationApproveRO
        isOpen={Boolean(approvalDialog.request)}
        request={approvalDialog.request}
        action={approvalDialog.action}
        selectedCount={approvalDialog.requests?.length ?? 0}
        isSubmitting={Boolean(processingApprovalAction)}
        errorMessage={approvalDialog.errorMessage}
        onClose={handleCloseApprovalDialog}
        onConfirm={handleConfirmApprovalAction}
      />
    </>
  )
})

export default DataTableApprovalOvertime
