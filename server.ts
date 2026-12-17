import 'dotenv/config';
import express, { NextFunction, Request, Response, Router } from 'express';
import crypto from 'crypto';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  AppRole,
  approveVisitorPass,
  CandidateDocCategory,
  confirmCandidateApplicationInterview,
  confirmVisitorPassSubmission,
  countAdmins,
  countTenantAdmins,
  countUsers,
  createAssessmentMaster,
  createUser,
  DbCandidateApplication,
  DbCandidateDocument,
  DbEmailDispatch,
  DbEmployeeMedia,
  DbInterviewSchedule,
  DbSubmissionRecord,
  DbUser,
  DbVacancy,
  DbVisitorPass,
  deleteAssessmentMaster,
  deleteCandidateDocumentById,
  deleteCopilotQa,
  deleteEmployeeMediaById,
  deleteLeadershipMember,
  deleteSessionByJti,
  deleteUserById,
  deleteVacancyById,
  findCandidateApplicationById,
  findCandidateDocumentById,
  findEmployeeMediaById,
  findUserById,
  findUserByIdentifier,
  findVacancyById,
  findVisitorPassById,
  getAssessmentMasterById,
  getCopilotQaById,
  getIdempotentResponse,
  getSelfAssessmentById,
  getSettingMap,
  getUserByActiveSessionJti,
  insertCandidateApplication,
  insertCandidateDocument,
  insertEmailDispatch,
  insertEmployeeMedia,
  insertSubmission,
  insertVacancy,
  insertVisitorPass,
  listAllUsers,
  listAssessmentMasters,
  listCandidateApplications,
  listCandidateApplicationsByUserId,
  listCandidateDocumentsByApplication,
  listCandidateDocumentsByUser,
  listCopilotQas,
  listEmailDispatches,
  listEmployeeMedia,
  listInterviewSchedules,
  listInterviewSchedulesByUserId,
  listLeadershipMembers,
  listSelfAssessments,
  listSubmissions,
  listVacancies,
  listVisitorPasses,
  listVisitorPassesByUserId,
  registerSessionJti,
  rejectVisitorPass,
  resetUserPasswordAndProfile,
  sanitizeMediaDataUrl,
  sanitizePhotoDataUrl,
  saveIdempotentResponse,
  setSettingsMap,
  submitSelfAssessment,
  updateAssessmentMaster,
  updateCopilotQa,
  updateUserRoleAndProfile,
  updateUserDetails,
  updateVacancyStatus,
  upsertEnvAdminUser,
  upsertInterviewSchedule,
  upsertLeadershipMember,
  CopilotQaMode,
  createCopilotQa,
  DbCopilotQa,
  UserProfileType,
  UpdateAssessmentMasterInput,
  verifyPassword,
  listRoles,
  findRoleByCodeOrId,
  createRoleRecord,
  updateRoleRecord,
  softDeleteRoleRecord,
  listCustomFields,
  createCustomFieldDef,
  updateCustomFieldDef,
  softDeleteCustomFieldDef,
  upsertCustomFieldValues,
  listCustomFieldValues,
  listKpiMetrics,
  createKpiMetric,
  updateKpiMetric,
  softDeleteKpiMetric,
  listKpiTargets,
  createKpiTarget,
  updateKpiTarget,
  listKpiResults,
  createKpiResult,
  listSalaryStructures,
  createSalaryStructure,
  updateSalaryStructure,
  softDeleteSalaryStructure,
  listSalaryComponents,
  createSalaryComponent,
  deleteSalaryComponent,
  listPayrollRuns,
  createPayrollRun,
  updateCandidateApplicationStatus,
  listRecruitmentInterviews,
  createRecruitmentInterview,
  listRecruitmentOffers,
  findOfferForCandidate,
  createRecruitmentOffer,
  confirmRecruitmentOffer,
  upsertCandidateDossier,
  createInterviewPassRecord,
  createRecruitmentResignationRecord,
  listLmsQuestions,
  createLmsQuestion,
  updateLmsQuestion,
  deleteLmsQuestion,
  gradeAndSaveLmsTest,
  listTrainings,
  createTraining,
  updateTraining,
  softDeleteTraining,
  listTrainingEnrollments,
  createTrainingEnrollment,
  updateTrainingEnrollment,
  listVendorMasterAddresses,
  listVendorMasterServices,
  registerVendorRecord,
  registerCustomerRecord,
} from './db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// JWT HS256 signing key read from server env with runtime CSPRNG fallback (never hardcoded)
const JWT_SIGNING_SECRET =
  process.env.SAVIOR_JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const JWT_ISSUER = 'savior-stj-fapi-3.0';
const JWT_AUDIENCE = 'savior-enterprise-api';
const FAPI_API_VERSION = '3.0.0';
const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface JwtClaims {
  sub: string;
  jti: string;
  iss: string;
  aud: string;
  role: AppRole;
  profileType: UserProfileType;
  username: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

const AUTH_SERVICE_NAME = 'savior-auth-node';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const LOGIN_RATE_LIMIT = 20;
const REGISTRATION_RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60 * 1000;

const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const rateLimitWindows = new Map<string, number[]>();

function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (rateLimitWindows.get(key) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= limit) {
    rateLimitWindows.set(key, existing);
    return true;
  }
  existing.push(now);
  rateLimitWindows.set(key, existing);
  return false;
}

function recordFailedAttempt(identifier: string): void {
  const entry = loginAttempts.get(identifier) ?? { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
  }
  loginAttempts.set(identifier, entry);
}

function clearFailedAttempts(identifier: string): void {
  loginAttempts.delete(identifier);
}

function isAccountLocked(identifier: string): boolean {
  const entry = loginAttempts.get(identifier);
  if (!entry || entry.lockedUntil === 0) return false;
  if (Date.now() > entry.lockedUntil) {
    loginAttempts.delete(identifier);
    return false;
  }
  return true;
}

function isValidEmail(email: string): boolean {
  if (!email || email.length > 254) return false;
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  return parts[0].length > 0 && parts[1].length > 0 && parts[1].includes('.');
}

function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 128) return 'Password is too long.';
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  if (!hasUpper || !hasLower || !hasDigit) {
    return 'Password must contain uppercase, lowercase, and a digit.';
  }
  return null;
}

function issueJwt(user: DbUser, jti: string, expiresAtSec: number): string {
  const headerSeg = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: JwtClaims = {
    sub: user.id,
    jti,
    iss: JWT_ISSUER,
    aud: JWT_AUDIENCE,
    role: user.role,
    profileType: user.profileType,
    username: user.username,
    iat: Math.floor(Date.now() / 1000),
    exp: expiresAtSec,
  };
  const payloadSeg = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerSeg}.${payloadSeg}`;
  const sig = crypto.createHmac('sha256', JWT_SIGNING_SECRET).update(signingInput).digest();
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

function verifyJwtToken(token: string): JwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerSeg, payloadSeg, sigSeg] = parts;
  const expectedSig = crypto
    .createHmac('sha256', JWT_SIGNING_SECRET)
    .update(`${headerSeg}.${payloadSeg}`)
    .digest();
  let providedSig: Buffer;
  try {
    providedSig = base64UrlDecode(sigSeg);
  } catch {
    return null;
  }
  if (
    expectedSig.length !== providedSig.length ||
    !crypto.timingSafeEqual(expectedSig, providedSig)
  ) {
    return null;
  }
  try {
    const claims = JSON.parse(base64UrlDecode(payloadSeg).toString('utf8')) as JwtClaims;
    if (!claims || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    if (claims.iss !== JWT_ISSUER || claims.aud !== JWT_AUDIENCE) return null;
    return claims;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function getAuthenticatedSession(req: Request): DbUser | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const claims = verifyJwtToken(token);
  if (!claims || !claims.jti) return null;
  return getUserByActiveSessionJti(claims.jti);
}

async function goAuthenticate(req: Request, _res?: Response): Promise<DbUser | null> {
  return getAuthenticatedSession(req);
}

function isInternalStaff(user: { role: string; profileType: string }): boolean {
  return user.profileType === 'staff' && user.role !== 'visitor';
}

function isAdminOrTenantAdmin(role: string): boolean {
  return role === 'tenantadmin' || role === 'admin' || role === 'approver';
}

function parseAppRole(raw: unknown): AppRole | null {
  if (
    raw === 'tenantadmin' ||
    raw === 'admin' ||
    raw === 'approver' ||
    raw === 'customer' ||
    raw === 'vendor' ||
    raw === 'viewer' ||
    raw === 'visitor'
  ) {
    return raw;
  }
  return null;
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateTemporaryPassword(): string {
  // High-entropy temporary credential issued during HR / Gate approval
  const token = crypto.randomBytes(6).toString('base64url');
  return `Stj#${token}9`;
}

function generateUniqueUsername(prefix: string, fullName: string): string {
  const slug = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 8) || 'user';
  const rand = crypto.randomBytes(2).toString('hex');
  return `${prefix}_${slug}_${rand}`;
}

interface FapiLocals {
  interactionId: string;
}

function getInteractionId(res: Response): string {
  const locals = res.locals as Partial<FapiLocals>;
  return locals.interactionId || crypto.randomUUID();
}

function fapiJson(
  res: Response,
  statusCode: number,
  body: Record<string, unknown>
): void {
  res.status(statusCode).json({
    apiVersion: FAPI_API_VERSION,
    interactionId: getInteractionId(res),
    ...body,
  });
}

function fapiError(
  res: Response,
  statusCode: number,
  code: string,
  message: string
): void {
  res.status(statusCode).json({
    ok: false,
    apiVersion: FAPI_API_VERSION,
    interactionId: getInteractionId(res),
    status: statusCode,
    code,
    error: message,
  });
}

function fapiEnvelopeJson(
  res: Response,
  statusCode: number,
  data: Record<string, unknown>,
  extraTopLevel: Record<string, unknown> = {}
): void {
  res.status(statusCode).json({
    ok: statusCode >= 200 && statusCode < 300,
    ...extraTopLevel,
    data,
    meta: {
      apiVersion: FAPI_API_VERSION,
      interactionId: getInteractionId(res),
      service: AUTH_SERVICE_NAME,
      timestamp: new Date().toISOString(),
    },
  });
}

function fapiEnvelopeError(
  res: Response,
  statusCode: number,
  code: string,
  message: string
): void {
  res.status(statusCode).json({
    ok: false,
    error: {
      status: statusCode,
      code,
      error: message,
    },
    meta: {
      apiVersion: FAPI_API_VERSION,
      interactionId: getInteractionId(res),
      service: AUTH_SERVICE_NAME,
      timestamp: new Date().toISOString(),
    },
  });
}

function fapiV3Middleware(req: Request, res: Response, next: NextFunction): void {
  const rawInteraction = req.headers['x-fapi-interaction-id'];
  const interactionId =
    typeof rawInteraction === 'string' && UUID_V4_RE.test(rawInteraction.trim())
      ? rawInteraction.trim()
      : crypto.randomUUID();

  (res.locals as FapiLocals).interactionId = interactionId;
  res.setHeader('x-fapi-interaction-id', interactionId);
  res.setHeader('x-fapi-api-version', FAPI_API_VERSION);
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('cache-control', 'no-store');

  const rawCustomerIp = req.headers['x-fapi-customer-ip-address'];
  if (typeof rawCustomerIp === 'string' && rawCustomerIp.trim()) {
    res.setHeader('x-fapi-customer-ip-address', rawCustomerIp.trim().slice(0, 64));
  }

  next();
}

function checkIdempotency(
  req: Request,
  userId: string
): { key: string; cached: { statusCode: number; body: Record<string, unknown> } | null } | null {
  const raw = req.headers['idempotency-key'] ?? req.headers['x-idempotency-key'];
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const key = raw.trim().slice(0, 128);
  const cached = getIdempotentResponse(key, req.method, req.path, userId);
  return { key, cached };
}

const SAVIOR_SYSTEM_INSTRUCTION = `You are the SAVIOR Enterprise Solutions Copilot for STJ Electronics Pvt. Ltd. (established 1984, headquarters at X-51 Okhla Industrial Area Phase-2, New Delhi - 110020, India; phone +91 11 6564 6000 / +91 11 4981 6000).

100% In-House STJ Electronics Engineering (Hardware to Software — Zero Outsourcing):
- Everything from hardware PCB schematics and embedded firmware to all software applications, mobile apps, and integration APIs is developed exclusively in-house by STJ Electronics Pvt. Ltd.
- 40+ years of indigenous in-house biometric hardware & software R&D and manufacturing in India.
- Scale: 30,000+ site installations, 15,000+ enterprise AMC customers, 50+ regional support hubs across India.
- ISO Certified: ISO 9000 (Quality Management) and ISO 27000 (Information Security); CRISIL SE1A rated since 2005.
- Product Capacity & Systems:
  - Face Recognition Readers (FT-1xxx / FT2xx / FT3xx): 500, 1,000, 3,000, 5,000, 10,000, 30,000, 50,000, and up to 1,00,000 (1 Lakh) faces capacity with 1,30,000 (1.3 Lakh) offline transaction records capacity.
  - Fingerprint Readers (8xxx / 88xx / 89xx): 500, 3,000, 5,000, and 10,000 user capacity models with battery backup.
  - Smart Card Readers (7xxx / 78xx / 79xx): Non-duplicatable 13.56 MHz Mifare/DESFire with 1,30,000 (1.3 Lakh) transaction capacity.
  - Rugged Industrial Readers (MB / MX IP65): 500–10,000 users.
  - Camera & Mobile/Tablet Systems: CCTV-Based Attendance Monitoring System (AI face recognition on IP CCTV feeds) and Mobile-Based & Tablet-Based Face Attendance Systems (iOS/Android GPS liveness + Tablet 1:N kiosks).
- Enterprise portals include Employee Zone (4 RBAC roles: tenantadmin, admin, viewer, visitor), Recruitment Candidate Portal (with HR interview confirmation, document upload, and interview calendar sync), and Visitor Pass Gate Portal (with request, admin approval, emailed credentials link, photo + visit hours confirmation).`;

