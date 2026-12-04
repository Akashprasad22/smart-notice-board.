"use client";

import { useActionState } from "react";
import { setNewPassword, type ResetState } from "./actions";

const input =
  "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500";

// /teacher/reset-password — email ke link se yahan aate hain, naya password rakho
export default function ResetPasswordPage() {
  const [state, formAction, pending] = useActionState<ResetState, FormData>(setNewPassword, {});

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <form action={formAction} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-8 shadow-xl">
        <div className="text-center">
          <div className="text-5xl">🔑</div>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">Set a new password</h1>
          <p className="text-sm text-slate-500">Smart Notice Board · Staff Portal</p>
        </div>
        <label className="block">
          <span className="text-sm font-medium text-slate-700">New password (min 8)</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Retype new password</span>
          <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </label>
        {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save new password"}
        </button>
      </form>
    </main>
  );
}
