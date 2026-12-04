"use client";

import { useState, useTransition } from "react";
import { sendPasswordReset, setRole, updateTeacher, type Role } from "./actions";

export type TeacherRowData = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: Role;
  department: string | null;
  created_at: string;
};

const badge: Record<Role, string> = {
  pending: "bg-amber-100 text-amber-800",
  teacher: "bg-emerald-100 text-emerald-800",
  admin: "bg-indigo-100 text-indigo-800",
  blocked: "bg-red-100 text-red-700",
};

const btn = "rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-50";

// Ek teacher ki row: details edit, role, block, password reset
export function TeacherRow({ p, isSelf }: { p: TeacherRowData; isSelf: boolean }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(p.full_name ?? "");
  const [dept, setDept] = useState(p.department ?? "");
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  function run(fn: () => Promise<{ error?: string; success?: string }>, okText?: string) {
    setMsg(undefined);
    startTransition(async () => {
      const res = await fn();
      if (res.error) setMsg({ ok: false, text: res.error });
      else if (res.success || okText) setMsg({ ok: true, text: res.success ?? okText! });
    });
  }

  function change(role: Role, question?: string) {
    if (question && !confirm(question)) return;
    run(() => setRole(p.id, role));
  }

  return (
    <li className={`rounded-xl bg-white p-4 shadow-sm ${p.role === "blocked" ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="rounded-lg border px-3 py-1.5 text-sm"
              />
              <input
                value={dept}
                onChange={(e) => setDept(e.target.value)}
                placeholder="Department (e.g. Science)"
                className="rounded-lg border px-3 py-1.5 text-sm"
              />
              <div className="flex gap-2 sm:col-span-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const r = await updateTeacher(p.id, name, dept);
                      if (!r.error) setEditing(false);
                      return r;
                    }, "Saved ✓")
                  }
                  className={`${btn} bg-indigo-600 text-white hover:bg-indigo-500`}
                >
                  Save
                </button>
                <button type="button" onClick={() => setEditing(false)} className={`${btn} border hover:bg-slate-50`}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="truncate font-semibold">
                {p.full_name ?? "—"} {isSelf && <span className="text-xs font-normal text-slate-400">(you)</span>}
              </p>
              <p className="truncate text-sm text-slate-500">
                {p.email ?? "(no email)"}
                {p.department && <span className="ml-2 rounded bg-slate-100 px-1.5 text-xs">{p.department}</span>}
              </p>
              <p className="text-xs text-slate-400">Joined {new Date(p.created_at).toLocaleDateString("en-IN")}</p>
            </>
          )}
        </div>

        <span className={`rounded-full px-3 py-1 text-xs capitalize ${badge[p.role] ?? badge.pending}`}>{p.role}</span>
      </div>

      {!editing && (
        <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
          <button type="button" onClick={() => setEditing(true)} className={`${btn} border hover:bg-slate-50`}>
            ✏️ Edit details
          </button>
          {p.email && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (confirm(`Send a password reset link to ${p.email}?`)) run(() => sendPasswordReset(p.email!));
              }}
              className={`${btn} border hover:bg-slate-50`}
            >
              🔑 Send password reset
            </button>
          )}

          {!isSelf && p.role === "pending" && (
            <button type="button" disabled={pending} onClick={() => change("teacher")} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-500`}>
              ✓ Approve
            </button>
          )}
          {!isSelf && p.role === "teacher" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => change("admin", "Make this user an admin? They will be able to manage everything.")}
              className={`${btn} border hover:bg-slate-50`}
            >
              🛡️ Make Admin
            </button>
          )}
          {!isSelf && p.role === "admin" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => change("teacher", "Change this admin back to a teacher?")}
              className={`${btn} border hover:bg-slate-50`}
            >
              Make Teacher
            </button>
          )}
          {!isSelf && p.role !== "blocked" && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                change("blocked", `Block ${p.full_name ?? "this user"}? They will not be able to use the panel at all.`)
              }
              className={`${btn} border border-red-200 text-red-600 hover:bg-red-50`}
            >
              🚫 Block
            </button>
          )}
          {!isSelf && p.role === "blocked" && (
            <button type="button" disabled={pending} onClick={() => change("teacher")} className={`${btn} border hover:bg-slate-50`}>
              ↩ Unblock (as teacher)
            </button>
          )}
        </div>
      )}
      {msg && <p className={`mt-2 text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
    </li>
  );
}
