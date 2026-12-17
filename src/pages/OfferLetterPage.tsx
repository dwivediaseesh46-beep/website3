import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface OfferLetter {
  id: string;
  candidateName: string;
  roleTitle: string;
  positionTitle?: string;
  department: string;
  location: string;
  joiningDate: string;
  offerValidUntil: string;
  ctcAnnual?: string;
  monthlyCtc?: string;
  status: string;
  terms: string[];
  issuedAt: string | null;
  hrName?: string;
  hrEmail?: string;
}

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function OfferLetterPage() {
  const { authToken, currentUser } = useSavior();

  const [offer, setOffer] = useState<OfferLetter | null>(null);
  const [loading, setLoading] = useState(false);

  const loadOffer = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v3/recruitment/my-offer', {
        headers: createFapiHeaders(authToken),
      });
      if (!res.ok) return;
      const data: any = await res.json().catch(() => ({}));
      if (data?.offer) setOffer(data.offer as OfferLetter);
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (authToken && currentUser) {
      void loadOffer();
    }
  }, [authToken, currentUser, loadOffer]);

  const roleTitle = offer?.positionTitle || offer?.roleTitle || '—';

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              SAVIOR · Offer Letter
            </span>
            <Link
              to="/recruitment-portal"
              className="font-label text-label-md text-primary hover:underline"
            >
              Recruitment Portal →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Review Your Offer Letter
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Congratulations on clearing your interview. Review every term carefully — when ready,
            confirm your acceptance digitally on the next step.
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-page-margin py-section">
        {loading ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">
            Loading your offer letter…
          </p>
        ) : !offer ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-2">
            <span className="font-headline text-title-lg text-on-surface">
              No Offer Letter Yet
            </span>
            <p className="font-body text-body-md text-on-surface-variant">
              HR issues the offer letter after your interview panel rounds are cleared. Once issued,
              it will appear here automatically — keep your candidate documents updated meanwhile.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                to="/interview-pass"
                className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
              >
                <span>Interview Pass</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/candidate-documents"
                className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
              >
                <span>Document Upload</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
              {/* Letterhead */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-primary pb-gutter-md mb-gutter-lg">
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-title-lg text-primary">STJ ELECTRONICS PVT. LTD.</span>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    Okhla Industrial Area, Phase-II, New Delhi — 110020
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">SAVIOR · Zero-Trust Workforce Intelligence</span>
                </div>
                <div className="flex flex-col items-end gap-1 font-mono text-mono-sm tabular-nums">
                  <span className={`px-2 py-1 rounded-md uppercase ${offer.status === 'accepted' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>
                    {offer.status.replace(/_/g, ' ')}
                  </span>
                  {offer.issuedAt && <span className="text-on-surface-variant">Issued: {fmtDate(offer.issuedAt)}</span>}
                  <span className="text-on-surface-variant">Ref: {offer.id}</span>
                </div>
              </div>

              <h2 className="font-headline text-headline-sm text-on-surface mb-gutter-md">
                Offer of Employment — {roleTitle}
              </h2>

              <p className="font-body text-body-md text-on-surface-variant mb-gutter-md">
                Dear <strong className="text-on-surface">{offer.candidateName || currentUser?.fullName || 'Candidate'}</strong>,
                we are pleased to offer you the position of <strong className="text-on-surface">{roleTitle}</strong> at
                STJ Electronics. Please review the details below before confirming your acceptance.
              </p>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
                {[
                  ['Position', roleTitle],
                  ['Department', offer.department || '—'],
                  ['Work Location', offer.location || '—'],
                  ['Joining Date', fmtDate(offer.joiningDate)],
                  ['Offer Valid Until', fmtDate(offer.offerValidUntil)],
                  ...(offer.ctcAnnual ? [['Annual CTC', offer.ctcAnnual] as const] : []),
                  ...(offer.monthlyCtc ? [['Monthly CTC', offer.monthlyCtc] as const] : []),
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                    <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                    <dd className="text-on-surface">{v}</dd>
                  </div>
                ))}
              </dl>

              {offer.terms && offer.terms.length > 0 && (
                <>
                  <h3 className="font-headline text-title-md text-on-surface mb-2">Terms &amp; Conditions</h3>
                  <ol className="font-body text-body-md text-on-surface-variant space-y-2 list-decimal list-inside mb-gutter-lg">
                    {offer.terms.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ol>
                </>
              )}

              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-outline-variant pt-gutter-md">
                <div className="flex flex-col gap-1 font-body text-body-sm text-on-surface-variant">
                  <span>For STJ Electronics Pvt. Ltd.</span>
                  {offer.hrName && <span className="text-on-surface font-medium">{offer.hrName}</span>}
                  {offer.hrEmail && <span className="font-mono text-mono-sm">{offer.hrEmail}</span>}
                </div>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  Digitally issued · Ref {offer.id}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 mt-gutter-lg">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-md hover:border-primary hover:text-primary transition-colors"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  print
                </span>
                <span>Print / Save PDF</span>
              </button>
              {offer.status !== 'accepted' ? (
                <Link
                  to="/offer-letter/confirm"
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                >
                  <span>Proceed to Confirmation</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-success text-on-success font-label text-label-md">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    check_circle
                  </span>
                  Offer Accepted
                </span>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}
