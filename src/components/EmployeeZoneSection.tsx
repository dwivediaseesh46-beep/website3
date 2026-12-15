import { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ResilientImage } from './ResilientImage';
import { EnterpriseOperationsPanel } from './EnterpriseOperationsPanel';
import { IMAGES } from '../data/saviorData';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

export type EmployeeMediaKind = 'photo' | 'video' | 'other';

export interface EmployeeMediaItem {
  id: string;
  userId?: string | null;
  title: string;
  uploaderName: string;
  department: string;
  mediaType: EmployeeMediaKind;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  caption: string;
  mediaUrl: string;
  createdAt: string;
  isSeeded?: boolean;
}

interface EmployeeVacancyItem {
  id: string;
  userId: string | null;
  postedBy: string;
  title: string;
  department: string;
  locations: string;
  employmentType: string;
  experience: string;
  description: string;
  status: 'open' | 'closed';
  createdAt: string;
  closedAt: string | null;
}

type MediaFilter = 'all' | EmployeeMediaKind;

const DEPARTMENTS = [
  'Embedded R&D (Okhla HQ)',
  'Software & ZTA Engineering',
  'Manufacturing & QA',
  'Field AMC & Support Hub',
  'Sales, HR & Operations',
];

const SEEDED_EMPLOYEE_MEDIA: EmployeeMediaItem[] = [
  {
    id: 'seed-okhla-lab',
    title: 'Okhla Phase-2 Hardware Root Provisioning Bay',
    uploaderName: 'R. Sharma',
    department: 'Embedded R&D (Okhla HQ)',
    mediaType: 'photo',
    fileName: 'okhla-rd-facility.jpg',
    mimeType: 'image/jpeg',
    fileSizeBytes: 248320,
    caption:
      'In-house PCB assembly and mTLS key provisioning bay for FT2xx/FT3xx, 88xx/89xx, and Industrial MB/MX readers.',
    mediaUrl: IMAGES.historyBanner,
    createdAt: '2026-12-10T09:30:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-zta-network',
    title: 'Trusight BI & NIST 805 ZTA NOC Deployment',
    uploaderName: 'A. Verma',
    department: 'Software & ZTA Engineering',
    mediaType: 'photo',
    fileName: 'zta-telemetry-noc.jpg',
    mimeType: 'image/jpeg',
    fileSizeBytes: 312400,
    caption:
      'Zero-Trust live dashboard rollout monitoring 30,000+ IoT-enabled terminals over TLS 1.2/1.3 & PQC tunnels.',
    mediaUrl: IMAGES.heroTerminal,
    createdAt: '2026-12-11T14:15:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-handbook-other',
    title: 'ISO 9000 / ISO 27000 & NIST 805 Engineering SOP',
    uploaderName: 'Quality Assurance Desk',
    department: 'Manufacturing & QA',
    mediaType: 'other',
    fileName: 'STJ-ISO9000-27000-NIST805-SOP.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 1452000,
    caption:
      'Internal employee reference deck covering DPDP biometric hygiene, zero-outsourcing QA sign-offs, and plant safety.',
    mediaUrl: '',
    createdAt: '2026-12-12T11:00:00.000Z',
    isSeeded: true,
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectMediaType(mime: string, name: string): EmployeeMediaKind {
  const lowerMime = mime.toLowerCase();
  const lowerName = name.toLowerCase();
  if (
    lowerMime.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp|svg)$/.test(lowerName)
  ) {
    return 'photo';
  }
  if (
    lowerMime.startsWith('video/') ||
    /\.(mp4|webm|mov|m4v|avi|mkv)$/.test(lowerName)
  ) {
    return 'video';
  }
  return 'other';
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function EmployeeZoneSection() {
  const { authToken, currentUser, authStatus, login, registerEmployee, bootstrapAdmin, logout } =
    useSavior();

  const [items, setItems] = useState<EmployeeMediaItem[]>(SEEDED_EMPLOYEE_MEDIA);
  const [filter, setFilter] = useState<MediaFilter>('all');
  const [loading, setLoading] = useState(true);

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'bootstrap'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [authDepartment, setAuthDepartment] = useState(DEPARTMENTS[0]);
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);

  // Authenticated workbench tab ('media' | 'recruitment') & Recruitment Vacancies state
  const [workbenchTab, setWorkbenchTab] = useState<'media' | 'recruitment'>('media');
  const [vacancies, setVacancies] = useState<EmployeeVacancyItem[]>([]);
  const [vacanciesLoading, setVacanciesLoading] = useState(false);
  const [vacTitle, setVacTitle] = useState('');
  const [vacDept, setVacDept] = useState('EMBEDDED R&D');
  const [vacLocations, setVacLocations] = useState('New Delhi (Okhla Phase-2 HQ)');
  const [vacType, setVacType] = useState('Full-Time');
  const [vacExperience, setVacExperience] = useState('2–5 Years');
  const [vacDescription, setVacDescription] = useState('');
  const [vacSubmitting, setVacSubmitting] = useState(false);
  const [vacFeedback, setVacFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Rotational showcase state (displays uploaded photos/videos/media one after another)
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [rotationSeconds, setRotationSeconds] = useState<4 | 6 | 10>(4);
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [displayMode, setDisplayMode] = useState<'rotational' | 'grid'>('rotational');

  // Upload form state
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mediaTypeOverride, setMediaTypeOverride] = useState<EmployeeMediaKind>('photo');
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [lightboxItem, setLightboxItem] = useState<EmployeeMediaItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (authStatus && !authStatus.hasAdmin && !authStatus.envAdminConfigured) {
      setAuthMode('bootstrap');
    } else if (authMode === 'bootstrap' && authStatus?.hasAdmin) {
      setAuthMode('login');
    }
  }, [authStatus, authMode]);

  useEffect(() => {
    if (currentUser?.department) {
      setDepartment(currentUser.department);
    }
  }, [currentUser]);

  const isStaff =
    Boolean(currentUser) && currentUser?.profileType === 'staff' && currentUser?.role !== 'visitor';
  const isPrivilegedAdmin =
    currentUser?.role === 'admin' || currentUser?.role === 'tenantadmin';

  useEffect(() => {
    let active = true;
    fetch('/api/v3/employee-zone', { headers: createFapiHeaders() })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { items?: EmployeeMediaItem[] };
      })
      .then((data) => {
        if (!active || !data?.items) return;
        setItems([...data.items, ...SEEDED_EMPLOYEE_MEDIA]);
      })
      .catch(() => {
        // Keep seeded starter items when offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authToken || !isStaff) {
      setVacancies([]);
      return;
    }
    let active = true;
    setVacanciesLoading(true);
    fetch('/api/v3/vacancies?scope=all', {
      headers: createFapiHeaders(authToken),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { vacancies?: EmployeeVacancyItem[] };
      })
      .then((data) => {
        if (active && data?.vacancies) {
          setVacancies(data.vacancies);
        }
      })
      .catch(() => {
        // Ignore fetch errors
      })
      .finally(() => {
        if (active) setVacanciesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authToken, isStaff]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.mediaType === filter);
  }, [items, filter]);

  // Keep activeIndex in bounds whenever filter or items change
  useEffect(() => {
    setActiveIndex(0);
  }, [filter]);

  useEffect(() => {
    if (filteredItems.length === 0) {
      setActiveIndex(0);
    } else if (activeIndex >= filteredItems.length) {
      setActiveIndex(0);
    }
  }, [filteredItems.length, activeIndex]);

  const currentItem = filteredItems[activeIndex] ?? null;

  const goToNext = () => {
    if (filteredItems.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % filteredItems.length);
  };

  const goToPrev = () => {
    if (filteredItems.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
  };

  // Rotational auto-advance one after another
  useEffect(() => {
    if (
      displayMode !== 'rotational' ||
      !autoRotate ||
      isPausedByHover ||
      lightboxItem !== null ||
      filteredItems.length <= 1 ||
      !currentItem
    ) {
      return;
    }

    // Videos advance automatically onEnded (with a generous safety fallback if playback doesn't start)
    const delayMs =
      currentItem.mediaType === 'video' && currentItem.mediaUrl
        ? Math.max(rotationSeconds * 1000, 12000)
        : rotationSeconds * 1000;

    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    displayMode,
    autoRotate,
    isPausedByHover,
    lightboxItem,
    filteredItems.length,
    activeIndex,
    rotationSeconds,
    currentItem,
  ]);

  const counts = useMemo(
    () => ({
      all: items.length,
      photo: items.filter((i) => i.mediaType === 'photo').length,
      video: items.filter((i) => i.mediaType === 'video').length,
      other: items.filter((i) => i.mediaType === 'other').length,
    }),
    [items]
  );

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    const detected = detectMediaType(file.type, file.name);
    setSelectedFile(file);
    setMediaTypeOverride(detected);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '));
    }
    setPreviewUrl(URL.createObjectURL(file));
    setUploadStatus(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthFeedback(null);

    let result: { ok: boolean; error?: string };
    if (authMode === 'bootstrap') {
      result = await bootstrapAdmin({
        email: authEmail,
        fullName: authFullName,
        department: authDepartment,
        password: authPassword,
      });
    } else if (authMode === 'register') {
      result = await registerEmployee({
        email: authEmail,
        fullName: authFullName,
        department: authDepartment,
        password: authPassword,
      });
    } else {
      result = await login(authEmail, authPassword);
    }

    setAuthLoading(false);
    if (!result.ok) {
      setAuthFeedback(result.error || 'Authentication failed.');
      return;
    }

    setAuthPassword('');
    setAuthFeedback(null);
  };

  const handleVacancySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !currentUser) {
      setVacFeedback({ kind: 'err', text: 'Please sign in first to post a recruitment vacancy.' });
      return;
    }
    setVacSubmitting(true);
    setVacFeedback(null);
    try {
      const res = await fetch('/api/v3/vacancies', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          title: vacTitle.trim(),
          department: vacDept,
          locations: vacLocations.trim(),
          employmentType: vacType,
          experience: vacExperience.trim(),
          description: vacDescription.trim(),
        }),
      });
      const data = (await res.json()) as { vacancy?: EmployeeVacancyItem; error?: string };
      if (!res.ok || !data.vacancy) {
        setVacFeedback({
          kind: 'err',
          text: data.error || 'Could not publish recruitment vacancy.',
        });
        return;
      }
      setVacancies((prev) => [data.vacancy!, ...prev]);
      setVacTitle('');
      setVacDescription('');
      setVacFeedback({
        kind: 'ok',
        text: `Published "${data.vacancy.title}" (UUID ${data.vacancy.id}). Now live in the Careers / Recruitment section.`,
      });
    } catch {
      setVacFeedback({ kind: 'err', text: 'Network error posting vacancy.' });
    } finally {
      setVacSubmitting(false);
    }
  };

  const handleToggleVacancyStatus = async (vacancy: EmployeeVacancyItem) => {
    if (!authToken) return;
    const nextStatus = vacancy.status === 'open' ? 'closed' : 'open';
    try {
      const res = await fetch(`/api/v3/vacancies/${encodeURIComponent(vacancy.id)}/status`, {
        method: 'PATCH',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { vacancy?: EmployeeVacancyItem; error?: string };
      if (res.ok && data.vacancy) {
        setVacancies((prev) =>
          prev.map((item) => (item.id === vacancy.id ? data.vacancy! : item))
        );
        setVacFeedback({
          kind: 'ok',
          text:
            nextStatus === 'closed'
              ? `Closed "${vacancy.title}". Removed from active Careers openings.`
              : `Reopened "${vacancy.title}". Visible again on the Careers page.`,
        });
      } else {
        setVacFeedback({
          kind: 'err',
          text: data.error || 'Unable to update vacancy status.',
        });
      }
    } catch {
      setVacFeedback({ kind: 'err', text: 'Network error updating vacancy status.' });
    }
  };

  const handleDeleteVacancy = async (id: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/v3/vacancies/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: createFapiHeaders(authToken),
      });
      if (res.ok) {
        setVacancies((prev) => prev.filter((item) => item.id !== id));
      } else {
        const data = (await res.json()) as { error?: string };
        setVacFeedback({
          kind: 'err',
          text: data.error || 'Only the vacancy creator or Admin can delete this posting.',
        });
      }
    } catch {
      setVacFeedback({ kind: 'err', text: 'Network error deleting vacancy.' });
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !currentUser) {
      setUploadStatus({
        kind: 'err',
        text: 'Please sign in with your STJ staff account before uploading media.',
      });
      return;
    }
    if (!selectedFile) {
      setUploadStatus({
        kind: 'err',
        text: 'Please choose a photo, video, or other media file to upload.',
      });
      return;
    }

    setUploading(true);
    setUploadStatus(null);

    try {
      const canInlineToServer = selectedFile.size <= 16 * 1024 * 1024;
      const inlineDataUrl = canInlineToServer ? await readFileAsDataUrl(selectedFile) : '';
      const fallbackObjectUrl = previewUrl || URL.createObjectURL(selectedFile);

      const payload = {
        title: title.trim() || selectedFile.name,
        department,
        mediaType: mediaTypeOverride,
        fileName: selectedFile.name,
        mimeType: selectedFile.type || 'application/octet-stream',
        fileSizeBytes: selectedFile.size,
        caption: caption.trim() || 'Shared via SAVIOR Employee Zone portal.',
        mediaUrl: inlineDataUrl,
      };

      const res = await fetch('/api/v3/employee-zone', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { item?: EmployeeMediaItem; error?: string };
      if (!res.ok || !data.item) {
        setUploadStatus({
          kind: 'err',
          text: data.error || 'Upload was rejected by the server. Please verify your session.',
        });
        return;
      }

      const savedItem: EmployeeMediaItem = {
        ...data.item,
        mediaUrl: data.item.mediaUrl || fallbackObjectUrl,
      };

      setItems((prev) => [savedItem, ...prev]);
      if (filter !== 'all' && filter !== savedItem.mediaType) {
        setFilter('all');
      }
      setActiveIndex(0);
      setDisplayMode('rotational');
      setTitle('');
      setCaption('');
      setSelectedFile(null);
      setPreviewUrl('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setUploadStatus({
        kind: 'ok',
        text: `Saved "${savedItem.title}" to SQLite database · Now live in rotational showcase.`,
      });
    } catch {
      setUploadStatus({
        kind: 'err',
        text: 'Upload could not be completed. Please try a smaller file or check connection.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/v3/employee-zone/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: createFapiHeaders(authToken),
      });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.id !== id));
      } else {
        const data = (await res.json()) as { error?: string };
        setUploadStatus({
          kind: 'err',
          text: data.error || 'Only the original uploader or an Admin can remove this media.',
        });
      }
    } catch {
      // Ignore network errors
    }
  };

  return (
    <section
      id="employee-zone"
      className="bg-surface-container-low border-t border-outline-variant py-section"
    >
      <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-xl">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-mono text-mono-sm text-primary">
              EMPLOYEE ZONE · FAPI 3.0 ENTERPRISE WORKSPACE
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              STJ Employee, HR &amp; Field Showcase Portal
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Upload rotating field photos and videos, manage Careers vacancies, confirm shortlisted
              interviews, review candidate interview calendars, and approve Visit Zone passes.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                to="/visitor-pass"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Visit Zone (Register / Visitor Login) →
              </Link>
              <Link
                to="/recruitment-portal"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Candidate Portal (Docs &amp; Calendar) →
              </Link>
              <Link
                to="/careers"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Public Careers &amp; Openings →
              </Link>
            </div>
          </div>

          {/* Media Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter employee media by type"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant self-start md:self-auto"
          >
            {(
              [
                { id: 'all' as const, label: `All (${counts.all})` },
                { id: 'photo' as const, label: `Photos (${counts.photo})` },
                { id: 'video' as const, label: `Videos (${counts.video})` },
                { id: 'other' as const, label: `Other Media (${counts.other})` },
              ]
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Upload + Rotational Media Display Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left Column: Local Employee Login & Media Upload Workbench */}
          <div className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            {!currentUser ? (
              <>
                <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
                  <div className="flex flex-col">
                    <span className="font-mono text-mono-sm text-primary">
                      LOCAL SQLITE AUTHENTICATION
                    </span>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      {authMode === 'bootstrap'
                        ? 'First-Run Admin Setup'
                        : authMode === 'register'
                          ? 'Create Employee Account'
                          : 'Employee & Admin Sign In'}
                    </h3>
                  </div>
                  <span
                    className="material-symbols-outlined text-primary text-headline-sm"
                    aria-hidden="true"
                  >
                    verified_user
                  </span>
                </div>

                {authStatus && !authStatus.hasAdmin && !authStatus.envAdminConfigured && (
                  <div className="p-3 rounded-md border border-primary bg-secondary-container text-on-secondary-container font-body text-body-md">
                    No admin account exists in SQLite yet. Claim the initial Admin login below to
                    manage Employee Zone uploads and view persisted CRM enquiries.
                  </div>
                )}

                <div
                  role="tablist"
                  aria-label="Employee login modes"
                  className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant"
                >
                  {authStatus && !authStatus.hasAdmin && !authStatus.envAdminConfigured ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('bootstrap');
                        setAuthFeedback(null);
                      }}
                      className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors ${
                        authMode === 'bootstrap'
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Claim Admin
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthFeedback(null);
                      }}
                      className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors ${
                        authMode === 'login'
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Sign In
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthFeedback(null);
                    }}
                    className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors ${
                      authMode === 'register'
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Register Employee
                  </button>
                </div>

                {authFeedback && (
                  <div
                    role="alert"
                    className="p-3 rounded-md border border-error bg-error-container text-on-error-container font-body text-body-md"
                  >
                    {authFeedback}
                  </div>
                )}

                <form onSubmit={handleAuthSubmit} className="flex flex-col gap-gutter-sm">
                  {(authMode === 'register' || authMode === 'bootstrap') && (
                    <>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Full Name *
                        </span>
                        <input
                          required
                          type="text"
                          value={authFullName}
                          onChange={(e) => setAuthFullName(e.target.value)}
                          placeholder="e.g., Neha Gupta"
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Department
                        </span>
                        <select
                          value={authDepartment}
                          onChange={(e) => setAuthDepartment(e.target.value)}
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        >
                          {DEPARTMENTS.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      {authMode === 'login' ? 'Username or Work Email *' : 'Work Email *'}
                    </span>
                    <input
                      required
                      type={authMode === 'login' ? 'text' : 'email'}
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder={
                        authMode === 'login'
                          ? 'username or name@saviorstj.com'
                          : 'name@saviorstj.com'
                      }
                      className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      Password * (min 8 chars)
                    </span>
                    <input
                      required
                      type="password"
                      minLength={8}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="mt-1 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      login
                    </span>
                    <span>
                      {authLoading
                        ? 'Authenticating...'
                        : authMode === 'bootstrap'
                          ? 'Create TenantAdmin & Sign In'
                          : authMode === 'register'
                            ? 'Create Staff Viewer Account'
                            : 'Sign In (JWT Bearer)'}
                    </span>
                  </button>
                </form>

                <p className="font-mono text-mono-sm text-on-surface-variant border-t border-outline-variant pt-gutter-sm">
                  JWT Bearer + SQLite scrypt auth across 4 roles (TenantAdmin, Admin, Viewer,
                  Visitor). Shortlisted candidates and approved visitors also sign in cleanly via
                  Candidate Portal or Visit Zone.
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 bg-secondary-container/60 border border-primary/30 rounded-lg px-3.5 py-2.5">
                  <div className="min-w-0 flex flex-col">
                    <span className="font-mono text-mono-sm text-primary uppercase tabular-nums">
                      ROLE: {currentUser.role} · PROFILE: {currentUser.profileType}
                    </span>
                    <span className="font-label text-label-md text-on-surface truncate">
                      {currentUser.fullName} ({currentUser.username})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="px-3 py-1.5 rounded-md border border-outline-variant bg-surface-container-lowest hover:border-error hover:text-error font-label text-label-sm text-on-surface shrink-0 transition-colors"
                  >
                    Sign Out
                  </button>
                </div>

                {!isStaff ? (
                  <div className="p-gutter-md rounded-lg border border-primary bg-surface-container-low flex flex-col gap-3">
                    <span className="font-mono text-mono-sm text-primary uppercase">
                      {currentUser.profileType === 'recruitment'
                        ? 'RECRUITMENT CANDIDATE PROFILE'
                        : 'VISITOR GATE PASS PROFILE'}
                    </span>
                    <h3 className="font-headline text-title-md text-on-surface">
                      {currentUser.profileType === 'recruitment'
                        ? 'Open Your Candidate Dossier & Interview Calendar'
                        : 'Open Visit Zone to Complete Your Visitor Pass'}
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {currentUser.profileType === 'recruitment'
                        ? 'Upload your educational certificates, marksheets, and select your interview date and time slot.'
                        : 'Upload your visitor photograph and confirm your visit hours, purpose, and target department.'}
                    </p>
                    <Link
                      to={
                        currentUser.profileType === 'recruitment'
                          ? '/recruitment-portal'
                          : '/visitor-pass'
                      }
                      className="inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                    >
                      {currentUser.profileType === 'recruitment'
                        ? 'Go to Recruitment Candidate Portal →'
                        : 'Go to Visit Zone Portal →'}
                    </Link>
                  </div>
                ) : (
                  <>
                {/* Employee Workbench Switcher: Media Upload vs Recruitment Vacancies */}
                <div
                  role="tablist"
                  aria-label="Employee Zone Workbench Actions"
                  className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={workbenchTab === 'media'}
                    onClick={() => setWorkbenchTab('media')}
                    className={`px-3 py-2 rounded-md font-label text-label-sm transition-colors ${
                      workbenchTab === 'media'
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Media Upload
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={workbenchTab === 'recruitment'}
                    onClick={() => setWorkbenchTab('recruitment')}
                    className={`px-3 py-2 rounded-md font-label text-label-sm transition-colors ${
                      workbenchTab === 'recruitment'
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Recruitment Vacancies
                  </button>
                </div>

                {workbenchTab === 'media' ? (
                  <>
                    <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-mono text-mono-sm text-primary">
                          SQLITE MEDIA UPLOAD
                        </span>
                        <h3 className="font-headline text-title-lg text-on-surface">
                          Upload Photo, Video or Other Media
                        </h3>
                      </div>
                      <span
                        className="material-symbols-outlined text-primary text-headline-sm"
                        aria-hidden="true"
                      >
                        cloud_upload
                      </span>
                    </div>

                {uploadStatus && (
                  <div
                    role="status"
                    className={`p-3 rounded-md border font-body text-body-md ${
                      uploadStatus.kind === 'ok'
                        ? 'bg-secondary-container text-on-secondary-container border-primary'
                        : 'bg-error-container text-on-error-container border-error'
                    }`}
                  >
                    {uploadStatus.text}
                  </div>
                )}

                <form onSubmit={handleUploadSubmit} className="flex flex-col gap-gutter-md">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <div className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface">
                        Verified Employee
                      </span>
                      <div className="w-full rounded-md border border-outline-variant bg-surface-container px-3 py-2 font-body text-body-md text-on-surface truncate">
                        {currentUser.fullName}
                      </div>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface">Department</span>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                      >
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface">
                        Media Title *
                      </span>
                      <input
                        required
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g., Pune Plant Gate Rollout"
                        className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-on-surface">
                        Media Category
                      </span>
                      <select
                        value={mediaTypeOverride}
                        onChange={(e) => setMediaTypeOverride(e.target.value as EmployeeMediaKind)}
                        className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                      >
                        <option value="photo">Photo (JPG, PNG, WebP)</option>
                        <option value="video">Video (MP4, WebM, MOV)</option>
                        <option value="other">Other Media (PDF, PPT, Audio, ZIP)</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Select File (Photos, Videos, Audio, PDF, Docs) *
                    </span>
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const dropped = e.dataTransfer.files?.[0] ?? null;
                        handleFilePick(dropped);
                      }}
                      className="rounded-lg border border-dashed border-outline bg-surface-container-low p-gutter-md flex flex-col items-center justify-center text-center gap-2 hover:border-primary transition-colors"
                    >
                      <input
                        ref={fileInputRef}
                        id="employee-zone-file"
                        type="file"
                        accept="image/*,video/*,audio/*,.pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
                        onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                        className="sr-only"
                      />
                      <label
                        htmlFor="employee-zone-file"
                        className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors"
                      >
                        <span
                          className="material-symbols-outlined text-title-md"
                          aria-hidden="true"
                        >
                          attach_file
                        </span>
                        <span>{selectedFile ? 'Change File' : 'Browse or Drop Media File'}</span>
                      </label>

                      {selectedFile ? (
                        <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                          {selectedFile.name} · {formatBytes(selectedFile.size)}
                        </span>
                      ) : (
                        <span className="font-body text-label-sm text-on-surface-variant">
                          Supports Photos, Videos, Audio Clips, Presentations &amp; PDFs
                        </span>
                      )}
                    </div>
                  </div>

                  {previewUrl && mediaTypeOverride === 'photo' && (
                    <img
                      src={previewUrl}
                      alt="Selected employee upload preview"
                      className="w-full h-40 object-cover rounded-md border border-outline-variant"
                    />
                  )}

                  {previewUrl && mediaTypeOverride === 'video' && (
                    <video
                      src={previewUrl}
                      controls
                      playsInline
                      className="w-full h-44 rounded-md border border-outline-variant bg-black"
                    />
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">
                      Description / Site Notes
                    </span>
                    <textarea
                      rows={2}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Share context about the installation, team celebration, or training clip..."
                      className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={uploading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      publish
                    </span>
                    <span>{uploading ? 'Saving to SQLite...' : 'Upload to Employee Zone'}</span>
                  </button>
                </form>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-mono text-mono-sm text-primary">
                          CAREERS SYNC · SQLITE VACANCIES
                        </span>
                        <h3 className="font-headline text-title-lg text-on-surface">
                          Post Recruitment Vacancy
                        </h3>
                      </div>
                      <span
                        className="material-symbols-outlined text-primary text-headline-sm"
                        aria-hidden="true"
                      >
                        work
                      </span>
                    </div>

                    {vacFeedback && (
                      <div
                        role="status"
                        className={`p-3 rounded-md border font-body text-body-md ${
                          vacFeedback.kind === 'ok'
                            ? 'bg-secondary-container text-on-secondary-container border-primary'
                            : 'bg-error-container text-on-error-container border-error'
                        }`}
                      >
                        {vacFeedback.text}
                      </div>
                    )}

                    <form onSubmit={handleVacancySubmit} className="flex flex-col gap-gutter-sm">
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Vacancy Role Title *
                        </span>
                        <input
                          required
                          type="text"
                          value={vacTitle}
                          onChange={(e) => setVacTitle(e.target.value)}
                          placeholder="e.g., Embedded Security & ZTA Engineer"
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-on-surface">
                            Department
                          </span>
                          <select
                            value={vacDept}
                            onChange={(e) => setVacDept(e.target.value)}
                            className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                          >
                            <option value="EMBEDDED R&D">EMBEDDED R&amp;D</option>
                            <option value="SOFTWARE & ZTA">SOFTWARE &amp; ZTA</option>
                            <option value="SALES ENGINEERING">SALES ENGINEERING</option>
                            <option value="FIELD OPERATIONS">FIELD OPERATIONS</option>
                            <option value="MANUFACTURING & QA">MANUFACTURING &amp; QA</option>
                            <option value="HR & OPERATIONS">HR &amp; OPERATIONS</option>
                          </select>
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-on-surface">
                            Employment Type
                          </span>
                          <select
                            value={vacType}
                            onChange={(e) => setVacType(e.target.value)}
                            className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                          >
                            <option value="Full-Time">Full-Time</option>
                            <option value="Contract">Contract</option>
                            <option value="Internship">Internship</option>
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-on-surface">
                            Locations *
                          </span>
                          <input
                            required
                            type="text"
                            value={vacLocations}
                            onChange={(e) => setVacLocations(e.target.value)}
                            placeholder="New Delhi • Pune • Chennai"
                            className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-on-surface">
                            Experience
                          </span>
                          <input
                            type="text"
                            value={vacExperience}
                            onChange={(e) => setVacExperience(e.target.value)}
                            placeholder="e.g., 2–5 Years"
                            className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </label>
                      </div>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Key Skills &amp; Job Description *
                        </span>
                        <textarea
                          required
                          rows={3}
                          value={vacDescription}
                          onChange={(e) => setVacDescription(e.target.value)}
                          placeholder="Outline technical stack, qualifications, and responsibilities..."
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={vacSubmitting}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          post_add
                        </span>
                        <span>
                          {vacSubmitting ? 'Publishing Vacancy...' : 'Publish Vacancy to Careers'}
                        </span>
                      </button>
                    </form>
                  </>
                )}
                  </>
                )}
              </>
            )}
          </div>

          {/* Right Column: Rotational Media Display (One After Another) */}
          <div className="lg:col-span-7 flex flex-col gap-gutter-md">
            {/* Showcase Controls Bar */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 font-mono text-mono-sm tabular-nums">
                <span className="text-primary">
                  {filteredItems.length > 0
                    ? `ROTATION ${String(activeIndex + 1).padStart(2, '0')} / ${String(
                        filteredItems.length
                      ).padStart(2, '0')}`
                    : 'ROTATION 00 / 00'}
                </span>
                <span aria-hidden="true" className="text-on-surface-variant">
                  ·
                </span>
                <span className="text-on-surface-variant">
                  {displayMode === 'rotational'
                    ? autoRotate
                      ? isPausedByHover
                        ? 'PAUSED ON HOVER'
                        : `AUTO-ROTATING (${rotationSeconds}s)`
                      : 'MANUAL STEP'
                    : 'ALL ITEMS GRID'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {displayMode === 'rotational' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setAutoRotate((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-outline-variant bg-surface-container-low hover:border-primary font-label text-label-sm text-on-surface transition-colors"
                    >
                      <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                        {autoRotate ? 'pause_circle' : 'play_circle'}
                      </span>
                      <span>{autoRotate ? 'Pause Rotation' : 'Resume Rotation'}</span>
                    </button>

                    <select
                      aria-label="Rotation speed"
                      value={rotationSeconds}
                      onChange={(e) => setRotationSeconds(Number(e.target.value) as 4 | 6 | 10)}
                      className="rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-1.5 font-mono text-mono-sm text-on-surface focus:border-primary focus:outline-none"
                    >
                      <option value={4}>4s / item</option>
                      <option value={6}>6s / item</option>
                      <option value={10}>10s / item</option>
                    </select>
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setDisplayMode((m) => (m === 'rotational' ? 'grid' : 'rotational'))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-outline-variant bg-surface-container-low hover:border-primary font-label text-label-sm text-on-surface transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                    {displayMode === 'rotational' ? 'grid_view' : 'view_carousel'}
                  </span>
                  <span>{displayMode === 'rotational' ? 'Grid View' : 'Rotational View'}</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
                Loading Employee Zone rotational showcase...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-headline-md text-on-surface-variant" aria-hidden="true">
                  perm_media
                </span>
                <p className="font-body text-body-md text-on-surface-variant">
                  No media items in this category yet. Use the upload form to add photos, videos, or
                  other media.
                </p>
              </div>
            ) : displayMode === 'rotational' && currentItem ? (
              <div
                onMouseEnter={() => setIsPausedByHover(true)}
                onMouseLeave={() => setIsPausedByHover(false)}
                className="flex flex-col gap-gutter-md"
              >
                {/* Active Rotational Stage */}
                <article
                  key={currentItem.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="relative bg-inverse-surface">
                    {currentItem.mediaType === 'photo' && currentItem.mediaUrl ? (
                      <button
                        type="button"
                        onClick={() => setLightboxItem(currentItem)}
                        className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                        aria-label={`Open full preview of ${currentItem.title}`}
                      >
                        <ResilientImage
                          src={currentItem.mediaUrl}
                          alt={currentItem.title}
                          fallbackTitle={currentItem.title}
                          className="w-full h-72 sm:h-96 object-cover"
                        />
                      </button>
                    ) : currentItem.mediaType === 'video' && currentItem.mediaUrl ? (
                      <video
                        key={currentItem.id}
                        src={currentItem.mediaUrl}
                        controls
                        autoPlay
                        muted
                        playsInline
                        onEnded={() => {
                          if (autoRotate && filteredItems.length > 1) {
                            goToNext();
                          }
                        }}
                        className="w-full h-72 sm:h-96 bg-black object-contain"
                      />
                    ) : (
                      <div className="w-full h-72 sm:h-96 bg-surface-container-high p-gutter-xl flex flex-col items-center justify-center text-center gap-3">
                        <span className="material-symbols-outlined text-display-md text-primary" aria-hidden="true">
                          {currentItem.mimeType.startsWith('audio/') ? 'audio_file' : 'description'}
                        </span>
                        <span className="font-headline text-title-lg text-on-surface">
                          {currentItem.fileName}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {currentItem.mimeType} · {formatBytes(currentItem.fileSizeBytes)}
                        </span>
                        {currentItem.mimeType.startsWith('audio/') && currentItem.mediaUrl && (
                          <audio
                            src={currentItem.mediaUrl}
                            controls
                            onEnded={() => {
                              if (autoRotate && filteredItems.length > 1) {
                                goToNext();
                              }
                            }}
                            className="w-full max-w-md mt-2"
                          />
                        )}
                      </div>
                    )}

                    {/* Previous / Next Rotational Controls */}
                    {filteredItems.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={goToPrev}
                          aria-label="Previous media item"
                          className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 transition-colors"
                        >
                          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                            chevron_left
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={goToNext}
                          aria-label="Next media item"
                          className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 transition-colors"
                        >
                          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                            chevron_right
                          </span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* Active Item Details */}
                  <div className="p-gutter-lg flex flex-col gap-gutter-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        <span className="text-primary uppercase">{currentItem.mediaType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytes(currentItem.fileSizeBytes)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(currentItem.createdAt).toLocaleDateString()}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        {currentItem.mediaType === 'photo' && currentItem.mediaUrl && (
                          <button
                            type="button"
                            onClick={() => setLightboxItem(currentItem)}
                            className="font-label text-label-sm text-primary hover:underline"
                          >
                            Expand Photo
                          </button>
                        )}
                        {currentItem.mediaUrl && (
                          <a
                            href={currentItem.mediaUrl}
                            download={currentItem.fileName}
                            className="font-label text-label-sm text-primary hover:underline"
                          >
                            Download
                          </a>
                        )}
                        {!currentItem.isSeeded &&
                          currentUser &&
                          (isPrivilegedAdmin ||
                            currentItem.userId === currentUser.id) && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteItem(currentItem.id)}
                              className="font-label text-label-sm text-error hover:underline"
                            >
                              Remove
                            </button>
                          )}
                      </div>
                    </div>

                    <h4 className="font-headline text-title-lg text-on-surface text-balance">
                      {currentItem.title}
                    </h4>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {currentItem.caption}
                    </p>
                    <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2 font-label text-label-sm text-on-surface-variant">
                      <span>
                        Uploaded by {currentItem.uploaderName} · {currentItem.department}
                      </span>
                      <span className="font-mono text-mono-sm text-primary">
                        {filteredItems.length > 1
                          ? `Next: ${filteredItems[(activeIndex + 1) % filteredItems.length].title}`
                          : 'Single Item'}
                      </span>
                    </div>
                  </div>
                </article>

                {/* Ordered Rotational Queue Strip (Click any item to jump) */}
                {filteredItems.length > 1 && (
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-2">
                    <div className="flex items-center justify-between font-mono text-mono-sm text-on-surface-variant">
                      <span>ROTATIONAL QUEUE (ONE AFTER ANOTHER)</span>
                      <span className="tabular-nums">{filteredItems.length} ITEMS IN LOOP</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {filteredItems.map((item, idx) => {
                        const isActive = idx === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveIndex(idx)}
                            className={`text-left rounded-lg border p-2.5 flex items-center gap-2.5 transition-colors ${
                              isActive
                                ? 'border-primary bg-secondary-container/40'
                                : 'border-outline-variant bg-surface-container-low hover:border-primary/60'
                            }`}
                          >
                            <span className="font-mono text-mono-sm text-primary tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <div className="min-w-0 flex flex-col">
                              <span className="font-label text-label-md text-on-surface truncate">
                                {item.title}
                              </span>
                              <span className="font-mono text-mono-sm text-on-surface-variant uppercase truncate">
                                {item.mediaType} · {item.uploaderName}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Optional All-Items Grid View */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
                {filteredItems.map((item, idx) => (
                  <article
                    key={item.id}
                    className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-sm"
                  >
                    <div className="flex flex-col gap-gutter-sm">
                      {item.mediaType === 'photo' && item.mediaUrl ? (
                        <button
                          type="button"
                          onClick={() => setLightboxItem(item)}
                          className="block w-full overflow-hidden rounded-lg border border-outline-variant text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                          aria-label={`Preview ${item.title}`}
                        >
                          <ResilientImage
                            src={item.mediaUrl}
                            alt={item.title}
                            fallbackTitle={item.title}
                            className="w-full aspect-[4/3] object-cover hover:scale-[1.02] transition-transform"
                          />
                        </button>
                      ) : item.mediaType === 'video' && item.mediaUrl ? (
                        <video
                          src={item.mediaUrl}
                          controls
                          playsInline
                          className="w-full aspect-[4/3] rounded-lg border border-outline-variant bg-black"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md flex flex-col items-center justify-center text-center gap-2">
                          <span className="material-symbols-outlined text-display-md text-primary" aria-hidden="true">
                            {item.mimeType.startsWith('audio/') ? 'audio_file' : 'description'}
                          </span>
                          <span className="font-mono text-mono-sm text-on-surface truncate max-w-full">
                            {item.fileName}
                          </span>
                          {item.mimeType.startsWith('audio/') && item.mediaUrl && (
                            <audio src={item.mediaUrl} controls className="w-full mt-1" />
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        <span className="text-primary uppercase">
                          #{String(idx + 1).padStart(2, '0')} · {item.mediaType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytes(item.fileSizeBytes)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                      </div>

                      <h4 className="font-headline text-title-md text-on-surface text-balance">
                        {item.title}
                      </h4>
                      <p className="font-body text-body-md text-on-surface-variant">{item.caption}</p>
                    </div>

                    <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-on-surface-variant truncate">
                        {item.uploaderName} · {item.department}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveIndex(idx);
                            setDisplayMode('rotational');
                          }}
                          className="font-label text-label-sm text-primary hover:underline"
                        >
                          Spotlight
                        </button>
                        {item.mediaUrl && (
                          <a
                            href={item.mediaUrl}
                            download={item.fileName}
                            className="font-label text-label-sm text-primary hover:underline"
                          >
                            Download
                          </a>
                        )}
                        {!item.isSeeded &&
                          currentUser &&
                          (isPrivilegedAdmin || item.userId === currentUser.id) && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteItem(item.id)}
                              className="font-label text-label-sm text-error hover:underline"
                            >
                              Remove
                            </button>
                          )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Enterprise HR, Calendar, Visit Zone Gate & 4-Role Governance Console */}
        <EnterpriseOperationsPanel />

        {/* Recruitment Vacancies Board (Employee Zone Control -> Synced with Careers Page) */}
        {currentUser && isStaff && (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-primary">
                  RECRUITMENT VACANCY CONTROL · LIVE CAREERS SYNC
                </span>
                <h3 className="font-headline text-title-lg text-on-surface">
                  Open &amp; Closed Recruitment Postings
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {vacanciesLoading
                    ? 'LOADING...'
                    : `${vacancies.filter((v) => v.status === 'open').length} OPEN · ${
                        vacancies.filter((v) => v.status === 'closed').length
                      } CLOSED`}
                </span>
                <button
                  type="button"
                  onClick={() => setWorkbenchTab('recruitment')}
                  className="px-3 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-sm hover:bg-primary hover:text-on-primary transition-colors"
                >
                  + Post New Vacancy
                </button>
                <Link
                  to="/careers"
                  className="font-label text-label-sm text-primary hover:underline"
                >
                  View Live on Careers Page →
                </Link>
              </div>
            </div>

            {vacFeedback && workbenchTab !== 'recruitment' && (
              <div
                role="status"
                className={`p-3 rounded-md border font-body text-body-md ${
                  vacFeedback.kind === 'ok'
                    ? 'bg-secondary-container text-on-secondary-container border-primary'
                    : 'bg-error-container text-on-error-container border-error'
                }`}
              >
                {vacFeedback.text}
              </div>
            )}

            {vacancies.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                No recruitment vacancies found in SQLite. Use the &ldquo;Post New Vacancy&rdquo;
                tab above to publish openings directly to the Careers section.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
                {vacancies.map((vac) => {
                  const isOpen = vac.status === 'open';
                  return (
                    <article
                      key={vac.id}
                      className={`h-full rounded-lg border p-gutter-md flex flex-col justify-between gap-gutter-sm ${
                        isOpen
                          ? 'bg-surface-container-low border-outline-variant'
                          : 'bg-surface-container border-outline-variant opacity-80'
                      }`}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-mono-sm">
                          <span className={isOpen ? 'text-primary' : 'text-error'}>
                            {isOpen ? 'OPEN · LIVE ON CAREERS' : 'CLOSED'}
                          </span>
                          <span className="text-on-surface-variant tabular-nums">{vac.id}</span>
                        </div>
                        <h4 className="font-headline text-title-md text-on-surface">{vac.title}</h4>
                        <span className="font-mono text-mono-sm text-tertiary">
                          {vac.department} · {vac.employmentType} · {vac.experience}
                        </span>
                        <p className="font-body text-body-md text-on-surface-variant">
                          {vac.description}
                        </p>
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          {vac.locations}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-on-surface-variant truncate">
                          By {vac.postedBy}
                        </span>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleToggleVacancyStatus(vac)}
                            className={`font-label text-label-sm hover:underline ${
                              isOpen ? 'text-tertiary' : 'text-primary'
                            }`}
                          >
                            {isOpen ? 'Close Vacancy' : 'Reopen'}
                          </button>
                          {(isPrivilegedAdmin || vac.userId === currentUser.id) && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteVacancy(vac.id)}
                              className="font-label text-label-sm text-error hover:underline"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox Modal for Photos */}
      {lightboxItem && lightboxItem.mediaUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-black/85 p-6 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col"
          >
            <div className="px-gutter-lg py-3 border-b border-outline-variant flex items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-on-surface">
                  {lightboxItem.title}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  {lightboxItem.uploaderName} · {lightboxItem.department}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close media preview"
                className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-outline-variant hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <img
              src={lightboxItem.mediaUrl}
              alt={lightboxItem.title}
              className="w-full max-h-[75vh] object-contain bg-black"
            />
          </div>
        </div>
      )}
    </section>
  );
}
