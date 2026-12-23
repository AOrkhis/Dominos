import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity.js';
import { Announcement } from './announcement.entity.js';
import { AnnouncementsService } from './announcements.service.js';

describe('AnnouncementsService', () => {
  const announcementsRepo = {
    create: vi.fn((announcement: Partial<Announcement>) => announcement),
    delete: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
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

  it('updates announcement content without changing its author', async () => {
    const announcement = {
      id: 'notice-1',
      title: 'Old title',
      body: 'Old body',
      authorName: 'Original author',
    } as Announcement;
    announcementsRepo.findOne.mockResolvedValue(announcement);

    await service.update('notice-1', { title: '  New title ', body: ' New body  ' });

    expect(announcementsRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
      id: 'notice-1',
      authorName: 'Original author',
      title: 'New title',
      body: 'New body',
      }),
    );
  });

  it('rejects updates for a missing announcement', async () => {
    announcementsRepo.findOne.mockResolvedValue(null);

    await expect(service.update('missing', { title: 'Updated' })).rejects.toThrow(
      'Announcement missing not found',
    );
    expect(announcementsRepo.save).not.toHaveBeenCalled();
  });

  it('deletes an existing announcement', async () => {
    announcementsRepo.delete.mockResolvedValue({ affected: 1 });

    await expect(service.remove('notice-1')).resolves.toBeUndefined();
    expect(announcementsRepo.delete).toHaveBeenCalledWith({ id: 'notice-1' });
  });

  it('rejects deleting a missing announcement', async () => {
    announcementsRepo.delete.mockResolvedValue({ affected: 0 });

    await expect(service.remove('missing')).rejects.toThrow(
      'Announcement missing not found',
    );
  });
});
