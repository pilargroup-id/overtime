import { useCallback, useRef, useState } from 'react'

import ButtonFilter from '../../components/button/ButtonFilter.jsx'
import DrawerFilter from '../../components/Dialog/DrawerFilter.jsx'

// import ButtonCreateBulkReqOvertime from '../../components/button/button-req-overtime/ButtonCreateBulkReqOvertime.jsx'
// import ButtonCreateApproval from '../../components/button/button-approval-overtime/ButtonCreateApproval.jsx'
import ButtonMultiApprove from '../../components/button/button-approval-overtime/ButtonMultiApprove.jsx'
import ButtonMultiReject from '../../components/button/button-approval-overtime/ButtonMultiReject.jsx'
import Search from '../../components/search/Search.jsx'
import DataTableApprovalOvertime from '../../components/table/dekstop/DataTableApprovalOvertime.jsx'
import FilterApprovalOvertime, {
  EMPTY_APPROVAL_FILTERS,
} from './FilterApprovalOvertime.jsx'
import TabsApprovalOvertime, { APPROVAL_OVERTIME_TABS } from './TabsApprovalOvertime.jsx'

const EMPTY_SELECTION = { count: 0, isApproving: false, isRejecting: false }

function ApprovalOvertime({ activePage, searchQuery }) {
  const [reqOvertimeRefreshKey] = useState(0)
  const [approvalSearchQuery, setApprovalSearchQuery] = useState(searchQuery ?? '')
  const [activeTab, setActiveTab] = useState(APPROVAL_OVERTIME_TABS.APPROVAL)
  const [filters, setFilters] = useState(EMPTY_APPROVAL_FILTERS)
  const [selection, setSelection] = useState(EMPTY_SELECTION)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const dataTableRef = useRef(null)
  const activeFilterCount = Object.values(filters).filter(Boolean).length
  const handleCloseFilter = useCallback(() => setIsFilterOpen(false), [])
  const pageTitle = activePage?.title ?? 'Request Overtime'

  return (
    <section
      className="dashboard-panel users-table-card parents-table-card req-overtime-page"
      aria-label={pageTitle}
    >
      <div className="users-table-card__header">
        <TabsApprovalOvertime value={activeTab} onChange={setActiveTab} />

        <div className="users-table-card__actions">
          {selection.count > 0 ? (
            <>
              <ButtonMultiApprove
                count={selection.count}
                disabled={selection.isApproving}
                onClick={() => dataTableRef.current?.approveSelected()}
              />
              <ButtonMultiReject
                count={selection.count}
                disabled={selection.isRejecting}
                onClick={() => dataTableRef.current?.rejectSelected()}
              />
            </>
          ) : null}
          <Search
            value={approvalSearchQuery}
            onChange={setApprovalSearchQuery}
            placeholder="Search approval..."
            ariaLabel="Search approval overtime"
          />
          <ButtonFilter
            activeCount={activeFilterCount}
            isOpen={isFilterOpen}
            onClick={() => setIsFilterOpen(true)}
          />
          {/* <ButtonCreateApproval
            onCreated={() => setReqOvertimeRefreshKey((currentKey) => currentKey + 1)}
          />
          <ButtonCreateApproval
            onCreated={() => setReqOvertimeRefreshKey((currentKey) => currentKey + 1)}
          />
          */}
        </div>
      </div>

      <DrawerFilter
        isOpen={isFilterOpen}
        eyebrow="Approval Overtime"
        title="Filter"
        onClose={handleCloseFilter}
        onReset={() => setFilters(EMPTY_APPROVAL_FILTERS)}
      >
        <FilterApprovalOvertime
          filters={filters}
          mode={activeTab}
          refreshKey={reqOvertimeRefreshKey}
          onChange={setFilters}
        />
      </DrawerFilter>

      <DataTableApprovalOvertime
        ref={dataTableRef}
        key={`${activeTab}-${approvalSearchQuery}-${Object.values(filters).join('-')}`}
        searchQuery={approvalSearchQuery}
        filters={filters}
        mode={activeTab}
        tableLabel={`${pageTitle} table`}
        refreshKey={reqOvertimeRefreshKey}
        onSelectionChange={setSelection}
      />
    </section>
  )
}

export default ApprovalOvertime
