import logoImg from '../assets/images/saviorstj/LOGO2d.png';
import heroTerminalImg from '../assets/images/hero_biometric_security_1797352057255.jpg';
import readerFaceSmartcardImg from '../assets/images/reader_face_terminal_1797352057447.jpg';
import readerFingerprintImg from '../assets/images/reader_fingerprint_terminal_1797352058319.jpg';
import readerSmartCard7xxxImg from '../assets/images/reader_smartcard_turnstile_1797352058626.jpg';
import readerIndustrialGateImg from '../assets/images/reader_industrial_ip65_1797352059626.jpg';
import historyBannerImg from '../assets/images/heritage_rnd_lab_1797352059620.jpg';

export const IMAGES = {
  logo: logoImg,
  heroTerminal: heroTerminalImg,
  readerFaceSmartcard: readerFaceSmartcardImg,
  readerFingerprint: readerFingerprintImg,
  readerSmartCard7xxx: readerSmartCard7xxxImg,
  readerIndustrialGate: readerIndustrialGateImg,
  historyBanner: historyBannerImg,
} as const;

export interface ZtaSecurityPillar {
  code: string;
  title: string;
  detail: string;
  icon: string;
}

export const ZTA_SECURITY_PILLARS: ZtaSecurityPillar[] = [
  {
    code: 'ZTA-01 · Hardware Root',
    title: 'Hardware Root of Trust',
    detail:
      'Every FT-1xxx/FT2xx/FT3xx, 8xxx/88xx/89xx, 7xxx/78xx/79xx, and Industrial MB/MX terminal is factory-provisioned at STJ Okhla Works with an immutable hardware cryptographic identity, secure boot attestation, and zero third-party firmware.',
    icon: 'memory',
  },
  {
    code: 'ZTA-02 · mTLS + PQC',
    title: 'Mutual TLS 1.2/1.3 & PQC',
    detail:
      'All reader-to-server telemetry and Finance-Grade API 3.0 calls enforce X.509 mutual TLS 1.2/1.3 with Post-Quantum Cryptography (PQC) hybrid key exchange and zero implicit LAN trust.',
    icon: 'verified_user',
  },
  {
    code: 'ZTA-03 · DPDP Privacy',
    title: 'DPDP Biometric Privacy',
    detail:
      'Irreversible encrypted biometric templates, explicit consent audit ledgers, data minimization, and automatic offboarding purge comply with the Digital Personal Data Protection (DPDP) Act.',
    icon: 'privacy_tip',
  },
  {
    code: 'ZTA-04 · SIEM Telemetry',
    title: 'UUID Audit & SIEM Telemetry',
    detail:
      'Every punch, gate relay, leave approval, and RBAC privilege transition carries a signed UUID v4 and x-fapi-interaction-id streamed in real time to Splunk, Microsoft Sentinel, QRadar, or Wazuh.',
    icon: 'shield_lock',
  },
];

export interface ZtaSuiteApp {
  code: string;
  title: string;
  desc: string;
  icon: string;
}

export const ZTA_SUITE_APPS: ZtaSuiteApp[] = [
  {
    code: 'App 01 · Time Office (TOS)',
    title: 'Time & Attendance Software',
    desc: 'Web-based multi-shift rostering, grace rules, overtime calculations, CL/PL/SL leave workflows, and instant punch reconciliation.',
    icon: 'schedule',
  },
  {
    code: 'App 02 · Workforce & CLMS',
    title: 'Contract Labour Management',
    desc: 'Multi-unit contract staff tracking with blacklisted worker detection to prevent duplicate or fraudulent contractor re-hiring.',
    icon: 'engineering',
  },
  {
    code: 'App 03 · Payroll Engine',
    title: 'Enterprise Payroll & Statutory',
    desc: 'Full lifecycle salary computation driven by biometric punches—automating PF, ESI, PT, TDS, loans, arrears, and bank NEFT files.',
    icon: 'payments',
  },
  {
    code: 'App 04 · AERM Suite',
    title: 'Enrollment & Reader Sync',
    desc: 'Advanced Enrollment & Reader Management (AERM) enforces fingerprint/face capture quality checks and distributes templates over ZTA tunnels.',
    icon: 'badge',
  },
  {
    code: 'App 05 · Trusight BI',
    title: 'Trusight BI & Compliance',
    desc: 'Zero-Trust executive intelligence for absenteeism heatmaps, shift productivity, contractor audits, and SIEM security telemetry.',
    icon: 'monitoring',
  },
  {
    code: 'App 06 · Campus & Fleet',
    title: 'Student, Fleet & Mobile GPS',
    desc: 'Student Attendance Monitoring, RFID transit boarding, and geofenced SAVIOR Copilot mobile check-ins for iOS & Android.',
    icon: 'directions_bus',
  },
  {
    code: 'App 07 · Canteen POS',
    title: 'Canteen Meal Management',
    desc: 'Cashless subsidized meal entitlements, shift-wise menu quotas, and contractor dining reconciliation tied to smart cards.',
    icon: 'restaurant',
  },
  {
    code: 'App 08 · Visitor & Access',
    title: 'Visitor & Anti-Passback Control',
    desc: 'Visitor Identification Desk with photo capture, host sign-off, zone-level access control, and turnstile QR/RFID gate passes.',
    icon: 'qr_code_scanner',
  },
];

