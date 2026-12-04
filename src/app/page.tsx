import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-10 p-6">
      <div className="text-center">
        <h1 className="text-4xl sm:text-5xl font-bold">📢 Smart Notice Board</h1>
        <p className="mt-3 text-slate-400">School &amp; College Digital Notice System</p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 w-full max-w-2xl">
        <Link
          href="/teacher/login"
          className="rounded-2xl bg-slate-800 hover:bg-slate-700 transition p-8 text-center"
        >
          <div className="text-5xl">🛡️</div>
          <h2 className="mt-4 text-2xl font-semibold">Admin Panel</h2>
          <p className="mt-2 text-slate-400 text-sm">Manage notices, events, gallery and TV settings</p>
        </Link>

        <Link
          href="/display"
          className="rounded-2xl bg-indigo-700 hover:bg-indigo-600 transition p-8 text-center"
        >
          <div className="text-5xl">📺</div>
          <h2 className="mt-4 text-2xl font-semibold">TV Display</h2>
          <p className="mt-2 text-indigo-200 text-sm">Open fullscreen on the 55&quot; screen</p>
        </Link>
      </div>
    </main>
  );
}
