import { useState, useEffect, useCallback } from 'react';
import { Wallet, Play, CheckCircle, CreditCard, Printer, Plus } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDate, getCurrentMonthDhaka } from '../utils/formatters';
import { printPayslip } from '../components/receipts/PrintDocuments';
import { PageBanner, Modal, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

export default function PayrollPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { settings, hasPermission } = useAuth();

  const [periodMonth, setPeriodMonth] = useState(getCurrentMonthDhaka());
  const [payrolls, setPayrolls] = useState([]);
  const [advances, setAdvances] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [payModal, setPayModal] = useState(null);
  const [advModal, setAdvModal] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [payRes, empRes] = await Promise.all([
        api.get(`/hr/payroll?periodMonth=${periodMonth}`),
        api.get('/hr/employees?status=Active').catch(() => ({ employees: [] })),
      ]);
      setPayrolls(payRes.payrolls || []);
      setAdvances(payRes.advances || []);
      setEmployees(empRes.employees || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [periodMonth]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleGenerate = async () => {
    try {
      const res = await api.post('/hr/payroll/generate', { periodMonth });
      setNotice({
        type: 'success',
        text: `Generated/updated ${res.payrolls?.length || 0} payroll records for ${periodMonth}.`,
      });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleApprove = async (id) => {
    try {
      await api.post(`/hr/payroll/${id}/approve`);
      setNotice({ type: 'success', text: 'Payroll approved for payment.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handlePaySalary = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/hr/payroll/${payModal.payroll._id}/pay`, {
        amount: Number(payModal.amount),
        paymentMethod: payModal.paymentMethod,
        reference: payModal.reference,
      });
      setPayModal(null);
      setNotice({
        type: 'success',
        text: 'Salary payment recorded and logged automatically in financial expenses.',
      });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleIssueAdvance = async (e) => {
    e.preventDefault();
    try {
      await api.post('/hr/payroll/advances', {
        ...advModal,
        amount: Number(advModal.amount),
        monthlyInstallment: Number(advModal.monthlyInstallment || advModal.amount),
      });
      setAdvModal(null);
      setNotice({ type: 'success', text: 'Salary advance/loan disbursed.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const totalNet = payrolls.reduce((s, p) => s + (p.netSalary || 0), 0);
  const totalPaid = payrolls.reduce((s, p) => s + (p.paidAmount || 0), 0);
  const totalLiability = payrolls.reduce((s, p) => s + (p.dueAmount || 0), 0);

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
        icon={Wallet}
        title="Payroll & Salary Management"
        description="Generate monthly payroll from attendance & overtime, approve payouts, track partial payments, and print payslips."
        theme={theme}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 outline-none"
            />
            {hasPermission('payroll:prepare') && (
              <button
                type="button"
                onClick={handleGenerate}
                className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Play className="h-3.5 w-3.5" /> Generate Payroll
              </button>
            )}
            {hasPermission('payroll:pay', 'payroll:prepare') && (
              <button
                type="button"
                onClick={() =>
                  setAdvModal({
                    employeeId: employees[0]?._id || '',
                    type: 'Advance',
                    amount: 2000,
                    monthlyInstallment: 2000,
                    paymentMethod: 'cash',
                    reason: '',
                  })
                }
                className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Salary Advance / Loan
              </button>
            )}
          </div>
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      {/* Payroll Liability vs Paid Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={`rounded-xl border p-4 shadow-xs ${cardClass}`}>
          <p className="text-xs opacity-70">Total Net Payroll ({periodMonth})</p>
          <p className="mt-1 text-2xl font-bold">{formatBDT(totalNet)}</p>
        </div>
        <div className={`rounded-xl border p-4 shadow-xs ${cardClass}`}>
          <p className="text-xs opacity-70">Actual Cash Salaries Paid</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{formatBDT(totalPaid)}</p>
        </div>
        <div className={`rounded-xl border p-4 shadow-xs ${cardClass}`}>
          <p className="text-xs opacity-70">Outstanding Salary Liabilities (Unpaid)</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{formatBDT(totalLiability)}</p>
        </div>
      </div>

      <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Payroll #</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Basic + Allow + OT</th>
                <th className="py-2.5 px-3">Deductions / Recoveries</th>
                <th className="py-2.5 px-3">Net / Paid / Due</th>
                <th className="py-2.5 px-3">Approval</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {payrolls.map((p) => {
                const totalDed =
                  (p.deductions || 0) +
                  (p.advanceRecovery || 0) +
                  (p.loanRecovery || 0) +
                  (p.otherRecoveries || 0);
                return (
                  <tr key={p._id}>
                    <td className="py-3 px-3 font-bold">{p.payrollNumber}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold">{p.employeeId?.name || '—'}</div>
                      <div className="text-[11px] opacity-65">
                        {p.workedDays}d / {p.overtimeHours}h OT
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {formatBDT(p.basicSalary)} + {formatBDT(p.allowances)} + {formatBDT(p.overtimePay)}
                    </td>
                    <td className="py-3 px-3 text-red-600">-{formatBDT(totalDed)}</td>
                    <td className="py-3 px-3">
                      <div className="font-bold">{formatBDT(p.netSalary)}</div>
                      <div className="text-[11px] opacity-75">
                        Paid: {formatBDT(p.paidAmount)} • Due: {formatBDT(p.dueAmount)}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={p.approvalStatus}
                        tone={p.approvalStatus === 'Approved' ? 'green' : 'amber'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={p.paymentStatus}
                        tone={p.paymentStatus === 'Paid' ? 'green' : p.paymentStatus === 'Partial' ? 'blue' : 'red'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3 text-right space-x-1">
                      <button
                        type="button"
                        title="Print Payslip"
                        onClick={() => printPayslip(p, settings)}
                        className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                      {p.approvalStatus !== 'Approved' && hasPermission('payroll:approve') && (
                        <button
                          type="button"
                          onClick={() => handleApprove(p._id)}
                          className="inline-flex items-center gap-1 rounded bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      {p.approvalStatus === 'Approved' && p.dueAmount > 0 && hasPermission('payroll:pay') && (
                        <button
                          type="button"
                          onClick={() =>
                            setPayModal({
                              payroll: p,
                              amount: p.dueAmount,
                              paymentMethod: p.employeeId?.paymentMethod || 'cash',
                              reference: '',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                          style={{ backgroundColor: theme.primary }}
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Pay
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

      {advances.length > 0 && (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <h2 className="mb-3 text-sm font-bold">Employee Advances & Loans</h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2 px-3">Employee</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">Amount</th>
                <th className="py-2 px-3">Recovered</th>
                <th className="py-2 px-3">Remaining</th>
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {advances.map((a) => (
                <tr key={a._id}>
                  <td className="py-2 px-3 font-semibold">{a.employeeId?.name || '—'}</td>
                  <td className="py-2 px-3">{a.type}</td>
                  <td className="py-2 px-3">{formatBDT(a.amount)}</td>
                  <td className="py-2 px-3 text-emerald-600">{formatBDT(a.recoveredAmount)}</td>
                  <td className="py-2 px-3 font-bold">{formatBDT(a.remainingAmount)}</td>
                  <td className="py-2 px-3">{formatDhakaDate(a.disbursedAt)}</td>
                  <td className="py-2 px-3">
                    <StatusBadge label={a.status} tone={a.status === 'Settled' ? 'green' : 'amber'} isDark={isDark} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {payModal && (
        <Modal
          title={`Pay Salary — ${payModal.payroll.employeeId?.name}`}
          theme={theme}
          onClose={() => setPayModal(null)}
          maxWidth="max-w-md"
        >
          <form onSubmit={handlePaySalary} className="space-y-3 text-xs">
            <p>Remaining Due: <strong>{formatBDT(payModal.payroll.dueAmount)}</strong></p>
            <div>
              <label className="block font-semibold mb-1">Payment Amount (BDT) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={payModal.payroll.dueAmount}
                required
                value={payModal.amount}
                onChange={(e) => setPayModal({ ...payModal, amount: e.target.value })}
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <select value={payModal.paymentMethod} onChange={(e) => setPayModal({ ...payModal, paymentMethod: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                <option value="cash">Cash</option>
                <option value="bank">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
              </select>
            </div>
            <input type="text" placeholder="Reference / TrxID" value={payModal.reference} onChange={(e) => setPayModal({ ...payModal, reference: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Confirm Payment</button>
            </div>
          </form>
        </Modal>
      )}

      {advModal && (
        <Modal title="Disburse Salary Advance / Loan" theme={theme} onClose={() => setAdvModal(null)} maxWidth="max-w-md">
          <form onSubmit={handleIssueAdvance} className="space-y-3 text-xs">
            <select value={advModal.employeeId} onChange={(e) => setAdvModal({ ...advModal, employeeId: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              {employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}
            </select>
            <select value={advModal.type} onChange={(e) => setAdvModal({ ...advModal, type: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
              <option value="Advance">Salary Advance</option>
              <option value="Loan">Staff Loan</option>
            </select>
            <input type="number" required min="1" placeholder="Amount (BDT)" value={advModal.amount} onChange={(e) => setAdvModal({ ...advModal, amount: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <input type="number" min="0" placeholder="Monthly Recovery Installment" value={advModal.monthlyInstallment} onChange={(e) => setAdvModal({ ...advModal, monthlyInstallment: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <input type="text" placeholder="Reason" value={advModal.reason} onChange={(e) => setAdvModal({ ...advModal, reason: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdvModal(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Disburse</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
