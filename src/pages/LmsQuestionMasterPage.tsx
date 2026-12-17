import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal, type GridColumn } from '../components/CentralDataGrid';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface LmsQuestion {
  id: string;
  profile: string;
  question: string;
  options: string[];
  correctIndex: number;
  marks: number;
  difficulty: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

const PROFILE_SUGGESTIONS = [
  'Embedded Engineer',
  'Software Engineer',
  'QA Engineer',
  'HR Executive',
  'Sales Executive',
  'Support Engineer',
  'Technician',
  'General Aptitude',
];

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const inputCls =
  'w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';
const FIELD_ID = (k: string) => `lms-q-${k}`;

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().replace('T', ' ').replace(/\..*$/, '')} UTC`;
}

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

type QuestionDraft = {
  profile: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  marks: string;
  difficulty: string;
  isActive: boolean;
};

const EMPTY_DRAFT: QuestionDraft = {
  profile: '', question: '', options: ['', '', '', ''], correctIndex: 0, marks: '1', difficulty: 'Medium', isActive: true,
};

function validateDraft(d: QuestionDraft): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.profile.trim()) e.profile = 'Profile is required.';
  if (!d.question.trim()) e.question = 'Question text is required.';
  else if (d.question.trim().length < 10) e.question = 'Question must be at least 10 characters.';
  d.options.forEach((opt, i) => {
    if (!opt.trim()) e[`option${i}`] = `Option ${OPTION_LETTERS[i]} is required.`;
  });
  const seen = new Set(d.options.map((o) => o.trim().toLowerCase()).filter(Boolean));
  if (seen.size !== d.options.filter((o) => o.trim()).length) {
    e.options = 'Options must all be different.';
  }
  const m = Number(d.marks);
  if (!d.marks.trim() || Number.isNaN(m) || m <= 0 || m > 100) e.marks = 'Marks must be a number between 1 and 100.';
  return e;
}

export function LmsQuestionMasterPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [questions, setQuestions] = useState<LmsQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [profileFilter, setProfileFilter] = useState('all');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [addDraft, setAddDraft] = useState<QuestionDraft>(EMPTY_DRAFT);
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});

  const [viewQ, setViewQ] = useState<LmsQuestion | null>(null);
  const [editQ, setEditQ] = useState<LmsQuestion | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editDraft, setEditDraft] = useState<QuestionDraft>(EMPTY_DRAFT);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [deleteQ, setDeleteQ] = useState<LmsQuestion | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadQuestions = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v3/lms/questions', { headers: createFapiHeaders(authToken) });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.questions)) {
        setQuestions(data.questions as LmsQuestion[]);
      } else {
        setBanner({ kind: 'err', text: fnError(data, 'Failed to load question bank.') });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading question bank.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void loadQuestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const profiles = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) if (q.profile) set.add(q.profile);
    return Array.from(set).sort();
  }, [questions]);

  const filtered = useMemo(
    () => (profileFilter === 'all' ? questions : questions.filter((q) => q.profile === profileFilter)),
    [questions, profileFilter]
  );

  const difficultyBadge = (d: string) => {
    const s = (d || 'medium').toLowerCase();
    if (s === 'easy') return 'bg-success/10 text-success';
    if (s === 'hard') return 'bg-error/10 text-error';
    return 'bg-warning/10 text-warning';
  };

  const columns: GridColumn<LmsQuestion>[] = useMemo(
    () => [
      {
        key: 'question',
        title: 'Question',
        accessor: (q) => q.question,
        render: (q) => (
          <span className="line-clamp-2 max-w-md" title={q.question}>
            {q.question}
          </span>
        ),
      },
      { key: 'profile', title: 'Profile', accessor: (q) => q.profile },
      {
        key: 'difficulty',
        title: 'Difficulty',
        accessor: (q) => q.difficulty,
        render: (q) => (
          <span className={`px-2 py-1 rounded-md font-mono text-mono-xs uppercase ${difficultyBadge(q.difficulty)}`}>
            {q.difficulty}
          </span>
        ),
      },
      {
        key: 'marks',
        title: 'Marks',
        accessor: (q) => q.marks,
        align: 'center',
        render: (q) => <span className="font-mono tabular-nums">{q.marks}</span>,
      },
      {
        key: 'correct',
        title: 'Answer',
        accessor: (q) => OPTION_LETTERS[q.correctIndex] ?? '—',
        align: 'center',
        render: (q) => (
          <span className="inline-flex min-w-8 items-center justify-center px-2 py-0.5 rounded-full bg-primary/10 text-primary font-mono text-mono-sm">
            {OPTION_LETTERS[q.correctIndex] ?? '—'}
          </span>
        ),
      },
      {
        key: 'isActive',
        title: 'Status',
        accessor: (q) => (q.isActive ? 'active' : 'inactive'),
        render: (q) => (
          <span className={`inline-flex items-center gap-1 ${q.isActive ? 'text-success' : 'text-on-surface-variant'}`}>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {q.isActive ? 'check_circle' : 'cancel'}
            </span>
            <span className="capitalize">{q.isActive ? 'Active' : 'Inactive'}</span>
          </span>
        ),
      },
    ],
    []
  );

  const openAdd = () => {
    setAddDraft(EMPTY_DRAFT);
    setAddErrors({});
    setAddOpen(true);
  };

  const submitDraft = async (isEdit: boolean) => {
    const draft = isEdit ? editDraft : addDraft;
    const validation = validateDraft(draft);
    if (isEdit) setEditErrors(validation);
    else setAddErrors(validation);
    if (Object.keys(validation).length > 0) return false;

    const payload = {
      profile: draft.profile.trim(),
      question: draft.question.trim(),
      options: draft.options.map((o) => o.trim()),
      correctIndex: draft.correctIndex,
      marks: Number(draft.marks),
      difficulty: draft.difficulty,
      isActive: draft.isActive,
    };
    const url = isEdit && editQ ? `/api/v3/lms/questions/${encodeURIComponent(editQ.id)}` : '/api/v3/lms/questions';
    const res = await fetch(url, {
      method: isEdit ? 'PATCH' : 'POST',
      headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data?.ok === false) {
      setBanner({ kind: 'err', text: fnError(data, `Failed to ${isEdit ? 'update' : 'add'} question (HTTP ${res.status}).`) });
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
        setBanner({ kind: 'ok', text: 'Question added to the bank.' });
        void loadQuestions();
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error adding question.' });
    } finally {
      setAddSaving(false);
    }
  };

  const openEdit = (q: LmsQuestion) => {
    setEditQ(q);
    setEditDraft({
      profile: q.profile,
      question: q.question,
      options: [q.options[0] ?? '', q.options[1] ?? '', q.options[2] ?? '', q.options[3] ?? ''],
      correctIndex: q.correctIndex ?? 0,
      marks: String(q.marks ?? 1),
      difficulty: q.difficulty || 'Medium',
      isActive: q.isActive ?? true,
    });
    setEditErrors({});
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setEditSaving(true);
    try {
      if (await submitDraft(true)) {
        setEditQ(null);
        setBanner({ kind: 'ok', text: 'Question updated successfully.' });
        void loadQuestions();
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error updating question.' });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!authToken || !deleteQ) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/v3/lms/questions/${encodeURIComponent(deleteQ.id)}`, {
        method: 'DELETE',
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to delete question (HTTP ${res.status}).`) });
        return;
      }
      setDeleteQ(null);
      setBanner({ kind: 'ok', text: 'Question soft-deleted. Record retained in database.' });
      void loadQuestions();
    } catch {
      setBanner({ kind: 'err', text: 'Network error deleting question.' });
    } finally {
      setDeleting(false);
    }
  };

  const QuestionForm = ({
    draft,
    setDraft,
    errs,
    idPrefix,
  }: {
    draft: QuestionDraft;
    setDraft: (d: QuestionDraft) => void;
    errs: Record<string, string>;
    idPrefix: string;
  }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
      <div className="space-y-2">
        <label className={labelCls} htmlFor={`${idPrefix}-profile`}>
          Profile / Position <span className="text-error">*</span>
        </label>
        <input
          id={`${idPrefix}-profile`}
          type="text"
          list="lms-profile-suggestions"
          maxLength={80}
          value={draft.profile}
          onChange={(e) => setDraft({ ...draft, profile: e.target.value })}
          placeholder="e.g., Embedded Engineer"
          aria-invalid={errs.profile ? true : undefined}
          className={inputCls}
        />
        <datalist id="lms-profile-suggestions">
          {PROFILE_SUGGESTIONS.map((p) => (
            <option key={p} value={p} />
          ))}
          {profiles.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {errs.profile && (
          <p role="alert" className="font-body text-body-sm text-error">{errs.profile}</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-2">
          <label className={labelCls} htmlFor={`${idPrefix}-difficulty`}>Difficulty</label>
          <select
            id={`${idPrefix}-difficulty`}
            value={draft.difficulty}
            onChange={(e) => setDraft({ ...draft, difficulty: e.target.value })}
            className={inputCls}
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className={labelCls} htmlFor={`${idPrefix}-marks`}>
            Marks <span className="text-error">*</span>
          </label>
          <input
            id={`${idPrefix}-marks`}
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            value={draft.marks}
            onChange={(e) => setDraft({ ...draft, marks: e.target.value })}
            aria-invalid={errs.marks ? true : undefined}
            className={`${inputCls} font-mono`}
          />
          {errs.marks && (
            <p role="alert" className="font-body text-body-sm text-error">{errs.marks}</p>
          )}
        </div>
      </div>
      <div className="space-y-2 sm:col-span-2">
        <label className={labelCls} htmlFor={`${idPrefix}-question`}>
          Question <span className="text-error">*</span>
        </label>
        <textarea
          id={`${idPrefix}-question`}
          rows={3}
          maxLength={2000}
          value={draft.question}
          onChange={(e) => setDraft({ ...draft, question: e.target.value })}
          aria-invalid={errs.question ? true : undefined}
          placeholder="Type the MCQ question…"
          className={`${inputCls} resize-y`}
        />
        {errs.question && (
          <p role="alert" className="font-body text-body-sm text-error">{errs.question}</p>
        )}
      </div>
      <div className="sm:col-span-2 flex flex-col gap-2">
        <span className={labelCls}>
          Options — select the radio to mark the correct answer <span className="text-error">*</span>
        </span>
        {draft.options.map((opt, i) => (
          <div key={i} className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 shrink-0 cursor-pointer" title={`Mark option ${OPTION_LETTERS[i]} as correct`}>
              <input
                type="radio"
                name={`${idPrefix}-correct`}
                checked={draft.correctIndex === i}
                onChange={() => setDraft({ ...draft, correctIndex: i })}
                className="text-primary focus:ring-primary"
                aria-label={`Option ${OPTION_LETTERS[i]} is correct`}
              />
              <span className={`inline-flex min-w-8 items-center justify-center px-2 py-0.5 rounded-full font-mono text-mono-sm ${draft.correctIndex === i ? 'bg-primary text-on-primary' : 'bg-surface-container border border-outline-variant text-on-surface-variant'}`}>
                {OPTION_LETTERS[i]}
              </span>
            </label>
            <input
              type="text"
              maxLength={500}
              value={opt}
              onChange={(e) => {
                const next = [...draft.options] as [string, string, string, string];
                next[i] = e.target.value;
                setDraft({ ...draft, options: next });
              }}
              aria-invalid={errs[`option${i}`] ? true : undefined}
              placeholder={`Option ${OPTION_LETTERS[i]}`}
              className={inputCls}
            />
          </div>
        ))}
        {errs.option0 && <p role="alert" className="font-body text-body-sm text-error">{errs.option0}</p>}
        {errs.option1 && <p role="alert" className="font-body text-body-sm text-error">{errs.option1}</p>}
        {errs.option2 && <p role="alert" className="font-body text-body-sm text-error">{errs.option2}</p>}
        {errs.option3 && <p role="alert" className="font-body text-body-sm text-error">{errs.option3}</p>}
        {errs.options && <p role="alert" className="font-body text-body-sm text-error">{errs.options}</p>}
      </div>
      <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
        <input
          type="checkbox"
          checked={draft.isActive}
          onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
          className="rounded border-outline-variant text-primary focus:ring-primary"
        />
        <span className="font-label text-label-md text-on-surface">Active (available in candidate tests)</span>
      </label>
    </div>
  );

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center max-w-lg mx-auto">
          <h2 className="text-headline-lg text-on-surface">HR Access Only</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            The LMS Question Master requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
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
          <span className="font-mono text-mono-sm text-tertiary">LMS · QUESTION MASTER</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            MCQ Question Bank
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Profile-wise question master — enter 4-option MCQs with the correct answer; candidates
            answer them in their timed Online Test after interview login.
          </p>
        </div>
        <Link
          to="/recruitment/interview-calling"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border border-primary text-primary font-label text-label-md whitespace-nowrap hover:bg-primary/10 transition-colors shrink-0"
        >
          <span>Interview Calling</span>
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_forward
          </span>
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

      {profiles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-gutter-md" role="group" aria-label="Filter by profile">
          {['all', ...profiles].map((p) => {
            const active = profileFilter === p;
            const count = p === 'all' ? questions.length : questions.filter((q) => q.profile === p).length;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setProfileFilter(p)}
                aria-pressed={active}
                className={`px-4 py-2 rounded-lg font-label text-label-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant'
                }`}
              >
                {p === 'all' ? 'All Profiles' : p}
                <span className="font-mono text-mono-sm tabular-nums opacity-80"> ({count})</span>
              </button>
            );
          })}
        </div>
      )}

      <CentralDataGrid<LmsQuestion>
        title="Question Bank"
        subtitle={`${filtered.length} question${filtered.length === 1 ? '' : 's'}`}
        icon="quiz"
        columns={columns}
        rows={filtered}
        rowKey={(q) => q.id}
        loading={loading}
        onAdd={openAdd}
        addLabel="Add Question"
        onView={(q) => setViewQ(q)}
        onEdit={openEdit}
        onDelete={(q) => setDeleteQ(q)}
        emptyTitle="Question bank is empty"
        emptyText="Add your first profile-wise MCQ — candidates will answer it in their online test."
        searchPlaceholder="Search question, profile…"
      />

      {addOpen && (
        <GridModal title="Add Question" subtitle="4-option MCQ with one correct answer" icon="quiz" onClose={() => setAddOpen(false)} wide>
          <form onSubmit={handleAdd} noValidate>
            <QuestionForm draft={addDraft} setDraft={setAddDraft} errs={addErrors} idPrefix="add-q" />
            <div className="flex items-center justify-end gap-2 pt-gutter-md">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={addSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {addSaving ? 'Adding…' : 'Add Question'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {editQ && (
        <GridModal title="Edit Question" subtitle={`${editQ.profile} · ${editQ.difficulty}`} icon="edit" onClose={() => setEditQ(null)} wide>
          <form onSubmit={handleEdit} noValidate>
            <QuestionForm draft={editDraft} setDraft={setEditDraft} errs={editErrors} idPrefix="edit-q" />
            <div className="flex items-center justify-end gap-2 pt-gutter-md">
              <button type="button" onClick={() => setEditQ(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={editSaving} className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50">
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {viewQ && (
        <GridModal title="Question Preview" subtitle={`${viewQ.profile} · ${viewQ.difficulty} · ${viewQ.marks} mark${viewQ.marks === 1 ? '' : 's'}`} icon="visibility" onClose={() => setViewQ(null)} wide>
          <p className="font-headline text-title-md text-on-surface mb-gutter-md">{viewQ.question}</p>
          <div className="flex flex-col gap-2 mb-gutter-lg">
            {viewQ.options.map((opt, i) => {
              const correct = i === viewQ.correctIndex;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${
                    correct ? 'border-success bg-success/10' : 'border-outline-variant bg-surface-container-low/50'
                  }`}
                >
                  <span className={`inline-flex min-w-8 items-center justify-center px-2 py-0.5 rounded-full font-mono text-mono-sm ${correct ? 'bg-success text-on-success' : 'bg-surface-container border border-outline-variant text-on-surface-variant'}`}>
                    {OPTION_LETTERS[i]}
                  </span>
                  <span className="font-body text-body-md text-on-surface flex-1">{opt}</span>
                  {correct && (
                    <span className="material-symbols-outlined text-success text-title-md shrink-0" aria-hidden="true">
                      check_circle
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-gutter-lg gap-y-3 font-body text-body-md border-t border-outline-variant pt-gutter-md">
            {[
              ['Profile', viewQ.profile],
              ['Difficulty', viewQ.difficulty],
              ['Marks', String(viewQ.marks)],
              ['Status', viewQ.isActive ? 'Active' : 'Inactive'],
              ['Created (UTC)', fmtDate(viewQ.createdAt)],
              ['Question UUID', viewQ.id],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex justify-end pt-gutter-md">
            <button type="button" onClick={() => setViewQ(null)} className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors">
              Close
            </button>
          </div>
        </GridModal>
      )}

      {deleteQ && (
        <GridModal title="Delete Question?" subtitle="Soft delete — record is retained in the database" icon="delete" onClose={() => setDeleteQ(null)}>
          <p className="font-body text-body-md text-on-surface-variant">
            This question will be soft-deleted and disappear from the bank and candidate tests, but{' '}
            <span className="text-on-surface font-medium">no record is removed from the database</span>.
          </p>
          <p className="font-body text-body-md text-on-surface mt-2 line-clamp-2">“{deleteQ.question}”</p>
          <div className="flex items-center justify-end gap-2 pt-gutter-md">
            <button type="button" onClick={() => setDeleteQ(null)} className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors">
              Cancel
            </button>
            <button type="button" disabled={deleting} onClick={() => void handleDelete()} className="px-5 py-2.5 rounded-md bg-error text-on-error font-label text-label-md hover:bg-error/85 transition-colors disabled:opacity-50">
              {deleting ? 'Deleting…' : 'Soft Delete Question'}
            </button>
          </div>
        </GridModal>
      )}
    </div>
  );
}
