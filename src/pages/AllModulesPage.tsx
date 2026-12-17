import { useSavior } from '../context/SaviorContext';
import { MODULES, isModuleEnabled, OPS_GROUPS } from '../modules/registry';
import { Link } from 'react-router-dom';

export function AllModulesPage() {
  const { currentUser } = useSavior();
  const enabledModules = MODULES.filter(isModuleEnabled);

  const accessColors: Record<string, string> = {
    public: 'bg-green-100 text-green-800',
    any: 'bg-blue-100 text-blue-800',
    ops: 'bg-purple-100 text-purple-800',
    candidate: 'bg-orange-100 text-orange-800',
    customer: 'bg-indigo-100 text-indigo-800',
    vendor: 'bg-teal-100 text-teal-800',
    visitor: 'bg-pink-100 text-pink-800',
  };

  return (
    <div className="max-w-7xl mx-auto px-page-margin py-12">
      <header className="mb-10">
        <h1 className="font-headline text-3xl font-bold text-on-surface mb-2">All Modules & Forms</h1>
        <p className="text-on-surface-variant">Complete registry of all enabled modules and their forms. No role-based filtering applied.</p>
      </header>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <div className="bg-surface border border-outline-variant rounded-xl p-6">
          <div className="font-headline text-3xl font-bold text-primary">{enabledModules.length}</div>
          <div className="text-on-surface-variant text-sm mt-1">Enabled Modules</div>
        </div>
        <div className="bg-surface border border-outline-variant rounded-xl p-6">
          <div className="font-headline text-3xl font-bold text-primary">
            {enabledModules.filter(m => m.forms && m.forms.length > 0).length}
          </div>
          <div className="text-on-surface-variant text-sm mt-1">Modules with Forms</div>
        </div>
        <div className="bg-surface border border-outline-variant rounded-xl p-6">
          <div className="font-headline text-3xl font-bold text-primary">
            {enabledModules.reduce((acc, m) => acc + (m.forms?.length || 0), 0)}
          </div>
          <div className="text-on-surface-variant text-sm mt-1">Total Forms</div>
        </div>
        <div className="bg-surface border border-outline-variant rounded-xl p-6">
          <div className="font-headline text-3xl font-bold text-primary">{OPS_GROUPS.length}</div>
          <div className="text-on-surface-variant text-sm mt-1">Ops Groups</div>
        </div>
      </div>

      {/* All Modules Table */}
      <section className="mb-12">
        <h2 className="font-headline text-xl font-semibold text-on-surface mb-4">All Modules</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant">
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Module ID</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Label</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Path</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Access</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Ops Group</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Description</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Forms</th>
                <th className="pb-3 font-label text-label-md text-on-surface-variant">Actions</th>
              </tr>
            </thead>
            <tbody>
              {enabledModules.map((m) => (
                <tr key={m.id} className="border-b border-outline-variant/50 hover:bg-surface-container-low/50">
                  <td className="py-3 font-mono text-sm text-on-surface">{m.id}</td>
                  <td className="py-3 font-label text-label-md text-on-surface">{m.label ?? m.id}</td>
                  <td className="py-3 font-mono text-sm text-on-surface-variant">
                    <Link to={m.path} className="underline hover:text-primary">{m.path}</Link>
                  </td>
                  <td className="py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${accessColors[m.access] ?? 'bg-surface-container-high text-on-surface'}`}>
                      {m.access}
                    </span>
                  </td>
                  <td className="py-3 text-on-surface-variant text-sm">{m.opsGroup ?? '—'}</td>
                  <td className="py-3 text-on-surface-variant text-sm max-w-xs truncate">{m.desc ?? '—'}</td>
                  <td className="py-3">
                    {m.forms && m.forms.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {m.forms.map((f) => (
                          <span key={f.id} className="inline-flex items-center px-2 py-0.5 rounded bg-primary/10 text-primary text-xs font-mono">
                            {f.label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-on-surface-variant text-sm">—</span>
                    )}
                  </td>
                  <td className="py-3">
                    <Link to={m.path} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-sm font-label hover:bg-primary-container transition-colors">
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Forms Catalog */}
      <section className="mb-12">
        <h2 className="font-headline text-xl font-semibold text-on-surface mb-4">All Forms</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {enabledModules
            .filter(m => m.forms && m.forms.length > 0)
            .map((m) => (
              <div key={m.id} className="bg-surface border border-outline-variant rounded-xl p-6 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <Link to={m.path} className="font-label text-lg font-semibold text-on-surface hover:text-primary underline underline-offset-2">
                      {m.label ?? m.id}
                    </Link>
                    <div className="font-mono text-xs text-on-surface-variant mt-0.5">{m.path}</div>
                  </div>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${accessColors[m.access] ?? 'bg-surface-container-high text-on-surface'}`}>
                    {m.access}
                  </span>
                </div>
                <div className="space-y-2">
                  {m.forms?.map((f) => (
                    <Link
                      key={f.id}
                      to={m.path}
                      className="block p-3 rounded-lg bg-surface-container-low border border-outline-variant/50 hover:border-primary hover:bg-primary/5 transition-colors"
                    >
                      <div className="font-label text-label-md text-on-surface">{f.label}</div>
                      <div className="font-body text-xs text-on-surface-variant mt-0.5">Form ID: {f.id}</div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </section>

      {/* Ops Groups Breakdown */}
      <section>
        <h2 className="font-headline text-xl font-semibold text-on-surface mb-4">Ops Groups Breakdown</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {OPS_GROUPS.map((group) => {
            const modulesInGroup = enabledModules.filter(m => m.opsGroup === group.key && m.component);
            return (
              <div key={group.key} className="bg-surface border border-outline-variant rounded-xl p-6">
                <h3 className="font-label text-lg font-semibold text-on-surface mb-3 flex items-center gap-2">
                  {group.label}
                  <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-mono">{modulesInGroup.length}</span>
                </h3>
                <ul className="space-y-2">
                  {modulesInGroup.map((m) => (
                    <li key={m.id}>
                      <Link to={m.path} className="text-on-surface hover:text-primary text-sm underline underline-offset-2">
                        {m.label ?? m.id}
                      </Link>
                      <div className="font-mono text-xs text-on-surface-variant">{m.path}</div>
                    </li>
                  ))}
                  {modulesInGroup.length === 0 && (
                    <li className="text-on-surface-variant text-sm italic">No components in this group</li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}