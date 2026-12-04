"use client";

import { useActionState, useRef, useTransition } from "react";
import { endAlert, startAlert, type AlertState } from "./actions";
import { btnGhost, card, inputCls } from "../admin-ui";

const PRESETS = [
  { title: "School Closed Today", message: "Due to heavy rain, the school will remain closed today. Stay safe." },
  { title: "Fire Drill in Progress", message: "Please follow your teacher and walk calmly to the assembly ground." },
  { title: "Evacuate the Building", message: "Leave the building immediately using the nearest exit. Do not use lifts." },
  { title: "Stay in Your Classroom", message: "All students must stay inside classrooms until further notice." },
];

export function AlertForm() {
  const [state, formAction, pending] = useActionState<AlertState, FormData>(startAlert, {});
  const titleRef = useRef<HTMLInputElement>(null);
  const msgRef = useRef<HTMLTextAreaElement>(null);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm("Show this emergency alert on ALL TV screens now?")) e.preventDefault();
      }}
      className={`${card} space-y-4 border-2 border-red-200`}
    >
      <h2 className="text-lg font-semibold text-red-700">🚨 Start a new alert</h2>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.title}
            type="button"
            onClick={() => {
              if (titleRef.current) titleRef.current.value = p.title;
              if (msgRef.current) msgRef.current.value = p.message;
            }}
            className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs text-red-700 hover:bg-red-100"
          >
            {p.title}
          </button>
        ))}
      </div>

      <label className="block">
        <span className="text-sm font-medium">Alert title *</span>
        <input ref={titleRef} name="title" required maxLength={120} className={inputCls} placeholder="School Closed Today" />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Message</span>
        <textarea ref={msgRef} name="message" rows={3} maxLength={500} className={inputCls} />
      </label>

      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-red-600 py-3 text-lg font-bold text-white shadow-lg hover:bg-red-500 disabled:opacity-60"
      >
        {pending ? "Starting..." : "🚨 Show on all TVs now"}
      </button>
    </form>
  );
}

export function EndAlertButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(async () => void (await endAlert(id)))}
      className={`${btnGhost} border-white/60 bg-white font-semibold text-red-700`}
    >
      {pending ? "Ending..." : "✓ End Alert"}
    </button>
  );
}
