import crypto from 'crypto';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.resolve(dataDir, 'savior.sqlite');
const db = new DatabaseSync(dbPath);

// Ensure base tables exist and migrate legacy `users` schema (admin/employee -> 4 roles + profile) safely
(function initializeSchema() {
  db.exec(`PRAGMA journal_mode = WAL;`);

  const existingUsersTable = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'`)
    .get() as { sql: string } | undefined;

  if (!existingUsersTable) {
    db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        full_name TEXT NOT NULL,
        department TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('tenantadmin', 'admin', 'approver', 'customer', 'vendor', 'viewer', 'visitor')),
        profile_type TEXT NOT NULL DEFAULT 'staff' CHECK (profile_type IN ('staff', 'recruitment', 'visitor')),
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  } else if (!existingUsersTable.sql.includes("'approver'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      PRAGMA legacy_alter_table = ON;
      BEGIN IMMEDIATE;
      ALTER TABLE users RENAME TO users_legacy;
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        full_name TEXT NOT NULL,
        department TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('tenantadmin', 'admin', 'approver', 'customer', 'vendor', 'viewer', 'visitor')),
        profile_type TEXT NOT NULL DEFAULT 'staff' CHECK (profile_type IN ('staff', 'recruitment', 'visitor')),
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      INSERT INTO users (id, username, email, full_name, department, role, profile_type, password_hash, created_at)
      SELECT
        id,
        COALESCE(username, email),
        email,
        full_name,
        department,
        CASE
          WHEN role IN ('tenantadmin', 'admin', 'approver', 'customer', 'vendor', 'viewer', 'visitor') THEN role
          ELSE 'viewer'
        END,
        COALESCE(profile_type, 'staff'),
        password_hash,
        created_at
      FROM users_legacy;
      DROP TABLE users_legacy;
      COMMIT;
      PRAGMA legacy_alter_table = OFF;
      PRAGMA foreign_keys = ON;
    `);
  } else {
    db.exec(`PRAGMA foreign_keys = ON;`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key TEXT PRIMARY KEY,
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      user_id TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS employee_media (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      uploader_name TEXT NOT NULL,
      department TEXT NOT NULL,
      media_type TEXT NOT NULL CHECK (media_type IN ('photo', 'video', 'other')),
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      caption TEXT NOT NULL,
      media_data_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_employee_media_created_at ON employee_media(created_at DESC);

    CREATE TABLE IF NOT EXISTS submissions (
      reference_id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON submissions(created_at DESC);

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vacancies (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      posted_by TEXT NOT NULL,
      title TEXT NOT NULL,
      department TEXT NOT NULL,
      locations TEXT NOT NULL,
      employment_type TEXT NOT NULL,
      experience TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'closed')),
      created_at TEXT NOT NULL,
      closed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_vacancies_status_created ON vacancies(status, created_at DESC);

    CREATE TABLE IF NOT EXISTS candidate_applications (
      id TEXT PRIMARY KEY,
      vacancy_id TEXT,
      role_title TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      preferred_city TEXT NOT NULL,
      summary TEXT NOT NULL,
      resume_file_name TEXT NOT NULL DEFAULT '',
      resume_mime_type TEXT NOT NULL DEFAULT '',
      resume_data_url TEXT NOT NULL DEFAULT '',
      profile_type TEXT NOT NULL DEFAULT 'recruitment',
      status TEXT NOT NULL CHECK (status IN ('pending_hr', 'interview_confirmed', 'completed', 'rejected')),
      candidate_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      candidate_username TEXT NOT NULL DEFAULT '',
      confirmed_by TEXT NOT NULL DEFAULT '',
      hr_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      confirmed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_cand_apps_created ON candidate_applications(created_at DESC);

    CREATE TABLE IF NOT EXISTS candidate_documents (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      doc_category TEXT NOT NULL CHECK (doc_category IN ('education_certificate', 'marksheet', 'resume_cv', 'id_proof', 'experience_letter', 'other')),
      title TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      file_data_url TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      uploaded_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cand_docs_app ON candidate_documents(application_id, uploaded_at DESC);

    CREATE TABLE IF NOT EXISTS interview_schedules (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      candidate_name TEXT NOT NULL,
      candidate_email TEXT NOT NULL,
      role_title TEXT NOT NULL,
      interview_date TEXT NOT NULL,
      interview_time TEXT NOT NULL,
      interview_mode TEXT NOT NULL CHECK (interview_mode IN ('In-Person (Okhla HQ)', 'Video Call', 'Regional Hub')),
      panel_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('scheduled', 'rescheduled', 'completed', 'cancelled')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_interview_date ON interview_schedules(interview_date ASC, interview_time ASC);

    CREATE TABLE IF NOT EXISTS visitor_passes (
      id TEXT PRIMARY KEY,
      visitor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      visitor_username TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      organization TEXT NOT NULL DEFAULT '',
      purpose_of_visit TEXT NOT NULL,
      department_to_visit TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      requested_time TEXT NOT NULL DEFAULT '10:00',
      visit_hours TEXT NOT NULL DEFAULT '2 Hours',
      photo_data_url TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('pending_approval', 'approved_awaiting_submission', 'confirmed', 'rejected')),
      approved_by TEXT NOT NULL DEFAULT '',
      requested_at TEXT NOT NULL,
      approved_at TEXT,
      confirmed_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_visitor_passes_req ON visitor_passes(requested_at DESC);

    CREATE TABLE IF NOT EXISTS email_dispatches (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL CHECK (category IN ('recruitment_interview', 'visitor_pass')),
      related_id TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      username_issued TEXT NOT NULL,
      portal_path TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_preview TEXT NOT NULL,
      sent_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_email_dispatches_created ON email_dispatches(created_at DESC);

    CREATE TABLE IF NOT EXISTS assessment_masters (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      code TEXT NOT NULL,
      label TEXT NOT NULL,
      description TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_assessment_masters_category ON assessment_masters(category, is_active);
    CREATE INDEX IF NOT EXISTS idx_assessment_masters_code ON assessment_masters(code);

    CREATE TABLE IF NOT EXISTS self_assessments (
      id TEXT PRIMARY KEY,
      reference_id TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      email TEXT NOT NULL,
      company TEXT DEFAULT '',
      industry_id TEXT DEFAULT '',
      industry_label TEXT DEFAULT '',
      state_id TEXT DEFAULT '',
      state_label TEXT DEFAULT '',
      city_id TEXT DEFAULT '',
      city_label TEXT DEFAULT '',
      locations_count INTEGER NOT NULL DEFAULT 1,
      headcount INTEGER NOT NULL DEFAULT 0,
      work_type TEXT DEFAULT '',
      database_type TEXT DEFAULT '',
      requirements TEXT DEFAULT '',
      recommended_readers INTEGER NOT NULL DEFAULT 0,
      recommended_reader_type TEXT DEFAULT '',
      recommended_software TEXT DEFAULT '',
      recommended_database TEXT DEFAULT '',
      recommended_work_type TEXT DEFAULT '',
      recommendation_notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_self_assessments_created ON self_assessments(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_self_assessments_reference ON self_assessments(reference_id);
    CREATE INDEX IF NOT EXISTS idx_self_assessments_email ON self_assessments(email);

    CREATE TABLE IF NOT EXISTS leadership_team (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'executive',
      message TEXT NOT NULL DEFAULT '',
      photo_url TEXT NOT NULL DEFAULT '',
      video_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_leadership_sort ON leadership_team(sort_order);

    CREATE TABLE IF NOT EXISTS copilot_qas (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'general',
      mode TEXT NOT NULL DEFAULT 'all-in-one',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_copilot_qas_active ON copilot_qas(is_active, sort_order ASC);
  `);

  const leadershipCols = db
    .prepare(`PRAGMA table_info(leadership_team)`)
    .all() as Array<{ name: string }>;
  const leadershipColNames = leadershipCols.map((c) => c.name);
  if (!leadershipColNames.includes('category')) {
    db.exec(`ALTER TABLE leadership_team ADD COLUMN category TEXT NOT NULL DEFAULT 'executive'`);
  }
  if (!leadershipColNames.includes('video_url')) {
    db.exec(`ALTER TABLE leadership_team ADD COLUMN video_url TEXT NOT NULL DEFAULT ''`);
  }
  db.exec(`CREATE INDEX IF NOT EXISTS idx_leadership_category ON leadership_team(category);`);
})();

/* Migration: add detailed self-assessment columns (idempotent) */
(function migrateSelfAssessmentColumns() {
  const selfAssessmentCols = db
    .prepare(`PRAGMA table_info(self_assessments)`)
    .all() as Array<{ name: string }>;
  const colNames = selfAssessmentCols.map((c) => c.name);
  const alterStatements: string[] = [];
  if (!colNames.includes('locations_mode')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN locations_mode TEXT DEFAULT 'single'`);
  if (!colNames.includes('location_details')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN location_details TEXT DEFAULT ''`);
  if (!colNames.includes('reader_technologies')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN reader_technologies TEXT DEFAULT ''`);
  if (!colNames.includes('database_platform')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN database_platform TEXT DEFAULT ''`);
  if (!colNames.includes('has_access_control')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_access_control INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_visitor_management')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_visitor_management INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_company_attendance')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_company_attendance INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_own_bus')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_own_bus INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_field_staff')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_field_staff INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_contract_labour')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_contract_labour INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_canteen')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_canteen INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_hrms')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_hrms INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_cctv')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_cctv INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('has_employee_verification')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN has_employee_verification INTEGER NOT NULL DEFAULT 0`);
  if (!colNames.includes('locations_json')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN locations_json TEXT DEFAULT '[]'`);
  if (!colNames.includes('headcount_by_location')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN headcount_by_location TEXT DEFAULT ''`);
  if (!colNames.includes('deployment_model')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN deployment_model TEXT DEFAULT 'onprem'`);
  if (!colNames.includes('remarks')) alterStatements.push(`ALTER TABLE self_assessments ADD COLUMN remarks TEXT DEFAULT ''`);
  for (const stmt of alterStatements) {
    db.exec(stmt);
  }
})();

(function seedBaselineVacanciesOnce() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'vacancies_seeded_v1'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO vacancies (
       id, user_id, posted_by, title, department, locations,
       employment_type, experience, description, status, created_at, closed_at
     ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 'open', ?, NULL)`
  );

  const baseline = [
    {
      id: '7a9e1010-1b2c-4d3e-8f4a-100000000101',
      postedBy: 'STJ Talent Acquisition',
      title: 'Senior Sales Engineer',
      department: 'SALES ENGINEERING',
      locations: 'Chennai • Bengaluru • Mumbai • Pune',
      employmentType: 'Full-Time',
      experience: '4–8 Years',
      description:
        'B.Tech (ECE/IT/CS) • Lead enterprise biometric & ZTA workforce proposals across automotive and industrial accounts.',
      createdAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: '7a9e1010-1b2c-4d3e-8f4a-100000000102',
      postedBy: 'STJ Talent Acquisition',
      title: 'Embedded Firmware & Security Engineer',
      department: 'EMBEDDED R&D',
      locations: 'New Delhi (Okhla Phase-2 HQ)',
      employmentType: 'Full-Time',
      experience: '2–6 Years',
      description:
        'Design C/C++ firmware, hardware root of trust key provisioning, mTLS stacks, and edge liveness modules for FT2xx/FT3xx, 88xx/89xx, and 78xx/79xx readers.',
      createdAt: '2026-12-02T09:00:00.000Z',
    },
    {
      id: '7a9e1010-1b2c-4d3e-8f4a-100000000103',
      postedBy: 'STJ Talent Acquisition',
      title: 'Field Implementation & AMC Engineer',
      department: 'FIELD OPERATIONS',
      locations: 'Delhi NCR • Bhopal • Ahmedabad',
      employmentType: 'Full-Time',
      experience: '1–4 Years',
      description:
        'Commission turnstile readers, configure Time Office, Trusight BI, & CLMS databases, and manage direct enterprise AMC SLAs.',
      createdAt: '2026-12-03T09:00:00.000Z',
    },
  ];

  for (const row of baseline) {
    insertStmt.run(
      row.id,
      row.postedBy,
      row.title,
      row.department,
      row.locations,
      row.employmentType,
      row.experience,
      row.description,
      row.createdAt
    );
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('vacancies_seeded_v1', '1')`).run();
})();

(function seedAssessmentMastersOnce() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'assessment_masters_seeded_v1'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const now = new Date().toISOString();
  const insertStmt = db.prepare(
    `INSERT INTO assessment_masters (id, category, code, label, description, sort_order, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );

  const INDIAN_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
    'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra',
    'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
    'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Delhi', 'Chandigarh', 'Puducherry', 'Jammu & Kashmir', 'Ladakh'
  ];

  const INDIAN_INDUSTRIES = [
    'Automotive & Manufacturing', 'FMCG & Food Processing', 'Textiles & Apparel',
    'Pharma & Life Sciences', 'Steel & Metals', 'Cement & Infrastructure', 'Chemicals & Process',
    'Mining & Energy', 'Real Estate & Construction', 'Education & Universities',
    'Healthcare & Hospitals', 'Media & Publishing', 'Corporate & IT Services',
    'Banking & Financial Services', 'Retail & E-Commerce', 'Hospitality & Hotels',
    'Logistics & Warehousing', 'Government & PSU', 'Defense & Aerospace', 'Other'
  ];

  const DATABASE_TYPES = [
    'On-Premises SQL Server', 'On-Premises Oracle', 'On-Premises PostgreSQL', 'On-Premises MySQL',
    'Cloud SQL (AWS RDS)', 'Cloud SQL (Azure SQL)', 'Cloud SQL (Google Cloud)', 'SAP HANA',
    'IBM DB2', 'NoSQL / Document DB', 'No Database (File-based)', 'Other'
  ];

  const WORK_TYPES = [
    'Time & Attendance', 'Access Control', 'Contract Labour (CLMS)', 'Canteen Management',
    'Visitor Management', 'Fleet Management', 'Payroll Integration', 'Workforce Management',
    'Trusight BI / Analytics', 'Full ZTA Suite (8 Apps)', 'Other'
  ];

  const READER_TYPES = [
    'FT2xx / FT3xx Face + Smart Card', '88xx / 89xx Fingerprint + Card',
    '78xx / 79xx Smart Card', 'SAVIOR Industrial Reader (MB / MX)', 'Other'
  ];

  const SOFTWARE_OPTIONS = [
    'Time & Attendance + Workforce', 'Payroll & Talent Acquisition',
    'Trusight BI (Zero-Trust)', 'Full ZTA 8-App Suite', 'API 3.0 & SIEM Logging',
    'SAVIOR Copilot for HRMS (Mobile)', 'AMC & Reader Support', 'Other'
  ];

  const models = [
    { category: 'industry', items: INDIAN_INDUSTRIES },
    { category: 'state', items: INDIAN_STATES },
    { category: 'database', items: DATABASE_TYPES },
    { category: 'work_type', items: WORK_TYPES },
    { category: 'reader_type', items: READER_TYPES },
    { category: 'software', items: SOFTWARE_OPTIONS },
  ];

  let sortOrder = 0;
  for (const model of models) {
    for (const [idx, item] of model.items.entries()) {
      const id = crypto.randomUUID();
      insertStmt.run(
        id,
        model.category,
        item.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60),
        item,
        item,
        sortOrder++,
        now,
        now
      );
    }
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('assessment_masters_seeded_v1', '1')`).run();
})();

(function seedLeadershipOnce() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'leadership_seeded_v1'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const existingCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM leadership_team`)
    .get() as { cnt: number };
  if (Number(existingCount?.cnt ?? 0) === 0) {
    const now = new Date().toISOString();
    const insertStmt = db.prepare(
      `INSERT OR IGNORE INTO leadership_team (id, name, title, category, message, photo_url, video_url, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '', '', ?, 1, ?, ?)`
    );
    const defaults = [
      {
        id: 'lead-md-01',
        name: 'Office of the Managing Director',
        title: 'Managing Director & Founder · STJ Electronics',
        category: 'board',
        message:
          'Founded in 1984 with a commitment to indigenous Indian electronics, STJ Electronics designs every SAVIOR circuit board, firmware kernel, and enterprise software module in-house. Our focus remains unwavering: engineering defense-grade reliability backed by direct pan-India service accountability.',
        sortOrder: 1,
      },
      {
        id: 'lead-dir-02',
        name: 'Board of Directors (Operations & Strategy)',
        title: 'Executive Director · Governance & Finance',
        category: 'board',
        message:
          'Guided by ISO 9000, ISO 27000, and CRISIL SE1A standards, our board oversees sovereign manufacturing at Okhla Industrial Area Phase-2 and long-term partnerships with 15,000+ enterprises across automotive, infrastructure, and PSU sectors.',
        sortOrder: 2,
      },
      {
        id: 'lead-cto-03',
        name: 'Chief Technology Officer (R&D)',
        title: 'CTO · Embedded Firmware, ZTA & AI Systems',
        category: 'executive',
        message:
          'Leading STJ’s hardware root of trust, NIST 805 Zero-Trust Architecture, Post-Quantum Cryptography, and SAVIOR Copilot AI initiatives—ensuring zero third-party code across both FT2xx/FT3xx terminals and our 8-application enterprise suite.',
        sortOrder: 3,
      },
      {
        id: 'lead-vpsales-04',
        name: 'VP Enterprise Sales & Solutions',
        title: 'Vice President · Enterprise Sales',
        category: 'executive',
        message:
          'Partnering with CIOs, CISOs, and CHROs across India to modernize multi-plant attendance, CLMS contractor compliance, and Trusight BI deployments across 30,000+ active sites.',
        sortOrder: 4,
      },
      {
        id: 'lead-support-05',
        name: 'Head of Pan-India AMC & Support',
        title: 'Head · Field Engineering & 50+ Service Hubs',
        category: 'management',
        message:
          'Coordinating direct STJ field engineers across 50+ regional hubs to maintain rapid turnstile commissioning, preventive reader health checks, and 4-hour enterprise SLA turnaround.',
        sortOrder: 5,
      },
      {
        id: 'lead-hr-06',
        name: 'Head of People & Talent Acquisition',
        title: 'Head · Human Resources & Culture',
        category: 'management',
        message:
          'Building multi-disciplinary teams across embedded C/C++, Zero-Trust cloud security, industrial QA, and field engineering at our New Delhi headquarters and regional offices.',
        sortOrder: 6,
      },
    ];
    for (const row of defaults) {
      insertStmt.run(row.id, row.name, row.title, row.category, row.message, row.sortOrder, now, now);
    }
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('leadership_seeded_v1', '1')`).run();
})();

