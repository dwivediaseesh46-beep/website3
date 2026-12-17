import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal, type GridColumn } from '../components/CentralDataGrid';
import { CUSTOM_FIELD_TYPES, type CustomFieldDef, type CustomFieldType } from '../components/CustomFieldRenderer';
import { MODULES, isModuleEnabled } from '../modules/registry';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

const inputCls =
  'w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';
const FIELD_ID = (k: string) => `cf-${k}`;

function slugify(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

type Draft = {
  label: string;
  key: string;
  type: CustomFieldType;
  required: boolean;
  isActive: boolean;
  placeholder: string;
  sortOrder: string;
  optionsText: string;
};

const EMPTY_DRAFT: Draft = {
  label: '', key: '', type: 'text', required: false, isActive: true, placeholder: '', sortOrder: '10', optionsText: '',
};

function validateDraft(d: Draft): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.label.trim()) e.label = 'Field label is required.';
  if (!d.key.trim()) e.key = 'Field key is required.';
  else if (!/^[a-z][a-z0-9_]*$/.test(d.key.trim())) e.key = 'Key must start with a letter; lowercase letters, digits, underscore.';
  if ((d.type === 'radio' || d.type === 'listbox')) {
    const opts = d.optionsText.split('\n').map((s) => s.trim()).filter(Boolean);
    if (opts.length < 2) e.options = 'Add at least 2 options (one per line).';
    else if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) e.options = 'Options must all be different.';
  }
  const ord = Number(d.sortOrder);
  if (d.sortOrder.trim() === '' || Number.isNaN(ord)) e.sortOrder = 'Sort order must be a number.';
  return e;
}

