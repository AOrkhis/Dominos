import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StoreAssignment } from '../assignments/store-assignment.entity.js';
import { Store } from '../stores/store.entity.js';
import { MarketingVisit } from './marketing-visit.entity.js';
import { MarketingVisitsController } from './marketing-visits.controller.js';
import { MarketingVisitsService } from './marketing-visits.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([MarketingVisit, Store, StoreAssignment])],
  controllers: [MarketingVisitsController],
  providers: [MarketingVisitsService],
})
export class MarketingVisitsModule {}
