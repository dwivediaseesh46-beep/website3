import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_LEADERSHIP, LeadershipMember } from '../data/saviorData';

const CATEGORY_FILTERS: { value: string; label: string }[] = [
  { value: 'board', label: 'Board of Directors' },
  { value: 'executive', label: 'Executive Team' },
  { value: 'management', label: 'Management' },
];

export function LeadershipPage() {
  const [leadership, setLeadership] = useState<LeadershipMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [openCategory, setOpenCategory] = useState<string>('executive');

  useEffect(() => {
    const loadLeadership = async () => {
      try {
        const res = await fetch('/api/v3/settings/leadership');
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.leadership) {
            const active = (data.leadership as LeadershipMember[]).filter((m) => m.isActive);
            setLeadership(active);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Ignore network errors
      }
      setLeadership(DEFAULT_LEADERSHIP.filter((m) => m.isActive));
      setLoading(false);
    };
    void loadLeadership();
  }, []);

  const getCategoryMembers = (category: string) =>
    leadership.filter((m) => m.category === category);

  const isOpen = (cat: string) => openCategory === cat;

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section flex items-center justify-center min-h-[60vh]">
        <span className="font-mono text-mono-sm text-on-surface-variant">Loading leadership team...</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-page-margin py-section">
      <div className="flex flex-col lg:flex-row lg:gap-gutter-xl">
        {/* Left Sidebar: Category Accordion */}
        <div className="lg:w-80 flex-shrink-0 order-2 lg:order-1 mt-gutter-lg lg:mt-0">
          <span className="font-mono text-mono-sm text-primary mb-gutter-md block">
            Leadership Categories
          </span>
          <div className="space-y-1.5">
            {CATEGORY_FILTERS.map((cat) => {
              const members = getCategoryMembers(cat.value);
              const active = isOpen(cat.value);
              return (
                <div
                  key={cat.value}
                  className="border border-outline-variant rounded-xl overflow-hidden transition-colors group"
                >
                  <button
                    type="button"
                    onClick={() => (active ? setOpenCategory('') : setOpenCategory(cat.value))}
                    className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container hover:text-primary'
                    }`}
                  >
                    <span className="font-label text-label-md">
                      {cat.label}
                    </span>
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        active ? 'text-on-primary' : 'text-on-surface-variant/70 group-hover:text-primary'
                      }`}
                    >
                      {active ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                  {active && (
                    <div className="bg-surface border-t border-outline-variant">
                      <div className="px-4 py-3">
                        <p className="font-body text-body-sm text-on-surface-variant text-pretty mb-3">
                          {members.length} leader{members.length !== 1 ? 's' : ''}
                        </p>
                        <div className="space-y-1.5">
                          {members.map((m) => (
                            <Link
                              key={m.id}
                              to={`/leadership/${m.id}`}
                              className="block px-3 py-2.5 rounded-lg border border-transparent text-left transition-colors hover:bg-surface-container-low hover:border-outline-variant"
                            >
                              <div className="flex flex-col gap-0.5">
                                <span className="font-headline text-title-sm text-on-surface hover:text-primary transition-colors">
                                  {m.name}
                                </span>
                                <span className="font-mono text-mono-xs text-on-surface-variant/80">
                                  {m.title}
                                </span>
                              </div>
                            </Link>
                          ))}
                          {members.length === 0 && (
                            <p className="px-3 py-2 font-mono text-mono-xs text-on-surface-variant/60">
                              No leaders in this category
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Content: Selected Category */}
        <div className="flex-1 order-1 lg:order-2 mt-gutter-lg lg:mt-0">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
            <div>
              <span className="font-mono text-mono-sm text-primary">
                Executive Leadership
              </span>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance mt-1">
                The Leadership Team
              </h1>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty leading-relaxed mt-2">
                Meet the leaders driving SAVIOR&rsquo;s enterprise-grade biometric, AI, and
                Zero-Trust engineering across India and beyond.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
            {getCategoryMembers(openCategory).length === 0 ? (
              <div className="lg:col-span-12 flex flex-col items-center justify-center py-gutter-xl text-center">
                <span className="material-symbols-outlined text-headline-lg text-on-surface-variant/30 mb-2">
                  person_off
                </span>
                <p className="font-body text-body-md text-on-surface-variant">
                  No leaders in this category. Select another category from the left.
                </p>
              </div>
            ) : (
              getCategoryMembers(openCategory).map((member) => (
                <article
                  key={member.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md h-full group hover:border-primary/50 transition-colors"
                >
                  <div className="relative flex justify-center mb-gutter-sm">
                    <div className="w-32 h-32 rounded-full overflow-hidden border border-outline-variant bg-surface-container-low flex-shrink-0">
                      {member.photoUrl ? (
                        <img
                          src={member.photoUrl}
                          alt={member.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="material-symbols-outlined text-headline-lg text-on-surface-variant/30">
                            person
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 items-center text-center">
                    <span className="font-headline text-title-md text-on-surface group-hover:text-primary transition-colors">
                      {member.name}
                    </span>
                    <span className="font-mono text-mono-sm text-primary">
                      {member.title}
                    </span>
                    <span className="font-mono text-mono-xs text-on-surface-variant/60">
                      {member.categoryLabel ?? member.category}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant text-pretty leading-relaxed px-2">
                    {member.message.split('.').slice(0, 2).join('. ')}.
                  </p>
                  <Link
                    to={`/leadership/${member.id}`}
                    className="inline-flex items-center justify-center gap-1 font-label text-label-sm text-primary hover:underline mt-auto px-2"
                  >
                    <span>Read Full Profile</span>
                    <span className="material-symbols-outlined text-xs">arrow_forward</span>
                  </Link>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
