"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { btnGhost, btnPrimary, card, inputCls } from "../admin-ui";

export interface TvDevice {
  device_id: string;
  name: string;
  paired_at: string | null;
  last_seen_at: string | null;
}

// TV har minute "main zinda hoon" bolta hai — 3 min ke andar dikha to Online
function isOnline(lastSeen: string | null) {
  return Boolean(lastSeen && Date.now() - new Date(lastSeen).getTime() < 3 * 60 * 1000);
}

const narrowInput = inputCls.replace("w-full", "");

function when(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

// 📺 Connect a TV — TV pe dikh raha 6 number ka code daalo, TV is school se jud jayega
export function TvConnect({ devices, ready }: { devices: TvDevice[]; ready: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const digits = code.replace(/\D/g, "").slice(0, 6);

  async function connect(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const { error: claimError } = await createClient().rpc("tv_pair_claim", { p_code: digits, p_name: name.trim() });
    setBusy(false);
    if (claimError) {
      setError(claimError.message);
      return;
    }
    setCode("");
    setName("");
    setMessage("✅ TV connected! It will show your school's notice board within a few seconds.");
    router.refresh();
  }

  async function disconnect(device: TvDevice) {
    if (!window.confirm(`Disconnect "${device.name || "TV"}"? It will stop showing your school and display a new code.`)) return;
    setRemoving(device.device_id);
    setError("");
    setMessage("");
    const { error: deleteError } = await createClient().from("tv_devices").delete().eq("device_id", device.device_id);
    setRemoving(null);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setMessage(`"${device.name || "TV"}" disconnected. It will show a new code within a minute.`);
    router.refresh();
  }

  return (
    <section className={`${card} space-y-4`}>
      <div>
        <h2 className="text-lg font-semibold">📺 Connect a TV</h2>
        <p className="text-sm text-slate-500">
          Install the TV app (or open <span className="font-mono">/display</span>) on the TV. It shows a 6-digit code — type it here. Nobody needs to touch the TV.
        </p>
      </div>

      <form onSubmit={(event) => void connect(event)} className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">
          Code on the TV
          <input
            value={digits}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            autoComplete="off"
            placeholder="123456"
            disabled={!ready || busy}
            className={`${narrowInput} w-40 text-center font-mono text-2xl tracking-[0.3em]`}
          />
        </label>
        <label className="text-sm font-medium">
          TV name <span className="font-normal text-slate-400">(optional)</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value.slice(0, 60))}
            placeholder="e.g. Main Gate TV"
            disabled={!ready || busy}
            className={`${narrowInput} w-56`}
          />
        </label>
        <button type="submit" disabled={!ready || busy || digits.length !== 6} className={btnPrimary}>
          {busy ? "Connecting…" : "Connect TV"}
        </button>
      </form>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-700">Connected TVs ({devices.length})</h3>
        {devices.length === 0 ? (
          <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">No TV connected yet.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {devices.map((device) => {
              const online = isOnline(device.last_seen_at);
              return (
                <li key={device.device_id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${online ? "bg-emerald-500" : "bg-slate-300"}`} />
                  <span className="font-medium">{device.name || "TV"}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${online ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                    {online ? "Online" : `Last seen ${when(device.last_seen_at)}`}
                  </span>
                  <span className="text-xs text-slate-400">Connected {when(device.paired_at)}</span>
                  <button
                    type="button"
                    onClick={() => void disconnect(device)}
                    disabled={removing === device.device_id}
                    className={`${btnGhost} ml-auto text-red-600`}
                  >
                    {removing === device.device_id ? "Disconnecting…" : "Disconnect"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