export interface DeploymentModel {
  id: string;
  code: string;
  title: string;
  summary: string;
  icon: string;
  highlights: string[];
}

export const DEPLOYMENT_MODELS: DeploymentModel[] = [
  {
    id: 'enterprise-saas',
    code: 'Cloud · Enterprise SaaS',
    title: 'Managed ZTA Cloud SaaS',
    summary:
      'High-availability multi-region cloud hosting with zero local server maintenance, instant OTA reader certificate rotation, and cloud IAM federation.',
    icon: 'cloud_done',
    highlights: [
      'TLS 1.2 / 1.3 + PQC Encrypted Reader Tunnels',
      'SAML 2.0 / OIDC Federation (Entra ID, Okta, Google)',
      '99.95% SLA with Automated Daily Encrypted Backups',
    ],
  },
  {
    id: 'sovereign-onprem',
    code: 'On-Premises · Air-Gapped Ready',
    title: 'Sovereign On-Premises Server',
    summary:
      'Deploy inside your private data center or air-gapped factory LAN with Microsoft SQL Server, Oracle, PostgreSQL, or SAP HANA and local directory control.',
    icon: 'dns',
    highlights: [
      'Full Data Sovereignty Inside Enterprise Firewall',
      'Native Active Directory / LDAPS / OpenLDAP / Local IAM',
      'Zero External Cloud Dependencies Required',
    ],
  },
];

export interface IamDirectoryProvider {
  code: string;
  title: string;
  detail: string;
  protocol: string;
}

export const IAM_DIRECTORY_PROVIDERS: IamDirectoryProvider[] = [
  {
    code: 'IAM-01',
    title: 'Microsoft Active Directory',
    detail: 'Automated OU group mapping, RBAC role sync, and Kerberos/LDAPS enterprise bind.',
    protocol: 'LDAPS / Kerberos',
  },
  {
    code: 'IAM-02',
    title: 'OpenLDAP Directory',
    detail: 'POSIX & organizational unit synchronization for Linux-first plants and PSU networks.',
    protocol: 'LDAPv3 / TLS',
  },
  {
    code: 'IAM-03',
    title: 'Native Local IAM',
    detail: 'Zero-dependency scrypt + JWT Bearer store for air-gapped plants and branch hubs.',
    protocol: 'FAPI 3.0 JWT',
  },
  {
    code: 'IAM-04',
    title: 'Cloud Identity & SSO',
    detail: 'Federated SSO & SCIM lifecycle provisioning with Microsoft Entra ID, Okta, and Google.',
    protocol: 'OIDC / SAML 2.0',
  },
];

export interface FinanceGradeApiEndpoint {
  id: string;
  method: string;
  path: string;
  standard: string;
  transport: string;
  title: string;
  summary: string;
  samplePayload: string;
}

