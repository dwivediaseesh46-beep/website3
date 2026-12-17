import { useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * CentralDataGrid — Zoho-style enterprise list grid.
 *
 * Features: live search, click-to-sort headers, pagination with page-size
 * selector, and a per-row action menu (View / Edit / Delete).
 *
 * VAPT-safe by construction: values render as React text (never
 * dangerouslySetInnerHTML), PII masking is applied by column renderers, and
 * destructive actions require an explicit callback (pages show a confirm
 * modal; deletes are soft deletes enforced server-side).
 */

export interface GridColumn<T> {
  key: string;
  title: string;
  /** Raw value used for search & sort. */
  accessor: (row: T) => string | number;
  /** Optional custom cell renderer (badges, masked values, ...). */
  render?: (row: T) => ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

export interface CentralDataGridProps<T> {
  title: string;
  subtitle?: string;
  icon?: string;
  columns: GridColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onAdd?: () => void;
  addLabel?: string;
  onView?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  deleteDisabled?: (row: T) => boolean;
  deleteHint?: (row: T) => string | undefined;
  loading?: boolean;
  emptyTitle?: string;
  emptyText?: string;
  searchPlaceholder?: string;
}

const PAGE_SIZES = [10, 25, 50, 100];

type SortDir = 'asc' | 'desc';

export function CentralDataGrid<T>({
  title,
  subtitle,
  icon = 'table',
  columns,
  rows,
  rowKey,
  onAdd,
  addLabel = 'Add',
  onView,
  onEdit,
  onDelete,
  deleteDisabled,
  deleteHint,
  loading = false,
  emptyTitle = 'No records found',
  emptyText = 'Nothing matches the current search. Try a different keyword or add a new record.',
  searchPlaceholder = 'Search records…',
}: CentralDataGridProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      columns.some((col) => String(col.accessor(row)).toLowerCase().includes(term))
    );
  }, [rows, columns, query]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filtered;
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const va = col.accessor(a);
      const vb = col.accessor(b);
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });
  }, [filtered, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);
  const showingFrom = sorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const showingTo = Math.min(safePage * pageSize, sorted.length);

  useEffect(() => {
    setPage(1);
  }, [query, pageSize]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const pageNumbers = useMemo(() => {
    const out: number[] = [];
    const start = Math.max(1, Math.min(safePage - 3, totalPages - 6));
    const end = Math.min(totalPages, start + 6);
    for (let p = start; p <= end; p += 1) out.push(p);
    return out;
  }, [safePage, totalPages]);

  const hasActions = Boolean(onView || onEdit || onDelete);

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-visible shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md border-b border-outline-variant">
        <div className="flex items-center gap-3 min-w-0">
          <span className="material-symbols-outlined text-primary text-title-lg shrink-0" aria-hidden="true">
            {icon}
          </span>
          <div className="flex flex-col min-w-0">
            <h2 className="font-headline text-title-md text-on-surface truncate">{title}</h2>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {subtitle ?? `${sorted.length} record${sorted.length === 1 ? '' : 's'}`}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative block">
            <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-title-sm" aria-hidden="true">
              search
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search records"
              className="w-64 max-w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-9 pr-8 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  close
                </span>
              </button>
            )}
          </label>
          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add
              </span>
              <span>{addLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low/60">
              {columns.map((col) => {
                const active = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-gutter-lg py-3 font-label text-label-sm uppercase tracking-wide text-on-surface-variant ${
                      col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : ''
                    } ${col.className ?? ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      aria-label={`Sort by ${col.title}`}
                      className="inline-flex items-center gap-1 hover:text-on-surface transition-colors"
                    >
                      <span>{col.title}</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {active ? (sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward') : 'unfold_more'}
                      </span>
                    </button>
                  </th>
                );
              })}
              {hasActions && (
                <th
                  scope="col"
                  className="px-gutter-lg py-3 font-label text-label-sm uppercase tracking-wide text-on-surface-variant text-right"
                >
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length + (hasActions ? 1 : 0)} className="px-gutter-lg py-gutter-xl text-center">
                  <span className="font-body text-body-md text-on-surface-variant">Loading records…</span>
                </td>
              </tr>
            ) : pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (hasActions ? 1 : 0)} className="px-gutter-lg py-gutter-xl">
                  <div className="flex flex-col items-center gap-2 text-center">
                    <span className="material-symbols-outlined text-on-surface-variant text-headline-md" aria-hidden="true">
                      inbox
                    </span>
                    <span className="font-headline text-title-md text-on-surface">{emptyTitle}</span>
                    <span className="font-body text-body-md text-on-surface-variant max-w-md">{emptyText}</span>
                    {onAdd && (
                      <button
                        type="button"
                        onClick={onAdd}
                        className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-primary text-primary font-label text-label-md hover:bg-primary/10 transition-colors"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          add
                        </span>
                        <span>{addLabel}</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pageRows.map((row) => {
                const key = rowKey(row);
                const menuOpen = openMenuKey === key;
                const delDisabled = onDelete ? (deleteDisabled?.(row) ?? false) : false;
                const delHint = onDelete ? deleteHint?.(row) : undefined;
                return (
                  <tr key={key} className="border-b border-outline-variant/60 hover:bg-surface-container/50 transition-colors">
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-gutter-lg py-3 font-body text-body-md text-on-surface ${
                          col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : ''
                        } ${col.className ?? ''}`}
                      >
                        {col.render ? col.render(row) : String(col.accessor(row))}
                      </td>
                    ))}
                    {hasActions && (
                      <td className="px-gutter-lg py-3 text-right relative">
                        <div className="relative inline-block text-left">
                          <button
                            type="button"
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            aria-label="Row actions"
                            onClick={() => setOpenMenuKey(menuOpen ? null : key)}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary transition-colors"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              more_vert
                            </span>
                          </button>
                          {menuOpen && (
                            <>
                              <button
                                type="button"
                                aria-label="Close actions menu"
                                className="fixed inset-0 z-30 cursor-default"
                                onClick={() => setOpenMenuKey(null)}
                              />
                              <div
                                role="menu"
                                className="absolute right-0 top-full mt-1 z-40 w-48 rounded-lg border border-outline-variant bg-surface-container-lowest shadow-lg py-1 text-left"
                              >
                                {onView && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuKey(null);
                                      onView(row);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-container transition-colors"
                                  >
                                    <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                                      visibility
                                    </span>
                                    View
                                  </button>
                                )}
                                {onEdit && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuKey(null);
                                      onEdit(row);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-container transition-colors"
                                  >
                                    <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                                      edit
                                    </span>
                                    Edit
                                  </button>
                                )}
                                {onDelete && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    disabled={delDisabled}
                                    title={delHint}
                                    onClick={() => {
                                      setOpenMenuKey(null);
                                      onDelete(row);
                                    }}
                                    className={`w-full flex items-center gap-2 px-3 py-2 font-label text-label-md transition-colors ${
                                      delDisabled
                                        ? 'text-on-surface-variant/50 cursor-not-allowed'
                                        : 'text-error hover:bg-error-container/40'
                                    }`}
                                  >
                                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                      delete
                                    </span>
                                    Delete
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination footer */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md border-t border-outline-variant">
        <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
          Showing {showingFrom}–{showingTo} of {sorted.length} record{sorted.length === 1 ? '' : 's'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
            Rows
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Records per page"
              className="rounded-md border border-outline-variant bg-surface-container-lowest px-2 py-1 font-body text-body-sm text-on-surface focus:border-primary focus:outline-none"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_left
              </span>
            </button>
            {pageNumbers.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                aria-current={p === safePage ? 'page' : undefined}
                className={`min-w-8 h-8 px-2 rounded-md font-label text-label-md tabular-nums transition-colors ${
                  p === safePage
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Shared modal shell for Add / Edit / View / Delete-confirm dialogs. */
export function GridModal({
  title,
  subtitle,
  icon,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-black/50 cursor-default" onClick={onClose} />
      <div
        className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto rounded-xl bg-surface-container-lowest border border-outline-variant shadow-xl`}
      >
        <div className="flex items-start justify-between gap-3 px-gutter-lg py-gutter-md border-b border-outline-variant sticky top-0 bg-surface-container-lowest">
          <div className="flex items-start gap-3 min-w-0">
            {icon && (
              <span className="material-symbols-outlined text-primary text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                {icon}
              </span>
            )}
            <div className="flex flex-col min-w-0">
              <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
              {subtitle && <span className="font-body text-body-sm text-on-surface-variant">{subtitle}</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <div className="px-gutter-lg py-gutter-md">{children}</div>
      </div>
    </div>
  );
}