export function CustomFieldsMasterPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const moduleChoices = useMemo(
    () =>
      MODULES.filter((m) => m.forms && m.forms.length > 0 && isModuleEnabled(m)).map((m) => ({
        id: m.id,
        label: m.label ?? m.id,
        path: m.path,
        forms: m.forms as { id: string; label: string }[],
      })),
    []
  );

  const [selectedModuleId, setSelectedModuleId] = useState<string>(moduleChoices[0]?.id ?? '');
  const [selectedFormId, setSelectedFormId] = useState<string>(moduleChoices[0]?.forms[0]?.id ?? '');

  const activeModule = moduleChoices.find((m) => m.id === selectedModuleId) ?? moduleChoices[0] ?? null;
  const activeForm = activeModule?.forms.find((f) => f.id === selectedFormId) ?? activeModule?.forms[0] ?? null;

  const [fields, setFields] = useState<CustomFieldDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [addDraft, setAddDraft] = useState<Draft>(EMPTY_DRAFT);
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});

  const [viewField, setViewField] = useState<CustomFieldDef | null>(null);
  const [editField, setEditField] = useState<CustomFieldDef | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editDraft, setEditDraft] = useState<Draft>(EMPTY_DRAFT);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [deleteField, setDeleteField] = useState<CustomFieldDef | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadFields = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v3/settings/custom-fields', {
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.fields)) {
        setFields(data.fields as CustomFieldDef[]);
      } else {
        setBanner({ kind: 'err', text: fnError(data, 'Failed to load custom fields.') });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading custom fields.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void loadFields();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const formFields = useMemo(
    () =>
      fields
        .filter((f) => (f.target ?? '') === (activeForm?.id ?? ''))
        .slice()
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [fields, activeForm]
  );

  const typeBadge = (t: string) => {
    const found = CUSTOM_FIELD_TYPES.find((x) => x.value === t);
    return found ? found.label : t;
  };

  const columns: GridColumn<CustomFieldDef>[] = useMemo(
    () => [
      {
        key: 'label',
        title: 'Field Label',
        accessor: (f) => f.label,
        render: (f) => (
          <span className="flex flex-col">
            <span className="font-body text-body-md text-on-surface">{f.label}</span>
            <span className="font-mono text-mono-xs text-on-surface-variant">{f.key}</span>
          </span>
        ),
      },
      {
        key: 'type',
        title: 'Type',
        accessor: (f) => f.type,
        render: (f) => (
          <span className="px-2 py-1 rounded-md font-mono text-mono-xs bg-primary/10 text-primary uppercase">
            {typeBadge(f.type)}
          </span>
        ),
      },
      {
        key: 'required',
        title: 'Required',
        accessor: (f) => (f.required ? 'yes' : 'no'),
        align: 'center',
        render: (f) => (
          <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${f.required ? 'bg-error/10 text-error' : 'bg-surface-container-high text-on-surface-variant'}`}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {f.required ? 'check' : 'remove'}
            </span>
          </span>
        ),
      },
      {
        key: 'options',
        title: 'Options',
        accessor: (f) => (f.options ?? []).length,
        align: 'center',
        render: (f) => <span className="font-mono tabular-nums">{(f.options ?? []).length}</span>,
      },
      {
        key: 'sortOrder',
        title: 'Order',
        accessor: (f) => f.sortOrder ?? 0,
        align: 'center',
        render: (f) => <span className="font-mono tabular-nums">{f.sortOrder ?? 0}</span>,
      },
      {
        key: 'isActive',
        title: 'Status',
        accessor: (f) => (f.isActive === false ? 'inactive' : 'active'),
        render: (f) => (
          <span className={`inline-flex items-center gap-1 ${f.isActive === false ? 'text-on-surface-variant' : 'text-success'}`}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {f.isActive === false ? 'cancel' : 'check_circle'}
            </span>
            <span className="capitalize">{f.isActive === false ? 'Inactive' : 'Active'}</span>
          </span>
        ),
      },
    ],
    []
  );

  const toDraft = (f?: CustomFieldDef): Draft =>
    f
      ? {
          label: f.label,
          key: f.key,
          type: f.type,
          required: f.required ?? false,
          isActive: f.isActive ?? true,
          placeholder: f.placeholder ?? '',
          sortOrder: String(f.sortOrder ?? 10),
          optionsText: (f.options ?? []).join('\n'),
        }
      : { ...EMPTY_DRAFT };

  const submitDraft = async (isEdit: boolean) => {
    const draft = isEdit ? editDraft : addDraft;
    const validation = validateDraft(draft);
    if (isEdit) setEditErrors(validation);
    else setAddErrors(validation);
    if (Object.keys(validation).length > 0) return false;

    const payload = {
      label: draft.label.trim(),
      key: draft.key.trim(),
      type: draft.type,
      required: draft.required,
      isActive: draft.isActive,
      placeholder: draft.placeholder.trim(),
      sortOrder: Number(draft.sortOrder),
      options: draft.optionsText.split('\n').map((s) => s.trim()).filter(Boolean),
      target: activeForm?.id ?? '',
    };
    const url = isEdit && editField ? `/api/v3/settings/custom-fields/${encodeURIComponent(editField.id)}` : '/api/v3/settings/custom-fields';
    const res = await fetch(url, {
      method: isEdit ? 'PATCH' : 'POST',
      headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) {
      setBanner({ kind: 'err', text: fnError(data, `Failed to ${isEdit ? 'update' : 'add'} custom field (HTTP ${res.status}).`) });
      return false;
    }
    return true;
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setAddSaving(true);
    try {
      if (await submitDraft(false)) {
        setAddOpen(false);
        setBanner({ kind: 'ok', text: `Custom field "${addDraft.label.trim()}" added to ${activeForm?.label ?? 'this form'}.` });
        void loadFields();
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error adding custom field.' });
    } finally {
      setAddSaving(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setEditSaving(true);
    try {
      if (await submitDraft(true)) {
        setEditField(null);
        setBanner({ kind: 'ok', text: 'Custom field updated successfully.' });
        void loadFields();
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error updating custom field.' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!authToken || !deleteField) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/v3/settings/custom-fields/${encodeURIComponent(deleteField.id)}`, {
        method: 'DELETE',
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to delete field (HTTP ${res.status}).`) });
        return;
      }
      setDeleteField(null);
      setBanner({ kind: 'ok', text: 'Custom field soft-deleted. Record retained in database.' });
      void loadFields();
    } catch {
      setBanner({ kind: 'err', text: 'Network error deleting custom field.' });
    } finally {
      setDeleting(false);
    }
  };

  const FieldForm = ({
    draft,
    setDraft,
    errs,
    idPrefix,
  }: {
    draft: Draft;
    setDraft: (d: Draft) => void;
    errs: Record<string, string>;
    idPrefix: string;
  }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
      <div className="space-y-2">
        <label className={labelCls} htmlFor={`${idPrefix}-label`}>
          Field Label <span className="text-error">*</span>
        </label>
        <input
          id={`${idPrefix}-label`}
          type="text"
          maxLength={80}
          value={draft.label}
          onChange={(e) => setDraft({ ...draft, label: e.target.value, key: draft.key || slugify(e.target.value) })}
          aria-invalid={errs.label ? true : undefined}
          placeholder="e.g., Emergency Contact Name"
          className={inputCls}
        />
        {errs.label && <p role="alert" className="font-body text-body-sm text-error">{errs.label}</p>}
      </div>
      <div className="space-y-2">
        <label className={labelCls} htmlFor={`${idPrefix}-key`}>
          Field Key <span className="text-error">*</span>
        </label>
        <input
          id={`${idPrefix}-key`}
          type="text"
          maxLength={60}
          value={draft.key}
          onChange={(e) => setDraft({ ...draft, key: e.target.value })}
          aria-invalid={errs.key ? true : undefined}
          placeholder="emergency_contact_name"
          className={`${inputCls} font-mono`}
        />
        {errs.key && <p role="alert" className="font-body text-body-sm text-error">{errs.key}</p>}
      </div>
      <div className="space-y-2">
        <label className={labelCls} htmlFor={`${idPrefix}-type`}>
          Field Type <span className="text-error">*</span>
        </label>
        <select
          id={`${idPrefix}-type`}
          value={draft.type}
          onChange={(e) => setDraft({ ...draft, type: e.target.value as CustomFieldType })}
          className={inputCls}
        >
          {CUSTOM_FIELD_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <label className={labelCls} htmlFor={`${idPrefix}-sort`}>
          Sort Order
        </label>
        <input
          id={`${idPrefix}-sort`}
          type="number"
          inputMode="numeric"
          value={draft.sortOrder}
          onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })}
          aria-invalid={errs.sortOrder ? true : undefined}
          className={`${inputCls} font-mono`}
        />
        {errs.sortOrder && <p role="alert" className="font-body text-body-sm text-error">{errs.sortOrder}</p>}
      </div>
      <div className="space-y-2 sm:col-span-2">
        <label className={labelCls} htmlFor={`${idPrefix}-placeholder`}>
          Placeholder / Hint
        </label>
        <input
          id={`${idPrefix}-placeholder`}
          type="text"
          maxLength={200}
          value={draft.placeholder}
          onChange={(e) => setDraft({ ...draft, placeholder: e.target.value })}
          placeholder="Optional placeholder text shown inside the field"
          className={inputCls}
        />
      </div>
      {(draft.type === 'radio' || draft.type === 'listbox') && (
        <div className="space-y-2 sm:col-span-2">
          <label className={labelCls} htmlFor={`${idPrefix}-options`}>
            Options (one per line) <span className="text-error">*</span>
          </label>
          <textarea
            id={`${idPrefix}-options`}
            rows={4}
            value={draft.optionsText}
            onChange={(e) => setDraft({ ...draft, optionsText: e.target.value })}
            aria-invalid={errs.options ? true : undefined}
            placeholder={'Option 1\nOption 2\nOption 3'}
            className={`${inputCls} resize-y`}
          />
          {errs.options && <p role="alert" className="font-body text-body-sm text-error">{errs.options}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:col-span-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.required}
            onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
            className="rounded border-outline-variant text-primary focus:ring-primary"
          />
          <span className="font-label text-label-md text-on-surface">Required field</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.isActive}
            onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
            className="rounded border-outline-variant text-primary focus:ring-primary"
          />
          <span className="font-label text-label-md text-on-surface">Active (rendered on form)</span>
        </label>
      </div>
      <p className="sm:col-span-2 font-body text-body-sm text-on-surface-variant">
        Applies to: <strong className="text-on-surface">{activeModule?.label}</strong> →{' '}
        <strong className="text-on-surface">{activeForm?.label}</strong>. The form renders this field
        automatically — no code change needed.
      </p>
    </div>
  );

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center max-w-lg mx-auto">
          <h2 className="text-headline-lg text-on-surface">HR Access Only</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            Custom Fields Master requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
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
          <span className="font-mono text-mono-sm text-tertiary">SETTINGS · CUSTOM FIELDS MASTER</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Module Form Custom Fields
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Every module declares its forms here. Pick a module → pick a form → define custom fields
            (text, multiline, radio, listbox, file, number, email, photo, signature) — the form renders
            them automatically, no code change needed.
          </p>
        </div>
        <Link
          to="/settings"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-md whitespace-nowrap hover:border-primary hover:text-primary transition-colors shrink-0"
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

      {/* Module selector */}
      <div className="flex flex-wrap items-center gap-2 mb-gutter-md" role="group" aria-label="Select module">
        {moduleChoices.map((m) => {
          const active = m.id === (activeModule?.id ?? '');
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setSelectedModuleId(m.id);
                setSelectedFormId(m.forms[0]?.id ?? '');
              }}
              className={`px-4 py-2 rounded-lg font-label text-label-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant'
              }`}
            >
              {m.label}
              <span className="font-mono text-mono-sm tabular-nums opacity-80">
                {' '}({fields.filter((f) => m.forms.some((fm) => fm.id === f.target)).length})
              </span>
            </button>
          );
        })}
      </div>

      {/* Form selector for selected module */}
      {activeModule && activeModule.forms.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 mb-gutter-md" role="group" aria-label="Select form">
          <span className="font-label text-label-md text-on-surface-variant">Forms in {activeModule.label}:</span>
          {activeModule.forms.map((f) => {
            const active = f.id === activeForm?.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedFormId(f.id)}
                className={`px-3.5 py-1.5 rounded-lg font-label text-label-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-tertiary text-on-tertiary shadow-sm'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant'
                }`}
              >
                {f.label}
                <span className="font-mono text-mono-sm tabular-nums opacity-80">
                  {' '}({fields.filter((x) => x.target === f.id).length})
                </span>
              </button>
            );
          })}
        </div>
      )}

      <CentralDataGrid<CustomFieldDef>
        title={activeForm ? activeForm.label : 'Custom Fields'}
        subtitle={`${formFields.length} field${formFields.length === 1 ? '' : 's'} · ${activeModule?.label ?? ''}`}
        icon="tune"
        columns={columns}
        rows={formFields}
        rowKey={(f) => f.id}
        loading={loading}
        onAdd={() => {
          setAddDraft(toDraft());
          setAddErrors({});
          setAddOpen(true);
        }}
        addLabel="Add Field"
        onView={(f) => setViewField(f)}
        onEdit={(f) => {
          setEditField(f);
          setEditDraft(toDraft(f));
          setEditErrors({});
        }}
        onDelete={(f) => setDeleteField(f)}
        emptyTitle="No custom fields yet"
        emptyText="Define the first custom field for this form — it will render on the form automatically."
        searchPlaceholder="Search label, key, type…"
      />

      {addOpen && (
        <GridModal title="Add Custom Field" subtitle={`${activeModule?.label} → ${activeForm?.label}`} icon="tune" onClose={() => setAddOpen(false)} wide>
          <form onSubmit={handleAdd} noValidate>
            <FieldForm draft={addDraft} setDraft={setAddDraft} errs={addErrors} idPrefix="add-cf" />
            <div className="flex items-center justify-end gap-2 pt-gutter-md">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={addSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {addSaving ? 'Adding…' : 'Add Field'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {editField && (
        <GridModal title="Edit Custom Field" subtitle={`${editField.label} · ${editField.key}`} icon="edit" onClose={() => setEditField(null)} wide>
          <form onSubmit={handleEdit} noValidate>
            <FieldForm draft={editDraft} setDraft={setEditDraft} errs={editErrors} idPrefix="edit-cf" />
            <div className="flex items-center justify-end gap-2 pt-gutter-md">
              <button type="button" onClick={() => setEditField(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={editSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {viewField && (
        <GridModal title="Custom Field Details" subtitle={`${viewField.label} · ${viewField.key}`} icon="visibility" onClose={() => setViewField(null)} wide>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
            {[
              ['Label', viewField.label],
              ['Key', viewField.key],
              ['Type', typeBadge(viewField.type)],
              ['Target Form', viewField.target || '—'],
              ['Required', viewField.required ? 'Yes' : 'No'],
              ['Status', viewField.isActive === false ? 'Inactive' : 'Active'],
              ['Sort Order', String(viewField.sortOrder ?? 0)],
              ['Placeholder', viewField.placeholder || '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>
          {viewField.options && viewField.options.length > 0 && (
            <div>
              <h4 className="font-headline text-title-md text-on-surface mb-2">Options</h4>
              <ul className="flex flex-wrap gap-2">
                {viewField.options.map((o) => (
                  <li key={o} className="px-3 py-1 rounded-full bg-primary/10 text-primary font-label text-label-md">
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex justify-end pt-gutter-md">
            <button type="button" onClick={() => setViewField(null)} className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors">
              Close
            </button>
          </div>
        </GridModal>
      )}

      {deleteField && (
        <GridModal title="Delete Custom Field?" subtitle="Soft delete — record is retained in the database" icon="delete" onClose={() => setDeleteField(null)}>
          <p className="font-body text-body-md text-on-surface-variant">
            Field <span className="text-on-surface font-medium">{deleteField.label}</span> ({deleteField.key})
            will be soft-deleted and disappear from its form, but{' '}
            <span className="text-on-surface font-medium">no record is removed from the database</span>.
          </p>
          <div className="flex items-center justify-end gap-2 pt-gutter-md">
            <button type="button" onClick={() => setDeleteField(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
              Cancel
            </button>
            <button type="button" disabled={deleting} onClick={() => void handleDelete()} className="px-5 py-2.5 rounded-md bg-error text-on-error font-label text-label-md hover:bg-error/85 transition-colors disabled:opacity-50">
              {deleting ? 'Deleting…' : 'Soft Delete Field'}
            </button>
          </div>
        </GridModal>
      )}
    </div>
  );
}
