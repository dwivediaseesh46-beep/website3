import { useEffect, useRef } from 'react';

/**
 * Dynamic custom-field engine — fields are defined centrally in the
 * Custom Fields Master (per target form) and rendered here identically
 * everywhere. Supported types: text, multiline, radio, listbox, file,
 * number, email, photo, signature.
 */

export type CustomFieldType =
  | 'text'
  | 'multiline'
  | 'radio'
  | 'listbox'
  | 'file'
  | 'number'
  | 'email'
  | 'photo'
  | 'signature';

export interface CustomFieldDef {
  id: string;
  label: string;
  key: string;
  type: CustomFieldType;
  required: boolean;
  options?: string[];
  placeholder?: string;
  sortOrder?: number;
  isActive?: boolean;
  target?: string;
}

export const CUSTOM_FIELD_TYPES: { value: CustomFieldType; label: string }[] = [
  { value: 'text', label: 'Text Box' },
  { value: 'multiline', label: 'Multiline Text' },
  { value: 'radio', label: 'Radio Buttons' },
  { value: 'listbox', label: 'List Box (Dropdown)' },
  { value: 'file', label: 'File Upload' },
  { value: 'number', label: 'Number Field' },
  { value: 'email', label: 'Email ID Field' },
  { value: 'photo', label: 'Photo Upload' },
  { value: 'signature', label: 'Signature' },
];

export const CUSTOM_FIELD_TARGETS: { value: string; label: string }[] = [
  { value: 'training-enrollment', label: 'Training Enrollment Form' },
  { value: 'training-create', label: 'Training Creation Form' },
];

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const FULL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Validate dynamic values against their field definitions. */
export function validateCustomValues(
  fields: CustomFieldDef[],
  values: Record<string, string>
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const v = (values[f.key] ?? '').trim();
    if (f.required && !v) {
      errors[f.key] = `${f.label} is required.`;
      continue;
    }
    if (!v) continue;
    if (f.type === 'email' && !FULL_RE.test(v)) errors[f.key] = 'Enter a valid email address.';
    if (f.type === 'number' && Number.isNaN(Number(v))) errors[f.key] = 'Enter a valid number.';
    if ((f.type === 'radio' || f.type === 'listbox') && f.options && f.options.length > 0 && !f.options.includes(v)) {
      errors[f.key] = 'Please select a valid option.';
    }
  }
  return errors;
}

const baseInput =
  'w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

function SignaturePad({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0D1718';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const commit = () => {
    const canvas = canvasRef.current;
    if (canvas) onChange(canvas.toDataURL('image/png'));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    onChange('');
  };

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvasRef}
        width={640}
        height={180}
        aria-label={`${label} signature pad — draw your signature`}
        className="w-full h-40 rounded-lg border border-outline-variant bg-white touch-none cursor-crosshair"
        onPointerDown={(e) => {
          drawingRef.current = true;
          lastRef.current = pos(e);
          (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drawingRef.current || !lastRef.current) return;
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (!canvas || !ctx) return;
          const p = pos(e);
          ctx.beginPath();
          ctx.moveTo(lastRef.current.x, lastRef.current.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          lastRef.current = p;
        }}
        onPointerUp={() => {
          drawingRef.current = false;
          lastRef.current = null;
          commit();
        }}
        onPointerLeave={() => {
          if (drawingRef.current) {
            drawingRef.current = false;
            lastRef.current = null;
            commit();
          }
        }}
      />
      <div className="flex items-center justify-between">
        <span className="font-body text-body-sm text-on-surface-variant">Draw inside the box with mouse or finger.</span>
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            delete
          </span>
          Clear signature
        </button>
      </div>
    </div>
  );
}

