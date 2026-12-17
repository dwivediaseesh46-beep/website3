import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AI_CATALOG_ITEMS } from '../data/saviorData';
import { useSavior } from '../context/SaviorContext';
import { ResilientImage } from '../components/ResilientImage';

type FilterCategory = 'all' | 'readers' | 'software' | 'ai' | 'bundles';

const FILTER_OPTIONS: { id: FilterCategory; label: string }[] = [
  { id: 'all', label: 'All Solutions' },
  { id: 'readers', label: 'Biometric Readers' },
  { id: 'software', label: 'Workforce Software' },
  { id: 'ai', label: 'AI & Automation' },
  { id: 'bundles', label: 'Industry Bundles' },
];

export function AiSolutionsCatalogPage() {
  const [searchParams] = useSearchParams();
  const paramCategory = ((): FilterCategory => {
    const c = searchParams.get('category');
    return c === 'readers' || c === 'software' || c === 'ai' || c === 'bundles' ? c : 'all';
  })();
  const [activeCategory, setActiveCategory] = useState<FilterCategory>(paramCategory);
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('search') ?? '');
  const { quoteBasket, toggleBasketItem, quickAskAi } = useSavior();

  useEffect(() => {
    const c = searchParams.get('category');
    if (c === 'readers' || c === 'software' || c === 'ai' || c === 'bundles' || c === 'all') {
      setActiveCategory(c);
    }
    const s = searchParams.get('search');
    if (s !== null) setSearchTerm(s);
  }, [searchParams]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return AI_CATALOG_ITEMS.filter((item) => {
      const catMatch = activeCategory === 'all' || item.category === activeCategory;
      const hay = `${item.keywords} ${item.title} ${item.description} ${item.seriesCode}`.toLowerCase();
      const searchMatch = !q || hay.includes(q);
      return catMatch && searchMatch;
    });
  }, [activeCategory, searchTerm]);

  const handleFilterClick = (category: FilterCategory) => {
    setActiveCategory(category);
    if (category === 'all') {
      setSearchTerm('');
    }
  };

  const openBasketInAi = () => {
    if (quoteBasket.length === 0) {
      void quickAskAi('Recommend a starter SAVIOR hardware + software bundle', 'recommend');
    } else {
      void quickAskAi(`Size a quote for: ${quoteBasket.join(', ')}`, 'recommend');
    }
  };

  return (
    <>
      {/* Catalog Header & AI Stack Finder */}
      <section
        id="ai-finder"
        className="bg-surface-container-low border-b border-outline-variant py-gutter-xl"
      >
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-lg">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <span className="font-label text-label-md text-primary">
                AI Solutions &amp; Hardware Catalog
              </span>
              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
                Explore Biometric &amp; AI Workforce Solutions
              </h1>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                All STJ readers and software suites are IoT-enabled, DPDP-compliant, and NIST 805
                Standard Qualified using Zero-Trust Architecture (ZTA)—available in Cloud SaaS or
                Sovereign On-Premises with AD, OpenLDAP, and Local IAM.
              </p>
            </div>

            {/* Selected Quote Basket */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-gutter-md py-gutter-sm flex items-center gap-gutter-md self-start lg:self-end">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
                  inventory_2
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">Quote Basket</span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {quoteBasket.length} {quoteBasket.length === 1 ? 'item' : 'items'} selected
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={openBasketInAi}
                className="px-gutter-md py-2 rounded-lg bg-tertiary text-on-tertiary font-label text-label-md hover:bg-tertiary-container transition-colors duration-state-change ease-state-change whitespace-nowrap"
              >
                Size with AI
              </button>
            </div>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-md flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-gutter-md">
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant self-start"
              role="group"
              aria-label="Filter catalog by category"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = activeCategory === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleFilterClick(opt.id)}
                    className={`px-3.5 py-1.5 rounded-md font-label text-label-md transition-colors duration-state-change ease-state-change whitespace-nowrap ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="relative flex items-center lg:w-80">
              <span
                className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <label className="sr-only" htmlFor="catalog-search">
                Search catalog
              </label>
              <input
                id="catalog-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search FT-1xxx, 88xx, TOS, AERM, Trusight BI..."
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low pl-10 pr-9 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:bg-surface-container-lowest focus:ring-1 focus:ring-primary"
              />
              {searchTerm.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Unified Hairline-Divided Deployment, API 3.0 & Post-Quantum Capability Strip */}
          <div className="border border-outline-variant rounded-xl bg-surface-container-lowest overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-outline-variant">
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary">100% STJ In-House · Deployment</span>
              <span className="font-headline text-title-md text-on-surface">
                SaaS &amp; On-Premises · Zero Outsourcing
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                Hardware to software developed exclusively by STJ Electronics for Cloud SaaS or sovereign On-Premises.
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary">Integration · SIEM · IAM</span>
              <span className="font-headline text-title-md text-on-surface">
                API 3.0 · SIEM Logging · AD · LDAP
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                Third-party ERP &amp; SIEM logging APIs (Splunk, Sentinel, QRadar) alongside Local IAM, Active Directory, OpenLDAP, and Cloud SSO.
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-tertiary">NIST 805 ZTA · DPDP · PQC</span>
              <span className="font-headline text-title-md text-on-surface">
                NIST 805 Qualified · TLS 1.2/1.3
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                Both IoT-enabled readers and software are NIST 805 qualified using ZTA with mTLS,
                PQC ciphers, and UUID audit logs.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section
        id="catalog-grid"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-lg"
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            Showing {filteredItems.length} solution{filteredItems.length === 1 ? '' : 's'}
          </span>
          {(activeCategory !== 'all' || searchTerm.trim() !== '') && (
            <button
              type="button"
              onClick={() => handleFilterClick('all')}
              className="font-label text-label-md text-primary hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {filteredItems.length === 0 ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="material-symbols-outlined text-headline-lg text-on-surface-variant" aria-hidden="true">
              search_off
            </span>
            <p className="font-body text-body-lg text-on-surface-variant">
              No solutions matched &ldquo;{searchTerm}&rdquo;. Try clearing your filter or ask SAVIOR
              AI for a custom configuration.
            </p>
            <button
              type="button"
              onClick={() => handleFilterClick('all')}
              className="px-gutter-lg py-2 rounded-lg bg-primary text-on-primary font-label text-label-md"
            >
              Show All Solutions
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {filteredItems.map((item) => {
              const inBasket = quoteBasket.includes(item.title);
              return (
                <article
                  key={item.id}
                  className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/50 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
                >
                  {item.image ? (
                    <ResilientImage
                      src={item.image}
                      alt={item.imageAlt || item.title}
                      fallbackTitle={item.seriesCode}
                      className="w-full aspect-[4/3] object-cover object-center rounded-lg border border-outline-variant"
                    />
                  ) : (
                    <header className="flex items-start justify-between gap-gutter-sm">
                      <span
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-lg ${
                          item.iconAccent
                            ? 'bg-primary text-on-primary'
                            : 'bg-secondary-container text-on-secondary-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                          {item.icon}
                        </span>
                      </span>
                      <span
                        className={`font-mono text-mono-sm ${
                          item.tertiaryCode ? 'text-tertiary' : 'text-primary'
                        }`}
                      >
                        {item.seriesCode}
                      </span>
                    </header>
                  )}

                  {item.image ? (
                    <header className="flex flex-col gap-1">
                      <div className="flex items-center gap-2 font-mono text-mono-sm">
                        <span className={item.tertiaryCode ? 'text-tertiary' : 'text-primary'}>
                          {item.seriesCode}
                        </span>
                        <span className="text-on-surface-variant" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-on-surface-variant">{item.badge}</span>
                      </div>
                      <h2 className="font-headline text-title-lg text-on-surface">{item.title}</h2>
                    </header>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {item.badge && (
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          {item.badge}
                        </span>
                      )}
                      <h2 className="font-headline text-title-lg text-on-surface">{item.title}</h2>
                    </div>
                  )}

                  <div className="flex-1 flex flex-col gap-gutter-sm">
                    <p className="font-body text-body-md text-on-surface-variant">
                      {item.description}
                    </p>
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {item.specsLine}
                    </span>
                  </div>

                  <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => void quickAskAi(item.aiPrompt, 'recommend')}
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      {item.actionLabel} →
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBasketItem(item.title)}
                      className={`px-gutter-md py-1.5 rounded-lg font-label text-label-md transition-colors duration-state-change ease-state-change whitespace-nowrap ${
                        inBasket
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low hover:bg-primary hover:text-on-primary text-on-surface'
                      }`}
                    >
                      {inBasket ? 'Added' : 'Add to Quote'}
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
