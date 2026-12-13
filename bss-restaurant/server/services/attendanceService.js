import { Attendance } from '../models/Attendance.js';
import { Shift } from '../models/Shift.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Employee } from '../models/Employee.js';
import { AppError } from '../middleware/errorHandler.js';
import { getOrCreateSettings } from './settingsService.js';
import { toDhakaDateString } from '../utils/dateRange.js';
import { recordAuditLog } from './auditService.js';

function parseScheduleInstant(dateStr, hhmm) {
  return new Date(`${dateStr}T${hhmm}:00.000+06:00`);
}

function computeAttendanceMetrics(attendance, settings) {
  const scheduledStart = attendance.scheduledStart || '09:00';
  const scheduledEnd = attendance.scheduledEnd || '17:00';
  const graceMinutes = settings.payrollPolicy?.lateGraceMinutes ?? 15;
  const standardDailyMinutes = (settings.payrollPolicy?.standardDailyHours ?? 8) * 60;

  if (!attendance.clockIn) {
    return {
      lateMinutes: 0,
      earlyDepartureMinutes: 0,
      workedMinutes: 0,
      overtimeMinutes: 0,
    };
  }

  const schedStartDt = parseScheduleInstant(attendance.date, scheduledStart);
  let schedEndDt = parseScheduleInstant(attendance.date, scheduledEnd);
  if (schedEndDt <= schedStartDt) {
    schedEndDt = new Date(schedEndDt.getTime() + 86400000);
  }

  const diffIn = Math.round((new Date(attendance.clockIn) - schedStartDt) / 60000);
  const lateMinutes = diffIn > graceMinutes ? diffIn : 0;

  let workedMinutes = 0;
  let earlyDepartureMinutes = 0;
  let overtimeMinutes = 0;

  if (attendance.clockOut) {
    workedMinutes = Math.max(
      0,
      Math.round((new Date(attendance.clockOut) - new Date(attendance.clockIn)) / 60000)
    );
    const diffOut = Math.round((schedEndDt - new Date(attendance.clockOut)) / 60000);
    earlyDepartureMinutes = diffOut > 0 ? diffOut : 0;
    overtimeMinutes = workedMinutes > standardDailyMinutes
      ? workedMinutes - standardDailyMinutes
      : 0;
  }

  return {
    lateMinutes,
    earlyDepartureMinutes,
    workedMinutes,
    overtimeMinutes,
  };
}

export async function clockInEmployee({ employeeId, date, clockInTime, notes = '', actor }) {
  const employee = await Employee.findById(employeeId).lean();
  if (!employee) throw new AppError('Employee not found.', 404);

  const settings = await getOrCreateSettings();
  const targetDate = date || toDhakaDateString(clockInTime || new Date());
  const clockIn = clockInTime ? new Date(clockInTime) : new Date();

  const shift = await Shift.findOne({ employeeId, date: targetDate }).lean();
  const scheduledStart = shift?.startTime || '09:00';
  const scheduledEnd = shift?.endTime || '17:00';

  const existing = await Attendance.findOne({ employeeId, date: targetDate });
  if (existing && existing.clockIn) {
    throw new AppError(
      `${employee.name} is already clocked in for ${targetDate}.`,
      409
    );
  }

  const doc =
    existing ||
    new Attendance({
      employeeId,
      date: targetDate,
      shiftId: shift?._id || null,
      scheduledStart,
      scheduledEnd,
    });

  doc.clockIn = clockIn;
  doc.notes = notes || doc.notes;

  const metrics = computeAttendanceMetrics(doc, settings);
  Object.assign(doc, metrics);
  doc.status = metrics.lateMinutes > 0 ? 'Late' : 'Present';

  await doc.save();

  await recordAuditLog({
    actor,
    module: 'Attendance',
    action: 'Clocked in',
    entityType: 'Attendance',
    entityId: doc._id,
    details: `${employee.name} clocked in on ${targetDate} (${doc.status})`,
  });

  return doc;
}