export const FINANCE_GRADE_APIS: FinanceGradeApiEndpoint[] = [
  {
    id: 'fapi-attendance-sync',
    method: 'POST',
    path: '/api/v3/telemetry/punches/batch',
    standard: 'FAPI 3.0 · x-fapi-interaction-id',
    transport: 'TLS 1.3 + mTLS + PQC',
    title: 'Signed Biometric Punch Ingestion',
    summary:
      'Streams hardware-signed attendance and turnstile punches from FT-1xxx/FT2xx/FT3xx, 88xx/89xx, and Industrial MB/MX readers directly into ERP & Payroll.',
    samplePayload:
      '{"interactionId":"9f41-8a2c","deviceCert":"X509-STJ-FT300","empCode":"STJ1042","event":"IN","mode":"FACE_CARD","pqcCipher":"X25519MLKEM768"}',
  },
  {
    id: 'fapi-siem-stream',
    method: 'GET',
    path: '/api/v3/siem/audit-events',
    standard: 'CEF / JSON · RFC 5424 Compatible',
    transport: 'TLS 1.2/1.3 · Bearer JWT',
    title: 'Real-Time SIEM Security Telemetry',
    summary:
      'Exports tamper-evident RBAC logins, reader certificate rotations, and failed access attempts to Splunk, Sentinel, IBM QRadar, and Wazuh.',
    samplePayload:
      '{"uuid":"4c8b-901a","severity":"INFO","actorRole":"tenantadmin","action":"ZTA_POLICY_SYNC","sourceIp":"10.24.8.14","status":"VERIFIED"}',
  },
  {
    id: 'fapi-erp-payroll',
    method: 'POST',
    path: '/api/v3/erp/payroll/reconcile',
    standard: 'FAPI 3.0 Idempotent Write',
    transport: 'mTLS + Idempotency-Key',
    title: 'SAP / Oracle / Workday Payroll Bridge',
    summary:
      'Delivers verified shift hours, overtime, CLMS contractor billing, and leave balances with strict Idempotency-Key replay protection.',
    samplePayload:
      '{"cycle":"2026-11","siteCode":"OKHLA-P2","verifiedRecords":4280,"pfEsiReady":true,"checksumSha256":"7d9e...a41b"}',
  },
];

export interface FutureRoadmapItem {
  horizon: string;
  code: string;
  title: string;
  desc: string;
  icon: string;
  tertiary?: boolean;
  deliverables: string[];
}

export const FUTURE_ROADMAP: FutureRoadmapItem[] = [
  {
    horizon: '2026 · H2',
    code: 'Post-Quantum & Passkeys',
    title: 'Post-Quantum mTLS & FIDO2 Workforce Auth',
    desc: 'Full ML-KEM hybrid cryptography across embedded reader firmware and passwordless FIDO2 passkey authentication for SAVIOR Copilot & Admin portals.',
    icon: 'enhanced_encryption',
    deliverables: [
      'ML-KEM-768 Reader-to-Server Key Exchange',
      'FIDO2 / WebAuthn Hardware Token Login',
      'Automated X.509 Zero-Touch Fleet Renewal',
    ],
  },
  {
    horizon: '2027 · H1',
    code: 'Edge Vision AI',
    title: 'On-Device PPE & Safety Compliance AI',
    desc: 'Real-time helmet, safety vest, and anti-tailgating vision checks running directly on SAVIOR FT3xx NPUs with zero raw video transmission.',
    icon: 'visibility',
    tertiary: true,
    deliverables: [
      'Sub-150ms Edge Helmet & PPE Verification',
      'Zero-Image DPDP Privacy Inference Mode',
      'Turnstile Interlock on Safety Non-Compliance',
    ],
  },
  {
    horizon: '2028+ · Autonomous',
    code: 'Federated ZTA Mesh',
    title: 'Autonomous Predictive AMC & SCIM Mesh',
    desc: 'Self-healing reader diagnostics across 30,000+ sites with automated SCIM 2.0 multi-tenant identity federation and predictive SLA dispatch.',
    icon: 'hub',
    deliverables: [
      'Predictive Relay & Sensor Health Telemetry',
      'Cross-Region SCIM 2.0 Directory Mesh',
      'Autonomous Trusight BI Anomaly Remediation',
    ],
  },
];

export interface AiCatalogItem {
  id: string;
  category: 'readers' | 'software' | 'ai' | 'bundles';
  title: string;
  description: string;
  seriesCode: string;
  keywords: string;
  image?: string;
  imageAlt?: string;
  imagePosition?: string;
  icon?: string;
  iconAccent?: boolean;
  tertiaryCode?: boolean;
  badge?: string;
  specsLine: string;
  aiPrompt: string;
  actionLabel: string;
}

