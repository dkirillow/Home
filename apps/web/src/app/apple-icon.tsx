// Иконка для iPhone/iPad: её Safari берёт при «На экран Домой» (manifest-иконки iOS не читает).
// 180×180 — размер, который iOS рекомендует для apple-touch-icon.
import { renderAppIcon } from "@/lib/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return renderAppIcon(size.width);
}
