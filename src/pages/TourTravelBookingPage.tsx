import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal } from '../components/CentralDataGrid';
import { useSavior } from '../context/SaviorContext';

/**
 * Tour & Travel Booking (FRONTEND-FIRST module)
 * Flow: employee raises a travel / stay / cab / gate-entry booking request ->
 * approver approves -> ops confirms the booking (provider + PNR/reference) ->
 * the requester is informed instantly (in-app notification below; email/SMS
 * ship with the backend phase) -> trip marked completed.
 * Requests + notifications persist in localStorage until the backend lands.
 */

const STORAGE_KEY = 'savior_tour_travel_v1';

type BookingType = 'Flight' | 'Train' | 'Hotel / Stay' | 'Cab / Local Transport' | 'Gate Entry / Misc';
type RequestStatus = 'requested' | 'approved' | 'booked' | 'completed' | 'rejected' | 'cancelled';

interface TravelRequest {
  id: string;
  refNo: string;
  bookingType: BookingType;
  purpose: string;
  priority: 'Normal' | 'Urgent';
  travellerName: string;
  travellerDept: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  fromPlace: string;
  toPlace: string;
  departDate: string;
  returnDate: string;
  travellers: number;
  preference: string;
  estBudget: string;
  notes: string;
  status: RequestStatus;
  createdAt: string;
  approvedAt?: string;
  bookedAt?: string;
  completedAt?: string;
  rejectedAt?: string;
  rejectReason?: string;
  cancelledAt?: string;
  provider?: string;
  bookingRef?: string;
  bookingAmount?: string;
  informedAt?: string;
}

interface TravelNotification {
  id: string;
  toUserId: string;
  toEmail: string;
  toName: string;
  requestId: string;
  refNo: string;
  kind: 'approved' | 'booked' | 'rejected' | 'cancelled';
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

interface TravelStore {
  requests: TravelRequest[];
  notifications: TravelNotification[];
}

const BOOKING_TYPES: { value: BookingType; icon: string; hint: string }[] = [
  { value: 'Flight', icon: 'flight', hint: 'From city / airport → To city / airport' },
  { value: 'Train', icon: 'train', hint: 'From station → To station' },
  { value: 'Hotel / Stay', icon: 'hotel', hint: 'City → Hotel / area' },
  { value: 'Cab / Local Transport', icon: 'directions_car', hint: 'Pickup point → Drop point' },
  { value: 'Gate Entry / Misc', icon: 'confirmation_number', hint: 'Gate / plant → Destination / location' },
];

const STATUS_META: Record<RequestStatus, { label: string; cls: string; icon: string }> = {
  requested: { label: 'Requested', cls: 'bg-warning/15 text-warning', icon: 'hourglass_top' },
  approved: { label: 'Approved', cls: 'bg-primary/10 text-primary', icon: 'how_to_reg' },
  booked: { label: 'Booked · Requester Informed', cls: 'bg-success/15 text-success', icon: 'check_circle' },
  completed: { label: 'Completed', cls: 'bg-surface-container-high text-on-surface-variant', icon: 'done_all' },
  rejected: { label: 'Rejected', cls: 'bg-error-container text-on-error-container', icon: 'cancel' },
  cancelled: { label: 'Cancelled', cls: 'bg-surface-container-high text-on-surface-variant', icon: 'block' },
};

function uid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function seedStore(): TravelStore {
  const demoRequester = { requesterId: 'demo-aarav', requesterName: 'Aarav Mehta', requesterEmail: 'aarav.mehta@savior.local' };
  const booked: TravelRequest = {
    id: uid(),
    refNo: 'TTB-2026-001',
    bookingType: 'Flight',
    purpose: 'Client Visit',
    priority: 'Normal',
    travellerName: 'Aarav Mehta',
    travellerDept: 'Sales',
    ...demoRequester,
    fromPlace: 'Delhi (DEL)',
    toPlace: 'Mumbai (BOM)',
    departDate: isoDaysFromNow(4),
    returnDate: isoDaysFromNow(6),
    travellers: 1,
    preference: 'Economy, morning flight preferred',
    estBudget: '9000',
    notes: 'Client factory audit at Pune plant; onward cab to Pune needed.',
    status: 'booked',
    createdAt: isoHoursAgo(50),
    approvedAt: isoHoursAgo(30),
    bookedAt: isoHoursAgo(28),
    informedAt: isoHoursAgo(28),
    provider: 'IndiGo',
    bookingRef: 'PNR 6XK2Q9',
    bookingAmount: '8450',
  };
  const requested: TravelRequest = {
    id: uid(),
    refNo: 'TTB-2026-002',
    bookingType: 'Train',
    purpose: 'Official Tour',
    priority: 'Normal',
    travellerName: 'Priya Nair',
    travellerDept: 'Service',
    requesterId: 'demo-priya',
    requesterName: 'Priya Nair',
    requesterEmail: 'priya.nair@savior.local',
    fromPlace: 'New Delhi',
    toPlace: 'Lucknow',
    departDate: isoDaysFromNow(9),
    returnDate: isoDaysFromNow(11),
    travellers: 2,
    preference: 'AC 2-tier, Shatabdi / Tejas',
    estBudget: '4200',
    notes: 'Post-installation site inspection with customer team.',
    status: 'requested',
    createdAt: isoHoursAgo(6),
  };
  const completed: TravelRequest = {
    id: uid(),
    refNo: 'TTB-2026-003',
    bookingType: 'Cab / Local Transport',
    purpose: 'Training',
    priority: 'Urgent',
    travellerName: 'Rohan Verma',
    travellerDept: 'HR',
    requesterId: 'demo-rohan',
    requesterName: 'Rohan Verma',
    requesterEmail: 'rohan.verma@savior.local',
    fromPlace: 'Okhla HQ',
    toPlace: 'Gurugram Training Centre',
    departDate: isoDaysFromNow(-3),
    returnDate: isoDaysFromNow(-3),
    travellers: 4,
    preference: 'Innova / SUV for team pickup',
    estBudget: '3500',
    notes: 'Pickup for new-joiner training batch.',
    status: 'completed',
    createdAt: isoHoursAgo(120),
    approvedAt: isoHoursAgo(110),
    bookedAt: isoHoursAgo(100),
    informedAt: isoHoursAgo(100),
    completedAt: isoHoursAgo(72),
    provider: 'City Cabs Fleet',
    bookingRef: 'CAB-7781',
    bookingAmount: '3200',
  };
  return {
    requests: [requested, booked, completed],
    notifications: [
      {
        id: uid(),
        toUserId: demoRequester.requesterId,
        toEmail: demoRequester.requesterEmail,
        toName: demoRequester.requesterName,
        requestId: booked.id,
        refNo: booked.refNo,
        kind: 'booked',
        title: 'Booking confirmed — Delhi → Mumbai (Flight)',
        body: `Hi Aarav, your tour booking ${booked.refNo} is confirmed. Provider: IndiGo · PNR 6XK2Q9 · Amount ₹8,450. Departure ${fmtDate(
          booked.departDate
        )}. Safe travels!`,
        createdAt: isoHoursAgo(28),
        read: false,
      },
    ],
  };
}

function loadStore(): TravelStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TravelStore;
      if (Array.isArray(parsed.requests) && Array.isArray(parsed.notifications)) return parsed;
    }
  } catch {
    /* fall through to demo seed */
  }
  return seedStore();
}

