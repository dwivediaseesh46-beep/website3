import { useState, useEffect, useCallback } from 'react';
import { useSavior } from '../context/SaviorContext';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal, type GridColumn } from '../components/CentralDataGrid';

const API_BASE = '/api/v3';

function fapiHeaders(token: string | null, extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    'x-fapi-interaction-id':
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}`,
    ...extra,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

interface FapiEnvelope<T = any> {
  ok: boolean;
  data: T | null;
  error: { status: number; code: string; error: string } | null;
  meta: { apiVersion: string; interactionId: string; service: string; timestamp: string };
}

async function apiFetch<T>(path: string, token: string | null, opts: RequestInit = {}): Promise<{
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: fapiHeaders(token, opts.headers as Record<string, string>),
  });
  let envelope: FapiEnvelope<T> = {
    ok: res.ok,
    data: null,
    error: null,
    meta: { apiVersion: '', interactionId: '', service: '', timestamp: '' },
  };
  try {
    envelope = (await res.json()) as FapiEnvelope<T>;
  } catch {}
  return {
    ok: envelope.ok,
    status: res.status,
    data: envelope.data,
    error: envelope.error ? envelope.error.error : null,
  };
}

interface SalaryStructure {
  id: string;
  code: string;
  name: string;
  description: string;
  basicSalary: number;
  currency: string;
  isActive: boolean;
  tenantId: string;
  createdId: string;
  updatedId: string;
  createdDate: string;
  updatedDate: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

interface SalaryComponent {
  id: string;
  structureId: string;
  componentType: string;
  componentName: string;
  amountType: string;
  value: number;
  isActive: boolean;
  tenantId: string;
  createdId: string;
  createdDate: string;
}

interface PayrollRun {
  id: string;
  period: string;
  status: string;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  employeeCount: number;
  tenantId: string;
  createdId: string;
  createdDate: string;
}

export function SalaryPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [structures, setStructures] = useState<SalaryStructure[]>([]);
  [structures];
  const [components, setComponents] = useState<SalaryComponent[]>([]);
  [components];
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>([]);
  [payrollRuns];
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'structures' | 'components' | 'payroll'>('structures');
  const [selectedStructure, setSelectedStructure] = useState<SalaryStructure | null>(null);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [addStructureOpen, setAddStructureOpen] = useState(false);
  const [addStructureSaving, setAddStructureSaving] = useState(false);
  const [structureDraft, setStructureDraft] = useState({
    code: '', name: '', description: '', basicSalary: 0, currency: 'INR', isActive: true
  });

  const loadStructures = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const { ok, data, error } = await apiFetch<{ structures: SalaryStructure[]; count: number }>(
        '/salary/structures?includeInactive=false', authToken
      );
      if (ok && data?.structures) {
        setStructures(data.structures);
      } else {
        setBanner({ kind: 'err', text: error || 'Failed to load salary structures.' });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading salary structures.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  const loadComponents = useCallback(async () => {
    if (!authToken || !selectedStructure) return;
    try {
      const { ok, data, error } = await apiFetch<{ components: SalaryComponent[]; count: number }>(
        `/salary/components?structureId=${encodeURIComponent(selectedStructure.id)}`, authToken
      );
      if (ok && data?.components) {
        setComponents(data.components);
      } else {
        setBanner({ kind: 'err', text: error || 'Failed to load salary components.' });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading salary components.' });
    }
  }, [authToken, selectedStructure]);

  const loadPayrollRuns = useCallback(async () => {
    if (!authToken) return;
    try {
      const { ok, data, error } = await apiFetch<{ payrollRuns: PayrollRun[]; count: number }>(
        '/salary/payroll', authToken
      );
      if (ok && data?.payrollRuns) {
        setPayrollRuns(data.payrollRuns);
      } else {
        setBanner({ kind: 'err', text: error || 'Failed to load payroll runs.' });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading payroll runs.' });
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) {
      void loadStructures();
      void loadPayrollRuns();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setAddStructureSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`${API_BASE}/salary/structures`, {
        method: 'POST',
        headers: fapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: structureDraft.code.trim().toLowerCase(),
          name: structureDraft.name.trim(),
          description: structureDraft.description.trim(),
          basicSalary: structureDraft.basicSalary,
          currency: structureDraft.currency.trim().toUpperCase(),
          isActive: structureDraft.isActive
        })
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setAddStructureOpen(false);
        setBanner({ kind: 'ok', text: 'Salary structure created successfully.' });
        void loadStructures();
      } else {
        setBanner({ kind: 'err', text: data?.error?.error || `Failed to create structure (HTTP ${res.status}).` });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error creating structure.' });
    } finally {
      setAddStructureSaving(false);
    }
  };

  const handleDeleteStructure = async (id: string) => {
    if (!authToken) return;
    if (!window.confirm('Are you sure you want to delete this salary structure?')) return;
    try {
      const res = await fetch(`${API_BASE}/salary/structures/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: fapiHeaders(authToken)
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setBanner({ kind: 'ok', text: 'Salary structure deleted successfully.' });
        void loadStructures();
      } else {
        setBanner({ kind: 'err', text: data?.error?.error || `Failed to delete structure (HTTP ${res.status}).` });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error deleting structure.' });
    }
  };

  const handleCreateComponent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner({ kind: 'ok', text: 'Component creation uses the Components tab inline.' });
  };

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center max-w-lg mx-auto">
          <h2 className="text-headline-lg text-on-surface">HR Access Only</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            Salary Management requires TenantAdmin, Admin or Approver privileges.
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
          <span className="font-mono text-mono-sm text-tertiary">HRMS · SALARY MANAGEMENT</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Salary & Payroll
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Define salary structures, add earnings/deduction components, and manage payroll runs.
          </p>
        </div>
        <Link
          to="/settings"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-md whitespace-nowrap hover:border-primary hover:text-primary transition-colors"
        >
          <span>Back to Admin Home</span>
        </Link>
      </div>

      {banner && (
        <div
          role="status"
          className={`p-3 rounded-md border font-body text-body-md mb-gutter-md flex items-center gap-2 ${
            banner.kind === 'ok'
              ? 'bg-secondary-container text-on-secondary-container border-primary'
              : 'bg-error-container text-on-error-container border-error'
          }`}
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            {banner.kind === 'ok' ? 'check_circle' : 'error'}
          </span>
          {banner.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 mb-gutter-lg border-b border-outline-variant">
        {[
          { key: 'structures' as const, label: 'Structures' },
          { key: 'components' as const, label: 'Components' },
          { key: 'payroll' as const, label: 'Payroll Runs' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 rounded-lg font-label text-label-md transition-colors border-b-2 ${
              activeTab === tab.key
                ? 'border-primary text-primary bg-primary/10'
                : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Structures Tab */}
      {activeTab === 'structures' && (
        <>
          <CentralDataGrid<SalaryStructure>
            title="Salary Structures"
            subtitle={`${structures.length} structure${structures.length === 1 ? '' : 's'} defined`}
            icon="attach_money"
            columns={[
              {
                key: 'code',
                title: 'Code',
                accessor: (s) => s.code,
                render: (s) => (
                  <span className="font-mono text-mono-sm text-on-surface-variant">{s.code}</span>
                ),
              },
              {
                key: 'name',
                title: 'Name',
                accessor: (s) => s.name,
              },
              {
                key: 'basicSalary',
                title: 'Basic Salary',
                accessor: (s) => s.basicSalary,
                align: 'right',
                render: (s) => (
                  <span className="font-mono tabular-nums text-on-surface">
                    {s.currency} {s.basicSalary.toLocaleString()}
                  </span>
                ),
              },
              {
                key: 'currency',
                title: 'Currency',
                accessor: (s) => s.currency,
                align: 'center',
              },
              {
                key: 'isActive',
                title: 'Active',
                accessor: (s) => s.isActive ? 'yes' : 'no',
                align: 'center',
                render: (s) => (
                  <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${s.isActive ? 'bg-success/10 text-success' : 'bg-surface-container-high text-on-surface-variant'}`}>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {s.isActive ? 'check' : 'remove'}
                    </span>
                  </span>
                ),
              },
            ]}
            rows={structures}
            rowKey={(s) => s.id}
            loading={loading}
            onAdd={() => {
              setStructureDraft({ code: '', name: '', description: '', basicSalary: 0, currency: 'INR', isActive: true });
              setAddStructureOpen(true);
            }}
            addLabel="Add Structure"
            onEdit={(s) => setSelectedStructure(s)}
            onDelete={(s) => handleDeleteStructure(s.id)}
            emptyTitle="No salary structures defined"
            emptyText="Add your first salary structure to begin configuring payroll."
            searchPlaceholder="Search code, name, currency…"
          />

          {selectedStructure && (
            <GridModal
              title="Salary Structure Details"
              subtitle={`${selectedStructure.code} · ${selectedStructure.name}`}
              icon="attach_money"
              onClose={() => setSelectedStructure(null)}
              wide
            >
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
                {[['Code', selectedStructure.code], ['Name', selectedStructure.name],
                  ['Basic Salary', `${selectedStructure.currency} ${selectedStructure.basicSalary.toLocaleString()}`],
                  ['Currency', selectedStructure.currency], ['Active', selectedStructure.isActive ? 'Yes' : 'No']].map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                    <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                    <dd className="text-on-surface break-all">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex justify-end pt-gutter-md">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStructure(null);
                    void loadComponents();
                  }}
                  className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                >
                  Manage Components
                </button>
              </div>
            </GridModal>
          )}

          {addStructureOpen && (
            <GridModal
              title="Add Salary Structure"
              icon="add"
              onClose={() => setAddStructureOpen(false)}
              wide
            >
              <form onSubmit={handleCreateStructure} noValidate>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Code <span className="text-error">*</span></label>
                    <input
                      type="text"
                      maxLength={60}
                      value={structureDraft.code}
                      onChange={(e) => setStructureDraft({ ...structureDraft, code: e.target.value })}
                      placeholder="e.g., regular_staff"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface font-mono focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Name <span className="text-error">*</span></label>
                    <input
                      type="text"
                      maxLength={100}
                      value={structureDraft.name}
                      onChange={(e) => setStructureDraft({ ...structureDraft, name: e.target.value })}
                      placeholder="e.g., Regular Staff Salary"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="block font-label text-label-sm text-on-surface">Description</label>
                    <input
                      type="text"
                      maxLength={500}
                      value={structureDraft.description}
                      onChange={(e) => setStructureDraft({ ...structureDraft, description: e.target.value })}
                      placeholder="Optional description of this salary structure"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Basic Salary <span className="text-error">*</span></label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={String(structureDraft.basicSalary)}
                      onChange={(e) => setStructureDraft({ ...structureDraft, basicSalary: Number(e.target.value) || 0 })}
                      placeholder="0.00"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface font-mono focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Currency</label>
                    <input
                      type="text"
                      maxLength={3}
                      value={structureDraft.currency}
                      onChange={(e) => setStructureDraft({ ...structureDraft, currency: e.target.value })}
                      placeholder="INR"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface font-mono text-uppercase focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={structureDraft.isActive}
                        onChange={(e) => setStructureDraft({ ...structureDraft, isActive: e.target.checked })}
                        className="rounded border-outline-variant text-primary focus:ring-primary"
                      />
                      <span className="font-label text-label-md text-on-surface">Active structure</span>
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-gutter-md">
                  <button
                    type="button"
                    onClick={() => setAddStructureOpen(false)}
                    className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addStructureSaving}
                    className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
                  >
                    {addStructureSaving ? 'Creating…' : 'Create Structure'}
                  </button>
                </div>
              </form>
            </GridModal>
          )}
        </>
      )}

      {/* Components Tab */}
      {activeTab === 'components' && selectedStructure && (
        <div className="space-y-gutter-lg">
          <div className="flex items-center justify-between mb-gutter-lg">
            <h2 className="font-headline text-title-lg text-on-surface">
              Components for {selectedStructure.name}
            </h2>
            <span className="font-mono text-mono-sm text-primary">{selectedStructure.currency}</span>
          </div>

          <CentralDataGrid<SalaryComponent>
            title={`Components · ${selectedStructure.code}`}
            subtitle={`${components.length} component${components.length === 1 ? '' : 's'}`}
            icon="add_circle"
            columns={[
              {
                key: 'componentName',
                title: 'Component Name',
                accessor: (c) => c.componentName,
              },
              {
                key: 'componentType',
                title: 'Type',
                accessor: (c) => c.componentType,
                align: 'center',
                render: (c) => (
                  <span className={`px-2 py-1 rounded-md font-mono text-mono-xs ${c.componentType === 'earning' ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>
                    {c.componentType === 'earning' ? 'Earning' : 'Deduction'}
                  </span>
                ),
              },
              {
                key: 'amountType',
                title: 'Amount Type',
                accessor: (c) => c.amountType,
                align: 'center',
                render: (c) => (
                  <span className="px-2 py-1 rounded-md font-mono text-mono-xs bg-tertiary/10 text-tertiary uppercase">
                    {c.amountType}
                  </span>
                ),
              },
              {
                key: 'value',
                title: 'Value',
                accessor: (c) => c.value,
                align: 'right',
                render: (c) => (
                  <span className="font-mono tabular-nums text-on-surface">
                    {c.amountType === 'percentage' ? c.value + '%' : selectedStructure.currency + ' ' + c.value.toLocaleString()}
                  </span>
                ),
              },
              {
                key: 'isActive',
                title: 'Active',
                accessor: (c) => c.isActive ? 'yes' : 'no',
                align: 'center',
                render: (c) => (
                  <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${c.isActive ? 'bg-success/10 text-success' : 'bg-surface-container-high text-on-surface-variant'}`}>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {c.isActive ? 'check' : 'remove'}
                    </span>
                  </span>
                ),
              },
            ]}
            rows={components}
            rowKey={(c) => c.id}
            loading={loading}
            emptyTitle="No components defined"
            emptyText="Add earnings and deductions to build the salary structure."
            searchPlaceholder="Search component name…"
          />
        </div>
      )}

      {activeTab === 'components' && !selectedStructure && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center">
          <span className="material-symbols-outlined text-on-surface-variant text-headline-md" aria-hidden="true">
            attach_money
          </span>
          <h2 className="font-headline text-title-md text-on-surface mt-gutter-md">Select a structure</h2>
          <p className="font-body text-body-md text-on-surface-variant mt-2">
            Choose a salary structure from the Structures tab to view and manage its components.
          </p>
        </div>
      )}

      {/* Payroll Tab */}
      {activeTab === 'payroll' && (
        <>
          <CentralDataGrid<PayrollRun>
            title="Payroll Runs"
            subtitle={`${payrollRuns.length} run${payrollRuns.length === 1 ? '' : 's'} recorded`}
            icon="event"
            columns={[
              {
                key: 'period',
                title: 'Period',
                accessor: (p) => p.period,
              },
              {
                key: 'status',
                title: 'Status',
                accessor: (p) => p.status,
                align: 'center',
                render: (p) => (
                  <span className={`px-2 py-1 rounded-md font-mono text-mono-xs ${
                    p.status === 'draft' ? 'bg-surface-container-high text-on-surface-variant' :
                    p.status === 'processing' ? 'bg-primary/10 text-primary' :
                    p.status === 'completed' ? 'bg-success/10 text-success' :
                    'bg-tertiary/10 text-tertiary'
                  }`}>
                    {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                  </span>
                ),
              },
              {
                key: 'totalGross',
                title: 'Total Gross',
                accessor: (p) => p.totalGross,
                align: 'right',
                render: (p) => <span className="font-mono tabular-nums text-on-surface">{p.totalGross.toLocaleString()}</span>,
              },
              {
                key: 'totalDeductions',
                title: 'Total Deductions',
                accessor: (p) => p.totalDeductions,
                align: 'right',
                render: (p) => <span className="font-mono tabular-nums text-on-surface-variant">{p.totalDeductions.toLocaleString()}</span>,
              },
              {
                key: 'totalNet',
                title: 'Total Net',
                accessor: (p) => p.totalNet,
                align: 'right',
                render: (p) => <span className="font-mono tabular-nums text-success">{p.totalNet.toLocaleString()}</span>,
              },
              {
                key: 'employeeCount',
                title: 'Employees',
                accessor: (p) => p.employeeCount,
                align: 'center',
                render: (p) => <span className="font-mono tabular-nums text-on-surface">{p.employeeCount}</span>,
              },
            ]}
            rows={payrollRuns}
            rowKey={(p) => p.id}
            loading={loading}
            emptyTitle="No payroll runs recorded"
            emptyText="Create payroll runs to process employee compensation."
            searchPlaceholder="Search period, status…"
          />
        </>
      )}
    </div>
  );
}
