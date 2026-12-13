import { useState, useEffect, useCallback, useRef } from 'react';
import {
  UserSquare2,
  Plus,
  Eye,
  Pencil,
  Trash2,
  CloudUpload,
  Building2,
} from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDate } from '../utils/formatters';
import {
  PageBanner,
  Modal,
  ConfirmDialog,
  StatusBadge,
  AlertBanner,
} from '../components/common/UiPrimitives';

const INITIAL_EMP = {
  name: '',
  gender: 'Male',
  email: '',
  phone: '',
  address: '',
  department: 'Service',
  position: 'Server',
  joinDate: '',
  dob: '',
  nid: '',
  spouseName: 'N/A',
  fatherName: '',
  motherName: '',
  employmentStatus: 'Active',
  image: '',
  emergencyContact: { name: '', relation: '', phone: '' },
  paymentMethod: 'cash',
  bankDetails: { bankName: '', branchName: '', accountName: '', accountNumber: '' },
  mobileBankingDetails: { provider: 'bKash', accountNumber: '' },
  salaryStructure: {
    payType: 'monthly',
    basicSalary: 18000,
    dailyRate: 0,
    hourlyRate: 0,
    houseRentAllowance: 0,
    medicalAllowance: 0,
    transportAllowance: 0,
    foodAllowance: 0,
    otherAllowances: 0,
    fixedDeductions: 0,
  },
};

