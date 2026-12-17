import { useState, useEffect, useCallback } from 'react';
import { useSavior } from '../context/SaviorContext';
import { Link, useLocation } from 'react-router-dom';
import { LeadershipMember, DEFAULT_LEADERSHIP } from '../data/saviorData';

type AppRole = 'tenantadmin' | 'admin' | 'approver' | 'customer' | 'vendor' | 'viewer' | 'visitor';
type UserProfileType = 'staff' | 'recruitment' | 'visitor';

interface SettingsUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  department: string;
  role: AppRole;
  profileType: UserProfileType;
  createdAt: string;
}

interface SmtpSettings {
  host?: string;
  port?: string;
  username?: string;
  password?: string;
  from?: string;
  secure?: string;
}

interface AssessmentMaster {
  id: string;
  category: string;
  code: string;
  label: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

type CopilotQaMode = 'all-in-one' | 'recommend' | 'demo' | 'amc';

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

const AUTH_BASE = '/api/v3';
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
  const res = await fetch(`${AUTH_BASE}${path}`, {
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

function assessmentHeaders(token: string | null, extra?: Record<string, string>): HeadersInit {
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

async function assessmentApiFetch<T>(path: string, token: string | null, opts: RequestInit = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: assessmentHeaders(token, opts.headers as Record<string, string>),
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

export function SettingsPage() {
  const { authToken, currentUser, logout } = useSavior();
  const [users, setUsers] = useState<SettingsUser[]>([]);
  const [smtp, setSmtp] = useState<SmtpSettings>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<AppRole>('viewer');
  const [editProfile, setEditProfile] = useState<UserProfileType>('staff');
  const [message, setMessage] = useState({ text: '', type: 'success' as 'success' | 'error' });
  const [smtpForm, setSmtpForm] = useState<SmtpSettings>({});

  /* Create User state */
  const [createUserForm, setCreateUserForm] = useState<{
    email: string;
    username: string;
    fullName: string;
    department: string;
    password: string;
    role: AppRole;
    profileType: UserProfileType;
  }>({
    email: '',
    username: '',
    fullName: '',
    department: '',
    password: '',
    role: 'viewer',
    profileType: 'staff',
  });
  const [creatingUser, setCreatingUser] = useState(false);

  /* Leadership Team state */
  const [leadership, setLeadership] = useState<LeadershipMember[]>([]);
  const [leadershipLoading, setLeadershipLoading] = useState(false);
  const [leadershipSaving, setLeadershipSaving] = useState(false);
  const [editingLeadershipId, setEditingLeadershipId] = useState<string | null>(null);
  const [leadershipForm, setLeadershipForm] = useState<{
    name: string;
    title: string;
    category: string;
    message: string;
    photoUrl: string;
    videoUrl: string;
    sortOrder: number;
    isActive: boolean;
  }>({
    name: '',
    title: '',
    category: 'executive',
    message: '',
    photoUrl: '',
    videoUrl: '',
    sortOrder: 0,
    isActive: true,
  });

  /* Master Data state */
  const [masters, setMasters] = useState<AssessmentMaster[]>([]);
  const [mastersLoading, setMastersLoading] = useState(false);
  const [mastersSaving, setMastersSaving] = useState(false);
  const [editingMaster, setEditingMaster] = useState<string | null>(null);
  const [masterForm, setMasterForm] = useState<{
    category: string;
    code: string;
    label: string;
    description: string;
    sortOrder: number;
    isActive: boolean;
  }>({
    category: '',
    code: '',
    label: '',
    description: '',
    sortOrder: 0,
    isActive: true,
  });
  const [masterFilter, setMasterFilter] = useState('');

  /* AI Copilot Q&A Knowledge Base state */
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

  // Clean landing by default: feature sections render only when their
  // menu/card hash is active (no clutter on default load).
  const location = useLocation();
  const sectionFromHash = (hash: string): string => {
    if (hash === '#leadership-team') return 'leadership';
    if (hash === '#copilot-qa-manager') return 'copilot';
    if (hash === '#master-data') return 'master';
    if (hash === '#admin-settings') return 'smtp';
    if (hash === '#admin-users' || hash === '#admin-roles') return 'users';
    return '';
  };
  const [section, setSection] = useState(() => sectionFromHash(location.hash));
  useEffect(() => {
    setSection(sectionFromHash(location.hash));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.hash]);

  useEffect(() => {
    if (!isAdmin) {
      setMessage({ text: 'Access denied. Admin or TenantAdmin required.', type: 'error' });
    } else {
      void loadUsers();
      void loadSmtp();
      void loadMasters();
      void loadLeadership();
      void loadCopilotQas();
    }
  }, [isAdmin, authToken]);

  const loadUsers = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    const { ok, data, error } = await apiFetch<{ users: SettingsUser[]; count: number }>('/settings/users', authToken);
    if (ok && data?.users) {
      setUsers(data.users as SettingsUser[]);
    } else if (!ok) {
      setMessage({ text: error || 'Failed to load users.', type: 'error' });
    }
    setLoading(false);
  }, [authToken]);

  const loadSmtp = useCallback(async () => {
    if (!authToken) return;
    const { ok, data, error } = await apiFetch<{ smtp: SmtpSettings }>('/settings/smtp', authToken);
    if (ok && data?.smtp) {
      setSmtp(data.smtp as SmtpSettings);
      setSmtpForm({ ...(data.smtp as SmtpSettings) });
    } else if (!ok) {
      setMessage({ text: error || 'Failed to load SMTP settings.', type: 'error' });
    }
  }, [authToken]);

  const loadMasters = useCallback(async () => {
    if (!authToken) return;
    setMastersLoading(true);
    const { ok, data, error } = await assessmentApiFetch<{ masters: AssessmentMaster[]; count: number }>(
      '/assessment/masters?active=false',
      authToken
    );
    if (ok && data?.masters) {
      setMasters(data.masters as AssessmentMaster[]);
    } else if (!ok) {
      setMessage({ text: error || 'Failed to load master data.', type: 'error' });
    }
    setMastersLoading(false);
  }, [authToken]);

  const loadLeadership = useCallback(async () => {
    if (!authToken) return;
    setLeadershipLoading(true);
    const { ok, data, error } = await apiFetch<{ leadership: LeadershipMember[] }>('/settings/leadership', authToken);
    if (ok && data?.leadership) {
      setLeadership(data.leadership as LeadershipMember[]);
    } else if (!ok) {
      // Seed defaults if endpoint not yet populated
      setLeadership(DEFAULT_LEADERSHIP as LeadershipMember[]);
    } else {
      setLeadership(DEFAULT_LEADERSHIP as LeadershipMember[]);
    }
    setLeadershipLoading(false);
  }, [authToken]);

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
      setMessage({ text: error || 'Failed to load AI Copilot Q&As.', type: 'error' });
    }
    setCopilotQaLoading(false);
  }, [authToken]);

