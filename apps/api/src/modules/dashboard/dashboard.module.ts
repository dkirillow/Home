import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

// Главная. Читает таблицы других разделов напрямую через PrismaService (@Global),
// поэтому модули expenses, tasks и т. д. импортировать не нужно.
@Module({
  imports: [AccessModule],
  controllers: [DashboardController],
  providers: [DashboardService],
  exports: [DashboardService],
})
export class DashboardModule {}
