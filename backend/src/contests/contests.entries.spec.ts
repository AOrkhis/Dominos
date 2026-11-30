import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { ContestEntry } from './contest-entry.entity.js';
import { Contest } from './contest.entity.js';
import { ContestsService } from './contests.service.js';
import { Store } from '../stores/store.entity.js';

describe('ContestsService entries', () => {
  const contest = { id: 'contest-1', isActive: true } as Contest;
  const contestsRepo = { findOne: vi.fn() };
  const entriesRepo = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((entry: Partial<ContestEntry>) => entry),
    save: vi.fn((entry: Partial<ContestEntry>) => Promise.resolve(entry)),
    delete: vi.fn(),
  };
  const storesRepo = { exists: vi.fn() };
  let service: ContestsService;

  beforeEach(() => {
    vi.clearAllMocks();
    contestsRepo.findOne.mockResolvedValue(contest);
    entriesRepo.find.mockResolvedValue([]);
    storesRepo.exists.mockResolvedValue(true);
    service = new ContestsService(
      contestsRepo as unknown as Repository<Contest>,
      entriesRepo as unknown as Repository<ContestEntry>,
      storesRepo as unknown as Repository<Store>,
    );
  });

  it('creates leaderboard entries using store, team member, and whole order counts', async () => {
    await service.addEntry({
      storeId: 10600,
      manager: 'Alex',
      qualifyingOrders: 25,
    });

    expect(entriesRepo.create).toHaveBeenCalledWith({
      contestId: contest.id,
      storeId: 10600,
      manager: 'Alex',
      qualifyingOrders: 25,
    });
    expect(entriesRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({ order: { qualifyingOrders: 'DESC', manager: 'ASC' } }),
    );
  });

  it('rejects invalid order counts and unknown stores', async () => {
    await expect(
      service.addEntry({ storeId: 10600, manager: 'Alex', qualifyingOrders: 2.5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    storesRepo.exists.mockResolvedValue(false);
    await expect(
      service.addEntry({ storeId: 10600, manager: 'Alex', qualifyingOrders: 25 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(entriesRepo.save).not.toHaveBeenCalled();
  });

  it('allows editing the store, team member, and total order count', async () => {
    const entry = {
      id: 'entry-1',
      storeId: 10600,
      manager: 'Alex',
      qualifyingOrders: 5,
    };
    entriesRepo.findOne.mockResolvedValue(entry);

    await service.updateEntry('entry-1', {
      storeId: 10601,
      manager: 'Sam',
      qualifyingOrders: 30,
    });

    expect(entriesRepo.save).toHaveBeenCalledWith({
      ...entry,
      storeId: 10601,
      manager: 'Sam',
      qualifyingOrders: 30,
    });
  });
});
