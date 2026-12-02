import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js';
import { TasksController } from './tasks.controller.js';
import { TasksService } from './tasks.service.js';

// Раздел «Дела». AccessModule даёт guards для контроллера.
@Module({
  imports: [AccessModule],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
