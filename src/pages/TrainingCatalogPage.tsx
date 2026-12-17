import { useState, useEffect, useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal, type GridColumn } from '../components/CentralDataGrid';
import {
  CustomFieldRenderer,
  validateCustomValues,
  type CustomFieldDef,
} from '../components/CustomFieldRenderer';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface TrainingItem {
  id: string;
  title: string;
  category: string;
  description: string;
  agenda?: string;
  prerequisites?: string;
  trainer: string;
  mode: string;
  durationHours: number;
  scheduledDate: string;
  scheduledTime: string;
  venue: string;
  seats: number;
  enrolledCount?: number;
  isActive?: boolean;
  isPublished?: boolean;
}

interface EnrollmentItem {
  id: string;
  trainingId: string;
  title?: string;
  candidateName?: string;
  status: string;
  enrolledAt?: string;
  scheduledDate?: string;
  mode?: string;
  completedAt?: string;
  feedbackRating?: number;
  feedbackComments?: string;
}

const CATEGORY_ICONS: Record<string, string> = {
  technical: 'code',
  compliance: 'verified_user',
  safety: 'health_and_safety',
  leadership: 'groups',
  softskills: 'chat',
  product: 'inventory_2',
};

const MODES = ['Online', 'Classroom', 'Hybrid'];
const TIME_SLOTS = ['09:30 AM IST', '10:30 AM IST', '11:30 AM IST', '02:00 PM IST', '03:30 PM IST', '04:30 PM IST'];

const inputCls =
  'w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';
const labelCls = 'font-label text-label-md text-on-surface';
const FIELD_ID = (k: string) => `training-${k}`;

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

type TrainingDraft = {
  title: string;
  category: string;
  trainer: string;
  mode: string;
  durationHours: string;
  scheduledDate: string;
  scheduledTime: string;
  venue: string;
  seats: string;
  description: string;
  agenda: string;
  prerequisites: string;
  isPublished: boolean;
};

const EMPTY_DRAFT: TrainingDraft = {
  title: '', category: '', trainer: '', mode: 'Online', durationHours: '2', scheduledDate: '',
  scheduledTime: '10:30 AM IST', venue: '', seats: '30', description: '',
  agenda: '', prerequisites: '', isPublished: true,
};

function validateDraft(d: TrainingDraft): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.title.trim()) e.title = 'Title is required.';
  else if (d.title.trim().length < 3) e.title = 'Title must be at least 3 characters.';
  if (!d.category.trim()) e.category = 'Category is required.';
  if (!d.scheduledDate) e.scheduledDate = 'Scheduled date is required.';
  else {
    const today = new Date().toISOString().slice(0, 10);
    if (d.scheduledDate < today) e.scheduledDate = 'Scheduled date cannot be in the past.';
  }
  const hrs = Number(d.durationHours);
  if (!d.durationHours.trim() || Number.isNaN(hrs) || hrs <= 0) e.durationHours = 'Enter valid duration hours.';
  const seats = Number(d.seats);
  if (!d.seats.trim() || Number.isNaN(seats) || seats < 0) e.seats = 'Enter a valid seat count.';
  return e;
}