export default function EmployeesPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();
  const fileInputRef = useRef(null);

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  const [modalForm, setModalForm] = useState(null);
  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDesig, setNewDesig] = useState({ name: '', department: 'Service', canServeTables: false });
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [empRes, orgRes] = await Promise.all([
        api.get(`/hr/employees?department=${encodeURIComponent(deptFilter)}&search=${encodeURIComponent(searchQuery)}`),
        api.get('/hr/departments'),
      ]);
      setEmployees(empRes.employees || []);
      setDepartments(orgRes.departments || []);
      setDesignations(orgRes.designations || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [deptFilter, searchQuery]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handlePhotoUpload = async (file) => {
    if (!file) return;
    try {
      const res = await api.uploadFile(file);
      setModalForm((prev) => ({ ...prev, image: res.url }));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    try {
      if (modalForm._id) {
        await api.put(`/hr/employees/${modalForm._id}`, modalForm);
        setNotice({ type: 'success', text: 'Employee profile updated.' });
      } else {
        await api.post('/hr/employees', modalForm);
        setNotice({ type: 'success', text: 'New employee added.' });
      }
      setModalForm(null);
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDeactivateEmployee = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/hr/employees/${deleteTarget._id}`);
      setDeleteTarget(null);
      setNotice({ type: 'success', text: 'Employee marked as terminated.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleAddDepartment = async (e) => {
    e.preventDefault();
    try {
      if (newDeptName.trim()) {
        await api.post('/hr/departments', { name: newDeptName.trim() });
      }
      if (newDesig.name.trim()) {
        await api.post('/hr/designations', newDesig);
      }
      setNewDeptName('');
      setNewDesig({ name: '', department: 'Service', canServeTables: false });
      setDeptModalOpen(false);
      setNotice({ type: 'success', text: 'Departments / designations updated.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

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
        icon={UserSquare2}
        title="Employee Management"
        description="Manage restaurant staff profiles, departments, designations, salary structures, and payment methods."
        theme={theme}
        actions={
          hasPermission('employees:manage') && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDeptModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5" /> Departments & Roles
              </button>
              <button
                type="button"
                onClick={() => setModalForm(structuredClone(INITIAL_EMP))}
                className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> Add Employee
              </button>
            </div>
          )
        }
      />

      <AlertBanner
        type={notice.type}
        message={notice.text}
        onDismiss={() => setNotice({ type: 'info', text: '' })}
      />

      <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, ID, phone, position..."
              className="page-search w-64 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200">
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Department / Designation</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">Salary Structure</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {employees.map((emp) => {
                const sal = emp.salaryStructure || {};
                const gross =
                  (sal.basicSalary || 0) +
                  (sal.houseRentAllowance || 0) +
                  (sal.medicalAllowance || 0) +
                  (sal.transportAllowance || 0) +
                  (sal.foodAllowance || 0) +
                  (sal.otherAllowances || 0);
                return (
                  <tr key={emp._id}>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        {emp.image ? (
                          <img src={emp.image} alt="" className="h-9 w-9 rounded-full object-cover" />
                        ) : (
                          <span
                            className="flex h-9 w-9 items-center justify-center rounded-full font-bold"
                            style={{ backgroundColor: theme.panelBg, color: theme.primary }}
                          >
                            {emp.name.charAt(0)}
                          </span>
                        )}
                        <div>
                          <div className="font-semibold">{emp.name}</div>
                          <div className="text-[11px] opacity-65">{emp.employeeCode} • Joined {emp.joinDate}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium">{emp.position}</div>
                      <div className="text-[11px] opacity-65">{emp.department}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div>{emp.phone}</div>
                      <div className="text-[11px] opacity-65">{emp.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold">
                        {sal.payType === 'daily'
                          ? `${formatBDT(sal.dailyRate)}/day`
                          : sal.payType === 'hourly'
                            ? `${formatBDT(sal.hourlyRate)}/hr`
                            : `${formatBDT(gross)}/mo`}
                      </div>
                      <div className="text-[11px] uppercase opacity-65">Via {emp.paymentMethod || 'cash'}</div>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={emp.employmentStatus || 'Active'}
                        tone={emp.employmentStatus === 'Active' ? 'green' : emp.employmentStatus === 'Terminated' ? 'red' : 'amber'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3 text-right space-x-1">
                      <button
                        type="button"
                        title="View Profile"
                        onClick={() => setViewingEmployee(emp)}
                        className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {hasPermission('employees:manage') && (
                        <>
                          <button
                            type="button"
                            title="Edit"
                            onClick={() =>
                              setModalForm({
                                ...structuredClone(INITIAL_EMP),
                                ...emp,
                                emergencyContact: { ...INITIAL_EMP.emergencyContact, ...(emp.emergencyContact || {}) },
                                bankDetails: { ...INITIAL_EMP.bankDetails, ...(emp.bankDetails || {}) },
                                mobileBankingDetails: { ...INITIAL_EMP.mobileBankingDetails, ...(emp.mobileBankingDetails || {}) },
                                salaryStructure: { ...INITIAL_EMP.salaryStructure, ...(emp.salaryStructure || {}) },
                              })
                            }
                            className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Deactivate"
                            onClick={() => setDeleteTarget(emp)}
                            className="rounded p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalForm && (
        <Modal
          title={modalForm._id ? `Edit Employee — ${modalForm.name}` : 'Add New Employee'}
          theme={theme}
          onClose={() => setModalForm(null)}
          maxWidth="max-w-4xl"
        >
          <form onSubmit={handleSaveEmployee} className="space-y-5 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block font-semibold mb-1">Full Name *</label>
                <input type="text" required value={modalForm.name} onChange={(e) => setModalForm({ ...modalForm, name: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email *</label>
                <input type="email" required value={modalForm.email} onChange={(e) => setModalForm({ ...modalForm, email: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Phone (01XXXXXXXXX) *</label>
                <input type="tel" required value={modalForm.phone} onChange={(e) => setModalForm({ ...modalForm, phone: e.target.value })} placeholder="017XXXXXXXX" className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Department</label>
                <select value={modalForm.department} onChange={(e) => setModalForm({ ...modalForm, department: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                  {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Designation *</label>
                <select value={modalForm.position} onChange={(e) => setModalForm({ ...modalForm, position: e.target.value, designation: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                  {designations.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Employment Status</label>
                <select value={modalForm.employmentStatus} onChange={(e) => setModalForm({ ...modalForm, employmentStatus: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                  {['Active', 'Probation', 'On Leave', 'Suspended', 'Resigned', 'Terminated'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Joining Date *</label>
                <input type="date" required value={modalForm.joinDate} onChange={(e) => setModalForm({ ...modalForm, joinDate: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">NID (10/13/17 digits)</label>
                <input type="text" value={modalForm.nid} onChange={(e) => setModalForm({ ...modalForm, nid: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Gender</label>
                <select value={modalForm.gender} onChange={(e) => setModalForm({ ...modalForm, gender: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Present Address</label>
                <input type="text" value={modalForm.address} onChange={(e) => setModalForm({ ...modalForm, address: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Emergency Contact Phone</label>
                <input type="tel" value={modalForm.emergencyContact.phone} onChange={(e) => setModalForm({ ...modalForm, emergencyContact: { ...modalForm.emergencyContact, phone: e.target.value } })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="border-t border-stone-200 pt-3">
              <h3 className="font-bold mb-2">Salary Structure & Payment Method</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block font-semibold mb-1">Pay Type</label>
                  <select
                    value={modalForm.salaryStructure.payType}
                    onChange={(e) => setModalForm({ ...modalForm, salaryStructure: { ...modalForm.salaryStructure, payType: e.target.value } })}
                    className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="daily">Daily Wage</option>
                    <option value="hourly">Hourly Wage</option>
                  </select>
                </div>
                {modalForm.salaryStructure.payType === 'monthly' && (
                  <div>
                    <label className="block font-semibold mb-1">Basic Salary (BDT)</label>
                    <input type="number" min="0" value={modalForm.salaryStructure.basicSalary} onChange={(e) => setModalForm({ ...modalForm, salaryStructure: { ...modalForm.salaryStructure, basicSalary: Number(e.target.value) } })} className="w-full rounded border border-stone-300 px-2.5 py-1.5" />
                  </div>
                )}
                {modalForm.salaryStructure.payType === 'daily' && (
                  <div>
                    <label className="block font-semibold mb-1">Daily Rate (BDT)</label>
                    <input type="number" min="0" value={modalForm.salaryStructure.dailyRate} onChange={(e) => setModalForm({ ...modalForm, salaryStructure: { ...modalForm.salaryStructure, dailyRate: Number(e.target.value) } })} className="w-full rounded border border-stone-300 px-2.5 py-1.5" />
                  </div>
                )}
                {modalForm.salaryStructure.payType === 'hourly' && (
                  <div>
                    <label className="block font-semibold mb-1">Hourly Rate (BDT)</label>
                    <input type="number" min="0" value={modalForm.salaryStructure.hourlyRate} onChange={(e) => setModalForm({ ...modalForm, salaryStructure: { ...modalForm.salaryStructure, hourlyRate: Number(e.target.value) } })} className="w-full rounded border border-stone-300 px-2.5 py-1.5" />
                  </div>
                )}
                <div>
                  <label className="block font-semibold mb-1">House Rent Allow.</label>
                  <input type="number" min="0" value={modalForm.salaryStructure.houseRentAllowance} onChange={(e) => setModalForm({ ...modalForm, salaryStructure: { ...modalForm.salaryStructure, houseRentAllowance: Number(e.target.value) } })} className="w-full rounded border border-stone-300 px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Transport / Food Allow.</label>
                  <input type="number" min="0" value={modalForm.salaryStructure.transportAllowance} onChange={(e) => setModalForm({ ...modalForm, salaryStructure: { ...modalForm.salaryStructure, transportAllowance: Number(e.target.value) } })} className="w-full rounded border border-stone-300 px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Method</label>
                  <select value={modalForm.paymentMethod} onChange={(e) => setModalForm({ ...modalForm, paymentMethod: e.target.value })} className="w-full rounded border border-stone-300 px-2.5 py-1.5">
                    <option value="cash">Cash</option>
                    <option value="bank">Bank Transfer</option>
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="rocket">Rocket</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Bank / MFS Account #</label>
                  <input
                    type="text"
                    value={modalForm.paymentMethod === 'bank' ? modalForm.bankDetails.accountNumber : modalForm.mobileBankingDetails.accountNumber}
                    onChange={(e) => {
                      if (modalForm.paymentMethod === 'bank') {
                        setModalForm({ ...modalForm, bankDetails: { ...modalForm.bankDetails, accountNumber: e.target.value } });
                      } else {
                        setModalForm({ ...modalForm, mobileBankingDetails: { ...modalForm.mobileBankingDetails, accountNumber: e.target.value } });
                      }
                    }}
                    className="w-full rounded border border-stone-300 px-2.5 py-1.5"
                  />
                </div>
              </div>
            </div>

            <div>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e.target.files?.[0])} />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded border border-dashed border-stone-300 px-3 py-2 cursor-pointer">
                <CloudUpload className="h-4 w-4" /> Upload Profile Photo
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalForm(null)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>
                {modalForm._id ? 'Update Employee' : 'Save Employee'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {viewingEmployee && (
        <Modal title={`${viewingEmployee.name} (${viewingEmployee.employeeCode})`} theme={theme} onClose={() => setViewingEmployee(null)}>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div><strong>Department:</strong> {viewingEmployee.department}</div>
              <div><strong>Designation:</strong> {viewingEmployee.position}</div>
              <div><strong>Phone:</strong> {viewingEmployee.phone}</div>
              <div><strong>Email:</strong> {viewingEmployee.email}</div>
              <div><strong>NID:</strong> {viewingEmployee.nid || '—'}</div>
              <div><strong>Join Date:</strong> {viewingEmployee.joinDate}</div>
              <div className="col-span-2"><strong>Address:</strong> {viewingEmployee.address || '—'}</div>
            </div>
            <div className="border-t border-stone-200 pt-3">
              <h4 className="font-bold mb-2">Employment History</h4>
              <ul className="space-y-1.5">
                {(viewingEmployee.employmentHistory || []).map((h, i) => (
                  <li key={i} className="rounded border border-stone-200 px-3 py-2">
                    <strong>{h.event}</strong> — {h.details} ({formatDhakaDate(h.date)})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Modal>
      )}

      {deptModalOpen && (
        <Modal title="Add Custom Department or Designation" theme={theme} onClose={() => setDeptModalOpen(false)} maxWidth="max-w-md">
          <form onSubmit={handleAddDepartment} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">New Department Name</label>
              <input type="text" value={newDeptName} onChange={(e) => setNewDeptName(e.target.value)} placeholder="e.g. Catering" className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
            </div>
            <div className="border-t border-stone-200 pt-3 space-y-2">
              <label className="block font-semibold">New Designation Name</label>
              <input type="text" value={newDesig.name} onChange={(e) => setNewDesig({ ...newDesig, name: e.target.value })} placeholder="e.g. Pastry Chef" className="w-full rounded border border-stone-300 px-3 py-2 text-sm" />
              <select value={newDesig.department} onChange={(e) => setNewDesig({ ...newDesig, department: e.target.value })} className="w-full rounded border border-stone-300 px-3 py-2 text-sm">
                {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
              </select>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={newDesig.canServeTables} onChange={(e) => setNewDesig({ ...newDesig, canServeTables: e.target.checked })} />
                <span>Can serve dining tables</span>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeptModalOpen(false)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Save</button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Deactivate Employee"
          message={`Mark ${deleteTarget.name} as Terminated? Historical attendance and payroll records will be preserved.`}
          confirmLabel="Deactivate"
          theme={theme}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeactivateEmployee}
        />
      )}
    </div>
  );
}
