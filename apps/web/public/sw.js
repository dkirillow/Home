// Service worker Home: только push-уведомления. Страницы и файлы НЕ кешируем —
// сайт всегда грузится свежим, как и без service worker.
// Лежит в public/, чтобы отдаваться по /sw.js: так его область — весь сайт (scope "/")

// Сервер прислал push: { title, body, url } (см. apps/api/src/modules/notifications)
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};

  event.waitUntil(
    self.registration.showNotification(data.title || "Home", {
      body: data.body || "",
      icon: "/icon/192",
      badge: "/icon/192",
      lang: "ru",
      // Куда вести по клику — забираем в notificationclick
      data: { url: data.url || "/" },
    }),
  );
});

// Клик по уведомлению: открытая вкладка Home — переходим в ней, иначе открываем новую
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const client = clients.find((item) => item.url.startsWith(self.location.origin));
      if (client) {
        return client.focus().then((focused) => focused.navigate(url));
      }
      return self.clients.openWindow(url);
    }),
  );
});
