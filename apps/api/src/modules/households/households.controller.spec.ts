import { ForbiddenException } from '@nestjs/common';
import type { HouseholdsService } from './households.service.js';
import {
  HouseholdCollectionController,
  HouseholdsController,
} from './households.controller.js';

describe('household admin controllers', () => {
  const householdsService = {
    create: vi.fn(),
    createInvitation: vi.fn(),
    leave: vi.fn().mockResolvedValue({
      id: 'household-new',
      name: 'Семья',
      role: 'OWNER',
    }),
    removeMember: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('не позволяет MCP-токену создавать дом', () => {
    const controller = new HouseholdCollectionController(
      householdsService as unknown as HouseholdsService,
    );

    expect(() =>
      controller.create({ name: 'Семья' }, { id: 'user-1', scope: 'mcp' }),
    ).toThrow(ForbiddenException);
    expect(householdsService.create).not.toHaveBeenCalled();
  });

  it('не позволяет MCP-токену создавать приглашение', () => {
    const controller = new HouseholdsController(
      householdsService as unknown as HouseholdsService,
    );

    expect(() =>
      controller.createInvitation('household-1', {
        id: 'user-1',
        scope: 'mcp',
      }),
    ).toThrow(ForbiddenException);
    expect(householdsService.createInvitation).not.toHaveBeenCalled();
  });

  it('передаёт владельца, дом и цель в сервис отключения участника', async () => {
    const controller = new HouseholdsController(
      householdsService as unknown as HouseholdsService,
    );

    await expect(
      controller.removeMember(
        'household-1',
        'member-1',
        { id: 'owner-1' },
      ),
    ).resolves.toBeUndefined();

    expect(householdsService.removeMember).toHaveBeenCalledWith(
      'household-1',
      'owner-1',
      'member-1',
    );
  });

  it('не позволяет MCP-токену отключать участника', () => {
    const controller = new HouseholdsController(
      householdsService as unknown as HouseholdsService,
    );

    expect(() =>
      controller.removeMember(
        'household-1',
        'member-1',
        { id: 'user-1', scope: 'mcp' },
      ),
    ).toThrow(ForbiddenException);
    expect(householdsService.removeMember).not.toHaveBeenCalled();
  });

  it('передаёт дом и вошедшего пользователя в сервис выхода', async () => {
    const controller = new HouseholdsController(
      householdsService as unknown as HouseholdsService,
    );

    await expect(
      controller.leave('household-1', { id: 'user-1' }),
    ).resolves.toEqual({
      id: 'household-new',
      name: 'Семья',
      role: 'OWNER',
    });
    expect(householdsService.leave).toHaveBeenCalledWith(
      'household-1',
      'user-1',
    );
  });

  it('не позволяет MCP-токену покидать дом', () => {
    const controller = new HouseholdsController(
      householdsService as unknown as HouseholdsService,
    );

    expect(() =>
      controller.leave('household-1', {
        id: 'user-1',
        scope: 'mcp',
      }),
    ).toThrow(ForbiddenException);
    expect(householdsService.leave).not.toHaveBeenCalled();
  });
});
