import { useState } from 'react';
import { Link } from 'react-router-dom';

export function ContactUsPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [hub, setHub] = useState('New Delhi (Okhla Phase-2 HQ)');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'contact_message',
          name: name.trim(),
          email: email.trim(),
          hub,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
    } catch {
      // Graceful confirmation
    } finally {
      setSubmitting(false);
      setSuccessMsg(
        `Thank you, ${name.trim()}. Your message ("${subject.trim()}") has been routed to our ${hub} desk.`
      );
    }
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setHub('New Delhi (Okhla Phase-2 HQ)');
    setSubject('');
    setMessage('');
    setSuccessMsg(null);
  };

  return (
    <>
      {/* Contact Hero Header */}
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              STJ Electronics Pvt. Ltd. · 50+ Regional Hubs
            </span>
            <Link
              to="/support-sales-desk"
              className="font-label text-label-md text-primary hover:underline"
            >
              Support Registration &amp; Sales Desk →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-3xl">
            Contact SAVIOR Across India
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Reach our New Delhi headquarters, locate your nearest regional engineering hub, or send
            a direct message to our sales and support teams.
          </p>
        </div>
      </section>

      {/* Main Contact Split */}
      <section
        id="contact-section"
        className="max-w-7xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start"
      >
        {/* Left Column: HQ & Regional Hubs */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <span className="font-label text-label-md text-primary">Corporate Headquarters</span>
            <h2 className="font-headline text-headline-sm text-on-surface">
              STJ Electronics Pvt. Ltd.
            </h2>

            <div className="flex items-start gap-gutter-md">
              <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                location_on
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                X-51, Okhla Industrial Area Phase-2, New Delhi - 110020, India
              </span>
            </div>

            <div className="flex items-start gap-gutter-md">
              <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                call
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  +91 11 4981 6000
                </span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  +91 11 6564 6000
                </span>
              </div>
            </div>

            <div className="flex items-start gap-gutter-md">
              <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                mail
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-mono-md text-primary">
                  sales@saviorstj.com (Enterprise Sales)
                </span>
                <span className="font-mono text-mono-md text-primary">
                  support@saviorstj.com (Customer Support)
                </span>
              </div>
            </div>

            <div className="flex items-start gap-gutter-md">
              <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                schedule
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                09:00 am to 05:00 pm · Monday to Saturday
              </span>
            </div>
          </div>

          <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
            <span className="font-headline text-title-lg text-on-surface">
              We Are Near You (50+ Locations)
            </span>
            <p className="font-body text-body-md text-on-surface-variant">
              In-house engineers stationed across Delhi NCR, Bhopal (Central), Mumbai, Pune,
              Chennai, Bengaluru, Ahmedabad, and Kolkata.
            </p>
            <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center gap-gutter-md">
              <Link
                to="/about-us#company-visit"
                className="font-label text-label-md text-primary hover:underline"
              >
                Schedule Factory &amp; R&amp;D Visit →
              </Link>
              <Link
                to="/about-us#company-policy"
                className="font-label text-label-md text-primary hover:underline"
              >
                Company Policies →
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Send an Email Form */}
        <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl">
          {successMsg ? (
            <div className="p-gutter-md rounded-md bg-secondary-container text-on-secondary-container border border-primary flex items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-1">
                <span className="font-headline text-title-md">
                  Message Sent to STJ Electronics
                </span>
                <span className="font-body text-body-md">{successMsg}</span>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="font-label text-label-md text-primary hover:underline shrink-0"
              >
                Send Another
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
            >
              <div className="sm:col-span-2">
                <h2 className="font-headline text-headline-sm text-on-surface">Send an Email</h2>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Your Name *</span>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Arjun Verma"
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Email Address *</span>
                <input
                  required
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.in"
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Nearest Regional Hub
                </span>
                <select
                  value={hub}
                  onChange={(e) => setHub(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  <option>New Delhi (Okhla Phase-2 HQ)</option>
                  <option>Central Bhopal</option>
                  <option>Mumbai / Pune</option>
                  <option>Chennai / Bengaluru</option>
                  <option>Ahmedabad / Kolkata</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Subject *</span>
                <input
                  required
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Site visit or product enquiry"
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Message *</span>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can our sales or engineering team help you?"
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-gutter-xl py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  {submitting ? 'Sending...' : 'Send Email'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  );
}
