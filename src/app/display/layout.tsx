import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "TV Display · Smart Notice Board",
  robots: { index: false, follow: false },
};

// TV pe zoom/scroll band — screen hamesha fullscreen 16:9
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#000000",
};

// TV Display ka apna layout: koi header, menu ya teacher control nahi — sirf fullscreen screen
export default function DisplayLayout({ children }: { children: React.ReactNode }) {
  return <div className="fixed inset-0 overflow-hidden bg-black">{children}</div>;
}
