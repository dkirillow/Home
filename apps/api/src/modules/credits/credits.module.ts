import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js';
import { CreditsController } from './credits.controller.js';
import { CreditsService } from './credits.service.js';

// Раздел «Финансы: кредиты». AccessModule даёт guards для контроллера.
@Module({
  imports: [AccessModule],
  controllers: [CreditsController],
  providers: [CreditsService],
})
export class CreditsModule {}
