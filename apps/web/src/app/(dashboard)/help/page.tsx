//Страница «Помощь»: короткие ответы по каждому разделу. Статичный текст — запросов к API нет,
//поэтому страница серверная и без "use client"
import type { Metadata } from "next";
import { MAX_DOCUMENT_SIZE_BYTES } from "@home/shared";
import { Box, Copy, ListChecks, Sparkles, Users, Wallet, type LucideIcon } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Помощь · Home" };

//Лимит берём из shared — тот же, что проверяет API, текст не разойдётся с кодом
const MAX_FILE_MB = MAX_DOCUMENT_SIZE_BYTES / 1024 / 1024;

type HelpSection = {
  icon: LucideIcon;
  title: string;
  items: { question: string; answer: string }[];
};

const SECTIONS: HelpSection[] = [
  {
    icon: Box,
    title: "Имущество",
    items: [
      {
        question: "Что сюда добавлять?",
        answer:
          "Технику, мебель и всё, у чего есть гарантия или обслуживание. Укажите дату покупки и срок гарантии — Home сам покажет, когда гарантия истекает.",
      },
      {
        question: "Как прикрепить чек к предмету?",
        answer: "Откройте карточку предмета и загрузите файл — он появится и в разделе «Документы».",
      },
    ],
  },
  {
    icon: Copy,
    title: "Документы",
    items: [
      {
        question: "Какие файлы можно загрузить?",
        answer: `PDF, JPG, PNG и WEBP размером до ${MAX_FILE_MB} МБ. Файлы видят только участники вашего дома.`,
      },
    ],
  },
  {
    icon: Wallet,
    title: "Финансы",
    items: [
      {
        question: "Как учитываются платежи?",
        answer:
          "Добавьте предстоящий платёж со сроком оплаты. Когда оплатите — нажмите «Оплачено», и сумма попадёт в «Оплачено за месяц» и в категории.",
      },
      {
        question: "Почему нельзя выбрать прошедшую дату?",
        answer: "Срок нового платежа не может быть в прошлом. Уже просроченный платёж можно оплатить или переименовать.",
      },
    ],
  },
  {
    icon: ListChecks,
    title: "Дела и покупки",
    items: [
      {
        question: "Как отметить задачу выполненной?",
        answer: "Поставьте галочку в строке задачи. Чтобы изменить задачу, нажмите на строку, чтобы удалить — на корзину.",
      },
      {
        question: "Где список покупок?",
        answer: "На той же странице, на вкладке покупок. Купленное отмечается галочкой.",
      },
    ],
  },
  {
    icon: Sparkles,
    title: "Home AI",
    items: [
      {
        question: "Что умеет помощник?",
        answer:
          "Отвечает на вопросы о вашем доме: платежи, гарантии, документы, задачи. Цифры он берёт из ваших данных, а не придумывает. Если данных нет, так и скажет.",
      },
      {
        question: "Может ли AI что-то изменить сам?",
        answer: "Нет. AI только готовит черновик задачи — сохранится она, только когда вы нажмёте «Создать».",
      },
    ],
  },
  {
    icon: Users,
    title: "Дом и участники",
    items: [
      {
        question: "Кто видит мои данные?",
        answer: "Только участники вашего дома. Данные разных домов не пересекаются.",
      },
      {
        question: "Как переключиться на другой дом?",
        answer: "Через переключатель дома в шапке. Список участников — в меню, пункт «Участники».",
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-160">
      <PageHeader title="Помощь" description="Коротко о каждом разделе Home" />

      <div className="space-y-4">
        {SECTIONS.map((section) => (
          <Card key={section.title} className="gap-0 p-0">
            <h2 className="flex items-center gap-2 px-4 pt-4 pb-2 text-[17px] font-semibold sm:px-5 lg:px-6 lg:text-lg">
              <section.icon className="size-5" strokeWidth={1.5} aria-hidden />
              {section.title}
            </h2>

            {/* details/summary — встроенное в браузер раскрытие: без useState, работает с клавиатуры */}
            <div className="divide-y">
              {section.items.map((item) => (
                <details key={item.question} className="group px-4 sm:px-5 lg:px-6">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-4 text-sm text-muted-foreground">{item.answer}</p>
                </details>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
