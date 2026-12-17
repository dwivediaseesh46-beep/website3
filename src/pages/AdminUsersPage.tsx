import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal, type GridColumn } from '../components/CentralDataGrid';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface GridUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  department: string;
  role: string;
  profileType: string;
  tenantId: string;
  createdId: string;
  updatedId: string;
  createdDate: string;
  updatedDate: string;
  createdAt: string;
}

interface RoleOption {
  code: string;
  label: string;
  isActive: boolean;
}

const FALLBACK_ROLES: RoleOption[] = [
  { code: 'tenantadmin', label: 'Tenant Admin', isActive: true },
  { code: 'admin', label: 'Admin', isActive: true },
  { code: 'approver', label: 'Approver', isActive: true },
  { code: 'customer', label: 'Customer', isActive: true },
  { code: 'vendor', label: 'Vendor', isActive: true },
  { code: 'viewer', label: 'Viewer', isActive: true },
  { code: 'visitor', label: 'Visitor', isActive: true },
];

const PROFILE_OPTIONS = [
  { value: 'staff', label: 'Staff' },
  { value: 'recruitment', label: 'Recruitment' },
  { value: 'visitor', label: 'Visitor' },
];

const ROLE_BADGE: Record<string, string> = {
  tenantadmin: 'bg-tertiary/10 text-tertiary',
  admin: 'bg-primary/10 text-primary',
  approver: 'bg-success/10 text-success',
  customer: 'bg-info/10 text-info',
  vendor: 'bg-warning/10 text-warning',
  viewer: 'bg-surface-container-high text-on-surface-variant',
};

const inputCls =
  'w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';

function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at <= 0) return email;
  return `${email.slice(0, 1)}***@${email.slice(at + 1)}`;
}

