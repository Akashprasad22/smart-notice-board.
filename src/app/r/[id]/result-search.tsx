"use client";

import { useMemo, useState } from "react";
import type { ResultData } from "@/lib/results";

// Student ke phone pe: roll number / naam se apna result dhoondho
export function ResultSearch({ result, fetchedAt }: { result: ResultData; fetchedAt: string | null }) {
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return result.rows;
    return result.rows.filter((r) => r.some((c) => c.toLowerCase().includes(s)));
  }, [q, result.rows]);

  return (
    <div className="space-y-3">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="🔍 Search your roll number or name"
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
      />
      <p className="text-xs text-slate-500">
        {rows.length} of {result.rows.length} rows
        {fetchedAt && ` · updated ${new Date(fetchedAt).toLocaleString("en-IN")}`}
      </p>

      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-900 text-white">
            <tr>
              {result.headers.map((h, i) => (
                <th key={i} className="whitespace-nowrap px-3 py-2 text-left font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={i % 2 ? "bg-slate-50" : "bg-white"}>
                {r.map((c, j) => (
                  <td key={j} className="whitespace-nowrap px-3 py-2">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={result.headers.length} className="px-3 py-6 text-center text-slate-500">
                  No match found. Please check your roll number.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
