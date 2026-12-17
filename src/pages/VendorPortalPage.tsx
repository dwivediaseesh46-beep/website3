import { Link } from 'react-router-dom';

export function VendorPortalPage() {
  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              STJ Electronics · Vendor Portal
            </span>
            <Link
              to="/contact-us"
              className="font-label text-label-md text-primary hover:underline"
            >
              Need Help? Contact SAVIOR →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Vendor Onboarding &amp; Access
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Register your company as a STJ Electronics vendor or sign in to your existing vendor
            account. Approved vendors receive credentials for hardware registration, purchase order
            tracking, and AMC support desk access.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
        {/* Vendor Registration Card */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary uppercase">
                vendor onboarding
              </span>
              <h2 className="font-headline text-title-lg text-on-surface">
                Register as a Vendor
              </h2>
            </div>
            <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
              add_business
            </span>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            New to STJ? Submit your company details, PAN, GST, and purchase bill for verification.
            Once approved by admin, your username and temporary password will be emailed to you.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
              <span className="material-symbols-outlined text-primary" aria-hidden="true">
                badge
              </span>
              <span className="font-body text-body-sm text-on-surface">PAN Card</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
              <span className="material-symbols-outlined text-primary" aria-hidden="true">
                receipt
              </span>
              <span className="font-body text-body-sm text-on-surface">GST Certificate</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
              <span className="material-symbols-outlined text-primary" aria-hidden="true">
                cloud_upload
              </span>
              <span className="font-body text-body-sm text-on-surface">Purchase Bill / PO</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
              <span className="material-symbols-outlined text-primary" aria-hidden="true">
                email
              </span>
              <span className="font-body text-body-sm text-on-surface">Valid Email &amp; Phone</span>
            </div>
          </div>
          <Link
            to="/vendor/register"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors shrink-0"
          >
            <span>Start Vendor Registration</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>

        {/* Vendor Login Card */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-tertiary uppercase">
                vendor sign-in
              </span>
              <h2 className="font-headline text-title-lg text-on-surface">
                Vendor Login
              </h2>
            </div>
            <span className="material-symbols-outlined text-tertiary text-headline-sm" aria-hidden="true">
              login
            </span>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Already registered and approved? Sign in with your issued vendor email ID and password
            to access the vendor portal, submit invoices, and track service requests.
          </p>
          <div className="mt-4 p-3 rounded-lg border border-outline-variant bg-surface-container-lowest">
            <p className="font-body text-body-sm text-on-surface-variant">
              Need your credentials? They are sent to your registered email after admin approval.
              Check your inbox (and spam folder) for the approval email from STJ Electronics.
            </p>
          </div>
          <Link
            to="/vendor/login"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-primary text-primary font-label text-label-md whitespace-nowrap hover:bg-primary/10 transition-colors shrink-0"
          >
            <span>Sign In as Vendor</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>
    </>
  );
}
