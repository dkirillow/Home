"use client";

//Тут находится общий контейнер формы: Dialog на компьютере и Sheet на телефоне
import {
  useEffect, //Подписываемся на изменение ширины экрана
  useState,  //Храним признак мобильного экрана
  type ReactNode,
} from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type FormDialogProps = {
  open: boolean;                            //Открыта ли форма
  onOpenChange: (open: boolean) => void;    //Сообщаем родителю об изменении
  title: string;                            //Заголовок формы
  children: ReactNode;                      //Поля и кнопки формы
};

export function FormDialog({
  open,
  onOpenChange,
  title,
  children,
}: FormDialogProps) {
  const [mobile, setMobile] = useState(false);             //До монтирования используем Dialog

  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px)"); //Мобильный breakpoint

    const update = () => {
      setMobile(media.matches);
    };

    update(); //Проверяем ширину после монтирования

    media.addEventListener("change", update); //Следим за изменением ширины

    return () => {
      media.removeEventListener("change", update);
    }; //Удаляем подписку при размонтировании
  }, []);

  if (mobile) {
    return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
      >
        <SheetContent
          side="bottom"
          className="max-h-[90dvh] overflow-y-auto rounded-t-2xl p-4"
          aria-describedby={undefined}
        >
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>

          {children}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto rounded-2xl"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {children}
      </DialogContent>
    </Dialog>
  );
}