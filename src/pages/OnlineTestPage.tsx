import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { GridModal } from '../components/CentralDataGrid';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface TestQuestion {
  id: string;
  question: string;
  options: string[];
}

interface TestMeta {
  id: string;
  title: string;
  profile: string;
  durationMinutes: number;
  totalQuestions: number;
  totalMarks?: number;
}

interface TestResultItem {
  questionId: string;
  selectedIndex: number | null;
  correctIndex?: number;
  isCorrect?: boolean;
}

interface TestResult {
  score?: number;
  total?: number;
  totalMarks?: number;
  correctCount?: number;
  results?: TestResultItem[];
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function fmtClock(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function OnlineTestPage() {
  const { authToken, currentUser } = useSavior();

  const [test, setTest] = useState<TestMeta | null>(null);
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<'instructions' | 'active' | 'submitted'>('instructions');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [remainingSec, setRemainingSec] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const startedAtRef = useRef<string>('');

  const loadTest = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v3/lms/my-test', {
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.test && Array.isArray(data.questions)) {
        setTest(data.test as TestMeta);
        setQuestions(data.questions as TestQuestion[]);
        setRemainingSec(Math.max(60, (Number(data.test.durationMinutes) || 15) * 60));
      } else if (res.status !== 404) {
        setBanner({
          kind: 'err',
          text:
            typeof data?.error === 'string'
              ? data.error
              : data?.error?.error || data?.message || 'Could not load your online test.',
        });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading your online test.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (authToken && currentUser) void loadTest();
  }, [authToken, currentUser, loadTest]);