export function CustomFieldRenderer({
  fields,
  values,
  errors = {},
  onChange,
  onBlur,
  onFileError,
}: {
  fields: CustomFieldDef[];
  values: Record<string, string>;
  errors?: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onBlur?: (key: string) => void;
  onFileError?: (key: string, message: string) => void;
}) {
  if (fields.length === 0) return null;

  const readFile = (field: CustomFieldDef, file: File | undefined) => {
    if (!file) return;
    const allowed = field.type === 'photo' ? ['image/jpeg', 'image/png', 'image/webp'] : DOC_MIMES;
    if (!allowed.includes(file.type)) {
      onFileError?.(field.key, field.type === 'photo' ? 'Photo must be JPG, PNG or WebP.' : 'Only PDF, JPG, PNG or WEBP files are accepted.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      onFileError?.(field.key, 'File is larger than 5 MB. Please upload a smaller file.');
      return;
    }
    onFileError?.(field.key, '');
    const reader = new FileReader();
    reader.onload = () => onChange(field.key, reader.result as string);
    reader.onerror = () => onFileError?.(field.key, 'Could not read the selected file. Please try again.');
    reader.readAsDataURL(file);
  };

  const errCls = (key: string) =>
    errors[key] ? 'border-error focus:border-error focus:ring-error' : '';

  return (
    <>
      {fields.map((field) => {
        const value = values[field.key] ?? '';
        const inputId = `custom-${field.key}`;
        const err = errors[field.key];
        const describedBy = err ? `${inputId}-error` : undefined;

        const label = (
          <label htmlFor={inputId} className="font-label text-label-md text-on-surface">
            {field.label} {field.required && <span className="text-error">*</span>}
          </label>
        );

        const errorEl = err ? (
          <p role="alert" id={`${inputId}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              error
            </span>
            {err}
          </p>
        ) : null;

        if (field.type === 'multiline') {
          return (
            <div key={field.id} className="flex flex-col gap-2 sm:col-span-2">
              {label}
              <textarea
                id={inputId}
                rows={3}
                maxLength={2000}
                value={value}
                placeholder={field.placeholder || ''}
                aria-invalid={err ? true : undefined}
                aria-describedby={describedBy}
                onChange={(e) => onChange(field.key, e.target.value)}
                onBlur={() => onBlur?.(field.key)}
                className={`${baseInput} resize-y ${errCls(field.key)}`}
              />
              {errorEl}
            </div>
          );
        }

        if (field.type === 'radio') {
          return (
            <div key={field.id} className="flex flex-col gap-2 sm:col-span-2">
              <span className="font-label text-label-md text-on-surface" id={`${inputId}-label`}>
                {field.label} {field.required && <span className="text-error">*</span>}
              </span>
              <div className="flex flex-wrap gap-x-5 gap-y-2" role="radiogroup" aria-labelledby={`${inputId}-label`}>
                {(field.options ?? []).map((opt) => (
                  <label key={opt} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name={inputId}
                      checked={value === opt}
                      onChange={() => onChange(field.key, opt)}
                      onClick={() => onBlur?.(field.key)}
                      aria-invalid={err ? true : undefined}
                      className="text-primary focus:ring-primary"
                    />
                    <span className="font-body text-body-md text-on-surface">{opt}</span>
                  </label>
                ))}
              </div>
              {errorEl}
            </div>
          );
        }

        if (field.type === 'listbox') {
          return (
            <div key={field.id} className="flex flex-col gap-2">
              {label}
              <select
                id={inputId}
                value={value}
                aria-invalid={err ? true : undefined}
                aria-describedby={describedBy}
                onChange={(e) => onChange(field.key, e.target.value)}
                onBlur={() => onBlur?.(field.key)}
                className={`${baseInput} ${errCls(field.key)}`}
              >
                <option value="">{field.placeholder || `Select ${field.label}`}</option>
                {(field.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {errorEl}
            </div>
          );
        }

        if (field.type === 'file' || field.type === 'photo') {
          const isPhoto = field.type === 'photo';
          return (
            <div key={field.id} className="flex flex-col gap-2">
              <span id={`${inputId}-label`} className="font-label text-label-md text-on-surface">
                {field.label} {field.required && <span className="text-error">*</span>}
              </span>
              <label
                htmlFor={inputId}
                className={`border rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest transition-colors cursor-pointer ${
                  err ? 'border-error' : 'border-outline-variant hover:border-primary/50'
                }`}
              >
                <input
                  id={inputId}
                  type="file"
                  accept={isPhoto ? 'image/jpeg,image/png,image/webp' : '.pdf,.jpg,.jpeg,.png,.webp'}
                  aria-invalid={err ? true : undefined}
                  aria-describedby={describedBy}
                  onChange={(e) => {
                    readFile(field, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
                <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                  {isPhoto ? 'photo_camera' : 'cloud_upload'}
                </span>
                <p className="font-body text-body-sm text-on-surface-variant text-center">
                  {isPhoto
                    ? 'Upload photo — JPG, PNG or WEBP, max 5 MB'
                    : 'Upload file — PDF, JPG, PNG or WEBP, max 5 MB'}
                </p>
                {value && (
                  <span className="flex items-center gap-3">
                    {isPhoto && (
                      <img src={value} alt={field.label} className="w-14 h-14 rounded-md object-cover border border-outline-variant" />
                    )}
                    <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                      <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                        attach_file
                      </span>
                      File attached
                    </span>
                  </span>
                )}
              </label>
              {value && (
                <button
                  type="button"
                  onClick={() => onChange(field.key, '')}
                  className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    delete
                  </span>
                  Remove file
                </button>
              )}
              {errorEl}
            </div>
          );
        }

        if (field.type === 'signature') {
          return (
            <div key={field.id} className="flex flex-col gap-2 sm:col-span-2">
              <span className="font-label text-label-md text-on-surface" id={`${inputId}-label`}>
                {field.label} {field.required && <span className="text-error">*</span>}
              </span>
              <SignaturePad label={field.label} value={value} onChange={(v) => onChange(field.key, v)} />
              {errorEl}
            </div>
          );
        }

        // text | number | email
        return (
          <div key={field.id} className="flex flex-col gap-2">
            {label}
            <input
              id={inputId}
              type={field.type === 'email' ? 'email' : field.type === 'number' ? 'text' : 'text'}
              inputMode={field.type === 'number' ? 'decimal' : field.type === 'email' ? 'email' : undefined}
              maxLength={500}
              value={value}
              placeholder={field.placeholder || ''}
              aria-invalid={err ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => onChange(field.key, e.target.value)}
              onBlur={() => onBlur?.(field.key)}
              className={`${baseInput} ${errCls(field.key)} ${field.type === 'number' ? 'font-mono' : ''}`}
            />
            {errorEl}
          </div>
        );
      })}
    </>
  );
}
