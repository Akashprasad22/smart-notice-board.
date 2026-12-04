/* eslint-disable @next/next/no-img-element -- Supabase Storage ka logo */

// School ka logo; logo na ho to 🏫
// data-tv-logo → TV app (exe) mein logo pe 4 baar jaldi tap = app band
export function SchoolLogo({ url, className }: { url: string | null; className: string }) {
  if (!url) return <span data-tv-logo className={`flex items-center justify-center leading-none ${className}`}>🏫</span>;
  return <img data-tv-logo src={url} alt="" className={`object-contain ${className}`} />;
}
