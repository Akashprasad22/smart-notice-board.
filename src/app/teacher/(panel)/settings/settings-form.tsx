"use client";

/* eslint-disable @next/next/no-img-element -- logo preview */

import { useActionState, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { IMAGE_TYPES, MEDIA_BUCKET } from "@/lib/media";
import { LOGO_MAX_BYTES, type SchoolSettings } from "@/lib/school";
import { saveSchoolSettings, type SettingsState } from "./actions";

const input =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500";

export function SettingsForm({ initial, tvEnabled }: { initial: SchoolSettings; tvEnabled: boolean }) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(saveSchoolSettings, {});

  // Logo: path form ke saath jaata hai; upload seedha storage mein
  const [logoPath, setLogoPath] = useState(initial.logo_path ?? "");
  const [logoPreview, setLogoPreview] = useState(initial.logo_url ?? "");
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState<string>();

  async function onLogoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLogoError(undefined);
    if (!IMAGE_TYPES.includes(file.type)) return setLogoError("Logo must be a JPG, PNG, WEBP or GIF image.");
    if (file.size > LOGO_MAX_BYTES) return setLogoError("Logo is too large. Maximum size is 5 MB.");

    setLogoBusy(true);
    try {
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Please sign in again.");
      const ext = (file.name.split(".").pop() ?? "png").toLowerCase().slice(0, 5);
      const path = `${auth.user.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw new Error(error.message);

      // Is session mein pehle upload kiya (abhi save nahi hua) logo ho to hata do
      if (logoPath && logoPath !== initial.logo_path) await supabase.storage.from(MEDIA_BUCKET).remove([logoPath]);
      setLogoPath(path);
      setLogoPreview(URL.createObjectURL(file));
    } catch (err) {
      setLogoError(`Logo upload failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLogoBusy(false);
    }
  }

  function removeLogo() {
    setLogoPath("");
    setLogoPreview("");
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="logo_path" value={logoPath} />

      {/* Logo */}
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">School Logo</h2>
        <div className="mt-4 flex items-center gap-5">
          <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border bg-slate-50 text-5xl">
            {logoPreview ? <img src={logoPreview} alt="School logo" className="h-full w-full object-contain" /> : "🏫"}
          </div>
          <div className="space-y-2">
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 ${logoBusy ? "pointer-events-none opacity-60" : ""}`}
            >
              {logoBusy ? "Uploading..." : logoPreview ? "Change logo" : "Upload logo"}
              <input type="file" accept={IMAGE_TYPES.join(",")} onChange={onLogoPick} className="sr-only" />
            </label>
            {logoPreview && (
              <button type="button" onClick={removeLogo} className="ml-2 text-sm text-red-600 hover:underline">
                Remove
              </button>
            )}
            <p className="text-xs text-slate-400">Square PNG with transparent background works best · max 5 MB</p>
            {logoError && <p className="text-sm text-red-600">{logoError}</p>}
          </div>
        </div>
      </section>

      {/* Basic details */}
      <section className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">School Details</h2>
        <label className="block">
          <span className="text-sm font-medium">School / College name *</span>
          <input name="school_name" required maxLength={120} defaultValue={initial.school_name} className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Tagline (shown under the name)</span>
          <input
            name="tagline"
            maxLength={120}
            defaultValue={initial.tagline ?? ""}
            className={input}
            placeholder="Digital Notice Board"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Address</span>
          <input name="address" maxLength={300} defaultValue={initial.address ?? ""} className={input} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium">Phone</span>
            <input name="phone" type="tel" maxLength={40} defaultValue={initial.phone ?? ""} className={input} />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Email</span>
            <input name="email" type="email" maxLength={200} defaultValue={initial.email ?? ""} className={input} />
          </label>
        </div>
        <label className="block">
          <span className="text-sm font-medium">Website</span>
          <input
            name="website"
            maxLength={300}
            defaultValue={initial.website ?? ""}
            className={input}
            placeholder="www.myschool.edu.in"
          />
        </label>
      </section>

      {/* TV ticker */}
      <section className="rounded-2xl bg-white p-6 shadow-sm space-y-2">
        <h2 className="text-lg font-semibold">TV Scrolling Message</h2>
        <p className="text-sm text-slate-500">
          Shown first in the bottom scrolling line of the TV, before the notice titles. Leave empty to show only notices.
        </p>
        <input
          name="ticker_message"
          maxLength={300}
          defaultValue={initial.ticker_message ?? ""}
          className={input}
          placeholder="Welcome to our school! Admissions open for 2027-28."
        />
      </section>

      {/* TV settings + approval (migration 008) */}
      {tvEnabled ? (
        <>
          <input type="hidden" name="tv_settings_enabled" value="1" />
          <section className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-semibold">📺 TV Display Settings</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium">Each notice stays for</span>
                <select name="slide_seconds" defaultValue={String(initial.slide_seconds ?? 10)} className={input}>
                  {[5, 8, 10, 12, 15, 20, 30, 45, 60].map((s) => (
                    <option key={s} value={s}>
                      {s} seconds
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium">Bottom scrolling line speed</span>
                <select name="ticker_speed" defaultValue={initial.ticker_speed ?? "normal"} className={input}>
                  <option value="slow">🐢 Slow</option>
                  <option value="normal">Normal</option>
                  <option value="fast">⚡ Fast</option>
                </select>
              </label>
            </div>

            <div className="rounded-xl border p-4 space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  name="sleep_enabled"
                  defaultChecked={Boolean(initial.sleep_start && initial.sleep_end)}
                  className="size-4"
                />
                🌙 Night / sleep mode (TV shows only the clock)
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm">Sleep from</span>
                  <input
                    name="sleep_start"
                    type="time"
                    defaultValue={initial.sleep_start?.slice(0, 5) ?? "18:00"}
                    className={input}
                  />
                </label>
                <label className="block">
                  <span className="text-sm">Wake up at</span>
                  <input
                    name="sleep_end"
                    type="time"
                    defaultValue={initial.sleep_end?.slice(0, 5) ?? "07:00"}
                    className={input}
                  />
                </label>
              </div>
            </div>
          </section>

          <section id="approval" className="rounded-2xl bg-white p-6 shadow-sm space-y-2">
            <h2 className="text-lg font-semibold">✅ Notice Approval</h2>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="require_approval"
                defaultChecked={Boolean(initial.require_approval)}
                className="mt-0.5 size-4"
              />
              <span>
                <b>Teachers&apos; notices need admin approval</b>
                <span className="block text-slate-500">
                  When ON, a teacher&apos;s new or edited notice waits in ✅ Approvals and reaches the TV only after an
                  admin approves it. Admins&apos; own notices always go live directly.
                </span>
              </span>
            </label>
          </section>
        </>
      ) : (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          📺 TV display settings, night mode and notice approval appear here after you run <b>migration 008</b>.
        </p>
      )}

      {state.error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{state.success}</p>}

      <button
        type="submit"
        disabled={pending || logoBusy}
        className="w-full rounded-lg bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save Settings"}
      </button>
    </form>
  );
}