export const AI_CATALOG_ITEMS: AiCatalogItem[] = [
  {
    id: 'cat-ft-series',
    category: 'readers',
    title: 'FT-1xxx / FT2xx / FT3xx Face + Smart Card Series',
    description:
      'Dual-camera AI anti-spoofing facial recognition that stays accurate in low or bright light—even with respirator masks and spectacles—paired with 13.56 MHz smart card reading.',
    seriesCode: 'FT-1xxx / FT2xx / FT3xx',
    keywords: 'face recognition contactless liveness smart card ft1xxx ft2xx ft3xx reader lan wifi dpdp zta mask',
    image: readerFaceSmartcardImg,
    imageAlt: 'SAVIOR FT-1xxx, FT2xx, and FT3xx Face and Smart Card Terminal',
    imagePosition: 'object-center',
    badge: 'IoT · NIST 805 (ZTA)',
    specsLine: 'Face 1:N (<0.3s) · Mask & Low-Light Ready · TLS 1.3 + PQC · LAN / Wi-Fi',
    aiPrompt: 'Provide technical specs and deployment sizing for FT-1xxx / FT2xx / FT3xx Face + Smart Card Readers',
    actionLabel: 'Ask AI Specs',
  },
  {
    id: 'cat-8xxx-series',
    category: 'readers',
    title: '8xxx / 88xx / 89xx Smart Card + Fingerprint Series',
    description:
      'Optical & capacitive live-finger biometric terminals with 1:1 Smart Card template matching, internal battery backup, and USB / Wi-Fi / GPRS / LAN connectivity.',
    seriesCode: '8xxx / 88xx / 89xx',
    keywords: 'fingerprint biometric smart card 8xxx 88xx 89xx reader attendance access control battery usb wifi gprs lan',
    image: readerFingerprintImg,
    imageAlt: 'SAVIOR 8xxx and 88xx Fingerprint and Smart Card Reader',
    imagePosition: 'object-center',
    badge: 'IoT · DPDP Compliant',
    specsLine: '1:1 Card + 1:N Finger · Battery Backup · LAN / Wi-Fi / GPRS',
    aiPrompt: 'Compare 8xxx, 88xx, and 89xx Fingerprint + Smart Card readers for multi-site attendance',
    actionLabel: 'Ask AI Specs',
  },
  {
    id: 'cat-7xxx-series',
    category: 'readers',
    title: '7xxx / 78xx / 79xx Non-Duplicatable Smart Card Series',
    description:
      'High-speed contactless 13.56 MHz Mifare & DESFire smart card readers with anti-passback support engineered for corporate doors, speed gates, turnstiles, and canteen POS.',
    seriesCode: '7xxx / 78xx / 79xx',
    keywords: 'smart card rfid mifare desfire turnstile access 7xxx 78xx 79xx reader anti-passback',
    image: readerSmartCard7xxxImg,
    imageAlt: 'SAVIOR 7xxx and 78xx Smart Card Turnstile Reader',
    imagePosition: 'object-center',
    tertiaryCode: true,
    badge: 'Turnstile & Door Ready',
    specsLine: '13.56 MHz DESFire EV2/EV3 · mTLS · Wiegand / OSDP',
    aiPrompt: 'Recommend 7xxx / 78xx / 79xx Smart Card Readers for turnstiles and door access',
    actionLabel: 'Ask AI Specs',
  },
  {
    id: 'cat-industrial-mb-mx',
    category: 'readers',
    title: 'SAVIOR Industrial Reader (MB / MX Series)',
    description:
      'Rugged IP65 metallic enclosure built for factories, mines, and dusty shop floors (500–10,000 users) with internal battery backup, bilingual audio voice prompts, and pendrive/Wi-Fi/GPRS/LAN.',
    seriesCode: 'MB / MX IP65',
    keywords: 'industrial factory mine ip65 rugged metallic reader mb mx battery backup audio prompt pendrive',
    image: readerIndustrialGateImg,
    imageAlt: 'SAVIOR Industrial Reader MB and MX Series',
    imagePosition: 'object-center',
    tertiaryCode: true,
    badge: 'IP65 Rugged Metallic',
    specsLine: '500–10,000 Users · Bilingual Voice · Battery Backup · LAN / Wi-Fi / GPRS',
    aiPrompt: 'Configure SAVIOR Industrial MB / MX Series readers for a harsh factory environment',
    actionLabel: 'Ask AI Specs',
  },
  {
    id: 'cat-time-office',
    category: 'software',
    title: 'SAVIOR Time Office (TOS), AERM & CLMS Suite',
    description:
      'Web-based Time Office (TOS), Advanced Enrollment & Reader Management (AERM), and Contract Labour Management (CLMS) with blacklisted worker detection.',
    seriesCode: 'ZTA Software · TOS & CLMS',
    keywords: 'time office tos attendance aerm payroll clms contract labour software saas on-prem blacklisted',
    icon: 'schedule',
    iconAccent: true,
    badge: 'SaaS / On-Premises',
    specsLine: '8-App ZTA Suite · AD / OpenLDAP / OIDC · FAPI 3.0',
    aiPrompt: 'How do SAVIOR Time Office (TOS), AERM, and CLMS integrate with SAP or Oracle ERP?',
    actionLabel: 'Ask AI Architecture',
  },
  {
    id: 'cat-payroll-enterprise',
    category: 'software',
    title: 'SAVIOR Enterprise Payroll & Statutory Compliance',
    description:
      'Full lifecycle salary computation directly from verified biometric attendance—handling PF, ESI, PT, TDS, loans, advances, arrears, and NEFT bank files.',
    seriesCode: 'Payroll Engine',
    keywords: 'payroll salary pf esi pt tds arrears compliance software enterprise hrms',
    icon: 'payments',
    badge: 'Finance-Grade API 3.0',
    specsLine: 'Zero-Trust RBAC · Bank NEFT Export · DPDP Encrypted',
    aiPrompt: 'Explain how SAVIOR Payroll automates PF, ESI, and shift overtime reconciliation',
    actionLabel: 'Ask AI Architecture',
  },
  {
    id: 'cat-copilot-mobile',
    category: 'ai',
    title: 'SAVIOR Copilot for HRMS (iOS & Android)',
    description:
      'Native mobile self-service with cryptographic GPS geofencing attendance, leave approval workflows, instant encrypted payslips, and live timelines.',
    seriesCode: 'AI Copilot · Mobile',
    keywords: 'savior copilot mobile app hrms gps fencing payslip leaves ios android',
    icon: 'smartphone',
    iconAccent: true,
    specsLine: 'GPS Geofence · Mock-GPS Rejection · iOS & Android',
    aiPrompt: 'Explain SAVIOR Copilot for HRMS mobile app GPS geofencing and employee self-service',
    actionLabel: 'Ask AI Demo',
  },
  {
    id: 'cat-trusight-bi',
    category: 'ai',
    title: 'Trusight BI & SIEM Zero-Trust Intelligence',
    description:
      'Real-time executive analytics and forensic telemetry integrating with Splunk, Microsoft Sentinel, QRadar, and Wazuh over TLS 1.2/1.3 + PQC.',
    seriesCode: 'Trusight BI · ZTA',
    keywords: 'trusight bi analytics zero trust zta siem splunk sentinel qradar dpdp pqc',
    icon: 'monitoring',
    tertiaryCode: true,
    specsLine: 'NIST 805 ZTA · UUID Audit · SIEM Streaming',
    aiPrompt: 'How does Trusight BI deliver Zero-Trust workforce analytics and SIEM logging?',
    actionLabel: 'Ask AI Specs',
  },
  {
    id: 'cat-plant-bundle',
    category: 'bundles',
    title: '500–5,000 Worker Manufacturing Turnkey Bundle',
    description:
      'Complete factory stack combining FT-1xxx/FT2xx + MB/MX Industrial readers, tripod turnstiles, Time Office, CLMS, Canteen POS, and Pan-India AMC.',
    seriesCode: 'Bundle · Manufacturing',
    keywords: 'factory plant manufacturing bundle 500 workers clms turnstile canteen amc',
    icon: 'precision_manufacturing',
    iconAccent: true,
    specsLine: 'Hardware + 8-App Suite + 50+ City Direct STJ AMC',
    aiPrompt: 'Size a complete turnkey SAVIOR bundle for a 1,000-worker manufacturing plant',
    actionLabel: 'Size Bundle with AI',
  },
];

