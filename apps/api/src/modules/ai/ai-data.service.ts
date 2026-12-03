//Тут связываем AI-инструменты с готовыми сервисами Home
import { Injectable } from '@nestjs/common';
import type {
  AssetsQuery,    //Фильтры имущества
  DocumentsQuery, //Фильтры документов
  TaskFilter,     //Допустимые фильтры задач
} from '@home/shared';

import { DashboardService } from '../dashboard/dashboard.service.js';
import { DocumentsService } from '../documents/documents.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { PaymentsService } from '../payments/payments.service.js';
import { TasksService } from '../tasks/tasks.service.js';

@Injectable()
export class AiDataService {
  constructor(
    private readonly inventory: InventoryService,
    private readonly documents: DocumentsService,
    private readonly dashboard: DashboardService,
    private readonly payments: PaymentsService,
    private readonly tasks: TasksService,
  ) {}

  //Получаем готовую сводку текущего дома
  overview(householdId: string) {
    return this.dashboard.get(householdId);
  }

  //Ищем имущество через существующую бизнес-логику
  inventoryList(householdId: string, query: AssetsQuery) {
    return this.inventory.findAll(householdId, query)}

  //Получаем метаданные документов, без чтения содержимого файлов
  documentList(
    householdId: string,
    query: DocumentsQuery,
  ) {
    return this.documents.findAll(householdId, query);
  }

  // Получаем точную сумму оплаченных платежей за месяц.
  // Расчёт выполняет PaymentsService по полному набору данных.
  paymentSummary(
    householdId: string,
    month?: string,
  ) {
    return this.payments.summary(
      householdId,
      month,
    );
  }

  // Получаем оплаченные платежи для детализации категории.
  // Итоговую сумму по этому списку AI не вычисляет:
  // общий агрегат всегда приходит из paymentSummary().
  paidPaymentList(
    householdId: string,
  ) {
    return this.payments.findAll(
      householdId,
      {
        status: 'PAID',
      },
    );
  }

  //Получаем неоплаченные платежи; временное окно выберет инструмент
  pendingPayments(
    householdId: string,
  ) {
    return this.payments.findAll(
      householdId,
      {
        status: 'PENDING',
      },
    );
  }

  //Получаем задачи по одному из общих фильтров
  taskList(
    householdId: string,
    filter: TaskFilter,
  ) {
    return this.tasks.findAll(
      householdId,
      {
        filter,
      },
    );
  }
}
