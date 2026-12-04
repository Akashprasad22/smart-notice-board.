"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { addCalendarItem, deleteCalendarItem, type CalendarState } from "./actions";
import { btnPrimary, card, inputCls } from "../admin-ui";

export function AddCalendarForm() {
  const [state, formAction, pending] = useActionState<CalendarState, FormData>(addCalendarItem, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className={`${card} space-y-3`}>
      <h2 className="font-semibold">➕ Add to calendar</h2>
      <label className="block">
        <span className="text-sm font-medium">Title *</span>
        <input name="title" required maxLength={120} className={inputCls} placeholder="Diwali Holidays" />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-sm font-medium">Type</span>
          <select name="kind" defaultValue="holiday" className={inputCls}>
            <option value="holiday">🏖️ Holiday</option>
            <option value="exam">📝 Exam</option>
            <option value="event">🎉 Event</option>
            <option value="other">📅 Other</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium">From *</span>
          <input name="start_date" type="date" required className={inputCls} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">To (optional)</span>
          <input name="end_date" type="date" className={inputCls} />
        </label>
      </div>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Adding..." : "Add"}
      </button>
    </form>
  );
}

export function DeleteCalendarButton({ id, title }: { id: string; title: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(`Remove “${title}” from the calendar?`)) startTransition(async () => void (await deleteCalendarItem(id)));
      }}
      className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      Delete
    </button>
  );
}
