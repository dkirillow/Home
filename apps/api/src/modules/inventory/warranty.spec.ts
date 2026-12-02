//Тут проверяем вычисление статуса гарантии на фиксированную дату
import { getWarrantyStatus } from "@home/shared";

describe("getWarrantyStatus", () => {
  //Фиксируем текущее время, чтобы тест не зависел от дня запуска
  const now = new Date(
    "2026-11-30T12:00:00+03:00",
  );

  it.each([
    //Дата гарантии отсутствует
    [null, "none"],

    //Гарантия закончилась вчера
    ["2026-11-29T12:00:00+03:00", "expired"],

    //Последний день гарантии ещё считается действующим
    ["2026-11-30T00:00:00+03:00", "expiring"],

    //Ровно 30 дней входит в статус expiring
    ["2026-12-30T00:00:00+03:00", "expiring"],

    //Больше 30 дней — активная гарантия
    ["2026-12-31T00:00:00+03:00", "active"],
  ] as const)(
    "%s → %s",
    (warrantyUntil, expectedStatus) => {
      expect(
        getWarrantyStatus(
          warrantyUntil,
          now,
        ),
      ).toBe(expectedStatus);
    },
  );
});