export async function clockOutEmployee({ employeeId, date, clockOutTime, actor }) {
  const settings = await getOrCreateSettings();
  const targetDate = date || toDhakaDateString(clockOutTime || new Date());
  const clockOut = clockOutTime ? new Date(clockOutTime) : new Date();

  const doc = await Attendance.findOne({ employeeId, date: targetDate });
  if (!doc || !doc.clockIn) {
    throw new AppError('No clock-in record found for this employee today.', 404);
  }
  if (clockOut <= doc.clockIn) {
    throw new AppError('Clock-out time must be after clock-in time.', 400);
  }

  doc.clockOut = clockOut;
  const metrics = computeAttendanceMetrics(doc, settings);
  Object.assign(doc, metrics);
  await doc.save();

  const employee = await Employee.findById(employeeId).select('name').lean();
  await recordAuditLog({
    actor,
    module: 'Attendance',
    action: 'Clocked out',
    entityType: 'Attendance',
    entityId: doc._id,
    details: `${employee?.name || employeeId} clocked out on ${targetDate} (${doc.workedMinutes} mins)`,
  });

  return doc;
}

export async function correctAttendance(attendanceId, updates, actor) {
  const doc = await Attendance.findById(attendanceId);
  if (!doc) throw new AppError('Attendance record not found.', 404);

  const prev = {
    status: doc.status,
    clockIn: doc.clockIn,
    clockOut: doc.clockOut,
  };

  const settings = await getOrCreateSettings();
  if (updates.clockIn !== undefined) doc.clockIn = updates.clockIn ? new Date(updates.clockIn) : null;
  if (updates.clockOut !== undefined) doc.clockOut = updates.clockOut ? new Date(updates.clockOut) : null;
  if (updates.status !== undefined) doc.status = updates.status;
  if (updates.notes !== undefined) doc.notes = updates.notes;
  doc.correctionReason = updates.correctionReason || 'Authorized correction';
  doc.correctedBy = actor._id || actor.id;

  const metrics = computeAttendanceMetrics(doc, settings);
  Object.assign(doc, metrics);
  await doc.save();

  await recordAuditLog({
    actor,
    module: 'Attendance',
    action: 'Corrected attendance',
    entityType: 'Attendance',
    entityId: doc._id,
    details: `Corrected attendance for ${doc.date}: ${doc.correctionReason}`,
    previousValue: prev,
    newValue: {
      status: doc.status,
      clockIn: doc.clockIn,
      clockOut: doc.clockOut,
    },
  });

  return doc;
}

export async function reviewLeaveRequest(leaveId, { status, reviewNote = '', actor }) {
  const leave = await LeaveRequest.findById(leaveId);
  if (!leave) throw new AppError('Leave request not found.', 404);
  if (!['Approved', 'Rejected'].includes(status)) {
    throw new AppError('Status must be Approved or Rejected.', 400);
  }

  const prevStatus = leave.status;
  leave.status = status;
  leave.reviewNote = reviewNote;
  leave.reviewedBy = actor._id || actor.id;
  leave.reviewedAt = new Date();
  await leave.save();

  if (status === 'Approved') {
    const start = new Date(`${leave.startDate}T00:00:00Z`);
    const end = new Date(`${leave.endDate}T00:00:00Z`);
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const dateStr = d.toISOString().slice(0, 10);
      await Attendance.findOneAndUpdate(
        { employeeId: leave.employeeId, date: dateStr },
        {
          $setOnInsert: {
            employeeId: leave.employeeId,
            date: dateStr,
          },
          $set: {
            status: 'On Leave',
            notes: `Approved ${leave.leaveType} leave`,
          },
        },
        { upsert: true }
      );
    }
  }

  await recordAuditLog({
    actor,
    module: 'Attendance',
    action: `${status} leave request`,
    entityType: 'LeaveRequest',
    entityId: leave._id,
    details: `Leave ${leave.startDate} to ${leave.endDate}: ${prevStatus} → ${status}`,
    previousValue: { status: prevStatus },
    newValue: { status },
  });

  return leave;
}
