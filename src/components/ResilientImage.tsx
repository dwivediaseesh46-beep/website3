import { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackIcon?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'SAVIOR Hardware Visual',
  fallbackIcon = 'fingerprint',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br from-surface-container-low via-secondary-container/40 to-surface-container border border-outline-variant flex flex-col items-center justify-center gap-2 p-6 text-center ${className}`}
      >
        <span className="inline-flex items-center justify-center w-12 h-12 rounded-md bg-primary text-on-primary">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            {fallbackIcon}
          </span>
        </span>
        <span className="font-mono text-mono-sm text-primary">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
