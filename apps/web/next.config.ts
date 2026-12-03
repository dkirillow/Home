import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() { //Возвращаем правила proxy
    return [         //Возвращаем массив правил
      {
        source: "/api/:path*", // Перехватываем все запросы /api/*
        destination: `${process.env.API_URL ?? "http://localhost:3001"}/api/:path*`, // Адрес назначения на NestJS. Берём адрес из env или локальный fallback
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/reset-password",
        headers: [
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
          {
            key: "Cache-Control",
            value: "no-store",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex",
          },
        ],
      },
      {
        source: "/accept-invitation",
        headers: [
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
          {
            key: "Cache-Control",
            value: "no-store",
          },
          {
            key: "X-Robots-Tag",
            value: "noindex",
          },
        ],
      },
      ...["/login", "/register"].map((source) => ({
        source,
        headers: [
          {
            key: "Referrer-Policy",
            value: "no-referrer",
          },
        ],
      })),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig; //Передаём конфигурацию Next.js.