export function TrainingCatalogPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    Boolean(currentUser) &&
    (currentUser?.role === 'tenantadmin' || currentUser?.role === 'admin' || currentUser?.role === 'approver');

  const [trainings, setTrainings] = useState<TrainingItem[]>([]);
  const [myEnrollments, setMyEnrollments] = useState<EnrollmentItem[]>([]);
  const [allEnrollments, setAllEnrollments] = useState<EnrollmentItem[]>([]);
  const [createFields, setCreateFields] = useState<CustomFieldDef[]>([]);
  const [enrollFields, setEnrollFields] = useState<CustomFieldDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [createDraft, setCreateDraft] = useState<TrainingDraft>(EMPTY_DRAFT);
  const [createValues, setCreateValues] = useState<Record<string, string>>({});
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [editTraining, setEditTraining] = useState<TrainingItem | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [deleteTraining, setDeleteTraining] = useState<TrainingItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [enrollTraining, setEnrollTraining] = useState<TrainingItem | null>(null);
  const [enrollValues, setEnrollValues] = useState<Record<string, string>>({});
  const [enrollErrors, setEnrollErrors] = useState<Record<string, string>>({});
  const [enrollSaving, setEnrollSaving] = useState(false);

  const [viewEnrollment, setViewEnrollment] = useState<EnrollmentItem | null>(null);
  const [markingComplete, setMarkingComplete] = useState(false);
  const [viewTraining, setViewTraining] = useState<TrainingItem | null>(null);
  const [calCursor, setCalCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState('');
  const [feedbackFor, setFeedbackFor] = useState<EnrollmentItem | null>(null);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComments, setFeedbackComments] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = createFapiHeaders(authToken);
      const catRes = await fetch('/api/v3/training/catalog', { headers });
      const catData: any = await catRes.json().catch(() => ({}));
      if (catRes.ok && Array.isArray(catData.trainings)) {
        setTrainings(catData.trainings as TrainingItem[]);
      } else {
        setBanner({ kind: 'err', text: fnError(catData, 'Failed to load training catalog.') });
      }
      if (authToken) {
        const [myRes, createRes, enrollRes] = await Promise.all([
          fetch('/api/v3/training/my-enrollments', { headers }),
          fetch('/api/v3/settings/custom-fields?target=training-create', { headers }),
          fetch('/api/v3/settings/custom-fields?target=training-enrollment', { headers }),
        ]);
        const myData: any = await myRes.json().catch(() => ({}));
        if (myRes.ok && Array.isArray(myData.enrollments)) {
          setMyEnrollments(myData.enrollments as EnrollmentItem[]);
        }
        const createData: any = await createRes.json().catch(() => ({}));
        if (createRes.ok && Array.isArray(createData.fields)) {
          setCreateFields((createData.fields as CustomFieldDef[]).filter((f) => f.isActive !== false));
        }
        const enrollData: any = await enrollRes.json().catch(() => ({}));
        if (enrollRes.ok && Array.isArray(enrollData.fields)) {
          setEnrollFields((enrollData.fields as CustomFieldDef[]).filter((f) => f.isActive !== false));
        }
        if (isOps) {
          const allRes = await fetch('/api/v3/training/enrollments', { headers });
          const allData: any = await allRes.json().catch(() => ({}));
          if (allRes.ok && Array.isArray(allData.enrollments)) {
            setAllEnrollments(allData.enrollments as EnrollmentItem[]);
          }
        }
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading training catalog.' });
    } finally {
      setLoading(false);
    }
  }, [authToken, isOps]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const t of trainings) if (t.category) set.add(t.category);
    return Array.from(set).sort();
  }, [trainings]);

  const filteredTrainings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return trainings.filter((t) => {
      const publishedOk = isOps || t.isPublished !== false;
      const catOk = categoryFilter === 'all' || t.category === categoryFilter;
      const hay = `${t.title} ${t.category} ${t.trainer} ${t.description}`.toLowerCase();
      return publishedOk && catOk && (!q || hay.includes(q));
    });
  }, [trainings, categoryFilter, searchTerm, isOps]);

  const enrolledIds = useMemo(() => new Set(myEnrollments.map((e) => e.trainingId)), [myEnrollments]);

  const kpiSource = isOps ? allEnrollments : myEnrollments;
  const kpiCompleted = kpiSource.filter((e) => (e.status || '').toLowerCase() === 'completed').length;
  const kpiPct = kpiSource.length > 0 ? Math.round((kpiCompleted / kpiSource.length) * 100) : 0;
  const todayStr = new Date().toISOString().slice(0, 10);
  const upcomingCount = trainings.filter((t) => t.scheduledDate && t.scheduledDate >= todayStr).length;

  const trainingsByDate = useMemo(() => {
    const map = new Map<string, TrainingItem[]>();
    for (const t of trainings) {
      if (!t.scheduledDate) continue;
      const arr = map.get(t.scheduledDate) ?? [];
      arr.push(t);
      map.set(t.scheduledDate, arr);
    }
    return map;
  }, [trainings]);

  const calCells = useMemo(() => {
    const y = calCursor.getFullYear();
    const m = calCursor.getMonth();
    const first = new Date(y, m, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells: ({ dateStr: string; day: number } | null)[] = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        day: d,
      });
    }
    return cells;
  }, [calCursor]);

  const selectedDayTrainings = selectedDay ? (trainingsByDate.get(selectedDay) ?? []) : [];

  const seatsLeft = (t: TrainingItem): number | null =>
    typeof t.seats === 'number' && t.seats > 0 ? Math.max(0, t.seats - (t.enrolledCount ?? 0)) : null;

  const openCreate = () => {
    setCreateDraft(EMPTY_DRAFT);
    setCreateValues({});
    setCreateErrors({});
    setEditTraining(null);
    setCreateOpen(true);
  };

  const openEdit = (t: TrainingItem) => {
    setEditTraining(t);
    setCreateDraft({
      title: t.title, category: t.category, trainer: t.trainer || '', mode: t.mode || 'Online',
      durationHours: String(t.durationHours ?? 2), scheduledDate: t.scheduledDate || '',
      scheduledTime: t.scheduledTime || '10:30 AM IST', venue: t.venue || '',
      seats: String(t.seats ?? 30), description: t.description || '',
      agenda: t.agenda || '', prerequisites: t.prerequisites || '', isPublished: t.isPublished !== false,
    });
    setCreateValues({});
    setCreateErrors({});
    setCreateOpen(true);
  };

  const handleSaveTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const validation = { ...validateDraft(createDraft), ...validateCustomValues(createFields, createValues) };
    setCreateErrors(validation);
    if (Object.keys(validation).length > 0) {
      setBanner({ kind: 'err', text: 'Please fix the highlighted fields and resubmit.' });
      return;
    }
    const isEdit = Boolean(editTraining);
    if (isEdit) setEditSaving(true);
    else setCreateSaving(true);
    try {
      const url = isEdit ? `/api/v3/training/${encodeURIComponent(editTraining!.id)}` : '/api/v3/training';
      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          title: createDraft.title.trim(),
          category: createDraft.category.trim(),
          trainer: createDraft.trainer.trim(),
          mode: createDraft.mode,
          durationHours: Number(createDraft.durationHours),
          scheduledDate: createDraft.scheduledDate,
          scheduledTime: createDraft.scheduledTime,
          venue: createDraft.venue.trim(),
          seats: Number(createDraft.seats),
          description: createDraft.description.trim(),
          agenda: createDraft.agenda.trim(),
          prerequisites: createDraft.prerequisites.trim(),
          isPublished: createDraft.isPublished,
          customFields: { ...createValues },
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to ${isEdit ? 'update' : 'create'} training (HTTP ${res.status}).`) });
        return;
      }
      setCreateOpen(false);
      setEditTraining(null);
      setBanner({ kind: 'ok', text: `Training "${createDraft.title.trim()}" ${isEdit ? 'updated' : 'created'} successfully.` });
      void loadAll();
    } catch {
      setBanner({ kind: 'err', text: 'Network error saving training.' });
    } finally {
      setCreateSaving(false);
      setEditSaving(false);
    }
  };

  const handleDeleteTraining = async () => {
    if (!authToken || !deleteTraining) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/v3/training/${encodeURIComponent(deleteTraining.id)}`, {
        method: 'DELETE',
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to delete training (HTTP ${res.status}).`) });
        return;
      }
      setDeleteTraining(null);
      setBanner({ kind: 'ok', text: `Training "${deleteTraining.title}" soft-deleted. Record retained.` });
      void loadAll();
    } catch {
      setBanner({ kind: 'err', text: 'Network error deleting training.' });
    } finally {
      setDeleting(false);
    }
  };

  const openEnroll = (t: TrainingItem) => {
    if (!currentUser) {
      setBanner({ kind: 'err', text: 'Sign in to enroll in this training. Candidates: Recruitment Portal · Employees: Employee Zone.' });
      return;
    }
    setEnrollTraining(t);
    setEnrollValues({});
    setEnrollErrors({});
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !enrollTraining) return;
    const validation = validateCustomValues(enrollFields, enrollValues);
    setEnrollErrors(validation);
    if (Object.keys(validation).length > 0) {
      setBanner({ kind: 'err', text: 'Please complete the required enrollment fields.' });
      return;
    }
    setEnrollSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/v3/training/${encodeURIComponent(enrollTraining.id)}/enroll`, {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ customFields: { ...enrollValues } }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Enrollment failed (HTTP ${res.status}).`) });
        return;
      }
      setEnrollTraining(null);
      setBanner({ kind: 'ok', text: `Enrolled in "${enrollTraining.title}". See it under My Enrollments below.` });
      void loadAll();
    } catch {
      setBanner({ kind: 'err', text: 'Network error enrolling in training.' });
    } finally {
      setEnrollSaving(false);
    }
  };

  const patchEnrollment = async (
    enrollment: EnrollmentItem,
    payload: Record<string, unknown>,
    successText: string
  ) => {
    if (!authToken) return;
    setMarkingComplete(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/v3/training/enrollments/${encodeURIComponent(enrollment.id)}`, {
        method: 'PATCH',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to update enrollment (HTTP ${res.status}).`) });
        return;
      }
      setViewEnrollment(null);
      setBanner({ kind: 'ok', text: successText });
      void loadAll();
    } catch {
      setBanner({ kind: 'err', text: 'Network error updating enrollment.' });
    } finally {
      setMarkingComplete(false);
    }
  };

  const startTraining = (enrollment: EnrollmentItem) =>
    void patchEnrollment(enrollment, { status: 'in_progress' }, 'Training started — mark complete when you finish all sessions.');

  const submitFeedback = async () => {
    if (!feedbackFor) return;
    await patchEnrollment(
      feedbackFor,
      { status: 'completed', feedback: { rating: feedbackRating, comments: feedbackComments.trim() } },
      'Training marked complete. Thank you for your feedback — certificate is ready to view.'
    );
    setFeedbackFor(null);
    setFeedbackRating(0);
    setFeedbackComments('');
  };

  const statusBadge = (s: string) => {
    const v = (s || 'enrolled').toLowerCase();
    if (v === 'completed') return 'bg-success/10 text-success';
    if (v === 'in_progress') return 'bg-info/10 text-info';
    return 'bg-primary/10 text-primary';
  };

  const enrollmentColumns: GridColumn<EnrollmentItem>[] = useMemo(
    () => [
      {
        key: 'title',
        title: 'Training',
        accessor: (e) => e.title || trainings.find((t) => t.id === e.trainingId)?.title || e.trainingId,
        render: (e) => (
          <span className="font-body text-body-md text-on-surface">
            {e.title || trainings.find((t) => t.id === e.trainingId)?.title || e.trainingId}
          </span>
        ),
      },
      {
        key: 'scheduledDate',
        title: 'Scheduled',
        accessor: (e) => e.scheduledDate || trainings.find((t) => t.id === e.trainingId)?.scheduledDate || '',
        render: (e) => (
          <span className="font-mono text-mono-sm tabular-nums whitespace-nowrap">
            {fmtDate(e.scheduledDate || trainings.find((t) => t.id === e.trainingId)?.scheduledDate || '')}
          </span>
        ),
      },
      { key: 'mode', title: 'Mode', accessor: (e) => e.mode || trainings.find((t) => t.id === e.trainingId)?.mode || '—' },
      {
        key: 'status',
        title: 'Status',
        accessor: (e) => e.status || 'enrolled',
        render: (e) => (
          <span className={`px-2 py-1 rounded-md font-mono text-mono-xs uppercase ${statusBadge(e.status)}`}>
            {(e.status || 'enrolled').replace(/_/g, ' ')}
          </span>
        ),
      },
    ],
    [trainings]
  );

  const allEnrollmentColumns: GridColumn<EnrollmentItem>[] = useMemo(
    () => [
      {
        key: 'candidateName',
        title: 'Candidate',
        accessor: (e) => e.candidateName || '—',
        render: (e) => <span className="font-body text-body-md text-on-surface">{e.candidateName || '—'}</span>,
      },
      {
        key: 'title',
        title: 'Training',
        accessor: (e) => e.title || trainings.find((t) => t.id === e.trainingId)?.title || e.trainingId,
      },
      {
        key: 'status',
        title: 'Status',
        accessor: (e) => e.status || 'enrolled',
        render: (e) => (
          <span className={`px-2 py-1 rounded-md font-mono text-mono-xs uppercase ${statusBadge(e.status)}`}>
            {(e.status || 'enrolled').replace(/_/g, ' ')}
          </span>
        ),
      },
      {
        key: 'enrolledAt',
        title: 'Enrolled (UTC)',
        accessor: (e) => e.enrolledAt || '',
        render: (e) => (
          <span className="font-mono text-mono-sm tabular-nums whitespace-nowrap">
            {e.enrolledAt ? fmtDate(e.enrolledAt) : '—'}
          </span>
        ),
      },
    ],
    [trainings]
  );

  const TrainingFormFields = ({
    draft,
    setDraft,
    errs,
    idPrefix,
    customFields,
    customValues,
    setCustomValues,
    customErrors,
    setCustomErrors,
  }: {
    draft: TrainingDraft;
    setDraft: (d: TrainingDraft) => void;
    errs: Record<string, string>;
    idPrefix: string;
    customFields: CustomFieldDef[];
    customValues: Record<string, string>;
    setCustomValues: Dispatch<SetStateAction<Record<string, string>>>;
    customErrors: Record<string, string>;
    setCustomErrors: Dispatch<SetStateAction<Record<string, string>>>;
  }) => (
    <>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <label htmlFor={`${idPrefix}-title`} className="font-label text-label-md text-on-surface">
          Training Title <span className="text-error">*</span>
        </label>
        <input
          id={`${idPrefix}-title`}
          type="text"
          maxLength={150}
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          aria-invalid={errs.title ? true : undefined}
          placeholder="e.g., ZTA Fundamentals & DPDP Compliance"
          className={inputCls}
        />
        {errs.title && <p role="alert" className="font-body text-body-sm text-error">{errs.title}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-category`} className="font-label text-label-md text-on-surface">
          Category <span className="text-error">*</span>
        </label>
        <input
          id={`${idPrefix}-category`}
          type="text"
          list="training-categories"
          maxLength={60}
          value={draft.category}
          onChange={(e) => setDraft({ ...draft, category: e.target.value })}
          aria-invalid={errs.category ? true : undefined}
          placeholder="Technical, Compliance, Safety…"
          className={inputCls}
        />
        <datalist id="training-categories">
          {['Technical', 'Compliance', 'Safety', 'Leadership', 'Soft Skills', 'Product'].map((c) => (
            <option key={c} value={c} />
          ))}
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        {errs.category && <p role="alert" className="font-body text-body-sm text-error">{errs.category}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-trainer`} className="font-label text-label-md text-on-surface">
          Trainer
        </label>
        <input
          id={`${idPrefix}-trainer`}
          type="text"
          maxLength={80}
          value={draft.trainer}
          onChange={(e) => setDraft({ ...draft, trainer: e.target.value })}
          placeholder="Trainer name"
          className={inputCls}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-mode`} className="font-label text-label-md text-on-surface">
          Mode
        </label>
        <select
          id={`${idPrefix}-mode`}
          value={draft.mode}
          onChange={(e) => setDraft({ ...draft, mode: e.target.value })}
          className={inputCls}
        >
          {MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-duration`} className="font-label text-label-md text-on-surface">
            Duration (hours) <span className="text-error">*</span>
          </label>
          <input
            id={`${idPrefix}-duration`}
            type="number"
            inputMode="decimal"
            min={0.5}
            max={500}
            step={0.5}
            value={draft.durationHours}
            onChange={(e) => setDraft({ ...draft, durationHours: e.target.value })}
            aria-invalid={errs.durationHours ? true : undefined}
            className={`${inputCls} font-mono`}
          />
          {errs.durationHours && <p role="alert" className="font-body text-body-sm text-error">{errs.durationHours}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-seats`} className="font-label text-label-md text-on-surface">
            Seats <span className="text-error">*</span>
          </label>
          <input
            id={`${idPrefix}-seats`}
            type="number"
            inputMode="numeric"
            min={0}
            max={100000}
            value={draft.seats}
            onChange={(e) => setDraft({ ...draft, seats: e.target.value })}
            aria-invalid={errs.seats ? true : undefined}
            className={`${inputCls} font-mono`}
          />
          {errs.seats && <p role="alert" className="font-body text-body-sm text-error">{errs.seats}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-date`} className="font-label text-label-md text-on-surface">
          Scheduled Date <span className="text-error">*</span>
        </label>
        <input
          id={`${idPrefix}-date`}
          type="date"
          value={draft.scheduledDate}
          onChange={(e) => setDraft({ ...draft, scheduledDate: e.target.value })}
          aria-invalid={errs.scheduledDate ? true : undefined}
          className={inputCls}
        />
        {errs.scheduledDate && <p role="alert" className="font-body text-body-sm text-error">{errs.scheduledDate}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-time`} className="font-label text-label-md text-on-surface">
          Time Slot
        </label>
        <select
          id={`${idPrefix}-time`}
          value={draft.scheduledTime}
          onChange={(e) => setDraft({ ...draft, scheduledTime: e.target.value })}
          className={inputCls}
        >
          {TIME_SLOTS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <label htmlFor={`${idPrefix}-venue`} className="font-label text-label-md text-on-surface">
          Venue / Meeting Link
        </label>
        <input
          id={`${idPrefix}-venue`}
          type="text"
          maxLength={200}
          value={draft.venue}
          onChange={(e) => setDraft({ ...draft, venue: e.target.value })}
          placeholder="Okhla HQ, New Delhi / video link"
          className={inputCls}
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <label htmlFor={`${idPrefix}-description`} className="font-label text-label-md text-on-surface">
          Description
        </label>
        <textarea
          id={`${idPrefix}-description`}
          rows={3}
          maxLength={2000}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          placeholder="What will participants learn?"
          className={`${inputCls} resize-y`}
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <label htmlFor={`${idPrefix}-agenda`} className="font-label text-label-md text-on-surface">
          Agenda / Topics Covered
        </label>
        <textarea
          id={`${idPrefix}-agenda`}
          rows={3}
          maxLength={3000}
          value={draft.agenda}
          onChange={(e) => setDraft({ ...draft, agenda: e.target.value })}
          placeholder={'Session-wise agenda, one topic per line…'}
          className={`${inputCls} resize-y`}
        />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <label htmlFor={`${idPrefix}-prerequisites`} className="font-label text-label-md text-on-surface">
          Prerequisites
        </label>
        <input
          id={`${idPrefix}-prerequisites`}
          type="text"
          maxLength={300}
          value={draft.prerequisites}
          onChange={(e) => setDraft({ ...draft, prerequisites: e.target.value })}
          placeholder="e.g., Basic programming knowledge"
          className={inputCls}
        />
      </div>
      <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
        <input
          type="checkbox"
          checked={draft.isPublished}
          onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
          className="rounded border-outline-variant text-primary focus:ring-primary"
        />
        <span className="font-label text-label-md text-on-surface">Published (visible to candidates & employees)</span>
      </label>
      {customFields.length > 0 && (
        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-low/50 p-gutter-md">
          <p className="sm:col-span-2 font-label text-label-md text-primary flex items-center gap-1.5">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              tune
            </span>
            Custom Fields (from Custom Fields Master)
          </p>
          <CustomFieldRenderer
            fields={customFields}
            values={customValues}
            errors={customErrors}
            onChange={(key, value) => {
              setCustomValues({ ...customValues, [key]: value });
              if (customErrors[key]) {
                const next = { ...customErrors };
                delete next[key];
                setCustomErrors(next);
              }
            }}
            onBlur={(key) => {
              const all = validateCustomValues(customFields, customValues);
              if (all[key]) setCustomErrors((prev) => ({ ...prev, [key]: all[key] }));
            }}
            onFileError={(key, msg) => setCustomErrors((prev) => ({ ...prev, [key]: msg }))}
          />
        </div>
      )}
    </>
  );

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">SAVIOR · Training (HRMS)</span>
            <div className="flex items-center gap-4">
              <Link to="/interview-pass" className="font-label text-label-md text-primary hover:underline">
                Interview Pass →
              </Link>
              <Link to="/recruitment-portal" className="font-label text-label-md text-primary hover:underline">
                Recruitment Portal →
              </Link>
            </div>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Training Catalog &amp; Enrollments
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            HRMS-standard training: browse scheduled programs, enroll in one click, and track
            completion — HR manages the catalog and every enrollment.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-page-margin py-section">
        {!currentUser && (
          <div className="mb-gutter-md rounded-lg border border-primary/40 bg-primary/5 px-gutter-md py-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-body text-body-md text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-title-md shrink-0" aria-hidden="true">
                visibility
              </span>
              You are previewing the catalog as a guest — sign in to enroll and track completions.
            </p>
            <span className="flex items-center gap-3">
              <Link to="/recruitment-portal" className="font-label text-label-md text-primary hover:underline whitespace-nowrap">
                Candidate Sign-In →
              </Link>
              <Link to="/employee-zone" className="font-label text-label-md text-primary hover:underline whitespace-nowrap">
                Employee Zone →
              </Link>
            </span>
          </div>
        )}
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

        {!loading && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md mb-gutter-lg">
              {[
                { icon: 'school', label: 'Total Trainings', value: String(trainings.length) },
                {
                  icon: 'assignment_turned_in',
                  label: isOps ? 'Total Enrollments' : 'My Enrollments',
                  value: String(kpiSource.length),
                },
                { icon: 'task_alt', label: 'Completed', value: String(kpiCompleted) },
                {
                  icon: 'event_upcoming',
                  label: isOps ? 'Completion Rate' : 'Upcoming Sessions',
                  value: isOps ? `${kpiPct}%` : String(upcomingCount),
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex items-center gap-3"
                >
                  <span className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-primary/10 text-primary shrink-0">
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      {kpi.icon}
                    </span>
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="font-headline text-headline-sm text-on-surface tabular-nums">{kpi.value}</span>
                    <span className="font-label text-label-sm text-on-surface-variant truncate">{kpi.label}</span>
                  </span>
                </div>
              ))}
            </div>

            <div
              id="training-calendar"
              className="scroll-mt-24 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg shadow-sm mb-gutter-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-gutter-md">
                <div className="flex flex-col">
                  <span className="font-mono text-mono-sm text-primary uppercase">Training Calendar</span>
                  <h2 className="font-headline text-title-lg text-on-surface">
                    {calCursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => setCalCursor(new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1))}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary transition-colors"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chevron_left
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => setCalCursor(new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1))}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary transition-colors"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      chevron_right
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 mb-1.5" aria-hidden="true">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <span key={d} className="text-center font-label text-label-sm uppercase text-on-surface-variant">
                    {d}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Training calendar days">
                {calCells.map((cell, i) =>
                  cell === null ? (
                    <span key={`empty-${i}`} className="aspect-square" aria-hidden="true" />
                  ) : (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => setSelectedDay(cell.dateStr)}
                      aria-label={`${fmtDate(cell.dateStr)}${(trainingsByDate.get(cell.dateStr) ?? []).length ? `, ${(trainingsByDate.get(cell.dateStr) ?? []).length} training(s)` : ''}`}
                      aria-pressed={selectedDay === cell.dateStr}
                      className={`aspect-square rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                        selectedDay === cell.dateStr
                          ? 'bg-primary text-on-primary border-primary'
                          : cell.dateStr === todayStr
                            ? 'border-primary text-primary'
                            : 'border-outline-variant bg-surface-container-low/50 text-on-surface hover:border-primary/60'
                      }`}
                    >
                      <span className="font-mono text-mono-md tabular-nums">{cell.day}</span>
                      {(trainingsByDate.get(cell.dateStr) ?? []).length > 0 && (
                        <span className="flex items-center gap-0.5" aria-hidden="true">
                          {(trainingsByDate.get(cell.dateStr) ?? []).slice(0, 3).map((_, di) => (
                            <span
                              key={di}
                              className={`w-1.5 h-1.5 rounded-full ${selectedDay === cell.dateStr ? 'bg-on-primary' : 'bg-primary'}`}
                            />
                          ))}
                        </span>
                      )}
                    </button>
                  )
                )}
              </div>

              {selectedDay && (
                <div className="mt-gutter-md border-t border-outline-variant pt-gutter-md">
                  <h3 className="font-headline text-title-md text-on-surface mb-2">
                    {fmtDate(selectedDay)} — {selectedDayTrainings.length} training{selectedDayTrainings.length === 1 ? '' : 's'}
                  </h3>
                  {selectedDayTrainings.length === 0 ? (
                    <p className="font-body text-body-md text-on-surface-variant">No trainings scheduled on this day.</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {selectedDayTrainings.map((t) => (
                        <li
                          key={t.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-low/60 px-3 py-2.5"
                        >
                          <span className="flex flex-col min-w-0">
                            <span className="font-label text-label-md text-on-surface truncate">{t.title}</span>
                            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                              {t.scheduledTime || 'TBA'} · {t.mode || 'Online'}
                              {t.venue ? ` · ${t.venue}` : ''}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setViewTraining(t)}
                            className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                          >
                            View Details →
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {loading ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">
            Loading training catalog…
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-gutter-md">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
                {['all', ...categories].map((c) => {
                  const active = categoryFilter === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategoryFilter(c)}
                      className={`px-4 py-2 rounded-lg font-label text-label-md transition-colors whitespace-nowrap capitalize ${
                        active
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant'
                      }`}
                    >
                      {c === 'all' ? 'All Categories' : c}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative block">
                  <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-title-sm" aria-hidden="true">
                    search
                  </span>
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search trainings…"
                    aria-label="Search trainings"
                    className="w-64 max-w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </label>
                {isOps && (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      add
                    </span>
                    Create Training
                  </button>
                )}
              </div>
            </div>

            {filteredTrainings.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md mb-gutter-xl">
                <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
                  school
                </span>
                <p className="font-body text-body-lg text-on-surface-variant">
                  No trainings match your filters. {isOps ? 'Create the first program above.' : 'Check back after HR publishes new programs.'}
                </p>
                {isOps && (
                  <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      add
                    </span>
                    Create Training
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch mb-gutter-xl">
                {filteredTrainings.map((t) => {
                  const enrolled = enrolledIds.has(t.id);
                  const left = seatsLeft(t);
                  const full = left !== null && left <= 0;
                  return (
                    <article
                      key={t.id}
                      className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-primary text-on-primary shrink-0">
                          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                            {CATEGORY_ICONS[(t.category || '').toLowerCase()] || 'school'}
                          </span>
                        </span>
                        <span className="px-2 py-1 rounded-md font-mono text-mono-xs uppercase bg-primary/10 text-primary">
                          {t.mode || 'Online'}
                        </span>
                      </div>
                      <header className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 font-mono text-mono-sm text-primary">
                          <span>{(t.category || 'Training').toUpperCase()}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t.durationHours}h</span>
                        </div>
                        <h3 className="font-headline text-title-lg text-on-surface line-clamp-2">{t.title}</h3>
                      </header>
                      <p className="font-body text-body-md text-on-surface-variant flex-1 line-clamp-3">{t.description || '—'}</p>
                      <div className="flex flex-col gap-1 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        <span>Trainer: {t.trainer || 'TBA'}</span>
                        <span>
                          {fmtDate(t.scheduledDate)} · {t.scheduledTime || 'TBA'}
                        </span>
                        <span>{t.venue || '—'}</span>
                        {left !== null && (
                          <span className={full ? 'text-error' : ''}>{full ? 'No seats left' : `${left} seats left`}</span>
                        )}
                      </div>
                      <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setViewTraining(t)}
                          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                        >
                          View Details →
                        </button>
                        <span className="flex items-center gap-2">
                        {enrolled ? (
                          <span className="inline-flex items-center gap-1.5 font-label text-label-md text-success">
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              check_circle
                            </span>
                            Enrolled
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={full}
                            onClick={() => openEnroll(t)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap"
                          >
                            {full ? 'Batch Full' : 'Enroll Now'}
                          </button>
                        )}
                        {isOps && (
                          <span className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(t)}
                              aria-label={`Edit ${t.title}`}
                              title="Edit training"
                              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary transition-colors"
                            >
                              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                edit
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTraining(t)}
                              aria-label={`Delete ${t.title}`}
                              title="Soft delete training"
                              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-error hover:border-error transition-colors"
                            >
                              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                delete
                              </span>
                            </button>
                          </span>
                        )}
                        </span>
                      </footer>
                    </article>
                  );
                })}
              </div>
            )}

            {currentUser && (
            <CentralDataGrid<EnrollmentItem>
              title="My Enrollments"
              subtitle={`${myEnrollments.length} enrollment${myEnrollments.length === 1 ? '' : 's'}`}
              icon="assignment_turned_in"
              columns={enrollmentColumns}
              rows={myEnrollments}
              rowKey={(e) => e.id}
              onView={(e) => setViewEnrollment(e)}
              emptyTitle="Not enrolled yet"
              emptyText="Enroll in a training above — it will appear here with completion tracking."
              searchPlaceholder="Search my enrollments…"
            />
            )}

            {isOps && (
              <div className="mt-gutter-xl">
                <CentralDataGrid<EnrollmentItem>
                  title="All Enrollments (HR)"
                  subtitle={`${allEnrollments.length} enrollment${allEnrollments.length === 1 ? '' : 's'} across candidates`}
                  icon="group"
                  columns={allEnrollmentColumns}
                  rows={allEnrollments}
                  rowKey={(e) => e.id}
                  onView={(e) => setViewEnrollment(e)}
                  emptyTitle="No enrollments yet"
                  emptyText="Candidate enrollments will appear here once trainings are published."
                  searchPlaceholder="Search candidate, training, status…"
                />
              </div>
            )}
          </>
        )}

        {/* Create / Edit Training Modal */}
        {createOpen && (
          <GridModal
            title={editTraining ? 'Edit Training' : 'Create Training'}
            subtitle={editTraining ? editTraining.title : 'HRMS training program'}
            icon={editTraining ? 'edit' : 'add'}
            onClose={() => {
              setCreateOpen(false);
              setEditTraining(null);
            }}
            wide
          >
            <form onSubmit={handleSaveTraining} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <TrainingFormFields
                draft={createDraft}
                setDraft={setCreateDraft}
                errs={createErrors}
                idPrefix="training"
                customFields={createFields}
                customValues={createValues}
                setCustomValues={setCreateValues}
                customErrors={createErrors}
                setCustomErrors={setCreateErrors}
              />
              <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(false);
                    setEditTraining(null);
                  }}
                  className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSaving || editSaving}
                  className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50"
                >
                  {(createSaving || editSaving) ? 'Saving…' : editTraining ? 'Save Changes' : 'Create Training'}
                </button>
              </div>
            </form>
          </GridModal>
        )}

        {/* Training Detail Modal */}
        {viewTraining && (
          <GridModal
            title={viewTraining.title}
            subtitle={`${viewTraining.category} · ${viewTraining.mode} · ${viewTraining.durationHours}h`}
            icon="school"
            onClose={() => setViewTraining(null)}
            wide
          >
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
              {[
                ['Category', viewTraining.category || '—'],
                ['Trainer', viewTraining.trainer || 'TBA'],
                ['Mode', viewTraining.mode || '—'],
                ['Duration', `${viewTraining.durationHours} hours`],
                ['Scheduled', `${fmtDate(viewTraining.scheduledDate)} · ${viewTraining.scheduledTime || 'TBA'}`],
                ['Venue', viewTraining.venue || '—'],
                ['Seats', seatsLeft(viewTraining) !== null ? `${seatsLeft(viewTraining)} left of ${viewTraining.seats}` : String(viewTraining.seats)],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                  <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                  <dd className="text-on-surface break-all">{v}</dd>
                </div>
              ))}
            </dl>
            {viewTraining.description && (
              <p className="font-body text-body-md text-on-surface-variant whitespace-pre-line mb-gutter-lg">
                {viewTraining.description}
              </p>
            )}
            {viewTraining.agenda && (
              <div className="mb-gutter-lg">
                <h4 className="font-headline text-title-md text-on-surface mb-2">Agenda</h4>
                <ol className="font-body text-body-md text-on-surface-variant space-y-1.5 list-decimal list-inside">
                  {viewTraining.agenda.split('\n').map((line) => line.trim()).filter(Boolean).map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              </div>
            )}
            {viewTraining.prerequisites && (
              <p className="font-body text-body-md text-on-surface-variant mb-gutter-lg">
                <span className="font-medium text-on-surface">Prerequisites: </span>
                {viewTraining.prerequisites}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 justify-end border-t border-outline-variant pt-gutter-md">
              <button
                type="button"
                onClick={() => setViewTraining(null)}
                className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                Close
              </button>
              {enrolledIds.has(viewTraining.id) ? (
                <span className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-success/10 text-success font-label text-label-md">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    check_circle
                  </span>
                  Enrolled
                </span>
              ) : (
                <button
                  type="button"
                  disabled={seatsLeft(viewTraining) !== null && (seatsLeft(viewTraining) as number) <= 0}
                  onClick={() => {
                    setViewTraining(null);
                    openEnroll(viewTraining);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50 disabled:pointer-events-none"
                >
                  Enroll Now
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              )}
            </div>
          </GridModal>
        )}

        {/* Enroll Modal */}
        {enrollTraining && (
          <GridModal
            title="Enroll in Training"
            subtitle={enrollTraining.title}
            icon="how_to_reg"
            onClose={() => setEnrollTraining(null)}
            wide
          >
            <div className="rounded-lg border border-outline-variant bg-surface-container-low px-4 py-3 mb-gutter-md font-body text-body-sm text-on-surface-variant">
              <span className="text-on-surface font-medium">{enrollTraining.title}</span> ·{' '}
              {fmtDate(enrollTraining.scheduledDate)} · {enrollTraining.scheduledTime || 'TBA'} ·{' '}
              {enrollTraining.mode || 'Online'}
              {enrollTraining.venue ? ` · ${enrollTraining.venue}` : ''}
            </div>
            <form onSubmit={handleEnroll} noValidate>
              {enrollFields.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <CustomFieldRenderer
                    fields={enrollFields}
                    values={enrollValues}
                    errors={enrollErrors}
                    onChange={(key, value) => {
                      setEnrollValues((prev) => ({ ...prev, [key]: value }));
                      if (enrollErrors[key]) {
                        setEnrollErrors((prev) => {
                          const n = { ...prev };
                          delete n[key];
                          return n;
                        });
                      }
                    }}
                    onBlur={(key) => {
                      const all = validateCustomValues(enrollFields, enrollValues);
                      if (all[key]) setEnrollErrors((prev) => ({ ...prev, [key]: all[key] }));
                    }}
                    onFileError={(key, msg) => setEnrollErrors((prev) => ({ ...prev, [key]: msg }))}
                  />
                </div>
              ) : (
                <p className="font-body text-body-md text-on-surface-variant">
                  No extra enrollment fields are configured for this training — confirm to enroll instantly.
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-gutter-md">
                <button type="button" onClick={() => setEnrollTraining(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={enrollSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                  {enrollSaving ? 'Enrolling…' : 'Confirm Enrollment'}
                </button>
              </div>
            </form>
          </GridModal>
        )}

        {/* Enrollment detail modal */}
        {viewEnrollment && (
          <GridModal
            title="Enrollment Details"
            subtitle={viewEnrollment.title || trainings.find((t) => t.id === viewEnrollment.trainingId)?.title || 'Training'}
            icon="assignment_turned_in"
            onClose={() => setViewEnrollment(null)}
            wide
          >
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
              {[
                ['Candidate', viewEnrollment.candidateName || currentUser?.fullName || '—'],
                ['Training', viewEnrollment.title || trainings.find((t) => t.id === viewEnrollment.trainingId)?.title || viewEnrollment.trainingId],
                ['Status', (viewEnrollment.status || 'enrolled').replace(/_/g, ' ')],
                ['Mode', viewEnrollment.mode || trainings.find((t) => t.id === viewEnrollment.trainingId)?.mode || '—'],
                ['Scheduled', fmtDate(viewEnrollment.scheduledDate || trainings.find((t) => t.id === viewEnrollment.trainingId)?.scheduledDate || '')],
                ['Enrolled (UTC)', viewEnrollment.enrolledAt ? fmtDate(viewEnrollment.enrolledAt) : '—'],
                ['Enrollment UUID', viewEnrollment.id],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                  <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                  <dd className="text-on-surface break-all">{v}</dd>
                </div>
              ))}
            </dl>
            {(viewEnrollment.status || '').toLowerCase() === 'completed' && (
              <div className="rounded-xl border-2 border-primary/60 bg-surface-container-low p-gutter-lg text-center mb-gutter-md">
                <span className="material-symbols-outlined text-primary text-headline-lg" aria-hidden="true">
                  workspace_premium
                </span>
                <h4 className="font-headline text-title-lg text-on-surface">Certificate of Completion</h4>
                <p className="font-body text-body-md text-on-surface-variant mt-2">
                  This certifies that{' '}
                  <strong className="text-on-surface">
                    {viewEnrollment.candidateName || currentUser?.fullName || 'Candidate'}
                  </strong>{' '}
                  has successfully completed
                </p>
                <p className="font-headline text-title-md text-primary mt-1">
                  {viewEnrollment.title || trainings.find((t) => t.id === viewEnrollment.trainingId)?.title || 'Training'}
                </p>
                <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums mt-2">
                  {viewEnrollment.completedAt ? fmtDate(viewEnrollment.completedAt) : fmtDate(viewEnrollment.scheduledDate || '')}
                  {viewEnrollment.feedbackRating ? ` · Rated ${viewEnrollment.feedbackRating}/5` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="mt-gutter-md inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-primary text-primary font-label text-label-md hover:bg-primary/10 transition-colors"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    print
                  </span>
                  Print Certificate
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 justify-end border-t border-outline-variant pt-gutter-md">
              <button
                type="button"
                onClick={() => setViewEnrollment(null)}
                className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                Close
              </button>
              {(viewEnrollment.status || 'enrolled').toLowerCase() === 'enrolled' && (
                <button
                  type="button"
                  disabled={markingComplete}
                  onClick={() => void startTraining(viewEnrollment)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-info text-on-info font-label text-label-md hover:bg-info/85 transition-colors disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    play_arrow
                  </span>
                  {markingComplete ? 'Starting…' : 'Start Training'}
                </button>
              )}
              {(viewEnrollment.status || 'enrolled').toLowerCase() !== 'completed' && (
                <button
                  type="button"
                  onClick={() => {
                    setFeedbackFor(viewEnrollment);
                    setFeedbackRating(0);
                    setFeedbackComments('');
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-success text-on-success font-label text-label-md hover:bg-success/85 transition-colors disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    task_alt
                  </span>
                  Mark Complete
                </button>
              )}
            </div>
          </GridModal>
        )}

        {/* Completion Feedback Modal */}
        {feedbackFor && (
          <GridModal
            title="Complete Training"
            subtitle="Rate your experience — your feedback goes to HR"
            icon="task_alt"
            onClose={() => setFeedbackFor(null)}
          >
            <div className="flex flex-col gap-gutter-md">
              <div>
                <span className="font-label text-label-md text-on-surface block mb-2">Your rating</span>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Training rating">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={feedbackRating === s}
                      aria-label={`${s} star${s === 1 ? '' : 's'}`}
                      onClick={() => setFeedbackRating(s)}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-warning/10 transition-colors"
                    >
                      <span
                        className={`material-symbols-outlined text-headline-sm ${s <= feedbackRating ? 'text-warning' : 'text-on-surface-variant'}`}
                        aria-hidden="true"
                        style={s <= feedbackRating ? { fontVariationSettings: "'FILL' 1" } : undefined}
                      >
                        star
                      </span>
                    </button>
                  ))}
                  <span className="font-mono text-mono-md tabular-nums text-on-surface-variant ml-2">
                    {feedbackRating > 0 ? `${feedbackRating}/5` : 'Tap to rate'}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="training-feedback-comments" className="font-label text-label-md text-on-surface">
                  Comments (Optional)
                </label>
                <textarea
                  id="training-feedback-comments"
                  rows={3}
                  maxLength={1000}
                  value={feedbackComments}
                  onChange={(e) => setFeedbackComments(e.target.value)}
                  placeholder="What worked well? What should improve?"
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                />
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-outline-variant pt-gutter-md">
                <button
                  type="button"
                  onClick={() => setFeedbackFor(null)}
                  className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={markingComplete || feedbackRating === 0}
                  onClick={() => void submitFeedback()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-success text-on-success font-label text-label-md hover:bg-success/85 transition-colors disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    task_alt
                  </span>
                  {markingComplete ? 'Submitting…' : 'Complete & Submit Feedback'}
                </button>
              </div>
            </div>
          </GridModal>
        )}

        {/* Delete training confirm */}
        {deleteTraining && (
          <GridModal title="Delete Training?" subtitle="Soft delete — record is retained in the database" icon="delete" onClose={() => setDeleteTraining(null)}>
            <p className="font-body text-body-md text-on-surface-variant">
              <span className="text-on-surface font-medium">{deleteTraining.title}</span> will be soft-deleted and
              disappear from the catalog, but{' '}
              <span className="text-on-surface font-medium">no record is removed from the database</span>.
            </p>
            <div className="flex items-center justify-end gap-2 pt-gutter-md">
              <button type="button" onClick={() => setDeleteTraining(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="button" disabled={deleting} onClick={() => void handleDeleteTraining()} className="px-5 py-2.5 rounded-md bg-error text-on-error font-label text-label-md hover:bg-error/85 transition-colors disabled:opacity-50">
                {deleting ? 'Deleting…' : 'Soft Delete Training'}
              </button>
            </div>
          </GridModal>
        )}
      </section>
    </>
  );
}
