import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal, type GridColumn } from '../components/CentralDataGrid';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface GridRole {
  id: string;
  code: string;
  label: string;
  description: string;
  isSystem: boolean;
  isActive: boolean;
  userCount: number;
  tenantId: string;
  createdId: string;
  updatedId: string;
  createdDate: string;
  updatedDate: string;
  createdAt: string;
  updatedAt: string;
}

const inputCls =
  'w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';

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

export function AdminRolesPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [roles, setRoles] = useState<GridRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' }>({ text: '', type: 'success' });

  const [addOpen, setAddOpen] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [addForm, setAddForm] = useState({ code: '', label: '', description: '' });

  const [viewRole, setViewRole] = useState<GridRole | null>(null);
  const [editRole, setEditRole] = useState<GridRole | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editForm, setEditForm] = useState({ label: '', description: '', isActive: true });
  const [deleteRole, setDeleteRole] = useState<GridRole | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadRoles = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v3/settings/roles', { headers: createFapiHeaders(authToken) });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.roles)) {
        setRoles(data.roles as GridRole[]);
      } else {
        setMessage({ text: fnError(data, 'Failed to load roles.'), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error loading roles.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void loadRoles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const columns: GridColumn<GridRole>[] = useMemo(
    () => [
      {
        key: 'code',
        title: 'Code',
        accessor: (r) => r.code,
        render: (r) => <span className="font-mono text-mono-sm text-primary">{r.code}</span>,
      },
      { key: 'label', title: 'Label', accessor: (r) => r.label },
      {
        key: 'description',
        title: 'Description',
        accessor: (r) => r.description,
        render: (r) => (
          <span className="text-on-surface-variant line-clamp-2" title={r.description}>
            {r.description || '—'}
          </span>
        ),
      },
      {
        key: 'userCount',
        title: 'Users',
        accessor: (r) => r.userCount,
        align: 'center',
        render: (r) => (
          <span className="inline-flex min-w-8 items-center justify-center px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant font-mono text-mono-sm tabular-nums">
            {r.userCount}
          </span>
        ),
      },
      {
        key: 'isSystem',
        title: 'Type',
        accessor: (r) => (r.isSystem ? 'system' : 'custom'),
        render: (r) => (
          <span
            className={`px-2 py-1 rounded-md font-mono text-mono-xs ${
              r.isSystem ? 'bg-tertiary/10 text-tertiary' : 'bg-primary/10 text-primary'
            }`}
          >
            {r.isSystem ? 'System' : 'Custom'}
          </span>
        ),
      },
      {
        key: 'isActive',
        title: 'Status',
        accessor: (r) => (r.isActive ? 'active' : 'inactive'),
        render: (r) => (
          <span className={`inline-flex items-center gap-1 ${r.isActive ? 'text-success' : 'text-on-surface-variant'}`}>
            <span className={`material-symbols-outlined text-title-md ${r.isActive ? 'text-success' : 'text-on-surface-variant'}`} aria-hidden="true">
              {r.isActive ? 'check_circle' : 'cancel'}
            </span>
            <span className="capitalize">{r.isActive ? 'Active' : 'Inactive'}</span>
          </span>
        ),
      },
      {
        key: 'createdDate',
        title: 'Created (UTC)',
        accessor: (r) => r.createdDate || r.createdAt,
        render: (r) => (
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap">
            {fmtUtc(r.createdDate || r.createdAt)}
          </span>
        ),
      },
    ],
    []
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setAddSaving(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch('/api/v3/settings/roles', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: addForm.code.trim().toLowerCase(),
          label: addForm.label.trim(),
          description: addForm.description.trim(),
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.role) {
        setAddOpen(false);
        setAddForm({ code: '', label: '', description: '' });
        setMessage({ text: `Role ${data.role.label} (${data.role.code}) added successfully.`, type: 'success' });
        void loadRoles();
      } else {
        setMessage({ text: fnError(data, `Failed to add role (HTTP ${res.status}).`), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error adding role.', type: 'error' });
    } finally {
      setAddSaving(false);
    }
  };

  const openEdit = (r: GridRole) => {
    setEditRole(r);
    setEditForm({ label: r.label, description: r.description, isActive: r.isActive });
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !editRole) return;
    setEditSaving(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch(`/api/v3/settings/roles/${editRole.id}`, {
        method: 'PATCH',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(editForm),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.role) {
        setEditRole(null);
        setMessage({ text: `Role ${data.role.label} updated successfully.`, type: 'success' });
        void loadRoles();
      } else {
        setMessage({ text: fnError(data, `Failed to update role (HTTP ${res.status}).`), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error updating role.', type: 'error' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!authToken || !deleteRole) return;
    setDeleting(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch(`/api/v3/settings/roles/${deleteRole.id}`, {
        method: 'DELETE',
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok) {
        setDeleteRole(null);
        setMessage({ text: `Role ${deleteRole.label} soft-deleted. Record retained in database.`, type: 'success' });
        void loadRoles();
      } else {
        setMessage({ text: fnError(data, `Failed to delete role (HTTP ${res.status}).`), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error deleting role.', type: 'error' });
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
            Role Management requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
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
            Role Management
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Every role bound in one Zoho-style grid. System roles are protected; custom roles can be
            added, edited and soft-deleted. New roles become assignable to users immediately.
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

      <CentralDataGrid<GridRole>
        title="All Roles"
        subtitle={`${roles.length} role${roles.length === 1 ? '' : 's'} · tenant ${roles[0]?.tenantId ?? currentUser?.tenantId ?? '—'}`}
        icon="admin_panel_settings"
        columns={columns}
        rows={roles}
        rowKey={(r) => r.id}
        loading={loading}
        onAdd={() => setAddOpen(true)}
        addLabel="Add Role"
        onView={(r) => setViewRole(r)}
        onEdit={openEdit}
        onDelete={(r) => setDeleteRole(r)}
        deleteDisabled={(r) => r.isSystem || r.userCount > 0}
        deleteHint={(r) =>
          r.isSystem ? 'System roles cannot be deleted' : r.userCount > 0 ? 'Role has assigned users' : undefined
        }
        emptyTitle="No roles yet"
        emptyText="No roles are defined for this tenant yet. Use Add Role to create the first custom role."
        searchPlaceholder="Search code, label, description…"
      />

      {/* Add Role Modal */}
      {addOpen && (
        <GridModal title="Add Role" subtitle="New role becomes assignable to users immediately" icon="admin_panel_settings" onClose={() => setAddOpen(false)}>
          <form onSubmit={handleAdd} className="grid grid-cols-1 gap-gutter-md">
            <div className="space-y-2">
              <label className={labelCls} htmlFor="role-code">Role Code *</label>
              <input
                id="role-code"
                required
                pattern="[a-z][a-z0-9_]{1,30}"
                title="Lowercase letters, digits and underscore; starts with a letter (2–31 chars)"
                value={addForm.code}
                onChange={(e) => setAddForm({ ...addForm, code: e.target.value.toLowerCase() })}
                placeholder="e.g., supervisor"
                className={inputCls}
              />
              <p className="font-body text-body-sm text-on-surface-variant">
                Lowercase letters, digits and underscore — e.g. supervisor, plant_head, auditor.
              </p>
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="role-label">Label *</label>
              <input id="role-label" required maxLength={80} value={addForm.label} onChange={(e) => setAddForm({ ...addForm, label: e.target.value })} placeholder="e.g., Supervisor" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="role-description">Description</label>
              <textarea id="role-description" rows={3} maxLength={500} value={addForm.description} onChange={(e) => setAddForm({ ...addForm, description: e.target.value })} placeholder="What can users with this role do?" className={inputCls} />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={addSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {addSaving ? 'Adding…' : 'Add Role'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {/* Edit Role Modal */}
      {editRole && (
        <GridModal title="Edit Role" subtitle={`${editRole.label} · ${editRole.code}`} icon="edit" onClose={() => setEditRole(null)}>
          <form onSubmit={handleEdit} className="grid grid-cols-1 gap-gutter-md">
            <div className="space-y-2">
              <label className={labelCls}>Role Code (immutable)</label>
              <input disabled value={editRole.code} className={`${inputCls} opacity-60 font-mono`} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="edit-role-label">Label *</label>
              <input id="edit-role-label" required maxLength={80} value={editForm.label} onChange={(e) => setEditForm({ ...editForm, label: e.target.value })} className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="edit-role-description">Description</label>
              <textarea id="edit-role-description" rows={3} maxLength={500} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className={inputCls} />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.isActive}
                onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-label text-label-md text-on-surface">Active (assignable to users)</span>
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditRole(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={editSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {/* View Role Modal */}
      {viewRole && (
        <GridModal title="Role Details" subtitle="Full record (admin view)" icon="visibility" onClose={() => setViewRole(null)} wide>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md">
            {[
              ['Code', viewRole.code],
              ['Label', viewRole.label],
              ['Description', viewRole.description || '—'],
              ['Type', viewRole.isSystem ? 'System' : 'Custom'],
              ['Status', viewRole.isActive ? 'Active' : 'Inactive'],
              ['Assigned Users', String(viewRole.userCount)],
              ['Tenant ID', viewRole.tenantId || '—'],
              ['Role UUID', viewRole.id],
              ['Created ID', viewRole.createdId || '—'],
              ['Created Date (UTC)', fmtUtc(viewRole.createdDate || viewRole.createdAt)],
              ['Updated ID', viewRole.updatedId || '—'],
              ['Updated Date (UTC)', fmtUtc(viewRole.updatedDate || viewRole.updatedAt)],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex justify-end pt-gutter-md">
            <button type="button" onClick={() => setViewRole(null)} className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors">
              Close
            </button>
          </div>
        </GridModal>
      )}

      {/* Delete (soft) Confirm Modal */}
      {deleteRole && (
        <GridModal title="Delete Role?" subtitle="Soft delete — record is retained in the database" icon="delete" onClose={() => setDeleteRole(null)}>
          <p className="font-body text-body-md text-on-surface-variant">
            Role <span className="text-on-surface font-medium">{deleteRole.label}</span> ({deleteRole.code}) will be
            soft-deleted: it disappears from grids and can no longer be assigned, but{' '}
            <span className="text-on-surface font-medium">no record is removed from the database</span>.
          </p>
          <div className="flex items-center justify-end gap-2 pt-gutter-md">
            <button type="button" onClick={() => setDeleteRole(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
              Cancel
            </button>
            <button type="button" disabled={deleting} onClick={() => void handleDelete()} className="px-5 py-2.5 rounded-md bg-error text-on-error font-label text-label-md hover:bg-error/85 transition-colors disabled:opacity-50">
              {deleting ? 'Deleting…' : 'Soft Delete Role'}
            </button>
          </div>
        </GridModal>
      )}
    </div>
  );
}
