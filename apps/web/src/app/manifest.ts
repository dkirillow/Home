// Web App Manifest: описывает Home как приложение — имя на рабочем столе, иконки, цвета.
// Next отдаёт его по /manifest.webmanifest и сам добавляет <link rel="manifest">.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Home — память дома",
    short_name: "Home", // подпись под иконкой
    description: "Цифровой помощник для вашего дома",
    lang: "ru",
    start_url: "/", // что открывается при запуске с рабочего стола
    scope: "/",
    display: "standalone", // без адресной строки, как отдельное приложение
    background_color: "#ffffff", // фон заставки при запуске (--bg)
    theme_color: "#ffffff", // цвет строки состояния — как viewport.themeColor в layout.tsx
    icons: [
      // any — обычная иконка; maskable — Android может обрезать её в круг (поля заложены в app-icon.tsx)
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
