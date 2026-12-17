import { useState, useRef, useEffect } from 'react';
import { useSavior, AiMode } from '../context/SaviorContext';

const MODE_TABS: { id: AiMode; label: string }[] = [
  { id: 'all-in-one', label: 'All-in-One' },
  { id: 'recommend', label: 'Hardware Fit' },
  { id: 'demo', label: 'Book Demo' },
  { id: 'amc', label: 'AMC Desk' },
];

const DEFAULT_QUICK_SUGGESTIONS = [
  'Which biometric and smart card readers does SAVIOR manufacture?',
  'How does SAVIOR Zero-Trust Architecture (ZTA) and API 3.0 work?',
  'What modules are included in the SAVIOR Enterprise Software Suite?',
  'Does SAVIOR support mobile GPS attendance and geo-fencing?',
];

export function AiCopilotDrawer() {
  const {
    aiDrawerOpen,
    aiMode,
    aiMessages,
    aiLoading,
    openAiDrawer,
    closeAiDrawer,
    setAiMode,
    sendAiMessage,
    transferAiToCrm,
  } = useSavior();

  const [input, setInput] = useState('');
  const [quickSuggestions, setQuickSuggestions] = useState<string[]>(DEFAULT_QUICK_SUGGESTIONS);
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
          <span className="font-label text-label-lg whitespace-nowrap">SAVIOR AI Copilot</span>
        </button>
      )}

      {aiDrawerOpen && (
        <aside
          id="ai-drawer"
          role="dialog"
          aria-label="SAVIOR AI Copilot"
          className="fixed bottom-6 right-6 z-50 w-[410px] max-w-[calc(100vw-2rem)] bg-surface-container-lowest border border-outline-variant rounded-xl shadow-2xl flex flex-col overflow-hidden"
        >
          <header className="bg-inverse-surface text-inverse-on-surface px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-primary text-on-primary">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  auto_awesome
                </span>
              </span>
              <div className="flex flex-col">
                <span className="font-headline text-title-md leading-tight">SAVIOR AI Copilot</span>
                <span className="font-mono text-mono-sm text-inverse-primary">
                  Zero-Trust Specs · Sizing · AMC
                </span>
              </div>
            </div>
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
          </header>

          <div className="px-gutter-md py-2 bg-surface-container-low border-b border-outline-variant flex items-center gap-1.5 overflow-x-auto">
            {MODE_TABS.map((tab) => {
              const active = aiMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAiMode(tab.id)}
                  className={`px-3 py-1.5 rounded-md font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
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

          <div
            id="ai-messages"
            className="p-gutter-md flex flex-col gap-3 max-h-80 overflow-y-auto bg-surface"
          >
            {aiMessages.map((msg) =>
              msg.sender === 'user' ? (
                <div
                  key={msg.id}
                  className="self-end bg-primary text-on-primary rounded-lg px-3.5 py-2.5 max-w-[85%] font-body text-body-md"
                >
                  {msg.text}
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-lg p-3.5 flex flex-col gap-1 max-w-[92%]"
                >
                  <span className="font-mono text-mono-sm text-primary">SAVIOR COPILOT</span>
                  <p className="font-body text-body-md text-on-surface whitespace-pre-line">
                    {msg.text}
                  </p>
                </div>
              )
            )}

            {aiMessages.length <= 1 && !aiLoading && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAiMode('demo');
                      void sendAiMessage('I am contacting for New Sales');
                    }}
                    className="px-2.5 py-2 rounded-md bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-on-primary font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    New Sales
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiMode('amc');
                      void sendAiMessage('I need Support or AMC help');
                    }}
                    className="px-2.5 py-2 rounded-md bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-on-primary font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    Support / AMC
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiMode('all-in-one');
                      void sendAiMessage('I have a general query about SAVIOR');
                    }}
                    className="px-2.5 py-2 rounded-md bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-on-primary font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    General Query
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
                <span className="font-mono text-mono-sm text-primary">SAVIOR COPILOT</span>
                <p className="font-body text-body-md text-on-surface-variant">
                  Synthesizing Zero-Trust hardware &amp; software guidance...
                </p>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-gutter-md border-t border-outline-variant bg-surface-container-lowest flex flex-col gap-2.5">
            <button
              type="button"
              onClick={transferAiToCrm}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:bg-primary hover:text-on-primary transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                assignment_add
              </span>
              <span>Send Recommendation to CRM Form</span>
            </button>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <label className="sr-only" htmlFor="drawer-ai-input">
                Type your question
              </label>
              <input
                id="drawer-ai-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about purchase, quotes, GST/PO, FT2xx, or AMC..."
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
