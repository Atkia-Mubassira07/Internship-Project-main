import { useState, useEffect, useCallback } from 'react';
import { Settings, Plus, Shield, Users, Check, Pencil } from 'lucide-react';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';
import { useAuth, ROLE_DISPLAY_LABELS } from '../context/useAuth';
import { PageBanner, Modal, StatusBadge, AlertBanner } from '../components/common/UiPrimitives';

export default function UsersRolesPage({ currentTheme }) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { hasPermission, refreshSettings } = useAuth();

  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [allPermissions, setAllPermissions] = useState([]);
  const [settingsForm, setSettingsForm] = useState(null);
  const [notice, setNotice] = useState({ type: 'info', text: '' });

  const [userModal, setUserModal] = useState(null);
  const [editingRole, setEditingRole] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const promises = [api.get('/admin/settings')];
      if (hasPermission('users:manage')) promises.push(api.get('/admin/users'));
      if (hasPermission('roles:manage', 'users:manage')) promises.push(api.get('/admin/roles'));
      const results = await Promise.all(promises);
      setSettingsForm(results[0].settings);
      let idx = 1;
      if (hasPermission('users:manage')) {
        setUsers(results[idx]?.users || []);
        idx++;
      }
      if (hasPermission('roles:manage', 'users:manage')) {
        setRoles(results[idx]?.roles || []);
        setAllPermissions(results[idx]?.allPermissions || []);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, [hasPermission]);

  useEffect(() => {
    const t = setTimeout(loadAll, 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      if (userModal._id) {
        await api.put(`/admin/users/${userModal._id}`, userModal);
        setNotice({ type: 'success', text: 'User account updated.' });
      } else {
        await api.post('/admin/users', userModal);
        setNotice({ type: 'success', text: 'New user created.' });
      }
      setUserModal(null);
      loadAll();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveRolePermissions = async () => {
    try {
      await api.put(`/admin/roles/${editingRole.role}`, {
        label: editingRole.label,
        permissions: editingRole.permissions,
      });
      setNotice({ type: 'success', text: `Updated permissions for ${editingRole.label}.` });
      setEditingRole(null);
      loadAll();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', settingsForm);
      await refreshSettings();
      setNotice({ type: 'success', text: 'System settings saved.' });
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
        icon={Settings}
        title="Users, Roles & System Settings"
        description="Manage RBAC permissions, staff accounts, VAT/tax rates, and Bangladesh payroll policies."
        theme={theme}
        actions={
          <div className="flex gap-2">
            {hasPermission('users:manage') && (
              <button
                type="button"
                onClick={() => setTab('users')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  tab === 'users' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
                }`}
                style={tab === 'users' ? { backgroundColor: theme.primary } : undefined}
              >
                <Users className="inline h-3.5 w-3.5 mr-1" /> Users
              </button>
            )}
            {hasPermission('roles:manage') && (
              <button
                type="button"
                onClick={() => setTab('roles')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  tab === 'roles' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
                }`}
                style={tab === 'roles' ? { backgroundColor: theme.primary } : undefined}
              >
                <Shield className="inline h-3.5 w-3.5 mr-1" /> Role Permissions
              </button>
            )}
            {hasPermission('settings:manage') && (
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  tab === 'settings' ? 'text-white' : 'border border-stone-300 bg-white text-stone-700'
                }`}
                style={tab === 'settings' ? { backgroundColor: theme.primary } : undefined}
              >
                <Settings className="inline h-3.5 w-3.5 mr-1" /> Restaurant Settings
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

      {tab === 'users' && hasPermission('users:manage') && (
        <div className={`theme-table-card rounded-xl border p-5 shadow-xs ${cardClass}`}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">System Users ({users.length})</h2>
            <button
              type="button"
              onClick={() =>
                setUserModal({
                  name: '',
                  email: '',
                  password: '',
                  role: 'cashier',
                  phone: '',
                  isActive: true,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: theme.primary }}
            >
              <Plus className="h-4 w-4" /> Add User
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-600">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-3 px-3 font-semibold">{u.name}</td>
                    <td className="py-3 px-3">{u.email}</td>
                    <td className="py-3 px-3">
                      <StatusBadge label={ROLE_DISPLAY_LABELS[u.role] || u.role} tone="blue" isDark={isDark} />
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge
                        label={u.isActive ? 'Active' : 'Disabled'}
                        tone={u.isActive ? 'green' : 'red'}
                        isDark={isDark}
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setUserModal({ ...u, password: '' })}
                        className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium hover:bg-stone-100 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && hasPermission('roles:manage') && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {roles.map((r) => (
            <div key={r.role} className={`rounded-xl border p-5 shadow-xs ${cardClass}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">{r.label}</h3>
                  <p className="text-[11px] opacity-70">{r.permissions.length} permissions enabled</p>
                </div>
                {r.role !== 'superadmin' && (
                  <button
                    type="button"
                    onClick={() => setEditingRole({ ...r, permissions: [...r.permissions] })}
                    className="rounded-md border border-stone-300 px-3 py-1 text-xs font-semibold cursor-pointer hover:bg-stone-100"
                  >
                    Configure
                  </button>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {r.permissions.slice(0, 8).map((p) => (
                  <span key={p} className="rounded bg-stone-100 px-2 py-0.5 text-[10px] text-stone-700">
                    {p}
                  </span>
                ))}
                {r.permissions.length > 8 && (
                  <span className="text-[10px] opacity-70">+{r.permissions.length - 8} more</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'settings' && settingsForm && hasPermission('settings:manage') && (
        <form onSubmit={handleSaveSettings} className={`rounded-xl border p-6 shadow-xs space-y-6 ${cardClass}`}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Restaurant Name</label>
              <input
                type="text"
                value={settingsForm.restaurantName || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, restaurantName: e.target.value })}
                className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone (Bangladesh)</label>
              <input
                type="text"
                value={settingsForm.phone || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">BIN / Tax Registration #</label>
              <input
                type="text"
                value={settingsForm.binNumber || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, binNumber: e.target.value })}
                className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold mb-1">Address</label>
              <input
                type="text"
                value={settingsForm.address || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div className="border-t border-stone-200 pt-4">
            <h3 className="text-sm font-bold mb-3">VAT, Tax & Service Charge</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold mb-1">VAT Rate (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={settingsForm.vatRate ?? 5}
                  onChange={(e) => setSettingsForm({ ...settingsForm, vatRate: Number(e.target.value) })}
                  className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Service Charge (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={settingsForm.serviceChargeRate ?? 0}
                  onChange={(e) => setSettingsForm({ ...settingsForm, serviceChargeRate: Number(e.target.value) })}
                  className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
                />
              </div>
              <div className="flex items-center pt-5">
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settingsForm.vatInclusive)}
                    onChange={(e) => setSettingsForm({ ...settingsForm, vatInclusive: e.target.checked })}
                  />
                  <span>Menu prices are VAT-inclusive</span>
                </label>
              </div>
            </div>
          </div>

          <div className="border-t border-stone-200 pt-4">
            <h3 className="text-sm font-bold mb-3">Configurable Payroll & Overtime Policy</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <div>
                <label className="block text-xs font-semibold mb-1">Monthly Working Days</label>
                <input
                  type="number"
                  value={settingsForm.payrollPolicy?.standardMonthlyDays ?? 26}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      payrollPolicy: { ...settingsForm.payrollPolicy, standardMonthlyDays: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Daily Standard Hours</label>
                <input
                  type="number"
                  value={settingsForm.payrollPolicy?.standardDailyHours ?? 8}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      payrollPolicy: { ...settingsForm.payrollPolicy, standardDailyHours: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Overtime Multiplier</label>
                <input
                  type="number"
                  step="0.1"
                  value={settingsForm.payrollPolicy?.overtimeRateMultiplier ?? 1.5}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      payrollPolicy: { ...settingsForm.payrollPolicy, overtimeRateMultiplier: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Late Grace (mins)</label>
                <input
                  type="number"
                  value={settingsForm.payrollPolicy?.lateGraceMinutes ?? 15}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      payrollPolicy: { ...settingsForm.payrollPolicy, lateGraceMinutes: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Tax Deduction (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsForm.payrollPolicy?.taxDeductionRate ?? 0}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      payrollPolicy: { ...settingsForm.payrollPolicy, taxDeductionRate: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-md border border-stone-300 bg-transparent px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: theme.primary }}
            >
              <Check className="h-4 w-4" /> Save Settings
            </button>
          </div>
        </form>
      )}

      {userModal && (
        <Modal
          title={userModal._id ? 'Edit User' : 'Create User'}
          theme={theme}
          onClose={() => setUserModal(null)}
        >
          <form onSubmit={handleSaveUser} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={userModal.name}
                onChange={(e) => setUserModal({ ...userModal, name: e.target.value })}
                className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email *</label>
              <input
                type="email"
                required
                disabled={Boolean(userModal._id)}
                value={userModal.email}
                onChange={(e) => setUserModal({ ...userModal, email: e.target.value })}
                className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {userModal._id ? 'New Password (leave blank to keep)' : 'Password *'}
              </label>
              <input
                type="password"
                required={!userModal._id}
                value={userModal.password || ''}
                onChange={(e) => setUserModal({ ...userModal, password: e.target.value })}
                className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Role</label>
                <select
                  value={userModal.role}
                  onChange={(e) => setUserModal({ ...userModal, role: e.target.value })}
                  className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none"
                >
                  {Object.entries(ROLE_DISPLAY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center pt-5">
                <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(userModal.isActive)}
                    onChange={(e) => setUserModal({ ...userModal, isActive: e.target.checked })}
                  />
                  <span>Active Account</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setUserModal(null)}
                className="rounded-md border border-stone-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                Save User
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editingRole && (
        <Modal
          title={`Configure Permissions — ${editingRole.label}`}
          theme={theme}
          onClose={() => setEditingRole(null)}
          maxWidth="max-w-3xl"
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingRole(null)}
                className="rounded-md border border-stone-300 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRolePermissions}
                className="rounded-md px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: theme.primary }}
              >
                Save Permissions
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {allPermissions.map((perm) => {
              const checked = editingRole.permissions.includes(perm);
              return (
                <label
                  key={perm}
                  className="flex items-center gap-2 rounded border border-stone-200 px-3 py-2 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...editingRole.permissions, perm]
                        : editingRole.permissions.filter((p) => p !== perm);
                      setEditingRole({ ...editingRole, permissions: next });
                    }}
                  />
                  <span className="font-mono text-[11px]">{perm}</span>
                </label>
              );
            })}
          </div>
        </Modal>
      )}
    </div>
  );
}
