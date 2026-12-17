import { useState } from 'react';
import { useSavior } from '../context/SaviorContext';

export function CRMPage() {
  const { currentUser } = useSavior();
  const [rfp, setRfp] = useState<{
    company: string;
    contactPerson: string;
    contactNumber: string;
    email: string;
    industry: string;
    state: string;
    city: string;
    locationsCount: string;
    headcount: string;
    workType: string;
    readerTechnologies: string;
    databasePlatform: string;
    hasAccessControl: string;
    hasCanteen: string;
    hasHrms: string;
    hasCctv: string;
    hasEmployeeVerification: string;
    requirements: string;
    remarks: string;
  }>({
    company: '', contactPerson: '', contactNumber: '', email: '', industry: '', state: '', city: '',
    locationsCount: '', headcount: '', workType: '', readerTechnologies: '', databasePlatform: '',
    hasAccessControl: '', hasCanteen: '', hasHrms: '', hasCctv: '', hasEmployeeVerification: '',
    requirements: '', remarks: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ text: '', type: 'success' as 'success' | 'error' });

  const handleChange = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setRfp({ ...rfp, [k]: e.target.value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v3/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'rfp_request', payload: rfp }),
      });
      if (res.ok) {
        setRfp({ company: '', contactPerson: '', contactNumber: '', email: '', industry: '', state: '', city: '',
          locationsCount: '', headcount: '', workType: '', readerTechnologies: '', databasePlatform: '',
          hasAccessControl: '', hasCanteen: '', hasHrms: '', hasCctv: '', hasEmployeeVerification: '',
          requirements: '', remarks: '', });
        setMessage({ text: 'RFP / Quotation request submitted successfully.', type: 'success' });
      } else {
        setMessage({ text: 'Failed to submit RFP request.', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error submitting RFP request.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-page-margin py-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-sm text-tertiary">CUSTOMER PORTAL</span>
          <h1 className="font-headline text-headline-lg text-on-surface">
            CRM — Request for Quotation
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Logged in as <span className="font-mono text-mono-sm text-primary">{currentUser?.fullName}</span> ({currentUser?.role}).
          </p>
        </div>
        <button
          onClick={() => setRfp({ company: '', contactPerson: '', contactNumber: '', email: '', industry: '', state: '', city: '',
            locationsCount: '', headcount: '', workType: '', readerTechnologies: '', databasePlatform: '',
            hasAccessControl: '', hasCanteen: '', hasHrms: '', hasCctv: '', hasEmployeeVerification: '',
            requirements: '', remarks: '', })}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-surface border border-outline-variant text-on-surface font-label text-label-md hover:border-primary hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-title-md">refresh</span>
          <span>Reset</span>
        </button>
      </div>

      {message.text && (
        <div
          className={`rounded-lg p-gutter-md mb-gutter-md flex items-center gap-3 ${
            message.type === 'success' ? 'bg-success-container/60 border border-success/40 text-on-success-container' : 'bg-error-container/60 border border-error/40 text-on-error-container'
          }`}
        >
          <span className={`material-symbols-outlined ${
            message.type === 'success' ? 'text-success' : 'text-error'
          }`}>{message.type === 'success' ? 'check_circle' : 'error'}</span>
          <span className="font-body text-body-md">{message.text}</span>
        </div>
      )}

      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl">
        <h2 className="font-headline text-title-lg text-on-surface mb-gutter-lg">Request for Quotation (RFQ)</h2>
        <form onSubmit={handleSubmit} className="space-y-gutter-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Company *</label>
              <input name="company" value={rfp.company} onChange={handleChange('company')} required className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Contact Person *</label>
              <input name="contactPerson" value={rfp.contactPerson} onChange={handleChange('contactPerson')} required className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Contact Number *</label>
              <input type="tel" name="contactNumber" value={rfp.contactNumber} onChange={handleChange('contactNumber')} required className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Email *</label>
              <input type="email" name="email" value={rfp.email} onChange={handleChange('email')} required className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Industry</label>
              <input name="industry" value={rfp.industry} onChange={handleChange('industry')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">State</label>
              <input name="state" value={rfp.state} onChange={handleChange('state')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">City</label>
              <input name="city" value={rfp.city} onChange={handleChange('city')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Locations Count</label>
              <input type="number" name="locationsCount" value={rfp.locationsCount} onChange={handleChange('locationsCount')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Headcount</label>
              <input type="number" name="headcount" value={rfp.headcount} onChange={handleChange('headcount')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Work Type</label>
              <input name="workType" value={rfp.workType} onChange={handleChange('workType')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Reader Technologies</label>
              <input name="readerTechnologies" value={rfp.readerTechnologies} onChange={handleChange('readerTechnologies')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
            <div className="space-y-2">
              <label className="block font-label text-label-sm text-on-surface">Database Platform</label>
              <input name="databasePlatform" value={rfp.databasePlatform} onChange={handleChange('databasePlatform')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" />
            </div>
          </div>

          <div className="space-y-gutter-md">
            <label className="block font-label text-label-sm text-on-surface text-lg">Modules Required</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
              {['Access Control', 'Canteen', 'HRMS', 'CCTV', 'Employee Verification'].map((m) => {
                const key = m.toLowerCase().replace(/\s/g, '') as keyof typeof rfp;
                return (
                  <label key={m} className="flex items-center gap-2 p-3 rounded-md border border-outline-variant bg-surface cursor-pointer hover:bg-surface-container-low transition-colors">
                    <input type="checkbox" checked={rfp[key] === 'true'} onChange={() => setRfp({ ...rfp, [key]: rfp[key] === 'true' ? '' : 'true' })} className="rounded border-outline-variant text-primary focus:ring-primary" />
                    <span className="font-body text-body-sm text-on-surface">{m}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block font-label text-label-sm text-on-surface">Requirements / Details</label>
            <textarea name="requirements" rows={4} value={rfp.requirements} onChange={handleChange('requirements')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" placeholder="Describe your requirements..." />
          </div>
          <div className="space-y-2">
            <label className="block font-label text-label-sm text-on-surface">Remarks</label>
            <textarea name="remarks" rows={3} value={rfp.remarks} onChange={handleChange('remarks')} className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none" placeholder="Any additional remarks..." />
          </div>

          <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50">
            {submitting ? 'Submitting...' : 'Submit RFP Request'}
          </button>
        </form>
      </section>
    </div>
  );
}
