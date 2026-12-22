import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Announcement } from './announcement.entity.js';
import { User } from '../users/user.entity.js';

export interface AnnouncementBody {
  title?: unknown;
  body?: unknown;
}

@Injectable()
export class AnnouncementsService {
  constructor(
    @InjectRepository(Announcement)
    private readonly announcements: Repository<Announcement>,
  ) {}

  findAll(): Promise<Announcement[]> {
    return this.announcements.find({ order: { createdAt: 'DESC' } });
  }

  async create(input: AnnouncementBody, author: User): Promise<Announcement> {
    if (typeof input.title !== 'string' || !input.title.trim())
      throw new BadRequestException('title is required');
    if (input.title.trim().length > 160)
      throw new BadRequestException('title cannot exceed 160 characters');
    if (typeof input.body !== 'string' || !input.body.trim())
      throw new BadRequestException('body is required');
    if (input.body.trim().length > 10000)
      throw new BadRequestException('body cannot exceed 10000 characters');

    return this.announcements.save(
      this.announcements.create({
        title: input.title.trim(),
        body: input.body.trim(),
        authorName: author.name,
      }),
    );
  }
}
