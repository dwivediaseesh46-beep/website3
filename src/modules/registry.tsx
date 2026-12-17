import { lazy, type ComponentType } from 'react';

/**
 * ========================================================================
 * SAVIOR Module Registry — plug & play application architecture
 * ========================================================================
 *
 * ONE central list drives: routes (lazy-loaded), header menus (ops
 * dropdowns + candidate menu) and the recruitment role-redirect allowlist.
 *
 * To PLUG IN a new module:
 *   1. Create the page component under src/pages/.
 *   2. Add ONE entry below (id, path, lazy component, access, menu meta).
 *   — No edits needed in App.tsx or Header.tsx.
 *
 * To UNPLUG a module:
 *   - Set `enabled: false` on its entry, or add its id to the
 *     VITE_DISABLED_MODULES env var (comma-separated).
 *   Disabled modules vanish from routes AND menus instantly.
 *
 * Access levels:
 *   public    — visible without login
 *   any       — auth shell pages (e.g. Employee Zone login surface)
 *   candidate — recruitment-role candidates (redirect allowlist)
 *   ops       — TenantAdmin / Admin / Approver (header ops dropdowns)
 *   customer  — customer-role portal users
 *   vendor    — vendor-role portal users
 *   visitor   — visitor-role pass holders
 * ========================================================================
 */

export type ModuleAccess = 'public' | 'any' | 'candidate' | 'ops' | 'customer' | 'vendor' | 'visitor';

export interface AppModule {
  id: string;
  path: string;
  access: ModuleAccess;
  component?: ComponentType<any>;
  label?: string;
  desc?: string;
  opsGroup?: string;
  candidateMenu?: boolean;
  marketingMenus?: string[];
  menuOrders?: Record<string, number>;
  mobileMenu?: boolean;
  mobileOrder?: number;
  mobileLabel?: string;
  crmLabel?: string;
  forms?: { id: string; label: string }[];
  order?: number;
  enabled?: boolean;
}

export const OPS_GROUPS: { key: string; label: string }[] = [
  { key: 'administration', label: 'Administration' },
  { key: 'recruitment-ops', label: 'Recruitment Operations' },
  { key: 'visitor-ops', label: 'Visitor' },
  { key: 'crm-ops', label: 'CRM' },
  { key: 'operation', label: 'Operation' },
  { key: 'tour-travel', label: 'Tour & Travel' },
  { key: 'chatbot', label: 'Chatbot' },
  { key: 'training', label: 'Training' },
  { key: 'lms', label: 'LMS' },
];

