import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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

  private validate(
    input: AnnouncementBody,
    partial = false,
  ): { title?: string; body?: string } {
    let title: string | undefined;
    let body: string | undefined;
    if (!partial || input.title !== undefined) {
      if (typeof input.title !== 'string' || !input.title.trim())
        throw new BadRequestException('title is required');
      if (input.title.trim().length > 160)
        throw new BadRequestException('title cannot exceed 160 characters');
      title = input.title.trim();
    }
    if (!partial || input.body !== undefined) {
      if (typeof input.body !== 'string' || !input.body.trim())
        throw new BadRequestException('body is required');
      if (input.body.trim().length > 10000)
        throw new BadRequestException('body cannot exceed 10000 characters');
      body = input.body.trim();
    }
    return { title, body };
  }

  async create(input: AnnouncementBody, author: User): Promise<Announcement> {
    const content = this.validate(input);

    return this.announcements.save(
      this.announcements.create({
        title: content.title!,
        body: content.body!,
        authorName: author.name,
      }),
    );
  }

  async update(id: string, input: AnnouncementBody): Promise<Announcement> {
    const announcement = await this.announcements.findOne({ where: { id } });
    if (!announcement) throw new NotFoundException(`Announcement ${id} not found`);
    const content = this.validate(input, true);
    if (content.title !== undefined) announcement.title = content.title;
    if (content.body !== undefined) announcement.body = content.body;
    return this.announcements.save(announcement);
  }

  async remove(id: string): Promise<void> {
    const result = await this.announcements.delete({ id });
    if (!result.affected) throw new NotFoundException(`Announcement ${id} not found`);
  }
}
