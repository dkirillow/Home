// Иконки сайта: Next сам добавит <link rel="icon"> в <head>.
// Два размера — их же берёт manifest.ts: Android для установки требует 192 и 512 px.
import { renderAppIcon } from "@/lib/app-icon";

export const contentType = "image/png";

// Каждый объект — отдельная картинка по адресу /icon/<id>
export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string> }) {
  return renderAppIcon(Number(await id));
}
