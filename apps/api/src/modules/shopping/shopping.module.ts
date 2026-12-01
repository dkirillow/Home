import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js';
import { ShoppingController } from './shopping.controller.js';
import { ShoppingService } from './shopping.service.js';

// Раздел «Покупки» (вкладка внутри «Дел»). AccessModule даёт guards для контроллера.
@Module({
  imports: [AccessModule],
  controllers: [ShoppingController],
  providers: [ShoppingService],
})
export class ShoppingModule {}
