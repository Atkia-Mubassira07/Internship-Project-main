import { useState, useEffect, useCallback } from 'react';
import { Clock, LogIn, LogOut, Plus, Check, X, Pencil } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatDhakaTime, getTodayDhakaISO } from '../utils/formatters';
import { PageBanner, Modal, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

export default function AttendancePage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();

  const [tab, setTab] = useState('attendance');
  const [date, setDate] = useState(getTodayDhakaISO());
  const [employees, setEmployees] = useState([]);
  const [records, setRecords] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [leaves, setLeaves] = useState([]);

  const [shiftModal, setShiftModal] = useState(null);
  const [leaveModal, setLeaveModal] = useState(null);
  const [correctModal, setCorrectModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [empRes, attRes, shiftRes, leaveRes] = await Promise.all([
        api.get('/hr/employees?status=Active'),
        api.get(`/hr/attendance?date=${date}`),
        api.get('/hr/shifts'),
        api.get('/hr/leaves'),
      ]);
      setEmployees(empRes.employees || []);
      setRecords(attRes.records || []);
      setShifts(shiftRes.shifts || []);
      setLeaves(leaveRes.leaves || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [date]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleClockIn = async (employeeId) => {
    try {
      await api.post('/hr/attendance/clock-in', { employeeId, date });
      setNotice({ type: 'success', text: 'Clocked in successfully.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleClockOut = async (employeeId) => {
    try {
      await api.post('/hr/attendance/clock-out', { employeeId, date });
      setNotice({ type: 'success', text: 'Clocked out successfully.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleMarkAbsent = async (employeeId) => {
    try {
      await api.post('/hr/attendance/mark-absent', { employeeId, date });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCorrectAttendance = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/hr/attendance/${correctModal._id}/correct`, {
        status: correctModal.status,
        correctionReason: correctModal.correctionReason,
      });
      setCorrectModal(null);
      setNotice({ type: 'success', text: 'Attendance corrected with audit log.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveShift = async (e) => {
    e.preventDefault();
    try {
      await api.post('/hr/shifts', shiftModal);
      setShiftModal(null);
      setNotice({ type: 'success', text: 'Shift scheduled.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveLeave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/hr/leaves', {
        ...leaveModal,
        days: Number(leaveModal.days) || 1,
      });
      setLeaveModal(null);
      setNotice({ type: 'success', text: 'Leave request submitted.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleReviewLeave = async (id, status) => {
    try {
      await api.patch(`/hr/leaves/${id}/review`, { status });
      setNotice({ type: 'success', text: `Leave ${status.toLowerCase()}.` });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const recordByEmp = new Map(records.map((r) => [String(r.employeeId?._id || r.employeeId), r]));

  const cardClass = isDark
    ? 'border-[#333C56] bg-[#293046] text-white'
    : 'border-stone-200 bg-white text-stone-900';

  return (
    <div
      className={`theme-accent-controls animate-slide-fade mx-auto max-w-[1440px] space-y-5 ${
        isDark ? 'theme-dark' : ''
      }`}
      style={{ '--theme-accent': theme.primary }}
    >
      <PageBanner
        icon={Clock}
        title="Attendance, Shifts & Leave"
        description="Track daily clock-in/clock-out, overtime, shift schedules, leave approvals, and authorized corrections."
        theme={theme}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {['attendance', 'shifts', 'leaves'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold capitalize cursor-pointer ${
                  tab === t ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
                }`}
                style={tab === t ? { backgroundColor: theme.primary } : undefined}
              >
                {t}
              </button>
            ))}
          </div>
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      {tab === 'attendance' && (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">Daily Attendance Sheet</h2>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Clock In / Out</th>
                  <th className="py-2.5 px-3">Worked / Overtime</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {employees.map((emp) => {
                  const rec = recordByEmp.get(emp._id);
                  return (
                    <tr key={emp._id}>
                      <td className="py-3 px-3">
                        <div className="font-semibold">{emp.name}</div>
                        <div className="text-[11px] opacity-65">{emp.employeeCode} • {emp.position}</div>
                      </td>
                      <td className="py-3 px-3">{emp.department}</td>
                      <td className="py-3 px-3">
                        {rec?.clockIn ? formatDhakaTime(rec.clockIn) : '—'} →{' '}
                        {rec?.clockOut ? formatDhakaTime(rec.clockOut) : '—'}
                        {rec?.lateMinutes > 0 && (
                          <div className="text-[11px] text-amber-600">{rec.lateMinutes}m late</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {rec ? (
                          <span>
                            {((rec.workedMinutes || 0) / 60).toFixed(1)}h
                            {rec.overtimeMinutes > 0 && (
                              <span className="ml-1 text-emerald-600 font-semibold">
                                (+{(rec.overtimeMinutes / 60).toFixed(1)}h OT)
                              </span>
                            )}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge
                          label={rec?.status || 'Not Marked'}
                          tone={
                            rec?.status === 'Present'
                              ? 'green'
                              : rec?.status === 'Late' || rec?.status === 'On Leave'
                                ? 'amber'
                                : rec?.status === 'Absent'
                                  ? 'red'
                                  : 'stone'
                          }
                          isDark={isDark}
                        />
                      </td>
                      <td className="py-3 px-3 text-right space-x-1">
                        {hasPermission('attendance:manage') && !rec?.clockIn && rec?.status !== 'On Leave' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleClockIn(emp._id)}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <LogIn className="h-3.5 w-3.5" /> Clock In
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkAbsent(emp._id)}
                              className="inline-flex items-center gap-1 rounded border border-stone-300 px-2 py-1 text-[11px] cursor-pointer"
                            >
                              Absent
                            </button>
                          </>
                        )}
                        {hasPermission('attendance:manage') && rec?.clockIn && !rec?.clockOut && (
                          <button
                            type="button"
                            onClick={() => handleClockOut(emp._id)}
                            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            style={{ backgroundColor: theme.primary }}
                          >
                            <LogOut className="h-3.5 w-3.5" /> Clock Out
                          </button>
                        )}
                        {hasPermission('attendance:correct') && rec && (
                          <button
                            type="button"
                            onClick={() =>
                              setCorrectModal({
                                _id: rec._id,
                                employeeName: emp.name,
                                status: rec.status,
                                correctionReason: '',
                              })
                            }
                            className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                            title="Authorized Correction"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'shifts' && (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex justify-between items-center">
            <h2 className="text-base font-bold">Shift Schedule</h2>
            {hasPermission('attendance:manage') && (
              <button
                type="button"
                onClick={() =>
                  setShiftModal({
                    name: 'Morning Shift',
                    employeeId: employees[0]?._id || '',
                    date,
                    startTime: '09:00',
                    endTime: '17:00',
                  })
                }
                className="inline-flex items-center gap-1 rounded px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> Assign Shift
              </button>
            )}
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Shift</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {shifts.map((s) => (
                <tr key={s._id}>
                  <td className="py-2.5 px-3">{s.date}</td>
                  <td className="py-2.5 px-3 font-semibold">{s.name}</td>
                  <td className="py-2.5 px-3">{s.employeeId?.name || '—'}</td>
                  <td className="py-2.5 px-3">{s.startTime} – {s.endTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'leaves' && (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex justify-between items-center">
            <h2 className="text-base font-bold">Leave Requests</h2>
            {hasPermission('attendance:manage') && (
              <button
                type="button"
                onClick={() =>
                  setLeaveModal({
                    employeeId: employees[0]?._id || '',
                    leaveType: 'Casual',
                    startDate: date,
                    endDate: date,
                    days: 1,
                    reason: '',
                  })
                }
                className="inline-flex items-center gap-1 rounded px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> Request Leave
              </button>
            )}
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Dates (Days)</th>
                <th className="py-2.5 px-3">Reason</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {leaves.map((lv) => (
                <tr key={lv._id}>
                  <td className="py-2.5 px-3 font-semibold">{lv.employeeId?.name || '—'}</td>
                  <td className="py-2.5 px-3">{lv.leaveType}</td>
                  <td className="py-2.5 px-3">{lv.startDate} → {lv.endDate} ({lv.days}d)</td>
                  <td className="py-2.5 px-3">{lv.reason}</td>
                  <td className="py-2.5 px-3">
                    <StatusBadge
                      label={lv.status}
                      tone={lv.status === 'Approved' ? 'green' : lv.status === 'Rejected' ? 'red' : 'amber'}
                      isDark={isDark}
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    {lv.status === 'Pending' && hasPermission('leave:approve') && (
                      <>
                        <button type="button" onClick={() => handleReviewLeave(lv._id, 'Approved')} className="rounded bg-emerald-600 p-1.5 text-white cursor-pointer" title="Approve">
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleReviewLeave(lv._id, 'Rejected')} className="rounded bg-red-600 p-1.5 text-white cursor-pointer" title="Reject">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {shiftModal && (
        <Modal title="Schedule Employee Shift" theme={theme} onClose={() => setShiftModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleSaveShift} className="space-y-3 text-xs">
            <select value={shiftModal.employeeId} onChange={(e) => setShiftModal({ ...shiftModal, employeeId: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
            </select>
            <input type="text" required value={shiftModal.name} onChange={(e) => setShiftModal({ ...shiftModal, name: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <input type="date" required value={shiftModal.date} onChange={(e) => setShiftModal({ ...shiftModal, date: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input type="time" required value={shiftModal.startTime} onChange={(e) => setShiftModal({ ...shiftModal, startTime: e.target.value })} className="rounded border border-stone-300 px-3 py-2 text-sm" />
              <input type="time" required value={shiftModal.endTime} onChange={(e) => setShiftModal({ ...shiftModal, endTime: e.target.value })} className="rounded border border-stone-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShiftModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Save Shift</button>
            </div>
          </form>
        </Modal>
      )}

      {leaveModal && (
        <Modal title="Submit Leave Request" theme={theme} onClose={() => setLeaveModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleSaveLeave} className="space-y-3 text-xs">
            <select value={leaveModal.employeeId} onChange={(e) => setLeaveModal({ ...leaveModal, employeeId: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
            </select>
            <select value={leaveModal.leaveType} onChange={(e) => setLeaveModal({ ...leaveModal, leaveType: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              {['Casual', 'Sick', 'Annual', 'Unpaid', 'Emergency'].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" required value={leaveModal.startDate} onChange={(e) => setLeaveModal({ ...leaveModal, startDate: e.target.value })} className="rounded border border-stone-300 px-3 py-2 text-sm" />
              <input type="date" required value={leaveModal.endDate} onChange={(e) => setLeaveModal({ ...leaveModal, endDate: e.target.value })} className="rounded border border-stone-300 px-3 py-2 text-sm" />
            </div>
            <input type="number" step="0.5" min="0.5" required value={leaveModal.days} onChange={(e) => setLeaveModal({ ...leaveModal, days: e.target.value })} placeholder="Days" className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <input type="text" required value={leaveModal.reason} onChange={(e) => setLeaveModal({ ...leaveModal, reason: e.target.value })} placeholder="Reason" className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLeaveModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Submit</button>
            </div>
          </form>
        </Modal>
      )}

      {correctModal && (
        <Modal title={`Correct Attendance — ${correctModal.employeeName}`} theme={theme} onClose={() => setCorrectModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleCorrectAttendance} className="space-y-3 text-xs">
            <select value={correctModal.status} onChange={(e) => setCorrectModal({ ...correctModal, status: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              {['Present', 'Late', 'Half Day', 'Absent', 'On Leave'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input type="text" required placeholder="Authorization reason..." value={correctModal.correctionReason} onChange={(e) => setCorrectModal({ ...correctModal, correctionReason: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCorrectModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Save Correction</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