export interface EnterpriseClient {
  sector: 'manufacturing' | 'infra' | 'fmcg' | 'enterprise';
  sectorLabel: string;
  name: string;
  description: string;
  stack: string;
  tertiaryAccent?: boolean;
}

export const ENTERPRISE_CLIENTS: EnterpriseClient[] = [
  {
    sector: 'manufacturing',
    sectorLabel: 'Auto OEM & Tier-1',
    name: 'Tata Motors',
    description:
      'Multi-plant biometric time office, shift handover synchronization, and rugged shop-floor access across manufacturing campuses.',
    stack: 'Industrial Readers · Time Office · CLMS',
  },
  {
    sector: 'manufacturing',
    sectorLabel: 'Auto Components',
    name: 'Samvardhana Motherson Group',
    description:
      'Unified multi-location attendance and contract labour compliance spanning dozens of precision automotive plants.',
    stack: '88xx / 89xx · FT2xx · Enterprise Payroll',
  },
  {
    sector: 'manufacturing',
    sectorLabel: 'Auto OEM',
    name: 'Hyundai Motor India',
    description:
      'High-throughput turnstile gate integration and real-time plant headcount dashboards for continuous assembly operations.',
    stack: '78xx / 79xx · Turnstiles · Trusight BI',
  },
  {
    sector: 'manufacturing',
    sectorLabel: 'Auto & Mobility',
    name: 'Honda Group & Mahindra Group',
    description:
      'Zero-Trust reader fleets and ERP-integrated attendance processing across regional manufacturing hubs and corporate offices.',
    stack: 'FT3xx Face + Card · API 3.0 · SAP Bridge',
  },
  {
    sector: 'infra',
    sectorLabel: 'Railways & Transit',
    name: 'CRIS Indian Railways',
    description:
      'Mission-critical Automatic Fare Collection (AFC) gates and high-reliability embedded smart card validation infrastructure.',
    stack: 'AFC Smart Card Hardware · In-House Firmware',
    tertiaryAccent: true,
  },
  {
    sector: 'infra',
    sectorLabel: 'Mining & Metals',
    name: 'Vedanta Group & Hindustan Group',
    description:
      'IP65 ruggedized readers with battery backup and mTLS telemetry operating in high-dust smelting and mining environments.',
    stack: 'Industrial MB/MX · ZTA mTLS · CLMS',
    tertiaryAccent: true,
  },
  {
    sector: 'fmcg',
    sectorLabel: 'Pharma & Life Sciences',
    name: 'Jubilant Life Sciences',
    description:
      'Contactless clean-room facial + smart card access control with DPDP-compliant audit trails and cGMP zone separation.',
    stack: 'FT2xx / FT3xx · Access Control · DPDP',
  },
  {
    sector: 'fmcg',
    sectorLabel: 'Electricals & Lighting',
    name: 'Surya Roshni Group & Havells',
    description:
      'Centralized Time Office, canteen management, and multi-warehouse attendance unified under Pan-India STJ AMC.',
    stack: '88xx / 89xx · Canteen POS · On-Premises',
  },
  {
    sector: 'enterprise',
    sectorLabel: 'Healthcare & Education',
    name: 'Jaypee Universities & Hospitals',
    description:
      'Campus-wide student, faculty, and hospital staff attendance paired with visitor management and contactless door control.',
    stack: 'FT2xx · Student & Visitor Desk · HRMS Copilot',
  },
  {
    sector: 'enterprise',
    sectorLabel: 'Healthcare Network',
    name: "Dr Batra's Healthcare",
    description:
      'Distributed clinic attendance synced over LAN/Wi-Fi with mobile geofenced SAVIOR Copilot for regional practitioners.',
    stack: 'Cloud SaaS · Mobile HRMS · 78xx Series',
  },
  {
    sector: 'enterprise',
    sectorLabel: 'Media & Publishing',
    name: 'Dainik Jagran · Bhaskar · Amar Ujala',
    description:
      '24/7 press and bureau workforce rostering across printing plants and regional editorial offices nationwide.',
    stack: 'Time & Attendance · Payroll · Pan-India AMC',
  },
  {
    sector: 'manufacturing',
    sectorLabel: 'Precision Auto',
    name: 'Imperial Auto Industries',
    description:
      'Multi-shift shop-floor attendance, contractor muster compliance, and automated overtime reconciliation.',
    stack: '88xx Series · CLMS · Time Office',
  },
];

