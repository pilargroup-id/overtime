const { db } = require('../../config/database.config');

const ReportModel = require('../../models/overtime/report.model');
const LogModel = require('../../models/overtime/log.model');
const UserPermissionModel = require('../../models/master/user-permission.model');

const ALLOWED_TALENTA_STATUS = ['PENDING', 'PROCESSED'];
const REPORT_STATUSES = ['APPROVED', 'REJECTED'];

function createValidationError(errors) {
  const err = new Error('Validation failed');
  err.statusCode = 400;
  err.errors = errors;
  return err;
}

function createForbiddenError(message) {
  const err = new Error(message);
  err.statusCode = 403;
  return err;
}

async function assertCanManageReport(authUser) {
  const allowed = await UserPermissionModel.hasActivePermission(
    authUser.id,
    'REPORT_MANAGE'
  );

  if (!allowed) {
    throw createForbiddenError('You are not allowed to access overtime reports');
  }
}

function validateTalentaStatus(payload = {}) {
  const errors = {};

  if (!payload.talenta_status || !ALLOWED_TALENTA_STATUS.includes(payload.talenta_status)) {
    errors.talenta_status = 'talenta_status must be PENDING or PROCESSED';
  }

  if (Object.keys(errors).length > 0) {
    throw createValidationError(errors);
  }
}

function validateBulkPayload(payload = {}) {
  const errors = {};

  if (!Array.isArray(payload.ids) || payload.ids.length === 0) {
    errors.ids = 'ids must be a non-empty array';
  }

  if (Array.isArray(payload.ids)) {
    const invalidIds = payload.ids.filter((id) => !Number.isInteger(Number(id)));

    if (invalidIds.length > 0) {
      errors.ids = 'ids must contain numeric request ids only';
    }
  }

  if (!payload.talenta_status || !ALLOWED_TALENTA_STATUS.includes(payload.talenta_status)) {
    errors.talenta_status = 'talenta_status must be PENDING or PROCESSED';
  }

  if (Object.keys(errors).length > 0) {
    throw createValidationError(errors);
  }
}

