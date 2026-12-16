import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import { Announcement } from './announcement.entity.js';
import { AnnouncementsService } from './announcements.service.js';

describe('AnnouncementsService', () => {
  const announcementsRepo = {
    create: vi.fn((announcement: Partial<Announcement>) => announcement),
    find: vi.fn(),
    save: vi.fn((announcement: Partial<Announcement>) => Promise.resolve(announcement)),
  };
  let service: AnnouncementsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AnnouncementsService(
      announcementsRepo as unknown as Repository<Announcement>,
    );
  });

  it('returns announcements newest first', async () => {
    announcementsRepo.find.mockResolvedValue([]);

    await service.findAll();

    expect(announcementsRepo.find).toHaveBeenCalledWith({
      order: { createdAt: 'DESC' },
    });
  });

  it('trims and attributes a new announcement to its author', async () => {
    const author = { name: 'Alex Admin' } as User;

    await service.create(
      { title: '  Store update  ', content: '  Please review the new materials.  ' },
      author,
    );

    expect(announcementsRepo.create).toHaveBeenCalledWith({
      title: 'Store update',
      content: 'Please review the new materials.',
      authorName: 'Alex Admin',
    });
  });

  it.each([
    [{ title: ' ', content: 'Announcement body' }, 'title is required'],
    [{ title: 'Announcement title', content: '  ' }, 'content is required'],
  ])('rejects invalid announcement content', async (body, message) => {
    await expect(service.create(body, { name: 'Alex Admin' } as User)).rejects.toThrow(
      new BadRequestException(message),
    );
    expect(announcementsRepo.save).not.toHaveBeenCalled();
  });
});