const DISABLED_MODULES = new Set<string>(
  ((import.meta.env.VITE_DISABLED_MODULES as string | undefined) ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

export function isModuleEnabled(m: AppModule): boolean {
  return m.enabled !== false && !DISABLED_MODULES.has(m.id);
}

export function enabledModules(): AppModule[] {
  return MODULES.filter(isModuleEnabled);
}

/** Candidate (recruitment) route allowlist for RoleRedirect. */
export function candidatePaths(): string[] {
  return enabledModules()
    .filter((m) => m.access === 'candidate' && m.component)
    .map((m) => m.path);
}

const page = <T extends object>(factory: () => Promise<T>, key: keyof T) =>
  lazy(async () => {
    const mod = await factory();
    return { default: mod[key] as ComponentType<any> };
  });

export const MODULES: AppModule[] = [
  // ---------------------------------------------------------- Public pages
  { id: 'home', path: '/', access: 'public', component: page(() => import('../pages/HomePage'), 'HomePage') },
  { id: 'all-modules', path: '/all-modules', access: 'public', component: page(() => import('../pages/AllModulesPage'), 'AllModulesPage'), mobileMenu: true, mobileOrder: 5, label: 'All Modules', desc: 'Complete registry of all modules and forms' },
  { id: 'ai-catalog', path: '/ai-solutions-catalog', access: 'public', component: page(() => import('../pages/AiSolutionsCatalogPage'), 'AiSolutionsCatalogPage'), marketingMenus: ['solutions'], menuOrders: { solutions: 20 }, mobileMenu: true, mobileOrder: 30, label: 'AI & ZTA Software Suite', desc: 'Time Office, Payroll, CLMS, AERM, Orbit, FAME, CCTV Attendance & HRMS Hire-to-Retire', crmLabel: 'SAVIOR ZTA Application Suite' },
  { id: 'readers-catalog', path: '/readers-catalog', access: 'public', component: page(() => import('../pages/ReadersCatalogPage'), 'ReadersCatalogPage'), marketingMenus: ['solutions'], menuOrders: { solutions: 10 }, label: 'Biometric Readers & Hardware', desc: 'FT-1xxx/FT2xx/FT3xx Face, 8xxx/88xx/89xx Fingerprint, 7xxx/78xx/79xx Turnstile & Industrial MB/MX', crmLabel: 'Biometric Readers & Hardware' },
  { id: 'case-studies', path: '/solutions-case-studies', access: 'public', component: page(() => import('../pages/SolutionsCaseStudiesPage'), 'SolutionsCaseStudiesPage'), marketingMenus: ['solutions'], menuOrders: { solutions: 30 }, mobileMenu: true, mobileOrder: 40, mobileLabel: 'Case Studies', label: 'Industry Case Studies', desc: 'Automotive, Mining, Pharma & Campus deployments' },
  { id: 'clients', path: '/clients-solutions', access: 'public', component: page(() => import('../pages/ClientsSolutionsPage'), 'ClientsSolutionsPage'), mobileMenu: true, mobileOrder: 50, label: 'Enterprise Clients' },
  { id: 'about', path: '/about-us', access: 'public', component: page(() => import('../pages/AboutUsPage'), 'AboutUsPage'), marketingMenus: ['company'], menuOrders: { company: 10 }, mobileMenu: true, mobileOrder: 10, label: 'About & Heritage', desc: 'STJ Electronics Pvt. Ltd. · Since 1984' },
  { id: 'amc-portal', path: '/amc-support-portal', access: 'public', component: page(() => import('../pages/AmcSupportPortalPage'), 'AmcSupportPortalPage'), marketingMenus: ['support'], menuOrders: { support: 10 }, mobileMenu: true, mobileOrder: 90, label: 'AMC Support Portal', desc: 'Verify coverage & dispatch regional engineers' },
  { id: 'careers', path: '/careers', access: 'public', component: page(() => import('../pages/CareersPage'), 'CareersPage'), marketingMenus: ['recruitment'], menuOrders: { recruitment: 10 }, mobileMenu: true, mobileOrder: 70, label: 'Opening', desc: 'Open engineering, sales & field positions', forms: [{ id: 'candidate-application', label: 'Candidate Application Form' }] },
  { id: 'support-desk', path: '/support-sales-desk', access: 'public', component: page(() => import('../pages/SupportSalesDeskPage'), 'SupportSalesDeskPage'), marketingMenus: ['support'], menuOrders: { support: 20 }, mobileMenu: true, mobileOrder: 100, mobileLabel: 'Support & Sales Desk', label: 'Sales & Registration Desk', desc: 'Hardware registration & enterprise quotes' },
  { id: 'contact', path: '/contact-us', access: 'public', component: page(() => import('../pages/ContactUsPage'), 'ContactUsPage'), marketingMenus: ['support', 'contact'], menuOrders: { support: 30, contact: 40 }, mobileMenu: true, mobileOrder: 110, mobileLabel: 'Contact Us', label: 'Contact & Regional Hubs', desc: 'Okhla HQ & 50+ Pan-India service locations' },
  { id: 'self-assessment', path: '/self-assessment', access: 'public', component: page(() => import('../pages/SelfAssessmentPage'), 'SelfAssessmentPage'), marketingMenus: ['solutions'], menuOrders: { solutions: 40 }, mobileMenu: true, mobileOrder: 60, label: 'Self-Assessment Sizing', desc: 'Calculate reader counts, database & software stack' },
  { id: 'leadership', path: '/leadership', access: 'public', component: page(() => import('../pages/LeadershipPage'), 'LeadershipPage'), marketingMenus: ['company'], menuOrders: { company: 20 }, mobileMenu: true, mobileOrder: 20, label: 'Leadership', desc: 'Board of Directors & Executive Team' },
  { id: 'leadership-profile', path: '/leadership/:id', access: 'public', component: page(() => import('../pages/LeadershipProfilePage'), 'LeadershipProfilePage') },

  // ---------------------------------------------------------- Auth shells & portals
  { id: 'employee-zone', path: '/employee-zone', access: 'any', component: page(() => import('../pages/EmployeeZonePage'), 'EmployeeZonePage'), marketingMenus: ['company'], menuOrders: { company: 30 }, mobileMenu: true, mobileOrder: 80, label: 'Employee Zone', desc: 'Staff portal, media hub & HR workbench' },
  { id: 'visitor-pass', path: '/visitor-pass', access: 'visitor', component: page(() => import('../pages/VisitorPassPortalPage'), 'VisitorPassPortalPage'), marketingMenus: ['contact'], menuOrders: { contact: 30 }, mobileMenu: true, mobileOrder: 140, mobileLabel: 'Visitor Pass', label: 'Visitor Pass Portal', desc: 'Visitor pass entry form & visitor sign-in', forms: [
      { id: 'visitor-request', label: 'Visitor Pass Request Form' },
      { id: 'visitor-confirm', label: 'Visitor Confirmation Form' },
    ] },
  { id: 'crm', path: '/crm', access: 'customer', component: page(() => import('../pages/CRMPage'), 'CRMPage') },
  { id: 'customer-portal', path: '/customer', access: 'public', component: page(() => import('../pages/CustomerPortalPage'), 'CustomerPortalPage'), marketingMenus: ['contact'], menuOrders: { contact: 20 }, mobileMenu: true, mobileOrder: 130, label: 'Customer Portal', desc: 'Customer registration & customer sign-in', crmLabel: 'Customer Portal', forms: [{ id: 'customer-register', label: 'Customer Registration Form' }] },
  { id: 'vendor-portal', path: '/vendor', access: 'public', component: page(() => import('../pages/VendorPortalPage'), 'VendorPortalPage'), marketingMenus: ['contact'], menuOrders: { contact: 10 }, mobileMenu: true, mobileOrder: 120, label: 'Vendor Portal', desc: 'Vendor registration & vendor login', crmLabel: 'Vendor Portal' },
  { id: 'vendor-register', path: '/vendor/register', access: 'public', component: page(() => import('../pages/VendorRegistrationPage'), 'VendorRegistrationPage'), forms: [{ id: 'vendor-register', label: 'Vendor Registration Form' }] },
  { id: 'vendor-login', path: '/vendor/login', access: 'public', component: page(() => import('../pages/VendorLoginPage'), 'VendorLoginPage') },

  // ---------------------------------------------------------- Ops: Administration
  {
    id: 'settings', path: '/settings', access: 'ops', opsGroup: 'administration', order: 40,
    label: 'Settings', desc: 'Admin home — leadership, chatbot KB & master data',
    component: page(() => import('../pages/SettingsPage'), 'SettingsPage'),
  },
  {
    id: 'settings-users', path: '/settings/users', access: 'ops', opsGroup: 'administration', order: 10,
    label: 'Users', desc: 'Central data grid — all users, Add / View / Edit / soft-delete',
    component: page(() => import('../pages/AdminUsersPage'), 'AdminUsersPage'),
  },
  {
    id: 'settings-roles', path: '/settings/roles', access: 'ops', opsGroup: 'administration', order: 20,
    label: 'Roles', desc: 'Central data grid — all roles, Add Role modal',
    component: page(() => import('../pages/AdminRolesPage'), 'AdminRolesPage'),
  },
  {
    id: 'settings-smtp', path: '/settings/smtp', access: 'ops', opsGroup: 'administration', order: 30,
    label: 'SMTP', desc: 'Outbound email configuration',
    component: page(() => import('../pages/AdminSmtpPage'), 'AdminSmtpPage'),
  },
  {
    id: 'settings-custom-fields', path: '/settings/custom-fields', access: 'ops', opsGroup: 'administration', order: 50,
    label: 'Custom Fields', desc: 'Dynamic form-field master — text, radio, listbox, upload, photo & signature',
    component: page(() => import('../pages/CustomFieldsMasterPage'), 'CustomFieldsMasterPage'),
  },
  {
    id: 'kpi', path: '/kpi', access: 'ops', opsGroup: 'administration', order: 60,
    label: 'KPI Management', desc: 'Key Performance Indicators — metrics, targets & results',
    component: page(() => import('../pages/KpiPage'), 'KpiPage'),
    forms: [
      { id: 'kpi-metric', label: 'KPI Metric Form' },
      { id: 'kpi-target', label: 'KPI Target Form' },
      { id: 'kpi-result', label: 'KPI Result Form' }
    ]
  },
  {
    id: 'api-salary', path: '/salary', access: 'ops', opsGroup: 'administration', order: 70,
    label: 'Salary Management', desc: 'Salary structures, components & payroll runs',
    component: page(() => import('../pages/SalaryPage'), 'SalaryPage'),
    forms: [
      { id: 'salary-structure', label: 'Salary Structure Form' },
      { id: 'salary-component', label: 'Salary Component Form' },
      { id: 'payroll-run', label: 'Payroll Run Form' }
    ]
  },

  // ---------------------------------------------------------- Ops: Recruitment Operations
  {
    id: 'ops-posting', path: '/employee-zone#recruitment-vacancies', access: 'ops', opsGroup: 'recruitment-ops', order: 10,
    label: 'Opening Posting & Archival', desc: 'Post, close & archive career openings',
  },
  {
    id: 'ops-resume-review', path: '/employee-zone#hr-shortlist', access: 'ops', opsGroup: 'recruitment-ops', order: 20,
    label: 'Review Resume & Approval', desc: 'HR shortlist, interview confirm & credentials',
  },
  {
    id: 'recruitment-scrutiny', path: '/recruitment/scrutiny', access: 'ops', opsGroup: 'recruitment-ops', order: 30,
    label: 'Resume Scrutiny', desc: 'Review resumes, shortlist & mark for interview',
    component: page(() => import('../pages/ResumeScrutinyPage'), 'ResumeScrutinyPage'),
  },
  {
    id: 'interview-calling', path: '/recruitment/interview-calling', access: 'ops', opsGroup: 'recruitment-ops', order: 40,
    label: 'Interview Calling', desc: 'Written test & interview rounds for marked candidates',
    component: page(() => import('../pages/InterviewCallingPage'), 'InterviewCallingPage'),
  },
  {
    id: 'offer-generation', path: '/recruitment/offer-generation', access: 'ops', opsGroup: 'recruitment-ops', order: 50,
    label: 'Offer Letter Generation', desc: 'Generate offer letters for cleared candidates',
    component: page(() => import('../pages/OfferGenerationPage'), 'OfferGenerationPage'),
  },

  // ---------------------------------------------------------- Ops: Visitor / CRM / Operation / Chatbot (anchor links)
  {
    id: 'ops-visitor-gate', path: '/employee-zone#visit-gate', access: 'ops', opsGroup: 'visitor-ops', order: 10,
    label: 'Gate Pass Approval', desc: 'Approve visitor pass requests & dispatch login',
  },
  {
    id: 'ops-crm-customer', path: '/employee-zone#crm-approvals', access: 'ops', opsGroup: 'crm-ops', order: 10,
    label: 'Customer Registration Approval', desc: 'Review customer registrations & CRM submissions',
  },
  {
    id: 'ops-crm-supplier', path: '/employee-zone#crm-approvals', access: 'ops', opsGroup: 'crm-ops', order: 20,
    label: 'Supplier Registration Approval', desc: 'Review supplier (vendor) registrations & submissions',
  },
  {
    id: 'ops-leadership-entry', path: '/settings#leadership-team', access: 'ops', opsGroup: 'operation', order: 10,
    label: 'Leadership Team Entry', desc: 'Add / edit leadership profiles shown on About',
  },
  {
    id: 'ops-chatbot-kb', path: '/settings#copilot-qa-manager', access: 'ops', opsGroup: 'chatbot', order: 10,
    label: 'Knowledge Base Entry', desc: 'Teach SAVIOR AI Copilot with Q&A entries',
  },
  {
    id: 'knowledge-base', path: '/knowledge-base', access: 'ops', opsGroup: 'chatbot', order: 20,
    label: 'Knowledge Base (Standalone)', desc: 'Dedicated Copilot Q&A entry console',
    component: page(() => import('../pages/KnowledgeBaseEntryPage'), 'KnowledgeBaseEntryPage'),
  },

  // ---------------------------------------------------------- Ops: LMS
  {
    id: 'lms-questions', path: '/lms/questions', access: 'ops', opsGroup: 'lms', order: 10,
    label: 'Question Master', desc: 'Profile-wise MCQ question bank for candidate online tests',
    component: page(() => import('../pages/LmsQuestionMasterPage'), 'LmsQuestionMasterPage'),
  },

  // ---------------------------------------------------------- Training (HRMS) & Custom Fields
  {
    id: 'training-catalog', path: '/training', access: 'candidate', candidateMenu: true, order: 25,
    opsGroup: 'training', label: 'Training Catalog', desc: 'HRMS training catalog — create, schedule & enroll',
    forms: [
      { id: 'training-create', label: 'Training Creation Form' },
      { id: 'training-enrollment', label: 'Training Enrollment Form' },
    ],
    component: page(() => import('../pages/TrainingCatalogPage'), 'TrainingCatalogPage'),
  },
  {
    id: 'training-calendar', path: '/training#training-calendar', access: 'candidate', candidateMenu: true, order: 26,
    opsGroup: 'training', label: 'Training Calendar', desc: 'Month view of every scheduled training',
  },
  {
    id: 'custom-fields', path: '/settings/custom-fields', access: 'ops', opsGroup: 'administration', order: 50,
    label: 'Custom Fields', desc: 'Dynamic form-field master — text, radio, listbox, upload, photo & signature',
    component: page(() => import('../pages/CustomFieldsMasterPage'), 'CustomFieldsMasterPage'),
  },

  // ---------------------------------------------------------- Ops: Tour & Travel Booking
  {
    id: 'tour-travel-booking', path: '/tour-travel-booking', access: 'candidate', candidateMenu: true, order: 35,
    opsGroup: 'tour-travel', label: 'Tour & Travel Booking',
    desc: 'Employee tour requests — flight, train, stay, cab & gate entry; requester informed on booking',
    forms: [
      { id: 'tour-travel-request', label: 'Tour & Travel Booking Request Form' },
      { id: 'tour-travel-booking-confirm', label: 'Booking Confirmation Form (inform requester)' },
    ],
    component: page(() => import('../pages/TourTravelBookingPage'), 'TourTravelBookingPage'),
  },

  // ---------------------------------------------------------- Candidate (recruitment role)
  {
    id: 'candidate-registration', path: '/recruitment-portal', access: 'public', marketingMenus: ['recruitment'], menuOrders: { recruitment: 20 },
    label: 'Candidate Registration', desc: 'Register as a candidate & apply',
  },
  {
    id: 'recruitment-portal', path: '/recruitment-portal', access: 'candidate', candidateMenu: true, order: 60,
    label: 'Recruitment Portal',
    component: page(() => import('../pages/RecruitmentPortalPage'), 'RecruitmentPortalPage'),
  },
  {
    id: 'interview-pass', path: '/interview-pass', access: 'candidate', candidateMenu: true, order: 10,
    label: 'Interview Pass',
    forms: [{ id: 'interview-pass', label: 'Interview Pass Form' }],
    component: page(() => import('../pages/InterviewPassPage'), 'InterviewPassPage'),
  },
  {
    id: 'lms-test', path: '/lms/test', access: 'candidate', candidateMenu: true, order: 20,
    label: 'Online Test (LMS)',
    component: page(() => import('../pages/OnlineTestPage'), 'OnlineTestPage'),
  },
  {
    id: 'candidate-documents', path: '/candidate-documents', access: 'candidate', candidateMenu: true, order: 30,
    label: 'Document Upload',
    forms: [{ id: 'candidate-documents', label: 'Candidate Documents Form' }],
    component: page(() => import('../pages/CandidateDocumentsPage'), 'CandidateDocumentsPage'),
  },
  {
    id: 'offer-letter', path: '/offer-letter', access: 'candidate', candidateMenu: true, order: 40,
    label: 'Review Offer Letter',
    component: page(() => import('../pages/OfferLetterPage'), 'OfferLetterPage'),
  },
  {
    id: 'offer-confirmation', path: '/offer-letter/confirm', access: 'candidate', candidateMenu: true, order: 50,
    label: 'Offer Confirmation',
    forms: [{ id: 'offer-confirmation', label: 'Offer Confirmation Form' }],
    component: page(() => import('../pages/OfferConfirmationPage'), 'OfferConfirmationPage'),
  },
  {
    id: 'resignation', path: '/resignation', access: 'candidate', candidateMenu: true, order: 55,
    label: 'Resignation',
    forms: [{ id: 'resignation', label: 'Resignation Form' }],
    component: page(() => import('../pages/ResignationPage'), 'ResignationPage'),
  },
];
