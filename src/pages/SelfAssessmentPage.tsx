import { useState, useEffect, useCallback } from 'react';
import { useSavior } from '../context/SaviorContext';
import { Link } from 'react-router-dom';

const API_BASE = '/api/v3';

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

interface SelfAssessmentResult {
  id: string;
  referenceId: string;
  customerName: string;
  contactPerson: string;
  contactNumber: string;
  email: string;
  company: string;
  industryId: string;
  industryLabel: string;
  stateId: string;
  stateLabel: string;
  cityId: string;
  cityLabel: string;
  locationsCount: number;
  locationsMode: string;
  locationDetails: string;
  headcount: number;
  headcountByLocation: string;
  workType: string;
  readerTechnologies: string;
  databasePlatform: string;
  hasAccessControl: boolean;
  hasVisitorManagement: boolean;
  hasCompanyAttendance: boolean;
  hasOwnBus: boolean;
  hasFieldStaff: boolean;
  hasContractLabour: boolean;
  hasCanteen: boolean;
  hasHrms: boolean;
  hasCctv: boolean;
  hasEmployeeVerification: boolean;
  deploymentModel: string;
  requirements: string;
  remarks: string;
  recommendedReaders: number;
  recommendedReaderType: string;
  recommendedSoftware: string;
  recommendedDatabase: string;
  recommendedWorkType: string;
  recommendationNotes: string;
  status: string;
  createdAt: string;
}

interface FapiEnvelope<T = any> {
  ok: boolean;
  data: T | null;
  error: { status: number; code: string; error: string } | null;
  meta: { apiVersion: string; interactionId: string; service: string; timestamp: string };
}

function fapiHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    'x-fapi-interaction-id':
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}`,
    ...extra,
  };
  return headers;
}

async function apiFetch<T>(path: string, opts: RequestInit = {}): Promise<{
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: fapiHeaders(opts.headers as Record<string, string>),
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
  return {
    ok: envelope.ok,
    status: res.status,
    data: envelope.data,
    error: envelope.error ? envelope.error.error : null,
  };
}

const READER_TECH_OPTIONS = [
  { value: 'face', label: 'Face Recognition', desc: 'FT2xx / FT3xx AI liveness face terminals' },
  { value: 'fingerprint', label: 'Fingerprint', desc: '88xx / 89xx biometric fingerprint readers' },
  { value: 'smartcard', label: 'Smart Card / RFID', desc: '78xx / 79xx Mifare / DESFire contactless' },
  { value: 'industrial', label: 'Industrial / IP65', desc: 'MB / MX Series rugged plant-gate readers' },
  { value: 'all', label: 'All Technologies', desc: 'Multi-tech deployment across zones' },
] as const;

const DATABASE_OPTIONS = [
  { value: 'oracle', label: 'Oracle Database', desc: 'Enterprise Oracle DB (on-prem or cloud)' },
  { value: 'mssql', label: 'Microsoft SQL Server', desc: 'MSSQL on-prem or Azure SQL' },
  { value: 'postgresql', label: 'PostgreSQL', desc: 'Open-source PostgreSQL' },
  { value: 'mysql', label: 'MySQL', desc: 'MySQL / MariaDB' },
  { value: 'sap', label: 'SAP HANA', desc: 'SAP HANA enterprise database' },
  { value: 'cloud', label: 'Cloud SQL (AWS / Azure / GCP)', desc: 'Managed cloud database' },
  { value: 'none', label: 'No Database', desc: 'File-based / local storage only' },
  { value: 'other', label: 'Other', desc: 'Custom or unspecified database' },
] as const;

const DEPLOYMENT_OPTIONS = [
  { value: 'onprem', label: 'On-Premises', desc: 'Sovereign private DC / factory LAN' },
  { value: 'saas', label: 'Enterprise SaaS', desc: 'Managed cloud (India regions)' },
] as const;

const MODULE_OPTIONS = [
  { value: 'hasCompanyAttendance', label: 'Company Attendance', desc: 'Time & attendance for employees' },
  { value: 'hasAccessControl', label: 'Access Control', desc: 'Gate / door access management' },
  { value: 'hasVisitorManagement', label: 'Visitor Management', desc: 'Visitor pass & gate entry' },
  { value: 'hasCanteen', label: 'Canteen Management', desc: 'Canteen & meal token management' },
  { value: 'hasHrms', label: 'HRMS & Payroll', desc: 'Human resource management & payroll' },
  { value: 'hasCctv', label: 'CCTV Monitoring', desc: 'CCTV surveillance & monitoring' },
  { value: 'hasEmployeeVerification', label: 'Employee Verification', desc: 'Employee background verification' },
  { value: 'hasOwnBus', label: 'Company Bus / Fleet', desc: 'Fleet & shuttle attendance' },
  { value: 'hasFieldStaff', label: 'Field Staff Tracking', desc: 'Mobile GPS field workforce' },
  { value: 'hasContractLabour', label: 'Contract Labour', desc: 'CLMS contractor gate & payroll' },
] as const;

const INDUSTRY_OPTIONS = [
  'Automotive & Manufacturing',
  'FMCG & Food Processing',
  'Textiles & Apparel',
  'Pharma & Life Sciences',
  'Steel & Metals',
  'Cement & Infrastructure',
  'Chemicals & Process',
  'Mining & Energy',
  'Real Estate & Construction',
  'Education & Universities',
  'Healthcare & Hospitals',
  'Media & Publishing',
  'Corporate & IT Services',
  'Banking & Financial Services',
  'Retail & E-Commerce',
  'Hospitality & Hotels',
  'Logistics & Warehousing',
  'Government & PSU',
  'Defense & Aerospace',
  'Other',
] as const;

const STATE_OPTIONS = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Chandigarh', 'Puducherry', 'Jammu & Kashmir', 'Ladakh',
] as const;

export function SelfAssessmentPage() {
  const { currentUser } = useSavior();
  const [masters, setMasters] = useState<AssessmentMaster[]>([]);
  const [mastersLoading, setMastersLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SelfAssessmentResult | null>(null);
  const [message, setMessage] = useState({ text: '', type: 'success' as 'success' | 'error' });

  const [locationsMode, setLocationsMode] = useState<'single' | 'multi'>('single');
  const [headcountByLocation, setHeadcountByLocation] = useState('');

  const [form, setForm] = useState({
    customerName: '',
    contactPerson: '',
    company: '',
    industry: '',
    contactNumber: '',
    email: '',
    state: '',
    city: '',
    locationsCount: 1,
    headcount: 0,
    workType: '',
    readerTechnologies: [] as string[],
    databasePlatform: '',
    hasCompanyAttendance: false,
    hasAccessControl: false,
    hasVisitorManagement: false,
    hasOwnBus: false,
    hasFieldStaff: false,
    hasContractLabour: false,
    hasCanteen: false,
    hasHrms: false,
    hasCctv: false,
    hasEmployeeVerification: false,
    deploymentModel: 'onprem',
    requirements: '',
    remarks: '',
  });

  useEffect(() => {
    void loadMasters();
  }, []);

  const loadMasters = useCallback(async () => {
    setMastersLoading(true);
    const { ok, data, error } = await apiFetch<{ masters: AssessmentMaster[]; count: number }>(
      '/assessment/masters?active=true',
      {}
    );
    if (ok && data?.masters) {
      setMasters(data.masters);
    } else {
      setMessage({ text: error || 'Failed to load master data.', type: 'error' });
    }
    setMastersLoading(false);
  }, []);

  const industryMasters = masters.filter((m) => m.category === 'industry');
  const stateMasters = masters.filter((m) => m.category === 'state');

  const toggleTech = (value: string) => {
    setForm((prev) => {
      const next = [...prev.readerTechnologies];
      if (next.includes(value)) {
        return { ...prev, readerTechnologies: next.filter((v) => v !== value) };
      }
      return { ...prev, readerTechnologies: [...next, value] };
    });
  };

  const toggleModule = (key: 'hasCompanyAttendance' | 'hasAccessControl' | 'hasVisitorManagement' | 'hasCanteen' | 'hasHrms' | 'hasCctv' | 'hasEmployeeVerification' | 'hasOwnBus' | 'hasFieldStaff' | 'hasContractLabour') => {
    setForm((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChange = (key: string, value: string | number | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        customerName: form.customerName.trim(),
        contactPerson: form.contactPerson.trim(),
        contactNumber: form.contactNumber.trim(),
        email: form.email.trim().toLowerCase(),
        company: form.company.trim(),
        industryId: '',
        industryLabel: form.industry,
        stateId: '',
        stateLabel: form.state,
        cityId: '',
        cityLabel: form.city,
        locationsCount: form.locationsCount,
        locationsMode,
        locationDetails: '',
        headcount: form.headcount,
        headcountByLocation,
        workType: form.workType,
        readerTechnologies: form.readerTechnologies.join(','),
        databasePlatform: form.databasePlatform,
        hasAccessControl: form.hasAccessControl,
        hasVisitorManagement: form.hasVisitorManagement,
        hasCompanyAttendance: form.hasCompanyAttendance,
        hasOwnBus: form.hasOwnBus,
        hasFieldStaff: form.hasFieldStaff,
        hasContractLabour: form.hasContractLabour,
        hasCanteen: form.hasCanteen,
        hasHrms: form.hasHrms,
        hasCctv: form.hasCctv,
        hasEmployeeVerification: form.hasEmployeeVerification,
        deploymentModel: form.deploymentModel,
        requirements: form.requirements.trim(),
        remarks: form.remarks.trim(),
      };
      const { ok, status, data, error } = await apiFetch<{
        ok: boolean;
        id: string;
        referenceId: string;
        assessment: SelfAssessmentResult;
      }>('/self-assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (ok && data?.assessment) {
        setSubmitted(data.assessment);
        setMessage({
          text: `Self-assessment submitted. Reference #${data.referenceId}`,
          type: 'success',
        });
      } else {
        setMessage({ text: error || 'Failed to submit self-assessment.', type: 'error' });
      }
    } catch {
      setMessage({ text: 'Network error submitting self-assessment.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm({
      customerName: '',
      contactPerson: '',
      contactNumber: '',
      email: '',
      company: '',
      industry: '',
      state: '',
      city: '',
      locationsCount: 1,
      headcount: 0,
      workType: '',
      readerTechnologies: [],
      databasePlatform: '',
      hasCompanyAttendance: false,
      hasAccessControl: false,
      hasVisitorManagement: false,
      hasOwnBus: false,
      hasFieldStaff: false,
      hasContractLabour: false,
      hasCanteen: false,
      hasHrms: false,
      hasCctv: false,
      hasEmployeeVerification: false,
      deploymentModel: 'onprem',
      requirements: '',
      remarks: '',
    });
    setLocationsMode('single');
    setHeadcountByLocation('');
    setSubmitted(null);
    setMessage({ text: '', type: 'success' });
  };

  const techSelected = (v: string) => form.readerTechnologies.includes(v);

  if (submitted) {
    return (
      <div className="max-w-5xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-gutter-xl shadow-sm">
          <div className="flex items-center justify-between mb-gutter-lg">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-success-container flex items-center justify-center">
                <span className="material-symbols-outlined text-success text-title-lg">
                  check_circle
                </span>
              </div>
              <div>
                <span className="font-mono text-mono-xs text-tertiary uppercase tracking-wider">
                  ASSESSMENT COMPLETE
                </span>
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                  Recommendation Ready
                </h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  Your self-assessment has been recorded and a smart recommendation has been generated.
                </p>
              </div>
            </div>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-mono-xs bg-primary/10 text-primary border border-primary/40"
            >
              <span className="material-symbols-outlined text-[10px]">info</span>
              {submitted.status}
            </span>
          </div>

          <div className="bg-success-container/60 border border-success/40 rounded-lg p-gutter-md mb-gutter-lg">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-success">format_quote</span>
              <span className="font-mono text-mono-sm text-on-success-container">
                Reference #{submitted.referenceId} &bull; {submitted.customerName}
              </span>
            </div>
          </div>

          {/* Recommendation Cards */}
          <section className="grid grid-cols-1 md:grid-cols-4 gap-gutter-lg mb-gutter-lg">
            <RecommendationCard
              title="Readers Required"
              value={submitted.recommendedReaders}
              sub={submitted.recommendedReaderType}
              icon="add_circle"
              accent="blue"
            />
            <RecommendationCard
              title="Software Required"
              value={submitted.recommendedSoftware}
              sub={submitted.recommendedWorkType}
              icon="construction"
              accent="purple"
            />
            <RecommendationCard
              title="Database"
              value={submitted.recommendedDatabase || 'Not specified'}
              sub={submitted.deploymentModel === 'saas' ? 'Cloud SaaS' : 'On-Premises'}
              icon="database"
              accent="teal"
            />
            <RecommendationCard
              title="Locations"
              value={submitted.locationsCount}
              sub={submitted.locationsMode === 'multi' ? 'Multi-site' : 'Single site'}
              icon="location_on"
              accent="amber"
            />
          </section>

          <section className="bg-surface-container-low border border-outline-variant rounded-lg p-gutter-lg mb-gutter-lg">
            <h2 className="font-headline text-title-lg text-on-surface mb-gutter-md flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-title-md">assessment</span>
              Assessment Summary
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg text-sm">
              <div className="space-y-3">
                <SummaryRow label="Customer Name" value={submitted.customerName} />
                <SummaryRow label="Contact Person" value={submitted.contactPerson} />
                <SummaryRow label="Contact Number" value={submitted.contactNumber} />
                <SummaryRow label="Email ID" value={submitted.email} />
                <SummaryRow label="Company" value={submitted.company || '—'} />
                <SummaryRow label="Industry" value={submitted.industryLabel || '—'} />
                <SummaryRow label="State" value={submitted.stateLabel || '—'} />
                <SummaryRow label="City" value={submitted.cityLabel || '—'} />
              </div>
              <div className="space-y-3">
                <SummaryRow label="Locations" value={`${submitted.locationsCount} (${submitted.locationsMode})`} />
                <SummaryRow label="Headcount" value={String(submitted.headcount)} />
                <SummaryRow label="Work Type" value={submitted.workType || '—'} />
                <SummaryRow label="Reader Tech" value={submitted.readerTechnologies || '—'} />
                <SummaryRow label="Database" value={submitted.databasePlatform || '—'} />
                <SummaryRow label="Deployment" value={submitted.deploymentModel === 'saas' ? 'Enterprise SaaS' : 'On-Premises'} />
                <SummaryRow
                  label="Modules"
                  value={[
                    submitted.hasCompanyAttendance ? 'Company Attendance' : null,
                    submitted.hasAccessControl ? 'Access Control' : null,
                    submitted.hasVisitorManagement ? 'Visitor Management' : null,
                    submitted.hasCanteen ? 'Canteen Management' : null,
                    submitted.hasHrms ? 'HRMS & Payroll' : null,
                    submitted.hasCctv ? 'CCTV Monitoring' : null,
                    submitted.hasEmployeeVerification ? 'Employee Verification' : null,
                    submitted.hasOwnBus ? 'Company Bus / Fleet' : null,
                    submitted.hasFieldStaff ? 'Field Staff Tracking' : null,
                    submitted.hasContractLabour ? 'Contract Labour' : null,
                  ].filter(Boolean).join(', ') || '—'}
                />
              </div>
            </div>
            {submitted.requirements && (
              <div className="mt-gutter-md pt-gutter-md border-t border-outline-variant">
                <span className="font-mono text-mono-xs text-tertiary uppercase tracking-wider block mb-1">
                  Requirements
                </span>
                <p className="font-body text-body-sm text-on-surface-variant whitespace-pre-wrap">
                  {submitted.requirements}
                </p>
              </div>
            )}
            {submitted.remarks && (
              <div className="mt-gutter-md pt-gutter-md border-t border-outline-variant">
                <span className="font-mono text-mono-xs text-tertiary uppercase tracking-wider block mb-1">
                  Remarks
                </span>
                <p className="font-body text-body-sm text-on-surface-variant whitespace-pre-wrap">
                  {submitted.remarks}
                </p>
              </div>
            )}
            <div className="mt-gutter-md pt-gutter-md border-t border-outline-variant">
              <span className="font-mono text-mono-xs text-tertiary uppercase tracking-wider block mb-1">
                AI Recommendation Notes
              </span>
              <div className="bg-warning-container/60 border border-warning/40 rounded-lg p-gutter-md">
                <p className="font-body text-body-sm text-on-warning-container whitespace-pre-wrap">
                  {submitted.recommendationNotes}
                </p>
              </div>
            </div>
          </section>

          <div className="flex items-center gap-3">
            <button
              onClick={resetForm}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-surface border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container-low transition-colors"
            >
              Submit Another
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-page-margin py-section">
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

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-xs text-tertiary uppercase tracking-wider">
            CUSTOMER SELF-ASSESSMENT
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Solution Sizing Assessment
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-2 max-w-xl">
            Tell us about your organization. SAVIOR will recommend readers, software, database,
            and deployment based on your scale and requirements.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-md hover:border-primary hover:text-primary transition-colors"
        >
          <span>Back to Home</span>
        </Link>
      </div>

      {mastersLoading ? (
        <div className="flex justify-center py-24">
          <span className="font-mono text-mono-sm text-on-surface-variant">Loading master data...</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-gutter-xl shadow-sm">
          {/* Step 1: Customer & Contact */}
          <section className="mb-gutter-xl">
            <div className="flex items-center gap-2 mb-gutter-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-mono text-mono-xs">
                1
              </div>
              <h2 className="font-headline text-title-lg text-on-surface">Customer &amp; Contact Details</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-lg">
              <FormField
                label="Contact Person"
                required
                value={form.contactPerson}
                onChange={(e) => handleChange('contactPerson', e.target.value)}
                placeholder="Contact person name"
              />
              <FormField
                label="Contact Number"
                required
                type="tel"
                value={form.contactNumber}
                onChange={(e) => handleChange('contactNumber', e.target.value)}
                placeholder="+91 98765 43210"
              />
              <FormField
                label="Email ID"
                required
                type="email"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                placeholder="email@company.com"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-lg mt-gutter-lg">
              <FormField
                label="Company / Organization"
                value={form.company}
                onChange={(e) => handleChange('company', e.target.value)}
                placeholder="Company name"
              />
              <FormField
                label="Industry"
                required
                value={form.industry}
                onChange={(e) => handleChange('industry', e.target.value)}
              >
                <option value="">Select industry</option>
                {industryMasters.map((m) => (
                  <option key={m.id} value={m.label}>
                    {m.label}
                  </option>
                ))}
                {INDUSTRY_OPTIONS.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </FormField>
              <FormField
                label="State"
                required
                value={form.state}
                onChange={(e) => handleChange('state', e.target.value)}
              >
                <option value="">Select state</option>
                {stateMasters.map((m) => (
                  <option key={m.id} value={m.label}>
                    {m.label}
                  </option>
                ))}
                {STATE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </FormField>
              <FormField
                label="City / District"
                value={form.city}
                onChange={(e) => handleChange('city', e.target.value)}
                placeholder="City or district"
              />
            </div>
          </section>

          {/* Step 2: Scale & Locations */}
          <section className="mb-gutter-xl">
            <div className="flex items-center gap-2 mb-gutter-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-mono text-mono-xs">
                2
              </div>
              <h2 className="font-headline text-title-lg text-on-surface">Scale &amp; Locations</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              <div className="space-y-2">
                <label className="block font-label text-label-sm text-on-surface">
                  Number of Locations
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setLocationsMode('single')}
                    className={`flex-1 py-2 rounded-lg border font-label text-label-sm transition-colors ${
                      locationsMode === 'single'
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface border-outline-variant text-on-surface hover:border-primary'
                    }`}
                  >
                    Single Location
                  </button>
                  <button
                    onClick={() => setLocationsMode('multi')}
                    className={`flex-1 py-2 rounded-lg border font-label text-label-sm transition-colors ${
                      locationsMode === 'multi'
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface border-outline-variant text-on-surface hover:border-primary'
                    }`}
                  >
                    Multiple Locations
                  </button>
                </div>
              </div>
              <FormField
                label="Locations Count"
                type="number"
                min="1"
                value={String(form.locationsCount)}
                onChange={(e) => handleChange('locationsCount', Number(e.target.value) || 1)}
                placeholder="1"
              />
              <FormField
                label="Total Headcount (Users)"
                type="number"
                min="0"
                value={String(form.headcount)}
                onChange={(e) => handleChange('headcount', Number(e.target.value) || 0)}
                placeholder="e.g. 500"
              />
            </div>
            {locationsMode === 'multi' && (
              <div className="mt-gutter-lg">
                <div className="space-y-2 mb-gutter-md">
                  <label className="block font-label text-label-sm text-on-surface">
                    Headcount by Location
                  </label>
                  <p className="font-mono text-mono-xs text-on-surface-variant">
                    Comma-separated headcount per location (e.g. 120, 80, 150)
                  </p>
                </div>
                <input
                  type="text"
                  value={headcountByLocation}
                  onChange={(e) => setHeadcountByLocation(e.target.value)}
                  placeholder="120, 80, 150"
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            )}
          </section>

          {/* Step 3: Reader Technology */}
          <section className="mb-gutter-xl">
            <div className="flex items-center gap-2 mb-gutter-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-mono text-mono-xs">
                3
              </div>
              <h2 className="font-headline text-title-lg text-on-surface">Reader Technology</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Select the reader technologies you are interested in.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              {READER_TECH_OPTIONS.map((tech) => (
                <button
                  key={tech.value}
                  type="button"
                  onClick={() => toggleTech(tech.value)}
                  className={`flex flex-col items-center gap-2 p-3.5 rounded-lg border transition-all duration-200 ${
                    techSelected(tech.value)
                      ? 'bg-primary border-primary text-on-primary shadow-sm'
                      : 'bg-surface border-outline-variant text-on-surface hover:border-primary hover:bg-surface-container-low'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-lg">
                    {tech.value === 'face' ? 'face' : tech.value === 'fingerprint' ? 'fingerprint' : tech.value === 'smartcard' ? 'credit_card' : tech.value === 'industrial' ? 'factory' : 'layers'}
                  </span>
                  <span className="font-label text-label-md font-medium">{tech.label}</span>
                  <span className="font-mono text-mono-xs text-on-surface-variant/70">{tech.desc}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Step 4: Database */}
          <section className="mb-gutter-xl">
            <div className="flex items-center gap-2 mb-gutter-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-mono text-mono-xs">
                4
              </div>
              <h2 className="font-headline text-title-lg text-on-surface">Database Platform</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-gutter-md">
              {DATABASE_OPTIONS.map((db) => (
                <button
                  key={db.value}
                  type="button"
                  onClick={() => handleChange('databasePlatform', db.value)}
                  className={`flex flex-col items-start gap-1 p-3 rounded-lg border transition-all duration-200 ${
                    form.databasePlatform === db.value
                      ? 'bg-primary border-primary text-on-primary shadow-sm'
                      : 'bg-surface border-outline-variant text-on-surface hover:border-primary hover:bg-surface-container-low'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md mb-1">storage</span>
                  <span className="font-label text-label-md font-medium">{db.label}</span>
                  <span className="font-mono text-mono-xs text-on-surface-variant/70">{db.desc}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Step 5: Required Modules */}
          <section className="mb-gutter-xl">
            <div className="flex items-center gap-2 mb-gutter-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-mono text-mono-xs">
                5
              </div>
              <h2 className="font-headline text-title-lg text-on-surface">Required Modules</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Select all applications you need.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              {MODULE_OPTIONS.map((mod) => {
                const checked = form[mod.value as keyof typeof form];
                return (
                  <button
                    key={mod.value}
                    type="button"
                    onClick={() => toggleModule(mod.value as any)}
                    className={`flex items-start gap-2 p-3 rounded-lg border transition-all duration-200 ${
                      checked
                        ? 'bg-primary border-primary text-on-primary shadow-sm'
                        : 'bg-surface border-outline-variant text-on-surface hover:border-primary hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-title-lg">
                        {mod.value === 'hasCompanyAttendance' ? 'schedule' : mod.value === 'hasAccessControl' ? 'door_front' : mod.value === 'hasVisitorManagement' ? 'person_add' : mod.value === 'hasOwnBus' ? 'directions_bus' : mod.value === 'hasFieldStaff' ? 'person_pin' : 'groups'}
                      </span>
                      <span className="font-label text-label-md font-medium">{mod.label}</span>
                    </div>
                    <span className="font-mono text-mono-xs text-on-surface-variant/70 ml-auto">{mod.desc}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 6: Deployment & Remarks */}
          <section className="mb-gutter-xl">
            <div className="flex items-center gap-2 mb-gutter-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-mono text-mono-xs">
                6
              </div>
              <h2 className="font-headline text-title-lg text-on-surface">Deployment &amp; Remarks</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <div className="space-y-3">
                <label className="block font-label text-label-sm text-on-surface">
                  Deployment Model
                </label>
                <div className="flex gap-2">
                  {DEPLOYMENT_OPTIONS.map((dep) => (
                    <button
                      key={dep.value}
                      type="button"
                      onClick={() => handleChange('deploymentModel', dep.value)}
                      className={`flex-1 py-2 rounded-lg border font-label text-label-sm transition-colors ${
                        form.deploymentModel === dep.value
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface border-outline-variant text-on-surface hover:border-primary hover:bg-surface-container-low'
                      }`}
                    >
                      {dep.label}
                    </button>
                  ))}
                </div>
                <p className="font-mono text-mono-xs text-on-surface-variant/70">
                  {form.deploymentModel === 'saas'
                    ? 'Managed cloud SaaS hosted in DPDP-compliant Indian data centers.'
                    : 'Sovereign private DC / factory LAN with zero external telemetry.'}
                </p>
              </div>
              <div className="space-y-3">
                <label className="block font-label text-label-sm text-on-surface">
                  Remarks / Additional Notes
                </label>
                <textarea
                  value={form.remarks}
                  onChange={(e) => handleChange('remarks', e.target.value)}
                  rows={3}
                  placeholder="Any special requirements, compliance needs, or timeline..."
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          </section>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-8 py-4 rounded-lg bg-primary text-on-primary font-label text-label-lg whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? 'Generating Recommendation...' : 'Get Smart Recommendation'}
          </button>

          <p className="font-mono text-mono-xs text-on-surface-variant text-center mt-gutter-md">
            Processed under DPDP Act 2023 compliance &bull; Master data managed in Enterprise Settings
          </p>
        </form>
      )}
    </div>
  );
}

function RecommendationCard({
  title,
  value,
  sub,
  icon,
  accent,
}: {
  title: string;
  value: string | number;
  sub: string;
  icon: string;
  accent: 'blue' | 'purple' | 'teal' | 'amber';
}) {
  const accentClasses: Record<string, string> = {
    blue: 'bg-primary/10 border-primary/40 text-primary',
    purple: 'bg-tertiary-container/20 border-tertiary/40 text-tertiary',
    teal: 'bg-primary/10 border-primary/40 text-primary',
    amber: 'bg-warning-container/60 border-warning/40 text-warning',
  };
  const cls = accentClasses[accent];
  return (
    <div className={`rounded-lg border p-gutter-md ${cls}`}>
      <div className="flex items-center gap-2 mb-2">
        <span className="material-symbols-outlined text-title-md">{icon}</span>
        <span className="font-mono text-mono-xs text-on-surface-variant/60 uppercase tracking-wider">
          {title}
        </span>
      </div>
      <div className="font-headline text-headline-md text-on-surface">{value}</div>
      <span className="font-mono text-mono-sm text-on-surface-variant">{sub}</span>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-outline-variant/50 py-1.5">
      <span className="font-mono text-mono-sm text-on-surface-variant">{label}</span>
      <span className="font-body text-body-sm text-on-surface">{value}</span>
    </div>
  );
}

function FormField({
  label,
  required = false,
  value,
  onChange,
  placeholder,
  type = 'text',
  min,
  max,
  children,
}: {
  label: string;
  required?: boolean;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  placeholder?: string;
  type?: string;
  min?: string;
  max?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="flex items-center gap-1 font-label text-label-sm text-on-surface">
        {label}
        {required && <span className="text-error">*</span>}
      </label>
      {type === 'select' || children ? (
        <select
          value={value}
          onChange={onChange as (e: React.ChangeEvent<HTMLSelectElement>) => void}
          className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
        >
          {children}
        </select>
      ) : type === 'textarea' ? (
        <textarea
          value={value}
          onChange={onChange as (e: React.ChangeEvent<HTMLTextAreaElement>) => void}
          placeholder={placeholder}
          rows={2}
          className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={onChange as (e: React.ChangeEvent<HTMLInputElement>) => void}
          placeholder={placeholder}
          className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
        />
      )}
    </div>
  );
}
