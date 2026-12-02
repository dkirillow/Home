import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js';
import { ExpensesController } from './expenses.controller.js';
import { ExpensesService } from './expenses.service.js';

// Раздел «Финансы: расходы». AccessModule даёт guards для контроллера.
@Module({
  imports: [AccessModule],
  controllers: [ExpensesController],
  providers: [ExpensesService],
  exports: [ExpensesService],
})
export class ExpensesModule {}
