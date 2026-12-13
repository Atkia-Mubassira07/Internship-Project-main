import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Plus,
  Trash2,
  CalendarClock,
  History,
  Armchair,
  CloudUpload,
} from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { canServeTables } from '../data/employeeRoles';
import { api } from '../api/client';
import { useAuth } from '../context/useAuth';
import { formatBDT, formatDhakaDateTime } from '../utils/formatters';
import {
  PageBanner,
  Modal,
  ConfirmDialog,
  StatusBadge,
  AlertBanner,
} from '../components/common/UiPrimitives';

export default function TablesPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission } = useAuth();
  const fileInputRef = useRef(null);

  const [tab, setTab] = useState('tables');
  const [tables, setTables] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [tableForm, setTableForm] = useState({ name: '', seats: 4, section: 'Main Hall', image: '' });
  const [historyModal, setHistoryModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [isReserveModalOpen, setIsReserveModalOpen] = useState(false);
  const [reserveForm, setReserveForm] = useState({
    tableId: '',
    customerName: '',
    customerPhone: '',
    guestCount: 2,
    reservedFor: '',
    notes: '',
  });

  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const loadData = useCallback(async () => {
    try {
      const [tblRes, empRes, resList] = await Promise.all([
        api.get('/tables'),
        api.get('/hr/employees').catch(() => ({ employees: [] })),
        api.get('/tables/reservations/list').catch(() => ({ reservations: [] })),
      ]);
      setTables(tblRes.tables || []);
      setEmployees((empRes.employees || []).filter(canServeTables));
      setReservations(resList.reservations || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleImageUpload = async (file) => {
    if (!file) return;
    try {
      const res = await api.uploadFile(file);
      setTableForm((prev) => ({ ...prev, image: res.url }));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCreateTable = async (e) => {
    e.preventDefault();
    try {
      await api.post('/tables', {
        ...tableForm,
        seats: Number(tableForm.seats) || 4,
      });
      setIsTableModalOpen(false);
      setTableForm({ name: '', seats: 4, section: 'Main Hall', image: '' });
      setNotice({ type: 'success', text: 'Table added successfully.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleAssignStaff = async (tableId, employeeId) => {
    try {
      await api.patch(`/tables/${tableId}/assign`, { employeeId: employeeId || null });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDeleteTable = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/tables/${deleteTarget._id}`);
      setDeleteTarget(null);
      setNotice({ type: 'success', text: 'Table deactivated.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleViewHistory = async (table) => {
    try {
      const res = await api.get(`/tables/${table._id}/history`);
      setHistoryModal({ table, orders: res.orders || [] });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCreateReservation = async (e) => {
    e.preventDefault();
    try {
      await api.post('/tables/reservations', {
        ...reserveForm,
        guestCount: Number(reserveForm.guestCount) || 2,
      });
      setIsReserveModalOpen(false);
      setReserveForm({
        tableId: '',
        customerName: '',
        customerPhone: '',
        guestCount: 2,
        reservedFor: '',
        notes: '',
      });
      setNotice({ type: 'success', text: 'Table reservation confirmed.' });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleReservationStatus = async (id, status) => {
    try {
      await api.patch(`/tables/reservations/${id}/status`, { status });
      loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const filteredTables = tables.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.section.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.assignedEmployee || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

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
        icon={Armchair}
        title="Tables & Reservations"
        description="Track live table availability, server assignments, order history, and customer reservations."
        theme={theme}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('tables')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'tables' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'tables' ? { backgroundColor: theme.primary } : undefined}
            >
              Tables ({tables.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('reservations')}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'reservations' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
              }`}
              style={tab === 'reservations' ? { backgroundColor: theme.primary } : undefined}
            >
              <CalendarClock className="inline h-3.5 w-3.5 mr-1" />
              Reservations ({reservations.length})
            </button>
            {tab === 'tables' && hasPermission('tables:manage') && (
              <button
                type="button"
                onClick={() => setIsTableModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-md px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> Add Table
              </button>
            )}
            {tab === 'reservations' && hasPermission('tables:reserve') && (
              <button
                type="button"
                onClick={() => setIsReserveModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-md px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                <Plus className="h-4 w-4" /> New Reservation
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

      {tab === 'tables' ? (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex justify-between items-center">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search table, section, server..."
              className="page-search w-64 rounded-md border border-stone-300 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">Table</th>
                  <th className="py-2.5 px-3">Section</th>
                  <th className="py-2.5 px-3">Seats</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Assigned Server</th>
                  <th className="py-2.5 px-3">Active Order</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredTables.map((t) => (
                  <tr key={t._id}>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        {t.image ? (
                          <img src={t.image} alt="" className="h-9 w-9 rounded-lg object-cover" />
                        ) : (
                          <span
                            className="flex h-9 w-9 items-center justify-center rounded-lg font-bold"
                            style={{ backgroundColor: theme.panelBg, color: theme.primary }}
                          >
                            {t.name.slice(0, 2)}
                          </span>
                        )}
                        <span className="font-semibold">{t.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3">{t.section}</td>
                    <td className="py-3 px-3">{t.seats}</td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={t.status}
                        tone={t.status === 'Available' ? 'green' : t.status === 'Reserved' ? 'amber' : 'red'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3">
                      {hasPermission('tables:manage') ? (
                        <select
                          value={t.assignedEmployeeId || ''}
                          onChange={(e) => handleAssignStaff(t._id, e.target.value)}
                          className="rounded border border-stone-300 bg-transparent px-2 py-1 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {employees.map((emp) => (
                            <option key={emp._id} value={emp._id}>
                              {emp.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        t.assignedEmployee || 'Unassigned'
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {t.currentOrderId ? (
                        <span>
                          <strong>{t.currentOrderId.orderNumber}</strong> ({formatBDT(t.currentOrderId.totalAmount)})
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3 px-3 text-right space-x-1">
                      <button
                        type="button"
                        title="Order History"
                        onClick={() => handleViewHistory(t)}
                        className="rounded p-1.5 hover:bg-stone-100 cursor-pointer"
                      >
                        <History className="h-4 w-4" />
                      </button>
                      {hasPermission('tables:manage') && (
                        <button
                          type="button"
                          title="Delete Table"
                          onClick={() => setDeleteTarget(t)}
                          className="rounded p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2.5 px-3">Res #</th>
                  <th className="py-2.5 px-3">Table</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Guests</th>
                  <th className="py-2.5 px-3">Reserved For</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {reservations.map((r) => (
                  <tr key={r._id}>
                    <td className="py-3 px-3 font-bold">{r.reservationNumber}</td>
                    <td className="py-3 px-3">{r.tableId?.name || '—'}</td>
                    <td className="py-3 px-3">
                      <div>{r.customerName}</div>
                      <div className="text-[11px] opacity-70">{r.customerPhone}</div>
                    </td>
                    <td className="py-3 px-3">{r.guestCount}</td>
                    <td className="py-3 px-3">{formatDhakaDateTime(r.reservedFor)}</td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={r.status}
                        tone={r.status === 'Seated' || r.status === 'Completed' ? 'green' : r.status === 'Reserved' ? 'amber' : 'red'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      {hasPermission('tables:reserve') && (
                        <select
                          value={r.status}
                          onChange={(e) => handleReservationStatus(r._id, e.target.value)}
                          className="rounded border border-stone-300 bg-transparent px-2 py-1 text-xs"
                        >
                          {['Reserved', 'Seated', 'Completed', 'Cancelled', 'No-Show'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isTableModalOpen && (
        <Modal title="Add Restaurant Table" theme={theme} onClose={() => setIsTableModalOpen(false)} maxWidth="max-w-md">
          <form onSubmit={handleCreateTable} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Table Name / Number *</label>
              <input
                type="text"
                required
                value={tableForm.name}
                onChange={(e) => setTableForm({ ...tableForm, name: e.target.value })}
                placeholder="e.g. Table 07"
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Seats *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={tableForm.seats}
                  onChange={(e) => setTableForm({ ...tableForm, seats: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Section</label>
                <input
                  type="text"
                  value={tableForm.section}
                  onChange={(e) => setTableForm({ ...tableForm, section: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded border border-dashed border-stone-300 px-3 py-2 cursor-pointer"
              >
                <CloudUpload className="h-4 w-4" /> Upload Table Photo (Optional)
              </button>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setIsTableModalOpen(false)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Add Table</button>
            </div>
          </form>
        </Modal>
      )}

      {isReserveModalOpen && (
        <Modal title="New Table Reservation" theme={theme} onClose={() => setIsReserveModalOpen(false)} maxWidth="max-w-md">
          <form onSubmit={handleCreateReservation} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Table *</label>
              <select
                required
                value={reserveForm.tableId}
                onChange={(e) => setReserveForm({ ...reserveForm, tableId: e.target.value })}
                className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
              >
                <option value="">Choose a table</option>
                {tables.map((t) => (
                  <option key={t._id} value={t._id}>{t.name} ({t.seats} seats)</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={reserveForm.customerName}
                  onChange={(e) => setReserveForm({ ...reserveForm, customerName: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Phone *</label>
                <input
                  type="tel"
                  required
                  value={reserveForm.customerPhone}
                  onChange={(e) => setReserveForm({ ...reserveForm, customerPhone: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Guest Count *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={reserveForm.guestCount}
                  onChange={(e) => setReserveForm({ ...reserveForm, guestCount: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Date & Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={reserveForm.reservedFor}
                  onChange={(e) => setReserveForm({ ...reserveForm, reservedFor: e.target.value })}
                  className="w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsReserveModalOpen(false)} className="rounded border px-4 py-2 font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="rounded px-4 py-2 font-semibold text-white cursor-pointer" style={{ backgroundColor: theme.primary }}>Reserve Table</button>
            </div>
          </form>
        </Modal>
      )}

      {historyModal && (
        <Modal title={`Order History — ${historyModal.table.name}`} theme={theme} onClose={() => setHistoryModal(null)}>
          {historyModal.orders.length === 0 ? (
            <p className="py-6 text-center text-xs opacity-60">No past orders recorded for this table.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2 px-2">Order #</th>
                  <th className="py-2 px-2">Customer</th>
                  <th className="py-2 px-2">Date</th>
                  <th className="py-2 px-2">Total</th>
                  <th className="py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {historyModal.orders.map((o) => (
                  <tr key={o._id}>
                    <td className="py-2 px-2 font-semibold">{o.orderNumber}</td>
                    <td className="py-2 px-2">{o.customerName}</td>
                    <td className="py-2 px-2">{formatDhakaDateTime(o.createdAt)}</td>
                    <td className="py-2 px-2">{formatBDT(o.totalAmount)}</td>
                    <td className="py-2 px-2">{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Deactivate Table"
          message={`Are you sure you want to remove "${deleteTarget.name}" from active tables?`}
          confirmLabel="Remove Table"
          theme={theme}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteTable}
        />
      )}
    </div>
  );
}
