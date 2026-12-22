import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { StoreAssignment } from '../assignments/store-assignment.entity.js';
import { Store } from '../stores/store.entity.js';
import { User, UserPosition, UserRole } from '../users/user.entity.js';
import {
  MARKETING_VISIT_CRITERIA,
  MarketingVisit,
} from './marketing-visit.entity.js';
import { MarketingVisitsService } from './marketing-visits.service.js';

describe('MarketingVisitsService', () => {
  const savedVisits: Partial<MarketingVisit>[] = [];
  const queryBuilder = {
    select: vi.fn(),
    addSelect: vi.fn(),
    where: vi.fn(),
    groupBy: vi.fn(),
    getRawMany: vi.fn(),
  };
  const visitsRepo = {
    create: vi.fn((visit: Partial<MarketingVisit>) => visit),
    save: vi.fn(async (visit: Partial<MarketingVisit>) => {
      savedVisits.push(visit);
      return visit;
    }),
    find: vi.fn(),
    createQueryBuilder: vi.fn(() => queryBuilder),
  };
  const storesRepo = {
    findOne: vi.fn(),
    exists: vi.fn(),
    find: vi.fn(),
  };
  const assignmentsRepo = {
    count: vi.fn(),
    find: vi.fn(),
  };
  let service: MarketingVisitsService;

  beforeEach(() => {
    vi.clearAllMocks();
    savedVisits.length = 0;
    for (const method of [
      queryBuilder.select,
      queryBuilder.addSelect,
      queryBuilder.where,
      queryBuilder.groupBy,
    ])
      method.mockReturnValue(queryBuilder);
    queryBuilder.getRawMany.mockResolvedValue([]);
    storesRepo.findOne.mockResolvedValue({ id: 10600, name: 'Test Store' });
    storesRepo.exists.mockResolvedValue(true);
    storesRepo.find.mockResolvedValue([{ id: 10600 }]);
    assignmentsRepo.count.mockResolvedValue(1);
    assignmentsRepo.find.mockResolvedValue([{ storeId: 10600 }]);
    visitsRepo.find.mockResolvedValue([]);
    service = new MarketingVisitsService(
      visitsRepo as unknown as Repository<MarketingVisit>,
      storesRepo as unknown as Repository<Store>,
      assignmentsRepo as unknown as Repository<StoreAssignment>,
    );
  });

  const validAnswers = MARKETING_VISIT_CRITERIA.map(({ id }) => ({
    criterionId: id,
    result: 'pass',
    notes: '',
  }));
  const marketingUser = {
    id: 'marketing-1',
    name: 'Marketing Staff',
    role: UserRole.USER,
    position: UserPosition.MARKETING,
  } as User;

  it('saves the canonical criteria and calculates the score from setbacks', async () => {
    const answers = validAnswers.map((answer, index) => ({
      ...answer,
      result: index < 3 ? 'setback' : 'coached',
      notes: `note ${index}`,
    }));

    await service.create({ storeId: 10600, answers }, marketingUser);

    expect(visitsRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        storeId: 10600,
        score: 70,
        submittedById: marketingUser.id,
        submittedByName: marketingUser.name,
        answers: expect.arrayContaining([
          expect.objectContaining({
            criterionId: 'storefront',
            label: 'Clean and inviting storefront',
            result: 'setback',
            notes: 'note 0',
          }),
        ]),
      }),
    );
    expect(visitsRepo.create.mock.calls[0]?.[0]).not.toHaveProperty('createdAt');
  });

  it('scores all ten setbacks at zero', async () => {
    const answers = validAnswers.map(({ criterionId, notes }) => ({
      criterionId,
      notes,
      result: 'setback',
    }));

    await service.create({ storeId: 10600, answers }, marketingUser);

    expect(visitsRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ score: 0 }),
    );
  });

  it('rejects submissions from users without Marketing access', async () => {
    await expect(
      service.create(
        { storeId: 10600, answers: validAnswers },
        {
          id: marketingUser.id,
          name: marketingUser.name,
          role: marketingUser.role,
          position: null,
        } as User,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(visitsRepo.save).not.toHaveBeenCalled();
  });

  it('restricts Marketing submissions to assigned stores', async () => {
    assignmentsRepo.count.mockResolvedValue(0);

    await expect(
      service.create({ storeId: 10600, answers: validAnswers }, marketingUser),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(visitsRepo.save).not.toHaveBeenCalled();
  });

  it('requires all unique criteria and supported results', async () => {
    await expect(
      service.create({ storeId: 10600, answers: validAnswers.slice(1) }, marketingUser),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.create(
        {
          storeId: 10600,
          answers: validAnswers.map((answer, index) => ({
            ...answer,
            result: index === 0 ? 'fail' : answer.result,
          })),
        },
        marketingUser,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns only the caller assigned store history', async () => {
    await service.findForStore(10600, marketingUser);

    expect(assignmentsRepo.count).toHaveBeenCalledWith({
      where: { userId: marketingUser.id, storeId: 10600 },
    });
    expect(visitsRepo.find).toHaveBeenCalledWith({
      where: { storeId: 10600 },
      order: { createdAt: 'DESC' },
    });
  });

  it('returns summaries only for assigned stores', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      { storeId: '10600', visitCount: '2', lastVisitAt: '2026-12-01T10:00:00Z' },
    ]);

    await expect(service.findSummaries(marketingUser)).resolves.toEqual([
      {
        storeId: 10600,
        visitCount: 2,
        lastVisitAt: new Date('2026-12-01T10:00:00Z'),
      },
    ]);
  });
});