(function seedCopilotQasOnce() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'copilot_qas_seeded_v1'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const existingCount = db
    .prepare(`SELECT COUNT(*) AS cnt FROM copilot_qas`)
    .get() as { cnt: number };
  if (Number(existingCount?.cnt ?? 0) === 0) {
    const now = new Date().toISOString();
    const insertStmt = db.prepare(
      `INSERT OR IGNORE INTO copilot_qas (
         id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`
    );
    const starterQas = [
      {
        id: 'qa-savior-readers-01',
        question: 'Which biometric and smart card readers does SAVIOR manufacture?',
        answer:
          'STJ Electronics engineers four indigenous SAVIOR reader families in-house at New Delhi (Okhla Phase-2):\n• FT2xx / FT3xx Series: AI Dual-Lens Facial Recognition + Smart Card with anti-spoof liveness, PoE, and mTLS.\n• 88xx / 89xx Series: Optical Fingerprint + Smart Card terminals for multi-shift plants and turnstiles.\n• 78xx / 79xx Series: High-speed MIFARE DESFire / RFID Smart Card readers for corporate gates.\n• MB / MX Industrial Series: Rugged IP65-grade terminals built for steel, cement, mining, and hazardous zones.',
        keywords: 'reader, hardware, ft2xx, ft3xx, 88xx, 89xx, 78xx, 79xx, mb, mx, biometric, face, fingerprint, smart card, industrial',
        category: 'hardware',
        mode: 'recommend',
        sortOrder: 1,
      },
      {
        id: 'qa-savior-zta-02',
        question: 'How does SAVIOR Zero-Trust Architecture (ZTA) and API 3.0 work?',
        answer:
          'Every SAVIOR terminal and software module runs on 100% STJ-engineered Zero-Trust Architecture (NIST 800-207 aligned):\n• Hardware Root of Trust & signed firmware on every edge reader.\n• TLS 1.2 / 1.3 + Post-Quantum Cryptography (PQC) encrypted push with mTLS device certificates.\n• RESTful API 3.0 + native SIEM syslog streaming and AD / LDAP / IAM SSO.\n• Supports Air-Gapped On-Premises (SQL Server / Oracle / PostgreSQL) as well as Private Cloud & SaaS.',
        keywords: 'zta, zero trust, api 3.0, siem, tls, pqc, mtls, ad, ldap, iam, security, on-prem, saas, dpdp',
        category: 'security',
        mode: 'all-in-one',
        sortOrder: 2,
      },
      {
        id: 'qa-savior-software-03',
        question: 'What modules are included in the SAVIOR Enterprise Software Suite?',
        answer:
          'SAVIOR unifies 8 enterprise workforce and security applications on a single database:\n1. Time Office (TOS) & Multi-Shift Attendance\n2. Access Control & Visitor Gate Pass Management\n3. Contract Labour Management System (CLMS) with statutory compliance\n4. Payroll & Statutory Engine (PF/ESI/TDS)\n5. Canteen & Subsidized Meal Management\n6. Fleet & Company Bus Boarding\n7. SAVIOR Copilot Mobile HRMS (GPS Geo-Fencing, Leave, Payslips)\n8. Trusight BI Executive Workforce Analytics.',
        keywords: 'software, time office, tos, clms, contract labour, payroll, canteen, visitor, trusight, bi, hrms, modules, 8 apps',
        category: 'software',
        mode: 'all-in-one',
        sortOrder: 3,
      },
      {
        id: 'qa-savior-mobile-04',
        question: 'Does SAVIOR support mobile GPS attendance and geo-fencing?',
        answer:
          'Yes. SAVIOR Copilot Mobile HRMS supports polygon GPS geo-fencing, selfie liveness check-in for field teams, real-time shift rosters, leave/regularization approvals, and digital payslips—syncing directly with your central Time Office and Payroll database.',
        keywords: 'mobile, gps, geo-fencing, geofencing, field staff, app, payslip, attendance, hrms',
        category: 'software',
        mode: 'recommend',
        sortOrder: 4,
      },
      {
        id: 'qa-savior-amc-05',
        question: 'How do I request a demo, quote, or pan-India AMC support?',
        answer:
          'STJ Electronics provides direct pan-India AMC and installation support across 50+ service hubs with a 4-hour enterprise SLA.\n• Head Office: X-51, Okhla Industrial Area Phase-2, New Delhi - 110020\n• Phone: +91 11 6564 6000 / +91 11 4981 6000\n• Use the "Send Recommendation to CRM Form" button below or visit the AMC Support Portal for ticket escalation and preventive maintenance.',
        keywords: 'amc, support, demo, quote, contact, phone, address, okhla, delhi, sla, service, engineer',
        category: 'support',
        mode: 'amc',
        sortOrder: 5,
      },
    ];

    for (const row of starterQas) {
      insertStmt.run(
        row.id,
        row.question,
        row.answer,
        row.keywords,
        row.category,
        row.mode,
        row.sortOrder,
        now,
        now
      );
    }
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('copilot_qas_seeded_v1', '1')`).run();
})();

(function seedCopilotGeneralQasV2() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'copilot_qas_seeded_v2'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const now = new Date().toISOString();
  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO copilot_qas (
       id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`
  );

  const extraQas = [
    {
      id: 'qa-savior-sales-06',
      question: 'How can I contact New Sales for a quote or live product demo?',
      answer:
        'Our Enterprise Sales & Solutions team will help you size the right biometric readers and software modules:\n• Share your employee/worker headcount, number of gates/locations, and deployment preference (On-Premises or Cloud/SaaS) right here or via "Send Recommendation to CRM Form".\n• Direct Sales Desk: +91 11 6564 6000 / +91 11 4981 6000 (Mon–Sat, 9:30 AM – 6:30 PM IST)\n• You can also generate an instant Hardware & Software Sizing estimate on our Self-Assessment page.',
      keywords: 'new sales, sales, buy, purchase, price, pricing, cost, quote, quotation, proposal, demo, trial, enquiry, inquiry',
      category: 'sales',
      mode: 'demo',
      sortOrder: 6,
    },
    {
      id: 'qa-savior-about-07',
      question: 'Where is STJ Electronics located and what is SAVIOR company heritage?',
      answer:
        'STJ Electronics Pvt. Ltd. (established in 1984) designs and manufactures SAVIOR hardware and enterprise software 100% in-house in India.\n• Headquarters: X-51, Okhla Industrial Area Phase-2, New Delhi - 110020\n• Scale: 40+ years of R&D, 15,000+ enterprise clients, 30,000+ active sites, and 50+ direct regional support hubs.\n• Certifications: ISO 9000, ISO 27000, CRISIL SE1A, and NIST 805 / DPDP-aligned Zero-Trust Architecture.',
      keywords: 'about, company, stj electronics, address, location, office, head office, okhla, delhi, phone, contact, iso, heritage, general',
      category: 'general',
      mode: 'all-in-one',
      sortOrder: 7,
    },
  ];

  for (const row of extraQas) {
    insertStmt.run(
      row.id,
      row.question,
      row.answer,
      row.keywords,
      row.category,
      row.mode,
      row.sortOrder,
      now,
      now
    );
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('copilot_qas_seeded_v2', '1')`).run();
})();

(function seedCopilotPurchaseQasV3() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'copilot_qas_seeded_v3'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const now = new Date().toISOString();
  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO copilot_qas (
       id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`
  );

  const purchaseQas = [
    {
      id: 'qa-savior-purchase-process-08',
      question: 'How does the general purchase, quotation, and Purchase Order (PO) process work?',
      answer:
        'Purchasing SAVIOR hardware and software is a simple 4-step enterprise flow:\n1. Requirement & Sizing: Share your employee count, number of gates/locations, and deployment model (On-Premises or Cloud/SaaS) in this chat or via the CRM Form.\n2. Formal GST Quotation & BOM: STJ Enterprise Sales issues an official proforma/commercial quote with GST breakup and itemized BOM/BOQ.\n3. Purchase Order (PO) & Vendor Onboarding: Issue a PO to STJ Electronics Pvt. Ltd. (New Delhi); we provide OEM authorization, GST/MSME/ISO certificates for vendor empanelment.\n4. Dispatch & Commissioning: Hardware ships pan-India with remote or on-site field engineering setup.',
      keywords: 'purchase, buy, order, procurement, po, purchase order, quotation, quote, proforma, gst, invoice, vendor, empanelment, bom, boq, tender, oem',
      category: 'purchase',
      mode: 'demo',
      sortOrder: 8,
    },
    {
      id: 'qa-savior-warranty-delivery-09',
      question: 'What warranty, delivery timeline, and installation support are included on purchase?',
      answer:
        'Every new SAVIOR purchase includes manufacturer-direct coverage from STJ Electronics:\n• Hardware Warranty: Standard OEM carry-in/on-site warranty (expandable to 3-year or 5-year comprehensive AMC).\n• Delivery & Dispatch: Ready-stock readers dispatch rapidly across India from our New Delhi HQ and regional hubs.\n• Installation & Training: Guided commissioning of biometric terminals, Time Office/CLMS database setup, and admin training via 50+ STJ service hubs.',
      keywords: 'warranty, guarantee, delivery, dispatch, shipping, lead time, installation, setup, commissioning, amc renewal, replacement',
      category: 'purchase',
      mode: 'recommend',
      sortOrder: 9,
    },
    {
      id: 'qa-savior-licensing-10',
      question: 'How are SAVIOR software licenses and On-Premises vs SaaS billed?',
      answer:
        'SAVIOR supports both perpetual and subscription commercial models:\n• On-Premises (Perpetual License): One-time software & reader hardware purchase hosted on your SQL Server, Oracle, or PostgreSQL infrastructure, with optional annual AMC.\n• Cloud / SaaS Subscription: Annual or multi-year enterprise subscription by active employee slab & device count.\n• Ask in chat with your employee count and preferred modules (Time Office, CLMS, Payroll, Mobile HRMS, Trusight BI) for a custom sizing recommendation.',
      keywords: 'license, licence, licensing, billing, subscription, perpetual, saas, on-prem, price, cost, slab, commercial, payment',
      category: 'purchase',
      mode: 'demo',
      sortOrder: 10,
    },
  ];

  for (const row of purchaseQas) {
    insertStmt.run(
      row.id,
      row.question,
      row.answer,
      row.keywords,
      row.category,
      row.mode,
      row.sortOrder,
      now,
      now
    );
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('copilot_qas_seeded_v3', '1')`).run();
})();

(function seedCopilotSalesSupportQasV4() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'copilot_qas_seeded_v4'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const now = new Date().toISOString();
  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO copilot_qas (
       id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`
  );

  const enterpriseQas = [
    {
      id: 'qa-savior-erp-integration-11',
      question: 'Does SAVIOR integrate with SAP, Oracle, Tally, Zoho People, or custom ERPs via API?',
      answer:
        'Yes. SAVIOR Time Office (TOS), CLMS, and Payroll integrate seamlessly with major ERPs and HRMS platforms:\n• Supported Connectors: SAP ECC / S4HANA, Oracle EBS / Fusion, Microsoft Dynamics, Tally, Zoho People, greytHR, and Darwinbox.\n• API & Database Sync: Finance-Grade REST API 3.0 with signed webhooks, scheduled CSV/SFTP exports, and direct SQL Server / PostgreSQL / Oracle staging table sync.\n• Auditability: Every attendance punch, shift muster, and leave balance sync carries immutable transaction logs.',
      keywords: 'sap, oracle, tally, zoho, greythr, darwinbox, workday, erp, hrms integration, api integration, webhook, rest api, connector, database sync',
      category: 'integration',
      mode: 'all-in-one',
      sortOrder: 11,
    },
    {
      id: 'qa-savior-hardware-comparison-12',
      question: 'How do I choose between Face Recognition (FT2xx/FT3xx), Fingerprint, and Industrial IP65 readers?',
      answer:
        'Select your SAVIOR hardware tier based on site environment and authentication policy:\n• Corporate & Hygienic Campuses: FT2xx / FT3xx AI Dual-Lens Face + Smart Card (<0.3s anti-spoofing liveness, contactless).\n• High-Throughput Offices & Gates: 88xx / 89xx / 78xx Optical Fingerprint + RFID / MIFARE Smart Card readers.\n• Heavy Industry, Mines & Dusty Plants: SAVIOR MB / MX Rugged IP65 Series (weather-sealed, surge-protected, glove/helmet zones).\n• Access Barriers: All series connect directly to Tripod Turnstiles, Flap Barriers, Boom Barriers, and EM Locks via Wiegand / OSDP / Relay.',
      keywords: 'compare, comparison, difference, face vs fingerprint, ft2xx, ft3xx, 88xx, 89xx, ip65, industrial, turnstile, flap barrier, boom barrier, which reader, model selection',
      category: 'hardware',
      mode: 'recommend',
      sortOrder: 12,
    },
    {
      id: 'qa-savior-compliance-certs-13',
      question: 'What government, quality, and statutory certifications do SAVIOR products hold?',
      answer:
        'STJ Electronics (SAVIOR) holds enterprise and public-sector compliance credentials:\n• Product Compliance: BIS, TEC, STQC / UIDAI certified biometric options, and DPIIT Made in India Class-1 OEM hardware.\n• Quality & Information Security: ISO 9001 Quality Management, ISO 27001 Information Security, and CRISIL SE1A rating.\n• Labour & Statutory Ready: Built-in CLRA, Factories Act muster rolls, Form B/C/D registers, PF/ESIC/PT/LWF exports.',
      keywords: 'certificate, certification, bis, tec, stqc, uidai, iso 9001, iso 27001, crisil, make in india, made in india, statutory, clra, factories act, compliance',
      category: 'compliance',
      mode: 'demo',
      sortOrder: 13,
    },
    {
      id: 'qa-savior-offline-buffer-14',
      question: 'What happens if internet or LAN goes down? Do SAVIOR readers store punches offline?',
      answer:
        'Yes. All SAVIOR terminals feature high-capacity non-volatile encrypted local memory:\n• Offline Capacity: Stores 100,000 to 500,000+ transaction logs and full biometric/card templates locally on the device.\n• Zero Punch Loss: Employees keep punching uninterrupted during LAN or WAN outages.\n• Automatic Recovery: Once connectivity returns, buffered logs auto-push in chronological order to Time Office / Cloud over Zero-Trust mTLS.',
      keywords: 'offline, internet down, network drop, buffer, local memory, power failure, auto sync, reconnect, connectivity loss',
      category: 'hardware',
      mode: 'recommend',
      sortOrder: 14,
    },
    {
      id: 'qa-savior-support-offline-15',
      question: 'How do I troubleshoot a SAVIOR reader showing Offline or not syncing punches?',
      answer:
        'Follow this 4-step diagnostic checklist before raising an AMC dispatch ticket:\n1. Power & Link LEDs: Verify 12V DC / PoE supply and confirm solid Ethernet link LEDs at the reader RJ45 port.\n2. Network & IP Reachability: Ping the reader static IP from the Time Office server; verify subnet mask, gateway, and port 443/HTTPS mTLS allowance.\n3. Push Service Status: Check that the SAVIOR Communication / Push Listener service is running on the application server.\n4. Log Ticket if Unresolved: Capture the device serial number and error code in the AMC Support Portal or call +91 11 6564 6000 for 4-hour SLA engineer assistance.',
      keywords: 'troubleshoot, device offline, reader offline, not syncing, sync failed, ping, communication error, lan issue, punch not coming, diagnostic',
      category: 'support',
      mode: 'amc',
      sortOrder: 15,
    },
    {
      id: 'qa-savior-support-biometric-16',
      question: 'What should I do if face or fingerprint verification fails or punches show delayed?',
      answer:
        'Use these quick field-tested resolutions for recognition accuracy & sync speed:\n• Face Readers (FT2xx/FT3xx): Ensure overhead backlight is not directly behind the user, clean both IR/visible lenses, and re-enroll at arm’s length without glare.\n• Optical Fingerprint (88xx/89xx): Wipe the prism sensor with a dry lint-free cloth and enroll 2–3 fingers per user (recommended for shop-floor staff).\n• Sync Delay: Verify NTP time sync on the terminal and confirm batch push interval in Device Settings. Our AMC team can also push remote firmware updates.',
      keywords: 'recognition fail, not matching, face fail, fingerprint fail, sensor dirty, firmware update, punch delay, slow recognition, enrollment issue',
      category: 'support',
      mode: 'amc',
      sortOrder: 16,
    },
    {
      id: 'qa-savior-amc-sla-17',
      question: 'What does SAVIOR Annual Maintenance Contract (AMC) include and what is the SLA?',
      answer:
        'SAVIOR AMC plans keep mission-critical attendance and access gates running year-round:\n• 4-Hour Enterprise SLA: Priority remote diagnostics and field engineer dispatch across 50+ STJ pan-India hubs.\n• Comprehensive vs Non-Comprehensive: Comprehensive covers spare parts, PCB/sensor replacements, firmware upgrades, and preventive maintenance (PM) visits; Non-Comprehensive covers priority labour and PM visits.\n• Multi-Site Consolidated AMC: Renew or bundle hardware + Time Office/CLMS software support under one master SLA via the AMC Support Portal.',
      keywords: 'amc, sla, preventive maintenance, spare parts, comprehensive, non comprehensive, repair, service hub, field engineer, breakdown, renew amc',
      category: 'support',
      mode: 'amc',
      sortOrder: 17,
    },
    {
      id: 'qa-savior-clms-turnstile-18',
      question: 'How does SAVIOR CLMS enforce contractor headcount quotas and gate turnstile blocking?',
      answer:
        'SAVIOR CLMS integrates Work Order compliance directly with physical entry gates:\n• Real-Time Quota Lock: Automatically blocks gate entry on Turnstiles / FT2xx readers when a vendor exceeds sanctioned daily headcount.\n• Statutory Gate Pass Control: Auto-suspends punch access the day a worker’s safety induction, medical fitness, ESIC, or labour license expires.\n• Contractor Billing: Generates shift-wise verified man-day muster rolls ready for invoice reconciliation.',
      keywords: 'clms, contractor, labour quota, gate pass, turnstile block, safety induction, medical expiry, muster roll, contractor billing, gate interlock',
      category: 'software',
      mode: 'all-in-one',
      sortOrder: 18,
    },
  ];

  for (const row of enterpriseQas) {
    insertStmt.run(
      row.id,
      row.question,
      row.answer,
      row.keywords,
      row.category,
      row.mode,
      row.sortOrder,
      now,
      now
    );
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('copilot_qas_seeded_v4', '1')`).run();
})();

(function seedCopilotCapacityUpdatesV5() {
  const alreadySeeded = db
    .prepare(`SELECT value FROM app_meta WHERE key = 'copilot_qas_seeded_v5'`)
    .get() as { value: string } | undefined;
  if (alreadySeeded) return;

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE copilot_qas SET answer = ?, keywords = ?, updated_at = ? WHERE id = 'qa-savior-readers-01'`
  ).run(
    'STJ Electronics engineers four indigenous SAVIOR reader families in-house at New Delhi (Okhla Phase-2) plus vision/mobile attendance endpoints:\n• FT-1xxx / FT2xx / FT3xx Face Series: Dual-lens AI anti-spoof facial terminals scaling across 500 / 1,000 / 3,000 / 5,000 / 10,000 / 30,000 / 50,000 / up to 1,00,000 (1 Lakh) faces with 1,30,000 (1.3 Lakh) offline transaction records.\n• 8xxx / 88xx / 89xx Fingerprint + Card Series: Engineered in 500, 3,000, 5,000, and 10,000 user capacity models with battery backup.\n• 7xxx / 78xx / 79xx Smart Card Series: High-speed MIFARE DESFire readers storing 1,30,000 (1.3 Lakh) offline transactions.\n• MB / MX Industrial IP65 Series: Rugged 500–10,000 user readers for heavy plants, steel & mining.\n• Vision & Mobile: CCTV-Based Attendance Monitoring System and Mobile/Tablet-Based Face Attendance System.',
    'reader, hardware, ft1xxx, ft2xx, ft3xx, 8xxx, 88xx, 89xx, 7xxx, 78xx, 79xx, mb, mx, biometric, face, fingerprint, smart card, industrial, 500, 1000, 3000, 5000, 10000, 30000, 50000, 1 lakh, 1.3 lakh, capacity, records, cctv, mobile, tablet',
    now
  );

  db.prepare(
    `UPDATE copilot_qas SET answer = ?, keywords = ?, updated_at = ? WHERE id = 'qa-savior-offline-buffer-14'`
  ).run(
    'Yes. SAVIOR readers feature high-capacity non-volatile encrypted local memory:\n• Face Readers (FT-1xxx/FT2xx/FT3xx): Up to 1,00,000 (1 Lakh) faces across tiered models (500–1L) and 1,30,000 (1.3 Lakh) transaction records.\n• Smart Card Readers (7xxx/78xx/79xx): 1,30,000 (1.3 Lakh) transaction capacity stored safely offline.\n• Fingerprint Readers (8xxx/88xx/89xx): 500 / 3,000 / 5,000 / 10,000 user capacity options with internal battery backup and automatic recovery over Zero-Trust mTLS.',
    'offline, internet down, network drop, buffer, local memory, capacity, 1.3 lakh, 1 lakh, records, transactions, auto sync, reconnect',
    now
  );

  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO copilot_qas (
       id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'system', ?, ?)`
  );

  const visionQas = [
    {
      id: 'qa-savior-cctv-attendance-19',
      question: 'Does SAVIOR offer a CCTV-based attendance monitoring system?',
      answer:
        'Yes. SAVIOR CCTV-Based Attendance Monitoring System uses AI facial recognition directly over existing RTSP/ONVIF IP CCTV camera streams:\n• Touchless Multi-Face Capture: Automatically logs IN/OUT punches as employees walk through entry corridors or shop floors without queue delays.\n• Tailgating & Zone Alerts: Detects unauthorized zone entry and live occupancy across plant floors.\n• Unified Database: Syncs directly into SAVIOR Time Office (TOS), CLMS, and Payroll under DPDP privacy controls.',
      keywords: 'cctv, camera, tv, surveillance, passive face, attendance monitoring, rtsp, onvif, tailgating, zone occupancy',
      category: 'software',
      mode: 'demo',
      sortOrder: 19,
    },
    {
      id: 'qa-savior-mobile-tablet-face-20',
      question: 'Does SAVIOR support Mobile-Based and Tablet-Based Face Attendance Systems?',
      answer:
        'Yes. SAVIOR provides both Mobile-Based and Tablet-Based AI Face Attendance Systems integrated natively with Time Office & Payroll:\n• Mobile-Based Face Attendance (iOS & Android): Employee selfie liveness detection paired with cryptographic GPS polygon geo-fencing and mock-GPS rejection for field and sales staff.\n• Tablet-Based Face Attendance (Kiosk Mode): Turn standard Android/Enterprise tablets into 1:N rapid facial kiosks for reception lobbies, construction sites, remote branches, and shuttle buses.\n• Zero Punch Loss: Works seamlessly with offline encrypted caching and syncs over TLS 1.3.',
      keywords: 'mobile, tablet, kiosk, face attendance, field staff, selfie, liveness, gps, geofencing, android, ios',
      category: 'software',
      mode: 'demo',
      sortOrder: 20,
    },
  ];

  for (const row of visionQas) {
    insertStmt.run(
      row.id,
      row.question,
      row.answer,
      row.keywords,
      row.category,
      row.mode,
      row.sortOrder,
      now,
      now
    );
  }

  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('copilot_qas_seeded_v5', '1')`).run();
})();

export type AppRole = 'tenantadmin' | 'admin' | 'approver' | 'customer' | 'vendor' | 'viewer' | 'visitor';
export type UserProfileType = 'staff' | 'recruitment' | 'visitor';

export interface DbUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  department: string;
  role: AppRole;
  profileType: UserProfileType;
  tenantId?: string;
  createdId?: string;
  updatedId?: string;
  createdDate?: string;
  updatedDate?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DbEmployeeMedia {
  id: string;
  userId: string | null;
  title: string;
  uploaderName: string;
  department: string;
  mediaType: 'photo' | 'video' | 'other';
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  caption: string;
  mediaUrl: string;
  createdAt: string;
}

