import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity.js';
import { Announcement } from './announcement.entity.js';
import { AnnouncementsService } from './announcements.service.js';

describe('AnnouncementsService', () => {
  const announcementsRepo = {
    create: vi.fn((announcement: Partial<Announcement>) => announcement),
    find: vi.fn(),
    save: vi.fn(async (announcement: Partial<Announcement>) => announcement),
  };
  let service: AnnouncementsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AnnouncementsService(
      announcementsRepo as unknown as Repository<Announcement>,
    );
  });

  it('lists announcements newest first', async () => {
    announcementsRepo.find.mockResolvedValue([]);

    await service.findAll();

    expect(announcementsRepo.find).toHaveBeenCalledWith({
      order: { createdAt: 'DESC' },
    });
  });

  it('trims and attributes a published announcement to its author', async () => {
    const author = {
      id: 'admin-1',
      name: 'Admin User',
      role: UserRole.ADMIN,
    };

    await service.create({ title: '  Update  ', body: '  Details  ' }, author as User);

    expect(announcementsRepo.create).toHaveBeenCalledWith({
      title: 'Update',
      body: 'Details',
      authorName: 'Admin User',
    });
  });

  it.each([
    [{ title: ' ', body: 'Announcement body' }, 'title is required'],
    [{ title: 'Announcement', body: ' ' }, 'body is required'],
    [{ title: 'x'.repeat(161), body: 'Announcement body' }, 'title cannot exceed 160 characters'],
    [{ title: 'Announcement', body: 'x'.repeat(10001) }, 'body cannot exceed 10000 characters'],
  ])('rejects invalid announcement content', async (input, message) => {
    await expect(service.create(input, {} as User)).rejects.toThrow(
      new BadRequestException(message),
    );
  });
});
