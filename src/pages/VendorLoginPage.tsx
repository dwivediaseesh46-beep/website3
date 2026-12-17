import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export function VendorLoginPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ email: '', password: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/v3/vendor/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email, password: form.password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || data.message || 'Login failed.');
        setLoading(false);
        return;
      }

      localStorage.setItem('savior_vendor_token', data.token ?? '');
      localStorage.setItem('savior_vendor_user', JSON.stringify(data.user ?? {}));
      navigate('/');
    } catch {
      setError('Network error. Please check your connection and retry.');
      setLoading(false);
    }
  };

  return (
    <section className="min-h-screen flex flex-col bg-surface text-on-surface">
      <div className="max-w-lg mx-auto px-page-margin py-section flex items-center justify-center min-h-[calc(100vh-4rem)]">
        <div className="w-full bg-surface-container-low border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
          <div className="text-center mb-8">
            <Link to="/" className="font-headline text-xl font-semibold text-on-surface whitespace-nowrap shrink-0">
              SAVIOR
            </Link>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface mt-3">
              Vendor Login
            </h2>
            <p className="font-body text-body-md text-on-surface-variant mt-2">
              Sign in with your approved vendor credentials.
            </p>
          </div>

          {error && (
            <div className="rounded-lg bg-error-container/60 border border-error/40 p-3 mb-6 text-error text-body-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col gap-2">
              <label className="font-label text-label-md text-on-surface">
                Email ID
              </label>
              <input
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value.toLowerCase() }))}
                placeholder="vendor@company.com"
                className="rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="font-label text-label-md text-on-surface">
                Password
              </label>
              <input
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder="••••••••"
                className="rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center w-full gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
                  Signing in…
                </span>
              ) : (
                <span>
                  Sign In
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                </span>
              )}
            </button>
          </form>

          <p className="font-body text-body-sm text-on-surface-variant text-center mt-6">
            Not registered yet?{' '}
            <Link
              to="/vendor/register"
              className="text-primary hover:underline font-label text-label-sm"
            >
              Register as a Vendor
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