function fmtUtc(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().replace('T', ' ').replace(/\..*$/, '')} UTC`;
}

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

export function AdminUsersPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [users, setUsers] = useState<GridUser[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>(FALLBACK_ROLES);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' }>({ text: '', type: 'success' });

  const [addOpen, setAddOpen] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [addForm, setAddForm] = useState({
    email: '', username: '', fullName: '', department: '', password: '', role: 'viewer', profileType: 'staff',
  });

  const [viewUser, setViewUser] = useState<GridUser | null>(null);
  const [editUser, setEditUser] = useState<GridUser | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editForm, setEditForm] = useState({ fullName: '', department: '', role: '', profileType: '' });
  const [deleteUser, setDeleteUser] = useState<GridUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        fetch('/api/v3/settings/users', { headers: createFapiHeaders(authToken) }),
        fetch('/api/v3/settings/roles', { headers: createFapiHeaders(authToken) }),
      ]);
      const usersData: any = await usersRes.json().catch(() => ({}));
      if (usersRes.ok && Array.isArray(usersData.users)) {
        setUsers(usersData.users as GridUser[]);
      } else {
        setMessage({ text: fnError(usersData, 'Failed to load users.'), type: 'error' });
      }
      const rolesData: any = await rolesRes.json().catch(() => ({}));
      if (rolesRes.ok && Array.isArray(rolesData.roles) && rolesData.roles.length > 0) {
        setRoles(
          (rolesData.roles as RoleOption[]).filter((r) => r.isActive).map((r) => ({ code: r.code, label: r.label, isActive: r.isActive }))
        );
      }
    } catch {
      setMessage({ text: 'Network error loading users.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const roleLabel = useCallback(
    (code: string) => roles.find((r) => r.code === code)?.label ?? code,
    [roles]
  );

  const columns: GridColumn<GridUser>[] = useMemo(
    () => [
      { key: 'fullName', title: 'Full Name', accessor: (u) => u.fullName },
      { key: 'username', title: 'Username', accessor: (u) => u.username },
      {
        key: 'email',
        title: 'Email',
        accessor: (u) => u.email,
        render: (u) => <span className="font-mono text-mono-sm">{maskEmail(u.email)}</span>,
      },
      { key: 'department', title: 'Department', accessor: (u) => u.department },
      {
        key: 'role',
        title: 'Role',
        accessor: (u) => u.role,
        render: (u) => (
          <span className={`px-2 py-1 rounded-md font-mono text-mono-xs ${ROLE_BADGE[u.role] ?? 'bg-surface-container-high text-on-surface-variant'}`}>
            {roleLabel(u.role)}
          </span>
        ),
      },
      {
        key: 'profileType',
        title: 'Profile',
        accessor: (u) => u.profileType,
        render: (u) => <span className="capitalize">{u.profileType}</span>,
      },
      {
        key: 'createdDate',
        title: 'Created (UTC)',
        accessor: (u) => u.createdDate || u.createdAt,
        render: (u) => (
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap">
            {fmtUtc(u.createdDate || u.createdAt)}
          </span>
        ),
      },
    ],
    [roleLabel]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setAddSaving(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch('/api/v3/settings/users', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          email: addForm.email.trim().toLowerCase(),
          username: addForm.username.trim() || addForm.email.trim().toLowerCase(),
          fullName: addForm.fullName.trim(),
          department: addForm.department.trim(),
          password: addForm.password,
          role: addForm.role,
          profileType: addForm.profileType,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.user) {
        setAddOpen(false);
        setAddForm({ email: '', username: '', fullName: '', department: '', password: '', role: 'viewer', profileType: 'staff' });
        setMessage({ text: `User ${data.user.fullName} created successfully.`, type: 'success' });
        void loadUsers();
      } else {
        setMessage({ text: fnError(data, `Failed to create user (HTTP ${res.status}).`), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error creating user.', type: 'error' });
    } finally {
      setAddSaving(false);
    }
  };

  const openEdit = (u: GridUser) => {
    setEditUser(u);
    setEditForm({ fullName: u.fullName, department: u.department, role: u.role, profileType: u.profileType });
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !editUser) return;
    setEditSaving(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch(`/api/v3/settings/users/${editUser.id}`, {
        method: 'PATCH',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(editForm),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.user) {
        setEditUser(null);
        setMessage({ text: `User ${data.user.fullName} updated successfully.`, type: 'success' });
        void loadUsers();
      } else {
        setMessage({ text: fnError(data, `Failed to update user (HTTP ${res.status}).`), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error updating user.', type: 'error' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!authToken || !deleteUser) return;
    setDeleting(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch(`/api/v3/settings/users/${deleteUser.id}`, {
        method: 'DELETE',
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok) {
        setDeleteUser(null);
        setMessage({ text: `User ${deleteUser.fullName} soft-deleted. Record retained in database.`, type: 'success' });
        void loadUsers();
      } else {
        setMessage({ text: fnError(data, `Failed to delete user (HTTP ${res.status}).`), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error deleting user.', type: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center">
          <h2 className="text-headline-lg text-on-surface">Access Denied</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            User Management requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
          </p>
          <button
            onClick={() => void logout()}
            className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-page-margin py-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-sm text-tertiary">ADMINISTRATION · CENTRAL DATA GRID</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            User Management
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            All users bound in one Zoho-style grid. Emails are masked in the grid (DPDP-safe); full
            details are available in View. Deletes are soft deletes — records are never removed.
          </p>
        </div>
        <Link
          to="/settings"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg whitespace-nowrap hover:border-primary hover:text-primary transition-colors"
        >
          <span>Back to Admin Home</span>
        </Link>
      </div>

      {message.text && (
        <div
          className={`rounded-lg p-gutter-md mb-gutter-md flex items-center gap-3 ${
            message.type === 'success'
              ? 'bg-success-container/60 border border-success/40 text-on-success-container'
              : 'bg-error-container/60 border border-error/40 text-on-error-container'
          }`}
        >
          <span className={`material-symbols-outlined ${message.type === 'success' ? 'text-success' : 'text-error'}`}>
            {message.type === 'success' ? 'check_circle' : 'error'}
          </span>
          <span className="font-body text-body-md">{message.text}</span>
        </div>
      )}

      <CentralDataGrid<GridUser>
        title="All Users"
        subtitle={`${users.length} user${users.length === 1 ? '' : 's'} · tenant ${users[0]?.tenantId ?? currentUser?.tenantId ?? '—'}`}
        icon="group"
        columns={columns}
        rows={users}
        rowKey={(u) => u.id}
        loading={loading}
        onAdd={() => setAddOpen(true)}
        addLabel="Add User"
        onView={(u) => setViewUser(u)}
        onEdit={openEdit}
        onDelete={(u) => setDeleteUser(u)}
        emptyTitle="No users yet"
        emptyText="No users are bound to this tenant yet. Use Add User to create the first account."
        searchPlaceholder="Search name, email, department, role…"
      />

      {/* Add User Modal */}
      {addOpen && (
        <GridModal title="Add User" subtitle="Creates a login account for this tenant" icon="person_add" onClose={() => setAddOpen(false)}>
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="space-y-2 sm:col-span-2">
              <label className={labelCls} htmlFor="add-fullName">Full Name *</label>
              <input id="add-fullName" required value={addForm.fullName} onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })} placeholder="e.g., Rahul Sharma" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="add-email">Email *</label>
              <input id="add-email" required type="email" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} placeholder="user@example.com" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="add-username">Username</label>
              <input id="add-username" value={addForm.username} onChange={(e) => setAddForm({ ...addForm, username: e.target.value })} placeholder="auto from email" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="add-department">Department</label>
              <input id="add-department" value={addForm.department} onChange={(e) => setAddForm({ ...addForm, department: e.target.value })} placeholder="Embedded R&D" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="add-password">Password *</label>
              <input id="add-password" required type="password" minLength={8} value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} placeholder="Min 8 characters" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="add-role">Role *</label>
              <select id="add-role" value={addForm.role} onChange={(e) => setAddForm({ ...addForm, role: e.target.value })} className={inputCls}>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="add-profile">Profile *</label>
              <select id="add-profile" value={addForm.profileType} onChange={(e) => setAddForm({ ...addForm, profileType: e.target.value })} className={inputCls}>
                {PROFILE_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={addSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {addSaving ? 'Creating…' : 'Create User'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <GridModal title="Edit User" subtitle={`${editUser.fullName} · ${editUser.username}`} icon="edit" onClose={() => setEditUser(null)}>
          <form onSubmit={handleEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="space-y-2 sm:col-span-2">
              <label className={labelCls}>Email (immutable)</label>
              <input disabled value={editUser.email} className={`${inputCls} opacity-60`} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className={labelCls} htmlFor="edit-fullName">Full Name *</label>
              <input id="edit-fullName" required value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="edit-department">Department</label>
              <input id="edit-department" value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="edit-role">Role *</label>
              <select id="edit-role" value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })} className={inputCls}>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className={labelCls} htmlFor="edit-profile">Profile *</label>
              <select id="edit-profile" value={editForm.profileType} onChange={(e) => setEditForm({ ...editForm, profileType: e.target.value })} className={inputCls}>
                {PROFILE_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditUser(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={editSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {/* View User Modal */}
      {viewUser && (
        <GridModal title="User Details" subtitle="Full record (admin view)" icon="visibility" onClose={() => setViewUser(null)} wide>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md">
            {[
              ['Full Name', viewUser.fullName],
              ['Username', viewUser.username],
              ['Email', viewUser.email],
              ['Department', viewUser.department || '—'],
              ['Role', `${roleLabel(viewUser.role)} (${viewUser.role})`],
              ['Profile', viewUser.profileType],
              ['Tenant ID', viewUser.tenantId || '—'],
              ['User UUID', viewUser.id],
              ['Created ID', viewUser.createdId || '—'],
              ['Created Date (UTC)', fmtUtc(viewUser.createdDate || viewUser.createdAt)],
              ['Updated ID', viewUser.updatedId || '—'],
              ['Updated Date (UTC)', fmtUtc(viewUser.updatedDate || viewUser.createdAt)],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex justify-end pt-gutter-md">
            <button type="button" onClick={() => setViewUser(null)} className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors">
              Close
            </button>
          </div>
        </GridModal>
      )}

      {/* Delete (soft) Confirm Modal */}
      {deleteUser && (
        <GridModal title="Delete User?" subtitle="Soft delete — record is retained in the database" icon="delete" onClose={() => setDeleteUser(null)}>
          <p className="font-body text-body-md text-on-surface-variant">
            <span className="text-on-surface font-medium">{deleteUser.fullName}</span> ({deleteUser.email}) will be
            soft-deleted: login access is revoked immediately, but <span className="text-on-surface font-medium">no record
            is removed from the database</span> — audit history and joins stay intact.
          </p>
          <div className="flex items-center justify-end gap-2 pt-gutter-md">
            <button type="button" onClick={() => setDeleteUser(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
              Cancel
            </button>
            <button type="button" disabled={deleting} onClick={() => void handleDelete()} className="px-5 py-2.5 rounded-md bg-error text-on-error font-label text-label-md hover:bg-error/85 transition-colors disabled:opacity-50">
              {deleting ? 'Deleting…' : 'Soft Delete User'}
            </button>
          </div>
        </GridModal>
      )}
    </div>
  );
}
