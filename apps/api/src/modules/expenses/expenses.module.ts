import { Module } from '@nestjs/common';
import { ExpensesService } from './expenses.service.js';

@Module({ providers: [ExpensesService] })
export class ExpensesModule {}