  const handleSaveLeadership = async () => {
    if (!authToken) return;
    setLeadershipSaving(true);
    const isNew = !editingLeadershipId;
    const { ok, data, error } = await apiFetch<{ ok: boolean; leadership: LeadershipMember }>(
      isNew ? '/settings/leadership' : `/settings/leadership/${editingLeadershipId}`,
      authToken,
      {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: leadershipForm.name.trim(),
          title: leadershipForm.title.trim(),
          category: leadershipForm.category,
          message: leadershipForm.message.trim(),
          photoUrl: leadershipForm.photoUrl.trim(),
          videoUrl: leadershipForm.videoUrl.trim(),
          sortOrder: leadershipForm.sortOrder,
          isActive: leadershipForm.isActive,
        }),
      }
    );
    setLeadershipSaving(false);
    if (ok && data?.leadership) {
      setEditingLeadershipId(null);
      setLeadershipForm({ name: '', title: '', category: 'executive', message: '', photoUrl: '', videoUrl: '', sortOrder: 0, isActive: true });
      setMessage({ text: `Leadership member ${isNew ? 'created' : 'updated'} successfully.`, type: 'success' });
      void loadLeadership();
    } else {
      setMessage({ text: error || 'Failed to save leadership member.', type: 'error' });
    }
  };

  const handleDeleteLeadership = async (id: string) => {
    if (!authToken) return;
    if (!window.confirm('Are you sure you want to remove this leadership member?')) return;
    setLeadershipSaving(true);
    const { ok, error } = await apiFetch<{ ok: boolean; id: string }>(`/settings/leadership/${id}`, authToken, {
      method: 'DELETE',
    });
    setLeadershipSaving(false);
    if (ok) {
      setMessage({ text: 'Leadership member removed successfully.', type: 'success' });
      void loadLeadership();
    } else {
      setMessage({ text: error || 'Failed to remove leadership member.', type: 'error' });
    }
  };

  const handleEditLeadership = (member: LeadershipMember) => {
    setEditingLeadershipId(member.id);
    setLeadershipForm({
      name: member.name,
      title: member.title,
      category: member.category,
      message: member.message,
      photoUrl: member.photoUrl ?? '',
      videoUrl: member.videoUrl ?? '',
      sortOrder: member.sortOrder,
      isActive: member.isActive,
    });
  };

  const handleCancelLeadership = () => {
    setEditingLeadershipId(null);
    setLeadershipForm({
      name: '',
      title: '',
      category: 'executive',
      message: '',
      photoUrl: '',
      videoUrl: '',
      sortOrder: 0,
      isActive: true,
    });
  };

  const handleUpdateUser = async (id: string) => {
    if (!authToken) return;
    setSaving(true);
    const { ok, status, data, error } = await apiFetch<{ ok: boolean; user: SettingsUser }>(`/settings/users/${id}`, authToken, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: editRole, profileType: editProfile }),
    });
    setSaving(false);
    if (ok) {
      setEditingUser(null);
      setMessage({ text: 'User updated successfully.', type: 'success' });
      void loadUsers();
    } else {
      setMessage({ text: error || 'Failed to update user.', type: 'error' });
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!authToken) return;
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    setSaving(true);
    const { ok, data, error } = await apiFetch<{ ok: boolean; id: string }>(`/settings/users/${id}`, authToken, {
      method: 'DELETE',
    });
    setSaving(false);
    if (ok) {
      setMessage({ text: 'User deleted successfully.', type: 'success' });
      void loadUsers();
    } else {
      setMessage({ text: error || 'Failed to delete user.', type: 'error' });
    }
  };

  const handleCreateUser = async () => {
    if (!authToken) return;
    if (!isAdmin) return;
    setCreatingUser(true);
    setMessage({ text: '', type: 'success' });
    try {
      const res = await fetch(`${API_BASE}/settings/users`, {
        method: 'POST',
        headers: fapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          email: createUserForm.email.trim().toLowerCase(),
          username: createUserForm.username.trim() || createUserForm.email.trim().toLowerCase(),
          fullName: createUserForm.fullName.trim(),
          department: createUserForm.department.trim(),
          password: createUserForm.password,
          role: createUserForm.role,
          profileType: createUserForm.profileType,
        }),
      });
      let envelope: any = { ok: res.ok, data: null, error: null };
      try {
        envelope = await res.json();
      } catch {}
      if (res.ok && envelope?.data?.user) {
        setCreateUserForm({
          email: '', username: '', fullName: '', department: '', password: '', role: 'viewer', profileType: 'staff',
        });
        setMessage({ text: 'User created successfully.', type: 'success' });
        void loadUsers();
      } else {
        setMessage({ text: envelope?.error?.error || `Failed to create user (HTTP ${res.status}).`, type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error creating user.', type: 'error' });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleSaveSmtp = async () => {
    if (!authToken) return;
    setSaving(true);
    const { ok, status, data, error } = await apiFetch<{ ok: boolean; smtp: SmtpSettings }>('/settings/smtp', authToken, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(smtpForm),
    });
    setSaving(false);
    if (ok) {
      setSmtp({ ...smtpForm });
      setMessage({ text: 'SMTP settings saved successfully.', type: 'success' });
    } else {
      setMessage({ text: error || 'Failed to save SMTP settings.', type: 'error' });
    }
  };

  /* Master Data handlers */

  const handleSaveMaster = async () => {
    if (!authToken) return;
    setMastersSaving(true);
    const isNew = !editingMaster;
    const { ok, status, data, error } = await assessmentApiFetch<{ ok: boolean; master: AssessmentMaster }>(
      isNew ? '/assessment/masters' : `/assessment/masters/${editingMaster}`,
      authToken,
      {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: masterForm.category.trim(),
          code: masterForm.code.trim(),
          label: masterForm.label.trim(),
          description: masterForm.description.trim(),
          sortOrder: masterForm.sortOrder,
          isActive: masterForm.isActive,
        }),
      }
    );
    setMastersSaving(false);
    if (ok && data?.master) {
      setEditingMaster(null);
      setMasterForm({ category: '', code: '', label: '', description: '', sortOrder: 0, isActive: true });
      setMessage({ text: `Master entry ${isNew ? 'created' : 'updated'} successfully.`, type: 'success' });
      void loadMasters();
    } else {
      setMessage({ text: error || 'Failed to save master entry.', type: 'error' });
    }
  };

  const handleDeleteMaster = async (id: string) => {
    if (!authToken) return;
    if (!window.confirm('Are you sure you want to delete this master entry?')) return;
    setMastersSaving(true);
    const { ok, data, error } = await assessmentApiFetch<{ ok: boolean; id: string }>(
      `/assessment/masters/${id}`,
      authToken,
      { method: 'DELETE' }
    );
    setMastersSaving(false);
    if (ok) {
      setMessage({ text: 'Master entry deleted successfully.', type: 'success' });
      void loadMasters();
    } else {
      setMessage({ text: error || 'Failed to delete master entry.', type: 'error' });
    }
  };

  const handleEditMaster = (master: AssessmentMaster) => {
    setEditingMaster(master.id);
    setMasterForm({
      category: master.category,
      code: master.code,
      label: master.label,
      description: master.description,
      sortOrder: master.sortOrder,
      isActive: master.isActive,
    });
  };

  const handleCancelMaster = () => {
    setEditingMaster(null);
    setMasterForm({ category: '', code: '', label: '', description: '', sortOrder: 0, isActive: true });
  };

  const masterCategories = [...new Set(masters.map((m) => m.category))];
  const filteredMasters = masters.filter(
    (m) => !masterFilter || m.category === masterFilter || m.label.toLowerCase().includes(masterFilter.toLowerCase())
  );

  /* AI Copilot Q&A handlers */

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
      setMessage({ text: 'Question and answer are required for Copilot Q&A.', type: 'error' });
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
      setMessage({
        text: `Copilot Q&A ${isNew ? 'added' : 'updated'} successfully. Live Copilot now uses it immediately.`,
        type: 'success',
      });
      void loadCopilotQas();
    } else {
      setMessage({ text: error || 'Failed to save Copilot Q&A.', type: 'error' });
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
      setMessage({
        text: `Q&A marked ${!item.isActive ? 'Active' : 'Inactive'}.`,
        type: 'success',
      });
      void loadCopilotQas();
    } else {
      setMessage({ text: error || 'Failed to update Q&A status.', type: 'error' });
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
      setMessage({ text: 'Copilot Q&A deleted.', type: 'success' });
      void loadCopilotQas();
    } else {
      setMessage({ text: error || 'Failed to delete Copilot Q&A.', type: 'error' });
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

  const roleOptions: { value: AppRole; label: string }[] = [
    { value: 'tenantadmin', label: 'Tenant Admin' },
    { value: 'admin', label: 'Admin' },
    { value: 'approver', label: 'Approver' },
    { value: 'customer', label: 'Customer' },
    { value: 'vendor', label: 'Vendor' },
    { value: 'viewer', label: 'Viewer' },
    { value: 'visitor', label: 'Visitor' },
  ];

  const profileOptions: { value: UserProfileType; label: string }[] = [
    { value: 'staff', label: 'Staff' },
    { value: 'recruitment', label: 'Recruitment' },
    { value: 'visitor', label: 'Visitor' },
  ];

  if (!isAdmin) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center">
          <h2 className="text-headline-lg text-on-surface">Access Denied</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            Enterprise Settings require TenantAdmin or Admin privileges.
          </p>
          <button
            onClick={() => logout()}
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
          <span className="font-mono text-mono-sm text-tertiary">ENTERPRISE SETTINGS</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Admin Console
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Manage users, roles, and enterprise configuration for STJ Electronics SAVIOR platform.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#copilot-qa-manager"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
              auto_awesome
            </span>
            <span>AI Copilot Q&amp;A ({copilotQas.filter((q) => q.isActive).length})</span>
          </a>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg whitespace-nowrap hover:border-primary hover:text-primary transition-colors"
          >
            <span>Back to Home</span>
          </Link>
        </div>
      </div>

      {message.text && (
        <div
          className={`rounded-lg p-gutter-md mb-gutter-md flex items-center gap-3 ${
            message.type === 'success'
              ? 'bg-success-container/60 border border-success/40 text-on-success-container'
              : 'bg-error-container/60 border border-error/40 text-on-error-container'
          }`}
        >
          <span className={`material-symbols-outlined ${
            message.type === 'success' ? 'text-success' : 'text-error'
          }`}>{message.type === 'success' ? 'check_circle' : 'error'}</span>
          <span className="font-body text-body-md">{message.text}</span>
        </div>
      )}

      {section !== '' && (
        <div className="mb-gutter-md">
          <Link
            to="/settings"
            className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Admin Home</span>
          </Link>
        </div>
      )}

      {section === '' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md mb-gutter-lg">
          {[
            {
              to: '/settings/users',
              icon: 'group',
              title: 'Users',
              desc: 'Central data grid — search, pagination, Add / View / Edit / soft-delete.',
            },
            {
              to: '/settings/roles',
              icon: 'admin_panel_settings',
              title: 'Roles',
              desc: 'Central data grid — add custom roles, assign instantly, soft-delete safely.',
            },
            {
              to: '/settings/smtp',
              icon: 'mail',
              title: 'SMTP Configuration',
              desc: 'Outbound email for interview confirmations & visitor credentials.',
            },
            {
              to: '/settings#leadership-team',
              icon: 'groups',
              title: 'Leadership Team',
              desc: 'Add / edit Director, CTO, VP Sales, CFO, Head Support & Head HR profiles.',
            },
            {
              to: '/settings#copilot-qa-manager',
              icon: 'auto_awesome',
              title: 'AI Copilot Knowledge Base',
              desc: 'Teach SAVIOR AI Copilot with custom Q&A entries — no external key required.',
            },
            {
              to: '/settings#master-data',
              icon: 'database',
              title: 'Assessment Master Data',
              desc: 'Dropdown dictionary for industry, state, city, database, reader & software.',
            },
          ].map((card) => (
            <Link
              key={card.title}
              to={card.to}
              className="bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                {card.icon}
              </span>
              <span className="font-headline text-title-md text-on-surface">{card.title}</span>
              <span className="font-body text-body-md text-on-surface-variant flex-1">{card.desc}</span>
              <span className="font-label text-label-md text-primary">Open →</span>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
        {/* User Management */}
        <div className="lg:col-span-8 space-y-gutter-lg">
          {section === 'users' && (<>
          <section
            id="admin-users"
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg"
          >
            <div className="flex items-center justify-between mb-gutter-lg">
              <h2 className="font-headline text-title-lg text-on-surface">User Management</h2>
              <span className="font-mono text-mono-sm text-primary">{users.length} users</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant">
                    <th className="pb-3 font-label text-label-md text-on-surface-variant">Name</th>
                    <th className="pb-3 font-label text-label-md text-on-surface-variant">Email</th>
                    <th className="pb-3 font-label text-label-md text-on-surface-variant">Role</th>
                    <th className="pb-3 font-label text-label-md text-on-surface-variant">Profile</th>
                    <th className="pb-3 font-label text-label-md text-on-surface-variant">Department</th>
                    <th className="pb-3 font-label text-label-md text-on-surface-variant">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-outline-variant/50 hover:bg-surface-container/50 transition-colors"
                    >
                      <td className="py-3 font-body text-body-md text-on-surface">
                        {user.fullName}
                      </td>
                      <td className="py-3 font-mono text-mono-sm text-on-surface-variant">
                        {user.email}
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-1 rounded-md font-mono text-mono-xs ${
                            user.role === 'tenantadmin'
                              ? 'bg-tertiary/10 text-tertiary'
                              : user.role === 'admin'
                                ? 'bg-primary/10 text-primary'
                                : user.role === 'approver'
                                  ? 'bg-success/10 text-success'
                                  : user.role === 'customer'
                                    ? 'bg-info/10 text-info'
                                    : user.role === 'vendor'
                                      ? 'bg-warning/10 text-warning'
                                      : user.role === 'viewer'
                                        ? 'bg-surface-container-high text-on-surface-variant'
                                        : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-mono-sm text-on-surface-variant">
                        {user.profileType}
                      </td>
                      <td className="py-3 font-body text-body-md text-on-surface-variant">
                        {user.department}
                      </td>
                      <td className="py-3">
                        {editingUser === user.id ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={editRole}
                              onChange={(e) => setEditRole(e.target.value as AppRole)}
                              className="rounded-md border border-outline-variant bg-surface text-on-surface px-2 py-1 text-xs font-mono focus:border-primary focus:outline-none"
                            >
                              {roleOptions.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                            <select
                              value={editProfile}
                              onChange={(e) => setEditProfile(e.target.value as UserProfileType)}
                              className="ml-1 rounded-md border border-outline-variant bg-surface text-on-surface px-2 py-1 text-xs font-mono focus:border-primary focus:outline-none"
                            >
                              {profileOptions.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleUpdateUser(user.id)}
                              disabled={saving}
                              className="ml-2 px-3 py-1.5 rounded-md bg-primary text-on-primary font-mono text-mono-xs hover:bg-primary-container transition-colors disabled:opacity-50"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingUser(null)}
                              className="ml-1 px-2 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs hover:bg-surface-container-low transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setEditingUser(user.id);
                                setEditRole(user.role);
                                setEditProfile(user.profileType);
                              }}
                              className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs hover:bg-surface-container-low transition-colors"
                            >
                              Edit
                            </button>
                            {user.role !== 'tenantadmin' || users.filter(u => u.role === 'tenantadmin').length > 1 ? (
                              <button
                                onClick={() => handleDeleteUser(user.id)}
                                disabled={saving}
                                className="ml-2 px-3 py-1.5 rounded-md bg-error text-on-error font-mono text-mono-xs hover:bg-error/85 transition-colors disabled:opacity-50"
                              >
                                Delete
                              </button>
                            ) : (
                              <button
                                disabled
                                className="ml-2 px-3 py-1.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface-variant/50 font-mono text-mono-xs cursor-not-allowed"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-on-surface-variant">
                        No users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Create User Form (Roles) */}
          <section
            id="admin-roles"
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg space-y-gutter-lg"
          >
            <div className="flex items-center justify-between mb-gutter-lg">
              <h2 className="font-headline text-title-lg text-on-surface">Create User</h2>
              <span className="font-mono text-mono-sm text-primary">TenantAdmin / Admin only</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCreateUser();
              }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg"
            >
              <div className="space-y-2 md:col-span-2 lg:col-span-2">
                <label className="block font-label text-label-sm text-on-surface">Email *</label>
                <input
                  type="email"
                  name="email"
                  value={createUserForm.email}
                  onChange={(e) => setCreateUserForm({ ...createUserForm, email: e.target.value })}
                  placeholder="user@example.com"
                  required
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2 lg:col-span-2">
                <label className="block font-label text-label-sm text-on-surface">Username</label>
                <input
                  type="text"
                  name="username"
                  value={createUserForm.username}
                  onChange={(e) => setCreateUserForm({ ...createUserForm, username: e.target.value })}
                  placeholder="auto from email"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2 lg:col-span-2">
                <label className="block font-label text-label-sm text-on-surface">Full Name *</label>
                <input
                  type="text"
                  name="fullName"
                  value={createUserForm.fullName}
                  onChange={(e) => setCreateUserForm({ ...createUserForm, fullName: e.target.value })}
                  placeholder="e.g., Rahul Sharma"
                  required
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2 lg:col-span-2">
                <label className="block font-label text-label-sm text-on-surface">Department</label>
                <input
                  type="text"
                  name="department"
                  value={createUserForm.department}
                  onChange={(e) => setCreateUserForm({ ...createUserForm, department: e.target.value })}
                  placeholder="Embedded R&amp;D"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2 lg:col-span-2">
                <label className="block font-label text-label-sm text-on-surface">Password *</label>
                <input
                  type="password"
                  name="password"
                  value={createUserForm.password}
                  onChange={(e) => setCreateUserForm({ ...createUserForm, password: e.target.value })}
                  placeholder="min 8 chars, upper+lower+digit"
                  required
                  minLength={8}
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2 lg:col-span-2">
                <label className="block font-label text-label-sm text-on-surface">Role *</label>
                <select
                  name="role"
                  value={createUserForm.role}
                  onChange={(e) => setCreateUserForm({ ...createUserForm, role: e.target.value as AppRole })}
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                >
                  {roleOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2 md:col-span-2 lg:col-span-2">
                <label className="block font-label text-label-sm text-on-surface">Profile Type *</label>
                <select
                  name="profileType"
                  value={createUserForm.profileType}
                  onChange={(e) => setCreateUserForm({ ...createUserForm, profileType: e.target.value as UserProfileType })}
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                >
                  {profileOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3 lg:col-span-3 flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateUserForm({ email: '', username: '', fullName: '', department: '', password: '', role: 'viewer', profileType: 'staff' });
                  }}
                  className="px-4 py-2.5 rounded-md bg-surface border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low transition-colors"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-sm whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
                >
                  {creatingUser ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </section>

          {loading && (
            <div className="flex justify-center py-4">
              <span className="font-mono text-mono-sm text-on-surface-variant">Loading...</span>
            </div>
          )}
          </>)}
        </div>

        {/* SMTP & Settings */}
        <div className="lg:col-span-4 space-y-gutter-lg">
          {section === 'smtp' && (
          <section
            id="admin-settings"
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg"
          >
            <h2 className="font-headline text-title-lg text-on-surface mb-gutter-md">
              SMTP Configuration
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant mb-gutter-lg">
              Configure outbound email for recruitment interview confirmations and visitor pass credentials.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveSmtp();
              }}
              className="space-y-gutter-md"
            >
              <div className="space-y-2">
                <label className="block font-label text-label-sm text-on-surface">
                  SMTP Host
                </label>
                <input
                  type="text"
                  value={smtpForm.host ?? ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                  placeholder="smtp.example.com"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block font-label text-label-sm text-on-surface">
                  SMTP Port
                </label>
                <input
                  type="number"
                  value={smtpForm.port ?? ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, port: e.target.value })}
                  placeholder="587"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block font-label text-label-sm text-on-surface">
                  Username
                </label>
                <input
                  type="text"
                  value={smtpForm.username ?? ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, username: e.target.value })}
                  placeholder="user@example.com"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block font-label text-label-sm text-on-surface">
                  Password
                </label>
                <input
                  type="password"
                  value={smtpForm.password ?? ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block font-label text-label-sm text-on-surface">
                  From Address
                </label>
                <input
                  type="email"
                  value={smtpForm.from ?? ''}
                  onChange={(e) => setSmtpForm({ ...smtpForm, from: e.target.value })}
                  placeholder="noreply@saviorstj.com"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={smtpForm.secure === 'true'}
                  onChange={(e) =>
                    setSmtpForm({ ...smtpForm, secure: e.target.checked ? 'true' : 'false' })
                  }
                  className="rounded border-outline-variant text-primary focus:ring-primary"
                />
                <label className="font-label text-label-sm text-on-surface-variant cursor-pointer">
                  Secure (TLS/SSL)
                </label>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save SMTP Settings'}
              </button>
            </form>
          </section>
          )}

          {/* Leadership Team Settings */}
          {section === 'leadership' && (<>
          <section
            id="leadership-team"
            className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg"
          >
            <div className="flex items-center justify-between mb-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Leadership Team
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Manage Director, CTO, VP Sales, CFO, Head Support, and Head HR profiles shown on About & Heritage.
                </p>
              </div>
              {!editingLeadershipId && (
                <button
                  onClick={() => {
                    setEditingLeadershipId(null);
                    setLeadershipForm({
                      name: '',
                      title: '',
                      category: 'executive',
                      message: '',
                      photoUrl: '',
                      videoUrl: '',
                      sortOrder: 0,
                      isActive: true,
                    });
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">add</span>
                  <span>Add Member</span>
                </button>
              )}
            </div>

            {leadershipLoading && (
              <div className="flex justify-center py-4">
                <span className="font-mono text-mono-sm text-on-surface-variant">Loading leadership team...</span>
              </div>
            )}

            <div className="space-y-gutter-md">
              {leadership.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-col gap-gutter-sm p-gutter-md rounded-lg border border-outline-variant bg-surface-container-low"
                >
                  <div className="flex items-center justify-between gap-gutter-md">
                    <div className="flex items-center gap-gutter-md">
                      {member.photoUrl ? (
                        <img
                          src={member.photoUrl}
                          alt={member.name}
                          className="w-16 h-16 rounded-full object-cover border border-outline-variant"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-surface border border-outline-variant flex items-center justify-center">
                          <span className="material-symbols-outlined text-title-lg text-on-surface-variant">
                            person
                          </span>
                        </div>
                      )}
                      <div className="flex flex-col">
                        <span className="font-headline text-title-md text-on-surface">
                          {member.name}
                        </span>
                        <span className="font-mono text-mono-sm text-primary">{member.title}</span>
                        <span className="font-mono text-mono-xs text-on-surface-variant/60">
                          {member.categoryLabel ?? member.category}
                        </span>
                        {member.isActive ? null : (
                          <span className="font-mono text-mono-xs text-on-surface-variant/60">Inactive</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleEditLeadership(member)}
                        disabled={leadershipSaving}
                        className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs hover:bg-surface-container-low transition-colors disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteLeadership(member.id)}
                        disabled={leadershipSaving}
                        className="px-3 py-1.5 rounded-md bg-error text-on-error font-mono text-mono-xs hover:bg-error/85 transition-colors disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant text-pretty leading-relaxed">
                    {member.message}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-gutter-sm border-t border-outline-variant/50">
                    <span className="font-mono text-mono-xs text-on-surface-variant">
                      Sort: {member.sortOrder}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md font-mono text-mono-xs ${
                      member.isActive
                        ? 'bg-success/10 text-success border border-success/40'
                        : 'bg-surface-container-high text-on-surface-variant border border-outline-variant'
                    }`}>
                      {member.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              ))}
              {leadership.length === 0 && (
                <div className="py-6 text-center text-on-surface-variant">
                  No leadership members configured. Add your first member below.
                </div>
              )}
            </div>

            {/* Add / Edit Leadership Form */}
            <div className="mt-gutter-lg">
              <div className="flex items-center justify-between mb-gutter-md">
                <h3 className="font-headline text-title-md text-on-surface">
                  {editingLeadershipId ? 'Edit Leadership Member' : 'Add Leadership Member'}
                </h3>
                {editingLeadershipId && (
                  <button
                    onClick={handleCancelLeadership}
                    className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs hover:bg-surface-container-low transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveLeadership();
                }}
                className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md"
              >
                <div className="space-y-2">
                  <label className="block font-label text-label-sm text-on-surface">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={leadershipForm.name}
                    onChange={(e) => setLeadershipForm({ ...leadershipForm, name: e.target.value })}
                    placeholder="e.g., Board of Directors & Managing Director"
                    className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block font-label text-label-sm text-on-surface">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={leadershipForm.title}
                    onChange={(e) => setLeadershipForm({ ...leadershipForm, title: e.target.value })}
                    placeholder="e.g., Director / CTO / VP Sales / CFO / Head Support / Head HR"
                    className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-2 space-y-2">
                  <label className="block font-label text-label-sm text-on-surface">
                    Category *
                  </label>
                  <select
                    value={leadershipForm.category}
                    onChange={(e) => setLeadershipForm({ ...leadershipForm, category: e.target.value })}
                    className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="board">Board of Directors</option>
                    <option value="executive">Executive Team</option>
                    <option value="management">Management</option>
                  </select>
                </div>
                <div className="md:col-span-2 lg:col-span-2 space-y-2">
                  <label className="block font-label text-label-sm text-on-surface">
                    Photo URL (optional)
                  </label>
                  <input
                    type="text"
                    value={leadershipForm.photoUrl}
                    onChange={(e) => setLeadershipForm({ ...leadershipForm, photoUrl: e.target.value })}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-2 space-y-2">
                  <label className="block font-label text-label-sm text-on-surface">
                    Video URL (optional)
                  </label>
                  <input
                    type="text"
                    value={leadershipForm.videoUrl}
                    onChange={(e) => setLeadershipForm({ ...leadershipForm, videoUrl: e.target.value })}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2 lg:col-span-2 space-y-2">
                  <label className="block font-label text-label-sm text-on-surface">
                    Message / Bio *
                  </label>
                  <textarea
                    rows={3}
                    value={leadershipForm.message}
                    onChange={(e) => setLeadershipForm({ ...leadershipForm, message: e.target.value })}
                    placeholder="Enter leadership message or bio..."
                    className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block font-label text-label-sm text-on-surface">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={leadershipForm.sortOrder}
                    onChange={(e) => setLeadershipForm({ ...leadershipForm, sortOrder: Number(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="space-y-2 flex items-end">
                  <label className="block font-label text-label-sm text-on-surface mb-2">
                    Active
                  </label>
                  <input
                    type="checkbox"
                    checked={leadershipForm.isActive}
                    onChange={(e) =>
                      setLeadershipForm({ ...leadershipForm, isActive: e.target.checked })
                    }
                    className="rounded border-outline-variant text-primary focus:ring-primary"
                  />
                </div>
                <div className="md:col-span-3 lg:col-span-3 flex items-end gap-2">
                  <button
                    type="submit"
                    disabled={leadershipSaving}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
                  >
                    {leadershipSaving ? 'Saving...' : editingLeadershipId ? 'Update Member' : 'Create Member'}
                  </button>
                </div>
              </form>
            </div>
          </section>

          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg">
            <h2 className="font-headline text-title-lg text-on-surface mb-gutter-md">
              System Information
            </h2>
            <div className="space-y-gutter-sm">
              <div className="flex justify-between border-b border-outline-variant/50 py-2">
                <span className="font-mono text-mono-sm text-on-surface-variant">Service</span>
                <span className="font-mono text-mono-sm text-on-surface">SAVIOR Auth Go</span>
              </div>
              <div className="flex justify-between border-b border-outline-variant/50 py-2">
                <span className="font-mono text-mono-sm text-on-surface-variant">API Version</span>
                <span className="font-mono text-mono-sm text-on-surface">3.0.0</span>
              </div>
              <div className="flex justify-between border-b border-outline-variant/50 py-2">
                <span className="font-mono text-mono-sm text-on-surface-variant">Auth Scheme</span>
                <span className="font-mono text-mono-sm text-on-surface">
                  JWT Bearer (HS256 + SQLite JTI)
                </span>
              </div>
              <div className="flex justify-between border-b border-outline-variant/50 py-2">
                <span className="font-mono text-mono-sm text-on-surface-variant">Logged In As</span>
                <span className="font-mono text-mono-sm text-on-surface">
                  {currentUser?.fullName} ({currentUser?.role})
                </span>
              </div>
            </div>
            <button
              onClick={() => logout()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-error text-on-error font-label text-label-md hover:bg-error/85 transition-colors"
            >
              Sign Out
            </button>
          </section>
          </>)}
        </div>
      </div>

      {/* AI Copilot Q&A Knowledge Base (Zero External Key Required) */}
      {section === 'copilot' && (
      <section
        id="copilot-qa-manager"
        className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg mt-gutter-lg space-y-gutter-lg"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
          <div>
            <span className="font-mono text-mono-sm text-primary">
              KEY-FREE LOCAL KNOWLEDGE ENGINE · SQLITE BACKED
            </span>
            <h2 className="font-headline text-title-lg text-on-surface mt-1">
              SAVIOR AI Copilot — Custom Q&amp;A Knowledge Base
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant max-w-3xl mt-1">
              Define exact Questions, Answers, and matching Keywords here. Whenever any visitor asks
              SAVIOR AI Copilot a question, answers are served directly from these active Q&amp;As with
              zero external AI license key or API token required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={qaModeFilter}
              onChange={(e) => setQaModeFilter(e.target.value)}
              aria-label="Filter Q&As by Copilot mode"
              className="rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all">All Modes</option>
              <option value="all-in-one">All-in-One</option>
              <option value="recommend">Hardware Fit</option>
              <option value="demo">Book Demo</option>
              <option value="amc">AMC Desk</option>
            </select>
            <input
              type="text"
              value={qaSearch}
              onChange={(e) => setQaSearch(e.target.value)}
              placeholder="Search questions or keywords..."
              className="rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none w-56"
            />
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

            <div className="md:col-span-2 space-y-1.5">
              <label className="block font-label text-label-sm text-on-surface">
                Sort Order
              </label>
              <input
                type="number"
                value={qaForm.sortOrder}
                onChange={(e) => setQaForm({ ...qaForm, sortOrder: Number(e.target.value) || 0 })}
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
        <div className="border border-outline-variant rounded-xl p-gutter-md bg-surface space-y-3">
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
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-inverse-surface text-inverse-on-surface font-label text-label-sm whitespace-nowrap hover:bg-primary hover:text-on-primary transition-colors disabled:opacity-50"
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
        </div>

        {/* Q&As List */}
        {copilotQaLoading ? (
          <div className="py-4 text-center font-mono text-mono-sm text-on-surface-variant">
            Loading AI Copilot Knowledge Base...
          </div>
        ) : (
          <div className="space-y-3">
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
                No Q&amp;As match your filter. Add a question above to teach SAVIOR AI Copilot.
              </div>
            )}
          </div>
        )}
      </section>
      )}

      {/* Master Data Management (Full Width) */}
      {section === 'master' && (
      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg mt-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
          <div>
            <span className="font-mono text-mono-sm text-tertiary">
              MASTER DATA — DROPDOWN DICTIONARY
            </span>
            <h2 className="font-headline text-title-lg text-on-surface">
              Assessment Master Data
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Admin-managed dictionary for industry, state, city, database, work type, reader type,
              and software. End users select only from these entries in the self-assessment form.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={masterFilter}
              onChange={(e) => setMasterFilter(e.target.value)}
              className="rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="">All Categories</option>
              {masterCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={masterFilter}
              onChange={(e) => setMasterFilter(e.target.value)}
              placeholder="Filter by label..."
              className="ml-2 rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface focus:border-primary focus:outline-none w-48"
            />
          </div>
        </div>

        {mastersLoading && (
          <div className="flex justify-center py-4">
            <span className="font-mono text-mono-sm text-on-surface-variant">Loading master data...</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant">
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Category</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Code</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Label</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Description</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Sort</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Active</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMasters.map((m) => (
                <tr
                  key={m.id}
                  className="border-b border-outline-variant/50 hover:bg-surface-container/50 transition-colors"
                >
                  <td className="py-3 font-mono text-mono-sm text-on-surface-variant">
                    {m.category}
                  </td>
                  <td className="py-3 font-mono text-mono-sm text-on-surface">{m.code}</td>
                  <td className="py-3 font-body text-body-md text-on-surface">{m.label}</td>
                  <td className="py-3 font-body text-body-sm text-on-surface-variant">
                    {m.description || '—'}
                  </td>
                  <td className="py-3 font-mono text-mono-sm text-on-surface-variant">
                    {m.sortOrder}
                  </td>
                  <td className="py-3">
                    <span
                      className={`px-2 py-1 rounded-md font-mono text-mono-xs ${
                        m.isActive
                          ? 'bg-success/10 text-success border border-success/40'
                          : 'bg-surface-container-high text-on-surface-variant border border-outline-variant'
                      }`}
                    >
                      {m.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleEditMaster(m)}
                        disabled={mastersSaving}
                        className="px-2 py-1 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs hover:bg-surface-container-low transition-colors disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteMaster(m.id)}
                        disabled={mastersSaving}
                        className="ml-1 px-2 py-1 rounded-md bg-error text-on-error font-mono text-mono-xs hover:bg-error/85 transition-colors disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredMasters.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-on-surface-variant">
                    No master entries found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Add / Edit Master Form */}
        <div className="mt-gutter-lg">
          <div className="flex items-center justify-between mb-gutter-md">
            <h3 className="font-headline text-title-md text-on-surface">
              {editingMaster ? 'Edit Master Entry' : 'Add Master Entry'}
            </h3>
            {editingMaster && (
              <button
                onClick={handleCancelMaster}
                className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono text-mono-xs hover:bg-surface-container-low transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSaveMaster();
            }}
            className="grid grid-cols-1 md:grid-cols-4 gap-gutter-md"
          >
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">
                Category
              </label>
              <input
                type="text"
                value={masterForm.category}
                onChange={(e) => setMasterForm({ ...masterForm, category: e.target.value })}
                placeholder="e.g. industry"
                className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">
                Code
              </label>
              <input
                type="text"
                value={masterForm.code}
                onChange={(e) => setMasterForm({ ...masterForm, code: e.target.value })}
                placeholder="e.g. automotive"
                className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">
                Label
              </label>
              <input
                type="text"
                value={masterForm.label}
                onChange={(e) => setMasterForm({ ...masterForm, label: e.target.value })}
                placeholder="e.g. Automotive & Manufacturing"
                className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">
                Description
              </label>
              <input
                type="text"
                value={masterForm.description}
                onChange={(e) => setMasterForm({ ...masterForm, description: e.target.value })}
                placeholder="Optional description"
                className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="space-y-2 md:col-span-2 lg:col-span-2">
              <label className="block font-label text-label-sm text-on-surface">
                Sort Order
              </label>
              <input
                type="number"
                value={masterForm.sortOrder}
                onChange={(e) => setMasterForm({ ...masterForm, sortOrder: Number(e.target.value) || 0 })}
                placeholder="0"
                className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
            <div className="space-y-2 md:col-span-2 lg:col-span-2 flex items-end">
              <label className="block font-label text-label-sm text-on-surface mb-2">
                Active
              </label>
              <input
                type="checkbox"
                checked={masterForm.isActive}
                onChange={(e) =>
                  setMasterForm({ ...masterForm, isActive: e.target.checked })
                }
                className="rounded border-outline-variant text-primary focus:ring-primary"
              />
            </div>
            <div className="md:col-span-4 lg:col-span-4 flex items-end gap-2">
              <button
                type="submit"
                disabled={mastersSaving}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
              >
                {mastersSaving ? 'Saving...' : editingMaster ? 'Update Entry' : 'Create Entry'}
              </button>
            </div>
          </form>
        </div>
      </section>
      )}
    </div>
  );
}
