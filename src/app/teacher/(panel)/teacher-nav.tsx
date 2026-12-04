"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; exact?: boolean };

const TEACHER_ITEMS: Item[] = [
  { href: "/teacher", label: "📋 Notices", exact: true },
  { href: "/teacher/events", label: "🎉 Events" },
];

const ADMIN_ITEMS: Item[] = [
  { href: "/teacher", label: "📋 Notices", exact: true },
  { href: "/teacher/overview", label: "📊 Overview" },
  { href: "/teacher/alert", label: "🚨 Alert" },
  { href: "/teacher/calendar", label: "📅 Calendar" },
  { href: "/teacher/screen", label: "📺 Screen" },
  { href: "/teacher/gallery", label: "🖼️ Photo Gallery" },
  { href: "/teacher/news", label: "📰 News" },
  { href: "/teacher/world-news", label: "🌍 World News" },
  { href: "/teacher/activity", label: "📝 Activity" },
  { href: "/teacher/storage", label: "🧹 Storage" },
  { href: "/teacher/settings", label: "⚙️ Settings" },
];

function NavLinks({ items, path, admin }: { items: Item[]; path: string; admin?: boolean }) {
  return (
    <>
      {items.map((it) => {
        const active = it.exact ? path === it.href : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 font-medium transition ${
              active
                ? admin
                  ? "bg-slate-900 text-white"
                  : "bg-indigo-600 text-white"
                : admin
                  ? "text-slate-600 hover:bg-slate-200"
                  : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {it.label}
          </Link>
        );
      })}
    </>
  );
}

// Teacher Panel ka menu — jis page pe ho wo highlight
export function TeacherNav() {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm">
      <NavLinks items={TEACHER_ITEMS} path={path} />
    </nav>
  );
}

// Admin tools — header ke neeche doosri line mein
export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="flex items-center gap-1 overflow-x-auto text-sm">
      <span className="mr-1 whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-slate-400">
        Admin
      </span>
      <NavLinks items={ADMIN_ITEMS} path={path} admin />
    </nav>
  );
}
