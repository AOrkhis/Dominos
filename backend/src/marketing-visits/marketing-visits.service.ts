import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { StoreAssignment } from '../assignments/store-assignment.entity.js';
import { Store } from '../stores/store.entity.js';
import { User, UserRole } from '../users/user.entity.js';
import {
  MARKETING_VISIT_CRITERIA,
  MarketingVisit,
  type MarketingVisitAnswer,
  type MarketingVisitResult,
} from './marketing-visit.entity.js';

const RESULTS: MarketingVisitResult[] = ['coached', 'pass', 'setback'];

export interface MarketingVisitBody {
  storeId?: number;
  answers?: unknown;
}

export interface MarketingVisitSummary {
  storeId: number;
  visitCount: number;
  lastVisitAt: Date | null;
}

@Injectable()
export class MarketingVisitsService {
  constructor(
    @InjectRepository(MarketingVisit)
    private readonly visits: Repository<MarketingVisit>,
    @InjectRepository(Store) private readonly stores: Repository<Store>,
    @InjectRepository(StoreAssignment)
    private readonly assignments: Repository<StoreAssignment>,
  ) {}

  private isAdmin(caller: User): boolean {
    return caller.role === UserRole.ADMIN || caller.role === UserRole.SUPER_ADMIN;
  }

  private async assignedStoreIds(caller: User): Promise<number[]> {
    const assigned = await this.assignments.find({
      where: { userId: caller.id },
      select: { storeId: true },
    });
    return assigned.map(({ storeId }) => storeId);
  }

  private validateAnswers(value: unknown): MarketingVisitAnswer[] {
    if (!Array.isArray(value) || value.length !== MARKETING_VISIT_CRITERIA.length)
      throw new BadRequestException(
        `answers must contain exactly ${MARKETING_VISIT_CRITERIA.length} criteria`,
      );

    const submitted = new Map<string, { result?: unknown; notes?: unknown }>();
    for (const answer of value) {
      if (!answer || typeof answer !== 'object' || !('criterionId' in answer))
        throw new BadRequestException('Each answer must include a criterionId');
      const { criterionId, result, notes } = answer as {
        criterionId: unknown;
        result?: unknown;
        notes?: unknown;
      };
      if (typeof criterionId !== 'string' || submitted.has(criterionId))
        throw new BadRequestException('Each visit criterion must be answered once');
      submitted.set(criterionId, { result, notes });
    }

    return MARKETING_VISIT_CRITERIA.map(({ id, label }) => {
      const answer = submitted.get(id);
      if (!answer || !RESULTS.includes(answer.result as MarketingVisitResult))
        throw new BadRequestException(`A valid result is required for ${label}`);
      if (answer.notes !== undefined && typeof answer.notes !== 'string')
        throw new BadRequestException(`Notes for ${label} must be text`);
      const notes = typeof answer.notes === 'string' ? answer.notes.trim() : '';
      if (notes.length > 2000)
        throw new BadRequestException(`Notes for ${label} cannot exceed 2000 characters`);
      return {
        criterionId: id,
        label,
        result: answer.result as MarketingVisitResult,
        notes,
      };
    });
  }

  async create(body: MarketingVisitBody, caller: User): Promise<MarketingVisit> {
    if (!this.isAdmin(caller) && caller.position !== 'Marketing')
      throw new ForbiddenException('Only Marketing staff and admins can submit visits');
    if (!Number.isInteger(body.storeId) || !body.storeId || body.storeId < 1)
      throw new BadRequestException('storeId must be a positive integer');

    const answers = this.validateAnswers(body.answers);
    if (!this.isAdmin(caller)) {
      const assigned = await this.assignments.count({
        where: { userId: caller.id, storeId: body.storeId },
      });
      if (!assigned)
        throw new ForbiddenException('You can only submit visits for your assigned stores');
    }

    const store = await this.stores.findOne({ where: { id: body.storeId } });
    if (!store) throw new NotFoundException(`Store ${body.storeId} not found`);
    const score = Math.max(
      0,
      100 - answers.filter((answer) => answer.result === 'setback').length * 10,
    );
    return this.visits.save(
      this.visits.create({
        storeId: store.id,
        store,
        answers,
        score,
        submittedById: caller.id,
        submittedByName: caller.name,
      }),
    );
  }

  async findForStore(storeId: number, caller: User): Promise<MarketingVisit[]> {
    if (!Number.isInteger(storeId) || storeId < 1)
      throw new BadRequestException('storeId must be a positive integer');
    if (!this.isAdmin(caller)) {
      const assigned = await this.assignments.count({
        where: { userId: caller.id, storeId },
      });
      if (!assigned)
        throw new ForbiddenException('This store is not assigned to your account');
    }
    const storeExists = await this.stores.exists({ where: { id: storeId } });
    if (!storeExists) throw new NotFoundException(`Store ${storeId} not found`);
    return this.visits.find({
      where: { storeId },
      order: { createdAt: 'DESC' },
    });
  }

  async findSummaries(caller: User): Promise<MarketingVisitSummary[]> {
    const storeIds = this.isAdmin(caller)
      ? (await this.stores.find({ select: { id: true } })).map(({ id }) => id)
      : await this.assignedStoreIds(caller);
    if (!storeIds.length) return [];

    const rows = await this.visits
      .createQueryBuilder('visit')
      .select('visit.storeId', 'storeId')
      .addSelect('COUNT(visit.id)', 'visitCount')
      .addSelect('MAX(visit.createdAt)', 'lastVisitAt')
      .where({ storeId: In(storeIds) })
      .groupBy('visit.storeId')
      .getRawMany<{ storeId: number | string; visitCount: number | string; lastVisitAt: Date | string }>();

    const summaries = new Map(
      rows.map((row) => [
        Number(row.storeId),
        {
          visitCount: Number(row.visitCount),
          lastVisitAt: row.lastVisitAt ? new Date(row.lastVisitAt) : null,
        },
      ]),
    );
    return storeIds.map((storeId) => ({
      storeId,
      visitCount: summaries.get(storeId)?.visitCount ?? 0,
      lastVisitAt: summaries.get(storeId)?.lastVisitAt ?? null,
    }));
  }
}
