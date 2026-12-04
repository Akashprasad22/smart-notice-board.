/* eslint-disable @next/next/no-img-element -- Supabase Storage ki public image, TV pe seedha dikhani hai */

// Notice ki photo/poster: peeche usi photo ka blur, aage poori photo (kategi nahi)
export function MediaImage({ src }: { src: string }) {
  return (
    <div className="relative h-[66vh] w-full overflow-hidden rounded-[1.5vw] border border-white/25 bg-black/30 shadow-2xl">
      <img src={src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
      <img src={src} alt="" className="relative h-full w-full object-contain" />
    </div>
  );
}