  const submitTest = useCallback(
    async (auto: boolean) => {
      if (!authToken || !test) return;
      setSubmitting(true);
      setBanner(null);
      try {
        const res = await fetch('/api/v3/lms/test/submit', {
          method: 'POST',
          headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            testId: test.id,
            startedAt: startedAtRef.current || null,
            submittedAt: new Date().toISOString(),
            autoSubmitted: auto,
            answers: questions.map((q) => ({
              questionId: q.id,
              selectedIndex: answers[q.id] ?? null,
            })),
          }),
        });
        const data: any = await res.json().catch(() => ({}));
        if (!res.ok || data?.ok === false) {
          const errTxt =
            typeof data?.error === 'string'
              ? data.error
              : data?.error?.error || data?.message || `Could not submit test (HTTP ${res.status}).`;
          setBanner({ kind: 'err', text: errTxt });
          return;
        }
        if (data?.result) setResult(data.result as TestResult);
        setStage('submitted');
        setConfirmOpen(false);
      } catch {
        setBanner({ kind: 'err', text: 'Network error submitting your test.' });
      } finally {
        setSubmitting(false);
      }
    },
    [authToken, test, questions, answers]
  );

  // Countdown — auto-submit at zero.
  useEffect(() => {
    if (stage !== 'active') return;
    const t = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          void submitTest(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [stage, submitTest]);

  const startTest = () => {
    startedAtRef.current = new Date().toISOString();
    setCurrentIdx(0);
    setStage('active');
    setBanner(null);
  };

  const answeredCount = Object.keys(answers).length;
  const currentQ = questions[currentIdx] ?? null;
  const timeDanger = stage === 'active' && remainingSec <= 60;

  const resultById = new Map<string, TestResultItem>();
  if (result?.results) {
    for (const r of result.results) resultById.set(r.questionId, r);
  }
  const correctCount =
    result?.correctCount ??
    result?.results?.filter((r) => r.isCorrect).length ??
    null;

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">SAVIOR · LMS Online Test</span>
            <Link to="/recruitment-portal" className="font-label text-label-md text-primary hover:underline">
              Recruitment Portal →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Online Test — {test?.title || 'Aptitude Assessment'}
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Answer every 4-option MCQ carefully within the time limit. Your responses are recorded
            against your HR-approved application.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-page-margin py-section">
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

        {loading ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">
            Loading your online test…
          </p>
        ) : !test || questions.length === 0 ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-2 max-w-2xl mx-auto">
            <span className="font-headline text-title-lg text-on-surface">No Test Assigned Yet</span>
            <p className="font-body text-body-md text-on-surface-variant">
              HR assigns your profile-wise online test after marking you for interview. It will
              appear here automatically — meanwhile keep your Interview Pass details updated.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link to="/interview-pass" className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline">
                <span>Interview Pass</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
              </Link>
              <Link to="/candidate-documents" className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline">
                <span>Document Upload</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
              </Link>
            </div>
          </div>
        ) : stage === 'instructions' ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm max-w-2xl mx-auto">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm mb-gutter-md">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-primary uppercase">test instructions</span>
                <h2 className="font-headline text-title-lg text-on-surface">{test.title}</h2>
              </div>
              <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                quiz
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
              {[
                ['Profile', test.profile || '—'],
                ['Questions', String(questions.length)],
                ['Duration', `${test.durationMinutes} minutes`],
                ['Total Marks', test.totalMarks != null ? String(test.totalMarks) : String(questions.length)],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                  <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                  <dd className="text-on-surface">{v}</dd>
                </div>
              ))}
            </dl>
            <ul className="font-body text-body-md text-on-surface-variant space-y-2 list-disc list-inside mb-gutter-lg">
              <li>Each question has 4 options — select exactly one.</li>
              <li>Use the palette to jump between questions; green = answered.</li>
              <li>The test auto-submits when the timer reaches zero.</li>
              <li>Do not refresh or leave this page mid-test.</li>
            </ul>
            <button
              type="button"
              onClick={startTest}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
            >
              <span>Start Test</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                play_arrow
              </span>
            </button>
          </div>
        ) : stage === 'submitted' ? (
          <div className="flex flex-col gap-gutter-lg max-w-3xl mx-auto">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm text-center">
              <span className="material-symbols-outlined text-primary text-headline-lg" aria-hidden="true">
                task_alt
              </span>
              <h2 className="font-headline text-headline-md text-on-surface mt-2">Test Submitted</h2>
              <p className="font-body text-body-md text-on-surface-variant mt-2">
                {result && correctCount != null
                  ? `You answered ${correctCount} of ${questions.length} correctly${result.score != null ? ` · Score: ${result.score}${result.totalMarks != null ? ` / ${result.totalMarks}` : result.total != null ? ` / ${result.total}` : ''}` : ''}.`
                  : 'Your responses are recorded. HR will evaluate and communicate the outcome.'}
              </p>
              {result && (
                <div className="grid grid-cols-3 gap-3 mt-gutter-lg max-w-md mx-auto">
                  <div className="rounded-lg border border-success/40 bg-success/10 px-3 py-3">
                    <p className="font-headline text-headline-sm text-success tabular-nums">{correctCount ?? '—'}</p>
                    <p className="font-label text-label-sm text-on-surface-variant uppercase">Correct</p>
                  </div>
                  <div className="rounded-lg border border-error/40 bg-error/10 px-3 py-3">
                    <p className="font-headline text-headline-sm text-error tabular-nums">
                      {correctCount != null ? questions.length - correctCount : '—'}
                    </p>
                    <p className="font-label text-label-sm text-on-surface-variant uppercase">Wrong</p>
                  </div>
                  <div className="rounded-lg border border-outline-variant bg-surface-container-low px-3 py-3">
                    <p className="font-headline text-headline-sm text-on-surface tabular-nums">{questions.length}</p>
                    <p className="font-label text-label-sm text-on-surface-variant uppercase">Total</p>
                  </div>
                </div>
              )}
            </div>

            {result?.results && result.results.length > 0 && (
              <div className="flex flex-col gap-gutter-md">
                <h3 className="font-headline text-title-lg text-on-surface">Answer Review</h3>
                {questions.map((q, i) => {
                  const r = resultById.get(q.id);
                  const selected = r?.selectedIndex ?? answers[q.id] ?? null;
                  return (
                    <article key={q.id} className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-2">
                      <p className="font-body text-body-md text-on-surface">
                        <span className="font-mono text-mono-sm text-primary tabular-nums">Q{i + 1}. </span>
                        {q.question}
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {q.options.map((opt, oi) => {
                          const isCorrect = r?.correctIndex === oi;
                          const isSelected = selected === oi;
                          return (
                            <span
                              key={oi}
                              className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-body text-body-sm ${
                                isCorrect
                                  ? 'border-success bg-success/10 text-on-surface'
                                  : isSelected
                                    ? 'border-error bg-error/10 text-on-surface'
                                    : 'border-outline-variant bg-surface-container-low/50 text-on-surface-variant'
                              }`}
                            >
                              <span className="font-mono text-mono-sm shrink-0">{OPTION_LETTERS[oi]}.</span>
                              <span className="flex-1">{opt}</span>
                              {isCorrect && (
                                <span className="material-symbols-outlined text-success text-title-md shrink-0" aria-hidden="true">
                                  check_circle
                                </span>
                              )}
                              {!isCorrect && isSelected && (
                                <span className="material-symbols-outlined text-error text-title-md shrink-0" aria-hidden="true">
                                  cancel
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-start gap-gutter-xl">
            {/* Main test area */}
            <div className="flex-1 lg:w-2/3 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-gutter-sm mb-gutter-md">
                <div className="flex flex-col">
                  <span className="font-mono text-mono-sm text-primary uppercase tabular-nums">
                    QUESTION {currentIdx + 1} OF {questions.length}
                  </span>
                  <h2 className="font-headline text-title-lg text-on-surface">{test.title}</h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-mono text-mono-md tabular-nums ${
                    timeDanger ? 'bg-error text-on-error' : 'bg-surface-container-high text-on-surface'
                  }`}
                  role="timer"
                  aria-label={`Time remaining ${fmtClock(remainingSec)}`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    timer
                  </span>
                  {fmtClock(remainingSec)}
                </span>
              </div>

              <div className="h-2 rounded-full bg-surface-container-high overflow-hidden mb-gutter-lg" role="progressbar" aria-valuenow={answeredCount} aria-valuemin={0} aria-valuemax={questions.length}>
                <div
                  className="h-full bg-primary transition-all duration-state-change"
                  style={{ width: `${questions.length ? Math.round((answeredCount / questions.length) * 100) : 0}%` }}
                />
              </div>

              {currentQ && (
                <>
                  <p className="font-headline text-title-md text-on-surface mb-gutter-md">{currentQ.question}</p>
                  <div className="flex flex-col gap-2 mb-gutter-lg" role="radiogroup" aria-label="Answer options">
                    {currentQ.options.map((opt, oi) => {
                      const selected = answers[currentQ.id] === oi;
                      return (
                        <label
                          key={oi}
                          className={`flex items-center gap-3 rounded-lg border px-4 py-3 cursor-pointer transition-colors ${
                            selected
                              ? 'border-primary bg-primary/10'
                              : 'border-outline-variant bg-surface-container-low/50 hover:border-primary/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${currentQ.id}`}
                            checked={selected}
                            onChange={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: oi }))}
                            className="text-primary focus:ring-primary shrink-0"
                            aria-label={`Option ${OPTION_LETTERS[oi]}`}
                          />
                          <span className={`inline-flex min-w-8 items-center justify-center px-2 py-0.5 rounded-full font-mono text-mono-sm shrink-0 ${selected ? 'bg-primary text-on-primary' : 'bg-surface-container border border-outline-variant text-on-surface-variant'}`}>
                            {OPTION_LETTERS[oi]}
                          </span>
                          <span className="font-body text-body-md text-on-surface flex-1">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-gutter-md">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_back</span>
                  Previous
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-success text-on-success font-label text-label-md hover:bg-success/85 transition-colors disabled:opacity-50"
                >
                  <span>{submitting ? 'Submitting…' : 'Submit Test'}</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">send</span>
                </button>
                <button
                  type="button"
                  disabled={currentIdx >= questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-40 disabled:pointer-events-none"
                >
                  Next
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                </button>
              </div>
            </div>

            {/* Palette */}
            <div className="lg:w-1/3 bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg">
              <h3 className="font-headline text-title-md text-on-surface mb-1">Question Palette</h3>
              <p className="font-body text-body-sm text-on-surface-variant mb-gutter-md">
                {answeredCount} of {questions.length} answered
              </p>
              <div className="flex flex-wrap gap-2">
                {questions.map((q, i) => {
                  const answered = answers[q.id] !== undefined;
                  const current = i === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(i)}
                      aria-label={`Go to question ${i + 1}${answered ? ' (answered)' : ''}`}
                      aria-current={current ? 'true' : undefined}
                      className={`w-10 h-10 rounded-lg font-mono text-mono-md tabular-nums transition-colors ${
                        current
                          ? 'bg-primary text-on-primary ring-2 ring-primary/40'
                          : answered
                            ? 'bg-success text-on-success'
                            : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary'
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
              <ul className="mt-gutter-md flex flex-col gap-1.5 font-body text-body-sm text-on-surface-variant">
                <li className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded bg-success inline-block shrink-0" aria-hidden="true" /> Answered
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded bg-primary inline-block shrink-0 ring-2 ring-primary/40" aria-hidden="true" /> Current
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded bg-surface-container-lowest border border-outline-variant inline-block shrink-0" aria-hidden="true" /> Not answered
                </li>
              </ul>
              <p className="font-mono text-mono-xs text-on-surface-variant mt-gutter-md tabular-nums">
                Time left {fmtClock(remainingSec)} · auto-submits at 00:00
              </p>
            </div>
          </div>
        )}

        {confirmOpen && (
          <GridModal
            title="Submit Test?"
            subtitle="This action cannot be undone"
            icon="send"
            onClose={() => setConfirmOpen(false)}
          >
            <p className="font-body text-body-md text-on-surface-variant">
              You have answered <strong className="text-on-surface">{answeredCount} of {questions.length}</strong>{' '}
              questions
              {answeredCount < questions.length
                ? ` — ${questions.length - answeredCount} remaining unanswered will be scored as skipped.`
                : '.'}{' '}
              Time remaining: <span className="font-mono tabular-nums">{fmtClock(remainingSec)}</span>.
            </p>
            <div className="flex items-center justify-end gap-2 pt-gutter-md">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                Keep Attempting
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitTest(false)}
                className="px-5 py-2.5 rounded-md bg-success text-on-success font-label text-label-md hover:bg-success/85 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : 'Yes, Submit'}
              </button>
            </div>
          </GridModal>
        )}
      </section>
    </>
  );
}
