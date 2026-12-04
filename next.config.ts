import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // TV screen se Next.js ka development badge (N icon) hatao.
  devIndicators: false,

  // School ke Wi-Fi / LAN pe doosre computer, TV aur phone se dev server khul sake
  // (jaise http://192.168.1.8:3000). Online hosting ke baad iski zaroorat nahi.
  allowedDevOrigins: ["192.168.1.8", "192.168.1.177", "192.168.*.*", "10.*.*.*", "*.local"],

  // Purane bookmarks/links tootein nahi: /admin → /teacher, /login → /teacher/login
  async redirects() {
    return [
      { source: "/admin", destination: "/teacher", permanent: false },
      { source: "/admin/:path*", destination: "/teacher/:path*", permanent: false },
      { source: "/login", destination: "/teacher/login", permanent: false },
      { source: "/signup", destination: "/teacher/login?mode=signup", permanent: false },
    ];
  },
};

export default nextConfig;
