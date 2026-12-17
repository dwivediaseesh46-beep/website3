import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSavior, AiMode, CopilotRecommendedAction } from '../context/SaviorContext';

const MODE_TABS: { id: AiMode; label: string }[] = [
  { id: 'all-in-one', label: 'All-in-One' },
  { id: 'recommend', label: 'Hardware Fit' },
  { id: 'demo', label: 'Book Demo' },
  { id: 'amc', label: 'AMC Desk' },
];

const DEFAULT_QUICK_SUGGESTIONS = [
  'Quote for 250 employees across 2 offices',
  'Compare Face Recognition (FT2xx) vs Industrial IP65 readers',
  'How do I troubleshoot a SAVIOR reader showing Offline or not syncing punches?',
  'Does SAVIOR integrate with SAP, Oracle, Tally, Zoho People, or custom ERPs via API?',
];

const INTENT_LABELS: Record<string, string> = {
  greeting: 'WELCOME DESK',
  sales_sizing: 'BOM & SIZING',
  sales_commercial: 'SALES & PROCUREMENT',
  sales_demo: 'DEMO & POC',
  hardware_advisory: 'HARDWARE ADVISORY',
  support_troubleshoot: 'TECHNICAL DIAGNOSTICS',
  amc_sla: 'SUPPORT & AMC SLA',
  integration_api: 'ERP & API SYNC',
  knowledge_base: 'ENTERPRISE KB',
  general: 'SAVIOR ADVISOR',
};

function renderFormattedLine(line: string, idx: number) {
  const trimmed = line.trim();
  if (!trimmed) {
    return <div key={`sp-${idx}`} className="h-1.5" />;
  }

  // Numbered list: "1. Label: detail" or "1. sentence"
  const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
  if (numMatch) {
    const [, num, body] = numMatch;
    const colonIdx = body.indexOf(':');
    const hasLabel = colonIdx > 0 && colonIdx < 48;
    return (
      <div key={`n-${idx}`} className="flex items-start gap-2 pl-0.5">
        <span className="font-mono text-mono-xs font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
          {num}
        </span>
        <span className="font-body text-body-sm text-on-surface leading-relaxed">
          {hasLabel ? (
            <>
              <strong className="font-semibold text-on-surface">{body.slice(0, colonIdx + 1)}</strong>
              {body.slice(colonIdx + 1)}
            </>
          ) : (
            body
          )}
        </span>
      </div>
    );
  }

  // Bullet point: "• Label: detail" or "• Label — detail"
  const bulletMatch = trimmed.match(/^[•\-]\s+(.*)$/);
  if (bulletMatch) {
    const body = bulletMatch[1];
    const sepMatch = body.match(/^([^:—]{2,42})([:—])\s*(.+)$/);
    return (
      <div key={`b-${idx}`} className="flex items-start gap-2 pl-1">
        <span className="text-primary font-bold leading-relaxed shrink-0" aria-hidden="true">
          •
        </span>
        <span className="font-body text-body-sm text-on-surface leading-relaxed">
          {sepMatch ? (
            <>
              <strong className="font-semibold text-on-surface">{sepMatch[1]}</strong>
              {sepMatch[2]} {sepMatch[3]}
            </>
          ) : (
            body
          )}
        </span>
      </div>
    );
  }

  // Indented sub-step "Next Step: ..."
  const leadColonIdx = trimmed.indexOf(':');
  if (leadColonIdx > 0 && leadColonIdx < 44 && !trimmed.startsWith('http')) {
    return (
      <p key={`p-${idx}`} className="font-body text-body-sm text-on-surface leading-relaxed">
        <strong className="font-semibold text-on-surface">{trimmed.slice(0, leadColonIdx + 1)}</strong>
        {trimmed.slice(leadColonIdx + 1)}
      </p>
    );
  }

  return (
    <p key={`p-${idx}`} className="font-body text-body-sm text-on-surface leading-relaxed">
      {trimmed}
    </p>
  );
}

function FormattedCopilotBody({ text }: { text: string }) {
  const lines = text.split('\n');
  return <div className="flex flex-col gap-1.5">{lines.map((line, i) => renderFormattedLine(line, i))}</div>;
}