export interface DbSubmissionRecord {
  referenceId: string;
  type: string;
  createdAt: string;
  payload: Record<string, unknown>;
}

export interface DbVacancy {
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

export interface DbCandidateApplication {
  id: string;
  vacancyId: string | null;
  roleTitle: string;
  fullName: string;
  email: string;
  phone: string;
  preferredCity: string;
  summary: string;
  resumeFileName: string;
  resumeMimeType: string;
  resumeDataUrl: string;
  profileType: 'recruitment';
  status: 'pending_hr' | 'interview_confirmed' | 'completed' | 'rejected';
  candidateUserId: string | null;
  candidateUsername: string;
  confirmedBy: string;
  hrNotes: string;
  createdAt: string;
  confirmedAt: string | null;
}

export type CandidateDocCategory =
  | 'education_certificate'
  | 'marksheet'
  | 'resume_cv'
  | 'id_proof'
  | 'experience_letter'
  | 'other';

export interface DbCandidateDocument {
  id: string;
  applicationId: string;
  userId: string;
  docCategory: CandidateDocCategory;
  title: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileDataUrl: string;
  notes: string;
  uploadedAt: string;
}

export interface DbInterviewSchedule {
  id: string;
  applicationId: string;
  userId: string;
  candidateName: string;
  candidateEmail: string;
  roleTitle: string;
  interviewDate: string;
  interviewTime: string;
  interviewMode: 'In-Person (Okhla HQ)' | 'Video Call' | 'Regional Hub';
  panelNotes: string;
  status: 'scheduled' | 'rescheduled' | 'completed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface DbVisitorPass {
  id: string;
  visitorUserId: string | null;
  visitorUsername: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  purposeOfVisit: string;
  departmentToVisit: string;
  preferredDate: string;
  requestedTime: string;
  visitHours: string;
  photoDataUrl: string;
  notes: string;
  status: 'pending_approval' | 'approved_awaiting_submission' | 'confirmed' | 'rejected';
  approvedBy: string;
  requestedAt: string;
  approvedAt: string | null;
  confirmedAt: string | null;
}

export interface DbEmailDispatch {
  id: string;
  category: 'recruitment_interview' | 'visitor_pass';
  relatedId: string;
  recipientEmail: string;
  recipientName: string;
  usernameIssued: string;
  portalPath: string;
  subject: string;
  bodyPreview: string;
  sentBy: string;
  createdAt: string;
}

export interface DbAssessmentMaster {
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

export interface DbSelfAssessment {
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
  locationsJson: string;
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

export interface CreateAssessmentMasterInput {
  category: string;
  code: string;
  label: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateAssessmentMasterInput {
  category?: string;
  code?: string;
  label?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface SubmitSelfAssessmentInput {
  customerName: string;
  contactPerson: string;
  contactNumber: string;
  email: string;
  company?: string;
  industryId?: string;
  industryLabel?: string;
  stateId?: string;
  stateLabel?: string;
  cityId?: string;
  cityLabel?: string;
  locationsCount?: number;
  locationsMode?: string;
  locationDetails?: string;
  locationsJson?: string;
  headcount?: number;
  headcountByLocation?: string;
  workType?: string;
  readerTechnologies?: string;
  databasePlatform?: string;
  hasAccessControl?: boolean;
  hasVisitorManagement?: boolean;
  hasCompanyAttendance?: boolean;
  hasOwnBus?: boolean;
  hasFieldStaff?: boolean;
  hasContractLabour?: boolean;
  hasCanteen?: boolean;
  hasHrms?: boolean;
  hasCctv?: boolean;
  hasEmployeeVerification?: boolean;
  deploymentModel?: string;
  requirements?: string;
  remarks?: string;
}

const ALLOWED_DATA_URL_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:image/gif;base64,',
  'data:image/bmp;base64,',
  'data:video/mp4;base64,',
  'data:video/webm;base64,',
  'data:video/quicktime;base64,',
  'data:video/ogg;base64,',
  'data:audio/mpeg;base64,',
  'data:audio/mp3;base64,',
  'data:audio/wav;base64,',
  'data:audio/ogg;base64,',
  'data:audio/webm;base64,',
  'data:application/pdf;base64,',
  'data:application/vnd.ms-powerpoint;base64,',
  'data:application/vnd.openxmlformats-officedocument.presentationml.presentation;base64,',
  'data:application/msword;base64,',
  'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,',
  'data:application/vnd.ms-excel;base64,',
  'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,',
  'data:text/plain;base64,',
  'data:text/csv;base64,',
  'data:application/zip;base64,',
  'data:application/octet-stream;base64,',
];

const IMAGE_DATA_URL_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:image/gif;base64,',
  'data:image/bmp;base64,',
];

export function sanitizeMediaDataUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:image/svg')
  ) {
    return '';
  }
  const allowed = ALLOWED_DATA_URL_PREFIXES.some((prefix) => lower.startsWith(prefix));
  if (!allowed) return '';
  if (trimmed.length > 24 * 1024 * 1024) return '';
  return trimmed;
}

export function sanitizePhotoDataUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (!IMAGE_DATA_URL_PREFIXES.some((prefix) => lower.startsWith(prefix))) return '';
  if (trimmed.length > 10 * 1024 * 1024) return '';
  return trimmed;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function countAdmins(): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role IN ('tenantadmin', 'admin')`)
    .get() as { cnt: number };
  return Number(row?.cnt ?? 0);
}

export function countTenantAdmins(): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'tenantadmin'`)
    .get() as { cnt: number };
  return Number(row?.cnt ?? 0);
}

export function countUsers(): number {
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  return Number(row?.cnt ?? 0);
}

function mapUserRow(row: {
  id: string;
  username: string;
  email: string;
  full_name: string;
  department: string;
  role: AppRole;
  profile_type: UserProfileType;
  created_at: string;
}): DbUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    department: row.department,
    role: row.role,
    profileType: row.profile_type,
    tenantId: 'T20261215000001',
    createdId: 'system',
    updatedId: 'system',
    createdDate: row.created_at,
    updatedDate: row.created_at,
    createdAt: row.created_at,
    updatedAt: row.created_at,
  };
}

export function findUserByIdentifier(
  identifier: string
): (DbUser & { passwordHash: string }) | null {
  const normalized = identifier.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, username, email, full_name, department, role, profile_type, password_hash, created_at
       FROM users WHERE lower(email) = ? OR lower(username) = ?`
    )
    .get(normalized, normalized) as
    | {
        id: string;
        username: string;
        email: string;
        full_name: string;
        department: string;
        role: AppRole;
        profile_type: UserProfileType;
        password_hash: string;
        created_at: string;
      }
    | undefined;

  if (!row) return null;
  return {
    ...mapUserRow(row),
    passwordHash: row.password_hash,
  };
}

export function findUserByEmail(
  email: string
): (DbUser & { passwordHash: string }) | null {
  return findUserByIdentifier(email);
}

export function findUserById(id: string): DbUser | null {
  const row = db
    .prepare(
      `SELECT id, username, email, full_name, department, role, profile_type, created_at
       FROM users WHERE id = ?`
    )
    .get(id) as
    | {
        id: string;
        username: string;
        email: string;
        full_name: string;
        department: string;
        role: AppRole;
        profile_type: UserProfileType;
        created_at: string;
      }
    | undefined;

  return row ? mapUserRow(row) : null;
}

export function listAllUsers(limit = 200): DbUser[] {
  const rows = db
    .prepare(
      `SELECT id, username, email, full_name, department, role, profile_type, created_at
       FROM users
       ORDER BY CASE role
         WHEN 'tenantadmin' THEN 0
         WHEN 'admin' THEN 1
         WHEN 'viewer' THEN 2
         ELSE 3
       END, created_at DESC
       LIMIT ?`
    )
    .all(limit) as Array<{
    id: string;
    username: string;
    email: string;
    full_name: string;
    department: string;
    role: AppRole;
    profile_type: UserProfileType;
    created_at: string;
  }>;

  return rows.map(mapUserRow);
}

export function createUser(input: {
  username?: string;
  email: string;
  fullName: string;
  department: string;
  role: AppRole;
  profileType?: UserProfileType;
  password: string;
}): DbUser {
  const id = crypto.randomUUID();
  const email = input.email.trim().toLowerCase();
  const username = (input.username?.trim() || email).toLowerCase();
  const profileType: UserProfileType =
    input.profileType ?? (input.role === 'visitor' ? 'visitor' : 'staff');
  const createdAt = new Date().toISOString();
  const passwordHash = hashPassword(input.password);

  db.prepare(
    `INSERT INTO users (id, username, email, full_name, department, role, profile_type, password_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    username,
    email,
    input.fullName.trim(),
    input.department.trim(),
    input.role,
    profileType,
    passwordHash,
    createdAt
  );

  return {
    id,
    username,
    email,
    fullName: input.fullName.trim(),
    department: input.department.trim(),
    role: input.role,
    profileType,
    createdAt,
  };
}

export function updateUserRoleAndProfile(
  id: string,
  role: AppRole,
  profileType: UserProfileType
): DbUser | null {
  db.prepare(`UPDATE users SET role = ?, profile_type = ? WHERE id = ?`).run(
    role,
    profileType,
    id
  );
  return findUserById(id);
}

export function updateUserDetails(
  id: string,
  input: {
    fullName?: string;
    department?: string;
    role?: AppRole;
    profileType?: UserProfileType;
  }
): DbUser | null {
  const existing = findUserById(id);
  if (!existing) return null;
  const fullName = input.fullName?.trim() || existing.fullName;
  const department = input.department?.trim() ?? existing.department;
  const role = input.role ?? existing.role;
  const profileType = input.profileType ?? existing.profileType;
  db.prepare(
    `UPDATE users SET full_name = ?, department = ?, role = ?, profile_type = ? WHERE id = ?`
  ).run(fullName, department, role, profileType, id);
  return findUserById(id);
}

export function resetUserPasswordAndProfile(input: {
  userId: string;
  password: string;
  role?: AppRole;
  profileType?: UserProfileType;
}): DbUser | null {
  const existing = findUserById(input.userId);
  if (!existing) return null;
  const passwordHash = hashPassword(input.password);
  const nextRole = input.role ?? existing.role;
  const nextProfile = input.profileType ?? existing.profileType;
  db.prepare(
    `UPDATE users SET password_hash = ?, role = ?, profile_type = ? WHERE id = ?`
  ).run(passwordHash, nextRole, nextProfile, input.userId);
  return findUserById(input.userId);
}

export function upsertEnvAdminUser(email: string, password: string): DbUser {
  const normalized = email.trim().toLowerCase();
  const existing = findUserByEmail(normalized);
  const passwordHash = hashPassword(password);
  if (existing) {
    db.prepare(
      `UPDATE users SET role = 'tenantadmin', profile_type = 'staff', password_hash = ? WHERE id = ?`
    ).run(passwordHash, existing.id);
    return {
      id: existing.id,
      username: existing.username,
      email: existing.email,
      fullName: existing.fullName,
      department: existing.department,
      role: 'tenantadmin',
      profileType: 'staff',
      createdAt: existing.createdAt,
    };
  }
  return createUser({
    username: normalized,
    email: normalized,
    fullName: 'STJ Tenant Admin',
    department: 'Embedded R&D (Okhla HQ)',
    role: 'tenantadmin',
    profileType: 'staff',
    password,
  });
}

/* ========================================================================
 * JWT Session Store & FAPI 3.0 Idempotency Ledger
 * ====================================================================== */

export function registerSessionJti(
  jti: string,
  userId: string,
  expiresAtIso: string
): void {
  db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).run(new Date().toISOString());
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(hashSessionToken(jti), userId, expiresAtIso, new Date().toISOString());
}

export function getUserByActiveSessionJti(jti: string): DbUser | null {
  if (!jti) return null;
  const tokenHash = hashSessionToken(jti);
  const now = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.email, u.full_name, u.department, u.role, u.profile_type, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, now) as
    | {
        id: string;
        username: string;
        email: string;
        full_name: string;
        department: string;
        role: AppRole;
        profile_type: UserProfileType;
        created_at: string;
      }
    | undefined;

  return row ? mapUserRow(row) : null;
}

export function deleteSessionByJti(jti: string): void {
  if (!jti) return;
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(hashSessionToken(jti));
}

export function getIdempotentResponse(
  key: string,
  method: string,
  reqPath: string,
  userId: string
): { statusCode: number; body: Record<string, unknown> } | null {
  const row = db
    .prepare(
      `SELECT status_code, response_json
       FROM idempotency_keys
       WHERE key = ? AND method = ? AND path = ? AND user_id = ?`
    )
    .get(key, method, reqPath, userId) as
    | { status_code: number; response_json: string }
    | undefined;
  if (!row) return null;
  try {
    return {
      statusCode: row.status_code,
      body: JSON.parse(row.response_json) as Record<string, unknown>,
    };
  } catch {
    return null;
  }
}

export function saveIdempotentResponse(
  key: string,
  method: string,
  reqPath: string,
  userId: string,
  statusCode: number,
  body: Record<string, unknown>
): void {
  db.prepare(
    `INSERT OR IGNORE INTO idempotency_keys (key, method, path, user_id, status_code, response_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(key, method, reqPath, userId, statusCode, JSON.stringify(body), new Date().toISOString());
}

export function listEmployeeMedia(limit = 100): DbEmployeeMedia[] {
  const rows = db
    .prepare(
      `SELECT id, user_id, title, uploader_name, department, media_type,
              file_name, mime_type, file_size_bytes, caption, media_data_url, created_at
       FROM employee_media
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(limit) as Array<{
    id: string;
    user_id: string | null;
    title: string;
    uploader_name: string;
    department: string;
    media_type: 'photo' | 'video' | 'other';
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    caption: string;
    media_data_url: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    uploaderName: row.uploader_name,
    department: row.department,
    mediaType: row.media_type,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    caption: row.caption,
    mediaUrl: row.media_data_url,
    createdAt: row.created_at,
  }));
}

export function insertEmployeeMedia(record: DbEmployeeMedia): DbEmployeeMedia {
  db.prepare(
    `INSERT INTO employee_media (
       id, user_id, title, uploader_name, department, media_type,
       file_name, mime_type, file_size_bytes, caption, media_data_url, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.userId,
    record.title,
    record.uploaderName,
    record.department,
    record.mediaType,
    record.fileName,
    record.mimeType,
    record.fileSizeBytes,
    record.caption,
    record.mediaUrl,
    record.createdAt
  );
  return record;
}

export function findEmployeeMediaById(id: string): { id: string; userId: string | null } | null {
  const row = db
    .prepare(`SELECT id, user_id FROM employee_media WHERE id = ?`)
    .get(id) as { id: string; user_id: string | null } | undefined;
  if (!row) return null;
  return { id: row.id, userId: row.user_id };
}

export function deleteEmployeeMediaById(id: string): boolean {
  const result = db.prepare(`DELETE FROM employee_media WHERE id = ?`).run(id);
  return Number(result.changes ?? 0) > 0;
}

export function insertSubmission(record: DbSubmissionRecord): DbSubmissionRecord {
  db.prepare(
    `INSERT INTO submissions (reference_id, type, payload_json, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(record.referenceId, record.type, JSON.stringify(record.payload), record.createdAt);
  return record;
}

export function listSubmissions(limit = 200): DbSubmissionRecord[] {
  const rows = db
    .prepare(
      `SELECT reference_id, type, payload_json, created_at
       FROM submissions
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(limit) as Array<{
    reference_id: string;
    type: string;
    payload_json: string;
    created_at: string;
  }>;

  return rows.map((row) => {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(row.payload_json) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
    return {
      referenceId: row.reference_id,
      type: row.type,
      createdAt: row.created_at,
      payload: parsed,
    };
  });
}

export function listVacancies(includeClosed: boolean, limit = 100): DbVacancy[] {
  const sql = includeClosed
    ? `SELECT id, user_id, posted_by, title, department, locations, employment_type,
              experience, description, status, created_at, closed_at
       FROM vacancies
       ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC
       LIMIT ?`
    : `SELECT id, user_id, posted_by, title, department, locations, employment_type,
              experience, description, status, created_at, closed_at
       FROM vacancies
       WHERE status = 'open'
       ORDER BY created_at DESC
       LIMIT ?`;

  const rows = db.prepare(sql).all(limit) as Array<{
    id: string;
    user_id: string | null;
    posted_by: string;
    title: string;
    department: string;
    locations: string;
    employment_type: string;
    experience: string;
    description: string;
    status: 'open' | 'closed';
    created_at: string;
    closed_at: string | null;
  }>;

  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    postedBy: row.posted_by,
    title: row.title,
    department: row.department,
    locations: row.locations,
    employmentType: row.employment_type,
    experience: row.experience,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    closedAt: row.closed_at,
  }));
}

export function insertVacancy(record: DbVacancy): DbVacancy {
  db.prepare(
    `INSERT INTO vacancies (
       id, user_id, posted_by, title, department, locations,
       employment_type, experience, description, status, created_at, closed_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.userId,
    record.postedBy,
    record.title,
    record.department,
    record.locations,
    record.employmentType,
    record.experience,
    record.description,
    record.status,
    record.createdAt,
    record.closedAt
  );
  return record;
}

export function findVacancyById(id: string): DbVacancy | null {
  const row = db
    .prepare(
      `SELECT id, user_id, posted_by, title, department, locations, employment_type,
              experience, description, status, created_at, closed_at
       FROM vacancies WHERE id = ?`
    )
    .get(id) as
    | {
        id: string;
        user_id: string | null;
        posted_by: string;
        title: string;
        department: string;
        locations: string;
        employment_type: string;
        experience: string;
        description: string;
        status: 'open' | 'closed';
        created_at: string;
        closed_at: string | null;
      }
    | undefined;

  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    postedBy: row.posted_by,
    title: row.title,
    department: row.department,
    locations: row.locations,
    employmentType: row.employment_type,
    experience: row.experience,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    closedAt: row.closed_at,
  };
}

export function updateVacancyStatus(
  id: string,
  status: 'open' | 'closed'
): DbVacancy | null {
  const closedAt = status === 'closed' ? new Date().toISOString() : null;
  db.prepare(`UPDATE vacancies SET status = ?, closed_at = ? WHERE id = ?`).run(
    status,
    closedAt,
    id
  );
  return findVacancyById(id);
}

export function deleteVacancyById(id: string): boolean {
  const result = db.prepare(`DELETE FROM vacancies WHERE id = ?`).run(id);
  return Number(result.changes ?? 0) > 0;
}

/* ========================================================================
 * Candidate Recruitment Applications, Educational Docs & Interview Calendar
 * ====================================================================== */

function mapCandidateApplicationRow(row: {
  id: string;
  vacancy_id: string | null;
  role_title: string;
  full_name: string;
  email: string;
  phone: string;
  preferred_city: string;
  summary: string;
  resume_file_name: string;
  resume_mime_type: string;
  resume_data_url: string;
  profile_type: 'recruitment';
  status: 'pending_hr' | 'interview_confirmed' | 'completed' | 'rejected';
  candidate_user_id: string | null;
  candidate_username: string;
  confirmed_by: string;
  hr_notes: string;
  created_at: string;
  confirmed_at: string | null;
}): DbCandidateApplication {
  return {
    id: row.id,
    vacancyId: row.vacancy_id,
    roleTitle: row.role_title,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    preferredCity: row.preferred_city,
    summary: row.summary,
    resumeFileName: row.resume_file_name,
    resumeMimeType: row.resume_mime_type,
    resumeDataUrl: row.resume_data_url,
    profileType: row.profile_type,
    status: row.status,
    candidateUserId: row.candidate_user_id,
    candidateUsername: row.candidate_username,
    confirmedBy: row.confirmed_by,
    hrNotes: row.hr_notes,
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at,
  };
}

export function insertCandidateApplication(
  record: DbCandidateApplication
): DbCandidateApplication {
  db.prepare(
    `INSERT INTO candidate_applications (
       id, vacancy_id, role_title, full_name, email, phone, preferred_city,
       summary, resume_file_name, resume_mime_type, resume_data_url, profile_type,
       status, candidate_user_id, candidate_username, confirmed_by, hr_notes,
       created_at, confirmed_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.vacancyId,
    record.roleTitle,
    record.fullName,
    record.email,
    record.phone,
    record.preferredCity,
    record.summary,
    record.resumeFileName,
    record.resumeMimeType,
    record.resumeDataUrl,
    record.profileType,
    record.status,
    record.candidateUserId,
    record.candidateUsername,
    record.confirmedBy,
    record.hrNotes,
    record.createdAt,
    record.confirmedAt
  );
  return record;
}

export function listCandidateApplications(limit = 150): DbCandidateApplication[] {
  const rows = db
    .prepare(
      `SELECT id, vacancy_id, role_title, full_name, email, phone, preferred_city,
              summary, resume_file_name, resume_mime_type, resume_data_url, profile_type,
              status, candidate_user_id, candidate_username, confirmed_by, hr_notes,
              created_at, confirmed_at
       FROM candidate_applications
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(limit) as Array<Parameters<typeof mapCandidateApplicationRow>[0]>;

  return rows.map(mapCandidateApplicationRow);
}

export function findCandidateApplicationById(id: string): DbCandidateApplication | null {
  const row = db
    .prepare(
      `SELECT id, vacancy_id, role_title, full_name, email, phone, preferred_city,
              summary, resume_file_name, resume_mime_type, resume_data_url, profile_type,
              status, candidate_user_id, candidate_username, confirmed_by, hr_notes,
              created_at, confirmed_at
       FROM candidate_applications WHERE id = ?`
    )
    .get(id) as Parameters<typeof mapCandidateApplicationRow>[0] | undefined;

  return row ? mapCandidateApplicationRow(row) : null;
}

export function listCandidateApplicationsByUserId(userId: string): DbCandidateApplication[] {
  const rows = db
    .prepare(
      `SELECT id, vacancy_id, role_title, full_name, email, phone, preferred_city,
              summary, resume_file_name, resume_mime_type, resume_data_url, profile_type,
              status, candidate_user_id, candidate_username, confirmed_by, hr_notes,
              created_at, confirmed_at
       FROM candidate_applications
       WHERE candidate_user_id = ?
       ORDER BY created_at DESC`
    )
    .all(userId) as Array<Parameters<typeof mapCandidateApplicationRow>[0]>;

  return rows.map(mapCandidateApplicationRow);
}

export function confirmCandidateApplicationInterview(input: {
  applicationId: string;
  candidateUserId: string;
  candidateUsername: string;
  confirmedBy: string;
  hrNotes: string;
}): DbCandidateApplication | null {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE candidate_applications
     SET status = 'interview_confirmed',
         candidate_user_id = ?,
         candidate_username = ?,
         confirmed_by = ?,
         hr_notes = ?,
         confirmed_at = ?
     WHERE id = ?`
  ).run(
    input.candidateUserId,
    input.candidateUsername,
    input.confirmedBy,
    input.hrNotes,
    now,
    input.applicationId
  );
  return findCandidateApplicationById(input.applicationId);
}

export function insertCandidateDocument(
  record: DbCandidateDocument
): DbCandidateDocument {
  db.prepare(
    `INSERT INTO candidate_documents (
       id, application_id, user_id, doc_category, title, file_name,
       mime_type, file_size_bytes, file_data_url, notes, uploaded_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.applicationId,
    record.userId,
    record.docCategory,
    record.title,
    record.fileName,
    record.mimeType,
    record.fileSizeBytes,
    record.fileDataUrl,
    record.notes,
    record.uploadedAt
  );
  return record;
}

export function listCandidateDocumentsByApplication(
  applicationId: string
): DbCandidateDocument[] {
  const rows = db
    .prepare(
      `SELECT id, application_id, user_id, doc_category, title, file_name,
              mime_type, file_size_bytes, file_data_url, notes, uploaded_at
       FROM candidate_documents
       WHERE application_id = ?
       ORDER BY uploaded_at DESC`
    )
    .all(applicationId) as Array<{
    id: string;
    application_id: string;
    user_id: string;
    doc_category: CandidateDocCategory;
    title: string;
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    file_data_url: string;
    notes: string;
    uploaded_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    applicationId: row.application_id,
    userId: row.user_id,
    docCategory: row.doc_category,
    title: row.title,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    fileDataUrl: row.file_data_url,
    notes: row.notes,
    uploadedAt: row.uploaded_at,
  }));
}

export function listCandidateDocumentsByUser(userId: string): DbCandidateDocument[] {
  const rows = db
    .prepare(
      `SELECT id, application_id, user_id, doc_category, title, file_name,
              mime_type, file_size_bytes, file_data_url, notes, uploaded_at
       FROM candidate_documents
       WHERE user_id = ?
       ORDER BY uploaded_at DESC`
    )
    .all(userId) as Array<{
    id: string;
    application_id: string;
    user_id: string;
    doc_category: CandidateDocCategory;
    title: string;
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    file_data_url: string;
    notes: string;
    uploaded_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    applicationId: row.application_id,
    userId: row.user_id,
    docCategory: row.doc_category,
    title: row.title,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSizeBytes: row.file_size_bytes,
    fileDataUrl: row.file_data_url,
    notes: row.notes,
    uploadedAt: row.uploaded_at,
  }));
}

