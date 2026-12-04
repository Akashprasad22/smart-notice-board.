// Admin pages ke chhote common UI hisse

export function PageTitle({ icon, title, sub }: { icon: string; title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-bold">
        {icon} {title}
      </h1>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
    </div>
  );
}

export function MigrationNeeded({ n }: { n: string }) {
  return (
    <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
      ⚠️ This feature needs <b>migration {n}</b>. Please run it in the Supabase SQL Editor, then refresh this page.
    </p>
  );
}

export const card = "rounded-2xl bg-white p-5 shadow-sm";
export const inputCls =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500";
export const btnPrimary =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60";
export const btnGhost = "rounded-lg border px-3 py-1.5 text-sm hover:bg-slate-50 disabled:opacity-50";
