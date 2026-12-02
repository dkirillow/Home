import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';


// Раздел «Финансы: платежи». AccessModule даёт guards для контроллера.
@Module({
  imports: [AccessModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService]
})
export class PaymentsModule {}
