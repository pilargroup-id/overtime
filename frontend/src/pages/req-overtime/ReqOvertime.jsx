import { useCallback, useEffect, useMemo, useState } from 'react'

import ButtonFilter from '../../components/button/ButtonFilter.jsx'
import ButtonCreateReqOvertime from '../../components/button/button-req-overtime/ButtonCreateReqOvertime.jsx'
import DrawerFilter from '../../components/Dialog/DrawerFilter.jsx'
import Dropdown from '../../components/forms/dropdown/Dropdown.jsx'
import Search from '../../components/search/Search.jsx'
import DataTableReqOvertime from '../../components/table/dekstop/DataTableReqOvertime.jsx'
import api from '../../services/api.js'

const EMPTY_FILTERS = {
  requestScope: '',
  departmentId: '',
  dayType: '',
  status: '',
  workDate: '',
}

const REQUEST_SCOPE_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'mine', label: 'My Request' },
  { value: 'others', label: "Others' Request" },
]

function normalizeResponseRows(responseData) {
  if (Array.isArray(responseData)) return responseData
  if (Array.isArray(responseData?.data)) return responseData.data
  if (Array.isArray(responseData?.rows)) return responseData.rows
  if (Array.isArray(responseData?.results)) return responseData.results
  return []
}

function createUniqueOptions(rows, getValue, getLabel) {
  const optionMap = new Map()

  rows.forEach((row) => {
    const value = getValue(row)
    const label = getLabel(row)

    if (value !== null && value !== undefined && String(value).trim() && String(label ?? '').trim()) {
      optionMap.set(String(value), String(label))
    }
  })

  return [...optionMap.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((first, second) => first.label.localeCompare(second.label, 'id'))
}

function canUseBulkReqOvertime(userPermissions = []) {
  return userPermissions.length > 0
}

function ReqOvertimePages({ activePage, searchQuery, userPermissions = [] }) {
  const [reqOvertimeRefreshKey, setReqOvertimeRefreshKey] = useState(0)
  const [requestSearchQuery, setRequestSearchQuery] = useState(searchQuery ?? '')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [filterRows, setFilterRows] = useState([])
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const pageTitle = activePage?.title ?? 'Request Overtime'
  const pageEyebrow = activePage?.eyebrow ?? 'Overtime'
  const hasBulkReqOvertimeAccess = canUseBulkReqOvertime(userPermissions)

  useEffect(() => {
    let isMounted = true

    const loadFilterRows = async () => {
      try {
        const firstResponse = await api.overtimeRequests.list({ page: 1, limit: 100 })
        const firstRows = normalizeResponseRows(firstResponse)
        const totalPages = Math.max(1, Number(firstResponse?.meta?.totalPages) || 1)
        const remainingResponses = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            api.overtimeRequests.list({ page: index + 2, limit: 100 }),
          ),
        )

        if (isMounted) {
          setFilterRows([
            ...firstRows,
            ...remainingResponses.flatMap((response) => normalizeResponseRows(response)),
          ])
        }
      } catch {
        if (isMounted) setFilterRows([])
      }
    }

    loadFilterRows()

    return () => {
      isMounted = false
    }
  }, [reqOvertimeRefreshKey])

  const filterOptions = useMemo(
    () => ({
      departments: createUniqueOptions(
        filterRows,
        (request) => request.department_id,
        (request) => request.department_name_snapshot,
      ),
      dayTypes: createUniqueOptions(
        filterRows,
        (request) => request.day_type,
        (request) => request.day_type,
      ),
      statuses: createUniqueOptions(
        filterRows,
        (request) => request.status,
        (request) => request.status,
      ),
    }),
    [filterRows],
  )

  const updateFilter = (filterName) => (value) => {
    setFilters((currentFilters) => ({ ...currentFilters, [filterName]: value }))
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length
  const handleCloseFilter = useCallback(() => setIsFilterOpen(false), [])

  return (
    <section
      className="dashboard-panel users-table-card parents-table-card req-overtime-page"
      aria-label={pageTitle}
    >
      <div className="users-table-card__header">
        <div className="req-overtime-page__title-block">
          <p className="dashboard-panel__eyebrow">{pageEyebrow}</p>
          <h1 className="dashboard-panel__title">{pageTitle}</h1>
        </div>

        <div className="users-table-card__actions">
          <Search
            value={requestSearchQuery}
            onChange={setRequestSearchQuery}
            placeholder="Search request..."
            ariaLabel="Search request overtime"
          />
          <ButtonCreateReqOvertime
            canUseBulkRequest={hasBulkReqOvertimeAccess}
            onCreated={() => setReqOvertimeRefreshKey((currentKey) => currentKey + 1)}
          />
          <ButtonFilter
            activeCount={activeFilterCount}
            isOpen={isFilterOpen}
            onClick={() => setIsFilterOpen(true)}
          />
        </div>
      </div>

      <DrawerFilter
        isOpen={isFilterOpen}
        eyebrow={pageTitle}
        title="Filter"
        onClose={handleCloseFilter}
        onReset={() => setFilters(EMPTY_FILTERS)}
      >
        <div className="filter-drawer__fields" aria-label="Filter request overtime">
          <Dropdown
            id="request-overtime-filter-request-scope"
            label="Request type"
            value={filters.requestScope}
            options={REQUEST_SCOPE_OPTIONS}
            onChange={updateFilter('requestScope')}
          />
          <Dropdown
            id="request-overtime-filter-department"
            label="Department"
            value={filters.departmentId}
            options={[{ value: '', label: 'All departments' }, ...filterOptions.departments]}
            onChange={updateFilter('departmentId')}
          />
          <Dropdown
            id="request-overtime-filter-day-type"
            label="Day type"
            value={filters.dayType}
            options={[{ value: '', label: 'All day types' }, ...filterOptions.dayTypes]}
            onChange={updateFilter('dayType')}
          />
          <Dropdown
            id="request-overtime-filter-status"
            label="Status"
            value={filters.status}
            options={[{ value: '', label: 'All statuses' }, ...filterOptions.statuses]}
            onChange={updateFilter('status')}
          />
          <div className="form-dropdown">
            <label className="form-control__label" htmlFor="request-overtime-filter-work-date">
              <span>Work date</span>
            </label>
            <input
              id="request-overtime-filter-work-date"
              className="approval-overtime-filter-date__input"
              type="date"
              value={filters.workDate}
              onChange={(event) => updateFilter('workDate')(event.target.value)}
              aria-label="Work date"
            />
          </div>
        </div>
      </DrawerFilter>

      <DataTableReqOvertime
        key={`${requestSearchQuery}-${Object.values(filters).join('-')}`}
        searchQuery={requestSearchQuery}
        filters={filters}
        tableLabel={`${pageTitle} table`}
        refreshKey={reqOvertimeRefreshKey}
      />
    </section>
  )
}

export default ReqOvertimePages