export function findCandidateDocumentById(id: string): { id: string; userId: string } | null {
  const row = db
    .prepare(`SELECT id, user_id FROM candidate_documents WHERE id = ?`)
    .get(id) as { id: string; user_id: string } | undefined;
  return row ? { id: row.id, userId: row.user_id } : null;
}

export function deleteCandidateDocumentById(id: string): boolean {
  const result = db.prepare(`DELETE FROM candidate_documents WHERE id = ?`).run(id);
  return Number(result.changes ?? 0) > 0;
}

function mapInterviewRow(row: {
  id: string;
  application_id: string;
  user_id: string;
  candidate_name: string;
  candidate_email: string;
  role_title: string;
  interview_date: string;
  interview_time: string;
  interview_mode: 'In-Person (Okhla HQ)' | 'Video Call' | 'Regional Hub';
  panel_notes: string;
  status: 'scheduled' | 'rescheduled' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}): DbInterviewSchedule {
  return {
    id: row.id,
    applicationId: row.application_id,
    userId: row.user_id,
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
    roleTitle: row.role_title,
    interviewDate: row.interview_date,
    interviewTime: row.interview_time,
    interviewMode: row.interview_mode,
    panelNotes: row.panel_notes,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function upsertInterviewSchedule(
  record: DbInterviewSchedule
): DbInterviewSchedule {
  const existing = db
    .prepare(`SELECT id FROM interview_schedules WHERE application_id = ?`)
    .get(record.applicationId) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE interview_schedules
       SET interview_date = ?, interview_time = ?, interview_mode = ?,
           panel_notes = ?, status = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      record.interviewDate,
      record.interviewTime,
      record.interviewMode,
      record.panelNotes,
      record.status,
      record.updatedAt,
      existing.id
    );
    const updated = db
      .prepare(`SELECT * FROM interview_schedules WHERE id = ?`)
      .get(existing.id) as Parameters<typeof mapInterviewRow>[0];
    return mapInterviewRow(updated);
  }

  db.prepare(
    `INSERT INTO interview_schedules (
       id, application_id, user_id, candidate_name, candidate_email,
       role_title, interview_date, interview_time, interview_mode,
       panel_notes, status, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.applicationId,
    record.userId,
    record.candidateName,
    record.candidateEmail,
    record.roleTitle,
    record.interviewDate,
    record.interviewTime,
    record.interviewMode,
    record.panelNotes,
    record.status,
    record.createdAt,
    record.updatedAt
  );
  return record;
}

export function listInterviewSchedules(limit = 200): DbInterviewSchedule[] {
  const rows = db
    .prepare(
      `SELECT id, application_id, user_id, candidate_name, candidate_email,
              role_title, interview_date, interview_time, interview_mode,
              panel_notes, status, created_at, updated_at
       FROM interview_schedules
       ORDER BY interview_date ASC, interview_time ASC
       LIMIT ?`
    )
    .all(limit) as Array<Parameters<typeof mapInterviewRow>[0]>;

  return rows.map(mapInterviewRow);
}

export function listInterviewSchedulesByUserId(userId: string): DbInterviewSchedule[] {
  const rows = db
    .prepare(
      `SELECT id, application_id, user_id, candidate_name, candidate_email,
              role_title, interview_date, interview_time, interview_mode,
              panel_notes, status, created_at, updated_at
       FROM interview_schedules
       WHERE user_id = ?
       ORDER BY interview_date ASC, interview_time ASC`
    )
    .all(userId) as Array<Parameters<typeof mapInterviewRow>[0]>;

  return rows.map(mapInterviewRow);
}

/* ========================================================================
 * Visitor Pass Requests, Approvals & Confirmed Gate Passes
 * ====================================================================== */

function mapVisitorPassRow(row: {
  id: string;
  visitor_user_id: string | null;
  visitor_username: string;
  full_name: string;
  email: string;
  phone: string;
  organization: string;
  purpose_of_visit: string;
  department_to_visit: string;
  preferred_date: string;
  requested_time: string;
  visit_hours: string;
  photo_data_url: string;
  notes: string;
  status: 'pending_approval' | 'approved_awaiting_submission' | 'confirmed' | 'rejected';
  approved_by: string;
  requested_at: string;
  approved_at: string | null;
  confirmed_at: string | null;
}): DbVisitorPass {
  return {
    id: row.id,
    visitorUserId: row.visitor_user_id,
    visitorUsername: row.visitor_username,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    purposeOfVisit: row.purpose_of_visit,
    departmentToVisit: row.department_to_visit,
    preferredDate: row.preferred_date,
    requestedTime: row.requested_time,
    visitHours: row.visit_hours,
    photoDataUrl: row.photo_data_url,
    notes: row.notes,
    status: row.status,
    approvedBy: row.approved_by,
    requestedAt: row.requested_at,
    approvedAt: row.approved_at,
    confirmedAt: row.confirmed_at,
  };
}

export function insertVisitorPass(record: DbVisitorPass): DbVisitorPass {
  db.prepare(
    `INSERT INTO visitor_passes (
       id, visitor_user_id, visitor_username, full_name, email, phone, organization,
       purpose_of_visit, department_to_visit, preferred_date, requested_time, visit_hours,
       photo_data_url, notes, status, approved_by, requested_at, approved_at, confirmed_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.visitorUserId,
    record.visitorUsername,
    record.fullName,
    record.email,
    record.phone,
    record.organization,
    record.purposeOfVisit,
    record.departmentToVisit,
    record.preferredDate,
    record.requestedTime,
    record.visitHours,
    record.photoDataUrl,
    record.notes,
    record.status,
    record.approvedBy,
    record.requestedAt,
    record.approvedAt,
    record.confirmedAt
  );
  return record;
}

export function listVisitorPasses(limit = 150): DbVisitorPass[] {
  const rows = db
    .prepare(`SELECT * FROM visitor_passes ORDER BY requested_at DESC LIMIT ?`)
    .all(limit) as Array<Parameters<typeof mapVisitorPassRow>[0]>;
  return rows.map(mapVisitorPassRow);
}

export function listVisitorPassesByUserId(userId: string): DbVisitorPass[] {
  const rows = db
    .prepare(`SELECT * FROM visitor_passes WHERE visitor_user_id = ? ORDER BY requested_at DESC`)
    .all(userId) as Array<Parameters<typeof mapVisitorPassRow>[0]>;
  return rows.map(mapVisitorPassRow);
}

export function findVisitorPassById(id: string): DbVisitorPass | null {
  const row = db
    .prepare(`SELECT * FROM visitor_passes WHERE id = ?`)
    .get(id) as Parameters<typeof mapVisitorPassRow>[0] | undefined;
  return row ? mapVisitorPassRow(row) : null;
}

export function approveVisitorPass(input: {
  passId: string;
  visitorUserId: string;
  visitorUsername: string;
  approvedBy: string;
}): DbVisitorPass | null {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE visitor_passes
     SET status = 'approved_awaiting_submission',
         visitor_user_id = ?,
         visitor_username = ?,
         approved_by = ?,
         approved_at = ?
     WHERE id = ?`
  ).run(
    input.visitorUserId,
    input.visitorUsername,
    input.approvedBy,
    now,
    input.passId
  );
  return findVisitorPassById(input.passId);
}

export function rejectVisitorPass(passId: string, approvedBy: string): DbVisitorPass | null {
  db.prepare(
    `UPDATE visitor_passes SET status = 'rejected', approved_by = ? WHERE id = ?`
  ).run(approvedBy, passId);
  return findVisitorPassById(passId);
}

export function confirmVisitorPassSubmission(input: {
  passId: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  purposeOfVisit: string;
  departmentToVisit: string;
  preferredDate: string;
  requestedTime: string;
  visitHours: string;
  photoDataUrl: string;
  notes: string;
}): DbVisitorPass | null {
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE visitor_passes
     SET full_name = ?,
         email = ?,
         phone = ?,
         organization = ?,
         purpose_of_visit = ?,
         department_to_visit = ?,
         preferred_date = ?,
         requested_time = ?,
         visit_hours = ?,
         photo_data_url = ?,
         notes = ?,
         status = 'confirmed',
         confirmed_at = ?
     WHERE id = ?`
  ).run(
    input.fullName,
    input.email,
    input.phone,
    input.organization,
    input.purposeOfVisit,
    input.departmentToVisit,
    input.preferredDate,
    input.requestedTime,
    input.visitHours,
    input.photoDataUrl,
    input.notes,
    now,
    input.passId
  );
  return findVisitorPassById(input.passId);
}

/* ========================================================================
 * Email Dispatch Records
 * ====================================================================== */

export function insertEmailDispatch(record: DbEmailDispatch): DbEmailDispatch {
  db.prepare(
    `INSERT INTO email_dispatches (
       id, category, related_id, recipient_email, recipient_name,
       username_issued, portal_path, subject, body_preview, sent_by, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.category,
    record.relatedId,
    record.recipientEmail,
    record.recipientName,
    record.usernameIssued,
    record.portalPath,
    record.subject,
    record.bodyPreview,
    record.sentBy,
    record.createdAt
  );
  return record;
}

export function listEmailDispatches(limit = 100): DbEmailDispatch[] {
  const rows = db
    .prepare(
      `SELECT id, category, related_id, recipient_email, recipient_name,
              username_issued, portal_path, subject, body_preview, sent_by, created_at
       FROM email_dispatches
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(limit) as Array<{
    id: string;
    category: 'recruitment_interview' | 'visitor_pass';
    related_id: string;
    recipient_email: string;
    recipient_name: string;
    username_issued: string;
    portal_path: string;
    subject: string;
    body_preview: string;
    sent_by: string;
    created_at: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    category: row.category,
    relatedId: row.related_id,
    recipientEmail: row.recipient_email,
    recipientName: row.recipient_name,
    usernameIssued: row.username_issued,
    portalPath: row.portal_path,
    subject: row.subject,
    bodyPreview: row.body_preview,
    sentBy: row.sent_by,
    createdAt: row.created_at,
  }));
}

/* ========================================================================
 * Assessment Masters (Admin-managed dropdown data)
 * ====================================================================== */