function buildApiRouter(): Router {
  const router = Router();
  router.use(fapiV3Middleware);

  router.get('/health', (_req: Request, res: Response) => {
    fapiJson(res, 200, {
      ok: true,
      service: 'savior-enterprise-app',
      storage: 'sqlite',
      apiStandard: 'Finance-Grade API 3.0',
      authScheme: 'JWT Bearer (HS256 + SQLite JTI Revocation)',
      idFormat: 'RFC 4122 UUID v4',
    });
  });

  router.get('/.well-known/fapi-profile', (_req: Request, res: Response) => {
    fapiJson(res, 200, {
      ok: true,
      fapiVersion: FAPI_API_VERSION,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      signingAlgorithm: 'HS256',
      roles: ['tenantadmin', 'admin', 'viewer', 'visitor'],
      profiles: ['staff', 'recruitment', 'visitor'],
      idFormat: 'UUIDv4',
    });
  });

  /* ======================================================================
   * Authentication & JWT Bearer Session Routes (Unified Node FAPI 3.0)
   * ==================================================================== */

  router.get('/auth/status', (_req: Request, res: Response) => {
    const envAdminConfigured = Boolean(process.env.SAVIOR_ADMIN_PASSCODE?.trim());
    const hasAdmin = countAdmins() > 0 || envAdminConfigured;
    const userCount = countUsers();
    fapiEnvelopeJson(res, 200, {
      ok: true,
      hasAdmin,
      envAdminConfigured,
      userCount,
    });
  });

  router.post('/auth/login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(`login:${clientIp}`, LOGIN_RATE_LIMIT, RATE_WINDOW_MS)) {
      fapiEnvelopeError(res, 429, 'RATE_LIMITED', 'Too many login attempts. Please try again later.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawIdentifier =
      (typeof body.identifier === 'string' && body.identifier) ||
      (typeof body.email === 'string' && body.email) ||
      (typeof body.username === 'string' && body.username) ||
      '';
    const identifier = rawIdentifier.trim().toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Username or email and password are required.');
      return;
    }
    if (isAccountLocked(identifier)) {
      fapiEnvelopeError(
        res,
        423,
        'ACCOUNT_LOCKED',
        'Account temporarily locked due to multiple failed attempts. Please try again later.'
      );
      return;
    }

    const envPasscode = process.env.SAVIOR_ADMIN_PASSCODE?.trim() || '';
    const envEmail = (process.env.SAVIOR_ADMIN_EMAIL?.trim() || 'admin@saviorstj.com').toLowerCase();

    let safeUser: DbUser | null = null;

    if (envPasscode && identifier === envEmail) {
      if (!safeEqualText(password, envPasscode)) {
        recordFailedAttempt(identifier);
        fapiEnvelopeError(res, 401, 'INVALID_CREDENTIALS', 'Invalid username/email or password.');
        return;
      }
      clearFailedAttempts(identifier);
      safeUser = upsertEnvAdminUser(envEmail, password);
    } else {
      const found = findUserByIdentifier(identifier);
      if (!found || !verifyPassword(password, found.passwordHash)) {
        recordFailedAttempt(identifier);
        fapiEnvelopeError(res, 401, 'INVALID_CREDENTIALS', 'Invalid username/email or password.');
        return;
      }
      clearFailedAttempts(identifier);
      safeUser = {
        id: found.id,
        username: found.username,
        email: found.email,
        fullName: found.fullName,
        department: found.department,
        role: found.role,
        profileType: found.profileType,
        createdAt: found.createdAt,
      };
    }

    const jti = crypto.randomUUID();
    const expiresAtSec = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
    const expiresAtIso = new Date(expiresAtSec * 1000).toISOString();
    const token = issueJwt(safeUser, jti, expiresAtSec);
    registerSessionJti(jti, safeUser.id, expiresAtIso);

    fapiEnvelopeJson(res, 200, {
      ok: true,
      token,
      tokenType: 'Bearer',
      expiresAt: expiresAtIso,
      user: safeUser,
    });
  });

  router.post('/auth/register', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(`register:${clientIp}`, REGISTRATION_RATE_LIMIT, RATE_WINDOW_MS)) {
      fapiEnvelopeError(res, 429, 'RATE_LIMITED', 'Too many registration attempts. Please try again later.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const department =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim()
        : 'Embedded R&D (Okhla HQ)';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmail(email)) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Valid email is required.');
      return;
    }
    if (!fullName || fullName.length > 120) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Full name is required (max 120 chars).');
      return;
    }
    const pwdErr = validatePasswordStrength(password);
    if (pwdErr) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', pwdErr);
      return;
    }
    if (findUserByIdentifier(email)) {
      fapiEnvelopeError(res, 409, 'DUPLICATE_ACCOUNT', 'This email is already registered.');
      return;
    }

    const user = createUser({
      email,
      username: email,
      fullName,
      department: department.slice(0, 120),
      role: 'viewer',
      profileType: 'staff',
      password,
    });

    const jti = crypto.randomUUID();
    const expiresAtSec = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
    const expiresAtIso = new Date(expiresAtSec * 1000).toISOString();
    const token = issueJwt(user, jti, expiresAtSec);
    registerSessionJti(jti, user.id, expiresAtIso);

    fapiEnvelopeJson(res, 201, {
      ok: true,
      token,
      tokenType: 'Bearer',
      expiresAt: expiresAtIso,
      user,
    });
  });

  router.post('/auth/bootstrap-admin', (req: Request, res: Response) => {
    const envAdmin = Boolean(process.env.SAVIOR_ADMIN_PASSCODE?.trim());
    if (envAdmin || countAdmins() > 0) {
      fapiEnvelopeError(res, 403, 'ADMIN_BOOTSTRAP_LOCKED', 'Initial tenant admin setup is already locked.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const department =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim()
        : 'Embedded R&D (Okhla HQ)';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email.includes('@') || !fullName || password.length < 8) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Valid email, full name, and password (min 8 chars) required.');
      return;
    }
    if (findUserByIdentifier(email)) {
      fapiEnvelopeError(res, 409, 'DUPLICATE_ACCOUNT', 'An account with this email already exists.');
      return;
    }

    const user = createUser({
      email,
      username: email,
      fullName,
      department,
      role: 'tenantadmin',
      profileType: 'staff',
      password,
    });

    const jti = crypto.randomUUID();
    const expiresAtSec = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
    const expiresAtIso = new Date(expiresAtSec * 1000).toISOString();
    const token = issueJwt(user, jti, expiresAtSec);
    registerSessionJti(jti, user.id, expiresAtIso);

    fapiEnvelopeJson(res, 201, {
      ok: true,
      token,
      tokenType: 'Bearer',
      expiresAt: expiresAtIso,
      user,
    });
  });

  router.get('/auth/me', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (!token) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    const claims = verifyJwtToken(token);
    if (!claims) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Invalid or expired token.');
      return;
    }
    const user = getUserByActiveSessionJti(claims.jti);
    if (!user) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Session not found or revoked.');
      return;
    }
    res.setHeader('x-fapi-auth-date', new Date(claims.iat * 1000).toISOString());
    fapiEnvelopeJson(res, 200, { ok: true, user, claims });
  });

  router.post('/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      const claims = verifyJwtToken(token);
      if (claims?.jti) {
        deleteSessionByJti(claims.jti);
      }
    }
    fapiEnvelopeJson(res, 200, { ok: true, revoked: true });
  });

  router.get('/users/lookup', (req: Request, res: Response) => {
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
    if (!email) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Email query parameter required.');
      return;
    }
    const found = findUserByIdentifier(email);
    if (!found) {
      fapiEnvelopeJson(res, 200, { ok: true, exists: false, user: null });
      return;
    }
    const user: DbUser = {
      id: found.id,
      username: found.username,
      email: found.email,
      fullName: found.fullName,
      department: found.department,
      role: found.role,
      profileType: found.profileType,
      createdAt: found.createdAt,
    };
    fapiEnvelopeJson(res, 200, { ok: true, exists: true, user });
  });

  /* ======================================================================
   * Enterprise Settings Routes (Users, SMTP, Leadership)
   * ==================================================================== */

  router.get('/settings/users', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin, TenantAdmin, or Approver access required.');
      return;
    }
    const users = listAllUsers(200);
    const payload = { ok: true, users, count: users.length, tenantId: session.tenantId || 'T20261215000001' };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/settings/users', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Only Admin or TenantAdmin can create accounts.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const username =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim().toLowerCase()
        : email;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const department =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim()
        : 'Embedded R&D (Okhla HQ)';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = parseAppRole(body.role);
    const profileRaw = body.profileType;
    const profileType: UserProfileType =
      profileRaw === 'recruitment' || profileRaw === 'visitor' || profileRaw === 'staff'
        ? profileRaw
        : role === 'visitor'
          ? 'visitor'
          : 'staff';

    if (!email || !email.includes('@') || !fullName || password.length < 8 || !role) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Valid email, full name, role, and password (min 8 chars) are required.');
      return;
    }
    if (findUserByIdentifier(email) || findUserByIdentifier(username)) {
      fapiEnvelopeError(res, 409, 'DUPLICATE_ACCOUNT', 'Email or username already exists.');
      return;
    }
    const user = createUser({
      email,
      username,
      fullName: fullName.slice(0, 120),
      department: department.slice(0, 120),
      role,
      profileType,
      password,
    });
    const payload = { ok: true, user };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  router.patch('/settings/users/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const { id } = req.params;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const existing = findUserById(id);
    if (!existing) {
      fapiEnvelopeError(res, 404, 'USER_NOT_FOUND', 'User not found.');
      return;
    }
    const nextRole: AppRole = body.role !== undefined ? (parseAppRole(body.role) ?? existing.role) : existing.role;
    if (body.role !== undefined && !parseAppRole(body.role)) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Invalid role specified.');
      return;
    }
    const profileRaw = body.profileType;
    const nextProfile: UserProfileType =
      profileRaw === 'staff' || profileRaw === 'recruitment' || profileRaw === 'visitor'
        ? profileRaw
        : nextRole === 'visitor'
          ? 'visitor'
          : existing.profileType;
    const updated = updateUserDetails(id, {
      fullName: typeof body.fullName === 'string' ? body.fullName : undefined,
      department: typeof body.department === 'string' ? body.department : undefined,
      role: nextRole,
      profileType: nextProfile,
    });
    if (!updated) {
      fapiEnvelopeError(res, 404, 'USER_NOT_FOUND', 'User not found.');
      return;
    }
    const payload = { ok: true, user: updated };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.delete('/settings/users/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const { id } = req.params;
    const target = findUserById(id);
    if (!target) {
      fapiEnvelopeError(res, 404, 'USER_NOT_FOUND', 'User not found.');
      return;
    }
    if (target.role === 'tenantadmin' && countTenantAdmins() <= 1) {
      fapiEnvelopeError(res, 409, 'LAST_TENANT_ADMIN', 'Cannot delete the only remaining TenantAdmin.');
      return;
    }
    deleteUserById(id);
    const payload = { ok: true, id, softDeleted: true };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.get('/settings/smtp', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const smtp = getSettingMap('smtp_');
    fapiEnvelopeJson(res, 200, { ok: true, smtp });
  });

  router.put('/settings/smtp', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const entries: Record<string, string> = {
      smtp_host: typeof body.host === 'string' ? body.host.trim() : '',
      smtp_port: body.port !== undefined ? String(body.port) : '587',
      smtp_username: typeof body.username === 'string' ? body.username.trim() : '',
      smtp_password: typeof body.password === 'string' ? body.password : '',
      smtp_from: typeof body.from === 'string' ? body.from.trim() : '',
      smtp_secure: String(Boolean(body.secure)),
    };
    setSettingsMap(entries);
    fapiEnvelopeJson(res, 200, { ok: true, smtp: getSettingMap('smtp_') });
  });

  router.get('/settings/leadership', (_req: Request, res: Response) => {
    const leadership = listLeadershipMembers();
    fapiEnvelopeJson(res, 200, { ok: true, leadership }, { leadership });
  });

  router.post('/settings/leadership', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!name || !title) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Name and title are required.');
      return;
    }
    const member = upsertLeadershipMember({
      id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined,
      name,
      title,
      category: typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'executive',
      message: typeof body.message === 'string' ? body.message.trim() : '',
      photoUrl: typeof body.photoUrl === 'string' ? body.photoUrl.trim() : '',
      videoUrl: typeof body.videoUrl === 'string' ? body.videoUrl.trim() : '',
      sortOrder: typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder) ? Math.floor(body.sortOrder) : 0,
      isActive: body.isActive !== false,
    });
    fapiEnvelopeJson(res, 201, { ok: true, leadership: member });
  });

  router.patch('/settings/leadership/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const { id } = req.params;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!name || !title) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Name and title are required.');
      return;
    }
    try {
      const member = upsertLeadershipMember({
        id,
        name,
        title,
        category: typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'executive',
        message: typeof body.message === 'string' ? body.message.trim() : '',
        photoUrl: typeof body.photoUrl === 'string' ? body.photoUrl.trim() : '',
        videoUrl: typeof body.videoUrl === 'string' ? body.videoUrl.trim() : '',
        sortOrder: typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder) ? Math.floor(body.sortOrder) : 0,
        isActive: body.isActive !== false,
      });
      fapiEnvelopeJson(res, 200, { ok: true, leadership: member });
    } catch {
      fapiEnvelopeError(res, 404, 'NOT_FOUND', 'Leadership member not found.');
    }
  });

  router.delete('/settings/leadership/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const { id } = req.params;
    deleteLeadershipMember(id);
    fapiEnvelopeJson(res, 200, { ok: true, id });
  });

  /* ======================================================================
   * Admin Copilot Q&A Knowledge Base CRUD (No external AI key required)
   * ==================================================================== */

  router.get('/copilot-qa/suggestions', (_req: Request, res: Response) => {
    const suggestions = listCopilotQas(true)
      .slice(0, 12)
      .map((qa) => ({
        id: qa.id,
        question: qa.question,
        category: qa.category,
        mode: qa.mode,
      }));
    fapiEnvelopeJson(res, 200, { ok: true, count: suggestions.length, suggestions });
  });

  router.get('/settings/copilot-qa', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const items = listCopilotQas(false);
    fapiEnvelopeJson(res, 200, { ok: true, count: items.length, items });
  });

  router.post('/settings/copilot-qa', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
    if (!question || !answer) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Question and answer are required.');
      return;
    }
    if (question.length > 500 || answer.length > 4000) {
      fapiEnvelopeError(
        res,
        400,
        'VALIDATION_ERROR',
        'Question must be <= 500 chars and answer <= 4000 chars.'
      );
      return;
    }

    const modeRaw = typeof body.mode === 'string' ? body.mode.trim() : 'all-in-one';
    const mode: CopilotQaMode =
      modeRaw === 'recommend' || modeRaw === 'demo' || modeRaw === 'amc' ? modeRaw : 'all-in-one';

    const created = createCopilotQa({
      question,
      answer,
      keywords: typeof body.keywords === 'string' ? body.keywords.trim().slice(0, 500) : '',
      category: typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 64) : 'general',
      mode,
      sortOrder: typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder) ? Math.floor(body.sortOrder) : 0,
      isActive: body.isActive !== false,
      createdBy: session.username,
    });

    fapiEnvelopeJson(res, 201, { ok: true, item: created });
  });

  router.patch('/settings/copilot-qa/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }

    const { id } = req.params;
    const existing = getCopilotQaById(id);
    if (!existing) {
      fapiEnvelopeError(res, 404, 'NOT_FOUND', 'Q&A entry not found.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const nextQuestion = typeof body.question === 'string' ? body.question.trim() : undefined;
    const nextAnswer = typeof body.answer === 'string' ? body.answer.trim() : undefined;

    if (nextQuestion !== undefined && (!nextQuestion || nextQuestion.length > 500)) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Question must be 1–500 characters.');
      return;
    }
    if (nextAnswer !== undefined && (!nextAnswer || nextAnswer.length > 4000)) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Answer must be 1–4000 characters.');
      return;
    }

    const modeRaw = typeof body.mode === 'string' ? body.mode.trim() : undefined;
    const nextMode: CopilotQaMode | undefined =
      modeRaw === undefined
        ? undefined
        : modeRaw === 'recommend' || modeRaw === 'demo' || modeRaw === 'amc'
          ? modeRaw
          : 'all-in-one';

    const updated = updateCopilotQa(id, {
      question: nextQuestion,
      answer: nextAnswer,
      keywords: typeof body.keywords === 'string' ? body.keywords.trim().slice(0, 500) : undefined,
      category: typeof body.category === 'string' ? (body.category.trim().slice(0, 64) || 'general') : undefined,
      mode: nextMode,
      sortOrder: typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder) ? Math.floor(body.sortOrder) : undefined,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
    });

    fapiEnvelopeJson(res, 200, { ok: true, item: updated });
  });

  router.delete('/settings/copilot-qa/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    const { id } = req.params;
    const deleted = deleteCopilotQa(id);
    if (!deleted) {
      fapiEnvelopeError(res, 404, 'NOT_FOUND', 'Q&A entry not found.');
      return;
    }
    fapiEnvelopeJson(res, 200, { ok: true, id });
  });

  router.get('/settings', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }
    fapiEnvelopeJson(res, 200, { ok: true, settings: getSettingMap('') });
  });

  /* ======================================================================
   * 4-Role User & Profile Governance (TenantAdmin / Admin)
   * ==================================================================== */

  router.get('/users', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiError(res, 403, 'FORBIDDEN', 'Admin or TenantAdmin access required to view user directory.');
      return;
    }
    const users = listAllUsers(200);
    fapiJson(res, 200, { ok: true, count: users.length, users });
  });

  router.post('/users', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (session.role !== 'tenantadmin' && session.role !== 'admin') {
      fapiError(
        res,
        403,
        'FORBIDDEN_TENANT_ADMIN',
        'Only Admin or TenantAdmin can provision accounts.'
      );
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const username =
      typeof body.username === 'string' && body.username.trim()
        ? body.username.trim().toLowerCase()
        : email;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const department =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim()
        : 'Embedded R&D (Okhla HQ)';
    const password = typeof body.password === 'string' ? body.password : '';
    const role = parseAppRole(body.role);
    const profileRaw = body.profileType;
    const profileType: UserProfileType =
      profileRaw === 'recruitment' || profileRaw === 'visitor' || profileRaw === 'staff'
        ? profileRaw
        : role === 'visitor'
          ? 'visitor'
          : 'staff';

    if (!email || !email.includes('@') || !fullName || password.length < 8 || !role) {
      fapiError(
        res,
        400,
        'VALIDATION_ERROR',
        'Valid email, full name, role, and password (min 8 chars) are required.'
      );
      return;
    }

    if (findUserByIdentifier(email) || findUserByIdentifier(username)) {
      fapiError(res, 409, 'DUPLICATE_ACCOUNT', 'Email or username already exists.');
      return;
    }

    const user = createUser({
      email,
      username,
      fullName: fullName.slice(0, 120),
      department: department.slice(0, 120),
      role,
      profileType,
      password,
    });
    fapiEnvelopeJson(res, 201, { ok: true, user }, { user });
  });

  router.patch('/users/:id/role', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (session.role !== 'tenantadmin') {
      fapiError(
        res,
        403,
        'FORBIDDEN_TENANT_ADMIN',
        'Only TenantAdmin can modify RBAC roles and profile types.'
      );
      return;
    }

    const { id } = req.params;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const nextRole = parseAppRole(body.role);
    if (!nextRole) {
      fapiError(
        res,
        400,
        'VALIDATION_ERROR',
        'Invalid role specified.'
      );
      return;
    }

    const profileRaw = body.profileType;
    const nextProfile: UserProfileType =
      profileRaw === 'staff' || profileRaw === 'recruitment' || profileRaw === 'visitor'
        ? profileRaw
        : nextRole === 'visitor'
          ? 'visitor'
          : 'staff';

    const updated = updateUserRoleAndProfile(id, nextRole, nextProfile);
    if (!updated) {
      fapiError(res, 404, 'USER_NOT_FOUND', 'User not found.');
      return;
    }
    fapiJson(res, 200, { ok: true, user: updated });
  });

  /* ======================================================================
   * SAVIOR AI Copilot (Admin Q&A Knowledge Base + Key-Free Local Engine)
   * ==================================================================== */

  const COPILOT_STOPWORDS = new Set([
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'could', 'do', 'does',
    'for', 'from', 'get', 'give', 'have', 'how', 'i', 'in', 'into', 'is', 'it',
    'me', 'my', 'of', 'on', 'or', 'our', 'please', 'should', 'tell', 'that', 'the',
    'their', 'there', 'these', 'this', 'to', 'us', 'we', 'what', 'when', 'where',
    'which', 'who', 'why', 'will', 'with', 'would', 'you', 'your',
  ]);

  function normalizeCopilotText(input: string): string {
    return input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stemCopilotToken(token: string): string {
    if (token.length <= 4) return token;
    if (token.endsWith('ies')) return `${token.slice(0, -3)}y`;
    if (token.endsWith('ing')) return token.slice(0, -3);
    if (token.endsWith('ed')) return token.slice(0, -2);
    if (token.endsWith('es')) return token.slice(0, -2);
    if (token.endsWith('s')) return token.slice(0, -1);
    return token;
  }

  function tokenizeCopilotQuery(input: string): string[] {
    const normalized = normalizeCopilotText(input);
    if (!normalized) return [];
    const tokens = normalized
      .split(' ')
      .filter((t) => t.length >= 2 && !COPILOT_STOPWORDS.has(t));
    return Array.from(new Set(tokens));
  }

  function boundedLevenshtein(a: string, b: string, maxDist: number): number {
    if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
    const prev = new Array(b.length + 1);
    const curr = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j += 1) prev[j] = j;
    for (let i = 1; i <= a.length; i += 1) {
      curr[0] = i;
      let rowMin = curr[0];
      for (let j = 1; j <= b.length; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
        if (curr[j] < rowMin) rowMin = curr[j];
      }
      if (rowMin > maxDist) return maxDist + 1;
      for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
    }
    return prev[b.length];
  }

  function scoreTokenAgainstSet(qToken: string, targets: string[]): 'exact' | 'stem' | 'fuzzy' | 'none' {
    if (targets.includes(qToken)) return 'exact';
    const qStem = stemCopilotToken(qToken);
    for (const target of targets) {
      if (stemCopilotToken(target) === qStem) return 'stem';
      if (qToken.length >= 4 && target.length >= 4 && (target.startsWith(qToken) || qToken.startsWith(target))) {
        return 'stem';
      }
    }
    if (qToken.length >= 4) {
      const maxDist = qToken.length >= 7 ? 2 : 1;
      for (const target of targets) {
        if (target.length >= 4 && boundedLevenshtein(qToken, target, maxDist) <= maxDist) {
          return 'fuzzy';
        }
      }
    }
    return 'none';
  }

  function rankCopilotQas(
    prompt: string,
    mode: string,
    qas: DbCopilotQa[]
  ): Array<{ qa: DbCopilotQa; score: number }> {
    const normalizedQuery = normalizeCopilotText(prompt);
    const queryTokens = tokenizeCopilotQuery(prompt);
    if (!normalizedQuery) return [];

    const ranked: Array<{ qa: DbCopilotQa; score: number }> = [];

    for (const qa of qas) {
      const normQuestion = normalizeCopilotText(qa.question);
      const normKeywords = qa.keywords
        .split(',')
        .map((k) => normalizeCopilotText(k))
        .filter(Boolean);
      const questionTokens = tokenizeCopilotQuery(qa.question);
      const keywordTokens = tokenizeCopilotQuery(qa.keywords);
      const categoryTokens = tokenizeCopilotQuery(qa.category);
      const answerTokens = tokenizeCopilotQuery(qa.answer);

      let score = 0;

      if (normQuestion === normalizedQuery) {
        score += 120;
      } else if (normalizedQuery.length >= 6 && (normQuestion.includes(normalizedQuery) || normalizedQuery.includes(normQuestion))) {
        score += 75;
      }

      for (const kwPhrase of normKeywords) {
        if (kwPhrase.length >= 2 && normalizedQuery.includes(kwPhrase)) {
          score += kwPhrase.includes(' ') ? 40 : 22;
        }
      }

      let matchedQueryTokens = 0;
      for (const qTok of queryTokens) {
        let tokenMatched = false;

        const kwMatch = scoreTokenAgainstSet(qTok, keywordTokens);
        if (kwMatch === 'exact') {
          score += 18;
          tokenMatched = true;
        } else if (kwMatch === 'stem') {
          score += 12;
          tokenMatched = true;
        } else if (kwMatch === 'fuzzy') {
          score += 8;
          tokenMatched = true;
        }

        const qMatch = scoreTokenAgainstSet(qTok, questionTokens);
        if (qMatch === 'exact') {
          score += 15;
          tokenMatched = true;
        } else if (qMatch === 'stem') {
          score += 10;
          tokenMatched = true;
        } else if (qMatch === 'fuzzy') {
          score += 6;
          tokenMatched = true;
        }

        const catMatch = scoreTokenAgainstSet(qTok, categoryTokens);
        if (catMatch !== 'none') {
          score += 6;
          tokenMatched = true;
        }

        const ansMatch = scoreTokenAgainstSet(qTok, answerTokens);
        if (ansMatch === 'exact') {
          score += 5;
          tokenMatched = true;
        } else if (ansMatch === 'stem') {
          score += 3;
          tokenMatched = true;
        }

        if (tokenMatched) matchedQueryTokens += 1;
      }

      if (queryTokens.length > 0 && matchedQueryTokens > 0) {
        score += Math.round((matchedQueryTokens / queryTokens.length) * 20);
      }

      if (score > 0) {
        if (qa.mode === mode) score += 4;
        else if (qa.mode === 'all-in-one') score += 1;
        ranked.push({ qa, score });
      }
    }

    ranked.sort((a, b) => b.score - a.score || a.qa.sortOrder - b.qa.sortOrder);
    return ranked;
  }

  interface CopilotRecommendedAction {
    id: string;
    label: string;
    kind: 'crm' | 'route' | 'prompt';
    target: string;
  }

  interface CopilotBuiltReply {
    reply: string;
    intentCategory: string;
    relatedQuestions: string[];
    recommendedActions: CopilotRecommendedAction[];
  }

  function isSupportOrDiagnosticIntent(q: string, mode: string): boolean {
    if (
      q.includes('offline') || q.includes('not working') || q.includes('not syncing') ||
      q.includes('sync fail') || q.includes('ping') || q.includes('fault') || q.includes('error') ||
      q.includes('broken') || q.includes('repair') || q.includes('ticket') || q.includes('complaint') ||
      q.includes('troubleshoot') || q.includes('diagnostic') || q.includes('not matching') ||
      q.includes('recognition fail') || q.includes('punch missing') || q.includes('missing punch') ||
      q.includes('relay') || q.includes('door not opening') || q.includes('amc') ||
      q.includes('maintenance') || q.includes('service hub') || q.includes('engineer dispatch') ||
      q.includes('sla') || q.includes('firmware')
    ) {
      return true;
    }
    if (mode === 'amc' && !q.includes('new') && !q.includes('quote') && !q.includes('buy') && !q.includes('price')) {
      return true;
    }
    return false;
  }

  function buildActionsForIntent(intentCategory: string): CopilotRecommendedAction[] {
    switch (intentCategory) {
      case 'support_troubleshoot':
      case 'amc_sla':
        return [
          { id: 'act-amc', label: 'Open AMC Support Portal', kind: 'route', target: '/support-portal' },
          { id: 'act-desk', label: 'Regional Service Hubs', kind: 'route', target: '/support-sales-desk' },
          { id: 'act-crm-sup', label: 'Log Priority Escalation', kind: 'crm', target: 'crm' },
        ];
      case 'hardware_advisory':
        return [
          { id: 'act-readers', label: 'Explore Biometric Readers', kind: 'route', target: '/readers' },
          { id: 'act-crm-hw', label: 'Request Hardware BOM & Quote', kind: 'crm', target: 'crm' },
        ];
      case 'integration_api':
      case 'sales_demo':
        return [
          { id: 'act-suite', label: 'Explore Enterprise Modules', kind: 'route', target: '/ai-solutions' },
          { id: 'act-crm-demo', label: 'Schedule Live Architecture Demo', kind: 'crm', target: 'crm' },
        ];
      case 'sales_sizing':
      case 'sales_commercial':
        return [
          { id: 'act-crm-quote', label: 'Request Formal GST Quote', kind: 'crm', target: 'crm' },
          { id: 'act-readers-s', label: 'Compare Reader Models', kind: 'route', target: '/readers' },
        ];
      default:
        return [
          { id: 'act-quote', label: 'Send Enquiry to CRM Form', kind: 'crm', target: 'crm' },
          { id: 'act-modules', label: 'Browse All Modules', kind: 'route', target: '/all-modules' },
        ];
    }
  }

  function getContextualFollowUps(intentCategory: string, activeQas: DbCopilotQa[]): string[] {
    switch (intentCategory) {
      case 'support_troubleshoot':
      case 'amc_sla':
        return [
          'How do I troubleshoot a SAVIOR reader showing Offline or not syncing punches?',
          'What does SAVIOR Annual Maintenance Contract (AMC) include and what is the SLA?',
          'What should I do if face or fingerprint verification fails or punches show delayed?',
        ];
      case 'sales_sizing':
      case 'sales_commercial':
        return [
          'How does the general purchase, quotation, and Purchase Order (PO) process work?',
          'How are SAVIOR software licenses and On-Premises vs SaaS billed?',
          'What warranty, delivery timeline, and installation support are included on purchase?',
        ];
      case 'hardware_advisory':
        return [
          'What happens if internet or LAN goes down? Do SAVIOR readers store punches offline?',
          'Quote for 250 employees across 2 offices',
          'How does SAVIOR CLMS enforce contractor headcount quotas and gate turnstile blocking?',
        ];
      case 'integration_api':
        return [
          'How does SAVIOR Zero-Trust Architecture (ZTA) and API 3.0 work?',
          'How are SAVIOR software licenses and On-Premises vs SaaS billed?',
          'Request a live technical walkthrough & SAP/ERP integration demo',
        ];
      default:
        return activeQas.slice(0, 4).map((item) => item.question);
    }
  }

  function inferIntentFromQa(qa: DbCopilotQa): string {
    const cat = (qa.category || '').toLowerCase();
    if (cat === 'support' || qa.mode === 'amc') return 'amc_sla';
    if (cat === 'purchase') return 'sales_commercial';
    if (cat === 'integration') return 'integration_api';
    if (cat === 'hardware') return 'hardware_advisory';
    return 'knowledge_base';
  }

  const NON_NAME_WORDS = new Set([
    'looking', 'interested', 'facing', 'contacting', 'enquiring', 'inquiring', 'asking',
    'calling', 'writing', 'trying', 'working', 'checking', 'here', 'from', 'having',
    'getting', 'unable', 'not', 'planning', 'purchasing', 'buying', 'renewing', 'using',
    'need', 'needing', 'want', 'wanting', 'seeking', 'searching', 'new',
    'sales', 'support', 'amc', 'quote', 'pricing', 'price', 'demo', 'reader', 'readers',
    'fine', 'good', 'great', 'okay', 'ok', 'well', 'doing', 'sorry', 'back', 'online',
    'offline', 'experiencing', 'reporting', 'sending', 'team', 'sir',
    'madam', 'savior', 'copilot', 'stj', 'customer', 'vendor', 'hr', 'it', 'admin',
    'how', 'hoe', 'who', 'what', 'where', 'when', 'why', 'which', 'can', 'could', 'would',
    'please', 'pls', 'plz', 'tell', 'help', 'and', 'or', 'for', 'about', 'regarding', 'with',
  ]);

  function toTitleCaseName(raw: string): string {
    return raw
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  function getTimeOfDayGreeting(clientHour: number | null, normalizedPrompt: string): string {
    if (/\b(good\s*morn[a-z]*|goo\s*morn[a-z]*|goo\s*orn|morinh|morninh|gm)\b/.test(normalizedPrompt)) {
      return 'Good morning!';
    }
    if (/\b(good\s*af[a-z]*noon|afernoon|afternoon|aftrnoon|ga)\b/.test(normalizedPrompt)) {
      return 'Good afternoon!';
    }
    if (/\b(good\s*even[a-z]*|evening|evning|ge)\b/.test(normalizedPrompt)) {
      return 'Good evening!';
    }
    let hour = clientHour;
    if (hour === null || !Number.isFinite(hour) || hour < 0 || hour > 23) {
      // Fallback to IST local hour
      const utcMinutes = new Date().getUTCHours() * 60 + new Date().getUTCMinutes();
      const istMinutes = (utcMinutes + 330) % (24 * 60);
      hour = Math.floor(istMinutes / 60);
    }
    if (hour < 12) return 'Good morning!';
    if (hour < 17) return 'Good afternoon!';
    return 'Good evening!';
  }

  function extractGreetingAndRemainder(prompt: string): {
    hasGreeting: boolean;
    visitorName: string | null;
    remainder: string;
  } {
    let working = prompt.trim();
    const greetingPrefixRe =
      /^(?:(?:hi+|hello+|hey+|hlo+|namaste|greetings|good\s*(?:morn[a-z]*|af[a-z]*noon|even[a-z]*|day)|goo\s*(?:morn[a-z]*|orn|af[a-z]*noon|even[a-z]*)|(?:good\s*)?(?:afernoon|aftrnoon|morinh|morninh)|gm|ga|ge|how\s+(?:are\s+you|r\s+u|can\s+you\s+help))(?:\s+team|\s+savior|\s+copilot|\s+sir|\s+madam)?[\s,!.:;-]*)+/i;
    const match = working.match(greetingPrefixRe);
    let hasGreeting = Boolean(match && match[0].length > 0);
    if (hasGreeting && match) {
      working = working.slice(match[0].length).trim();
    }

    // Strip self-introduction like "iam ashu", "i am Ashu", "i'm Rahul", "my name is Priya", "this is Vikram"
    let visitorName: string | null = null;
    const introRe =
      /^(?:(?:i\s+am|i'm|iam|im|my\s+name\s+is|this\s+is|myself)\s+)([a-zA-Z]{2,20})(?:\s+([a-zA-Z]{2,20}))?(?:\s+here)?[\s,!.:;-]*/i;
    const introMatch = working.match(introRe);
    if (introMatch) {
      const firstWord = introMatch[1].toLowerCase();
      const secondWord = introMatch[2]?.toLowerCase() ?? '';
      if (!NON_NAME_WORDS.has(firstWord)) {
        const useSecond = secondWord.length >= 2 && !NON_NAME_WORDS.has(secondWord);
        const consumedName = useSecond ? `${introMatch[1]} ${introMatch[2]}` : introMatch[1];
        visitorName = toTitleCaseName(consumedName);
        hasGreeting = true;
        // Consume only up to the end of the matched name (+ optional trailing punctuation/here)
        const afterFirstOnly = useSecond
          ? working.slice(introMatch[0].length).trim()
          : working
              .replace(
                new RegExp(
                  `^(?:(?:i\\s+am|i'm|iam|im|my\\s+name\\s+is|this\\s+is|myself)\\s+)${introMatch[1]}(?:\\s+here)?[\\s,!.:;-]*`,
                  'i'
                ),
                ''
              )
              .trim();
        working = afterFirstOnly;
      }
    }

    // Optional trailing greeting/small-talk right after intro (e.g. "hi iam ashu how can you help")
    const trailingSmallTalkRe = /^(?:how\s+(?:are\s+you|r\s+u)|(?:how|hoe)\s+can\s+(?:(?:u|you)\s+)?help(?:\s+(?:me|you))?)[\s?!.,;:-]*/i;
    const trailMatch = working.match(trailingSmallTalkRe);
    if (trailMatch && trailMatch[0].length > 0 && working.length === trailMatch[0].length) {
      hasGreeting = true;
      working = '';
    }

    return { hasGreeting, visitorName, remainder: working };
  }

  function isPureGreetingOrSmallTalk(normalizedText: string): boolean {
    if (!normalizedText) return true;
    const exactSmallTalk = new Set([
      'hi', 'hii', 'hiii', 'hello', 'hey', 'hlo', 'namaste',
      'good morning', 'goo morn', 'goo morinh', 'good afternoon', 'good evening',
      'how are you', 'how r u', 'hw r u', 'how are u', 'how you doing',
      'how can you help', 'how can u help', 'how can i help', 'can you help me', 'can you help',
      'hoe can help you', 'how can help', 'whats up', 'sup',
      'help', 'help me', 'menu', 'start', 'anyone there', 'is anyone there', 'hi there',
    ]);
    return exactSmallTalk.has(normalizedText);
  }

  function formatPersonalGreeting(greeting: string, visitorName?: string | null): string {
    if (!visitorName) return greeting;
    const base = greeting.replace(/!+$/, '');
    return `${base}, ${visitorName}!`;
  }

  function buildGreetingWelcomeMessage(
    greeting: string,
    basketNote: string,
    visitorName?: string | null
  ): string {
    const personalGreeting = formatPersonalGreeting(greeting, visitorName);
    const welcomeLine = visitorName
      ? `${personalGreeting} Warm welcome to STJ Electronics (SAVIOR) Enterprise Desk — great to meet you, ${visitorName}!`
      : `${personalGreeting} Welcome to STJ Electronics (SAVIOR) Enterprise Desk.`;
    return `${welcomeLine}\n\nHow can I help you today?\n• New Sales & Pricing: Instant hardware sizing, formal GST quotes, PO guidance, or a live demo\n• Technical Support & AMC: Offline reader troubleshooting, sync diagnostics, or 4-hour SLA engineer help\n• General & Integrations: SAP/Oracle/Tally API sync, Zero-Trust mTLS, or BIS/TEC specs\n\nJust tell me what you're looking for (or pick a quick option below), and I'll assist you right away!${basketNote}`;
  }

  function tryBuildHeadcountSizingReply(
    prompt: string,
    mode: string,
    greetingPrefix: string,
    basketNote: string
  ): string | null {
    const q = normalizeCopilotText(prompt);
    if (isSupportOrDiagnosticIntent(q, mode)) return null;

    const hcMatch = prompt.match(
      /(\d{2,6})\s*\+?\s*(?:employees|employee|workers|worker|staff|headcount|users|people|members|labour|labor)/i
    );
    const readerMatch = prompt.match(
      /(\d{1,4})\s*\+?\s*(?:readers|reader|devices|device|terminals|terminal|machines|machine|doors|door|gates|gate)/i
    );
    const locMatch = prompt.match(
      /(\d{1,3})\s*\+?\s*(?:locations|location|sites|site|plants|plant|factories|factory|branches|branch|offices|office)/i
    );
    if (!hcMatch && !locMatch && !readerMatch) return null;

    const headcount = hcMatch ? Math.max(10, Number(hcMatch[1])) : 100;
    const locations = locMatch ? Math.max(1, Number(locMatch[1])) : 1;
    const isIndustrial =
      q.includes('factory') || q.includes('plant') || q.includes('mine') || q.includes('steel') ||
      q.includes('cement') || q.includes('industrial') || q.includes('dust') || q.includes('worker') ||
      q.includes('labour') || q.includes('labor') || q.includes('contractor');
    const ratio = isIndustrial ? 45 : 65;
    const readersPerLoc = readerMatch
      ? Math.max(1, Math.ceil(Number(readerMatch[1]) / locations))
      : Math.max(1, Math.ceil(headcount / (locations * ratio)));
    const totalReaders = readerMatch ? Math.max(1, Number(readerMatch[1])) : locations * readersPerLoc;

    const readerModel = isIndustrial
      ? 'SAVIOR Rugged Industrial Series (MB/MX IP65) + 88xx/89xx Fingerprint & Smart Card'
      : 'SAVIOR FT2xx / FT3xx AI Dual-Lens Face Recognition + Smart Card';

    const softwareStack = [
      'Time Office (TOS)',
      'Access Control',
      isIndustrial || q.includes('clms') || q.includes('contractor') ? 'CLMS (Contract Labour)' : null,
      q.includes('payroll') || q.includes('salary') ? 'Payroll & Statutory' : null,
      q.includes('mobile') || q.includes('field') || q.includes('gps') ? 'Mobile HRMS (Geo-Fence)' : null,
      'Trusight BI Analytics',
    ]
      .filter(Boolean)
      .join(' + ');

    const scopeSummary = readerMatch
      ? `${totalReaders} terminal(s)/gate(s) across ${locations} site(s)`
      : `~${headcount} personnel across ${locations} site(s)`;

    return `${greetingPrefix}Executive Sizing & Architecture Recommendation (${scopeSummary}):\n• Recommended Terminals: ~${totalReaders} unit(s) (${readersPerLoc} per location; 100k–500k offline punch buffer each)\n• Suggested Hardware Tier: ${readerModel} (LAN / PoE / Zero-Trust mTLS)\n• Software Modules: ${softwareStack}\n• Commercial Options: Available in On-Premises Perpetual License or Annual Cloud SaaS with OEM Warranty & optional 4-Hour SLA AMC\n\nNext Step: Click "Request Formal GST Quote" below to forward this exact sizing to STJ Enterprise Sales, or let me know your preferred ERP integration (SAP/Oracle/Tally/Zoho).${basketNote}`;
  }

  function buildOfflineCopilotFallback(
    prompt: string,
    mode: string,
    basket: string[],
    activeQas: DbCopilotQa[],
    clientHour: number | null,
    hasGreetingPrefix: boolean,
    history: Array<{ sender: string; text: string }> = [],
    visitorName: string | null = null
  ): CopilotBuiltReply {
    const q = normalizeCopilotText(prompt);
    const greeting = getTimeOfDayGreeting(clientHour, q);
    const personalized = formatPersonalGreeting(greeting, visitorName);
    const greetingPrefix = hasGreetingPrefix ? `${personalized}\n\n` : '';
    const basketNote =
      basket.length > 0 ? `\n\nSelected Quote Basket (${basket.length}): ${basket.join(', ')}` : '';

    if (isPureGreetingOrSmallTalk(q)) {
      return {
        reply: buildGreetingWelcomeMessage(greeting, basketNote, visitorName),
        intentCategory: 'greeting',
        relatedQuestions: getContextualFollowUps('greeting', activeQas),
        recommendedActions: buildActionsForIntent('greeting'),
      };
    }

    const sizingReply = tryBuildHeadcountSizingReply(prompt, mode, greetingPrefix, basketNote);
    if (sizingReply) {
      return {
        reply: sizingReply,
        intentCategory: 'sales_sizing',
        relatedQuestions: getContextualFollowUps('sales_sizing', activeQas),
        recommendedActions: buildActionsForIntent('sales_sizing'),
      };
    }

    if (
      q.includes('thank') || q.includes('thanks') || q.includes('bye') || q === 'ok' || q === 'okay'
    ) {
      return {
        reply: `${greetingPrefix}You're welcome! STJ Electronics & SAVIOR Enterprise Support are available whenever you need assistance with commercial quotes, deployment architecture, or AMC SLA tickets.${basketNote}`,
        intentCategory: 'general',
        relatedQuestions: activeQas.slice(0, 4).map((item) => item.question),
        recommendedActions: buildActionsForIntent('general'),
      };
    }

    // Check recent assistant context for short conversational follow-ups
    const lastBotText = [...history]
      .reverse()
      .find((m) => m.sender === 'ai')
      ?.text.toLowerCase() ?? '';
    const isShortFollowUp = q.split(' ').length <= 6;

    // 1. Technical Support Diagnostics — Reader Offline / LAN / Sync Failures
    if (
      q.includes('offline') || q.includes('not syncing') || q.includes('sync fail') ||
      q.includes('not pinging') || q.includes('ping') || q.includes('communication error') ||
      q.includes('punch missing') || q.includes('missing punch') || q.includes('punch not coming')
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Technical Support — Reader Offline / Sync Recovery Checklist:\n1. Power & Physical Link: Confirm 12V DC / PoE adapter stability and verify solid Link/Activity LEDs on the RJ45 LAN port.\n2. IP & Firewall Check: Ping the terminal IP from your Time Office server and ensure HTTPS/mTLS port 443 and gateway routing are open.\n3. Push Service & Buffer Health: Confirm the SAVIOR Communication / Push Listener service is active (punches remain safely queued in 100k–500k non-volatile reader memory).\n4. Rapid Escalation: Note your device serial number and open a priority ticket in the AMC Support Portal or call +91 11 6564 6000 for our 4-hour SLA field engineer desk.${basketNote}`,
        intentCategory: 'support_troubleshoot',
        relatedQuestions: getContextualFollowUps('support_troubleshoot', activeQas),
        recommendedActions: buildActionsForIntent('support_troubleshoot'),
      };
    }

    // 2. Technical Support Diagnostics — Biometric Verification / Turnstile Relay / Firmware
    if (
      q.includes('not matching') || q.includes('recognition fail') || q.includes('face fail') ||
      q.includes('fingerprint fail') || q.includes('door not opening') || q.includes('turnstile not') ||
      q.includes('relay') || q.includes('firmware') || q.includes('slow recognition')
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Technical Support — Recognition & Gate Relay Diagnostics:\n• Face Terminals (FT2xx / FT3xx): Eliminate direct harsh backlight behind the user, clean both IR & optical lenses, and re-enroll at arm's length.\n• Fingerprint (88xx / 89xx): Clean the optical prism with a dry lint-free cloth and enroll 2–3 fingers per shop-floor user.\n• Gate / Turnstile Relay: Verify dry-contact relay duration (typically 1–3 seconds), user access-group validity, and CLMS quota status.\n• Remote AMC Help: Share the reader model and firmware build in the AMC Support Portal or call +91 11 6564 6000 for remote engineer diagnostics.${basketNote}`,
        intentCategory: 'support_troubleshoot',
        relatedQuestions: getContextualFollowUps('support_troubleshoot', activeQas),
        recommendedActions: buildActionsForIntent('support_troubleshoot'),
      };
    }

    // 3. Support / AMC SLA / Renewal / Engineer Dispatch
    if (
      q.includes('support') || q.includes('amc') || q.includes('repair') || q.includes('ticket') ||
      q.includes('not working') || q.includes('fault') || q.includes('engineer') ||
      q.includes('service') || q.includes('maintenance') || q.includes('sla') ||
      q.includes('complaint') || q.includes('troubleshoot') || mode === 'amc'
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Enterprise Support & Pan-India AMC Desk (50+ Engineering Hubs):\n• 4-Hour Enterprise SLA: Priority L2/L3 remote troubleshooting and on-site engineer dispatch across India.\n• AMC Coverage Options: Comprehensive AMC (includes spare PCBs, sensors, preventive maintenance & firmware upgrades) or Non-Comprehensive AMC.\n• Actionable Support Channels:\n  1. Open the "AMC Support Portal" below to log or track a device serial ticket.\n  2. Call Support Helpline directly: +91 11 6564 6000 / +91 11 4981 6000.\n  3. Or describe your exact symptom here (e.g., "FT2xx offline" or "sync delay") for immediate troubleshooting steps.${basketNote}`,
        intentCategory: 'amc_sla',
        relatedQuestions: getContextualFollowUps('amc_sla', activeQas),
        recommendedActions: buildActionsForIntent('amc_sla'),
      };
    }

    // 4. ERP / HRMS / API Integrations
    if (
      q.includes('sap') || q.includes('oracle') || q.includes('tally') || q.includes('zoho') ||
      q.includes('greythr') || q.includes('darwinbox') || q.includes('workday') ||
      q.includes('erp') || q.includes('api') || q.includes('webhook') || q.includes('integrat')
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Enterprise Integrations & REST API 3.0:\n• Pre-Built ERP & Payroll Bridges: SAP ECC / S4HANA, Oracle EBS / Fusion, Microsoft Dynamics, Tally, Zoho People, greytHR, and Darwinbox.\n• Transport Modes: Finance-Grade signed REST API 3.0 with FAPI trace IDs, outbound webhooks, encrypted SFTP/CSV schedules, or SQL/PostgreSQL staging sync.\n• Next Step: Request a technical architecture call via the CRM Form so our integration engineers can map your exact HR schema.${basketNote}`,
        intentCategory: 'integration_api',
        relatedQuestions: getContextualFollowUps('integration_api', activeQas),
        recommendedActions: buildActionsForIntent('integration_api'),
      };
    }

    // 4b. CCTV-Based Attendance Monitoring System
    if (
      q.includes('cctv') || q.includes('camera attendance') || q.includes('surveillance') ||
      q.includes('tv based') || q.includes('tv attendance')
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR CCTV-Based Attendance Monitoring System:\n• Passive AI Vision Recognition: Connects to your existing RTSP / ONVIF IP CCTV cameras to capture continuous multi-face IN/OUT punches at gates, corridors, and plant floors.\n• Anti-Tailgating & Zone Occupancy: Flags tailgating events and surfaces real-time floor occupancy inside Trusight BI.\n• Unified Sync: Streams verified camera punches straight into Time Office (TOS), CLMS, and Payroll under DPDP privacy controls.${basketNote}`,
        intentCategory: 'hardware_advisory',
        relatedQuestions: getContextualFollowUps('hardware_advisory', activeQas),
        recommendedActions: buildActionsForIntent('hardware_advisory'),
      };
    }

    // 4c. Mobile-Based & Tablet-Based Face Attendance System
    if (
      q.includes('tablet') || q.includes('kiosk') ||
      (q.includes('mobile') && (q.includes('face') || q.includes('attendance')))
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Mobile-Based & Tablet-Based Face Attendance System:\n• Mobile-Based Face Attendance (iOS & Android): Employee selfie AI anti-spoof liveness + cryptographic polygon GPS geo-fencing with mock-GPS rejection for field teams.\n• Tablet-Based Face Attendance (Kiosk Mode): Dedicated Android/Enterprise tablet 1:N rapid face terminal for lobbies, branches, school buses, and construction sites.\n• Zero Punch Loss: Encrypted offline storage with instant synchronization to Time Office & Payroll.${basketNote}`,
        intentCategory: 'hardware_advisory',
        relatedQuestions: getContextualFollowUps('hardware_advisory', activeQas),
        recommendedActions: buildActionsForIntent('hardware_advisory'),
      };
    }

    // 5. Hardware Model Selection & Comparison
    if (
      q.includes('compare') || q.includes('difference') || q.includes('which reader') ||
      q.includes('which model') || q.includes('face vs') || q.includes('ft1xxx') ||
      q.includes('ft2xx') || q.includes('ft3xx') || q.includes('8xxx') || q.includes('88xx') ||
      q.includes('89xx') || q.includes('7xxx') || q.includes('78xx') || q.includes('79xx') ||
      q.includes('ip65') || q.includes('turnstile') || q.includes('boom barrier') ||
      q.includes('lakh') || q.includes('lac') || q.includes('capacity') || mode === 'recommend'
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Hardware & Capacity Selection Guide:\n• FT-1xxx / FT2xx / FT3xx Face + Smart Card: Tiered capacities for 500 / 1,000 / 3,000 / 5,000 / 10,000 / 30,000 / 50,000 / up to 1,00,000 (1 Lakh) faces with 1,30,000 (1.3 Lakh) offline records.\n• 8xxx / 88xx / 89xx Fingerprint + Smart Card: Offered in 500 / 3,000 / 5,000 / 10,000 user capacity models with battery backup.\n• 7xxx / 78xx / 79xx Smart Card Series: High-speed 13.56 MHz Mifare/DESFire readers with 1,30,000 (1.3 Lakh) offline transaction capacity.\n• MB / MX Industrial IP65 Series: 500–10,000 users for harsh plants, mines & outdoor gates.\n• Vision & Mobile: Also available as CCTV-Based Attendance Monitoring & Mobile/Tablet-Based Face Attendance Systems.\n\nShare your headcount and site environment for an exact model & BOM recommendation.${basketNote}`,
        intentCategory: 'hardware_advisory',
        relatedQuestions: getContextualFollowUps('hardware_advisory', activeQas),
        recommendedActions: buildActionsForIntent('hardware_advisory'),
      };
    }

    // 6. Certifications & Compliance
    if (
      q.includes('bis') || q.includes('tec') || q.includes('stqc') || q.includes('uidai') ||
      q.includes('iso') || q.includes('crisil') || q.includes('make in india') ||
      q.includes('made in india') || q.includes('certif') || q.includes('statutory') || q.includes('clra')
    ) {
      return {
        reply: `${greetingPrefix}STJ Electronics (SAVIOR) Compliance & Certifications:\n• Telecom & Biometric Standards: BIS, TEC, STQC/UIDAI options, and DPIIT Class-1 Made in India indigenous engineering.\n• Enterprise Governance: ISO 9001 Quality Management, ISO 27001 InfoSec, and CRISIL SE1A financial rating.\n• Statutory Reporting: Native Factories Act, CLRA contractor compliance, Form B/C/D registers, and PF/ESIC/PT/LWF payroll exports.${basketNote}`,
        intentCategory: 'sales_commercial',
        relatedQuestions: getContextualFollowUps('sales_commercial', activeQas),
        recommendedActions: buildActionsForIntent('sales_commercial'),
      };
    }

    // 7. Purchase Sub-Intent: GST, Invoice, Proforma & Commercial Terms
    if (
      q.includes('gst') || q.includes('invoice') || q.includes('proforma') || q.includes('tax') ||
      q.includes('payment') || q.includes('neft') || q.includes('rtgs') || q.includes('billing') ||
      q.includes('credit') || q.includes('tds')
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Commercial Billing, GST & Payment Terms:\n• Tax Documentation: Official GST-compliant Tax Invoices & itemized Proforma Quotations with full HSN/SAC codes.\n• Settlement Modes: Corporate NEFT / RTGS / IMPS or approved institutional Purchase Order payment terms.\n• Vendor Package: PAN, GSTIN, MSME, ISO 9001/27001, and cancelled cheque package provided on request for rapid buyer onboarding.\n• Call +91 11 6564 6000 or click "Request Formal GST Quote" below to receive a formal Proforma Invoice.${basketNote}`,
        intentCategory: 'sales_commercial',
        relatedQuestions: getContextualFollowUps('sales_commercial', activeQas),
        recommendedActions: buildActionsForIntent('sales_commercial'),
      };
    }

    // 8. Purchase Sub-Intent: PO, Vendor Empanelment, Tender, BOM/BOQ
    if (
      q.includes('purchase order') || /\bpo\b/.test(q) || q.includes('vendor') || q.includes('empanel') ||
      q.includes('gem') || q.includes('tender') || q.includes('rfp') || q.includes('rfq') ||
      q.includes('boq') || q.includes('bom') || q.includes('procurement') || q.includes('oem')
    ) {
      return {
        reply: `${greetingPrefix}Corporate Procurement, POs & Enterprise Tender Desk:\n• Documentation Provided: Manufacturer Authorization Form (MAF), BIS/TEC/ISO certificates, CRISIL SE1A credentials, and itemized BOM/BOQ sheets.\n• PO Issuance: Address Purchase Orders to STJ Electronics Pvt. Ltd. (X-51, Okhla Industrial Area Phase-2, New Delhi - 110020).\n• Dedicated Bid & Procurement Support: +91 11 6564 6000 / +91 11 4981 6000.${basketNote}`,
        intentCategory: 'sales_commercial',
        relatedQuestions: getContextualFollowUps('sales_commercial', activeQas),
        recommendedActions: buildActionsForIntent('sales_commercial'),
      };
    }

    // 9. Delivery, Dispatch & Commissioning
    if (
      q.includes('delivery') || q.includes('dispatch') || q.includes('shipping') || q.includes('ship') ||
      q.includes('lead time') || q.includes('timeline') || q.includes('install') || q.includes('commission') ||
      (isShortFollowUp && q.includes('how long') && (lastBotText.includes('quote') || lastBotText.includes('hardware') || lastBotText.includes('sizing')))
    ) {
      return {
        reply: `${greetingPrefix}Standard Delivery & Pan-India Commissioning Schedule:\n• Dispatch SLA: Ready-stock SAVIOR biometric readers ship nationwide from New Delhi HQ and regional hubs upon PO confirmation.\n• On-Site / Remote Setup: STJ implementation engineers across 50+ hubs handle turnstile relay wiring, LAN/PoE setup, Time Office / CLMS provisioning, and HR admin training.\n• Share your city and device quantity in the CRM Form for an exact delivery date commitment.${basketNote}`,
        intentCategory: 'sales_commercial',
        relatedQuestions: getContextualFollowUps('sales_commercial', activeQas),
        recommendedActions: buildActionsForIntent('sales_commercial'),
      };
    }

    // 10. Warranty & Replacement
    if (
      q.includes('warranty') || q.includes('guarantee') || q.includes('replace') || q.includes('renewal') ||
      q.includes('renew')
    ) {
      return {
        reply: `${greetingPrefix}OEM Warranty & Multi-Year Protection Plans:\n• New Hardware Warranty: Direct STJ Electronics OEM warranty included with every reader, expandable into 3-year or 5-year Comprehensive AMC.\n• Service Continuity: Supported by 50+ engineering hubs nationwide with optional hot-standby unit coverage for high-security gates.${basketNote}`,
        intentCategory: 'amc_sla',
        relatedQuestions: getContextualFollowUps('amc_sla', activeQas),
        recommendedActions: buildActionsForIntent('amc_sla'),
      };
    }

    // 11. Live Demo & POC
    if (q.includes('demo') || q.includes('trial') || q.includes('poc') || q.includes('showcase')) {
      return {
        reply: `${greetingPrefix}Live Product Demo & Enterprise POC Walkthrough:\n• Session Coverage: Live hardware demonstration (FT2xx/FT3xx, turnstile interlocking), Time Office, CLMS, Payroll, Mobile HRMS geo-fencing, and Trusight BI.\n• Tailored to Your Stakeholders: Separate technical security deep-dive for IT/InfoSec and statutory workflow walkthrough for HR.\n• Click "Schedule Live Architecture Demo" below or call +91 11 6564 6000 / +91 11 4981 6000.${basketNote}`,
        intentCategory: 'sales_demo',
        relatedQuestions: getContextualFollowUps('hardware_advisory', activeQas),
        recommendedActions: buildActionsForIntent('sales_demo'),
      };
    }

    // 12. General Sales, Pricing, Licensing & Contextual Pricing Follow-up
    if (
      q.includes('new sales') || q.includes('sales') || q.includes('price') || q.includes('cost') ||
      q.includes('rate') || q.includes('budget') || q.includes('quote') || q.includes('quotation') ||
      q.includes('buy') || q.includes('purchase') || q.includes('order') || q.includes('procure') ||
      q.includes('discount') || q.includes('bulk') || q.includes('license') || q.includes('licence') ||
      q.includes('subscription') || q.includes('perpetual') || q.includes('cloud') || q.includes('on prem') ||
      mode === 'demo' ||
      (isShortFollowUp && (q.includes('how much') || q.includes('pricing')) && lastBotText.length > 0)
    ) {
      return {
        reply: `${greetingPrefix}SAVIOR Commercial Models & Enterprise Sales Advisory:\n• Hardware + Software Bundles: Flexible procurement as On-Premises Perpetual Licenses (SQL Server/Oracle/PostgreSQL) or Annual Cloud SaaS subscriptions.\n• Instant Custom Estimate: Tell me your total headcount and number of offices/gates (for example: "300 workers across 2 factories") for immediate reader & module sizing.\n• Direct Commercial Desk: Click "Request Formal GST Quote" below or call +91 11 6564 6000 / +91 11 4981 6000 (Mon–Sat, 9:30 AM – 6:30 PM IST).${basketNote}`,
        intentCategory: 'sales_commercial',
        relatedQuestions: getContextualFollowUps('sales_commercial', activeQas),
        recommendedActions: buildActionsForIntent('sales_commercial'),
      };
    }

    if (q.includes('career') || q.includes('job') || q.includes('vacancy') || q.includes('opening') || q.includes('hiring')) {
      return {
        reply: `${greetingPrefix}STJ Electronics Careers & Open Roles:\n• We recruit across Embedded Firmware & Security, Enterprise Sales Engineering, and Pan-India Field Implementation.\n• Visit the "Careers" page in the top navigation to browse open positions and apply online.${basketNote}`,
        intentCategory: 'general',
        relatedQuestions: activeQas.slice(0, 4).map((item) => item.question),
        recommendedActions: [{ id: 'act-careers', label: 'View Open Roles', kind: 'route', target: '/careers' }],
      };
    }

    if (q.includes('contact') || q.includes('phone') || q.includes('number') || q.includes('address') || q.includes('office') || q.includes('location')) {
      return {
        reply: `${greetingPrefix}STJ Electronics Pvt. Ltd. (SAVIOR) Contact Directory:\n• Corporate HQ: X-51, Okhla Industrial Area Phase-2, New Delhi - 110020, India\n• Direct Enterprise Desk: +91 11 6564 6000 / +91 11 4981 6000\n• Service Coverage: Direct engineering hubs across 50+ cities pan-India.${basketNote}`,
        intentCategory: 'general',
        relatedQuestions: activeQas.slice(0, 4).map((item) => item.question),
        recommendedActions: [
          { id: 'act-contact', label: 'Open Contact Directory', kind: 'route', target: '/contact' },
          { id: 'act-desk-c', label: 'Support & Sales Hubs', kind: 'route', target: '/support-sales-desk' },
        ],
      };
    }

    const suggestionBlock = activeQas.length
      ? `\n\nQuick Topics You Can Ask:\n${activeQas.slice(0, 4).map((s) => `• ${s.question}`).join('\n')}`
      : '';

    return {
      reply: `${greetingPrefix}Thank you for contacting STJ Electronics (SAVIOR). So I can route you accurately, are you looking for:\n• Commercial Proposal & Sizing (share employee count & sites)\n• Product / ERP Integration Details (Face, Fingerprint, Time Office, CLMS, SAP/API)\n• Technical Support / AMC Assistance (reader troubleshooting or 4-hr SLA ticket)${suggestionBlock}\n\nYou can also send your question directly to our Sales & Engineering desk below or call +91 11 6564 6000.${basketNote}`,
      intentCategory: 'general',
      relatedQuestions: activeQas.slice(0, 4).map((item) => item.question),
      recommendedActions: buildActionsForIntent('general'),
    };
  }

  router.post('/ai-copilot', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      prompt?: unknown;
      mode?: unknown;
      basket?: unknown;
      clientHour?: unknown;
      history?: unknown;
    };
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1000) : '';
    const mode = typeof body.mode === 'string' ? body.mode.trim() : 'all-in-one';
    const basket = Array.isArray(body.basket)
      ? body.basket.filter((item): item is string => typeof item === 'string').slice(0, 20)
      : [];
    const clientHour =
      typeof body.clientHour === 'number' && Number.isFinite(body.clientHour)
        ? Math.floor(body.clientHour)
        : null;
    const history = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is { sender: string; text: string } =>
              Boolean(h && typeof h === 'object' && typeof (h as { sender?: unknown }).sender === 'string' && typeof (h as { text?: unknown }).text === 'string')
          )
          .slice(-8)
      : [];

    if (!prompt) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Prompt text is required.');
      return;
    }

    const normalizedFull = normalizeCopilotText(prompt);
    const { hasGreeting, visitorName, remainder } = extractGreetingAndRemainder(prompt);
    const activeQas = listCopilotQas(true);
    const greeting = getTimeOfDayGreeting(clientHour, normalizedFull);
    const personalizedGreeting = formatPersonalGreeting(greeting, visitorName);
    const basketNote =
      basket.length > 0 ? `\n\nSelected Quote Basket (${basket.length}): ${basket.join(', ')}` : '';

    // 1. Pure greeting or self-intro ("hi iam ashu", "Good morning", "Hello", "How can you help")
    if (hasGreeting && isPureGreetingOrSmallTalk(normalizeCopilotText(remainder))) {
      fapiJson(res, 200, {
        ok: true,
        reply: buildGreetingWelcomeMessage(greeting, basketNote, visitorName),
        source: 'greeting',
        intentCategory: 'greeting',
        relatedQuestions: activeQas.slice(0, 4).map((q) => q.question),
        recommendedActions: buildActionsForIntent('greeting'),
      });
      return;
    }

    // 2. Priority Sizing Calculator for concrete Sales headcount/site enquiries (skipped for support/AMC diagnostics)
    const searchQuery = remainder || prompt;
    const ranked = rankCopilotQas(searchQuery, mode, activeQas);
    const best = ranked[0];

    const sizingMatch =
      !best || best.score < 110
        ? tryBuildHeadcountSizingReply(
            searchQuery,
            mode,
            hasGreeting ? `${personalizedGreeting}\n\n` : '',
            basketNote
          )
        : null;
    if (sizingMatch) {
      fapiJson(res, 200, {
        ok: true,
        reply: sizingMatch,
        source: 'auto_sizing',
        intentCategory: 'sales_sizing',
        relatedQuestions: getContextualFollowUps('sales_sizing', activeQas),
        recommendedActions: buildActionsForIntent('sales_sizing'),
      });
      return;
    }

    // 3. Admin Knowledge Base Q&A Match
    if (best && best.score >= 18) {
      const intentCategory = inferIntentFromQa(best.qa);
      const related = ranked
        .slice(1, 4)
        .filter((r) => r.score >= 12)
        .map((r) => r.qa.question);
      const contextualRelated = related.length > 0 ? related : getContextualFollowUps(intentCategory, activeQas);
      const greetingLead = hasGreeting ? `${personalizedGreeting}\n\n` : '';
      const basketFooter =
        basket.length > 0 ? `\n\nQuote Basket Context: ${basket.join(', ')}` : '';

      fapiJson(res, 200, {
        ok: true,
        reply: `${greetingLead}${best.qa.answer}${basketFooter}`,
        source: 'admin_kb',
        intentCategory,
        matchedQaId: best.qa.id,
        matchedQuestion: best.qa.question,
        relatedQuestions: contextualRelated.slice(0, 3),
        recommendedActions: buildActionsForIntent(intentCategory),
      });
      return;
    }

    // 4. Optional Gemini synthesis when GEMINI_API_KEY is configured
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      const kbContext = activeQas
        .slice(0, 25)
        .map((qa, idx) => `Q${idx + 1}: ${qa.question}\nA${idx + 1}: ${qa.answer}`)
        .join('\n\n');
      const recentTurns = history
        .slice(-4)
        .map((h) => `${h.sender === 'user' ? 'Customer' : 'Advisor'}: ${h.text.slice(0, 250)}`)
        .join('\n');
      const contextualPrompt = [
        `Active Copilot Mode: ${mode}`,
        basket.length > 0 ? `User Quote Basket Items: ${basket.join(', ')}` : '',
        recentTurns ? `Recent Conversation:\n${recentTurns}` : '',
        kbContext ? `Admin Knowledge Base Reference:\n${kbContext}` : '',
        `User Query: ${prompt}\nRespond concisely like a senior STJ Electronics / SAVIOR Sales & Support Advisor with bullet points and a clear next step.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: contextualPrompt,
          config: {
            systemInstruction: SAVIOR_SYSTEM_INSTRUCTION,
          },
        });

        const reply = response.text?.trim();
        if (reply) {
          const inferredIntent = isSupportOrDiagnosticIntent(normalizeCopilotText(searchQuery), mode)
            ? 'support_troubleshoot'
            : mode === 'recommend'
              ? 'hardware_advisory'
              : 'sales_commercial';
          fapiJson(res, 200, {
            ok: true,
            reply,
            source: 'gemini',
            intentCategory: inferredIntent,
            relatedQuestions: getContextualFollowUps(inferredIntent, activeQas),
            recommendedActions: buildActionsForIntent(inferredIntent),
          });
          return;
        }
      } catch {
        // Fall through cleanly to offline key-free enterprise engine
      }
    }

    // 5. Key-Free Enterprise Sales & Support Fallback Engine
    const fallback = buildOfflineCopilotFallback(
      searchQuery,
      mode,
      basket,
      activeQas,
      clientHour,
      hasGreeting,
      history,
      visitorName
    );
    fapiJson(res, 200, {
      ok: true,
      reply: fallback.reply,
      source: 'local_fallback',
      intentCategory: fallback.intentCategory,
      relatedQuestions: fallback.relatedQuestions,
      recommendedActions: fallback.recommendedActions,
    });
  });

  /* ======================================================================
   * Enterprise CRM Submissions & Ledger (UUID Reference IDs)
   * ==================================================================== */

  router.post('/submissions', async (req: Request, res: Response) => {
    const payload = (req.body ?? {}) as Record<string, unknown>;
    const type =
      typeof payload.type === 'string' && payload.type.trim()
        ? payload.type.trim().slice(0, 64)
        : 'crm_enquiry';

    const referenceId = crypto.randomUUID();
    const record: DbSubmissionRecord = {
      referenceId,
      type,
      createdAt: new Date().toISOString(),
      payload,
    };

    insertSubmission(record);

    fapiJson(res, 201, {
      ok: true,
      id: referenceId,
      referenceId,
      type: record.type,
      createdAt: record.createdAt,
    });
  });

  router.get('/submissions', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in required to view enquiry submissions.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_ADMIN',
        'Admin or TenantAdmin access required to view enterprise submissions.'
      );
      return;
    }
    const submissions = listSubmissions(200);
    fapiJson(res, 200, {
      ok: true,
      count: submissions.length,
      submissions,
    });
  });

  /* ======================================================================
   * Employee Zone Rotational Media Showcase
   * ==================================================================== */

  router.get('/employee-zone', (_req: Request, res: Response) => {
    const items = listEmployeeMedia(100);
    fapiJson(res, 200, {
      ok: true,
      count: items.length,
      items,
    });
  });

  router.post('/employee-zone', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(
        res,
        401,
        'AUTH_REQUIRED',
        'Staff JWT sign-in required before uploading photos, videos, or other media.'
      );
      return;
    }
    if (!isInternalStaff(session)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_STAFF_ONLY',
        'Only STJ Staff accounts (TenantAdmin, Admin, or Staff Viewer) can upload Employee Zone media.'
      );
      return;
    }

    const idem = checkIdempotency(req, session.id);
    if (idem?.cached) {
      fapiJson(res, idem.cached.statusCode, idem.cached.body);
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';

    if (!title) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Media title is required.');
      return;
    }

    const rawMediaType = typeof body.mediaType === 'string' ? body.mediaType.trim() : 'other';
    const mediaType: 'photo' | 'video' | 'other' =
      rawMediaType === 'photo' || rawMediaType === 'video' ? rawMediaType : 'other';

    const safeMediaUrl = sanitizeMediaDataUrl(body.mediaUrl);
    const item: DbEmployeeMedia = {
      id: crypto.randomUUID(),
      userId: session.id,
      title,
      uploaderName: session.fullName,
      department:
        typeof body.department === 'string' && body.department.trim()
          ? body.department.trim().slice(0, 120)
          : session.department,
      mediaType,
      fileName:
        typeof body.fileName === 'string' && body.fileName.trim()
          ? body.fileName.trim().slice(0, 180)
          : 'uploaded-media',
      mimeType:
        typeof body.mimeType === 'string' && body.mimeType.trim()
          ? body.mimeType.trim().slice(0, 120)
          : 'application/octet-stream',
      fileSizeBytes:
        typeof body.fileSizeBytes === 'number' && Number.isFinite(body.fileSizeBytes)
          ? Math.max(0, Math.floor(body.fileSizeBytes))
          : 0,
      caption:
        typeof body.caption === 'string' && body.caption.trim()
          ? body.caption.trim().slice(0, 800)
          : 'Shared via SAVIOR Employee Zone portal.',
      mediaUrl: safeMediaUrl,
      createdAt: new Date().toISOString(),
    };

    insertEmployeeMedia(item);
    const responseBody = { ok: true, item };
    if (idem) {
      saveIdempotentResponse(idem.key, req.method, req.path, session.id, 201, responseBody);
    }
    fapiJson(res, 201, responseBody);
  });

  router.delete('/employee-zone/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Staff JWT authentication required.');
      return;
    }

    const { id } = req.params;
    const existing = findEmployeeMediaById(id);
    if (!existing) {
      fapiError(res, 404, 'MEDIA_NOT_FOUND', 'Media item not found.');
      return;
    }

    if (existing.userId !== session.id && !isAdminOrTenantAdmin(session.role)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_OWNER_OR_ADMIN',
        'Only the uploader, Admin, or TenantAdmin can remove this media item.'
      );
      return;
    }

    deleteEmployeeMediaById(id);
    fapiJson(res, 200, { ok: true, id });
  });

  /* ======================================================================
   * Recruitment Vacancies (Live Sync to Careers Page)
   * ==================================================================== */

  router.get('/vacancies', async (req: Request, res: Response) => {
    const wantsAll = req.query.scope === 'all';
    const session = wantsAll ? getAuthenticatedSession(req) : null;
    const includeClosed = Boolean(wantsAll && session && isInternalStaff(session));
    const vacancies = listVacancies(includeClosed, 100);
    fapiJson(res, 200, {
      ok: true,
      count: vacancies.length,
      vacancies,
    });
  });

  router.post('/vacancies', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Staff JWT sign-in required to post vacancies.');
      return;
    }
    if (!isInternalStaff(session)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_STAFF_ONLY',
        'Only internal STJ staff accounts can post recruitment vacancies.'
      );
      return;
    }

    const idem = checkIdempotency(req, session.id);
    if (idem?.cached) {
      fapiJson(res, idem.cached.statusCode, idem.cached.body);
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : '';

    if (!title || !description) {
      fapiError(
        res,
        400,
        'VALIDATION_ERROR',
        'Vacancy role title and job description are required.'
      );
      return;
    }

    const department =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim().slice(0, 80).toUpperCase()
        : session.department.toUpperCase();
    const locations =
      typeof body.locations === 'string' && body.locations.trim()
        ? body.locations.trim().slice(0, 160)
        : 'New Delhi (Okhla Phase-2 HQ)';
    const employmentType =
      typeof body.employmentType === 'string' && body.employmentType.trim()
        ? body.employmentType.trim().slice(0, 40)
        : 'Full-Time';
    const experience =
      typeof body.experience === 'string' && body.experience.trim()
        ? body.experience.trim().slice(0, 60)
        : '2–5 Years';

    const vacancy: DbVacancy = {
      id: crypto.randomUUID(),
      userId: session.id,
      postedBy: session.fullName,
      title,
      department,
      locations,
      employmentType,
      experience,
      description,
      status: 'open',
      createdAt: new Date().toISOString(),
      closedAt: null,
    };

    insertVacancy(vacancy);
    const responseBody = { ok: true, vacancy };
    if (idem) {
      saveIdempotentResponse(idem.key, req.method, req.path, session.id, 201, responseBody);
    }
    fapiJson(res, 201, responseBody);
  });

  router.patch('/vacancies/:id/status', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Staff JWT sign-in required to update vacancy status.');
      return;
    }
    if (!isInternalStaff(session)) {
      fapiError(res, 403, 'FORBIDDEN_STAFF_ONLY', 'Staff access required to modify vacancies.');
      return;
    }

    const { id } = req.params;
    const existing = findVacancyById(id);
    if (!existing) {
      fapiError(res, 404, 'VACANCY_NOT_FOUND', 'Recruitment vacancy not found.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const nextStatus = body.status === 'closed' ? 'closed' : body.status === 'open' ? 'open' : null;
    if (!nextStatus) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Status must be "open" or "closed".');
      return;
    }

    const updated = updateVacancyStatus(id, nextStatus);
    fapiJson(res, 200, { ok: true, vacancy: updated });
  });

  router.delete('/vacancies/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Staff JWT sign-in required.');
      return;
    }

    const { id } = req.params;
    const existing = findVacancyById(id);
    if (!existing) {
      fapiError(res, 404, 'VACANCY_NOT_FOUND', 'Recruitment vacancy not found.');
      return;
    }

    if (existing.userId !== session.id && !isAdminOrTenantAdmin(session.role)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_OWNER_OR_ADMIN',
        'Only the vacancy creator, Admin, or TenantAdmin can delete this posting.'
      );
      return;
    }

    deleteVacancyById(id);
    fapiJson(res, 200, { ok: true, id });
  });

  /* ======================================================================
   * Recruitment Candidate Workflow: Apply -> HR Confirm -> Credentials ->
   * Educational Documents Upload -> Interview Calendar -> Employee Display
   * ==================================================================== */

  router.post('/recruitment/apply', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const preferredCity =
      typeof body.preferredCity === 'string' && body.preferredCity.trim()
        ? body.preferredCity.trim().slice(0, 80)
        : 'New Delhi (Okhla HQ)';
    const roleTitle =
      typeof body.roleTitle === 'string' && body.roleTitle.trim()
        ? body.roleTitle.trim().slice(0, 140)
        : 'General Talent Pool';
    const vacancyId =
      typeof body.vacancyId === 'string' && body.vacancyId.trim()
        ? body.vacancyId.trim().slice(0, 80)
        : null;
    const summary = typeof body.summary === 'string' ? body.summary.trim().slice(0, 1500) : '';
    const resumeFileName =
      typeof body.resumeFileName === 'string' ? body.resumeFileName.trim().slice(0, 180) : '';
    const resumeMimeType =
      typeof body.resumeMimeType === 'string' ? body.resumeMimeType.trim().slice(0, 120) : '';
    const safeResumeUrl = sanitizeMediaDataUrl(body.resumeDataUrl);

    if (!fullName || !email || !email.includes('@') || !phone || !summary) {
      fapiError(
        res,
        400,
        'VALIDATION_ERROR',
        'Full name, valid email ID, phone number, and experience summary are required.'
      );
      return;
    }

    const appId = crypto.randomUUID();
    const now = new Date().toISOString();
    const record: DbCandidateApplication = {
      id: appId,
      vacancyId,
      roleTitle,
      fullName,
      email,
      phone,
      preferredCity,
      summary,
      resumeFileName,
      resumeMimeType,
      resumeDataUrl: safeResumeUrl,
      profileType: 'recruitment',
      status: 'pending_hr',
      candidateUserId: null,
      candidateUsername: '',
      confirmedBy: '',
      hrNotes: '',
      createdAt: now,
      confirmedAt: null,
    };

    insertCandidateApplication(record);
    insertSubmission({
      referenceId: appId,
      type: 'career_application',
      createdAt: now,
      payload: {
        name: fullName,
        email,
        phone,
        city: preferredCity,
        role: roleTitle,
        profileType: 'recruitment',
        hasResumeFile: Boolean(safeResumeUrl),
      },
    });

    fapiJson(res, 201, {
      ok: true,
      id: appId,
      profileType: 'recruitment',
      application: record,
    });
  });

  router.get('/recruitment/applications', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }

    if (isAdminOrTenantAdmin(session.role) || isInternalStaff(session)) {
      const applications = listCandidateApplications(150);
      fapiJson(res, 200, { ok: true, count: applications.length, applications });
      return;
    }

    if (session.profileType === 'recruitment') {
      const applications = listCandidateApplicationsByUserId(session.id);
      fapiJson(res, 200, { ok: true, count: applications.length, applications });
      return;
    }

    fapiError(res, 403, 'FORBIDDEN', 'Not permitted to access recruitment applications.');
  });

  router.post('/recruitment/applications/:id/confirm-interview', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_HR_ADMIN',
        'Only HR Admin or TenantAdmin can confirm a candidate for interview and dispatch login credentials.'
      );
      return;
    }

    const { id } = req.params;
    const application = findCandidateApplicationById(id);
    if (!application) {
      fapiError(res, 404, 'APPLICATION_NOT_FOUND', 'Candidate application not found.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const hrNotes = typeof body.hrNotes === 'string' ? body.hrNotes.trim().slice(0, 600) : '';

    const temporaryPassword = generateTemporaryPassword();
    let candidateUser: DbUser | null = findUserByIdentifier(application.email) ?? null;
    let candidateUsername = candidateUser?.username || '';

    if (!candidateUser) {
      candidateUsername = generateUniqueUsername('cand', application.fullName);
      candidateUser = createUser({
        username: candidateUsername,
        email: application.email,
        fullName: application.fullName,
        department: `Recruitment · ${application.roleTitle}`,
        role: 'viewer',
        profileType: 'recruitment',
        password: temporaryPassword,
      });
    } else {
      const reset = resetUserPasswordAndProfile({
        userId: candidateUser.id,
        password: temporaryPassword,
        role: candidateUser.role === 'visitor' ? 'viewer' : candidateUser.role,
        profileType: 'recruitment',
      });
      if (reset) candidateUser = reset;
      candidateUsername = candidateUser.username;
    }

    const updatedApp = confirmCandidateApplicationInterview({
      applicationId: id,
      candidateUserId: candidateUser.id,
      candidateUsername,
      confirmedBy: session.fullName,
      hrNotes:
        hrNotes ||
        'Shortlisted by STJ HR Desk. Please upload your educational certificates and choose your interview calendar slot.',
    });

    const portalPath = `/recruitment-portal?username=${encodeURIComponent(candidateUsername)}&applicationId=${encodeURIComponent(id)}`;
    const dispatch: DbEmailDispatch = {
      id: crypto.randomUUID(),
      category: 'recruitment_interview',
      relatedId: id,
      recipientEmail: application.email,
      recipientName: application.fullName,
      usernameIssued: candidateUsername,
      portalPath,
      subject: `STJ Electronics (SAVIOR) Interview Confirmed — ${application.roleTitle}`,
      bodyPreview: `Dear ${application.fullName}, your resume for ${application.roleTitle} is confirmed for interview. Sign in at ${portalPath} with username "${candidateUsername}" (or email ${application.email}) and your issued temporary password to upload all educational documents and book your interview calendar slot.`,
      sentBy: session.fullName,
      createdAt: new Date().toISOString(),
    };
    insertEmailDispatch(dispatch);

    fapiJson(res, 200, {
      ok: true,
      application: updatedApp,
      emailDispatch: dispatch,
      issuedCredentials: {
        email: application.email,
        username: candidateUsername,
        temporaryPassword,
        profileType: 'recruitment',
        role: candidateUser.role,
        portalPath,
      },
    });
  });

  router.get('/recruitment/my-portal', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in with your candidate credentials first.');
      return;
    }

    const applications = isAdminOrTenantAdmin(session.role)
      ? listCandidateApplications(50)
      : listCandidateApplicationsByUserId(session.id);
    const documents = isAdminOrTenantAdmin(session.role)
      ? applications.flatMap((a) => listCandidateDocumentsByApplication(a.id))
      : listCandidateDocumentsByUser(session.id);
    const schedules = isAdminOrTenantAdmin(session.role)
      ? listInterviewSchedules(100)
      : listInterviewSchedulesByUserId(session.id);

    fapiJson(res, 200, {
      ok: true,
      profileType: session.profileType,
      applications,
      documents,
      schedules,
    });
  });

  router.post('/recruitment/documents', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 180) : '';
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.trim()
        ? body.mimeType.trim().slice(0, 120)
        : 'application/pdf';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '';
    const fileSizeBytes =
      typeof body.fileSizeBytes === 'number' && Number.isFinite(body.fileSizeBytes)
        ? Math.max(0, Math.floor(body.fileSizeBytes))
        : 0;
    const rawCat = body.docCategory;
    const docCategory: CandidateDocCategory =
      rawCat === 'education_certificate' ||
      rawCat === 'marksheet' ||
      rawCat === 'resume_cv' ||
      rawCat === 'id_proof' ||
      rawCat === 'experience_letter'
        ? rawCat
        : 'other';

    const application = findCandidateApplicationById(applicationId);
    if (!application) {
      fapiError(res, 404, 'APPLICATION_NOT_FOUND', 'Candidate application not found.');
      return;
    }

    if (
      application.candidateUserId !== session.id &&
      !isAdminOrTenantAdmin(session.role)
    ) {
      fapiError(
        res,
        403,
        'FORBIDDEN_OWNER',
        'You can only upload documents to your own confirmed recruitment application.'
      );
      return;
    }

    const safeFileUrl = sanitizeMediaDataUrl(body.fileDataUrl);
    if (!title || !fileName || !safeFileUrl) {
      fapiError(
        res,
        400,
        'VALIDATION_ERROR',
        'Document title and a supported PDF, image, or Office document file are required.'
      );
      return;
    }

    const docRecord: DbCandidateDocument = {
      id: crypto.randomUUID(),
      applicationId,
      userId: application.candidateUserId || session.id,
      docCategory,
      title,
      fileName,
      mimeType,
      fileSizeBytes,
      fileDataUrl: safeFileUrl,
      notes,
      uploadedAt: new Date().toISOString(),
    };

    insertCandidateDocument(docRecord);
    fapiJson(res, 201, { ok: true, document: docRecord });
  });

  router.delete('/recruitment/documents/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }

    const { id } = req.params;
    const existing = findCandidateDocumentById(id);
    if (!existing) {
      fapiError(res, 404, 'DOCUMENT_NOT_FOUND', 'Candidate document not found.');
      return;
    }

    if (existing.userId !== session.id && !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, 403, 'FORBIDDEN_OWNER', 'Only the candidate or Admin can remove this document.');
      return;
    }

    deleteCandidateDocumentById(id);
    fapiJson(res, 200, { ok: true, id });
  });

  router.get('/recruitment/documents/by-application/:appId', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }

    const { appId } = req.params;
    const appRecord = findCandidateApplicationById(appId);
    if (!appRecord) {
      fapiError(res, 404, 'APPLICATION_NOT_FOUND', 'Application not found.');
      return;
    }

    if (!isInternalStaff(session) && appRecord.candidateUserId !== session.id) {
      fapiError(res, 403, 'FORBIDDEN', 'Not permitted to inspect documents for this application.');
      return;
    }

    const documents = listCandidateDocumentsByApplication(appId);
    fapiJson(res, 200, {
      ok: true,
      application: appRecord,
      count: documents.length,
      documents,
    });
  });

  router.post('/recruitment/calendar', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const applicationId = typeof body.applicationId === 'string' ? body.applicationId.trim() : '';
    const interviewDate = typeof body.interviewDate === 'string' ? body.interviewDate.trim() : '';
    const interviewTime = typeof body.interviewTime === 'string' ? body.interviewTime.trim() : '';
    const rawMode = body.interviewMode;
    const interviewMode: DbInterviewSchedule['interviewMode'] =
      rawMode === 'Video Call' || rawMode === 'Regional Hub'
        ? rawMode
        : 'In-Person (Okhla HQ)';
    const panelNotes =
      typeof body.panelNotes === 'string' ? body.panelNotes.trim().slice(0, 600) : '';

    const application = findCandidateApplicationById(applicationId);
    if (!application) {
      fapiError(res, 404, 'APPLICATION_NOT_FOUND', 'Confirmed candidate application not found.');
      return;
    }

    if (
      application.candidateUserId !== session.id &&
      !isAdminOrTenantAdmin(session.role)
    ) {
      fapiError(
        res,
        403,
        'FORBIDDEN_OWNER',
        'Only the confirmed candidate or HR Admin can schedule this interview slot.'
      );
      return;
    }

    if (!interviewDate || !interviewTime) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Interview date and time slot are required.');
      return;
    }

    const now = new Date().toISOString();
    const saved = upsertInterviewSchedule({
      id: crypto.randomUUID(),
      applicationId,
      userId: application.candidateUserId || session.id,
      candidateName: application.fullName,
      candidateEmail: application.email,
      roleTitle: application.roleTitle,
      interviewDate,
      interviewTime,
      interviewMode,
      panelNotes,
      status: 'scheduled',
      createdAt: now,
      updatedAt: now,
    });

    fapiJson(res, 201, { ok: true, schedule: saved });
  });

  router.get('/recruitment/calendar', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }

    if (isInternalStaff(session)) {
      const schedules = listInterviewSchedules(200).map((slot) => ({
        ...slot,
        documentCount: listCandidateDocumentsByApplication(slot.applicationId).length,
      }));
      fapiJson(res, 200, { ok: true, count: schedules.length, schedules });
      return;
    }

    if (session.profileType === 'recruitment') {
      const schedules = listInterviewSchedulesByUserId(session.id).map((slot) => ({
        ...slot,
        documentCount: listCandidateDocumentsByApplication(slot.applicationId).length,
      }));
      fapiJson(res, 200, { ok: true, count: schedules.length, schedules });
      return;
    }

    fapiError(res, 403, 'FORBIDDEN', 'Visitor accounts cannot access internal interview calendars.');
  });

  /* ======================================================================
   * Visitor Pass Workflow: Request -> Admin Approve -> Emailed Link & Creds
   * -> Visitor Login & Submit Photo + Visit Details + Hours -> Confirmed Pass
   * ==================================================================== */

  router.post('/visitors/requests', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 120) : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : '';
    const organization =
      typeof body.organization === 'string' ? body.organization.trim().slice(0, 140) : '';
    const purposeOfVisit =
      typeof body.purposeOfVisit === 'string' ? body.purposeOfVisit.trim().slice(0, 300) : '';
    const departmentToVisit =
      typeof body.departmentToVisit === 'string'
        ? body.departmentToVisit.trim().slice(0, 120)
        : '';
    const preferredDate =
      typeof body.preferredDate === 'string' ? body.preferredDate.trim().slice(0, 40) : '';
    const requestedTime =
      typeof body.requestedTime === 'string' && body.requestedTime.trim()
        ? body.requestedTime.trim().slice(0, 40)
        : '10:00';
    const visitHours =
      typeof body.visitHours === 'string' && body.visitHours.trim()
        ? body.visitHours.trim().slice(0, 40)
        : '2 Hours';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

    if (!fullName || !email || !email.includes('@') || !phone || !purposeOfVisit || !departmentToVisit || !preferredDate) {
      fapiError(
        res,
        400,
        'VALIDATION_ERROR',
        'Full name, email ID, contact number, purpose of visit, department to visit, and preferred date are required.'
      );
      return;
    }

    const passId = crypto.randomUUID();
    const now = new Date().toISOString();
    const passRecord: DbVisitorPass = {
      id: passId,
      visitorUserId: null,
      visitorUsername: '',
      fullName,
      email,
      phone,
      organization,
      purposeOfVisit,
      departmentToVisit,
      preferredDate,
      requestedTime,
      visitHours,
      photoDataUrl: '',
      notes,
      status: 'pending_approval',
      approvedBy: '',
      requestedAt: now,
      approvedAt: null,
      confirmedAt: null,
    };

    insertVisitorPass(passRecord);
    insertSubmission({
      referenceId: passId,
      type: 'visitor_pass_request',
      createdAt: now,
      payload: {
        fullName,
        email,
        phone,
        organization,
        purposeOfVisit,
        departmentToVisit,
        preferredDate,
        requestedTime,
        visitHours,
      },
    });

    fapiJson(res, 201, {
      ok: true,
      id: passId,
      passRequest: passRecord,
    });
  });

  router.get('/visitors/requests', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }

    if (isInternalStaff(session)) {
      const passes = listVisitorPasses(150);
      fapiJson(res, 200, { ok: true, count: passes.length, passes });
      return;
    }

    if (session.role === 'visitor' || session.profileType === 'visitor') {
      const passes = listVisitorPassesByUserId(session.id);
      fapiJson(res, 200, { ok: true, count: passes.length, passes });
      return;
    }

    fapiError(res, 403, 'FORBIDDEN', 'Not permitted to access visitor pass records.');
  });

  router.post('/visitors/requests/:id/approve', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_ADMIN',
        'Only Admin or TenantAdmin can approve visitor pass requests and issue gate credentials.'
      );
      return;
    }

    const { id } = req.params;
    const passReq = findVisitorPassById(id);
    if (!passReq) {
      fapiError(res, 404, 'PASS_NOT_FOUND', 'Visitor pass request not found.');
      return;
    }

    const temporaryPassword = generateTemporaryPassword();
    let visitorUser: DbUser | null = findUserByIdentifier(passReq.email) ?? null;
    let visitorUsername = visitorUser?.username || '';

    if (!visitorUser) {
      visitorUsername = generateUniqueUsername('vis', passReq.fullName);
      visitorUser = createUser({
        username: visitorUsername,
        email: passReq.email,
        fullName: passReq.fullName,
        department: `Visitor · ${passReq.departmentToVisit}`,
        role: 'visitor',
        profileType: 'visitor',
        password: temporaryPassword,
      });
    } else {
      const nextRole: AppRole =
        visitorUser.role === 'tenantadmin' || visitorUser.role === 'admin'
          ? visitorUser.role
          : 'visitor';
      const nextProfile: UserProfileType =
        visitorUser.profileType === 'staff' ? 'staff' : 'visitor';
      const reset = resetUserPasswordAndProfile({
        userId: visitorUser.id,
        password: temporaryPassword,
        role: nextRole,
        profileType: nextProfile,
      });
      if (reset) visitorUser = reset;
      visitorUsername = visitorUser.username;
    }

    const updated = approveVisitorPass({
      passId: id,
      visitorUserId: visitorUser.id,
      visitorUsername,
      approvedBy: session.fullName,
    });

    const portalPath = `/visitor-pass?passId=${encodeURIComponent(id)}&username=${encodeURIComponent(visitorUsername)}`;
    const dispatch: DbEmailDispatch = {
      id: crypto.randomUUID(),
      category: 'visitor_pass',
      relatedId: id,
      recipientEmail: passReq.email,
      recipientName: passReq.fullName,
      usernameIssued: visitorUsername,
      portalPath,
      subject: `STJ Electronics Visitor Pass Pre-Approved — ${passReq.departmentToVisit}`,
      bodyPreview: `Dear ${passReq.fullName}, your visit request (${passReq.purposeOfVisit}) for ${passReq.departmentToVisit} on ${passReq.preferredDate} has been approved. Open ${portalPath} and sign in with username "${visitorUsername}" (or email ${passReq.email}) and your temporary password to upload your photo and confirm visit hours.`,
      sentBy: session.fullName,
      createdAt: new Date().toISOString(),
    };
    insertEmailDispatch(dispatch);

    fapiJson(res, 200, {
      ok: true,
      passRequest: updated,
      emailDispatch: dispatch,
      issuedCredentials: {
        email: passReq.email,
        username: visitorUsername,
        temporaryPassword,
        role: visitorUser.role,
        profileType: visitorUser.profileType,
        portalPath,
      },
    });
  });

  router.post('/visitors/requests/:id/reject', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiError(res, 403, 'FORBIDDEN_ADMIN', 'Only Admin or TenantAdmin can reject visitor requests.');
      return;
    }

    const { id } = req.params;
    const passReq = findVisitorPassById(id);
    if (!passReq) {
      fapiError(res, 404, 'PASS_NOT_FOUND', 'Visitor pass request not found.');
      return;
    }

    const updated = rejectVisitorPass(id, session.fullName);
    fapiJson(res, 200, { ok: true, passRequest: updated });
  });

  router.get('/visitors/my-pass', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in with your approved visitor pass credentials.');
      return;
    }

    const passes = isAdminOrTenantAdmin(session.role)
      ? listVisitorPasses(50)
      : listVisitorPassesByUserId(session.id);
    fapiJson(res, 200, { ok: true, passes });
  });

  router.post('/visitors/passes/:id/confirm', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in with your approved visitor credentials first.');
      return;
    }

    const { id } = req.params;
    const passReq = findVisitorPassById(id);
    if (!passReq) {
      fapiError(res, 404, 'PASS_NOT_FOUND', 'Visitor pass record not found.');
      return;
    }

    if (
      passReq.visitorUserId !== session.id &&
      !isAdminOrTenantAdmin(session.role)
    ) {
      fapiError(
        res,
        403,
        'FORBIDDEN_OWNER',
        'You can only confirm and upload a photo for your own approved visitor pass.'
      );
      return;
    }

    if (passReq.status === 'rejected' || passReq.status === 'pending_approval') {
      fapiError(
        res,
        409,
        'PASS_NOT_APPROVED',
        'This visitor pass must be approved by an Admin before final confirmation.'
      );
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName =
      typeof body.fullName === 'string' && body.fullName.trim()
        ? body.fullName.trim().slice(0, 120)
        : passReq.fullName;
    const email =
      typeof body.email === 'string' && body.email.trim()
        ? body.email.trim().toLowerCase().slice(0, 160)
        : passReq.email;
    const phone =
      typeof body.phone === 'string' && body.phone.trim()
        ? body.phone.trim().slice(0, 40)
        : passReq.phone;
    const organization =
      typeof body.organization === 'string'
        ? body.organization.trim().slice(0, 140)
        : passReq.organization;
    const purposeOfVisit =
      typeof body.purposeOfVisit === 'string' && body.purposeOfVisit.trim()
        ? body.purposeOfVisit.trim().slice(0, 300)
        : passReq.purposeOfVisit;
    const departmentToVisit =
      typeof body.departmentToVisit === 'string' && body.departmentToVisit.trim()
        ? body.departmentToVisit.trim().slice(0, 120)
        : passReq.departmentToVisit;
    const preferredDate =
      typeof body.preferredDate === 'string' && body.preferredDate.trim()
        ? body.preferredDate.trim().slice(0, 40)
        : passReq.preferredDate;
    const requestedTime =
      typeof body.requestedTime === 'string' && body.requestedTime.trim()
        ? body.requestedTime.trim().slice(0, 40)
        : passReq.requestedTime;
    const visitHours =
      typeof body.visitHours === 'string' && body.visitHours.trim()
        ? body.visitHours.trim().slice(0, 40)
        : passReq.visitHours;
    const notes =
      typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : passReq.notes;
    const safePhoto = sanitizePhotoDataUrl(body.photoDataUrl) || passReq.photoDataUrl;

    if (!safePhoto) {
      fapiError(
        res,
        400,
        'PHOTO_REQUIRED',
        'A valid visitor photograph (JPG, PNG, or WebP) is required to issue the confirmed gate pass.'
      );
      return;
    }

    const confirmed = confirmVisitorPassSubmission({
      passId: id,
      fullName,
      email,
      phone,
      organization,
      purposeOfVisit,
      departmentToVisit,
      preferredDate,
      requestedTime,
      visitHours,
      photoDataUrl: safePhoto,
      notes,
    });

    fapiJson(res, 200, { ok: true, visitorPass: confirmed });
  });

  router.get('/email-dispatches', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiError(
        res,
        403,
        'FORBIDDEN_ADMIN',
        'Admin or TenantAdmin access required to inspect dispatched credentials emails.'
      );
      return;
    }
    const dispatches = listEmailDispatches(100);
    fapiJson(res, 200, { ok: true, count: dispatches.length, dispatches });
  });

  /* ======================================================================
   * Self-Assessment Masters (Admin-managed dropdown data)
   * ==================================================================== */

  router.get('/assessment/masters', (req: Request, res: Response) => {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const activeOnly = req.query.active !== 'false';
    const masters = listAssessmentMasters(category, activeOnly);
    fapiEnvelopeJson(res, 200, { ok: true, count: masters.length, masters });
  });

  router.post('/assessment/masters', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const label = typeof body.label === 'string' ? body.label.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const sortOrder =
      typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
        ? Math.floor(body.sortOrder)
        : 0;
    const isActive = body.isActive !== false;

    if (!category || !code || !label) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Category, code, and label are required.');
      return;
    }

    const created = createAssessmentMaster({
      category,
      code,
      label,
      description,
      sortOrder,
      isActive,
    });
    fapiEnvelopeJson(res, 201, { ok: true, master: created });
  });

  router.patch('/assessment/masters/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }

    const { id } = req.params;
    const existing = getAssessmentMasterById(id);
    if (!existing) {
      fapiEnvelopeError(res, 404, 'MASTER_NOT_FOUND', 'Assessment master entry not found.');
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const update: UpdateAssessmentMasterInput = {};
    if (typeof body.category === 'string') update.category = body.category.trim();
    if (typeof body.code === 'string') update.code = body.code.trim();
    if (typeof body.label === 'string') update.label = body.label.trim();
    if (typeof body.description === 'string') update.description = body.description.trim();
    if (typeof body.sortOrder === 'number') update.sortOrder = Math.floor(body.sortOrder);
    if (typeof body.isActive === 'boolean') update.isActive = body.isActive;

    const updated = updateAssessmentMaster(id, update);
    if (!updated) {
      fapiEnvelopeError(res, 404, 'MASTER_NOT_FOUND', 'Assessment master entry not found.');
      return;
    }
    fapiEnvelopeJson(res, 200, { ok: true, master: updated });
  });

  router.delete('/assessment/masters/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin or TenantAdmin access required.');
      return;
    }

    const { id } = req.params;
    const deleted = deleteAssessmentMaster(id);
    if (!deleted) {
      fapiEnvelopeError(res, 404, 'MASTER_NOT_FOUND', 'Assessment master entry not found.');
      return;
    }
    fapiEnvelopeJson(res, 200, { ok: true, id });
  });

  /* ======================================================================
   * Self-Assessment Submissions (Customer self-assessment)
   * ==================================================================== */

  router.post('/self-assessments', (req: Request, res: Response) => {
    const idem = checkIdempotency(req, 'public');
    if (idem?.cached) {
      fapiEnvelopeJson(res, idem.cached.statusCode, idem.cached.body);
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 160) : '';
    const contactPerson =
      typeof body.contactPerson === 'string' ? body.contactPerson.trim().slice(0, 160) : '';
    const contactNumber =
      typeof body.contactNumber === 'string' ? body.contactNumber.trim().slice(0, 40) : '';
    const email =
      typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 160) : '';
    const company =
      typeof body.company === 'string' ? body.company.trim().slice(0, 160) : '';
    const industryId = typeof body.industryId === 'string' ? body.industryId.trim() : '';
    const industryLabel =
      typeof body.industryLabel === 'string' ? body.industryLabel.trim().slice(0, 120) : '';
    const stateId = typeof body.stateId === 'string' ? body.stateId.trim() : '';
    const stateLabel =
      typeof body.stateLabel === 'string' ? body.stateLabel.trim().slice(0, 120) : '';
    const cityId = typeof body.cityId === 'string' ? body.cityId.trim() : '';
    const cityLabel =
      typeof body.cityLabel === 'string' ? body.cityLabel.trim().slice(0, 120) : '';
    const locationsCount =
      typeof body.locationsCount === 'number' && Number.isFinite(body.locationsCount)
        ? Math.max(1, Math.floor(body.locationsCount))
        : 1;
    const headcount =
      typeof body.headcount === 'number' && Number.isFinite(body.headcount)
        ? Math.max(0, Math.floor(body.headcount))
        : 0;
    const workType =
      typeof body.workType === 'string' ? body.workType.trim().slice(0, 120) : '';
    const requirements =
      typeof body.requirements === 'string' ? body.requirements.trim().slice(0, 2000) : '';

    if (!customerName || !contactPerson || !contactNumber || !email || !email.includes('@')) {
      fapiEnvelopeError(
        res,
        400,
        'VALIDATION_ERROR',
        'Customer name, contact person, contact number, and valid email ID are required.'
      );
      return;
    }

    const created = submitSelfAssessment({
      customerName,
      contactPerson,
      contactNumber,
      email,
      company,
      industryId,
      industryLabel,
      stateId,
      stateLabel,
      cityId,
      cityLabel,
      locationsCount,
      locationsMode: typeof body.locationsMode === 'string' ? body.locationsMode.trim() : undefined,
      locationDetails: typeof body.locationDetails === 'string' ? body.locationDetails.trim() : undefined,
      headcount,
      headcountByLocation:
        typeof body.headcountByLocation === 'string' ? body.headcountByLocation.trim() : undefined,
      workType,
      readerTechnologies:
        typeof body.readerTechnologies === 'string' ? body.readerTechnologies.trim() : undefined,
      databasePlatform:
        typeof body.databasePlatform === 'string'
          ? body.databasePlatform.trim()
          : typeof body.databaseType === 'string'
            ? body.databaseType.trim()
            : undefined,
      hasAccessControl: Boolean(body.hasAccessControl),
      hasVisitorManagement: Boolean(body.hasVisitorManagement),
      hasCompanyAttendance: Boolean(body.hasCompanyAttendance),
      hasOwnBus: Boolean(body.hasOwnBus),
      hasFieldStaff: Boolean(body.hasFieldStaff),
      hasContractLabour: Boolean(body.hasContractLabour),
      hasCanteen: Boolean(body.hasCanteen),
      hasHrms: Boolean(body.hasHrms),
      hasCctv: Boolean(body.hasCctv),
      hasEmployeeVerification: Boolean(body.hasEmployeeVerification),
      deploymentModel:
        typeof body.deploymentModel === 'string' ? body.deploymentModel.trim() : undefined,
      requirements,
      remarks: typeof body.remarks === 'string' ? body.remarks.trim().slice(0, 2000) : undefined,
    });

    const responseBody = {
      ok: true,
      id: created.id,
      referenceId: created.referenceId,
      assessment: created,
    };
    if (idem) {
      saveIdempotentResponse(idem.key, req.method, req.path, 'public', 201, responseBody);
    }
    fapiEnvelopeJson(res, 201, responseBody);
  });

  router.get('/self-assessments', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(
        res,
        403,
        'FORBIDDEN_ADMIN',
        'Admin or TenantAdmin access required to view self-assessments.'
      );
      return;
    }
    const assessments = listSelfAssessments(200);
    fapiEnvelopeJson(res, 200, { ok: true, count: assessments.length, assessments });
  });

  router.get('/self-assessments/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(
        res,
        403,
        'FORBIDDEN_ADMIN',
        'Admin or TenantAdmin access required to view this self-assessment.'
      );
      return;
    }

    const { id } = req.params;
    const assessment = getSelfAssessmentById(id);
    if (!assessment) {
      fapiEnvelopeError(res, 404, 'ASSESSMENT_NOT_FOUND', 'Self-assessment not found.');
      return;
    }
    fapiEnvelopeJson(res, 200, { ok: true, assessment });
  });

  /* ======================================================================
   * Website2 Modules API Routes (Roles, Custom Fields, KPI, Salary,
   * Recruitment Extensions, LMS, Training, Vendor & Customer Portals)
   * ==================================================================== */

  // --- Roles ---
  router.get('/settings/roles', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin access required.');
      return;
    }
    const roles = listRoles();
    const payload = { ok: true, roles, count: roles.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/settings/roles', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const code = typeof body.code === 'string' ? body.code.trim().toLowerCase() : '';
    const label = typeof body.label === 'string' ? body.label.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (!code || !label) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Role code and label are required.');
      return;
    }
    if (findRoleByCodeOrId(code)) {
      fapiEnvelopeError(res, 409, 'DUPLICATE_ROLE', 'Role code already exists.');
      return;
    }
    const role = createRoleRecord({ code, label, description, actorId: session.id });
    const payload = { ok: true, role };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  router.patch('/settings/roles/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = updateRoleRecord(req.params.id, {
      label: typeof body.label === 'string' ? body.label : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
      actorId: session.id,
    });
    if (!role) {
      fapiEnvelopeError(res, 404, 'ROLE_NOT_FOUND', 'Role not found.');
      return;
    }
    const payload = { ok: true, role };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.delete('/settings/roles/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session) {
      fapiEnvelopeError(res, 401, 'AUTH_REQUIRED', 'Valid JWT Bearer authentication required.');
      return;
    }
    if (!isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, 403, 'FORBIDDEN_ADMIN', 'Admin access required.');
      return;
    }
    const existing = findRoleByCodeOrId(req.params.id);
    if (!existing) {
      fapiEnvelopeError(res, 404, 'ROLE_NOT_FOUND', 'Role not found.');
      return;
    }
    if (existing.isSystem) {
      fapiEnvelopeError(res, 409, 'SYSTEM_ROLE', 'Built-in system roles cannot be deleted.');
      return;
    }
    softDeleteRoleRecord(req.params.id);
    const payload = { ok: true, id: req.params.id, softDeleted: true };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  // --- Custom Fields Master ---
  router.get('/settings/custom-fields', (req: Request, res: Response) => {
    const target = typeof req.query.target === 'string' ? req.query.target.trim() : undefined;
    const includeInactive = req.query.includeInactive !== 'false';
    const fields = listCustomFields(target || undefined, includeInactive);
    const payload = { ok: true, fields, count: fields.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/settings/custom-fields', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Admin access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const label = typeof body.label === 'string' ? body.label.trim() : '';
    const key = typeof body.key === 'string' ? body.key.trim() : '';
    const type = typeof body.type === 'string' ? body.type.trim() : 'text';
    const target = typeof body.target === 'string' ? body.target.trim() : '';
    if (!label || !key || !target) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Label, key, and target form are required.');
      return;
    }
    const field = createCustomFieldDef({
      label,
      key,
      type,
      required: Boolean(body.required),
      options: Array.isArray(body.options) ? body.options.map(String) : [],
      placeholder: typeof body.placeholder === 'string' ? body.placeholder : '',
      sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : Number(body.sortOrder) || 10,
      isActive: body.isActive === undefined ? true : Boolean(body.isActive),
      target,
    });
    const payload = { ok: true, field };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  router.patch('/settings/custom-fields/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Admin access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const field = updateCustomFieldDef(req.params.id, {
      label: typeof body.label === 'string' ? body.label : undefined,
      key: typeof body.key === 'string' ? body.key : undefined,
      type: typeof body.type === 'string' ? body.type : undefined,
      required: typeof body.required === 'boolean' ? body.required : undefined,
      options: Array.isArray(body.options) ? body.options.map(String) : undefined,
      placeholder: typeof body.placeholder === 'string' ? body.placeholder : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
      target: typeof body.target === 'string' ? body.target : undefined,
    });
    if (!field) {
      fapiEnvelopeError(res, 404, 'FIELD_NOT_FOUND', 'Custom field not found.');
      return;
    }
    const payload = { ok: true, field };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.delete('/settings/custom-fields/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Admin access required.');
      return;
    }
    if (!softDeleteCustomFieldDef(req.params.id)) {
      fapiEnvelopeError(res, 404, 'FIELD_NOT_FOUND', 'Custom field not found.');
      return;
    }
    const payload = { ok: true, id: req.params.id, softDeleted: true };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.get('/settings/custom-fields/values', (req: Request, res: Response) => {
    const target = typeof req.query.target === 'string' ? req.query.target : '';
    const recordId = typeof req.query.recordId === 'string' ? req.query.recordId : undefined;
    const values = listCustomFieldValues(target, recordId);
    fapiEnvelopeJson(res, 200, { ok: true, values }, { ok: true, values });
  });

  router.post('/settings/custom-fields/values', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const target = typeof body.target === 'string' ? body.target : 'default';
    const recordId = typeof body.recordId === 'string' ? body.recordId : crypto.randomUUID();
    const values = (body.values && typeof body.values === 'object') ? (body.values as Record<string, unknown>) : {};
    upsertCustomFieldValues(target, recordId, values, session?.id ?? 'public');
    fapiEnvelopeJson(res, 200, { ok: true }, { ok: true });
  });

  // --- KPI Management ---
  router.get('/kpi/metrics', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const metrics = listKpiMetrics(req.query.includeInactive === 'true');
    const payload = { ok: true, metrics, count: metrics.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/kpi/metrics', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!code || !name) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Metric code and name are required.');
      return;
    }
    const metric = createKpiMetric({
      code,
      name,
      description: typeof body.description === 'string' ? body.description : '',
      formula: typeof body.formula === 'string' ? body.formula : '',
      targetType: typeof body.targetType === 'string' ? body.targetType : 'higher_is_better',
      unit: typeof body.unit === 'string' ? body.unit : '%',
      isActive: body.isActive === undefined ? true : Boolean(body.isActive),
      actorId: session.id,
    });
    const payload = { ok: true, metric };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  router.patch('/kpi/metrics/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const metric = updateKpiMetric(req.params.id, (req.body ?? {}) as Record<string, unknown>, session.id);
    if (!metric) {
      fapiEnvelopeError(res, 404, 'METRIC_NOT_FOUND', 'KPI metric not found.');
      return;
    }
    const payload = { ok: true, metric };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.delete('/kpi/metrics/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    if (!softDeleteKpiMetric(req.params.id)) {
      fapiEnvelopeError(res, 404, 'METRIC_NOT_FOUND', 'KPI metric not found.');
      return;
    }
    const payload = { ok: true, id: req.params.id, softDeleted: true };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.get('/kpi/targets', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const metricId = typeof req.query.metricId === 'string' ? req.query.metricId : undefined;
    const targets = listKpiTargets(metricId || undefined);
    const payload = { ok: true, targets, count: targets.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/kpi/targets', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const target = createKpiTarget({
      metricId: String(body.metricId ?? ''),
      period: String(body.period ?? ''),
      targetValue: Number(body.targetValue ?? 0),
      actualValue: Number(body.actualValue ?? 0),
      actorId: session.id,
    });
    const payload = { ok: true, target };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  router.patch('/kpi/targets/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const target = updateKpiTarget(req.params.id, {
      period: typeof body.period === 'string' ? body.period : undefined,
      targetValue: body.targetValue !== undefined ? Number(body.targetValue) : undefined,
      actualValue: body.actualValue !== undefined ? Number(body.actualValue) : undefined,
    });
    if (!target) {
      fapiEnvelopeError(res, 404, 'TARGET_NOT_FOUND', 'KPI target not found.');
      return;
    }
    const payload = { ok: true, target };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.get('/kpi/results', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const results = listKpiResults(
      typeof req.query.metricId === 'string' ? req.query.metricId : undefined,
      typeof req.query.period === 'string' ? req.query.period : undefined
    );
    const payload = { ok: true, results, count: results.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/kpi/results', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const result = createKpiResult({
      metricId: String(body.metricId ?? ''),
      period: String(body.period ?? ''),
      achievedValue: Number(body.achievedValue ?? 0),
      targetValue: Number(body.targetValue ?? 100),
      status: typeof body.status === 'string' ? body.status : undefined,
      actorId: session.id,
    });
    const payload = { ok: true, result };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  // --- Salary Management ---
  router.get('/salary/structures', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const structures = listSalaryStructures(req.query.includeInactive === 'true');
    const payload = { ok: true, structures, count: structures.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/salary/structures', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!code || !name) {
      fapiEnvelopeError(res, 400, 'VALIDATION_ERROR', 'Structure code and name are required.');
      return;
    }
    const structure = createSalaryStructure({
      code,
      name,
      description: typeof body.description === 'string' ? body.description : '',
      basicSalary: Number(body.basicSalary ?? 0),
      currency: typeof body.currency === 'string' ? body.currency : 'INR',
      isActive: body.isActive === undefined ? true : Boolean(body.isActive),
      actorId: session.id,
    });
    const payload = { ok: true, structure };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  router.patch('/salary/structures/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const structure = updateSalaryStructure(req.params.id, (req.body ?? {}) as Record<string, unknown>, session.id);
    if (!structure) {
      fapiEnvelopeError(res, 404, 'STRUCTURE_NOT_FOUND', 'Salary structure not found.');
      return;
    }
    const payload = { ok: true, structure };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.delete('/salary/structures/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    if (!softDeleteSalaryStructure(req.params.id)) {
      fapiEnvelopeError(res, 404, 'STRUCTURE_NOT_FOUND', 'Salary structure not found.');
      return;
    }
    const payload = { ok: true, id: req.params.id, softDeleted: true };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.get('/salary/components', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const structureId = typeof req.query.structureId === 'string' ? req.query.structureId : '';
    const components = listSalaryComponents(structureId);
    const payload = { ok: true, components, count: components.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/salary/components', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const component = createSalaryComponent({
      structureId: String(body.structureId ?? ''),
      componentType: String(body.componentType ?? 'earning'),
      componentName: String(body.componentName ?? ''),
      amountType: String(body.amountType ?? 'fixed'),
      value: Number(body.value ?? 0),
      isActive: body.isActive === undefined ? true : Boolean(body.isActive),
      actorId: session.id,
    });
    const payload = { ok: true, component };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  router.delete('/salary/components/:id', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    deleteSalaryComponent(req.params.id);
    const payload = { ok: true, id: req.params.id };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.get('/salary/payroll', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const payrollRuns = listPayrollRuns();
    const payload = { ok: true, payrollRuns, count: payrollRuns.length };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/salary/payroll', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiEnvelopeError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops authentication required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const payrollRun = createPayrollRun({
      period: String(body.period ?? ''),
      status: typeof body.status === 'string' ? body.status : 'completed',
      totalGross: Number(body.totalGross ?? 0),
      totalDeductions: Number(body.totalDeductions ?? 0),
      totalNet: body.totalNet !== undefined ? Number(body.totalNet) : undefined,
      employeeCount: Number(body.employeeCount ?? 0),
      actorId: session.id,
    });
    const payload = { ok: true, payrollRun };
    fapiEnvelopeJson(res, 201, payload, payload);
  });

  // --- Recruitment Extensions ---
  router.patch('/recruitment/applications/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_HR_ADMIN' : 'AUTH_REQUIRED', 'HR Admin authorization required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const status = typeof body.status === 'string' ? body.status.trim() : '';
    if (!status) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Status is required.');
      return;
    }
    const updated = updateCandidateApplicationStatus(
      req.params.id,
      status,
      typeof body.hrNotes === 'string' ? body.hrNotes : undefined
    );
    if (!updated) {
      fapiError(res, 404, 'APPLICATION_NOT_FOUND', 'Candidate application not found.');
      return;
    }
    fapiJson(res, 200, { ok: true, application: updated });
  });

  router.get('/recruitment/interviews', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_HR_ADMIN' : 'AUTH_REQUIRED', 'HR Admin authorization required.');
      return;
    }
    const interviews = listRecruitmentInterviews();
    fapiJson(res, 200, { ok: true, interviews, count: interviews.length });
  });

  router.post('/recruitment/interviews/call', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_HR_ADMIN' : 'AUTH_REQUIRED', 'HR Admin authorization required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const applicationId = String(body.applicationId ?? '').trim();
    const appRecord = findCandidateApplicationById(applicationId);
    if (!appRecord) {
      fapiError(res, 404, 'APPLICATION_NOT_FOUND', 'Candidate application not found.');
      return;
    }
    const interview = createRecruitmentInterview({
      applicationId,
      candidateName: appRecord.fullName,
      roleTitle: appRecord.roleTitle,
      round: String(body.round ?? 'Technical Interview'),
      interviewDate: String(body.interviewDate ?? ''),
      interviewTime: String(body.interviewTime ?? ''),
      interviewMode: String(body.interviewMode ?? 'In-Person (Okhla HQ)'),
      venue: String(body.venue ?? ''),
      notes: String(body.notes ?? ''),
      createdBy: session.fullName,
    });
    fapiJson(res, 201, { ok: true, interview });
  });

  router.get('/recruitment/offers', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_HR_ADMIN' : 'AUTH_REQUIRED', 'HR Admin authorization required.');
      return;
    }
    const offers = listRecruitmentOffers();
    fapiJson(res, 200, { ok: true, offers, count: offers.length });
  });

  router.post('/recruitment/offers', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_HR_ADMIN' : 'AUTH_REQUIRED', 'HR Admin authorization required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const applicationId = String(body.applicationId ?? '').trim();
    const appRecord = findCandidateApplicationById(applicationId);
    if (!appRecord) {
      fapiError(res, 404, 'APPLICATION_NOT_FOUND', 'Candidate application not found.');
      return;
    }
    const offer = createRecruitmentOffer({
      applicationId,
      candidateName: String(body.candidateName ?? appRecord.fullName),
      candidateEmail: String(body.candidateEmail ?? appRecord.email),
      roleTitle: appRecord.roleTitle,
      positionTitle: String(body.positionTitle ?? appRecord.roleTitle),
      department: String(body.department ?? 'STJ Electronics'),
      location: String(body.location ?? 'New Delhi'),
      joiningDate: String(body.joiningDate ?? ''),
      offerValidUntil: String(body.offerValidUntil ?? ''),
      ctcAnnual: String(body.ctcAnnual ?? ''),
      monthlyCtc: String(body.monthlyCtc ?? ''),
      terms: Array.isArray(body.terms) ? body.terms.map(String) : [],
      hrName: String(body.hrName ?? session.fullName),
      hrEmail: String(body.hrEmail ?? session.email),
    });
    fapiJson(res, 201, { ok: true, offer });
  });

  router.get('/recruitment/my-offer', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const offer = findOfferForCandidate(session.email, session.id);
    fapiJson(res, 200, { ok: true, offer });
  });

  router.post('/recruitment/offer/confirm', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const offer = confirmRecruitmentOffer({
      offerId: typeof body.offerId === 'string' ? body.offerId : null,
      email: typeof body.email === 'string' && body.email.trim() ? body.email : session.email,
      fullName: typeof body.fullName === 'string' && body.fullName.trim() ? body.fullName : session.fullName,
      phone: String(body.phone ?? ''),
      idType: String(body.idType ?? ''),
      idNumber: String(body.idNumber ?? ''),
      joiningDate: String(body.joiningDate ?? ''),
      noticePeriod: typeof body.noticePeriod === 'string' ? body.noticePeriod : '',
      signatureName: typeof body.signatureName === 'string' ? body.signatureName : '',
      acceptedTerms: Boolean(body.acceptedTerms),
      startDateConfirmed: Boolean(body.startDateConfirmed),
      notes: typeof body.notes === 'string' ? body.notes : '',
    });
    fapiJson(res, 200, { ok: true, offer });
  });

  router.post('/recruitment/candidate-documents', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const applicationId = String(body.applicationId ?? '').trim();
    if (!applicationId) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Application ID is required.');
      return;
    }
    const dossier = upsertCandidateDossier({
      applicationId,
      userId: session.id,
      education: Array.isArray(body.education) ? body.education : [],
      pan: body.pan ?? null,
      dl: body.dl ?? null,
      photo: body.photo ?? null,
      cheque: body.cancelledCheque ?? null,
      bank: body.bank ?? {},
    });
    fapiJson(res, 200, { ok: true, dossier });
  });

  router.post('/recruitment/interview-pass', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const interviewPass = createInterviewPassRecord({
      applicationId: String(body.applicationId ?? ''),
      userId: session.id,
      fullName: String(body.fullName ?? session.fullName),
      email: String(body.email ?? session.email),
      phone: String(body.phone ?? ''),
      payload: body,
    });
    fapiJson(res, 201, { ok: true, interviewPass });
  });

  router.post('/recruitment/resignation', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const resignation = createRecruitmentResignationRecord({
      userId: session.id,
      fullName: String(body.fullName ?? session.fullName),
      email: String(body.email ?? session.email),
      phone: String(body.phone ?? ''),
      employeeId: String(body.employeeId ?? ''),
      reason: String(body.reason ?? ''),
      reasonDetails: String(body.reasonDetails ?? ''),
      lastWorkingDay: String(body.lastWorkingDay ?? ''),
      handoverContact: String(body.handoverContact ?? ''),
      declaration: Boolean(body.declaration),
    });
    fapiJson(res, 201, { ok: true, resignation });
  });

  // --- LMS Questions & Online Test ---
  router.get('/lms/questions', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    const questions = listLmsQuestions(false);
    fapiJson(res, 200, { ok: true, questions, count: questions.length });
  });

  router.post('/lms/questions', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const profile = String(body.profile ?? '').trim();
    const questionText = String(body.question ?? '').trim();
    const options = Array.isArray(body.options) ? body.options.map(String) : [];
    if (!profile || !questionText || options.length < 2) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Profile, question text, and at least 2 options are required.');
      return;
    }
    const question = createLmsQuestion({
      profile,
      question: questionText,
      options,
      correctIndex: Number(body.correctIndex ?? 0),
      marks: Number(body.marks ?? 1),
      difficulty: String(body.difficulty ?? 'Medium'),
      isActive: body.isActive === undefined ? true : Boolean(body.isActive),
    });
    fapiJson(res, 201, { ok: true, question });
  });

  router.patch('/lms/questions/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const question = updateLmsQuestion(req.params.id, {
      profile: typeof body.profile === 'string' ? body.profile : undefined,
      question: typeof body.question === 'string' ? body.question : undefined,
      options: Array.isArray(body.options) ? body.options.map(String) : undefined,
      correctIndex: body.correctIndex !== undefined ? Number(body.correctIndex) : undefined,
      marks: body.marks !== undefined ? Number(body.marks) : undefined,
      difficulty: typeof body.difficulty === 'string' ? body.difficulty : undefined,
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
    });
    if (!question) {
      fapiError(res, 404, 'QUESTION_NOT_FOUND', 'Question not found.');
      return;
    }
    fapiJson(res, 200, { ok: true, question });
  });

  router.delete('/lms/questions/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    if (!deleteLmsQuestion(req.params.id)) {
      fapiError(res, 404, 'QUESTION_NOT_FOUND', 'Question not found.');
      return;
    }
    fapiJson(res, 200, { ok: true, id: req.params.id });
  });

  router.get('/lms/my-test', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const apps = listCandidateApplicationsByUserId(session.id);
    const targetProfile = apps[0]?.roleTitle || 'General Aptitude';
    const allActive = listLmsQuestions(true);
    const matching = allActive.filter((q) => targetProfile.toLowerCase().includes(q.profile.toLowerCase()) || q.profile.toLowerCase().includes(targetProfile.toLowerCase()));
    const pool = matching.length > 0 ? matching : allActive;
    const totalMarks = pool.reduce((sum, q) => sum + q.marks, 0);
    fapiJson(res, 200, {
      ok: true,
      test: {
        id: `lms-test-${targetProfile.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        title: `STJ Assessment — ${targetProfile}`,
        profile: targetProfile,
        durationMinutes: Math.max(15, pool.length * 3),
        totalQuestions: pool.length,
        totalMarks,
      },
      questions: pool.map((q) => ({ id: q.id, question: q.question, options: q.options })),
    });
  });

  router.post('/lms/test/submit', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const answers = Array.isArray(body.answers)
      ? body.answers.map((a: any) => ({ questionId: String(a.questionId ?? ''), selectedIndex: a.selectedIndex === null || a.selectedIndex === undefined ? null : Number(a.selectedIndex) }))
      : [];
    const graded = gradeAndSaveLmsTest({
      testId: String(body.testId ?? 'lms-test'),
      userId: session.id,
      profile: session.department || 'Candidate',
      startedAt: typeof body.startedAt === 'string' ? body.startedAt : null,
      answers,
    });
    fapiJson(res, 200, { ok: true, ...graded });
  });

  // --- HRMS Training Catalog ---
  router.get('/training/catalog', (req: Request, res: Response) => {
    const session = getAuthenticatedSession(req);
    const includeUnpublished = Boolean(session && isAdminOrTenantAdmin(session.role));
    const trainings = listTrainings(includeUnpublished);
    fapiJson(res, 200, { ok: true, trainings, count: trainings.length });
  });

  router.post('/training', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    const training = createTraining((req.body ?? {}) as Record<string, unknown>);
    fapiJson(res, 201, { ok: true, training });
  });

  router.patch('/training/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    const training = updateTraining(req.params.id, (req.body ?? {}) as Record<string, unknown>);
    if (!training) {
      fapiError(res, 404, 'TRAINING_NOT_FOUND', 'Training not found.');
      return;
    }
    fapiJson(res, 200, { ok: true, training });
  });

  router.delete('/training/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    if (!softDeleteTraining(req.params.id)) {
      fapiError(res, 404, 'TRAINING_NOT_FOUND', 'Training not found.');
      return;
    }
    fapiJson(res, 200, { ok: true, id: req.params.id });
  });

  router.post('/training/:id/enroll', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in to enroll in training.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const enrollment = createTrainingEnrollment({
      trainingId: req.params.id,
      userId: session.id,
      candidateName: session.fullName,
      customFields: (body.customFields && typeof body.customFields === 'object') ? (body.customFields as Record<string, unknown>) : {},
    });
    fapiJson(res, 201, { ok: true, enrollment });
  });

  router.get('/training/my-enrollments', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const enrollments = listTrainingEnrollments(session.id);
    fapiJson(res, 200, { ok: true, enrollments, count: enrollments.length });
  });

  router.get('/training/enrollments', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session || !isAdminOrTenantAdmin(session.role)) {
      fapiError(res, session ? 403 : 401, session ? 'FORBIDDEN_ADMIN' : 'AUTH_REQUIRED', 'Ops access required.');
      return;
    }
    const enrollments = listTrainingEnrollments();
    fapiJson(res, 200, { ok: true, enrollments, count: enrollments.length });
  });

  router.patch('/training/enrollments/:id', async (req: Request, res: Response) => {
    const session = await goAuthenticate(req, res);
    if (!session) {
      fapiError(res, 401, 'AUTH_REQUIRED', 'Sign in first.');
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const enrollment = updateTrainingEnrollment(req.params.id, {
      status: typeof body.status === 'string' ? body.status : undefined,
      feedbackRating: body.feedbackRating !== undefined ? Number(body.feedbackRating) : undefined,
      feedbackComments: typeof body.feedbackComments === 'string' ? body.feedbackComments : undefined,
    });
    if (!enrollment) {
      fapiError(res, 404, 'ENROLLMENT_NOT_FOUND', 'Enrollment not found.');
      return;
    }
    fapiJson(res, 200, { ok: true, enrollment });
  });

  // --- Vendor & Customer Portals ---
  router.get('/vendor/master/addresses', (_req: Request, res: Response) => {
    const addresses = listVendorMasterAddresses();
    fapiJson(res, 200, { ok: true, addresses });
  });

  router.get('/vendor/master/services', (_req: Request, res: Response) => {
    const services = listVendorMasterServices();
    fapiJson(res, 200, { ok: true, services });
  });

  router.post('/vendor/register', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = String(body.email ?? '').trim().toLowerCase();
    const companyName = String(body.companyName ?? '').trim();
    if (!email || !email.includes('@') || !companyName) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Company name and valid email are required.');
      return;
    }
    const result = registerVendorRecord({
      companyName,
      panNumber: String(body.panNumber ?? ''),
      gstNumber: String(body.gstNumber ?? ''),
      email,
      phone: String(body.phone ?? ''),
      contactPerson: String(body.contactPerson ?? companyName),
      password: typeof body.password === 'string' ? body.password : undefined,
      payload: body,
    });
    fapiJson(res, 201, { ok: true, vendorId: result.id, status: result.status });
  });

  router.post('/vendor/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const identifier = String(body.email ?? body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const user = findUserByIdentifier(identifier);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      fapiEnvelopeError(res, 401, 'INVALID_CREDENTIALS', 'Invalid vendor email or password.');
      return;
    }
    const jti = crypto.randomUUID();
    const expiresAtSec = Math.floor(Date.now() / 1000) + 8 * 60 * 60;
    const token = issueJwt(user, jti, expiresAtSec);
    registerSessionJti(jti, user.id, new Date(expiresAtSec * 1000).toISOString());
    const safeUser = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      department: user.department,
      role: user.role,
      profileType: user.profileType,
      createdAt: user.createdAt,
    };
    const payload = { ok: true, token, user: safeUser };
    fapiEnvelopeJson(res, 200, payload, payload);
  });

  router.post('/customer/register', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const companyName = String(body.companyName ?? body.organization ?? 'Enterprise Client').trim();
    const fullName = String(body.fullName ?? body.contactPerson ?? companyName).trim();
    if (!email || !email.includes('@') || password.length < 8) {
      fapiError(res, 400, 'VALIDATION_ERROR', 'Valid email and password (min 8 chars) are required.');
      return;
    }
    if (findUserByIdentifier(email)) {
      fapiError(res, 409, 'DUPLICATE_ACCOUNT', 'An account with this email already exists.');
      return;
    }
    const result = registerCustomerRecord({
      companyName,
      fullName,
      email,
      phone: String(body.phone ?? ''),
      password,
      payload: body,
    });
    fapiJson(res, 201, { ok: true, customerId: result.id, user: result.user });
  });

  router.post('/customer/login', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const identifier = String(body.email ?? body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const user = findUserByIdentifier(identifier);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      fapiError(res, 401, 'INVALID_CREDENTIALS', 'Invalid customer email or password.');
      return;
    }
    const jti = crypto.randomUUID();
    const expiresAtSec = Math.floor(Date.now() / 1000) + 8 * 60 * 60;
    const token = issueJwt(user, jti, expiresAtSec);
    registerSessionJti(jti, user.id, new Date(expiresAtSec * 1000).toISOString());
    const safeUser = {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      department: user.department,
      role: user.role,
      profileType: user.profileType,
      createdAt: user.createdAt,
    };
    fapiJson(res, 200, { ok: true, token, user: safeUser });
  });

  return router;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  const apiRouter = buildApiRouter();
  app.use('/api/v3', apiRouter);
  app.use('/api', apiRouter);

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SAVIOR Finance-Grade API 3.0 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAVIOR server:', err);
  process.exit(1);
});

