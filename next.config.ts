import type { NextConfig } from "next";

const LOGIN_URL = process.env.NEXT_PUBLIC_LOGIN_URL ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  // Este módulo solo puede mostrarse incrustado dentro de frontend-login.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${new URL(LOGIN_URL).origin}`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
