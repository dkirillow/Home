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
        //Service worker для push: браузер всегда берёт свежую версию, а не из кеша
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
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
