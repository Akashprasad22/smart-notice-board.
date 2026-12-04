"use client";

import { useMemo, type CSSProperties } from "react";
import type { CategoryTheme, PatternKind } from "@/lib/themes";

// Har notice ke liye same "random" positions (id se seed) — har render pe icons kudenge nahi
function seededRandom(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PATTERNS: Record<PatternKind, CSSProperties> = {
  dots: {
    backgroundImage: "radial-gradient(rgba(255,255,255,0.18) 1.5px, transparent 1.5px)",
    backgroundSize: "3vw 3vw",
  },
  stripes: {
    backgroundImage:
      "repeating-linear-gradient(-45deg, rgba(255,255,255,0.07) 0 1.2vw, transparent 1.2vw 3.6vw)",
  },
  grid: {
    backgroundImage:
      "linear-gradient(rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.07) 1px, transparent 1px)",
    backgroundSize: "4vw 4vw",
  },
  waves: {
    backgroundImage:
      "radial-gradient(circle at 50% 120%, transparent 38%, rgba(255,255,255,0.08) 39%, rgba(255,255,255,0.08) 41%, transparent 42%)",
    backgroundSize: "8vw 4vw",
  },
  none: {},
};

const CONFETTI_COLORS = ["#facc15", "#f472b6", "#60a5fa", "#34d399", "#f97316", "#ffffff", "#a78bfa"];

export function ThemeBackground({ theme, seed }: { theme: CategoryTheme; seed: string }) {
  const { floaters, particles } = useMemo(() => {
    const rand = seededRandom(seed);

    // Udte hue icons (theme ke motifs)
    const floaters = Array.from({ length: 14 }, (_, i) => ({
      icon: theme.motifs[i % theme.motifs.length],
      left: rand() * 100,
      size: 3 + rand() * 4.5,
      duration: 16 + rand() * 18,
      delay: -rand() * 30,
      opacity: 0.16 + rand() * 0.22,
      spin: (rand() > 0.5 ? 1 : -1) * (20 + rand() * 50),
    }));

    const count = theme.particles === "confetti" ? 36 : theme.particles === "sparkle" ? 28 : 0;
    const particles = Array.from({ length: count }, () => ({
      left: rand() * 100,
      top: rand() * 100,
      duration: 6 + rand() * 8,
      delay: -rand() * 14,
      color: CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)],
      size: 0.4 + rand() * 0.6,
    }));

    return { floaters, particles };
  }, [theme, seed]);

  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      {/* 1. Base gradient */}
      <div className="absolute inset-0 transition-opacity duration-1000" style={{ background: theme.background }} />

      {/* 2. Ghoomti roshni ki kirne (result / festival) */}
      {theme.rays && (
        <div
          className="absolute left-1/2 top-1/2 h-[220vmax] w-[220vmax] animate-spin-slow opacity-[0.07]"
          style={{
            marginLeft: "-110vmax",
            marginTop: "-110vmax",
            background:
              "repeating-conic-gradient(from 0deg, rgba(255,255,255,0.9) 0deg 6deg, transparent 6deg 18deg)",
          }}
        />
      )}

      {/* 3. Chamakte glow blobs */}
      <div
        className="absolute -left-[10vw] -top-[15vh] h-[60vh] w-[45vw] rounded-full blur-[8vw] opacity-30 mix-blend-screen animate-blob"
        style={{ background: theme.glows[0] }}
      />
      <div
        className="absolute -right-[8vw] bottom-[-20vh] h-[70vh] w-[50vw] rounded-full blur-[9vw] opacity-25 mix-blend-screen animate-blob [animation-delay:-9s]"
        style={{ background: theme.glows[1] }}
      />

      {/* 4. Pattern (dots / stripes / grid / waves) */}
      <div className="absolute inset-0" style={PATTERNS[theme.pattern]} />

      {/* 5. Udte hue icons */}
      {floaters.map((f, i) => (
        <span
          key={i}
          className="absolute bottom-0 animate-float-up select-none"
          style={
            {
              left: `${f.left}%`,
              fontSize: `${f.size}vw`,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--spin": `${f.spin}deg`,
            } as CSSProperties
          }
        >
          {f.icon}
        </span>
      ))}

      {/* 6. Confetti / sparkle */}
      {particles.map((p, i) =>
        theme.particles === "confetti" ? (
          <span
            key={i}
            className="absolute top-0 animate-confetti rounded-[2px]"
            style={{
              left: `${p.left}%`,
              width: `${p.size}vw`,
              height: `${p.size * 0.45}vw`,
              background: p.color,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
            }}
          />
        ) : (
          <span
            key={i}
            className="absolute animate-twinkle rounded-full bg-white"
            style={{
              left: `${p.left}%`,
              top: `${p.top}%`,
              width: `${p.size * 0.35}vw`,
              height: `${p.size * 0.35}vw`,
              boxShadow: `0 0 ${p.size}vw ${p.size * 0.3}vw ${p.color}`,
              animationDuration: `${p.duration * 0.4}s`,
              animationDelay: `${p.delay * 0.4}s`,
            }}
          />
        ),
      )}

      {/* 7. Bada watermark icon (right side) */}
      <div className="absolute right-[-4vw] top-[18vh] text-[34vw] leading-none opacity-[0.10] animate-sway select-none">
        {theme.icon}
      </div>

      {/* 8. Vignette — text padhne mein aasaan */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.15) 55%, rgba(0,0,0,0) 100%), radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.45) 100%)",
        }}
      />
    </div>
  );
}
