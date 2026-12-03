// Иконка приложения для вкладки, iPhone «На экран Домой» и Android (manifest).
// Рисуем её кодом, а не храним PNG: один источник для всех размеров.
// Это JSX для ImageResponse (next/og), а не React-компонент страницы: работают только inline-стили и flex.
import { ImageResponse } from "next/og";

// Тот же тёмный, что у основных кнопок (--primary в globals.css)
export const APP_ICON_BACKGROUND = "#1c1c1e";

// Домик из lucide-react (House) — как в шапке сайта, только белый на тёмном фоне
export function renderAppIcon(size: number) {
  // Знак занимает ~55% квадрата: остаток — поля, чтобы Android мог обрезать иконку в круг (maskable)
  const glyph = Math.round(size * 0.55);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: APP_ICON_BACKGROUND,
        }}
      >
        <svg
          width={glyph}
          height={glyph}
          viewBox="0 0 24 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
          <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