export function AiCopilotDrawer() {
  const navigate = useNavigate();
  const {
    aiDrawerOpen,
    aiMode,
    aiMessages,
    aiLoading,
    openAiDrawer,
    closeAiDrawer,
    setAiMode,
    sendAiMessage,
    resetAiChat,
    transferAiToCrm,
  } = useSavior();

  const [input, setInput] = useState('');
  const [quickSuggestions, setQuickSuggestions] = useState<string[]>(DEFAULT_QUICK_SUGGESTIONS);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showEstimator, setShowEstimator] = useState(false);
  const [estStaff, setEstStaff] = useState('250');
  const [estSites, setEstSites] = useState('2');
  const [estEnv, setEstEnv] = useState<'office' | 'factory'>('office');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages, aiLoading, aiDrawerOpen]);

  useEffect(() => {
    if (!aiDrawerOpen) return;
    let active = true;
    fetch('/api/v3/copilot-qa/suggestions')
      .then((res) => (res.ok ? res.json() : null))
      .then((envelope: { data?: { suggestions?: Array<{ question: string }> } } | null) => {
        if (!active) return;
        const rows = envelope?.data?.suggestions;
        if (Array.isArray(rows) && rows.length > 0) {
          setQuickSuggestions(rows.slice(0, 6).map((r) => r.question));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [aiDrawerOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || aiLoading) return;
    const text = input;
    setInput('');
    await sendAiMessage(text);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      /* clipboard permission ignored */
    }
  };

  const handleRecommendedAction = (action: CopilotRecommendedAction) => {
    if (action.kind === 'crm') {
      transferAiToCrm();
      return;
    }
    if (action.kind === 'route') {
      closeAiDrawer();
      navigate(action.target);
      return;
    }
    void sendAiMessage(action.target);
  };

  const runEstimator = () => {
    setShowEstimator(false);
    setAiMode('recommend');
    const siteLabel = Number(estSites) === 1 ? 'office' : estEnv === 'factory' ? 'factories' : 'offices';
    const envPhrase = estEnv === 'factory' ? 'with CLMS contractor gate access' : 'with Time Office & Access Control';
    void sendAiMessage(`Quote for ${estStaff} employees across ${estSites} ${siteLabel} ${envPhrase}`);
  };

  const lastMessageId = aiMessages[aiMessages.length - 1]?.id;

  return (
    <>
      {!aiDrawerOpen && (
        <button
          id="ai-fab"
          type="button"
          onClick={() => openAiDrawer('all-in-one')}
          aria-label="Open SAVIOR AI Copilot"
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 px-5 py-3 rounded-lg bg-inverse-surface text-inverse-on-surface border border-white/15 shadow-xl hover:bg-primary hover:text-on-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-title-md text-inverse-primary" aria-hidden="true">
            auto_awesome
          </span>
          <span className="font-label text-label-lg whitespace-nowrap">SAVIOR Sales &amp; Support AI</span>
        </button>
      )}

      {aiDrawerOpen && (
        <aside
          id="ai-drawer"
          role="dialog"
          aria-label="SAVIOR AI Copilot"
          className="fixed bottom-5 right-5 z-50 w-[440px] max-w-[calc(100vw-2rem)] bg-surface-container-lowest border border-outline-variant rounded-xl shadow-2xl flex flex-col overflow-hidden"
        >
          <header className="bg-inverse-surface text-inverse-on-surface px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-primary text-on-primary shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  support_agent
                </span>
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-title-md leading-tight truncate">
                  SAVIOR Enterprise Advisor
                </span>
                <span className="font-mono text-mono-xs text-inverse-primary truncate">
                  Sales Sizing · Commercial PO · 4-Hr AMC Desk
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={resetAiChat}
                title="Start new conversation"
                aria-label="Start new conversation"
                className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-white/10 text-inverse-on-surface hover:bg-white/20 transition-colors"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  refresh
                </span>
              </button>
              <button
                type="button"
                onClick={closeAiDrawer}
                aria-label="Close SAVIOR AI Copilot"
                className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-white/10 text-inverse-on-surface hover:bg-white/20 transition-colors"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </header>

          <div className="px-gutter-md py-2 bg-surface-container-low border-b border-outline-variant flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {MODE_TABS.map((tab) => {
                const active = aiMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAiMode(tab.id)}
                    className={`px-2.5 py-1.5 rounded-md font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowEstimator((v) => !v)}
              aria-expanded={showEstimator}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                showEstimator
                  ? 'bg-secondary-container border-primary text-on-secondary-container'
                  : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary'
              }`}
            >
              <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                calculate
              </span>
              <span>Sizer</span>
            </button>
          </div>

          {showEstimator && (
            <div className="p-3 bg-surface-container-low border-b border-outline-variant flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-surface uppercase tracking-wide">
                  Quick Sales Deployment Estimator
                </span>
                <button
                  type="button"
                  onClick={() => setShowEstimator(false)}
                  className="font-label text-label-sm text-on-surface-variant hover:text-on-surface"
                >
                  Hide
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="est-staff" className="block font-mono text-mono-xs text-on-surface-variant mb-1">
                    Employees
                  </label>
                  <select
                    id="est-staff"
                    value={estStaff}
                    onChange={(e) => setEstStaff(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-2 py-1.5 font-body text-body-sm text-on-surface"
                  >
                    <option value="50">50</option>
                    <option value="150">150</option>
                    <option value="250">250</option>
                    <option value="500">500</option>
                    <option value="1000">1,000+</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="est-sites" className="block font-mono text-mono-xs text-on-surface-variant mb-1">
                    Locations
                  </label>
                  <select
                    id="est-sites"
                    value={estSites}
                    onChange={(e) => setEstSites(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface px-2 py-1.5 font-body text-body-sm text-on-surface"
                  >
                    <option value="1">1 Site</option>
                    <option value="2">2 Sites</option>
                    <option value="5">5 Sites</option>
                    <option value="10">10+ Sites</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="est-env" className="block font-mono text-mono-xs text-on-surface-variant mb-1">
                    Site Type
                  </label>
                  <select
                    id="est-env"
                    value={estEnv}
                    onChange={(e) => setEstEnv(e.target.value as 'office' | 'factory')}
                    className="w-full rounded-md border border-outline-variant bg-surface px-2 py-1.5 font-body text-body-sm text-on-surface"
                  >
                    <option value="office">Corporate Office</option>
                    <option value="factory">Factory / Plant</option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={runEstimator}
                className="w-full py-1.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
              >
                Generate Hardware &amp; Software BOM Estimate
              </button>
            </div>
          )}

          <div
            id="ai-messages"
            className="p-gutter-md flex flex-col gap-3 max-h-[min(54vh,390px)] overflow-y-auto bg-surface"
          >
            {aiMessages.map((msg) => {
              const isLatest = msg.id === lastMessageId;
              const badgeText = msg.intentCategory
                ? INTENT_LABELS[msg.intentCategory] || 'SAVIOR ADVISOR'
                : 'SAVIOR ADVISOR';

              return msg.sender === 'user' ? (
                <div
                  key={msg.id}
                  className="self-end bg-primary text-on-primary rounded-lg px-3.5 py-2.5 max-w-[85%] font-body text-body-sm shadow-sm"
                >
                  {msg.text}
                </div>
              ) : (
                <div key={msg.id} className="flex flex-col gap-2 max-w-[96%]">
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-3.5 flex flex-col gap-2 shadow-xs">
                    <div className="flex items-center justify-between gap-2 border-b border-outline-variant/60 pb-1.5">
                      <span className="font-mono text-mono-xs text-primary font-medium uppercase tracking-wide">
                        {badgeText}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.text)}
                        title="Copy answer"
                        aria-label="Copy answer"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors font-mono text-mono-xs"
                      >
                        <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                          {copiedId === msg.id ? 'check' : 'content_copy'}
                        </span>
                        <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <FormattedCopilotBody text={msg.text} />

                    {isLatest && msg.recommendedActions && msg.recommendedActions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-outline-variant/60">
                        {msg.recommendedActions.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => handleRecommendedAction(act)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-label text-label-sm transition-colors ${
                              act.kind === 'crm'
                                ? 'bg-primary text-on-primary hover:bg-primary-container'
                                : 'bg-secondary-container text-on-secondary-container hover:bg-primary hover:text-on-primary'
                            }`}
                          >
                            <span>{act.label}</span>
                            <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                              arrow_forward
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isLatest && !aiLoading && msg.relatedQuestions && msg.relatedQuestions.length > 0 && (
                    <div className="flex flex-col gap-1 pl-1">
                      <span className="font-mono text-mono-xs text-on-surface-variant">
                        Suggested follow-ups:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.relatedQuestions.slice(0, 3).map((followUp) => (
                          <button
                            key={followUp}
                            type="button"
                            onClick={() => void sendAiMessage(followUp)}
                            className="text-left px-2.5 py-1 rounded-md border border-outline-variant bg-surface-container-low hover:border-primary hover:bg-secondary-container/40 font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors"
                          >
                            {followUp}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {aiMessages.length <= 1 && !aiLoading && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAiMode('demo');
                      void sendAiMessage('I am contacting for New Sales and commercial quotation');
                    }}
                    className="px-2 py-2 rounded-md bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-on-primary font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    New Sales
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiMode('amc');
                      void sendAiMessage('I need Technical Support or AMC SLA help');
                    }}
                    className="px-2 py-2 rounded-md bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-on-primary font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    Support / AMC
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiMode('all-in-one');
                      void sendAiMessage('Does SAVIOR integrate with SAP, Oracle, Tally, Zoho People, or custom ERPs via API?');
                    }}
                    className="px-2 py-2 rounded-md bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-on-primary font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    ERP &amp; Specs
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendAiMessage(prompt)}
                      className="text-left px-2.5 py-1.5 rounded-md border border-outline-variant bg-surface-container-lowest hover:border-primary hover:bg-secondary-container/40 font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {aiLoading && (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-3.5 flex flex-col gap-1 max-w-[92%]">
                <span className="font-mono text-mono-xs text-primary">SAVIOR ADVISOR</span>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Preparing your Sales &amp; Support recommendation...
                </p>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-gutter-md border-t border-outline-variant bg-surface-container-lowest flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={transferAiToCrm}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors duration-state-change whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  assignment_add
                </span>
                <span>Send Summary to CRM Quote</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  closeAiDrawer();
                  navigate('/support-portal');
                }}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-sm hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                  support_agent
                </span>
                <span>AMC Portal</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <label className="sr-only" htmlFor="drawer-ai-input">
                Type your sales or support question
              </label>
              <input
                id="drawer-ai-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about quotes, SAP API, FT2xx, or reader offline..."
                className="flex-1 rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={aiLoading}
                aria-label="Send message"
                className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change shrink-0 disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  send
                </span>
              </button>
            </form>
          </div>
        </aside>
      )}
    </>
  );
}
