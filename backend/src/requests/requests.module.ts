import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Store } from '../stores/store.entity.js';
import { StoreAssignment } from '../assignments/store-assignment.entity.js';
import { MarketingRequest } from './marketing-request.entity.js';
import { NewRequestMail } from './new-request.mail.js';
import { RequestNotifier } from './request-notifier.service.js';
import { RequestsController } from './requests.controller.js';
import { RequestsService } from './requests.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([MarketingRequest, Store, StoreAssignment])],
  controllers: [RequestsController],
  providers: [RequestsService, RequestNotifier, NewRequestMail],
})
export class RequestsModule {}
