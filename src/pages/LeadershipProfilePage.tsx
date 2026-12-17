import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DEFAULT_LEADERSHIP, LeadershipMember } from '../data/saviorData';

const CATEGORY_LABELS: Record<string, string> = {
  board: 'Board of Directors',
  executive: 'Executive Team',
  management: 'Management',
};

export function LeadershipProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [member, setMember] = useState<LeadershipMember | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadMember = async () => {
      try {
        const res = await fetch('/api/v3/settings/leadership');
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.leadership) {
            const found = (data.leadership as LeadershipMember[]).find((m) => m.id === id);
            setMember(found ?? null);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Ignore network errors
      }
      setMember(DEFAULT_LEADERSHIP.find((m) => m.id === id) ?? null);
      setLoading(false);
    };
    void loadMember();
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section flex items-center justify-center min-h-[60vh]">
        <span className="font-mono text-mono-sm text-on-surface-variant">Loading profile...</span>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section text-center">
        <h2 className="font-headline text-headline-lg text-on-surface">Profile not found</h2>
        <Link
          to="/leadership"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors mt-4"
        >
          <span>Back to Leadership</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-page-margin py-section">
      <Link
        to="/leadership"
        className="inline-flex items-center justify-center gap-2 font-label text-label-sm text-primary hover:underline mb-gutter-lg"
      >
        ← Back to Leadership Team
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
        {/* Photo & Video column */}
        <div className="lg:col-span-4 flex flex-col items-center gap-gutter-lg">
          {member.photoUrl ? (
            <img
              src={member.photoUrl}
              alt={member.name}
              className="w-full max-w-xs h-auto rounded-xl border border-outline-variant shadow-lg object-cover"
            />
          ) : (
            <div className="w-full max-w-xs h-64 rounded-xl border border-outline-variant bg-surface-container-low flex items-center justify-center">
              <span className="material-symbols-outlined text-headline-lg text-on-surface-variant/30">
                person
              </span>
            </div>
          )}

          {member.videoUrl && (
            <div
              className="w-full max-w-xs aspect-video rounded-xl border border-outline-variant bg-surface-container-low relative overflow-hidden"
            >
              <iframe
                src={member.videoUrl.includes('youtube.com')
                  ? member.videoUrl.replace('/watch?v=', '/embed/')
                  : member.videoUrl}
                title={`${member.name} video`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          <div className="flex items-center gap-2 mt-2">
            <span className={`px-2 py-0.5 rounded-md font-mono text-mono-xs ${
              member.isActive
                ? 'bg-success/10 text-success border border-success/40'
                : 'bg-surface-container-high text-on-surface-variant border border-outline-variant'
            }`}>
              {member.isActive ? 'Active' : 'Inactive'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-surface border border-outline-variant font-mono text-mono-xs text-on-surface-variant">
              {CATEGORY_LABELS[member.category] ?? member.category}
            </span>
          </div>
        </div>

        {/* Info column */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-primary uppercase tracking-wider">
              Executive Leadership
            </span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            {member.name}
          </h1>
          <span className="font-mono text-mono-md text-primary">{member.title}</span>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            {CATEGORY_LABELS[member.category] ?? member.category}
          </span>
          <p className="font-body text-body-lg text-on-surface-variant text-pretty leading-relaxed">
            {member.message}
          </p>
          <div className="pt-gutter-md border-t border-outline-variant flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface-variant">
                Office of Leadership
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                STJ Electronics Pvt. Ltd. (SAVIOR) · New Delhi
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
