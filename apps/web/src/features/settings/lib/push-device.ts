//Тут всё, что касается push в самом браузере: поддержка, разрешение, service worker, подписка.
//Сервер про это ничего не знает — он получает только готовую подписку (endpoint и ключи)

//Состояние push на этом устройстве — от него зависит, что показать в карточке
export type PushDeviceState =
  | "unsupported" //Браузер не умеет push
  | "ios-install" //iPhone/iPad в Safari: push работает только из приложения на экране «Домой»
  | "denied"      //Пользователь запретил уведомления — включить можно только в настройках браузера
  | "off"         //Можно включить
  | "on";         //Это устройство подписано

const SW_URL = "/sw.js";

//iPhone/iPad, открытый не с иконки на экране «Домой»
function isIosBrowser() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    //iPadOS притворяется Mac, но у Mac нет сенсорного экрана
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  return ios && !standalone;
}

export async function getPushDeviceState(): Promise<PushDeviceState> {
  if (isIosBrowser()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "denied") return "denied";

  const subscription = await getSubscription();
  return subscription ? "on" : "off";
}

//Текущая подписка этого браузера; null — не подписан
export async function getSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration(SW_URL);
  return registration ? registration.pushManager.getSubscription() : null;
}

//VAPID-ключ приходит строкой base64url, а PushManager ждёт байты
function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + "=".repeat((4 - (value.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

//Включить: спросить разрешение → зарегистрировать service worker → подписаться у push-сервиса браузера.
//Вызывать только из обработчика клика: Safari не покажет запрос разрешения без действия пользователя
export async function subscribeDevice(vapidPublicKey: string): Promise<PushSubscriptionJSON> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Уведомления не разрешены в браузере");
  }

  await navigator.serviceWorker.register(SW_URL, { scope: "/", updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true, //Каждый push обязан показать уведомление — тихих не бывает
      applicationServerKey: base64UrlToBytes(vapidPublicKey),
    }));

  return subscription.toJSON();
}

//Выключить на этом устройстве; возвращает endpoint, чтобы удалить подписку и на сервере
export async function unsubscribeDevice(): Promise<string | null> {
  const subscription = await getSubscription();
  if (!subscription) return null;
  await subscription.unsubscribe();
  return subscription.endpoint;
}

//Часовой пояс устройства, например «Europe/Belgrade»
export function deviceTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