function notifyFor(
  store: TravelStore,
  req: TravelRequest,
  kind: TravelNotification['kind'],
  title: string,
  body: string
): TravelNotification[] {
  return [
    {
      id: uid(),
      toUserId: req.requesterId,
      toEmail: req.requesterEmail,
      toName: req.requesterName,
      requestId: req.id,
      refNo: req.refNo,
      kind,
      title,
      body,
      createdAt: new Date().toISOString(),
      read: false,
    },
    ...store.notifications,
  ];
}

const inputCls =
  'w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';

interface Draft {
  bookingType: BookingType;
  purpose: string;
  priority: 'Normal' | 'Urgent';
  travellerName: string;
  fromPlace: string;
  toPlace: string;
  departDate: string;
  returnDate: string;
  travellers: string;
  preference: string;
  estBudget: string;
  notes: string;
}

function validateDraft(d: Draft): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.travellerName.trim()) e.travellerName = 'Traveller name is required (yourself or on behalf).';
  if (!d.fromPlace.trim()) e.fromPlace = 'From place is required.';
  if (!d.toPlace.trim()) e.toPlace = 'To place is required.';
  if (!d.departDate) e.departDate = 'Departure date is required.';
  else if (d.departDate < new Date().toISOString().slice(0, 10)) e.departDate = 'Departure date cannot be in the past.';
  if (d.returnDate && d.departDate && d.returnDate < d.departDate) e.returnDate = 'Return date must be on/after departure date.';
  const n = Number(d.travellers);
  if (!d.travellers.trim() || Number.isNaN(n) || n < 1) e.travellers = 'Enter at least 1 traveller.';
  if (d.estBudget.trim() && Number(d.estBudget) < 0) e.estBudget = 'Estimated budget cannot be negative.';
  return e;
}

