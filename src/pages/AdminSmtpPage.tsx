import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface SmtpForm {
  host: string;
  port: string;
  username: string;
  password: string;
  from: string;
  secure: boolean;
}

const inputCls =
  'w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

export function AdminSmtpPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [form, setForm] = useState<SmtpForm>({
    host: '', port: '587', username: '', password: '', from: '', secure: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' }>({ text: '', type: 'success' });

  const load = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v3/settings/smtp', { headers: createFapiHeaders(authToken) });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.smtp) {
        const s = data.smtp as Record<string, unknown>;
        const pick = (...keys: string[]) => {
          for (const k of keys) {
            const v = s[k];
            if (v !== undefined && v !== null && v !== '') return String(v);
          }
          return '';
        };
        setForm({
          host: pick('host', 'smtp_host'),
          port: pick('port', 'smtp_port') || '587',
          username: pick('username', 'smtp_username'),
          password: pick('password', 'smtp_password'),
          from: pick('from', 'smtp_from'),
          secure: pick('secure', 'smtp_secure') !== 'false',
        });
      } else {
        setMessage({ text: fnError(data, 'Failed to load SMTP settings.'), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error loading SMTP settings.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSaving(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch('/api/v3/settings/smtp', {
        method: 'PUT',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          host: form.host.trim(),
          port: Number(form.port) || 0,
          username: form.username.trim(),
          password: form.password,
          from: form.from.trim(),
          secure: form.secure,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessage({ text: 'SMTP settings saved successfully.', type: 'success' });
      } else {
        setMessage({ text: fnError(data, `Failed to save SMTP settings (HTTP ${res.status}).`), type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error saving SMTP settings.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center">
          <h2 className="text-headline-lg text-on-surface">Access Denied</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            SMTP Configuration requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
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
    <div className="max-w-3xl mx-auto px-page-margin py-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-sm text-tertiary">ADMINISTRATION · SMTP</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            SMTP Configuration
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Configure outbound email for recruitment interview confirmations and visitor pass
            credentials. Saved per tenant and audit-logged.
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

      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg">
        {loading ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">Loading SMTP settings…</p>
        ) : (
          <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="space-y-2 sm:col-span-2">
              <label className={labelCls} htmlFor="smtp-host">SMTP Host</label>
              <input id="smtp-host" type="text" value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} placeholder="smtp.example.com" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="smtp-port">SMTP Port</label>
              <input id="smtp-port" type="number" min={0} value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} placeholder="587" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="smtp-from">From Address</label>
              <input id="smtp-from" type="email" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} placeholder="noreply@saviorstj.com" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="smtp-username">Username</label>
              <input id="smtp-username" type="text" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="user@example.com" className={inputCls} />
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor="smtp-password">Password</label>
              <input id="smtp-password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" className={inputCls} />
            </div>
            <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
              <input
                type="checkbox"
                checked={form.secure}
                onChange={(e) => setForm({ ...form, secure: e.target.checked })}
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span className="font-label text-label-sm text-on-surface-variant cursor-pointer">Secure (TLS/SSL)</span>
            </label>
            <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => void load()} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Reload
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {saving ? 'Saving...' : 'Save SMTP Settings'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
