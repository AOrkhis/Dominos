import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { RolesGuard } from '../auth/roles.js';
import { User } from '../users/user.entity.js';
import {
  MarketingVisitsService,
  type MarketingVisitBody,
} from './marketing-visits.service.js';

@Controller('marketing-visits')
export class MarketingVisitsController {
  constructor(private readonly marketingVisits: MarketingVisitsService) {}

  @Get('summary')
  findSummaries(@CurrentUser() caller: User) {
    return this.marketingVisits.findSummaries(caller);
  }

  @Get(':storeId')
  findForStore(
    @Param('storeId', ParseIntPipe) storeId: number,
    @CurrentUser() caller: User,
  ) {
    return this.marketingVisits.findForStore(storeId, caller);
  }

  @Post()
  @UseGuards(RolesGuard)
  create(@Body() body: MarketingVisitBody, @CurrentUser() caller: User) {
    return this.marketingVisits.create(body, caller);
  }
}