function mapAssessmentMasterRow(row: {
  id: string;
  category: string;
  code: string;
  label: string;
  description: string;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}): DbAssessmentMaster {
  return {
    id: row.id,
    category: row.category,
    code: row.code,
    label: row.label,
    description: row.description,
    sortOrder: row.sort_order,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listAssessmentMasters(category?: string, activeOnly = true): DbAssessmentMaster[] {
  const sql = activeOnly
    ? category
      ? `SELECT id, category, code, label, description, sort_order, is_active, created_at, updated_at
          FROM assessment_masters
          WHERE category = ? AND is_active = 1
          ORDER BY sort_order ASC, label ASC`
      : `SELECT id, category, code, label, description, sort_order, is_active, created_at, updated_at
          FROM assessment_masters
          WHERE is_active = 1
          ORDER BY category ASC, sort_order ASC, label ASC`
    : category
      ? `SELECT id, category, code, label, description, sort_order, is_active, created_at, updated_at
          FROM assessment_masters
          WHERE category = ?
          ORDER BY sort_order ASC, label ASC`
      : `SELECT id, category, code, label, description, sort_order, is_active, created_at, updated_at
          FROM assessment_masters
          ORDER BY category ASC, sort_order ASC, label ASC`;

  const rows = category
    ? db.prepare(sql).all(category) as Array<Parameters<typeof mapAssessmentMasterRow>[0]>
    : db.prepare(sql).all() as Array<Parameters<typeof mapAssessmentMasterRow>[0]>;

  return rows.map(mapAssessmentMasterRow);
}

export function getAssessmentMasterById(id: string): DbAssessmentMaster | null {
  const row = db
    .prepare(
      `SELECT id, category, code, label, description, sort_order, is_active, created_at, updated_at
       FROM assessment_masters WHERE id = ?`
    )
    .get(id) as Parameters<typeof mapAssessmentMasterRow>[0] | undefined;
  return row ? mapAssessmentMasterRow(row) : null;
}

export function createAssessmentMaster(input: CreateAssessmentMasterInput): DbAssessmentMaster {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const isActive = input.isActive ?? true;
  const sortOrder = input.sortOrder ?? 0;

  db.prepare(
    `INSERT INTO assessment_masters (
       id, category, code, label, description, sort_order, is_active, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.category,
    input.code,
    input.label,
    input.description ?? '',
    sortOrder,
    isActive ? 1 : 0,
    now,
    now
  );
  return {
    id,
    category: input.category,
    code: input.code,
    label: input.label,
    description: input.description ?? '',
    sortOrder,
    isActive,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateAssessmentMaster(
  id: string,
  input: UpdateAssessmentMasterInput
): DbAssessmentMaster | null {
  const existing = getAssessmentMasterById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const fields: string[] = [];
  const values: (string | number | null)[] = [];

  if (input.category !== undefined) {
    fields.push('category = ?');
    values.push(input.category);
  }
  if (input.code !== undefined) {
    fields.push('code = ?');
    values.push(input.code);
  }
  if (input.label !== undefined) {
    fields.push('label = ?');
    values.push(input.label);
  }
  if (input.description !== undefined) {
    fields.push('description = ?');
    values.push(input.description);
  }
  if (input.sortOrder !== undefined) {
    fields.push('sort_order = ?');
    values.push(input.sortOrder);
  }
  if (input.isActive !== undefined) {
    fields.push('is_active = ?');
    values.push(input.isActive ? 1 : 0);
  }

  fields.push('updated_at = ?');
  values.push(now);
  values.push(id);

  db.prepare(
    `UPDATE assessment_masters SET ${fields.join(', ')} WHERE id = ?`
  ).run(...values);

  return getAssessmentMasterById(id);
}

export function deleteAssessmentMaster(id: string): boolean {
  const result = db.prepare(`DELETE FROM assessment_masters WHERE id = ?`).run(id);
  return Number(result.changes ?? 0) > 0;
}

/* ========================================================================
 * Self Assessments (Customer self-assessment submissions)
 * ====================================================================== */

function mapSelfAssessmentRow(row: {
  id: string;
  reference_id: string;
  customer_name: string;
  contact_person: string;
  contact_number: string;
  email: string;
  company: string;
  industry_id: string;
  industry_label: string;
  state_id: string;
  state_label: string;
  city_id: string;
  city_label: string;
  locations_count: number;
  locations_mode: string;
  location_details: string;
  locations_json: string;
  headcount: number;
  headcount_by_location: string;
  work_type: string;
  reader_technologies: string;
  database_platform: string;
  has_access_control: number;
  has_visitor_management: number;
  has_company_attendance: number;
  has_own_bus: number;
  has_field_staff: number;
  has_contract_labour: number;
  has_canteen: number;
  has_hrms: number;
  has_cctv: number;
  has_employee_verification: number;
  deployment_model: string;
  requirements: string;
  remarks: string;
  recommended_readers: number;
  recommended_reader_type: string;
  recommended_software: string;
  recommended_database: string;
  recommended_work_type: string;
  recommendation_notes: string;
  status: string;
  created_at: string;
}): DbSelfAssessment {
  return {
    id: row.id,
    referenceId: row.reference_id,
    customerName: row.customer_name,
    contactPerson: row.contact_person,
    contactNumber: row.contact_number,
    email: row.email,
    company: row.company,
    industryId: row.industry_id,
    industryLabel: row.industry_label,
    stateId: row.state_id,
    stateLabel: row.state_label,
    cityId: row.city_id,
    cityLabel: row.city_label,
    locationsCount: row.locations_count,
    locationsMode: row.locations_mode,
    locationDetails: row.location_details,
    locationsJson: row.locations_json,
    headcount: row.headcount,
    headcountByLocation: row.headcount_by_location,
    workType: row.work_type,
    readerTechnologies: row.reader_technologies,
    databasePlatform: row.database_platform,
    hasAccessControl: row.has_access_control === 1,
    hasVisitorManagement: row.has_visitor_management === 1,
    hasCompanyAttendance: row.has_company_attendance === 1,
    hasOwnBus: row.has_own_bus === 1,
    hasFieldStaff: row.has_field_staff === 1,
    hasContractLabour: row.has_contract_labour === 1,
    hasCanteen: row.has_canteen === 1,
    hasHrms: row.has_hrms === 1,
    hasCctv: row.has_cctv === 1,
    hasEmployeeVerification: row.has_employee_verification === 1,
    deploymentModel: row.deployment_model,
    requirements: row.requirements,
    remarks: row.remarks,
    recommendedReaders: row.recommended_readers,
    recommendedReaderType: row.recommended_reader_type,
    recommendedSoftware: row.recommended_software,
    recommendedDatabase: row.recommended_database,
    recommendedWorkType: row.recommended_work_type,
    recommendationNotes: row.recommendation_notes,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function submitSelfAssessment(input: SubmitSelfAssessmentInput): DbSelfAssessment {
  const id = crypto.randomUUID();
  const referenceId = `SAV-ASSESS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  const locationsCount = Math.max(1, Number(input.locationsCount) || 1);
  const headcount = Math.max(0, Number(input.headcount) || 0);

  const locationsMode = input.locationsMode || (locationsCount > 1 ? 'multi' : 'single');
  const locationDetails = input.locationDetails ?? '';
  const locationsJson = input.locationsJson ?? '[]';
  const headcountByLocation = input.headcountByLocation ?? '';
  const readerTechnologies = input.readerTechnologies ?? '';
  const databasePlatform = input.databasePlatform ?? '';
  const deploymentModel = input.deploymentModel ?? 'onprem';
  const remarks = input.remarks ?? '';

  const {
    recommendedReaders,
    recommendedReaderType,
    recommendedSoftware,
    recommendedDatabase,
    recommendedWorkType,
    recommendationNotes,
  } = computeRecommendation({
    locationsCount,
    locationsMode,
    headcount,
    workType: input.workType ?? '',
    readerTechnologies,
    databasePlatform,
    industry: input.industryLabel ?? '',
    requirements: input.requirements ?? '',
    hasAccessControl: input.hasAccessControl ?? false,
    hasVisitorManagement: input.hasVisitorManagement ?? false,
    hasCompanyAttendance: input.hasCompanyAttendance ?? false,
    hasOwnBus: input.hasOwnBus ?? false,
    hasFieldStaff: input.hasFieldStaff ?? false,
    hasContractLabour: input.hasContractLabour ?? false,
    hasCanteen: input.hasCanteen ?? false,
    hasHrms: input.hasHrms ?? false,
    hasCctv: input.hasCctv ?? false,
    hasEmployeeVerification: input.hasEmployeeVerification ?? false,
    deploymentModel,
    remarks,
  });

  db.prepare(
    `INSERT INTO self_assessments (
       id, reference_id, customer_name, contact_person, contact_number, email,
       company, industry_id, industry_label, state_id, state_label, city_id,
       city_label, locations_count, locations_mode, location_details, locations_json, headcount,
       headcount_by_location, work_type, reader_technologies, database_platform,
       has_access_control, has_visitor_management, has_company_attendance,
       has_own_bus, has_field_staff, has_contract_labour, has_canteen,
       has_hrms, has_cctv, has_employee_verification, deployment_model,
       requirements, remarks,
       recommended_readers, recommended_reader_type, recommended_software,
       recommended_database, recommended_work_type, recommendation_notes,
       status, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    referenceId,
    input.customerName,
    input.contactPerson,
    input.contactNumber,
    input.email,
    input.company ?? '',
    input.industryId ?? '',
    input.industryLabel ?? '',
    input.stateId ?? '',
    input.stateLabel ?? '',
    input.cityId ?? '',
    input.cityLabel ?? '',
    locationsCount,
    locationsMode,
    locationDetails,
    locationsJson,
    headcount,
    headcountByLocation,
    input.workType ?? '',
    readerTechnologies,
    databasePlatform,
    input.hasAccessControl ?? false ? 1 : 0,
    input.hasVisitorManagement ?? false ? 1 : 0,
    input.hasCompanyAttendance ?? false ? 1 : 0,
    input.hasOwnBus ?? false ? 1 : 0,
    input.hasFieldStaff ?? false ? 1 : 0,
    input.hasContractLabour ?? false ? 1 : 0,
    input.hasCanteen ?? false ? 1 : 0,
    input.hasHrms ?? false ? 1 : 0,
    input.hasCctv ?? false ? 1 : 0,
    input.hasEmployeeVerification ?? false ? 1 : 0,
    deploymentModel,
    input.requirements ?? '',
    remarks,
    recommendedReaders,
    recommendedReaderType,
    recommendedSoftware,
    recommendedDatabase,
    recommendedWorkType,
    recommendationNotes,
    'submitted',
    now
  );

  return {
    id,
    referenceId,
    customerName: input.customerName,
    contactPerson: input.contactPerson,
    contactNumber: input.contactNumber,
    email: input.email,
    company: input.company ?? '',
    industryId: input.industryId ?? '',
    industryLabel: input.industryLabel ?? '',
    stateId: input.stateId ?? '',
    stateLabel: input.stateLabel ?? '',
    cityId: input.cityId ?? '',
    cityLabel: input.cityLabel ?? '',
    locationsCount,
    locationsMode,
    locationDetails,
    locationsJson,
    headcount,
    headcountByLocation,
    workType: input.workType ?? '',
    readerTechnologies,
    databasePlatform,
    hasAccessControl: input.hasAccessControl ?? false,
    hasVisitorManagement: input.hasVisitorManagement ?? false,
    hasCompanyAttendance: input.hasCompanyAttendance ?? false,
    hasOwnBus: input.hasOwnBus ?? false,
    hasFieldStaff: input.hasFieldStaff ?? false,
    hasContractLabour: input.hasContractLabour ?? false,
    hasCanteen: input.hasCanteen ?? false,
    hasHrms: input.hasHrms ?? false,
    hasCctv: input.hasCctv ?? false,
    hasEmployeeVerification: input.hasEmployeeVerification ?? false,
    deploymentModel,
    requirements: input.requirements ?? '',
    remarks,
    recommendedReaders,
    recommendedReaderType,
    recommendedSoftware,
    recommendedDatabase,
    recommendedWorkType,
    recommendationNotes,
    status: 'submitted',
    createdAt: now,
  };
}

export function listSelfAssessments(limit = 200): DbSelfAssessment[] {
  const rows = db
    .prepare(
      `SELECT id, reference_id, customer_name, contact_person, contact_number, email,
              company, industry_id, industry_label, state_id, state_label, city_id,
              city_label, locations_count, locations_mode, location_details, locations_json, headcount,
              headcount_by_location, work_type, reader_technologies, database_platform,
              has_access_control, has_visitor_management, has_company_attendance,
              has_own_bus, has_field_staff, has_contract_labour, has_canteen,
              has_hrms, has_cctv, has_employee_verification, deployment_model,
              requirements, remarks,
              recommended_readers, recommended_reader_type, recommended_software,
              recommended_database, recommended_work_type, recommendation_notes,
              status, created_at
       FROM self_assessments
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(limit) as Array<Parameters<typeof mapSelfAssessmentRow>[0]>;

  return rows.map(mapSelfAssessmentRow);
}

export function getSelfAssessmentById(id: string): DbSelfAssessment | null {
  const row = db
    .prepare(
      `SELECT id, reference_id, customer_name, contact_person, contact_number, email,
              company, industry_id, industry_label, state_id, state_label, city_id,
              city_label, locations_count, locations_mode, location_details, locations_json, headcount,
              headcount_by_location, work_type, reader_technologies, database_platform,
              has_access_control, has_visitor_management, has_company_attendance,
              has_own_bus, has_field_staff, has_contract_labour, has_canteen,
              has_hrms, has_cctv, has_employee_verification, deployment_model,
              requirements, remarks,
              recommended_readers, recommended_reader_type, recommended_software,
              recommended_database, recommended_work_type, recommendation_notes,
              status, created_at
       FROM self_assessments WHERE id = ?`
    )
    .get(id) as Parameters<typeof mapSelfAssessmentRow>[0] | undefined;
  return row ? mapSelfAssessmentRow(row) : null;
}

function computeRecommendation(input: {
  locationsCount: number;
  locationsMode: string;
  headcount: number;
  workType: string;
  readerTechnologies: string;
  databasePlatform: string;
  industry: string;
  requirements: string;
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
  remarks: string;
}): {
  recommendedReaders: number;
  recommendedReaderType: string;
  recommendedSoftware: string;
  recommendedDatabase: string;
  recommendedWorkType: string;
  recommendationNotes: string;
} {
  const {
    locationsCount,
    locationsMode,
    headcount,
    workType,
    readerTechnologies,
    databasePlatform,
    industry,
    requirements,
    hasAccessControl,
    hasVisitorManagement,
    hasCompanyAttendance,
    hasOwnBus,
    hasFieldStaff,
    hasContractLabour,
    hasCanteen,
    hasHrms,
    hasCctv,
    hasEmployeeVerification,
    deploymentModel,
    remarks,
  } = input;
  const q = `${workType} ${readerTechnologies} ${databasePlatform} ${industry} ${requirements} ${remarks}`.toLowerCase();

  // Readers: 1 per location minimum, plus 1 per ~60 headcount per location
  const readersPerLocation = Math.max(1, Math.ceil(headcount / 60));
  const recommendedReaders = locationsCount * readersPerLocation;

  // Reader type by technology selection
  let recommendedReaderType = 'FT2xx / FT3xx Face + Smart Card';
  const techs = readerTechnologies.toLowerCase();
  if (techs.includes('industrial') || techs.includes('ip65') || techs.includes('rugged') || q.includes('mine') || q.includes('cement') || q.includes('steel')) {
    recommendedReaderType = 'SAVIOR Industrial Reader (MB / MX)';
  } else if (techs.includes('fingerprint') || q.includes('88xx') || q.includes('89xx')) {
    recommendedReaderType = '88xx / 89xx Fingerprint + Card';
  } else if (techs.includes('smart card') || techs.includes('mifare') || q.includes('78xx') || q.includes('79xx') || q.includes('turnstile')) {
    recommendedReaderType = '78xx / 79xx Smart Card';
  } else if (techs.includes('face') || techs.includes('ft2xx') || techs.includes('ft3xx')) {
    recommendedReaderType = 'FT2xx / FT3xx Face + Smart Card';
  } else if (techs.includes('all')) {
    recommendedReaderType = 'Multi-Technology (Face + Fingerprint + Smart Card)';
  }

  // Software recommendation based on required modules
  const softwareParts: string[] = [];
  if (hasCompanyAttendance || q.includes('attendance') || q.includes('time office')) softwareParts.push('Time & Attendance');
  if (hasAccessControl || q.includes('access control') || q.includes('gate')) softwareParts.push('Access Control');
  if (hasVisitorManagement || q.includes('visitor')) softwareParts.push('Visitor Management');
  if (hasContractLabour || q.includes('clms') || q.includes('contract labour')) softwareParts.push('Contract Labour (CLMS)');
  if (hasCanteen || q.includes('canteen')) softwareParts.push('Canteen Management');
  if (hasHrms || q.includes('hrms') || q.includes('payroll') || q.includes('talent') || q.includes('hire')) softwareParts.push('HRMS & Payroll');
  if (hasCctv || q.includes('cctv') || q.includes('surveillance')) softwareParts.push('CCTV Monitoring');
  if (hasEmployeeVerification || q.includes('verification') || q.includes('employee verification')) softwareParts.push('Employee Verification');
  if (hasOwnBus || hasFieldStaff || q.includes('fleet') || q.includes('bus')) softwareParts.push('Fleet Management');
  if (q.includes('mobile') || q.includes('hrms') || q.includes('gps') || q.includes('payslip')) softwareParts.push('SAVIOR Copilot for HRMS (Mobile)');
  let recommendedSoftware = softwareParts.length > 0 ? softwareParts.join(' + ') : 'Time & Attendance + Workforce';
  if (softwareParts.length >= 4 || q.includes('full suite') || q.includes('8-app')) {
    recommendedSoftware = 'Full ZTA 8-App Suite';
  }

  // Database recommendation
  let recommendedDatabase = databasePlatform || 'Cloud SQL (Azure SQL)';
  if (!databasePlatform) {
    if (q.includes('oracle') || q.includes('mssql') || q.includes('sql server')) {
      recommendedDatabase = databasePlatform || 'On-Premises SQL Server';
    } else if (q.includes('on-prem') || q.includes('air-gap') || q.includes('private dc')) {
      recommendedDatabase = 'On-Premises SQL Server';
    } else if (q.includes('sap') || q.includes('hana')) {
      recommendedDatabase = 'SAP HANA';
    } else if (q.includes('no database') || q.includes('none')) {
      recommendedDatabase = 'No Database (File-based)';
    } else {
      recommendedDatabase = 'Cloud SQL (Azure SQL)';
    }
  }

  // Deployment model
  const recommendedDeployment = deploymentModel || 'onprem';

  const modules = [
    hasCompanyAttendance ? 'Company Attendance' : null,
    hasAccessControl ? 'Access Control' : null,
    hasVisitorManagement ? 'Visitor Management' : null,
    hasCanteen ? 'Canteen Management' : null,
    hasHrms ? 'HRMS & Payroll' : null,
    hasCctv ? 'CCTV Monitoring' : null,
    hasEmployeeVerification ? 'Employee Verification' : null,
    hasOwnBus ? 'Company Bus / Fleet' : null,
    hasFieldStaff ? 'Field Staff Tracking' : null,
    hasContractLabour ? 'Contract Labour' : null,
  ].filter(Boolean).join(', ') || 'Time & Attendance';

  const notes = `Recommended ${recommendedReaders} reader(s) across ${locationsCount} location(s) (${locationsMode}) for ${headcount} headcount. Reader tech: ${recommendedReaderType}. Modules: ${modules}. Database: ${recommendedDatabase}. Deployment: ${recommendedDeployment}. Industry: ${industry || 'Not specified'}. ${remarks ? `Remarks: ${remarks}` : ''}`;

  return {
    recommendedReaders,
    recommendedReaderType,
    recommendedSoftware,
    recommendedDatabase,
    recommendedWorkType: modules,
    recommendationNotes: notes,
  };
}

/* ========================================================================
 * Settings, Users Delete, & Leadership Team
 * ====================================================================== */

export function deleteUserById(id: string): boolean {
  const result = db.prepare(`DELETE FROM users WHERE id = ?`).run(id);
  return Number(result.changes ?? 0) > 0;
}

export function getSettingMap(prefix = ''): Record<string, string> {
  const rows = db
    .prepare(`SELECT key, value FROM app_meta WHERE key LIKE ?`)
    .all(`${prefix}%`) as Array<{ key: string; value: string }>;
  const result: Record<string, string> = {};
  for (const row of rows) {
    const k = prefix ? row.key.slice(prefix.length) : row.key;
    result[k] = row.value;
  }
  return result;
}

export function setSettingsMap(entries: Record<string, string>): void {
  const stmt = db.prepare(
    `INSERT INTO app_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  for (const [key, value] of Object.entries(entries)) {
    stmt.run(key, value);
  }
}

export interface DbLeadershipMember {
  id: string;
  name: string;
  title: string;
  category: 'board' | 'executive' | 'management';
  categoryLabel: string;
  message: string;
  photoUrl: string;
  videoUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

function getLeadershipCategoryLabel(category: 'board' | 'executive' | 'management'): string {
  if (category === 'board') return 'Board of Directors';
  if (category === 'management') return 'Management';
  return 'Executive Team';
}

function mapLeadershipRow(row: {
  id: string;
  name: string;
  title: string;
  category: string;
  message: string;
  photo_url: string;
  video_url: string;
  sort_order: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}): DbLeadershipMember {
  const cat =
    row.category === 'board' || row.category === 'management' ? row.category : 'executive';
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    category: cat,
    categoryLabel: getLeadershipCategoryLabel(cat),
    message: row.message,
    photoUrl: row.photo_url,
    videoUrl: row.video_url,
    sortOrder: row.sort_order,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listLeadershipMembers(): DbLeadershipMember[] {
  const rows = db
    .prepare(
      `SELECT id, name, title, category, message, photo_url, video_url, sort_order, is_active, created_at, updated_at
       FROM leadership_team
       ORDER BY sort_order ASC, created_at ASC`
    )
    .all() as Array<Parameters<typeof mapLeadershipRow>[0]>;
  return rows.map(mapLeadershipRow);
}

export function upsertLeadershipMember(input: {
  id?: string;
  name: string;
  title: string;
  category: string;
  message: string;
  photoUrl: string;
  videoUrl: string;
  sortOrder: number;
  isActive: boolean;
}): DbLeadershipMember {
  const now = new Date().toISOString();
  const active = input.isActive ? 1 : 0;
  const category =
    input.category === 'board' || input.category === 'management' ? input.category : 'executive';

  if (!input.id) {
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO leadership_team (id, name, title, category, message, photo_url, video_url, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      input.name,
      input.title,
      category,
      input.message,
      input.photoUrl,
      input.videoUrl,
      input.sortOrder,
      active,
      now,
      now
    );
    const created = db
      .prepare(`SELECT * FROM leadership_team WHERE id = ?`)
      .get(id) as Parameters<typeof mapLeadershipRow>[0];
    return mapLeadershipRow(created);
  }

  db.prepare(
    `UPDATE leadership_team
     SET name = ?, title = ?, category = ?, message = ?, photo_url = ?, video_url = ?, sort_order = ?, is_active = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    input.name,
    input.title,
    category,
    input.message,
    input.photoUrl,
    input.videoUrl,
    input.sortOrder,
    active,
    now,
    input.id
  );
  const updated = db
    .prepare(`SELECT * FROM leadership_team WHERE id = ?`)
    .get(input.id) as Parameters<typeof mapLeadershipRow>[0] | undefined;
  if (!updated) {
    throw new Error(`Leadership member not found: ${input.id}`);
  }
  return mapLeadershipRow(updated);
}

export function deleteLeadershipMember(id: string): boolean {
  const result = db.prepare(`DELETE FROM leadership_team WHERE id = ?`).run(id);
  return Number(result.changes ?? 0) > 0;
}

/* ========================================================================
 * AI Copilot Custom Knowledge Base (Admin-defined Q&A — Key-Free Engine)
 * ====================================================================== */

export type CopilotQaMode = 'all-in-one' | 'recommend' | 'demo' | 'amc';

export interface DbCopilotQa {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  category: string;
  mode: CopilotQaMode;
  sortOrder: number;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCopilotQaInput {
  question: string;
  answer: string;
  keywords?: string;
  category?: string;
  mode?: CopilotQaMode;
  sortOrder?: number;
  isActive?: boolean;
  createdBy?: string;
}

export interface UpdateCopilotQaInput {
  question?: string;
  answer?: string;
  keywords?: string;
  category?: string;
  mode?: CopilotQaMode;
  sortOrder?: number;
  isActive?: boolean;
}

function normalizeCopilotMode(raw: string | undefined): CopilotQaMode {
  if (raw === 'recommend' || raw === 'demo' || raw === 'amc') return raw;
  return 'all-in-one';
}

function mapCopilotQaRow(row: {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  category: string;
  mode: string;
  sort_order: number;
  is_active: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}): DbCopilotQa {
  return {
    id: row.id,
    question: row.question,
    answer: row.answer,
    keywords: row.keywords,
    category: row.category,
    mode: normalizeCopilotMode(row.mode),
    sortOrder: row.sort_order,
    isActive: row.is_active === 1,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listCopilotQas(activeOnly = false): DbCopilotQa[] {
  const sql = activeOnly
    ? `SELECT id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
       FROM copilot_qas
       WHERE is_active = 1
       ORDER BY sort_order ASC, updated_at DESC`
    : `SELECT id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
       FROM copilot_qas
       ORDER BY sort_order ASC, updated_at DESC`;
  const rows = db.prepare(sql).all() as Array<Parameters<typeof mapCopilotQaRow>[0]>;
  return rows.map(mapCopilotQaRow);
}

export function getCopilotQaById(id: string): DbCopilotQa | null {
  const row = db
    .prepare(
      `SELECT id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
       FROM copilot_qas WHERE id = ?`
    )
    .get(id) as Parameters<typeof mapCopilotQaRow>[0] | undefined;
  return row ? mapCopilotQaRow(row) : null;
}

export function createCopilotQa(input: CreateCopilotQaInput): DbCopilotQa {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const isActive = input.isActive ?? true;
  const sortOrder = Number.isFinite(input.sortOrder) ? Math.floor(Number(input.sortOrder)) : 0;
  const mode = normalizeCopilotMode(input.mode);
  const keywords = (input.keywords ?? '').trim();
  const category = (input.category ?? 'general').trim() || 'general';
  const createdBy = (input.createdBy ?? '').trim();

  db.prepare(
    `INSERT INTO copilot_qas (
       id, question, answer, keywords, category, mode, sort_order, is_active, created_by, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.question.trim(),
    input.answer.trim(),
    keywords,
    category,
    mode,
    sortOrder,
    isActive ? 1 : 0,
    createdBy,
    now,
    now
  );

  return {
    id,
    question: input.question.trim(),
    answer: input.answer.trim(),
    keywords,
    category,
    mode,
    sortOrder,
    isActive,
    createdBy,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateCopilotQa(id: string, input: UpdateCopilotQaInput): DbCopilotQa | null {
  const existing = getCopilotQaById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const fields: string[] = [];
  const values: (string | number)[] = [];

  if (input.question !== undefined) {
    fields.push('question = ?');
    values.push(input.question.trim());
  }
  if (input.answer !== undefined) {
    fields.push('answer = ?');
    values.push(input.answer.trim());
  }
  if (input.keywords !== undefined) {
    fields.push('keywords = ?');
    values.push(input.keywords.trim());
  }
  if (input.category !== undefined) {
    fields.push('category = ?');
    values.push(input.category.trim() || 'general');
  }
  if (input.mode !== undefined) {
    fields.push('mode = ?');
    values.push(normalizeCopilotMode(input.mode));
  }
  if (input.sortOrder !== undefined && Number.isFinite(input.sortOrder)) {
    fields.push('sort_order = ?');
    values.push(Math.floor(Number(input.sortOrder)));
  }
  if (input.isActive !== undefined) {
    fields.push('is_active = ?');
    values.push(input.isActive ? 1 : 0);
  }

  fields.push('updated_at = ?');
  values.push(now);
  values.push(id);

  db.prepare(`UPDATE copilot_qas SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  return getCopilotQaById(id);
}

export function deleteCopilotQa(id: string): boolean {
  const result = db.prepare(`DELETE FROM copilot_qas WHERE id = ?`).run(id);
  return Number(result.changes ?? 0) > 0;
}

/* ========================================================================
 * Website2 Modules Schema & Repositories (Roles, CustomFields, KPI, Salary,
 * Recruitment Extensions, LMS, Training, Vendor, Customer)
 * ====================================================================== */

const DEFAULT_TENANT_ID = 'T20261215000001';

(function initializeWebsite2Modules() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      label TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      is_system INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_id TEXT NOT NULL DEFAULT 'system',
      updated_id TEXT NOT NULL DEFAULT 'system',
      created_date TEXT NOT NULL,
      updated_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS custom_field_defs (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      key TEXT NOT NULL,
      type TEXT NOT NULL,
      required INTEGER NOT NULL DEFAULT 0,
      options_json TEXT NOT NULL DEFAULT '[]',
      placeholder TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 10,
      is_active INTEGER NOT NULL DEFAULT 1,
      target TEXT NOT NULL DEFAULT '',
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS custom_field_values (
      id TEXT PRIMARY KEY,
      target TEXT NOT NULL,
      record_id TEXT NOT NULL,
      values_json TEXT NOT NULL DEFAULT '{}',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kpi_metrics (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      formula TEXT NOT NULL DEFAULT '',
      target_type TEXT NOT NULL DEFAULT 'higher_is_better',
      unit TEXT NOT NULL DEFAULT '%',
      is_active INTEGER NOT NULL DEFAULT 1,
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_id TEXT NOT NULL DEFAULT 'system',
      updated_id TEXT NOT NULL DEFAULT 'system',
      created_date TEXT NOT NULL,
      updated_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS kpi_targets (
      id TEXT PRIMARY KEY,
      metric_id TEXT NOT NULL,
      period TEXT NOT NULL,
      target_value REAL NOT NULL DEFAULT 0,
      actual_value REAL NOT NULL DEFAULT 0,
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_id TEXT NOT NULL DEFAULT 'system',
      created_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kpi_results (
      id TEXT PRIMARY KEY,
      metric_id TEXT NOT NULL,
      period TEXT NOT NULL,
      achieved_value REAL NOT NULL DEFAULT 0,
      target_value REAL NOT NULL DEFAULT 0,
      achievement_percent REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'on_track',
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_id TEXT NOT NULL DEFAULT 'system',
      created_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS salary_structures (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      basic_salary REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      is_active INTEGER NOT NULL DEFAULT 1,
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_id TEXT NOT NULL DEFAULT 'system',
      updated_id TEXT NOT NULL DEFAULT 'system',
      created_date TEXT NOT NULL,
      updated_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS salary_components (
      id TEXT PRIMARY KEY,
      structure_id TEXT NOT NULL,
      component_type TEXT NOT NULL,
      component_name TEXT NOT NULL,
      amount_type TEXT NOT NULL,
      value REAL NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_id TEXT NOT NULL DEFAULT 'system',
      created_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payroll_runs (
      id TEXT PRIMARY KEY,
      period TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      total_gross REAL NOT NULL DEFAULT 0,
      total_deductions REAL NOT NULL DEFAULT 0,
      total_net REAL NOT NULL DEFAULT 0,
      employee_count INTEGER NOT NULL DEFAULT 0,
      tenant_id TEXT NOT NULL DEFAULT '${DEFAULT_TENANT_ID}',
      created_id TEXT NOT NULL DEFAULT 'system',
      created_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_interviews (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      candidate_name TEXT NOT NULL DEFAULT '',
      role_title TEXT NOT NULL DEFAULT '',
      round TEXT NOT NULL DEFAULT 'Technical Interview',
      interview_date TEXT NOT NULL,
      interview_time TEXT NOT NULL,
      interview_mode TEXT NOT NULL,
      venue TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'scheduled',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_offers (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      candidate_name TEXT NOT NULL,
      candidate_email TEXT NOT NULL,
      role_title TEXT NOT NULL DEFAULT '',
      position_title TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      joining_date TEXT NOT NULL DEFAULT '',
      offer_valid_until TEXT NOT NULL DEFAULT '',
      ctc_annual TEXT NOT NULL DEFAULT '',
      monthly_ctc TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'issued',
      terms_json TEXT NOT NULL DEFAULT '[]',
      issued_at TEXT NOT NULL,
      hr_name TEXT NOT NULL DEFAULT '',
      hr_email TEXT NOT NULL DEFAULT '',
      confirmed_at TEXT,
      candidate_phone TEXT NOT NULL DEFAULT '',
      id_type TEXT NOT NULL DEFAULT '',
      id_number TEXT NOT NULL DEFAULT '',
      notice_period TEXT NOT NULL DEFAULT '',
      signature_name TEXT NOT NULL DEFAULT '',
      accepted_terms INTEGER NOT NULL DEFAULT 0,
      start_date_confirmed INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_candidate_dossiers (
      id TEXT PRIMARY KEY,
      application_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL DEFAULT '',
      education_json TEXT NOT NULL DEFAULT '[]',
      pan_json TEXT,
      dl_json TEXT,
      photo_json TEXT,
      cheque_json TEXT,
      bank_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_interview_passes (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      user_id TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'issued',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recruitment_resignations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      employee_id TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      reason_details TEXT NOT NULL DEFAULT '',
      last_working_day TEXT NOT NULL DEFAULT '',
      handover_contact TEXT NOT NULL DEFAULT '',
      declaration INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lms_questions (
      id TEXT PRIMARY KEY,
      profile TEXT NOT NULL,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_index INTEGER NOT NULL DEFAULT 0,
      marks INTEGER NOT NULL DEFAULT 1,
      difficulty TEXT NOT NULL DEFAULT 'Medium',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lms_test_submissions (
      id TEXT PRIMARY KEY,
      test_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      profile TEXT NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      total_marks INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      total_questions INTEGER NOT NULL DEFAULT 0,
      answers_json TEXT NOT NULL DEFAULT '[]',
      results_json TEXT NOT NULL DEFAULT '[]',
      started_at TEXT,
      submitted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trainings (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      agenda TEXT NOT NULL DEFAULT '',
      prerequisites TEXT NOT NULL DEFAULT '',
      trainer TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'Online',
      duration_hours INTEGER NOT NULL DEFAULT 2,
      scheduled_date TEXT NOT NULL DEFAULT '',
      scheduled_time TEXT NOT NULL DEFAULT '',
      venue TEXT NOT NULL DEFAULT '',
      seats INTEGER NOT NULL DEFAULT 30,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      custom_fields_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS training_enrollments (
      id TEXT PRIMARY KEY,
      training_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      candidate_name TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'enrolled',
      custom_fields_json TEXT NOT NULL DEFAULT '{}',
      feedback_rating INTEGER,
      feedback_comments TEXT NOT NULL DEFAULT '',
      enrolled_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS vendor_master_addresses (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      address_line TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      pincode TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vendor_master_services (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      code TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      company_name TEXT NOT NULL,
      pan_number TEXT NOT NULL,
      gst_number TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      company_name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );
  `);

  const now = new Date().toISOString();

  // Seed system roles if empty
  const roleCount = db.prepare(`SELECT COUNT(*) AS cnt FROM roles`).get() as { cnt: number };
  if (Number(roleCount?.cnt ?? 0) === 0) {
    const insRole = db.prepare(
      `INSERT OR IGNORE INTO roles (id, code, label, description, is_system, is_active, tenant_id, created_id, updated_id, created_date, updated_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, 'system', 'system', ?, ?, ?, ?)`
    );
    const systemRoles = [
      ['role-tenantadmin', 'tenantadmin', 'Tenant Admin', 'Full multi-tenant administration, RBAC, and system governance', 1],
      ['role-admin', 'admin', 'Admin', 'Enterprise operations, HR approvals, settings, and master data', 1],
      ['role-approver', 'approver', 'Approver', 'Gate passes, travel requests, HR shortlisting, and operational approvals', 1],
      ['role-customer', 'customer', 'Customer', 'Enterprise CRM portal, project quotes, and AMC access', 1],
      ['role-vendor', 'vendor', 'Vendor', 'Vendor portal, PO tracking, and AMC supplier operations', 1],
      ['role-viewer', 'viewer', 'Viewer', 'Standard staff or candidate workspace access', 1],
      ['role-visitor', 'visitor', 'Visitor', 'Visitor Gate Pass portal and campus entry confirmation', 1],
    ] as const;
    for (const [id, code, label, description, isSystem] of systemRoles) {
      insRole.run(id, code, label, description, isSystem, DEFAULT_TENANT_ID, now, now, now, now);
    }
  }

  // Seed starter custom fields if empty
  const cfCount = db.prepare(`SELECT COUNT(*) AS cnt FROM custom_field_defs`).get() as { cnt: number };
  if (Number(cfCount?.cnt ?? 0) === 0) {
    const insCf = db.prepare(
      `INSERT OR IGNORE INTO custom_field_defs (id, label, key, type, required, options_json, placeholder, sort_order, is_active, target, tenant_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
    );
    const starterFields = [
      ['cf-hire-priority', 'Hiring priority', 'hiring_priority', 'listbox', 0, '["Critical","High","Medium","Low"]', 'Select priority', 10, 'recruitment/job-post'],
      ['cf-hire-manager', 'Hiring manager', 'hiring_manager', 'text', 0, '[]', 'Hiring manager name', 20, 'recruitment/job-post'],
      ['cf-budget-ok', 'Budget approved', 'budget_approved', 'radio', 0, '["Yes","No"]', '', 30, 'recruitment/job-post'],
      ['cf-cand-photo', 'Candidate photo', 'photo', 'photo', 0, '[]', 'Upload photo', 10, 'recruitment/candidate-apply'],
      ['cf-cand-sig', 'Candidate signature', 'signature', 'signature', 0, '[]', 'Signature', 20, 'recruitment/candidate-apply'],
      ['cf-cand-relocate', 'Willing to relocate', 'willing_to_relocate', 'radio', 0, '["Yes","No"]', '', 30, 'recruitment/candidate-apply'],
      ['cf-cand-exp', 'Years of experience', 'years_experience', 'number', 0, '[]', 'e.g. 4', 40, 'recruitment/candidate-apply'],
    ] as const;
    for (const [id, label, key, type, required, optionsJson, placeholder, sortOrder, target] of starterFields) {
      insCf.run(id, label, key, type, required, optionsJson, placeholder, sortOrder, target, DEFAULT_TENANT_ID, now, now);
    }
  }

  // Seed starter KPI metrics if empty
  const kpiCount = db.prepare(`SELECT COUNT(*) AS cnt FROM kpi_metrics`).get() as { cnt: number };
  if (Number(kpiCount?.cnt ?? 0) === 0) {
    db.prepare(
      `INSERT OR IGNORE INTO kpi_metrics (id, code, name, description, formula, target_type, unit, is_active, tenant_id, created_id, updated_id, created_date, updated_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 'system', 'system', ?, ?, ?, ?)`
    ).run('kpi-amc-sla', 'amc_sla_resolution', 'AMC Ticket Resolution SLA', 'Percentage of enterprise AMC tickets resolved within 4-hour SLA', '(resolved_on_time / total_tickets) * 100', 'higher_is_better', '%', DEFAULT_TENANT_ID, now, now, now, now);
    db.prepare(
      `INSERT OR IGNORE INTO kpi_metrics (id, code, name, description, formula, target_type, unit, is_active, tenant_id, created_id, updated_id, created_date, updated_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 'system', 'system', ?, ?, ?, ?)`
    ).run('kpi-device-uptime', 'device_uptime_pct', 'Biometric Reader Uptime', 'Active FT2xx/FT3xx & 88xx terminal telemetry uptime across plants', '(online_minutes / scheduled_minutes) * 100', 'higher_is_better', '%', DEFAULT_TENANT_ID, now, now, now, now);
    db.prepare(
      `INSERT OR IGNORE INTO kpi_results (id, metric_id, period, achieved_value, target_value, achievement_percent, status, tenant_id, created_id, created_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'system', ?)`
    ).run('kpi-res-1', 'kpi-amc-sla', '2026-Q4', 98.4, 97.0, 101.4, 'achieved', DEFAULT_TENANT_ID, now);
  }

  // Seed starter salary structure if empty
  const salCount = db.prepare(`SELECT COUNT(*) AS cnt FROM salary_structures`).get() as { cnt: number };
  if (Number(salCount?.cnt ?? 0) === 0) {
    db.prepare(
      `INSERT OR IGNORE INTO salary_structures (id, code, name, description, basic_salary, currency, is_active, tenant_id, created_id, updated_id, created_date, updated_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'INR', 1, ?, 'system', 'system', ?, ?, ?, ?)`
    ).run('sal-struct-l2', 'eng_l2_in', 'Engineering Grade L2 (India)', 'Standard embedded & software engineering compensation structure with PF/ESI/HRA', 45000, DEFAULT_TENANT_ID, now, now, now, now);
    db.prepare(
      `INSERT OR IGNORE INTO salary_components (id, structure_id, component_type, component_name, amount_type, value, is_active, tenant_id, created_id, created_date)
       VALUES (?, 'sal-struct-l2', 'earning', 'House Rent Allowance (HRA)', 'percentage', 40, 1, ?, 'system', ?)`
    ).run('sal-comp-hra', DEFAULT_TENANT_ID, now);
    db.prepare(
      `INSERT OR IGNORE INTO salary_components (id, structure_id, component_type, component_name, amount_type, value, is_active, tenant_id, created_id, created_date)
       VALUES (?, 'sal-struct-l2', 'deduction', 'Provident Fund (EPF)', 'percentage', 12, 1, ?, 'system', ?)`
    ).run('sal-comp-pf', DEFAULT_TENANT_ID, now);
  }

  // Seed starter LMS questions if empty
  const lmsCount = db.prepare(`SELECT COUNT(*) AS cnt FROM lms_questions`).get() as { cnt: number };
  if (Number(lmsCount?.cnt ?? 0) === 0) {
    const insQ = db.prepare(
      `INSERT OR IGNORE INTO lms_questions (id, profile, question, options_json, correct_index, marks, difficulty, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const starterQs = [
      ['lms-q-1', 'General Aptitude', 'Which cryptographic transport protocol provides mutual certificate verification (mTLS) between SAVIOR readers and the enterprise server?', '["TLS 1.3 with X.509 Client Certificates","Plain HTTP over port 80","FTP Passive Mode","Telnet Basic Auth"]', 0, 2, 'Easy'],
      ['lms-q-2', 'General Aptitude', 'Under the Digital Personal Data Protection (DPDP) Act, 2023, how should biometric audit records be preserved during offboarding?', '["Hard delete without logs","Soft-delete with immutable UUID audit trail","Store raw passwords in plain text","Export to public spreadsheets"]', 1, 2, 'Medium'],
      ['lms-q-3', 'Embedded Engineer', 'In PoE-powered FT3xx facial biometric terminals, which feature prevents photo or video replay spoofing at the gate?', '["Static JPEG capture","Dual-Lens IR + RGB Active Liveness Detection","Increasing screen brightness","Manual guard override only"]', 1, 2, 'Medium'],
      ['lms-q-4', 'Software Engineer', 'Which status code is returned when an authenticated user lacks role permission for an admin endpoint?', '["200 OK","302 Found","403 Forbidden","502 Bad Gateway"]', 2, 1, 'Easy'],
      ['lms-q-5', 'Sales Executive', 'How many regional support hubs and active enterprise sites does STJ Electronics operate across India?', '["5 hubs · 500 sites","12 hubs · 3,000 sites","50+ regional hubs · 30,000+ active sites","Online email only"]', 2, 1, 'Easy'],
    ] as const;
    for (const [id, profile, question, optionsJson, correctIndex, marks, difficulty] of starterQs) {
      insQ.run(id, profile, question, optionsJson, correctIndex, marks, difficulty, now, now);
    }
  }

  // Seed starter trainings if empty
  const trCount = db.prepare(`SELECT COUNT(*) AS cnt FROM trainings`).get() as { cnt: number };
  if (Number(trCount?.cnt ?? 0) === 0) {
    const insTr = db.prepare(
      `INSERT OR IGNORE INTO trainings (id, title, category, description, agenda, prerequisites, trainer, mode, duration_hours, scheduled_date, scheduled_time, venue, seats, is_active, is_published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
    );
    insTr.run('tr-zta-biometrics', 'Zero-Trust Biometric Deployment & mTLS Workshop', 'technical', 'Hands-on provisioning of FT2xx/FT3xx & 88xx/89xx terminals with hardware root-of-trust certificates and API 3.0 push telemetry.', '1. Reader hardware setup\n2. mTLS certificate enrolment\n3. Live attendance webhook debugging', 'Basic networking & TCP/IP fundamentals', 'STJ Embedded R&D Team', 'Hybrid', 4, '2026-12-28', '10:30 AM IST', 'Okhla Phase-2 Lab + Teams', 40, now, now);
    insTr.run('tr-savor-hrms', 'SAVOR ONE HRMS Hire-to-Retire Administration', 'product', 'End-to-end configuration of Time Office, Contract Labour (CLMS), Payroll statutory rules, and Trusight BI dashboards.', '1. Shift & Roster Policies\n2. CLMS Contractor Compliance\n3. Statutory PF/ESI/TDS Payroll Runs', 'HR or Payroll Operations exposure', 'SAVOR Enterprise Consulting', 'Online', 3, '2026-12-30', '02:00 PM IST', 'Microsoft Teams Live', 60, now, now);
    insTr.run('tr-dpdp-audit', 'DPDP Act 2023 Compliance & Forensic Governance', 'compliance', 'Managing explicit biometric consent, soft-delete UUID audit ledgers, and SIEM syslog forwarding in SAVIOR ZTA.', '1. DPDP Consent Workflows\n2. SIEM Syslog Integration\n3. Audit Log Verification', 'None', 'STJ InfoSec Lead', 'Online', 2, '2027-01-05', '11:30 AM IST', 'SAVIOR Virtual Classroom', 100, now, now);
  }

  // Seed vendor master addresses & services if empty
  const vaCount = db.prepare(`SELECT COUNT(*) AS cnt FROM vendor_master_addresses`).get() as { cnt: number };
  if (Number(vaCount?.cnt ?? 0) === 0) {
    const insAddr = db.prepare(`INSERT OR IGNORE INTO vendor_master_addresses (id, label, address_line, city, state, country, pincode) VALUES (?, ?, ?, ?, ?, 'India', ?)`);
    insAddr.run('addr-okhla-hq', 'STJ Electronics HQ — Okhla Phase-2 (New Delhi)', 'X-51, Okhla Industrial Area Phase-2', 'New Delhi', 'Delhi (NCT)', '110020');
    insAddr.run('addr-mumbai-hub', 'STJ Regional Hub — Mumbai (Andheri East)', 'Unit 402, Technopolis Knowledge Park, Mahakali Caves Rd', 'Mumbai', 'Maharashtra', '400093');
    insAddr.run('addr-blr-hub', 'STJ Regional Hub — Bengaluru (Electronic City)', 'Plot 18, Phase 1, Electronic City', 'Bengaluru', 'Karnataka', '560100');
    insAddr.run('addr-chennai-hub', 'STJ Regional Hub — Chennai (Guindy)', 'No. 24, SIDCO Industrial Estate, Guindy', 'Chennai', 'Tamil Nadu', '600032');
    insAddr.run('addr-pune-hub', 'STJ Regional Hub — Pune (Pimpri-Chinchwad)', 'Sector 7, Bhosari MIDC', 'Pune', 'Maharashtra', '411026');
  }

  const vsCount = db.prepare(`SELECT COUNT(*) AS cnt FROM vendor_master_services`).get() as { cnt: number };
  if (Number(vsCount?.cnt ?? 0) === 0) {
    const insSvc = db.prepare(`INSERT OR IGNORE INTO vendor_master_services (id, label, code, description) VALUES (?, ?, ?, ?)`);
    insSvc.run('svc-pcb-ems', 'PCB Fabrication & SMT Electronics Assembly', 'EMS_PCB', 'Multilayer PCB manufacturing, SMT pick-and-place, and AOI testing');
    insSvc.run('svc-enclosure', 'Sheet Metal & IP65 Enclosure Fabrication', 'ENC_IP65', 'CNC metallic / polycarbonate biometric housing and turnstile fabrication');
    insSvc.run('svc-rfid-cards', 'MIFARE DESFire Smart Cards & RFID Consumables', 'RFID_CARD', '13.56 MHz encrypted smart cards, lanyards, and thermal printing');
    insSvc.run('svc-logistics', 'Pan-India Logistics & Warehousing', 'LOGISTICS', 'Express industrial freight and regional spare-parts distribution');
    insSvc.run('svc-field-amc', 'Authorized Regional Installation & Cabling', 'FIELD_AMC', 'Turnstile civil work, CAT6 structured cabling, and site commissioning');
  }
})();

/* --- Roles Repository --- */
export interface DbRole {
  id: string;
  code: string;
  label: string;
  description: string;
  isSystem: boolean;
  isActive: boolean;
  userCount: number;
  tenantId: string;
  createdId: string;
  updatedId: string;
  createdDate: string;
  updatedDate: string;
  createdAt: string;
  updatedAt: string;
}

export function listRoles(tenantId = DEFAULT_TENANT_ID): DbRole[] {
  const rows = db.prepare(
    `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE lower(u.role) = lower(r.code)) AS user_count
     FROM roles r
     WHERE r.deleted_at IS NULL AND r.tenant_id = ?
     ORDER BY r.is_system DESC, r.code ASC`
  ).all(tenantId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    label: String(r.label),
    description: String(r.description ?? ''),
    isSystem: Number(r.is_system) === 1,
    isActive: Number(r.is_active) === 1,
    userCount: Number(r.user_count ?? 0),
    tenantId: String(r.tenant_id ?? tenantId),
    createdId: String(r.created_id ?? 'system'),
    updatedId: String(r.updated_id ?? 'system'),
    createdDate: String(r.created_date ?? r.created_at),
    updatedDate: String(r.updated_date ?? r.updated_at),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function findRoleByCodeOrId(key: string): DbRole | null {
  const row = db.prepare(
    `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE lower(u.role) = lower(r.code)) AS user_count
     FROM roles r WHERE r.deleted_at IS NULL AND (r.id = ? OR lower(r.code) = lower(?))`
  ).get(key, key) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    code: String(row.code),
    label: String(row.label),
    description: String(row.description ?? ''),
    isSystem: Number(row.is_system) === 1,
    isActive: Number(row.is_active) === 1,
    userCount: Number(row.user_count ?? 0),
    tenantId: String(row.tenant_id ?? DEFAULT_TENANT_ID),
    createdId: String(row.created_id ?? 'system'),
    updatedId: String(row.updated_id ?? 'system'),
    createdDate: String(row.created_date ?? row.created_at),
    updatedDate: String(row.updated_date ?? row.updated_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function createRoleRecord(input: { code: string; label: string; description: string; actorId: string }): DbRole {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const code = input.code.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  db.prepare(
    `INSERT INTO roles (id, code, label, description, is_system, is_active, tenant_id, created_id, updated_id, created_date, updated_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, 1, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, code, input.label.trim(), input.description.trim(), DEFAULT_TENANT_ID, input.actorId, input.actorId, now, now, now, now);
  return findRoleByCodeOrId(id)!;
}

export function updateRoleRecord(id: string, input: { label?: string; description?: string; isActive?: boolean; actorId: string }): DbRole | null {
  const existing = findRoleByCodeOrId(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE roles SET label = ?, description = ?, is_active = ?, updated_id = ?, updated_date = ?, updated_at = ? WHERE id = ?`
  ).run(
    input.label?.trim() || existing.label,
    input.description?.trim() ?? existing.description,
    input.isActive === undefined ? (existing.isActive ? 1 : 0) : (input.isActive ? 1 : 0),
    input.actorId,
    now,
    now,
    id
  );
  return findRoleByCodeOrId(id);
}

export function softDeleteRoleRecord(id: string): boolean {
  const now = new Date().toISOString();
  const r = db.prepare(`UPDATE roles SET deleted_at = ?, is_active = 0 WHERE id = ? AND is_system = 0`).run(now, id);
  return Number(r.changes ?? 0) > 0;
}

/* --- Custom Fields Repository --- */
export interface DbCustomFieldDef {
  id: string;
  label: string;
  key: string;
  type: string;
  required: boolean;
  options: string[];
  placeholder: string;
  sortOrder: number;
  isActive: boolean;
  target: string;
  createdAt: string;
  updatedAt: string;
}

function mapCustomFieldRow(r: Record<string, unknown>): DbCustomFieldDef {
  let options: string[] = [];
  try {
    const parsed = JSON.parse(String(r.options_json || '[]'));
    if (Array.isArray(parsed)) options = parsed.map(String);
  } catch { /* ignore */ }
  return {
    id: String(r.id),
    label: String(r.label),
    key: String(r.key),
    type: String(r.type),
    required: Number(r.required) === 1,
    options,
    placeholder: String(r.placeholder ?? ''),
    sortOrder: Number(r.sort_order ?? 10),
    isActive: Number(r.is_active) === 1,
    target: String(r.target ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function listCustomFields(target?: string, includeInactive = true): DbCustomFieldDef[] {
  const clauses = [`deleted_at IS NULL`];
  const params: (string | number)[] = [];
  if (target) {
    clauses.push(`target = ?`);
    params.push(target);
  }
  if (!includeInactive) {
    clauses.push(`is_active = 1`);
  }
  const rows = db.prepare(
    `SELECT * FROM custom_field_defs WHERE ${clauses.join(' AND ')} ORDER BY sort_order ASC, created_at ASC`
  ).all(...params) as Array<Record<string, unknown>>;
  return rows.map(mapCustomFieldRow);
}

export function createCustomFieldDef(input: {
  label: string;
  key: string;
  type: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  sortOrder?: number;
  isActive?: boolean;
  target: string;
}): DbCustomFieldDef {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO custom_field_defs (id, label, key, type, required, options_json, placeholder, sort_order, is_active, target, tenant_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.label.trim(),
    input.key.trim(),
    input.type.trim(),
    input.required ? 1 : 0,
    JSON.stringify(input.options ?? []),
    (input.placeholder ?? '').trim(),
    Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 10,
    input.isActive === false ? 0 : 1,
    input.target.trim(),
    DEFAULT_TENANT_ID,
    now,
    now
  );
  const row = db.prepare(`SELECT * FROM custom_field_defs WHERE id = ?`).get(id) as Record<string, unknown>;
  return mapCustomFieldRow(row);
}

export function updateCustomFieldDef(
  id: string,
  input: Partial<{
    label: string;
    key: string;
    type: string;
    required: boolean;
    options: string[];
    placeholder: string;
    sortOrder: number;
    isActive: boolean;
    target: string;
  }>
): DbCustomFieldDef | null {
  const existing = db.prepare(`SELECT * FROM custom_field_defs WHERE id = ? AND deleted_at IS NULL`).get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const cur = mapCustomFieldRow(existing);
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE custom_field_defs SET label = ?, key = ?, type = ?, required = ?, options_json = ?, placeholder = ?, sort_order = ?, is_active = ?, target = ?, updated_at = ? WHERE id = ?`
  ).run(
    input.label?.trim() ?? cur.label,
    input.key?.trim() ?? cur.key,
    input.type?.trim() ?? cur.type,
    input.required === undefined ? (cur.required ? 1 : 0) : (input.required ? 1 : 0),
    JSON.stringify(input.options ?? cur.options),
    input.placeholder?.trim() ?? cur.placeholder,
    input.sortOrder ?? cur.sortOrder,
    input.isActive === undefined ? (cur.isActive ? 1 : 0) : (input.isActive ? 1 : 0),
    input.target?.trim() ?? cur.target,
    now,
    id
  );
  const row = db.prepare(`SELECT * FROM custom_field_defs WHERE id = ?`).get(id) as Record<string, unknown>;
  return mapCustomFieldRow(row);
}

export function softDeleteCustomFieldDef(id: string): boolean {
  const r = db.prepare(`UPDATE custom_field_defs SET deleted_at = ?, is_active = 0 WHERE id = ?`).run(new Date().toISOString(), id);
  return Number(r.changes ?? 0) > 0;
}

export function upsertCustomFieldValues(target: string, recordId: string, values: Record<string, unknown>, actorId: string): void {
  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT id FROM custom_field_values WHERE target = ? AND record_id = ?`).get(target, recordId) as { id: string } | undefined;
  if (existing) {
    db.prepare(`UPDATE custom_field_values SET values_json = ?, updated_at = ? WHERE id = ?`).run(JSON.stringify(values), now, existing.id);
  } else {
    db.prepare(`INSERT INTO custom_field_values (id, target, record_id, values_json, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(crypto.randomUUID(), target, recordId, JSON.stringify(values), actorId, now, now);
  }
}

export function listCustomFieldValues(target: string, recordId?: string): Array<{ id: string; target: string; recordId: string; values: Record<string, unknown>; updatedAt: string }> {
  const rows = recordId
    ? db.prepare(`SELECT * FROM custom_field_values WHERE target = ? AND record_id = ?`).all(target, recordId)
    : db.prepare(`SELECT * FROM custom_field_values WHERE target = ?`).all(target);
  return (rows as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    target: String(r.target),
    recordId: String(r.record_id),
    values: (() => { try { return JSON.parse(String(r.values_json || '{}')); } catch { return {}; } })(),
    updatedAt: String(r.updated_at),
  }));
}

/* --- KPI Repository --- */
export function listKpiMetrics(includeInactive = false) {
  const sql = includeInactive
    ? `SELECT * FROM kpi_metrics WHERE deleted_at IS NULL ORDER BY created_at DESC`
    : `SELECT * FROM kpi_metrics WHERE deleted_at IS NULL AND is_active = 1 ORDER BY created_at DESC`;
  return (db.prepare(sql).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    description: String(r.description ?? ''),
    formula: String(r.formula ?? ''),
    targetType: String(r.target_type ?? 'higher_is_better'),
    unit: String(r.unit ?? '%'),
    isActive: Number(r.is_active) === 1,
    tenantId: String(r.tenant_id ?? DEFAULT_TENANT_ID),
    createdId: String(r.created_id ?? 'system'),
    updatedId: String(r.updated_id ?? 'system'),
    createdDate: String(r.created_date),
    updatedDate: String(r.updated_date),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at ? String(r.deleted_at) : null,
  }));
}

export function createKpiMetric(input: {
  code: string;
  name: string;
  description?: string;
  formula?: string;
  targetType?: string;
  unit?: string;
  isActive?: boolean;
  actorId: string;
}) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO kpi_metrics (id, code, name, description, formula, target_type, unit, is_active, tenant_id, created_id, updated_id, created_date, updated_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.code.trim().toLowerCase(),
    input.name.trim(),
    (input.description ?? '').trim(),
    (input.formula ?? '').trim(),
    (input.targetType ?? 'higher_is_better').trim(),
    (input.unit ?? '%').trim(),
    input.isActive === false ? 0 : 1,
    DEFAULT_TENANT_ID,
    input.actorId,
    input.actorId,
    now,
    now,
    now,
    now
  );
  return listKpiMetrics(true).find((m) => m.id === id)!;
}

export function updateKpiMetric(id: string, input: Record<string, unknown>, actorId: string) {
  const existing = listKpiMetrics(true).find((m) => m.id === id);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE kpi_metrics SET name = ?, description = ?, formula = ?, target_type = ?, unit = ?, is_active = ?, updated_id = ?, updated_date = ?, updated_at = ? WHERE id = ?`
  ).run(
    typeof input.name === 'string' ? input.name.trim() : existing.name,
    typeof input.description === 'string' ? input.description.trim() : existing.description,
    typeof input.formula === 'string' ? input.formula.trim() : existing.formula,
    typeof input.targetType === 'string' ? input.targetType.trim() : existing.targetType,
    typeof input.unit === 'string' ? input.unit.trim() : existing.unit,
    typeof input.isActive === 'boolean' ? (input.isActive ? 1 : 0) : (existing.isActive ? 1 : 0),
    actorId,
    now,
    now,
    id
  );
  return listKpiMetrics(true).find((m) => m.id === id)!;
}

export function softDeleteKpiMetric(id: string): boolean {
  const r = db.prepare(`UPDATE kpi_metrics SET deleted_at = ?, is_active = 0 WHERE id = ?`).run(new Date().toISOString(), id);
  return Number(r.changes ?? 0) > 0;
}

export function listKpiTargets(metricId?: string) {
  const rows = metricId
    ? db.prepare(`SELECT * FROM kpi_targets WHERE metric_id = ? ORDER BY created_date DESC`).all(metricId)
    : db.prepare(`SELECT * FROM kpi_targets ORDER BY created_date DESC`).all();
  return (rows as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    metricId: String(r.metric_id),
    period: String(r.period),
    targetValue: Number(r.target_value),
    actualValue: Number(r.actual_value),
    tenantId: String(r.tenant_id ?? DEFAULT_TENANT_ID),
    createdId: String(r.created_id ?? 'system'),
    createdDate: String(r.created_date),
  }));
}

export function createKpiTarget(input: { metricId: string; period: string; targetValue: number; actualValue?: number; actorId: string }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO kpi_targets (id, metric_id, period, target_value, actual_value, tenant_id, created_id, created_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.metricId, input.period, Number(input.targetValue) || 0, Number(input.actualValue) || 0, DEFAULT_TENANT_ID, input.actorId, now);
  return listKpiTargets().find((t) => t.id === id)!;
}

export function updateKpiTarget(id: string, input: { period?: string; targetValue?: number; actualValue?: number }) {
  const existing = listKpiTargets().find((t) => t.id === id);
  if (!existing) return null;
  db.prepare(`UPDATE kpi_targets SET period = ?, target_value = ?, actual_value = ? WHERE id = ?`)
    .run(input.period ?? existing.period, input.targetValue ?? existing.targetValue, input.actualValue ?? existing.actualValue, id);
  return listKpiTargets().find((t) => t.id === id)!;
}

export function listKpiResults(metricId?: string, period?: string) {
  const clauses: string[] = [];
  const params: string[] = [];
  if (metricId) { clauses.push('metric_id = ?'); params.push(metricId); }
  if (period) { clauses.push('period = ?'); params.push(period); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM kpi_results ${where} ORDER BY created_date DESC`).all(...params) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    metricId: String(r.metric_id),
    period: String(r.period),
    achievedValue: Number(r.achieved_value),
    targetValue: Number(r.target_value),
    achievementPercent: Number(r.achievement_percent),
    status: String(r.status),
    tenantId: String(r.tenant_id ?? DEFAULT_TENANT_ID),
    createdId: String(r.created_id ?? 'system'),
    createdDate: String(r.created_date),
  }));
}

export function createKpiResult(input: { metricId: string; period: string; achievedValue: number; targetValue: number; status?: string; actorId: string }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const targetVal = Number(input.targetValue) || 1;
  const achievedVal = Number(input.achievedValue) || 0;
  const pct = Math.round((achievedVal / targetVal) * 1000) / 10;
  const status = input.status || (pct >= 100 ? 'achieved' : pct >= 85 ? 'on_track' : pct >= 60 ? 'at_risk' : 'off_track');
  db.prepare(
    `INSERT INTO kpi_results (id, metric_id, period, achieved_value, target_value, achievement_percent, status, tenant_id, created_id, created_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.metricId, input.period, achievedVal, targetVal, pct, status, DEFAULT_TENANT_ID, input.actorId, now);
  return listKpiResults().find((x) => x.id === id)!;
}

/* --- Salary Repository --- */
export function listSalaryStructures(includeInactive = false) {
  const sql = includeInactive
    ? `SELECT * FROM salary_structures WHERE deleted_at IS NULL ORDER BY created_at DESC`
    : `SELECT * FROM salary_structures WHERE deleted_at IS NULL AND is_active = 1 ORDER BY created_at DESC`;
  return (db.prepare(sql).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    description: String(r.description ?? ''),
    basicSalary: Number(r.basic_salary ?? 0),
    currency: String(r.currency ?? 'INR'),
    isActive: Number(r.is_active) === 1,
    tenantId: String(r.tenant_id ?? DEFAULT_TENANT_ID),
    createdId: String(r.created_id ?? 'system'),
    updatedId: String(r.updated_id ?? 'system'),
    createdDate: String(r.created_date),
    updatedDate: String(r.updated_date),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at ? String(r.deleted_at) : null,
  }));
}

export function createSalaryStructure(input: { code: string; name: string; description?: string; basicSalary: number; currency?: string; isActive?: boolean; actorId: string }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO salary_structures (id, code, name, description, basic_salary, currency, is_active, tenant_id, created_id, updated_id, created_date, updated_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.code.trim().toLowerCase(),
    input.name.trim(),
    (input.description ?? '').trim(),
    Number(input.basicSalary) || 0,
    (input.currency ?? 'INR').trim().toUpperCase(),
    input.isActive === false ? 0 : 1,
    DEFAULT_TENANT_ID,
    input.actorId,
    input.actorId,
    now,
    now,
    now,
    now
  );
  return listSalaryStructures(true).find((s) => s.id === id)!;
}

export function updateSalaryStructure(id: string, input: Record<string, unknown>, actorId: string) {
  const existing = listSalaryStructures(true).find((s) => s.id === id);
  if (!existing) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE salary_structures SET name = ?, description = ?, basic_salary = ?, currency = ?, is_active = ?, updated_id = ?, updated_date = ?, updated_at = ? WHERE id = ?`
  ).run(
    typeof input.name === 'string' ? input.name.trim() : existing.name,
    typeof input.description === 'string' ? input.description.trim() : existing.description,
    input.basicSalary !== undefined ? Number(input.basicSalary) : existing.basicSalary,
    typeof input.currency === 'string' ? input.currency.trim().toUpperCase() : existing.currency,
    typeof input.isActive === 'boolean' ? (input.isActive ? 1 : 0) : (existing.isActive ? 1 : 0),
    actorId,
    now,
    now,
    id
  );
  return listSalaryStructures(true).find((s) => s.id === id)!;
}

export function softDeleteSalaryStructure(id: string): boolean {
  const r = db.prepare(`UPDATE salary_structures SET deleted_at = ?, is_active = 0 WHERE id = ?`).run(new Date().toISOString(), id);
  return Number(r.changes ?? 0) > 0;
}

export function listSalaryComponents(structureId: string) {
  return (db.prepare(`SELECT * FROM salary_components WHERE structure_id = ? ORDER BY created_date ASC`).all(structureId) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    structureId: String(r.structure_id),
    componentType: String(r.component_type),
    componentName: String(r.component_name),
    amountType: String(r.amount_type),
    value: Number(r.value),
    isActive: Number(r.is_active) === 1,
    tenantId: String(r.tenant_id ?? DEFAULT_TENANT_ID),
    createdId: String(r.created_id ?? 'system'),
    createdDate: String(r.created_date),
  }));
}

export function createSalaryComponent(input: { structureId: string; componentType: string; componentName: string; amountType: string; value: number; isActive?: boolean; actorId: string }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO salary_components (id, structure_id, component_type, component_name, amount_type, value, is_active, tenant_id, created_id, created_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.structureId, input.componentType, input.componentName.trim(), input.amountType, Number(input.value) || 0, input.isActive === false ? 0 : 1, DEFAULT_TENANT_ID, input.actorId, now);
  return listSalaryComponents(input.structureId).find((c) => c.id === id)!;
}

export function deleteSalaryComponent(id: string): boolean {
  const r = db.prepare(`DELETE FROM salary_components WHERE id = ?`).run(id);
  return Number(r.changes ?? 0) > 0;
}

export function listPayrollRuns() {
  return (db.prepare(`SELECT * FROM payroll_runs ORDER BY created_date DESC`).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    period: String(r.period),
    status: String(r.status),
    totalGross: Number(r.total_gross),
    totalDeductions: Number(r.total_deductions),
    totalNet: Number(r.total_net),
    employeeCount: Number(r.employee_count),
    tenantId: String(r.tenant_id ?? DEFAULT_TENANT_ID),
    createdId: String(r.created_id ?? 'system'),
    createdDate: String(r.created_date),
  }));
}

export function createPayrollRun(input: { period: string; status?: string; totalGross: number; totalDeductions: number; totalNet?: number; employeeCount: number; actorId: string }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const gross = Number(input.totalGross) || 0;
  const ded = Number(input.totalDeductions) || 0;
  const net = input.totalNet !== undefined ? Number(input.totalNet) : Math.max(0, gross - ded);
  db.prepare(
    `INSERT INTO payroll_runs (id, period, status, total_gross, total_deductions, total_net, employee_count, tenant_id, created_id, created_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.period.trim(), input.status || 'completed', gross, ded, net, Number(input.employeeCount) || 0, DEFAULT_TENANT_ID, input.actorId, now);
  return listPayrollRuns().find((p) => p.id === id)!;
}

/* --- Recruitment Extensions --- */
export function updateCandidateApplicationStatus(id: string, status: string, hrNotes?: string): DbCandidateApplication | null {
  const existing = findCandidateApplicationById(id);
  if (!existing) return null;
  if (hrNotes !== undefined) {
    db.prepare(`UPDATE candidate_applications SET status = ?, hr_notes = ? WHERE id = ?`).run(status, hrNotes, id);
  } else {
    db.prepare(`UPDATE candidate_applications SET status = ? WHERE id = ?`).run(status, id);
  }
  return findCandidateApplicationById(id);
}

export function listRecruitmentInterviews() {
  return (db.prepare(`SELECT * FROM recruitment_interviews ORDER BY created_at DESC`).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    applicationId: String(r.application_id),
    candidateName: String(r.candidate_name),
    roleTitle: String(r.role_title),
    round: String(r.round),
    interviewDate: String(r.interview_date),
    interviewTime: String(r.interview_time),
    interviewMode: String(r.interview_mode),
    venue: String(r.venue),
    notes: String(r.notes),
    status: String(r.status),
    createdAt: String(r.created_at),
  }));
}

export function createRecruitmentInterview(input: {
  applicationId: string;
  candidateName: string;
  roleTitle: string;
  round: string;
  interviewDate: string;
  interviewTime: string;
  interviewMode: string;
  venue: string;
  notes: string;
  createdBy: string;
}) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO recruitment_interviews (id, application_id, candidate_name, role_title, round, interview_date, interview_time, interview_mode, venue, notes, status, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?)`
  ).run(id, input.applicationId, input.candidateName, input.roleTitle, input.round, input.interviewDate, input.interviewTime, input.interviewMode, input.venue, input.notes, input.createdBy, now);
  return listRecruitmentInterviews().find((i) => i.id === id)!;
}

function mapOfferRow(r: Record<string, unknown>) {
  let terms: string[] = [];
  try {
    const parsed = JSON.parse(String(r.terms_json || '[]'));
    if (Array.isArray(parsed)) terms = parsed.map(String);
  } catch { /* ignore */ }
  return {
    id: String(r.id),
    applicationId: String(r.application_id),
    candidateName: String(r.candidate_name),
    candidateEmail: String(r.candidate_email),
    roleTitle: String(r.role_title || r.position_title),
    positionTitle: String(r.position_title),
    department: String(r.department),
    location: String(r.location),
    joiningDate: String(r.joining_date),
    offerValidUntil: String(r.offer_valid_until),
    ctcAnnual: String(r.ctc_annual),
    monthlyCtc: String(r.monthly_ctc),
    status: String(r.status),
    terms,
    issuedAt: String(r.issued_at),
    hrName: String(r.hr_name),
    hrEmail: String(r.hr_email),
    confirmedAt: r.confirmed_at ? String(r.confirmed_at) : null,
  };
}

export function listRecruitmentOffers() {
  return (db.prepare(`SELECT * FROM recruitment_offers ORDER BY created_at DESC`).all() as Array<Record<string, unknown>>).map(mapOfferRow);
}

export function findOfferForCandidate(email: string, userId?: string) {
  const normalized = email.trim().toLowerCase();
  const row = db.prepare(`SELECT * FROM recruitment_offers WHERE lower(candidate_email) = ? ORDER BY created_at DESC LIMIT 1`).get(normalized) as Record<string, unknown> | undefined;
  if (row) return mapOfferRow(row);
  if (userId) {
    const app = listCandidateApplicationsByUserId(userId)[0];
    if (app) {
      const appRow = db.prepare(`SELECT * FROM recruitment_offers WHERE application_id = ? ORDER BY created_at DESC LIMIT 1`).get(app.id) as Record<string, unknown> | undefined;
      if (appRow) return mapOfferRow(appRow);
    }
  }
  return null;
}

export function createRecruitmentOffer(input: {
  applicationId: string;
  candidateName: string;
  candidateEmail: string;
  roleTitle?: string;
  positionTitle: string;
  department: string;
  location: string;
  joiningDate: string;
  offerValidUntil: string;
  ctcAnnual: string;
  monthlyCtc: string;
  terms: string[];
  hrName: string;
  hrEmail: string;
}) {
  const id = `OFF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO recruitment_offers (id, application_id, candidate_name, candidate_email, role_title, position_title, department, location, joining_date, offer_valid_until, ctc_annual, monthly_ctc, status, terms_json, issued_at, hr_name, hr_email, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'issued', ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.applicationId,
    input.candidateName,
    input.candidateEmail.trim().toLowerCase(),
    input.roleTitle || input.positionTitle,
    input.positionTitle,
    input.department,
    input.location,
    input.joiningDate,
    input.offerValidUntil,
    input.ctcAnnual,
    input.monthlyCtc,
    JSON.stringify(input.terms ?? []),
    now,
    input.hrName,
    input.hrEmail,
    now,
    now
  );
  db.prepare(`UPDATE candidate_applications SET status = 'offer_generated' WHERE id = ?`).run(input.applicationId);
  return listRecruitmentOffers().find((o) => o.id === id)!;
}

export function confirmRecruitmentOffer(input: {
  offerId?: string | null;
  email: string;
  fullName: string;
  phone: string;
  idType: string;
  idNumber: string;
  joiningDate: string;
  noticePeriod?: string;
  signatureName?: string;
  acceptedTerms?: boolean;
  startDateConfirmed?: boolean;
  notes?: string;
}) {
  const now = new Date().toISOString();
  const target = input.offerId
    ? (db.prepare(`SELECT * FROM recruitment_offers WHERE id = ?`).get(input.offerId) as Record<string, unknown> | undefined)
    : (db.prepare(`SELECT * FROM recruitment_offers WHERE lower(candidate_email) = ? ORDER BY created_at DESC LIMIT 1`).get(input.email.trim().toLowerCase()) as Record<string, unknown> | undefined);
  if (!target) {
    const id = `OFF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    db.prepare(
      `INSERT INTO recruitment_offers (id, application_id, candidate_name, candidate_email, role_title, position_title, department, location, joining_date, status, issued_at, confirmed_at, candidate_phone, id_type, id_number, notice_period, signature_name, accepted_terms, start_date_confirmed, notes, created_at, updated_at)
       VALUES (?, '', ?, ?, 'Enterprise Role', 'Enterprise Role', 'STJ Electronics', 'New Delhi', ?, 'accepted', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, input.fullName, input.email.trim().toLowerCase(), input.joiningDate, now, now, input.phone, input.idType, input.idNumber, input.noticePeriod ?? '', input.signatureName ?? input.fullName, input.acceptedTerms ? 1 : 0, input.startDateConfirmed ? 1 : 0, input.notes ?? '', now, now);
    return listRecruitmentOffers().find((o) => o.id === id)!;
  }
  const offerId = String(target.id);
  db.prepare(
    `UPDATE recruitment_offers SET status = 'accepted', confirmed_at = ?, candidate_phone = ?, id_type = ?, id_number = ?, joining_date = ?, notice_period = ?, signature_name = ?, accepted_terms = ?, start_date_confirmed = ?, notes = ?, updated_at = ? WHERE id = ?`
  ).run(now, input.phone, input.idType, input.idNumber, input.joiningDate, input.noticePeriod ?? '', input.signatureName ?? '', input.acceptedTerms ? 1 : 0, input.startDateConfirmed ? 1 : 0, input.notes ?? '', now, offerId);
  return listRecruitmentOffers().find((o) => o.id === offerId)!;
}

export function upsertCandidateDossier(input: {
  applicationId: string;
  userId: string;
  education: unknown[];
  pan: unknown;
  dl: unknown;
  photo: unknown;
  cheque: unknown;
  bank: unknown;
}) {
  const now = new Date().toISOString();
  const existing = db.prepare(`SELECT id FROM recruitment_candidate_dossiers WHERE application_id = ?`).get(input.applicationId) as { id: string } | undefined;
  const id = existing?.id || crypto.randomUUID();
  if (existing) {
    db.prepare(
      `UPDATE recruitment_candidate_dossiers SET user_id = ?, education_json = ?, pan_json = ?, dl_json = ?, photo_json = ?, cheque_json = ?, bank_json = ?, updated_at = ? WHERE id = ?`
    ).run(input.userId, JSON.stringify(input.education ?? []), JSON.stringify(input.pan ?? null), JSON.stringify(input.dl ?? null), JSON.stringify(input.photo ?? null), JSON.stringify(input.cheque ?? null), JSON.stringify(input.bank ?? {}), now, id);
  } else {
    db.prepare(
      `INSERT INTO recruitment_candidate_dossiers (id, application_id, user_id, education_json, pan_json, dl_json, photo_json, cheque_json, bank_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, input.applicationId, input.userId, JSON.stringify(input.education ?? []), JSON.stringify(input.pan ?? null), JSON.stringify(input.dl ?? null), JSON.stringify(input.photo ?? null), JSON.stringify(input.cheque ?? null), JSON.stringify(input.bank ?? {}), now);
  }
  return { id, applicationId: input.applicationId, updatedAt: now };
}

export function createInterviewPassRecord(input: {
  applicationId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  payload: Record<string, unknown>;
}) {
  const id = `IPASS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO recruitment_interview_passes (id, application_id, user_id, full_name, email, phone, payload_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'issued', ?)`
  ).run(id, input.applicationId, input.userId, input.fullName, input.email, input.phone, JSON.stringify(input.payload), now);
  return { id, uuid: id, applicationId: input.applicationId, fullName: input.fullName, email: input.email, status: 'issued', createdAt: now };
}

export function createRecruitmentResignationRecord(input: {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  reason: string;
  reasonDetails: string;
  lastWorkingDay: string;
  handoverContact: string;
  declaration: boolean;
}) {
  const id = `RES-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO recruitment_resignations (id, user_id, full_name, email, phone, employee_id, reason, reason_details, last_working_day, handover_contact, declaration, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
  ).run(id, input.userId, input.fullName, input.email, input.phone, input.employeeId, input.reason, input.reasonDetails, input.lastWorkingDay, input.handoverContact, input.declaration ? 1 : 0, now);
  return { id, fullName: input.fullName, email: input.email, lastWorkingDay: input.lastWorkingDay, status: 'submitted', createdAt: now };
}

/* --- LMS Repository --- */
export function listLmsQuestions(activeOnly = false) {
  const sql = activeOnly ? `SELECT * FROM lms_questions WHERE is_active = 1 ORDER BY created_at DESC` : `SELECT * FROM lms_questions ORDER BY created_at DESC`;
  return (db.prepare(sql).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    profile: String(r.profile),
    question: String(r.question),
    options: (() => { try { return JSON.parse(String(r.options_json || '[]')); } catch { return []; } })() as string[],
    correctIndex: Number(r.correct_index ?? 0),
    marks: Number(r.marks ?? 1),
    difficulty: String(r.difficulty ?? 'Medium'),
    isActive: Number(r.is_active) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function createLmsQuestion(input: { profile: string; question: string; options: string[]; correctIndex: number; marks: number; difficulty: string; isActive?: boolean }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO lms_questions (id, profile, question, options_json, correct_index, marks, difficulty, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.profile.trim(), input.question.trim(), JSON.stringify(input.options), Number(input.correctIndex) || 0, Math.max(1, Number(input.marks) || 1), input.difficulty || 'Medium', input.isActive === false ? 0 : 1, now, now);
  return listLmsQuestions().find((q) => q.id === id)!;
}

export function updateLmsQuestion(id: string, input: Partial<{ profile: string; question: string; options: string[]; correctIndex: number; marks: number; difficulty: string; isActive: boolean }>) {
  const cur = listLmsQuestions().find((q) => q.id === id);
  if (!cur) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE lms_questions SET profile = ?, question = ?, options_json = ?, correct_index = ?, marks = ?, difficulty = ?, is_active = ?, updated_at = ? WHERE id = ?`
  ).run(
    input.profile?.trim() ?? cur.profile,
    input.question?.trim() ?? cur.question,
    JSON.stringify(input.options ?? cur.options),
    input.correctIndex ?? cur.correctIndex,
    input.marks ?? cur.marks,
    input.difficulty ?? cur.difficulty,
    input.isActive === undefined ? (cur.isActive ? 1 : 0) : (input.isActive ? 1 : 0),
    now,
    id
  );
  return listLmsQuestions().find((q) => q.id === id)!;
}

export function deleteLmsQuestion(id: string): boolean {
  const r = db.prepare(`DELETE FROM lms_questions WHERE id = ?`).run(id);
  return Number(r.changes ?? 0) > 0;
}

export function gradeAndSaveLmsTest(input: {
  testId: string;
  userId: string;
  profile: string;
  startedAt: string | null;
  answers: Array<{ questionId: string; selectedIndex: number | null }>;
}) {
  const all = listLmsQuestions(true);
  const qMap = new Map(all.map((q) => [q.id, q]));
  let score = 0;
  let totalMarks = 0;
  let correctCount = 0;
  const results = input.answers.map((a) => {
    const q = qMap.get(a.questionId);
    const marks = q?.marks ?? 1;
    totalMarks += marks;
    const isCorrect = q !== undefined && a.selectedIndex !== null && Number(a.selectedIndex) === q.correctIndex;
    if (isCorrect) {
      score += marks;
      correctCount += 1;
    }
    return {
      questionId: a.questionId,
      selectedIndex: a.selectedIndex,
      correctIndex: q?.correctIndex ?? 0,
      isCorrect,
    };
  });
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO lms_test_submissions (id, test_id, user_id, profile, score, total_marks, correct_count, total_questions, answers_json, results_json, started_at, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.testId, input.userId, input.profile, score, totalMarks, correctCount, input.answers.length, JSON.stringify(input.answers), JSON.stringify(results), input.startedAt ?? now, now);
  return {
    id,
    score,
    total: input.answers.length,
    totalMarks,
    correctCount,
    results,
  };
}

/* --- Training Repository --- */
export function listTrainings(includeUnpublished = false) {
  const sql = includeUnpublished
    ? `SELECT t.*, (SELECT COUNT(*) FROM training_enrollments e WHERE e.training_id = t.id) AS enrolled_count FROM trainings t WHERE t.deleted_at IS NULL ORDER BY t.scheduled_date ASC, t.created_at DESC`
    : `SELECT t.*, (SELECT COUNT(*) FROM training_enrollments e WHERE e.training_id = t.id) AS enrolled_count FROM trainings t WHERE t.deleted_at IS NULL AND t.is_active = 1 AND t.is_published = 1 ORDER BY t.scheduled_date ASC, t.created_at DESC`;
  return (db.prepare(sql).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    category: String(r.category),
    description: String(r.description ?? ''),
    agenda: String(r.agenda ?? ''),
    prerequisites: String(r.prerequisites ?? ''),
    trainer: String(r.trainer ?? ''),
    mode: String(r.mode ?? 'Online'),
    durationHours: Number(r.duration_hours ?? 2),
    scheduledDate: String(r.scheduled_date ?? ''),
    scheduledTime: String(r.scheduled_time ?? ''),
    venue: String(r.venue ?? ''),
    seats: Number(r.seats ?? 30),
    enrolledCount: Number(r.enrolled_count ?? 0),
    isActive: Number(r.is_active) === 1,
    isPublished: Number(r.is_published) === 1,
  }));
}

export function createTraining(input: Record<string, unknown>) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO trainings (id, title, category, description, agenda, prerequisites, trainer, mode, duration_hours, scheduled_date, scheduled_time, venue, seats, is_active, is_published, custom_fields_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
  ).run(
    id,
    String(input.title ?? '').trim(),
    String(input.category ?? 'technical').trim(),
    String(input.description ?? '').trim(),
    String(input.agenda ?? '').trim(),
    String(input.prerequisites ?? '').trim(),
    String(input.trainer ?? '').trim(),
    String(input.mode ?? 'Online'),
    Number(input.durationHours) || 2,
    String(input.scheduledDate ?? ''),
    String(input.scheduledTime ?? ''),
    String(input.venue ?? '').trim(),
    Number(input.seats) || 30,
    input.isPublished === false ? 0 : 1,
    JSON.stringify(input.customFields ?? {}),
    now,
    now
  );
  return listTrainings(true).find((t) => t.id === id)!;
}

export function updateTraining(id: string, input: Record<string, unknown>) {
  const cur = listTrainings(true).find((t) => t.id === id);
  if (!cur) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE trainings SET title = ?, category = ?, description = ?, agenda = ?, prerequisites = ?, trainer = ?, mode = ?, duration_hours = ?, scheduled_date = ?, scheduled_time = ?, venue = ?, seats = ?, is_published = ?, updated_at = ? WHERE id = ?`
  ).run(
    typeof input.title === 'string' ? input.title.trim() : cur.title,
    typeof input.category === 'string' ? input.category.trim() : cur.category,
    typeof input.description === 'string' ? input.description.trim() : cur.description,
    typeof input.agenda === 'string' ? input.agenda.trim() : cur.agenda,
    typeof input.prerequisites === 'string' ? input.prerequisites.trim() : cur.prerequisites,
    typeof input.trainer === 'string' ? input.trainer.trim() : cur.trainer,
    typeof input.mode === 'string' ? input.mode : cur.mode,
    input.durationHours !== undefined ? Number(input.durationHours) : cur.durationHours,
    typeof input.scheduledDate === 'string' ? input.scheduledDate : cur.scheduledDate,
    typeof input.scheduledTime === 'string' ? input.scheduledTime : cur.scheduledTime,
    typeof input.venue === 'string' ? input.venue.trim() : cur.venue,
    input.seats !== undefined ? Number(input.seats) : cur.seats,
    typeof input.isPublished === 'boolean' ? (input.isPublished ? 1 : 0) : (cur.isPublished ? 1 : 0),
    now,
    id
  );
  return listTrainings(true).find((t) => t.id === id)!;
}

export function softDeleteTraining(id: string): boolean {
  const r = db.prepare(`UPDATE trainings SET deleted_at = ?, is_active = 0 WHERE id = ?`).run(new Date().toISOString(), id);
  return Number(r.changes ?? 0) > 0;
}

export function listTrainingEnrollments(userId?: string) {
  const sql = userId
    ? `SELECT e.*, t.title AS t_title, t.scheduled_date AS t_date, t.mode AS t_mode FROM training_enrollments e JOIN trainings t ON t.id = e.training_id WHERE e.user_id = ? ORDER BY e.enrolled_at DESC`
    : `SELECT e.*, t.title AS t_title, t.scheduled_date AS t_date, t.mode AS t_mode FROM training_enrollments e JOIN trainings t ON t.id = e.training_id ORDER BY e.enrolled_at DESC`;
  const rows = (userId ? db.prepare(sql).all(userId) : db.prepare(sql).all()) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    trainingId: String(r.training_id),
    title: String(r.t_title ?? ''),
    candidateName: String(r.candidate_name ?? ''),
    status: String(r.status),
    enrolledAt: String(r.enrolled_at),
    scheduledDate: String(r.t_date ?? ''),
    mode: String(r.t_mode ?? ''),
    completedAt: r.completed_at ? String(r.completed_at) : undefined,
    feedbackRating: r.feedback_rating !== null && r.feedback_rating !== undefined ? Number(r.feedback_rating) : undefined,
    feedbackComments: r.feedback_comments ? String(r.feedback_comments) : undefined,
  }));
}

export function createTrainingEnrollment(input: { trainingId: string; userId: string; candidateName: string; customFields?: Record<string, unknown> }) {
  const existing = db.prepare(`SELECT id FROM training_enrollments WHERE training_id = ? AND user_id = ?`).get(input.trainingId, input.userId) as { id: string } | undefined;
  if (existing) return listTrainingEnrollments(input.userId).find((e) => e.id === existing.id)!;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO training_enrollments (id, training_id, user_id, candidate_name, status, custom_fields_json, enrolled_at)
     VALUES (?, ?, ?, ?, 'enrolled', ?, ?)`
  ).run(id, input.trainingId, input.userId, input.candidateName, JSON.stringify(input.customFields ?? {}), now);
  return listTrainingEnrollments(input.userId).find((e) => e.id === id)!;
}

export function updateTrainingEnrollment(id: string, input: { status?: string; feedbackRating?: number; feedbackComments?: string }) {
  const cur = db.prepare(`SELECT * FROM training_enrollments WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!cur) return null;
  const nextStatus = input.status ?? String(cur.status);
  const existingCompleted = cur.completed_at ? String(cur.completed_at) : null;
  const completedAt: string | null = nextStatus === 'completed' ? (existingCompleted || new Date().toISOString()) : existingCompleted;
  db.prepare(
    `UPDATE training_enrollments SET status = ?, completed_at = ?, feedback_rating = COALESCE(?, feedback_rating), feedback_comments = COALESCE(?, feedback_comments) WHERE id = ?`
  ).run(nextStatus, completedAt, input.feedbackRating ?? null, input.feedbackComments ?? null, id);
  return listTrainingEnrollments().find((e) => e.id === id)!;
}

/* --- Vendor & Customer Master + Registration --- */
export function listVendorMasterAddresses() {
  return (db.prepare(`SELECT * FROM vendor_master_addresses ORDER BY label ASC`).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    label: String(r.label),
    addressLine: String(r.address_line),
    city: String(r.city),
    state: String(r.state),
    country: String(r.country),
    pincode: String(r.pincode),
  }));
}

export function listVendorMasterServices() {
  return (db.prepare(`SELECT * FROM vendor_master_services ORDER BY label ASC`).all() as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    label: String(r.label),
    code: String(r.code),
    description: String(r.description ?? ''),
  }));
}

export function registerVendorRecord(input: {
  companyName: string;
  panNumber: string;
  gstNumber: string;
  email: string;
  phone: string;
  contactPerson: string;
  password?: string;
  payload: Record<string, unknown>;
}) {
  const email = input.email.trim().toLowerCase();
  let user = findUserByIdentifier(email);
  const tempPassword = input.password && input.password.length >= 8 ? input.password : `Vnd#${crypto.randomBytes(5).toString('base64url')}9`;
  if (!user) {
    const created = createUser({
      username: email,
      email,
      fullName: input.contactPerson || input.companyName,
      department: `Vendor · ${input.companyName}`,
      role: 'vendor',
      profileType: 'staff',
      password: tempPassword,
    });
    user = { ...created, passwordHash: '' };
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO vendors (id, user_id, company_name, pan_number, gst_number, email, phone, payload_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
  ).run(id, user.id, input.companyName, input.panNumber, input.gstNumber, email, input.phone, JSON.stringify(input.payload), now);
  return { id, user, status: 'pending', createdAt: now };
}

export function registerCustomerRecord(input: {
  companyName: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  payload: Record<string, unknown>;
}) {
  const email = input.email.trim().toLowerCase();
  const created = createUser({
    username: email,
    email,
    fullName: input.fullName || input.companyName,
    department: `Customer · ${input.companyName}`,
    role: 'customer',
    profileType: 'staff',
    password: input.password,
  });
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO customers (id, user_id, company_name, full_name, email, phone, payload_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`
  ).run(id, created.id, input.companyName, input.fullName, email, input.phone, JSON.stringify(input.payload), now);
  return { id, user: created, createdAt: now };
}