async function list(query, authUser) {
  await assertCanManageReport(authUser);

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const offset = (page - 1) * limit;

  const filters = {
    search: query.search || null,
    request_id: query.request_id || null,
    status: query.status || null,
    statuses: REPORT_STATUSES,
    talenta_status: query.talenta_status || null,
    employment_type_code: query.employment_type_code || null,
    department_id: query.department_id || null,
    company_id: query.company_id || null,
    day_type: query.day_type || null,
    compensation_type_id: query.compensation_type_id || null,
    employee_id: query.employee_id || null,
    submitted_by: query.submitted_by || null,
    request_scope: query.request_scope || null,
    approver_id: query.approver_id || null,
    source_type: query.source_type || null,
    request_date_from: query.request_date_from || null,
    request_date_to: query.request_date_to || null,
    work_date_from: query.work_date_from || null,
    work_date_to: query.work_date_to || null,
    page,
    limit,
    offset,
  };

  const [data, total] = await Promise.all([
    ReportModel.findAll(filters, authUser),
    ReportModel.countAll(filters, authUser),
  ]);

  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

async function listHistory(query, authUser) {
  await assertCanManageReport(authUser);

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const offset = (page - 1) * limit;

  // No statuses filter — semua status ditampilkan
  const filters = {
    search: query.search || null,
    request_id: query.request_id || null,
    status: query.status || null,
    employment_type_code: query.employment_type_code || null,
    department_id: query.department_id || null,
    company_id: query.company_id || null,
    day_type: query.day_type || null,
    compensation_type_id: query.compensation_type_id || null,
    employee_id: query.employee_id || null,
    submitted_by: query.submitted_by || null,
    request_scope: query.request_scope || null,
    approver_id: query.approver_id || null,
    source_type: query.source_type || null,
    request_date_from: query.request_date_from || null,
    request_date_to: query.request_date_to || null,
    work_date_from: query.work_date_from || null,
    work_date_to: query.work_date_to || null,
    page,
    limit,
    offset,
  };

  const [data, total] = await Promise.all([
    ReportModel.findAll(filters, authUser),
    ReportModel.countAll(filters, authUser),
  ]);

  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

const MAX_EXPORT_ROWS = 10000;

function buildExportFilters(query = {}, { isHistory = false } = {}) {
  return {
    search: query.search || null,
    request_id: query.request_id || null,
    status: query.status || null,
    statuses: isHistory ? null : REPORT_STATUSES,
    talenta_status: isHistory ? null : query.talenta_status || null,
    employment_type_code: query.employment_type_code || null,
    department_id: query.department_id || null,
    company_id: query.company_id || null,
    day_type: query.day_type || null,
    compensation_type_id: query.compensation_type_id || null,
    employee_id: query.employee_id || null,
    submitted_by: query.submitted_by || null,
    request_scope: query.request_scope || null,
    approver_id: query.approver_id || null,
    source_type: query.source_type || null,
    request_date_from: query.request_date_from || null,
    request_date_to: query.request_date_to || null,
    work_date_from: query.work_date_from || null,
    work_date_to: query.work_date_to || null,
    limit: null,
    offset: 0,
  };
}

const JAKARTA_DATE_FORMAT = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const JAKARTA_DATETIME_FORMAT = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function formatExportDate(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : JAKARTA_DATE_FORMAT.format(date);
}

function formatExportDateTime(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : JAKARTA_DATETIME_FORMAT.format(date);
}

function formatExportTime(value) {
  return value ? String(value).slice(0, 5) : '';
}

function formatExportHours(totalMinutes) {
  const minutes = Number(totalMinutes);
  return Number.isFinite(minutes) && minutes > 0 ? Math.round((minutes / 60) * 100) / 100 : '';
}

const EXPORT_COLUMNS = [
  { header: 'Request Number', value: (r) => r.request_number },
  { header: 'Employee ID', value: (r) => r.employee_internal_id_snapshot },
  { header: 'Employee Name', value: (r) => r.employee_name_snapshot },
  { header: 'Job Position', value: (r) => r.employee_job_position_snapshot },
  { header: 'Job Level', value: (r) => r.employee_job_level_name_snapshot },
  { header: 'Employment Type', value: (r) => r.employee_employment_type_code_snapshot },
  { header: 'Department', value: (r) => r.department_name_snapshot },
  { header: 'Company', value: (r) => r.company_name_snapshot },
  { header: 'Day Type', value: (r) => r.day_type },
  { header: 'Request Date', value: (r) => formatExportDate(r.request_date) },
  { header: 'Work Date', value: (r) => formatExportDate(r.work_date) },
  { header: 'Start Time', value: (r) => formatExportTime(r.start_time) },
  { header: 'End Date', value: (r) => formatExportDate(r.end_date) },
  { header: 'End Time', value: (r) => formatExportTime(r.end_time) },
  { header: 'Total Minutes', value: (r) => r.total_minutes },
  { header: 'Total Hours', value: (r) => formatExportHours(r.total_minutes) },
  { header: 'Compensation', value: (r) => r.compensation_name || r.compensation_code },
  { header: 'Compensation Multiplier', value: (r) => r.compensation_multiplier },
  { header: 'Compensation Amount', value: (r) => r.compensation_amount_snapshot },
  { header: 'Final Compensation Amount', value: (r) => r.final_compensation_amount },
  { header: 'Compensation Leave Days', value: (r) => r.compensation_leave_days_snapshot },
  { header: 'Final Compensation Leave Days', value: (r) => r.final_compensation_leave_days },
  { header: 'Status', value: (r) => r.status },
  { header: 'Approver', value: (r) => r.approver_name_snapshot },
  { header: 'Approval Note', value: (r) => r.approval_note },
  { header: 'Approved At', value: (r) => formatExportDateTime(r.approved_at) },
  { header: 'Rejected At', value: (r) => formatExportDateTime(r.rejected_at) },
  { header: 'Talenta Status', value: (r) => r.talenta_status },
  { header: 'Talenta Processed At', value: (r) => formatExportDateTime(r.talenta_processed_at) },
  { header: 'Task Description', value: (r) => r.task_description },
  { header: 'Result Description', value: (r) => r.result_description },
];

function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';

  let text = String(value);

  // Prevent spreadsheet formula injection from user-entered text
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) {
    text = `'${text}`;
  }

  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows) {
  const lines = [EXPORT_COLUMNS.map((column) => escapeCsvValue(column.header)).join(',')];

  for (const row of rows) {
    lines.push(EXPORT_COLUMNS.map((column) => escapeCsvValue(column.value(row))).join(','));
  }

  // BOM so Excel opens UTF-8 correctly
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

async function exportCsv(query = {}, authUser) {
  await assertCanManageReport(authUser);

  const isHistory = String(query.type || '').toLowerCase() === 'history';
  const filters = buildExportFilters(query, { isHistory });

  const total = await ReportModel.countAll(filters, authUser);

  if (total > MAX_EXPORT_ROWS) {
    throw createValidationError({
      total: `Export is limited to ${MAX_EXPORT_ROWS} rows (found ${total}). Please narrow the filters.`,
    });
  }

  const rows = await ReportModel.findAll(filters, authUser);
  const datePart = JAKARTA_DATE_FORMAT.format(new Date());

  return {
    filename: `${isHistory ? 'overtime-history' : 'overtime-report'}-${datePart}.csv`,
    content: toCsv(rows),
    total: rows.length,
  };
}

async function getExportOptions(authUser) {
  await assertCanManageReport(authUser);

  const options = await ReportModel.findExportOptions();

  return {
    ...options,
    statuses: ['SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELED'],
  };
}

async function getById(id, authUser) {
  await assertCanManageReport(authUser);

  return ReportModel.findById(id);
}

async function updateTalentaStatus(id, payload = {}, authUser) {
  await assertCanManageReport(authUser);
  validateTalentaStatus(payload);

  const request = await ReportModel.findById(id);

  if (!request) {
    return null;
  }

  if (request.status !== 'APPROVED') {
    throw createValidationError({
      status: 'Only APPROVED request can be processed to Talenta',
    });
  }

  const fromTalentaStatus = request.talenta_status;
  const toTalentaStatus = payload.talenta_status;

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    await ReportModel.updateTalentaStatus(
      id,
      {
        talenta_status: toTalentaStatus,
        talenta_processed_by: authUser.id,
      },
      conn
    );

    await LogModel.create(
      {
        request_id: id,
        actor_id: authUser.id,
        actor_name_snapshot: authUser.name,
        action: toTalentaStatus === 'PROCESSED'
          ? 'TALENTA_MARKED_PROCESSED'
          : 'TALENTA_MARKED_PENDING',
        from_status: fromTalentaStatus,
        to_status: toTalentaStatus,
        note: payload.note || null,
      },
      conn
    );

    await conn.commit();

    return ReportModel.findById(id);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function bulkUpdateTalentaStatus(payload = {}, authUser) {
  await assertCanManageReport(authUser);
  validateBulkPayload(payload);

  const ids = [...new Set(payload.ids.map((id) => Number(id)))];
  const toTalentaStatus = payload.talenta_status;

  const requests = await ReportModel.findStatusesByIds(ids);

  if (requests.length !== ids.length) {
    const foundIds = requests.map((item) => Number(item.id));
    const missingIds = ids.filter((id) => !foundIds.includes(id));

    throw createValidationError({
      ids: `Some request ids were not found: ${missingIds.join(', ')}`,
    });
  }

  const notApprovedRequests = requests.filter((item) => item.status !== 'APPROVED');

  if (notApprovedRequests.length > 0) {
    throw createValidationError({
      status: `Only APPROVED requests can be processed to Talenta. Invalid request numbers: ${notApprovedRequests
        .map((item) => item.request_number)
        .join(', ')}`,
    });
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    await ReportModel.bulkUpdateTalentaStatus(
      ids,
      {
        talenta_status: toTalentaStatus,
        talenta_processed_by: authUser.id,
      },
      conn
    );

    for (const request of requests) {
      await LogModel.create(
        {
          request_id: request.id,
          actor_id: authUser.id,
          actor_name_snapshot: authUser.name,
          action: toTalentaStatus === 'PROCESSED'
            ? 'TALENTA_MARKED_PROCESSED'
            : 'TALENTA_MARKED_PENDING',
          from_status: request.talenta_status,
          to_status: toTalentaStatus,
          note: payload.note || null,
        },
        conn
      );
    }

    await conn.commit();

    return {
      updated_ids: ids,
      talenta_status: toTalentaStatus,
      total_updated: ids.length,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  list,
  listHistory,
  exportCsv,
  getExportOptions,
  getById,
  updateTalentaStatus,
  bulkUpdateTalentaStatus,
};
