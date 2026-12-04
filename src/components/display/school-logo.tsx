/* eslint-disable @next/next/no-img-element -- Supabase Storage ka logo */

// School ka logo; logo na ho to 🏫
export function SchoolLogo({ url, className }: { url: string | null; className: string }) {
  if (!url) return <span className={`flex items-center justify-center leading-none ${className}`}>🏫</span>;
  return <img src={url} alt="" className={`object-contain ${className}`} />;
}
