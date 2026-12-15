import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const AUTH_BASE = '/api/v3';

export type AiMode = 'all-in-one' | 'recommend' | 'demo' | 'amc' | 'heritage';

export interface AiMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
}

export type AppRole = 'tenantadmin' | 'admin' | 'viewer' | 'visitor';
export type UserProfileType = 'staff' | 'recruitment' | 'visitor';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  department: string;
  role: AppRole;
  profileType: UserProfileType;
  createdAt: string;
}

export interface AuthStatusInfo {
  hasAdmin: boolean;
  envAdminConfigured: boolean;
  userCount: number;
}

interface AuthActionResult {
  ok: boolean;
  user?: AuthUser;
  error?: string;
}

export function createFapiHeaders(token?: string | null, extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    'x-fapi-interaction-id':
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}`,
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

interface FapiEnvelope<T = any> {
  ok: boolean;
  data: T | null;
  error: { status: number; code: string; error: string } | null;
  meta: { apiVersion: string; interactionId: string; service: string; timestamp: string };
}

function unwrapFapi<T>(res: Response): Promise<{ ok: boolean; data: T | null; error: string | null }> {
  return res.json().then((envelope: FapiEnvelope<T>) => ({
    ok: envelope.ok,
    data: envelope.data,
    error: envelope.error ? envelope.error.error : null,
  }));
}

interface SaviorContextValue {
  aiDrawerOpen: boolean;
  aiMode: AiMode;
  aiMessages: AiMessage[];
  aiLoading: boolean;
  lastAiRecommendation: string;
  crmPrefillNotes: string;
  setCrmPrefillNotes: (notes: string) => void;
  quoteBasket: string[];
  toggleBasketItem: (itemName: string) => void;
  clearBasket: () => void;
  openAiDrawer: (mode?: AiMode) => void;
  closeAiDrawer: () => void;
  setAiMode: (mode: AiMode) => void;
  quickAskAi: (promptText: string, mode?: AiMode) => Promise<void>;
  sendAiMessage: (promptText: string) => Promise<void>;
  transferAiToCrm: () => void;
  // Finance-Grade API 3.0 JWT Bearer Auth (kept strictly in JS memory)
  authToken: string | null;
  currentUser: AuthUser | null;
  authStatus: AuthStatusInfo | null;
  refreshAuthStatus: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<AuthActionResult>;
  registerEmployee: (input: {
    email: string;
    fullName: string;
    department: string;
    password: string;
  }) => Promise<AuthActionResult>;
  bootstrapAdmin: (input: {
    email: string;
    fullName: string;
    department: string;
    password: string;
  }) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
}

const SaviorContext = createContext<SaviorContextValue | null>(null);

function buildRecommendationSummary(query: string, basket: string[]): string {
  const q = query.toLowerCase();
  if (basket.length > 0 && q.includes('size a quote')) {
    return `Quote Sizing Request: ${basket.join(', ')}`;
  }
  if (q.includes('copilot') || q.includes('mobile') || q.includes('gps') || q.includes('payslip')) {
    return 'Mobile HRMS Request: SAVIOR Copilot for HRMS (iOS & Android) — GPS fencing attendance, leave approvals, payslips, and attendance view.';
  }
  if (
    q.includes('trusight') ||
    q.includes('zta') ||
    q.includes('mtls') ||
    q.includes('root of trust') ||
    q.includes('dpdp') ||
    q.includes('nist') ||
    q.includes('805')
  ) {
    return 'Zero-Trust Architecture Inquiry: NIST 805 Standard Qualified (ZTA) Readers & Full 8-App Suite + Trusight BI with hardware root of trust, mTLS, and UUID audit.';
  }
  if (q.includes('88xx') || q.includes('89xx') || q.includes('78xx') || q.includes('79xx') || q.includes('amc')) {
    return 'AMC / Hardware Inquiry: IoT-enabled, NIST 805 (ZTA) & DPDP-compliant 88xx/89xx Fingerprint, 78xx/79xx Smart Card, & SAVIOR Industrial Readers (LAN / LAN + Wi-Fi).';
  }
  if (q.includes('demo') || q.includes('payroll') || q.includes('time office')) {
    return 'Live Demo Request: NIST 805 (ZTA) Full Suite (Time & Attendance, Payroll, Workforce, Trusight BI) + SAVIOR Copilot for HRMS.';
  }
  if (q.includes('500') || q.includes('factory') || q.includes('plant') || q.includes('industrial') || q.includes('indral')) {
    return 'Recommended Stack (500+ workers): SAVIOR Industrial Readers (MB/MX Series) or FT2xx/FT3xx & 88xx/89xx NIST 805 (ZTA) Readers (LAN / LAN + Wi-Fi) + Time & Attendance + CLMS + Trusight BI.';
  }
  return `Custom SAVIOR AI Inquiry: ${query}`;
}

function getClientGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning!';
  if (hour < 17) return 'Good afternoon!';
  return 'Good evening!';
}

function buildWelcomeGreetingMessage(): string {
  return `${getClientGreeting()} How can I help you today?\n\nAre you contacting us for:\n• New Sales — Product demos, hardware sizing, or enterprise quotes\n• Support / AMC — Reader service, SLA tickets, or technical assistance\n• General Queries — Zero-Trust specs, software modules, offices, or careers\n\nChoose an option below or type your question in the chat.`;
}

export function SaviorProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiMode, setAiMode] = useState<AiMode>('all-in-one');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState<AiMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'ai',
      text: buildWelcomeGreetingMessage(),
    },
  ]);
  const [lastAiRecommendation, setLastAiRecommendation] = useState(
    'Interested in SAVIOR Face + Smart Card Readers and Workforce Suite.'
  );
  const [crmPrefillNotes, setCrmPrefillNotes] = useState('');
  const [quoteBasket, setQuoteBasket] = useState<string[]>([]);

  // JWT Bearer session kept strictly in React memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetch(`${AUTH_BASE}/auth/status`, {
        headers: createFapiHeaders(),
      });
      if (res.ok) {
        const { data } = await unwrapFapi<{
          hasAdmin: boolean;
          envAdminConfigured: boolean;
          userCount: number;
        }>(res);
        setAuthStatus({
          hasAdmin: Boolean(data?.hasAdmin),
          envAdminConfigured: Boolean(data?.envAdminConfigured),
          userCount: Number(data?.userCount ?? 0),
        });
      }
    } catch {
      // Ignore network status error
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const login = useCallback(
    async (identifier: string, password: string): Promise<AuthActionResult> => {
      try {
        const res = await fetch(`${AUTH_BASE}/auth/login`, {
          method: 'POST',
          headers: createFapiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ identifier, email: identifier, password }),
        });
        const { ok, data, error } = await unwrapFapi<{
          token?: string;
          user?: AuthUser;
        }>(res);
        if (!ok || !data?.token || !data?.user) {
          return { ok: false, error: error || 'Sign-in failed.' };
        }
        setAuthToken(data.token);
        setCurrentUser(data.user);
        void refreshAuthStatus();
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Unable to reach authentication server.' };
      }
    },
    [refreshAuthStatus]
  );

  const registerEmployee = useCallback(
    async (input: {
      email: string;
      fullName: string;
      department: string;
      password: string;
    }): Promise<AuthActionResult> => {
      try {
        const res = await fetch(`${AUTH_BASE}/auth/register`, {
          method: 'POST',
          headers: createFapiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify(input),
        });
        const { ok, data, error } = await unwrapFapi<{
          token?: string;
          user?: AuthUser;
        }>(res);
        if (!ok || !data?.token || !data?.user) {
          return { ok: false, error: error || 'Registration failed.' };
        }
        setAuthToken(data.token);
        setCurrentUser(data.user);
        void refreshAuthStatus();
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Unable to reach authentication server.' };
      }
    },
    [refreshAuthStatus]
  );

  const bootstrapAdmin = useCallback(
    async (input: {
      email: string;
      fullName: string;
      department: string;
      password: string;
    }): Promise<AuthActionResult> => {
      try {
        const res = await fetch(`${AUTH_BASE}/auth/bootstrap-admin`, {
          method: 'POST',
          headers: createFapiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify(input),
        });
        const { ok, data, error } = await unwrapFapi<{
          token?: string;
          user?: AuthUser;
        }>(res);
        if (!ok || !data?.token || !data?.user) {
          return { ok: false, error: error || 'TenantAdmin claim failed.' };
        }
        setAuthToken(data.token);
        setCurrentUser(data.user);
        void refreshAuthStatus();
        return { ok: true, user: data.user };
      } catch {
        return { ok: false, error: 'Unable to reach authentication server.' };
      }
    },
    [refreshAuthStatus]
  );

  const logout = useCallback(async () => {
    const token = authToken;
    setAuthToken(null);
    setCurrentUser(null);
    if (token) {
      try {
        await fetch(`${AUTH_BASE}/auth/logout`, {
          method: 'POST',
          headers: createFapiHeaders(token),
        });
      } catch {
        // Ignore network error on logout
      }
    }
  }, [authToken]);

  const toggleBasketItem = useCallback((itemName: string) => {
    setQuoteBasket((prev) =>
      prev.includes(itemName) ? prev.filter((item) => item !== itemName) : [...prev, itemName]
    );
  }, []);

  const clearBasket = useCallback(() => {
    setQuoteBasket([]);
  }, []);

  const openAiDrawer = useCallback((mode?: AiMode) => {
    setAiDrawerOpen(true);
    if (mode) setAiMode(mode);
    setAiMessages((prev) =>
      prev.length === 1 && prev[0]?.id === 'welcome'
        ? [{ id: 'welcome', sender: 'ai', text: buildWelcomeGreetingMessage() }]
        : prev
    );
  }, []);

  const closeAiDrawer = useCallback(() => {
    setAiDrawerOpen(false);
  }, []);

  const sendAiMessage = useCallback(
    async (promptText: string) => {
      const trimmed = promptText.trim();
      if (!trimmed) return;

      const userMsg: AiMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'user',
        text: trimmed,
      };
      setAiMessages((prev) => [...prev, userMsg]);
      setLastAiRecommendation(buildRecommendationSummary(trimmed, quoteBasket));
      setAiLoading(true);

      let replyText = '';
      try {
        const res = await fetch('/api/v3/ai-copilot', {
          method: 'POST',
          headers: createFapiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            prompt: trimmed,
            mode: aiMode,
            basket: quoteBasket,
            clientHour: new Date().getHours(),
          }),
        });
        const data = (await res.json()) as { reply?: string; error?: string };
        if (res.ok && data.reply) {
          replyText = data.reply;
        } else {
          replyText =
            data.error ||
            `Unable to reach SAVIOR AI Copilot (HTTP ${res.status}). Please retry or submit your request directly via the CRM form below.`;
        }
      } catch {
        replyText =
          'Network error reaching the SAVIOR AI Copilot service. Please retry or use "Send Recommendation to CRM Form" to submit directly to our engineering team.';
      }

      const aiMsg: AiMessage = {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'ai',
        text: replyText,
      };
      setAiMessages((prev) => [...prev, aiMsg]);
      setAiLoading(false);
    },
    [aiMode, quoteBasket]
  );

  const quickAskAi = useCallback(
    async (promptText: string, mode: AiMode = 'all-in-one') => {
      setAiDrawerOpen(true);
      setAiMode(mode);
      await sendAiMessage(promptText);
    },
    [sendAiMessage]
  );

  const transferAiToCrm = useCallback(() => {
    const basketNote =
      quoteBasket.length > 0 ? `Selected Items: ${quoteBasket.join(', ')}.\n` : '';
    setCrmPrefillNotes(`${basketNote}${lastAiRecommendation}`);
    setAiDrawerOpen(false);
    navigate('/');
    setTimeout(() => {
      const el = document.getElementById('crm-enquiry');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
      const nameInput = document.getElementById('crm-name');
      if (nameInput) {
        nameInput.focus();
      }
    }, 100);
  }, [lastAiRecommendation, navigate, quoteBasket]);

  return (
    <SaviorContext.Provider
      value={{
        aiDrawerOpen,
        aiMode,
        aiMessages,
        aiLoading,
        lastAiRecommendation,
        crmPrefillNotes,
        setCrmPrefillNotes,
        quoteBasket,
        toggleBasketItem,
        clearBasket,
        openAiDrawer,
        closeAiDrawer,
        setAiMode,
        quickAskAi,
        sendAiMessage,
        transferAiToCrm,
        authToken,
        currentUser,
        authStatus,
        refreshAuthStatus,
        login,
        registerEmployee,
        bootstrapAdmin,
        logout,
      }}
    >
      {children}
    </SaviorContext.Provider>
  );
}

export function useSavior() {
  const ctx = useContext(SaviorContext);
  if (!ctx) {
    throw new Error('useSavior must be used within a SaviorProvider');
  }
  return ctx;
}
