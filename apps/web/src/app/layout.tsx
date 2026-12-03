import type { Metadata, Viewport } from "next"; //Типы для информации о сайте и настроек экрана
import type { ReactNode } from "react";   //Тип для содержимого React-компонентов
import { Inter } from "next/font/google"; //Подключение шрифта Inter
import "./globals.css";                   //Подключение общих стилей
import { QueryProvider } from "@/providers/QueryProvider"; // Общий кеш запросов
import { Toaster } from "sonner"; // Область показа уведомлений
import { HouseholdProvider } from "@/providers/HouseholdProvider"; //Текущий пользователь и дом

const inter = Inter({                     //Создаём настройку шрифта.
  subsets: ["latin", "cyrillic"],         //Поддержка латиницы и кириллицы.
  variable: "--font-inter",               //Имя CSS-переменной шрифта
});

export const metadata: Metadata = {                 //Метаданные всех страниц
  title: "Home",                                    //Задаём заголовок
  description: "Цифровой помощник для вашего дома", //Задаём описание
  applicationName: "Home",                          //Имя приложения для браузера
  appleWebApp: {                                    //iPhone: «На экран Домой» открывает сайт как приложение
    capable: true,                                  //Без адресной строки Safari
    title: "Home",                                  //Подпись под иконкой
    statusBarStyle: "default",                      //Светлая строка статуса — под наш белый фон
  },
};

export const viewport: Viewport = {                 //Настройки экрана (Next 14+ — отдельно от metadata)
  themeColor: "#ffffff",                            //Цвет панели браузера/статус-бара — как фон шапки
};

export default function RootLayout({                //Корневая оболочка; принимает children.
  children,
}: {
  children: ReactNode;                              //Тип содержимого страницы
}) {
  return (                                          //Возвращаем JSX. Язык документа — русский. Применяем CSS-переменную шрифта
    <html lang="ru"> 
      <body className={inter.variable}>
      <QueryProvider>
        <HouseholdProvider>
         {children}
        </HouseholdProvider>
         <Toaster position="top-right" />
        </QueryProvider>
      </body>
    </html>
  );
}
