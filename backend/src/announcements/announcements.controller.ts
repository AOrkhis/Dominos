import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { ADMIN_ROLES, Roles, RolesGuard } from '../auth/roles.js';
import { User } from '../users/user.entity.js';
import {
  AnnouncementsService,
  type AnnouncementBody,
} from './announcements.service.js';

@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  findAll() {
    return this.announcements.findAll();
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(...ADMIN_ROLES)
  create(@Body() body: AnnouncementBody, @CurrentUser() author: User) {
    return this.announcements.create(body, author);
  }
}
