import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createTaskSchema,
  tasksQuerySchema,
  updateTaskSchema,
  type CreateTaskInput,
  type TaskStatsDto,
  type TasksQuery,
  type UpdateTaskInput,
} from '@home/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/types/auth-request.js';
import type { Task } from '../../generated/prisma/client.js';
import { TasksService } from './tasks.service.js';

// /api/households/:hid/tasks — устроен как ExpensesController и PaymentsController.
@ApiTags('Tasks')
@Controller('households/:hid/tasks')
@UseGuards(JwtAuthGuard, HouseholdMemberGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  // GET …/tasks?filter=today
  @Get()
  findAll(
    @HouseholdId() householdId: string,
    @Query({ schema: tasksQuerySchema }) query: TasksQuery,
  ): Promise<Task[]> {
    return this.tasksService.findAll(householdId, query);
  }

  // GET …/tasks/stats. Объявлен ДО @Get(':id'), иначе Nest принял бы 'stats' за id.
  @Get('stats')
  stats(@HouseholdId() householdId: string): Promise<TaskStatsDto> {
    return this.tasksService.stats(householdId);
  }

  // GET …/tasks/:id
  @Get(':id')
  findOne(@HouseholdId() householdId: string, @Param('id') id: string): Promise<Task> {
    return this.tasksService.findOne(householdId, id);
  }

  // POST …/tasks → 201
  @Post()
  create(
    @HouseholdId() householdId: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: createTaskSchema }) input: CreateTaskInput,
  ): Promise<Task> {
    return this.tasksService.create(householdId, user.id, input);
  }

  // PATCH …/tasks/:id; выполнить = { status: 'DONE' }
  @Patch(':id')
  update(
    @HouseholdId() householdId: string,
    @Param('id') id: string,
    @Body({ schema: updateTaskSchema }) input: UpdateTaskInput,
  ): Promise<Task> {
    return this.tasksService.update(householdId, id, input);
  }

  // DELETE …/tasks/:id → 204
  @Delete(':id')
  @HttpCode(204)
  remove(@HouseholdId() householdId: string, @Param('id') id: string): Promise<void> {
    return this.tasksService.remove(householdId, id);
  }
}
