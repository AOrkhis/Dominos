import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import { Announcement } from './announcement.entity.js';

export interface AnnouncementBody {
  title?: string;
  content?: string;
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

  async create(body: AnnouncementBody, author: User): Promise<Announcement> {
    const title = body.title?.trim();
    const content = body.content?.trim();
    if (!title) throw new BadRequestException('title is required');
    if (!content) throw new BadRequestException('content is required');

    return this.announcements.save(
      this.announcements.create({ title, content, authorName: author.name }),
    );
  }
}