export function TourTravelBookingPage() {
  const { currentUser } = useSavior();
  const isOps = Boolean(
    currentUser &&
      (currentUser.role === 'tenantadmin' || currentUser.role === 'admin' || currentUser.role === 'approver')
  );

  const [store, setStore] = useState<TravelStore>(loadStore);
  const [activeTab, setActiveTab] = useState<'requests' | 'notifications'>('requests');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [raiseOpen, setRaiseOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    bookingType: 'Flight',
    purpose: 'Official Tour',
    priority: 'Normal',
    travellerName: '',
    fromPlace: '',
    toPlace: '',
    departDate: '',
    returnDate: '',
    travellers: '1',
    preference: '',
    estBudget: '',
    notes: '',
  });
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({});

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [bookProvider, setBookProvider] = useState('');
  const [bookRef, setBookRef] = useState('');
  const [bookAmount, setBookAmount] = useState('');
  const [bookError, setBookError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      /* storage full/blocked in demo — keep working in-memory */
    }
  }, [store]);

  const isMine = (r: TravelRequest) =>
    Boolean(currentUser && (r.requesterId === currentUser.id || r.requesterEmail === currentUser.email));

  const visibleRequests = useMemo(
    () => store.requests.filter((r) => isOps || isMine(r)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store.requests, isOps, currentUser]
  );

  const visibleNotifications = useMemo(
    () =>
      store.notifications
        .filter((n) => isOps || n.toUserId === currentUser?.id || n.toEmail === currentUser?.email)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [store.notifications, isOps, currentUser]
  );

  const myUnread = visibleNotifications.filter(
    (n) => !n.read && (n.toUserId === currentUser?.id || n.toEmail === currentUser?.email)
  ).length;

  const selected = store.requests.find((r) => r.id === selectedId) ?? null;

  const stats = useMemo(
    () => ({
      total: visibleRequests.length,
      pending: visibleRequests.filter((r) => r.status === 'requested').length,
      booked: visibleRequests.filter((r) => r.status === 'booked').length,
      completed: visibleRequests.filter((r) => r.status === 'completed').length,
      spend: visibleRequests.reduce((sum, r) => sum + (Number(r.bookingAmount) || Number(r.estBudget) || 0), 0),
    }),
    [visibleRequests]
  );

  useEffect(() => {
    setRejectReason('');
    setBookProvider('');
    setBookRef('');
    setBookAmount('');
    setBookError('');
  }, [selectedId]);

  const mutateRequest = (
    req: TravelRequest,
    next: Partial<TravelRequest>,
    note?: { kind: TravelNotification['kind']; title: string; body: string }
  ) => {
    const updated: TravelRequest = { ...req, ...next };
    setStore((prev) => ({
      requests: prev.requests.map((r) => (r.id === req.id ? updated : r)),
      notifications: note ? notifyFor(prev, updated, note.kind, note.title, note.body) : prev.notifications,
    }));
    return updated;
  };

  const openRaise = () => {
    setDraft({
      bookingType: 'Flight',
      purpose: 'Official Tour',
      priority: 'Normal',
      travellerName: currentUser?.fullName ?? '',
      fromPlace: '',
      toPlace: '',
      departDate: '',
      returnDate: '',
      travellers: '1',
      preference: '',
      estBudget: '',
      notes: '',
    });
    setDraftErrors({});
    setRaiseOpen(true);
  };

  const handleRaise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const errors = validateDraft(draft);
    setDraftErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const seq = store.requests.length + 1;
    const req: TravelRequest = {
      id: uid(),
      refNo: `TTB-2026-${String(seq).padStart(3, '0')}`,
      bookingType: draft.bookingType,
      purpose: draft.purpose,
      priority: draft.priority,
      travellerName: draft.travellerName.trim(),
      travellerDept: currentUser.department || '—',
      requesterId: currentUser.id,
      requesterName: currentUser.fullName,
      requesterEmail: currentUser.email,
      fromPlace: draft.fromPlace.trim(),
      toPlace: draft.toPlace.trim(),
      departDate: draft.departDate,
      returnDate: draft.returnDate || draft.departDate,
      travellers: Number(draft.travellers),
      preference: draft.preference.trim(),
      estBudget: draft.estBudget.trim(),
      notes: draft.notes.trim(),
      status: 'requested',
      createdAt: new Date().toISOString(),
    };
    setStore((prev) => ({ ...prev, requests: [req, ...prev.requests] }));
    setRaiseOpen(false);
    setBanner({
      kind: 'ok',
      text: `Request ${req.refNo} raised for ${req.travellerName} (${req.fromPlace} → ${req.toPlace}). It is with the approver — you will be informed here as soon as the booking is confirmed.`,
    });
  };

  const handleApprove = (req: TravelRequest) => {
    mutateRequest(
      req,
      { status: 'approved', approvedAt: new Date().toISOString() },
      {
        kind: 'approved',
        title: `Request approved — ${req.refNo}`,
        body: `Hi ${req.requesterName}, your tour request ${req.refNo} (${req.fromPlace} → ${req.toPlace}) is approved. Booking is in progress — you will be informed once it is confirmed.`,
      }
    );
    setBanner({ kind: 'ok', text: `${req.refNo} approved. Requester ${req.requesterName} informed.` });
  };

  const handleReject = (req: TravelRequest) => {
    if (!rejectReason.trim()) {
      setBanner({ kind: 'err', text: 'Enter a rejection reason so the requester knows why.' });
      return;
    }
    mutateRequest(
      req,
      { status: 'rejected', rejectedAt: new Date().toISOString(), rejectReason: rejectReason.trim() },
      {
        kind: 'rejected',
        title: `Request rejected — ${req.refNo}`,
        body: `Hi ${req.requesterName}, your tour request ${req.refNo} could not be approved. Reason: ${rejectReason.trim()}. Please raise a fresh request if needed.`,
      }
    );
    setBanner({ kind: 'ok', text: `${req.refNo} rejected — ${req.requesterName} informed with the reason.` });
  };

  const handleConfirmBooking = (req: TravelRequest) => {
    if (!bookProvider.trim() || !bookRef.trim()) {
      setBookError('Provider and booking reference / PNR are required to confirm the booking.');
      return;
    }
    const now = new Date().toISOString();
    mutateRequest(
      req,
      {
        status: 'booked',
        bookedAt: now,
        informedAt: now,
        provider: bookProvider.trim(),
        bookingRef: bookRef.trim(),
        bookingAmount: bookAmount.trim(),
      },
      {
        kind: 'booked',
        title: `Booking confirmed — ${req.fromPlace} → ${req.toPlace} (${req.bookingType})`,
        body: `Hi ${req.requesterName}, your booking ${req.refNo} is confirmed. Provider: ${bookProvider.trim()} · Reference: ${bookRef.trim()}${
          bookAmount.trim() ? ` · Amount ₹${Number(bookAmount).toLocaleString('en-IN')}` : ''
        }. Travel on ${fmtDate(req.departDate)}${req.returnDate !== req.departDate ? `, return ${fmtDate(req.returnDate)}` : ''} for ${req.travellerName}. Safe travels!`,
      }
    );
    setBanner({
      kind: 'ok',
      text: `Booking ${bookRef.trim()} confirmed for ${req.refNo} — ${req.requesterName} has been informed (in-app alert; email/SMS arrives with the backend phase).`,
    });
  };

  const handleComplete = (req: TravelRequest) => {
    mutateRequest(req, { status: 'completed', completedAt: new Date().toISOString() });
    setBanner({ kind: 'ok', text: `${req.refNo} marked completed. Trip closed.` });
  };

  const handleCancel = (req: TravelRequest) => {
    if (!window.confirm(`Cancel request ${req.refNo} raised by ${req.requesterName}?`)) return;
    const isOwn = isMine(req);
    mutateRequest(
      req,
      { status: 'cancelled', cancelledAt: new Date().toISOString() },
      isOwn
        ? undefined
        : {
            kind: 'cancelled',
            title: `Request cancelled — ${req.refNo}`,
            body: `Hi ${req.requesterName}, tour request ${req.refNo} (${req.fromPlace} → ${req.toPlace}) was cancelled by Admin. Please contact the travel desk if this was unexpected.`,
          }
    );
    setSelectedId(null);
    setBanner({ kind: 'ok', text: `${req.refNo} cancelled.` });
  };

  const markRead = (id: string) => {
    setStore((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllRead = () => {
    setStore((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.toUserId === currentUser?.id || n.toEmail === currentUser?.email ? { ...n, read: true } : n
      ),
    }));
  };

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center max-w-lg mx-auto">
          <h2 className="text-headline-lg text-on-surface">Employee Sign-In Required</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            Tour &amp; Travel Booking is for signed-in employees. Sign in via the Employee Zone to raise a
            booking request and track approvals.
          </p>
          <Link
            to="/employee-zone"
            className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors"
          >
            Go to Employee Zone
          </Link>
        </div>
      </div>
    );
  }

  const typeHint = BOOKING_TYPES.find((t) => t.value === draft.bookingType)?.hint ?? '';

  return (
    <div className="max-w-7xl mx-auto px-page-margin py-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-sm text-tertiary">HRMS · TOUR &amp; TRAVEL BOOKING</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Tour &amp; Travel Booking
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Employees raise travel, stay, cab &amp; gate-entry requests — approver approves, travel desk books,
            and the requester is informed the moment the booking is confirmed.
          </p>
          <p className="font-mono text-mono-sm text-on-surface-variant mt-1">
            Frontend-first demo · data saved in this browser · backend API + email/SMS alerts in the next phase
          </p>
        </div>
        <button
          type="button"
          onClick={openRaise}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add_circle
          </span>
          Raise Booking Request
        </button>
      </div>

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

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-gutter-md mb-gutter-lg">
        {[
          { label: isOps ? 'All Requests' : 'My Requests', value: stats.total, icon: 'receipt_long', cls: 'text-primary' },
          { label: 'Awaiting Approval', value: stats.pending, icon: 'hourglass_top', cls: 'text-warning' },
          { label: 'Booked & Informed', value: stats.booked, icon: 'check_circle', cls: 'text-success' },
          { label: 'Completed Trips', value: stats.completed, icon: 'done_all', cls: 'text-on-surface-variant' },
          { label: 'Booked / Est. Spend', value: `₹${stats.spend.toLocaleString('en-IN')}`, icon: 'payments', cls: 'text-primary' },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md flex items-center gap-3"
          >
            <span className={`material-symbols-outlined text-title-lg ${s.cls}`} aria-hidden="true">
              {s.icon}
            </span>
            <div>
              <p className="font-headline text-title-md text-on-surface tabular-nums">{s.value}</p>
              <p className="font-label text-label-sm text-on-surface-variant">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 mb-gutter-lg border-b border-outline-variant">
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2.5 rounded-lg font-label text-label-md transition-colors border-b-2 ${
            activeTab === 'requests'
              ? 'border-primary text-primary bg-primary/10'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
          }`}
        >
          Booking Requests
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notifications')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-label text-label-md transition-colors border-b-2 ${
            activeTab === 'notifications'
              ? 'border-primary text-primary bg-primary/10'
              : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
          }`}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            notifications
          </span>
          {isOps ? 'Requester Alerts' : 'My Alerts'}
          {myUnread > 0 && (
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-error text-on-error font-mono text-mono-sm tabular-nums">
              {myUnread}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'requests' && (
        <CentralDataGrid<TravelRequest>
          title={isOps ? 'All Tour & Travel Requests' : 'My Tour & Travel Requests'}
          subtitle={`${visibleRequests.length} request${visibleRequests.length === 1 ? '' : 's'} · Raise → Approve → Book → Inform → Complete`}
          icon="flight_takeoff"
          columns={[
            {
              key: 'traveller',
              title: 'Traveller',
              accessor: (r) => `${r.travellerName} ${r.bookingType} ${r.refNo}`,
              render: (r) => (
                <span className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                    {BOOKING_TYPES.find((t) => t.value === r.bookingType)?.icon ?? 'luggage'}
                  </span>
                  <span>
                    <span className="block font-label text-label-md text-on-surface">{r.travellerName}</span>
                    <span className="block font-mono text-mono-sm text-on-surface-variant">
                      {r.refNo} · {r.bookingType}
                      {r.priority === 'Urgent' ? ' · Urgent' : ''}
                    </span>
                  </span>
                </span>
              ),
            },
            {
              key: 'route',
              title: 'Route',
              accessor: (r) => `${r.fromPlace} ${r.toPlace}`,
              render: (r) => (
                <span className="font-body text-body-md text-on-surface">
                  {r.fromPlace} <span className="text-primary">→</span> {r.toPlace}
                </span>
              ),
            },
            {
              key: 'dates',
              title: 'Travel Dates',
              accessor: (r) => r.departDate,
              render: (r) => (
                <span className="font-body text-body-md text-on-surface-variant whitespace-nowrap">
                  {fmtDate(r.departDate)}
                  {r.returnDate !== r.departDate ? ` → ${fmtDate(r.returnDate)}` : ''}
                </span>
              ),
            },
            {
              key: 'travellers',
              title: 'Travellers',
              accessor: (r) => r.travellers,
              align: 'center',
              render: (r) => <span className="font-mono tabular-nums text-on-surface">{r.travellers}</span>,
            },
            {
              key: 'budget',
              title: 'Amount (₹)',
              accessor: (r) => Number(r.bookingAmount || r.estBudget) || 0,
              align: 'right',
              render: (r) => (
                <span className="font-mono tabular-nums text-on-surface">
                  {r.bookingAmount || r.estBudget ? `₹${Number(r.bookingAmount || r.estBudget).toLocaleString('en-IN')}` : '—'}
                  {r.bookingAmount ? <span className="block font-mono text-mono-sm text-on-surface-variant">booked</span> : null}
                </span>
              ),
            },
            {
              key: 'status',
              title: 'Status',
              accessor: (r) => STATUS_META[r.status].label,
              render: (r) => (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full font-label text-label-sm ${STATUS_META[r.status].cls}`}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    {STATUS_META[r.status].icon}
                  </span>
                  {STATUS_META[r.status].label}
                </span>
              ),
            },
          ]}
          rows={visibleRequests}
          rowKey={(r) => r.id}
          onAdd={openRaise}
          addLabel="Raise Booking Request"
          onView={(r) => setSelectedId(r.id)}
          emptyTitle="No booking requests yet"
          emptyText="Raise the first tour / travel booking request — it will go to the approver, and the requester is informed as soon as the booking is confirmed."
          searchPlaceholder="Search traveller, route, type, status…"
        />
      )}

      {activeTab === 'notifications' && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md border-b border-outline-variant">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
                notifications_active
              </span>
              <div>
                <h2 className="font-headline text-title-md text-on-surface">
                  {isOps ? 'Alerts Sent to Requesters' : 'My Booking Alerts'}
                </h2>
                <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {visibleNotifications.length} alert{visibleNotifications.length === 1 ? '' : 's'} · the
                  requester who raised the request is informed here the moment booking is confirmed
                </p>
              </div>
            </div>
            {myUnread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="px-4 py-2 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                Mark all read
              </button>
            )}
          </div>
          {visibleNotifications.length === 0 ? (
            <div className="p-gutter-xl text-center">
              <span className="material-symbols-outlined text-on-surface-variant text-headline-md" aria-hidden="true">
                notifications_off
              </span>
              <h3 className="font-headline text-title-md text-on-surface mt-gutter-md">No alerts yet</h3>
              <p className="font-body text-body-md text-on-surface-variant mt-2">
                Approval, booking confirmation, rejection and cancellation alerts will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-outline-variant/60">
              {visibleNotifications.map((n) => {
                const mine = n.toUserId === currentUser.id || n.toEmail === currentUser.email;
                return (
                  <li key={n.id} className={`flex gap-3 px-gutter-lg py-4 ${!n.read && mine ? 'bg-primary/5' : ''}`}>
                    <span
                      className={`material-symbols-outlined text-title-md shrink-0 mt-0.5 ${
                        n.kind === 'booked'
                          ? 'text-success'
                          : n.kind === 'rejected'
                            ? 'text-error'
                            : n.kind === 'approved'
                              ? 'text-primary'
                              : 'text-on-surface-variant'
                      }`}
                      aria-hidden="true"
                    >
                      {n.kind === 'booked' ? 'check_circle' : n.kind === 'rejected' ? 'cancel' : n.kind === 'approved' ? 'how_to_reg' : 'block'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-label text-label-md text-on-surface">
                        {n.title}
                        {!n.read && mine && <span className="ml-2 px-1.5 py-0.5 rounded-full bg-primary text-on-primary font-mono text-mono-sm">NEW</span>}
                      </p>
                      <p className="font-body text-body-md text-on-surface-variant mt-0.5">{n.body}</p>
                      <p className="font-mono text-mono-sm text-on-surface-variant mt-1">
                        {fmtDateTime(n.createdAt)} · To: {n.toName} ({n.toEmail})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedId(n.requestId)}
                      className="shrink-0 self-start px-3 py-1.5 rounded-md border border-outline-variant font-label text-label-sm text-on-surface hover:border-primary hover:text-primary transition-colors"
                    >
                      View Request
                    </button>
                    {!n.read && mine && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        className="shrink-0 self-start px-3 py-1.5 rounded-md border border-outline-variant font-label text-label-sm text-on-surface-variant hover:border-primary hover:text-primary transition-colors"
                      >
                        Mark read
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Raise request modal */}
      {raiseOpen && (
        <GridModal title="Raise Tour & Travel Booking Request" icon="flight_takeoff" onClose={() => setRaiseOpen(false)} wide>
          <form onSubmit={handleRaise} noValidate>
            <p className="font-body text-body-md text-on-surface-variant mb-gutter-md">
              Raised by <span className="text-on-surface font-label">{currentUser.fullName}</span> (
              {currentUser.email}){currentUser.department ? ` · ${currentUser.department}` : ''}. On approval, the
              travel desk books and <span className="text-on-surface font-label">you are informed here</span> with
              the provider &amp; PNR/reference.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <div className="space-y-2 md:col-span-2">
                <label className={labelCls}>
                  Booking Type <span className="text-error">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {BOOKING_TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setDraft({ ...draft, bookingType: t.value })}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border font-label text-label-md transition-colors ${
                        draft.bookingType === t.value
                          ? 'border-primary text-primary bg-primary/10'
                          : 'border-outline-variant text-on-surface-variant hover:border-primary hover:text-on-surface'
                      }`}
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        {t.icon}
                      </span>
                      {t.value}
                    </button>
                  ))}
                </div>
                <p className="font-mono text-mono-sm text-on-surface-variant">{typeHint}</p>
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-traveller">
                  Traveller Name (self / on behalf) <span className="text-error">*</span>
                </label>
                <input
                  id="tt-traveller"
                  type="text"
                  maxLength={100}
                  value={draft.travellerName}
                  onChange={(e) => setDraft({ ...draft, travellerName: e.target.value })}
                  placeholder="e.g., Aarav Mehta"
                  className={inputCls}
                />
                {draftErrors.travellerName && <p className="font-body text-body-sm text-error">{draftErrors.travellerName}</p>}
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-purpose">
                  Purpose
                </label>
                <select
                  id="tt-purpose"
                  value={draft.purpose}
                  onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
                  className={inputCls}
                >
                  {['Official Tour', 'Client Visit', 'Training', 'Conference / Event', 'Interview Calling', 'Site Work / Installation', 'Other'].map(
                    (p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-from">
                  From <span className="text-error">*</span>
                </label>
                <input
                  id="tt-from"
                  type="text"
                  maxLength={80}
                  value={draft.fromPlace}
                  onChange={(e) => setDraft({ ...draft, fromPlace: e.target.value })}
                  placeholder="e.g., Delhi (DEL) / Okhla HQ"
                  className={inputCls}
                />
                {draftErrors.fromPlace && <p className="font-body text-body-sm text-error">{draftErrors.fromPlace}</p>}
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-to">
                  To <span className="text-error">*</span>
                </label>
                <input
                  id="tt-to"
                  type="text"
                  maxLength={80}
                  value={draft.toPlace}
                  onChange={(e) => setDraft({ ...draft, toPlace: e.target.value })}
                  placeholder="e.g., Mumbai (BOM) / Gurugram"
                  className={inputCls}
                />
                {draftErrors.toPlace && <p className="font-body text-body-sm text-error">{draftErrors.toPlace}</p>}
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-depart">
                  Departure Date <span className="text-error">*</span>
                </label>
                <input
                  id="tt-depart"
                  type="date"
                  value={draft.departDate}
                  onChange={(e) => setDraft({ ...draft, departDate: e.target.value })}
                  className={inputCls}
                />
                {draftErrors.departDate && <p className="font-body text-body-sm text-error">{draftErrors.departDate}</p>}
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-return">
                  Return Date
                </label>
                <input
                  id="tt-return"
                  type="date"
                  value={draft.returnDate}
                  min={draft.departDate || undefined}
                  onChange={(e) => setDraft({ ...draft, returnDate: e.target.value })}
                  className={inputCls}
                />
                {draftErrors.returnDate && <p className="font-body text-body-sm text-error">{draftErrors.returnDate}</p>}
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-count">
                  No. of Travellers <span className="text-error">*</span>
                </label>
                <input
                  id="tt-count"
                  type="number"
                  min={1}
                  max={50}
                  value={draft.travellers}
                  onChange={(e) => setDraft({ ...draft, travellers: e.target.value })}
                  className={inputCls}
                />
                {draftErrors.travellers && <p className="font-body text-body-sm text-error">{draftErrors.travellers}</p>}
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-priority">
                  Priority
                </label>
                <select
                  id="tt-priority"
                  value={draft.priority}
                  onChange={(e) => setDraft({ ...draft, priority: e.target.value as Draft['priority'] })}
                  className={inputCls}
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-budget">
                  Estimated Budget (₹)
                </label>
                <input
                  id="tt-budget"
                  type="number"
                  min={0}
                  value={draft.estBudget}
                  onChange={(e) => setDraft({ ...draft, estBudget: e.target.value })}
                  placeholder="e.g., 9000"
                  className={inputCls}
                />
                {draftErrors.estBudget && <p className="font-body text-body-sm text-error">{draftErrors.estBudget}</p>}
              </div>

              <div className="space-y-2">
                <label className={labelCls} htmlFor="tt-pref">
                  Preference (class / provider / timing)
                </label>
                <input
                  id="tt-pref"
                  type="text"
                  maxLength={120}
                  value={draft.preference}
                  onChange={(e) => setDraft({ ...draft, preference: e.target.value })}
                  placeholder="e.g., Economy morning flight, AC 2-tier train"
                  className={inputCls}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className={labelCls} htmlFor="tt-notes">
                  Trip Notes / Itinerary Details
                </label>
                <textarea
                  id="tt-notes"
                  rows={3}
                  maxLength={600}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Purpose of travel, meeting / site details, onward cab or stay needed…"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-gutter-md">
              <button
                type="button"
                onClick={() => setRaiseOpen(false)}
                className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors"
              >
                Raise Request
              </button>
            </div>
          </form>
        </GridModal>
      )}

      {/* Request detail / ops actions modal */}
      {selected && (
        <GridModal
          title={`${selected.refNo} · ${selected.bookingType}`}
          subtitle={`${selected.fromPlace} → ${selected.toPlace}`}
          icon={BOOKING_TYPES.find((t) => t.value === selected.bookingType)?.icon ?? 'luggage'}
          onClose={() => setSelectedId(null)}
          wide
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
            {[
              ['Traveller', selected.travellerName],
              ['Raised By (requester)', `${selected.requesterName} · ${selected.requesterEmail}`],
              ['Department', selected.travellerDept],
              ['Purpose', selected.purpose],
              ['Travel Dates', `${fmtDate(selected.departDate)}${selected.returnDate !== selected.departDate ? ` → ${fmtDate(selected.returnDate)}` : ''}`],
              ['Travellers', String(selected.travellers)],
              ['Priority', selected.priority],
              ['Preference', selected.preference || '—'],
              ['Estimated Budget', selected.estBudget ? `₹${Number(selected.estBudget).toLocaleString('en-IN')}` : '—'],
              ['Booked Amount', selected.bookingAmount ? `₹${Number(selected.bookingAmount).toLocaleString('en-IN')}` : '—'],
              ['Provider', selected.provider || '—'],
              ['Booking Ref / PNR', selected.bookingRef || '—'],
              ['Status', STATUS_META[selected.status].label],
              ['Raised On', fmtDateTime(selected.createdAt)],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>

          {selected.notes && (
            <div className="mb-gutter-lg">
              <p className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide mb-1">Trip Notes</p>
              <p className="font-body text-body-md text-on-surface">{selected.notes}</p>
            </div>
          )}

          {selected.rejectReason && (
            <p className="font-body text-body-md text-error mb-gutter-lg">Rejection reason: {selected.rejectReason}</p>
          )}

          {/* Timeline */}
          <div className="mb-gutter-lg">
            <p className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide mb-2">Progress</p>
            <ol className="space-y-1.5 font-body text-body-md text-on-surface-variant">
              <li>✓ Raised by {selected.requesterName} — {fmtDateTime(selected.createdAt)}</li>
              <li className={selected.approvedAt ? 'text-on-surface' : ''}>
                {selected.approvedAt ? `✓ Approved — ${fmtDateTime(selected.approvedAt)}` : '○ Awaiting approval'}
              </li>
              <li className={selected.bookedAt ? 'text-on-surface' : ''}>
                {selected.bookedAt
                  ? `✓ Booked (${selected.provider} · ${selected.bookingRef}) — ${fmtDateTime(selected.bookedAt)}`
                  : '○ Booking pending with travel desk'}
              </li>
              <li className={selected.informedAt ? 'text-success' : ''}>
                {selected.informedAt
                  ? `✓ Requester informed — ${fmtDateTime(selected.informedAt)}`
                  : '○ Requester will be informed once booking is confirmed'}
              </li>
              <li className={selected.completedAt ? 'text-on-surface' : ''}>
                {selected.completedAt ? `✓ Trip completed — ${fmtDateTime(selected.completedAt)}` : '○ Trip completion pending'}
              </li>
              {selected.rejectedAt && <li className="text-error">✕ Rejected — {fmtDateTime(selected.rejectedAt)}</li>}
              {selected.cancelledAt && <li className="text-on-surface-variant">✕ Cancelled — {fmtDateTime(selected.cancelledAt)}</li>}
            </ol>
          </div>

          {/* Ops: approve / reject */}
          {isOps && selected.status === 'requested' && (
            <div className="border-t border-outline-variant pt-gutter-md mb-gutter-md">
              <p className="font-label text-label-md text-on-surface mb-2">Approver Actions</p>
              <div className="flex flex-col gap-2">
                <textarea
                  rows={2}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Rejection reason (required to reject — shared with requester)…"
                  className={inputCls}
                  aria-label="Rejection reason"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleReject(selected)}
                    className="px-4 py-2.5 rounded-md border border-error text-error font-label text-label-md hover:bg-error-container transition-colors"
                  >
                    Reject Request
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprove(selected)}
                    className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                  >
                    Approve Request
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Ops: confirm booking & inform requester */}
          {isOps && selected.status === 'approved' && (
            <div className="border-t border-outline-variant pt-gutter-md mb-gutter-md">
              <p className="font-label text-label-md text-on-surface mb-1">Confirm Booking &amp; Inform Requester</p>
              <p className="font-body text-body-md text-on-surface-variant mb-3">
                Enter the completed booking — {selected.requesterName} is informed instantly in their Alerts with
                these details.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                <div className="space-y-2">
                  <label className={labelCls} htmlFor="tt-provider">
                    Provider <span className="text-error">*</span>
                  </label>
                  <input
                    id="tt-provider"
                    type="text"
                    maxLength={80}
                    value={bookProvider}
                    onChange={(e) => setBookProvider(e.target.value)}
                    placeholder="e.g., IndiGo / IRCTC / OYO"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <label className={labelCls} htmlFor="tt-bookref">
                    PNR / Booking Reference <span className="text-error">*</span>
                  </label>
                  <input
                    id="tt-bookref"
                    type="text"
                    maxLength={60}
                    value={bookRef}
                    onChange={(e) => setBookRef(e.target.value)}
                    placeholder="e.g., PNR 6XK2Q9"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-2">
                  <label className={labelCls} htmlFor="tt-bookamt">
                    Booked Amount (₹)
                  </label>
                  <input
                    id="tt-bookamt"
                    type="number"
                    min={0}
                    value={bookAmount}
                    onChange={(e) => setBookAmount(e.target.value)}
                    placeholder="e.g., 8450"
                    className={inputCls}
                  />
                </div>
              </div>
              {bookError && <p className="font-body text-body-sm text-error mt-2">{bookError}</p>}
              <div className="flex justify-end pt-gutter-md">
                <button
                  type="button"
                  onClick={() => handleConfirmBooking(selected)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-success text-on-success font-label text-label-md hover:opacity-90 transition-opacity"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    notifications_active
                  </span>
                  Confirm Booking &amp; Inform {selected.requesterName.split(' ')[0]}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-gutter-md">
            <div>
              {(selected.status === 'requested' || selected.status === 'approved' || selected.status === 'booked') &&
                (isOps || isMine(selected)) && (
                  <button
                    type="button"
                    onClick={() => handleCancel(selected)}
                    className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface-variant hover:border-error hover:text-error transition-colors"
                  >
                    Cancel Request
                  </button>
                )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                Close
              </button>
              {isOps && selected.status === 'booked' && (
                <button
                  type="button"
                  onClick={() => {
                    handleComplete(selected);
                    setSelectedId(null);
                  }}
                  className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                >
                  Mark Trip Completed
                </button>
              )}
            </div>
          </div>
        </GridModal>
      )}
    </div>
  );
}
