import { useState, useEffect, useCallback } from 'react';
import { useSavior } from '../context/SaviorContext';

type CopilotQaMode = 'all-in-one' | 'recommend' | 'demo' | 'amc' | 'heritage';

interface CopilotQaItem {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  category: string;
  mode: CopilotQaMode;
  sortOrder: number;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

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

async function apiFetch<T>(path: string, token: string | null, opts: RequestInit = {}) {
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
  return { ok: envelope.ok, status: res.status, data: envelope.data, error: envelope.error?.error || null };
}

export function KnowledgeBaseEntryPage() {
  const { authToken, currentUser, logout } = useSavior();

  const [copilotQas, setCopilotQas] = useState<CopilotQaItem[]>([]);
  const [copilotQaLoading, setCopilotQaLoading] = useState(false);
  const [copilotQaSaving, setCopilotQaSaving] = useState(false);
  const [editingQaId, setEditingQaId] = useState<string | null>(null);
  const [confirmDeleteQaId, setConfirmDeleteQaId] = useState<string | null>(null);
  const [qaSearch, setQaSearch] = useState('');
  const [qaModeFilter, setQaModeFilter] = useState<string>('all');
  const [qaForm, setQaForm] = useState<{
    question: string;
    answer: string;
    keywords: string;
    category: string;
    mode: CopilotQaMode;
    sortOrder: number;
    isActive: boolean;
  }>({
    question: '',
    answer: '',
    keywords: '',
    category: 'general',
    mode: 'all-in-one',
    sortOrder: 0,
    isActive: true,
  });
  const [qaTestPrompt, setQaTestPrompt] = useState('');
  const [qaTestLoading, setQaTestLoading] = useState(false);
  const [qaTestResult, setQaTestResult] = useState<{ reply: string; source: string } | null>(null);

  const isAdmin =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  useEffect(() => {
    if (!isAdmin) return;
    void loadCopilotQas();
  }, [isAdmin, authToken]);

  const loadCopilotQas = useCallback(async () => {
    if (!authToken) return;
    setCopilotQaLoading(true);
    const { ok, data, error } = await apiFetch<{ items: CopilotQaItem[]; count: number }>(
      '/settings/copilot-qa',
      authToken
    );
    if (ok && data?.items) {
      setCopilotQas(data.items);
    } else if (!ok) {
      console.error('Failed to load Copilot Q&As:', error || 'Unknown error');
    }
    setCopilotQaLoading(false);
  }, [authToken]);

  const resetQaForm = () => {
    setEditingQaId(null);
    setQaForm({
      question: '',
      answer: '',
      keywords: '',
      category: 'general',
      mode: 'all-in-one',
      sortOrder: 0,
      isActive: true,
    });
  };

  const handleSaveCopilotQa = async () => {
    if (!authToken) return;
    if (!qaForm.question.trim() || !qaForm.answer.trim()) {
      console.error('Question and answer are required for Copilot Q&A.');
      return;
    }
    setCopilotQaSaving(true);
    const isNew = !editingQaId;
    const { ok, data, error } = await apiFetch<{ ok: boolean; item: CopilotQaItem }>(
      isNew ? '/settings/copilot-qa' : `/settings/copilot-qa/${editingQaId}`,
      authToken,
      {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: qaForm.question.trim(),
          answer: qaForm.answer.trim(),
          keywords: qaForm.keywords.trim(),
          category: qaForm.category.trim() || 'general',
          mode: qaForm.mode,
          sortOrder: qaForm.sortOrder,
          isActive: qaForm.isActive,
        }),
      }
    );
    setCopilotQaSaving(false);
    if (ok && data?.item) {
      resetQaForm();
      void loadCopilotQas();
    } else {
      console.error('Failed to save Copilot Q&A:', error || 'Unknown error');
    }
  };

  const handleEditCopilotQa = (item: CopilotQaItem) => {
    setEditingQaId(item.id);
    setConfirmDeleteQaId(null);
    setQaForm({
      question: item.question,
      answer: item.answer,
      keywords: item.keywords,
      category: item.category,
      mode: item.mode,
      sortOrder: item.sortOrder,
      isActive: item.isActive,
    });
    document.getElementById('copilot-qa-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleToggleCopilotQaActive = async (item: CopilotQaItem) => {
    if (!authToken) return;
    setCopilotQaSaving(true);
    const { ok, error } = await apiFetch<{ ok: boolean; item: CopilotQaItem }>(
      `/settings/copilot-qa/${item.id}`,
      authToken,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !item.isActive }),
      }
    );
    setCopilotQaSaving(false);
    if (ok) {
      void loadCopilotQas();
    } else {
      console.error('Failed to update Q&A status:', error || 'Unknown error');
    }
  };

  const handleDeleteCopilotQa = async (id: string) => {
    if (!authToken) return;
    setCopilotQaSaving(true);
    const { ok, error } = await apiFetch<{ ok: boolean; id: string }>(
      `/settings/copilot-qa/${id}`,
      authToken,
      { method: 'DELETE' }
    );
    setCopilotQaSaving(false);
    setConfirmDeleteQaId(null);
    if (ok) {
      if (editingQaId === id) resetQaForm();
      void loadCopilotQas();
    } else {
      console.error('Failed to delete Copilot Q&A:', error || 'Unknown error');
    }
  };

  const handleTestCopilotQuery = async () => {
    const q = qaTestPrompt.trim();
    if (!q) return;
    setQaTestLoading(true);
    setQaTestResult(null);
    try {
      const res = await fetch(`${API_BASE}/ai-copilot`, {
        method: 'POST',
        headers: fapiHeaders(null, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prompt: q, mode: 'all-in-one', basket: [] }),
      });
      const data = (await res.json()) as { reply?: string; source?: string; error?: string };
      setQaTestResult({
        reply: data.reply || data.error || 'No response returned.',
        source: data.source || 'local_fallback',
      });
    } catch {
      setQaTestResult({ reply: 'Network error testing Copilot endpoint.', source: 'error' });
    } finally {
      setQaTestLoading(false);
    }
  };

  const filteredCopilotQas = copilotQas.filter((item) => {
    const matchesMode = qaModeFilter === 'all' || item.mode === qaModeFilter;
    const term = qaSearch.trim().toLowerCase();
    const matchesSearch =
      !term ||
      item.question.toLowerCase().includes(term) ||
      item.answer.toLowerCase().includes(term) ||
      item.keywords.toLowerCase().includes(term) ||
      item.category.toLowerCase().includes(term);
    return matchesMode && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-page-margin py-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-sm text-primary">
            KEY-FREE LOCAL KNOWLEDGE ENGINE · SQLITE BACKED
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            SAVIOR AI Copilot — Custom Q&A Knowledge Base
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Define exact Questions, Answers, and matching Keywords here. Whenever any visitor asks
            SAVIOR AI Copilot a question, answers are served directly from these active Q&As with
            zero external AI license key or API token required.
          </p>
        </div>
      </div>
        {/* Add / Edit Q&A Form */}
      <form
        id="copilot-qa-form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSaveCopilotQa();
        }}
        className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-md space-y-gutter-md"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-title-md text-on-surface">
            {editingQaId ? 'Edit Custom Q&A' : 'Add New Question & Answer'}
          </h3>
          {editingQaId && (
            <button
              type="button"
              onClick={resetQaForm}
              className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs hover:bg-surface-container transition-colors"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md">
          <div className="md:col-span-6 space-y-1.5">
            <label className="block font-label text-label-sm text-on-surface">
              Question *
            </label>
            <input
              type="text"
              value={qaForm.question}
              onChange={(e) => setQaForm({ ...qaForm, question: e.target.value })}
              placeholder="e.g., What is the warranty and SLA on FT2xx biometric readers?"
              maxLength={500}
              required
              className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="block font-label text-label-sm text-on-surface">
              Copilot Mode
            </label>
            <select
              value={qaForm.mode}
              onChange={(e) => setQaForm({ ...qaForm, mode: e.target.value as CopilotQaMode })}
              className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all-in-one">All-in-One</option>
              <option value="recommend">Hardware Fit</option>
              <option value="demo">Book Demo</option>
              <option value="amc">AMC Desk</option>
            </select>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="block font-label text-label-sm text-on-surface">
              Category
            </label>
            <input
              type="text"
              value={qaForm.category}
              onChange={(e) => setQaForm({ ...qaForm, category: e.target.value })}
              placeholder="hardware / software / security / amc"
              maxLength={64}
              className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="md:col-span-8 space-y-1.5">
            <label className="block font-label text-label-sm text-on-surface">
              Matching Keywords (comma-separated, optional)
            </label>
            <input
              type="text"
              value={qaForm.keywords}
              onChange={(e) => setQaForm({ ...qaForm, keywords: e.target.value })}
              placeholder="e.g., warranty, replacement, hardware support, ft2xx, guarantee"
              maxLength={500}
              className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </div>


          <div className="md:col-span-2 flex items-end pb-2">
            <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-on-surface">
              <input
                type="checkbox"
                checked={qaForm.isActive}
                onChange={(e) => setQaForm({ ...qaForm, isActive: e.target.checked })}
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
              <span>Active</span>
            </label>
          </div>

          <div className="md:col-span-12 space-y-1.5">
            <label className="block font-label text-label-sm text-on-surface">
              Answer *
            </label>
            <textarea
              rows={4}
              value={qaForm.answer}
              onChange={(e) => setQaForm({ ...qaForm, answer: e.target.value })}
              placeholder="Enter the exact response SAVIOR AI Copilot will deliver to users..."
              maxLength={4000}
              required
              className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-mono-xs text-on-surface-variant">
            Tip: Add common customer synonyms in Keywords for broader automatic matching.
          </span>
          <button
            type="submit"
            disabled={copilotQaSaving}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
          >
            {copilotQaSaving ? 'Saving...' : editingQaId ? 'Update Q&A' : 'Save Q&A'}
          </button>
        </div>
      </form>

      {/* Live Copilot Tester */}
      <div className="border border-outline-variant rounded-xl p-gutter-md bg-surface space-y-3 mt-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <input
            type="text"
            value={qaTestPrompt}
            onChange={(e) => setQaTestPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleTestCopilotQuery();
              }
            }}
            placeholder="Test how SAVIOR AI Copilot answers any visitor question right now..."
            className="flex-1 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleTestCopilotQuery()}
            disabled={qaTestLoading || !qaTestPrompt.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              play_arrow
            </span>
            <span>{qaTestLoading ? 'Testing...' : 'Test Copilot Answer'}</span>
          </button>
        </div>
        {qaTestResult && (
          <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-mono-xs text-primary">LIVE COPILOT PREVIEW</span>
              <span className="font-mono text-mono-xs text-on-surface-variant">
                Source: {qaTestResult.source === 'admin_kb' ? 'Admin Q&A Knowledge Base' : qaTestResult.source === 'gemini' ? 'Gemini + Admin KB' : 'Built-in Local Fallback'}
              </span>
            </div>
            <p className="font-body text-body-sm text-on-surface whitespace-pre-line">
              {qaTestResult.reply}
            </p>
          </div>
        )}

      {/* Q&As List */}
      {copilotQaLoading ? (
        <div className="py-4 text-center font-mono text-mono-sm text-on-surface-variant mt-gutter-lg">
          Loading AI Copilot Knowledge Base...
        </div>
      ) : (
        <div className="space-y-3 mt-gutter-lg">
          {filteredCopilotQas.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md flex flex-col gap-2"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-mono-xs ${
                        item.isActive
                          ? 'bg-success/10 text-on-success-container border border-success/50'
                          : 'bg-surface-container-high text-on-surface-variant border border-outline-variant'
                      }`}
                    >
                      {item.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-surface border border-outline-variant font-mono text-mono-xs text-on-surface-variant">
                      {item.mode}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-surface border border-outline-variant font-mono text-mono-xs text-primary">
                      {item.category}
                    </span>
                  </div>
                  <h4 className="font-headline text-title-md text-on-surface">
                    {item.question}
                  </h4>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleCopilotQaActive(item)}
                    disabled={copilotQaSaving}
                    className="px-2.5 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs whitespace-nowrap hover:bg-surface-container transition-colors disabled:opacity-50"
                  >
                    {item.isActive ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditCopilotQa(item)}
                    disabled={copilotQaSaving}
                    className="px-2.5 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs whitespace-nowrap hover:bg-surface-container transition-colors disabled:opacity-50"
                  >
                    Edit
                  </button>
                  {confirmDeleteQaId === item.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDeleteCopilotQa(item.id)}
                        disabled={copilotQaSaving}
                        className="px-2.5 py-1.5 rounded-md bg-error text-white font-mono text-mono-xs whitespace-nowrap hover:bg-error/85 transition-colors disabled:opacity-50"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteQaId(null)}
                        className="px-2.5 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteQaId(item.id)}
                      disabled={copilotQaSaving}
                      className="px-2.5 py-1.5 rounded-md bg-error text-white font-mono text-mono-xs whitespace-nowrap hover:bg-error/85 transition-colors disabled:opacity-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <p className="font-body text-body-sm text-on-surface-variant whitespace-pre-line leading-relaxed">
                {item.answer}
              </p>

              {item.keywords && (
                <p className="font-mono text-mono-xs text-on-surface-variant/80">
                  Keywords: {item.keywords}
                </p>
              )}
            </div>
          ))}

          {filteredCopilotQas.length === 0 && (
            <div className="py-6 text-center text-on-surface-variant font-body text-body-sm">
              No Q&As match your filter. Add a question above to teach SAVIOR AI Copilot.
            </div>
          )}
        </div>
      )}
    </div>
    </div>
  );
}