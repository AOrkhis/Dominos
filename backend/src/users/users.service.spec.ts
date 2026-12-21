import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PasswordHasher } from '@nestjs/authentication';
import type { ConfigService } from '@nestjs/config';
import type { DataSource, Repository } from 'typeorm';
import { User, UserPosition, UserRole } from './user.entity.js';
import { UsersService } from './users.service.js';

describe('UsersService account updates', () => {
  const records = new Map<string, Partial<User>>();
  const usersRepo = {
    create: vi.fn((user: Partial<User>) => ({ id: 'created-user', ...user })),
    findOne: vi.fn(),
    save: vi.fn(),
    delete: vi.fn(),
    createQueryBuilder: vi.fn(),
  };
  const passwordHasher = { hash: vi.fn(), verify: vi.fn() };
  const queryBuilder = {
    addSelect: vi.fn(),
    where: vi.fn(),
    getOne: vi.fn(),
  };
  queryBuilder.addSelect.mockReturnValue(queryBuilder);
  queryBuilder.where.mockReturnValue(queryBuilder);
  queryBuilder.getOne.mockResolvedValue(null);
  // Runs the transaction callback with a manager backed by the same repo mocks.
  const dataSource = {
    transaction: vi.fn(async (work: (m: unknown) => Promise<unknown>) =>
      work({
        find: vi.fn(async () => []),
        save: (u: User) => usersRepo.save(u),
        delete: vi.fn(),
      }),
    ),
  };
  let service: UsersService;

  beforeEach(() => {
    vi.clearAllMocks();
    records.clear();
    queryBuilder.addSelect.mockReturnValue(queryBuilder);
    queryBuilder.where.mockReturnValue(queryBuilder);
    usersRepo.createQueryBuilder.mockReturnValue(queryBuilder);
    usersRepo.findOne.mockImplementation(async ({ where }: { where: { id: string } }) => {
      const saved = records.get(where.id);
      if (!saved) return null;
      const visible: Partial<User> = {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        position: saved.position ?? null,
        isActive: saved.isActive,
        assignments: [],
      };
      delete visible.passwordHash;
      return visible;
    });
    usersRepo.save.mockImplementation(async (saved: User) => {
      records.set(saved.id, {
        id: saved.id,
        name: saved.name,
        email: saved.email,
        role: saved.role,
        position: saved.position ?? null,
        isActive: saved.isActive,
        passwordHash: saved.passwordHash,
      });
      return saved;
    });
    passwordHasher.hash.mockResolvedValue('hashed-password');
    passwordHasher.verify.mockResolvedValue(true);
    service = new UsersService(
      usersRepo as unknown as Repository<User>,
      dataSource as unknown as DataSource,
      passwordHasher as unknown as PasswordHasher,
      {} as ConfigService,
    );
  });

  const addUser = (id: string, role: UserRole) => {
    records.set(id, {
      id,
      name: 'Test User',
      email: `${id}@example.com`,
      role,
      position: null,
      isActive: true,
    });
  };

  it('updates profile and hashes a new password without returning the hash', async () => {
    addUser('user-1', UserRole.USER);
    const admin = { id: 'admin-1', role: UserRole.ADMIN } as User;

    const updated = await service.update(
      'user-1',
      { name: ' Updated Name ', email: 'UPDATED@EXAMPLE.COM', password: 'new-password' },
      admin,
    );

    expect(passwordHasher.hash).toHaveBeenCalledWith('new-password');
    expect(records.get('user-1')).toMatchObject({
      name: 'Updated Name',
      email: 'updated@example.com',
      passwordHash: 'hashed-password',
    });

    expect(updated).toMatchObject({ name: 'Updated Name', email: 'updated@example.com' });
    expect(updated).not.toHaveProperty('passwordHash');
  });

  it('requires and verifies the current password for self-service password changes', async () => {
    addUser('user-1', UserRole.SUPERVISOR);
    queryBuilder.getOne.mockResolvedValue({
      id: 'user-1',
      passwordHash: 'stored-hash',
    });
    const caller = { id: 'user-1', role: UserRole.SUPERVISOR } as User;

    await service.updateOwnProfile(
      { currentPassword: 'old-password', newPassword: 'new-password' },
      caller,
    );

    expect(passwordHasher.verify).toHaveBeenCalledWith(
      'old-password',
      'stored-hash',
    );
    expect(passwordHasher.hash).toHaveBeenCalledWith('new-password');
    expect(records.get('user-1')?.passwordHash).toBe('hashed-password');
  });

  it('rejects a self-service password change with an incorrect current password', async () => {
    addUser('user-1', UserRole.USER);
    queryBuilder.getOne.mockResolvedValue({
      id: 'user-1',
      passwordHash: 'stored-hash',
    });
    passwordHasher.verify.mockResolvedValue(false);

    await expect(
      service.updateOwnProfile(
        { currentPassword: 'wrong-password', newPassword: 'new-password' },
        { id: 'user-1', role: UserRole.USER } as User,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(usersRepo.save).not.toHaveBeenCalled();
  });

  it('prevents an admin from modifying another admin', async () => {
    addUser('admin-2', UserRole.ADMIN);

    await expect(
      service.update(
        'admin-2',
        { password: 'new-password' },
        { id: 'admin-1', role: UserRole.ADMIN } as User,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(usersRepo.save).not.toHaveBeenCalled();
  });

  it('prevents an admin from deleting another admin', async () => {
    addUser('admin-2', UserRole.ADMIN);

    await expect(
      service.remove('admin-2', { id: 'admin-1', role: UserRole.ADMIN } as User),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(usersRepo.delete).not.toHaveBeenCalled();
  });

  it('allows a super admin to modify an admin account', async () => {
    addUser('admin-2', UserRole.ADMIN);

    await service.update(
      'admin-2',
      { password: 'new-password' },
      { id: 'super-1', role: UserRole.SUPER_ADMIN } as User,
    );

    expect(usersRepo.save).toHaveBeenCalled();
    expect(records.get('admin-2')?.passwordHash).toBe('hashed-password');
  });

  it('allows admins to assign and clear an allowed position', async () => {
    addUser('user-1', UserRole.USER);
    const admin = { id: 'admin-1', role: UserRole.ADMIN } as User;

    await service.update(
      'user-1',
      { position: UserPosition.ASSISTANT_MANAGER },
      admin,
    );
    expect(records.get('user-1')?.position).toBe(UserPosition.ASSISTANT_MANAGER);

    await service.update('user-1', { position: null }, admin);
    expect(records.get('user-1')?.position).toBeNull();
  });

  it('lets admins set a position when creating a user', async () => {
    await service.create(
      {
        name: 'New User',
        email: 'new@example.com',
        password: 'secure-password',
        position: UserPosition.MARKETING,
      },
      { id: 'admin-1', role: UserRole.ADMIN } as User,
    );

    expect(records.get('created-user')?.position).toBe(UserPosition.MARKETING);
  });

  it('rejects invalid positions and position changes from supervisors', async () => {
    addUser('user-1', UserRole.USER);
    const admin = { id: 'admin-1', role: UserRole.ADMIN } as User;
    const supervisor = { id: 'supervisor-1', role: UserRole.SUPERVISOR } as User;

    await expect(
      service.update('user-1', { position: 'Chef' }, admin),
    ).rejects.toThrow('position must be one of');
    await expect(
      service.update(
        'user-1',
        { position: UserPosition.MANAGER },
        supervisor,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(usersRepo.save).not.toHaveBeenCalled();
  });
});