export interface CareerRole {
  title: string;
  department: string;
  locations: string;
  description: string;
  tertiary?: boolean;
}

export const CAREER_ROLES: CareerRole[] = [
  {
    title: 'Senior Sales Engineer',
    department: 'Sales Engineering',
    locations: 'Chennai • Bengaluru • Mumbai • Pune',
    description:
      'B.Tech (ECE/IT/CS) • Lead enterprise biometric & ZTA workforce proposals across automotive and industrial accounts.',
  },
  {
    title: 'Embedded Firmware & Security Engineer',
    department: 'Embedded R&D',
    locations: 'New Delhi (Okhla Phase-2 HQ)',
    description:
      'Design C/C++ firmware, hardware root of trust key provisioning, mTLS stacks, and edge liveness modules for FT-1xxx/FT2xx/FT3xx, 88xx/89xx, and 78xx/79xx readers.',
  },
  {
    title: 'Field Implementation & AMC Engineer',
    department: 'Field Operations',
    locations: 'Delhi NCR • Bhopal • Ahmedabad',
    description:
      'Commission turnstile readers, configure Time Office, Trusight BI, & CLMS databases, and manage direct enterprise AMC SLAs.',
    tertiary: true,
  },
];

export interface CompanyValue {
  id: string;
  title: string;
  desc: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export const COMPANY_VALUES: CompanyValue[] = [
  {
    id: 'val-indigenous',
    title: '100% Indigenous R&D',
    desc: 'Every PCB schematic, embedded bootloader, and enterprise software module is authored in-house by STJ engineers with zero outsourcing.',
    icon: 'precision_manufacturing',
    accent: 'primary',
  },
  {
    id: 'val-zero-trust',
    title: 'Zero-Trust by Default',
    desc: 'Hardware root of trust, mutual TLS 1.2/1.3, and PQC cryptography ensure every device and packet is authenticated continuously.',
    icon: 'shield_lock',
    accent: 'secondary',
  },
  {
    id: 'val-dpdp',
    title: 'DPDP Privacy First',
    desc: 'Biometric data is treated as a sacred trust—stored as encrypted, irreversible templates with transparent consent governance.',
    icon: 'privacy_tip',
    accent: 'tertiary',
  },
  {
    id: 'val-accountability',
    title: 'Single-Window SLA',
    desc: 'One accountable partner across hardware, software, and 50+ regional AMC hubs—never deflecting responsibility to third parties.',
    icon: 'support_agent',
    accent: 'primary',
  },
  {
    id: 'val-longevity',
    title: 'Four-Decade Craft',
    desc: 'Industrial reliability engineered since 1984 to endure multi-shift factories, mines, transit hubs, and mission-critical campuses.',
    icon: 'workspace_premium',
    accent: 'tertiary',
  },
];

export interface CompanyPolicy {
  id: string;
  code: string;
  title: string;
  summary: string;
  clauses: string[];
}

export const COMPANY_POLICIES: CompanyPolicy[] = [
  {
    id: 'policy-dpdp',
    code: 'STJ-POL-01 · DPDP Act 2023',
    title: 'Biometric Data Protection & Privacy Policy',
    summary:
      'STJ Electronics enforces strict purpose limitation, template encryption, and user-rights tooling across all SAVIOR hardware terminals, cloud SaaS, and on-premises installations.',
    clauses: [
      'Biometric captures are converted into irreversible cryptographic templates with zero raw-image persistence unless explicitly authorized.',
      'Consent ledgers and data retention schedules are logged with immutable UUID audit trails for enterprise Data Fiduciaries.',
      'Automated offboarding workflows purge dormant contractor and ex-employee credentials upon exit sign-off.',
    ],
  },
  {
    id: 'policy-zta',
    code: 'STJ-POL-02 · ISO 27001:2013 & NIST 805',
    title: 'Zero-Trust Cybersecurity & SIEM Policy',
    summary:
      'Certified under ISO 27001:2013 Information Security Management and ISO 20000:2011 ITSM, all SAVIOR systems eliminate implicit network trust across LAN, Wi-Fi, and cloud transports.',
    clauses: [
      'Mandatory X.509 mutual TLS 1.2/1.3 authentication between biometric readers, edge gateways, and enterprise servers.',
      'Signed firmware images verified against hardware root of trust before execution on any field terminal.',
      'Continuous Finance-Grade API 3.0 SIEM event export with strict role-based access control (RBAC).',
    ],
  },
  {
    id: 'policy-quality',
    code: 'STJ-POL-03 · ISO 9001:2015 Quality',
    title: 'Indigenous Manufacturing & AMC Quality Charter',
    summary:
      'Every SAVIOR reader undergoes multi-stage burn-in, environmental IP65 validation, and end-to-end QA sign-off under ISO 9001:2015 at our New Delhi facility.',
    clauses: [
      '100% in-house design and assembly traceability by STJ Electronics Pvt. Ltd. without third-party OEM white-labeling.',
      'Direct field support and preventive maintenance across 50+ STJ service hubs nationwide.',
      'Guaranteed spare-parts availability and firmware security patches throughout enterprise AMC lifecycles.',
    ],
  },
  {
    id: 'policy-ethics',
    code: 'STJ-POL-04 · Corporate Governance',
    title: 'Corporate Ethics & Anti-Bribery Code',
    summary:
      'Rated CRISIL SE1A, STJ Electronics upholds transparent procurement, fair labour practices, and zero-tolerance integrity across all PSU, defense, and corporate engagements.',
    clauses: [
      'Zero tolerance for bribery, undisclosed conflicts of interest, or unauthorized subcontracting.',
      'Equal-opportunity engineering workplace across Okhla HQ and regional branch offices.',
      'Transparent SLA reporting and verifiable installation metrics across 30,000+ client sites.',
    ],
  },
];

export interface LeadershipMember {
  id: string;
  name: string;
  title: string;
  category: 'board' | 'executive' | 'management';
  categoryLabel: string;
  message: string;
  photoUrl?: string;
  videoUrl?: string;
  sortOrder: number;
  isActive: boolean;
}

export const DEFAULT_LEADERSHIP: LeadershipMember[] = [
  {
    id: 'lead-md-01',
    name: 'Office of the Managing Director',
    title: 'Managing Director & Founder · STJ Electronics',
    category: 'board',
    categoryLabel: 'Board of Directors',
    message:
      'Founded in 1984 with a commitment to indigenous Indian electronics, STJ Electronics designs every SAVIOR circuit board, firmware kernel, and enterprise software module in-house. Our focus remains unwavering: engineering defense-grade reliability backed by direct pan-India service accountability.',
    photoUrl: '',
    videoUrl: '',
    sortOrder: 1,
    isActive: true,
  },
  {
    id: 'lead-dir-02',
    name: 'Board of Directors (Operations & Strategy)',
    title: 'Executive Director · Governance & Finance',
    category: 'board',
    categoryLabel: 'Board of Directors',
    message:
      'Guided by ISO 9001:2015, ISO 20000:2011, ISO 27001:2013, and CRISIL SE1A standards, our board oversees sovereign manufacturing at Okhla Industrial Area Phase-2 and long-term partnerships with 15,000+ enterprises across automotive, infrastructure, and PSU sectors.',
    photoUrl: '',
    videoUrl: '',
    sortOrder: 2,
    isActive: true,
  },
  {
    id: 'lead-cto-03',
    name: 'Chief Technology Officer (R&D)',
    title: 'CTO · Embedded Firmware, ZTA & AI Systems',
    category: 'executive',
    categoryLabel: 'Executive Team',
    message:
      'Leading STJ’s hardware root of trust, NIST 805 Zero-Trust Architecture, Post-Quantum Cryptography, and SAVIOR Copilot AI initiatives—ensuring zero third-party code across both FT-1xxx/FT2xx/FT3xx terminals and our 8-application enterprise suite.',
    photoUrl: '',
    videoUrl: '',
    sortOrder: 3,
    isActive: true,
  },
  {
    id: 'lead-vpsales-04',
    name: 'VP Enterprise Sales & Solutions',
    title: 'Vice President · Enterprise Sales',
    category: 'executive',
    categoryLabel: 'Executive Team',
    message:
      'Partnering with CIOs, CISOs, and CHROs across India to modernize multi-plant attendance, CLMS contractor compliance, and Trusight BI deployments across 30,000+ active sites.',
    photoUrl: '',
    videoUrl: '',
    sortOrder: 4,
    isActive: true,
  },
  {
    id: 'lead-support-05',
    name: 'Head of Pan-India AMC & Support',
    title: 'Head · Field Engineering & 50+ Service Hubs',
    category: 'management',
    categoryLabel: 'Management',
    message:
      'Coordinating direct STJ field engineers across 50+ regional hubs to maintain rapid turnstile commissioning, preventive reader health checks, and 4-hour enterprise SLA turnaround.',
    photoUrl: '',
    videoUrl: '',
    sortOrder: 5,
    isActive: true,
  },
  {
    id: 'lead-hr-06',
    name: 'Head of People & Talent Acquisition',
    title: 'Head · Human Resources & Culture',
    category: 'management',
    categoryLabel: 'Management',
    message:
      'Building multi-disciplinary teams across embedded C/C++, Zero-Trust cloud security, industrial QA, and field engineering at our New Delhi headquarters and regional offices.',
    photoUrl: '',
    videoUrl: '',
    sortOrder: 6,
    isActive: true,
  },
];
