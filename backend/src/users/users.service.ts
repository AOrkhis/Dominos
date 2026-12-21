import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, QueryFailedError, Repository } from 'typeorm';
import { StoreAssignment } from '../assignments/store-assignment.entity.js';
import { User, UserPosition, UserRole } from './user.entity.js';

const ROLES = Object.values(UserRole);
const POSITIONS = Object.values(UserPosition);

export interface OwnProfileUpdate {
  name?: string;
  email?: string;
  currentPassword?: string;
  newPassword?: string;
}

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly passwordHasher: PasswordHasher,
    private readonly config: ConfigService,
  ) {}

  /** Store ids a user is assigned to (empty for admin roles — they see all). */
  private async assignedStoreIds(userId: string): Promise<number[]> {
    const rows = await this.dataSource.getRepository(StoreAssignment).find({
      where: { userId },
      select: { storeId: true },
    });
    return rows.map((r) => r.storeId);
  }

  /** Seed the first super admin so there is always a way in. */
  async onApplicationBootstrap() {
    const exists = await this.users.exists({
      where: { role: UserRole.SUPER_ADMIN },
    });
    if (exists) return;
    const email = (
      this.config.get<string>('SEED_ADMIN_EMAIL') ?? 'admin@dominos.qc.ca'
    ).toLowerCase();
    const password =
      this.config.get<string>('SEED_ADMIN_PASSWORD') ?? 'change-me-now';
    await this.users.save(
      this.users.create({
        name: 'Super Admin',
        email,
        passwordHash: await this.passwordHasher.hash(password),
        role: UserRole.SUPER_ADMIN,
      }),
    );
    this.logger.log(`Seeded super admin ${email} (password from SEED_ADMIN_PASSWORD)`);
  }

  /**
   * Admin/super_admin: everyone. Supervisor: only the users assigned to
   * the same stores as them (which includes the supervisor themself).
   */
  async findAll(caller: User): Promise<User[]> {
    if (caller.role !== UserRole.SUPERVISOR) {
      return this.users.find({
        relations: { assignments: { store: true } },
        order: { createdAt: 'ASC' },
      });
    }
    const storeIds = await this.assignedStoreIds(caller.id);
    if (!storeIds.length) return [await this.findOne(caller.id)];
    // Only the users assigned to the supervisor's stores.
    return this.users.find({
      where: { assignments: { storeId: In(storeIds) } },
      relations: { assignments: { store: true } },
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.users.findOne({
      where: { id },
      relations: { assignments: { store: true } },
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  findOwnProfile(caller: User): Promise<User> {
    return this.findOne(caller.id);
  }

  async updateOwnProfile(body: OwnProfileUpdate, caller: User): Promise<User> {
    const user = await this.findOne(caller.id);
    let changed = false;

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim())
        throw new BadRequestException('name cannot be empty');
      user.name = body.name.trim();
      changed = true;
    }
    if (body.email !== undefined) {
      if (typeof body.email !== 'string' || !body.email.trim().includes('@'))
        throw new BadRequestException('a valid email is required');
      user.email = body.email.trim().toLowerCase();
      changed = true;
    }

    if (body.newPassword !== undefined) {
      if (typeof body.newPassword !== 'string' || body.newPassword.length < 8)
        throw new BadRequestException('password must be at least 8 characters');
      if (!body.currentPassword)
        throw new BadRequestException('currentPassword is required to change your password');
      const account = await this.users
        .createQueryBuilder('user')
        .addSelect('user.passwordHash')
        .where('user.id = :id', { id: caller.id })
        .getOne();
      if (!account)
        throw new NotFoundException(`User ${caller.id} not found`);
      if (!(await this.passwordHasher.verify(body.currentPassword, account.passwordHash)))
        throw new BadRequestException('Current password is incorrect');
      user.passwordHash = await this.passwordHasher.hash(body.newPassword);
      changed = true;
    } else if (body.currentPassword !== undefined) {
      throw new BadRequestException('newPassword is required to change your password');
    }

    if (!changed)
      throw new BadRequestException('At least one profile field must be provided');
    try {
      await this.users.save(user);
    } catch (e) {
      if (e instanceof QueryFailedError && e.message.includes('Duplicate'))
        throw new ConflictException('email is already registered');
      throw e;
    }
    return this.findOne(caller.id);
  }

  /** findOne + supervisor scope: only self or users sharing an assigned store. */
  async findOneVisible(id: string, caller: User): Promise<User> {
    const user = await this.findOne(id);
    if (caller.role === UserRole.SUPERVISOR && user.id !== caller.id) {
      const mine = await this.assignedStoreIds(caller.id);
      if (!user.assignments.some((a) => mine.includes(a.storeId)))
        throw new ForbiddenException('This user is not assigned to one of your stores');
    }
    return user;
  }

  async create(
    body: {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
      position?: string | null;
    },
    caller: User,
  ): Promise<User> {
    if (!body.name?.trim()) throw new BadRequestException('name is required');
    if (!body.email?.includes('@'))
      throw new BadRequestException('a valid email is required');
    if (!body.password || body.password.length < 8)
      throw new BadRequestException('password must be at least 8 characters');
    const role = (body.role ?? UserRole.USER) as UserRole;
    if (!ROLES.includes(role))
      throw new BadRequestException(`role must be one of: ${ROLES.join(', ')}`);
    if (role === UserRole.SUPER_ADMIN && caller.role !== UserRole.SUPER_ADMIN)
      throw new ForbiddenException('Only a super admin can create a super admin');
    if (caller.role === UserRole.SUPERVISOR && role !== UserRole.USER)
      throw new ForbiddenException('Supervisors can only create user accounts');
    const position = this.validatePosition(body.position, caller);

    try {
      const user = await this.users.save(
        this.users.create({
          name: body.name.trim(),
          email: body.email.trim().toLowerCase(),
          passwordHash: await this.passwordHasher.hash(body.password),
          role,
          position,
        }),
      );
      return this.findOne(user.id);
    } catch (e) {
      if (e instanceof QueryFailedError && e.message.includes('Duplicate'))
        throw new ConflictException('email is already registered');
      throw e;
    }
  }

  async update(
    id: string,
    body: {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
      position?: string | null;
      isActive?: boolean;
    },
    caller: User,
  ): Promise<User> {
    const user = await this.findOne(id);
    const callerIsSuper = caller.role === UserRole.SUPER_ADMIN;
    if (user.role === UserRole.SUPER_ADMIN && !callerIsSuper)
      throw new ForbiddenException('Only a super admin can modify a super admin');
    if (
      caller.role === UserRole.ADMIN &&
      user.role === UserRole.ADMIN &&
      user.id !== caller.id
    )
      throw new ForbiddenException('Admins cannot modify another admin account');
    if (user.id === caller.id && (body.role !== undefined || body.isActive === false))
      throw new ForbiddenException('You cannot demote or deactivate yourself');
    if (caller.role === UserRole.SUPERVISOR) {
      if (user.role !== UserRole.USER)
        throw new ForbiddenException('Supervisors can only modify user accounts');
      if (body.role !== undefined)
        throw new ForbiddenException('Supervisors cannot change roles');
      if (body.email !== undefined || body.password !== undefined)
        throw new ForbiddenException('Supervisors cannot change email or password');
      if (body.position !== undefined)
        throw new ForbiddenException('Only admins can assign user positions');
      const mine = await this.assignedStoreIds(caller.id);
      if (!user.assignments.some((a) => mine.includes(a.storeId)))
        throw new ForbiddenException('This user is not assigned to one of your stores');
    }
    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim())
        throw new BadRequestException('name cannot be empty');
      user.name = body.name.trim();
    }
    if (body.email !== undefined) {
      if (typeof body.email !== 'string' || !body.email.trim().includes('@'))
        throw new BadRequestException('a valid email is required');
      user.email = body.email.trim().toLowerCase();
    }
    if (body.password !== undefined) {
      if (typeof body.password !== 'string' || body.password.length < 8)
        throw new BadRequestException('password must be at least 8 characters');
      user.passwordHash = await this.passwordHasher.hash(body.password);
    }
    if (body.position !== undefined)
      user.position = this.validatePosition(body.position, caller);
    const roleChanged = body.role !== undefined && body.role !== user.role;
    if (body.role !== undefined) {
      const role = body.role as UserRole;
      if (!ROLES.includes(role))
        throw new BadRequestException(`role must be one of: ${ROLES.join(', ')}`);
      if (role === UserRole.SUPER_ADMIN && !callerIsSuper)
        throw new ForbiddenException('Only a super admin can grant super admin');
      user.role = role;
    }
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== 'boolean')
        throw new BadRequestException('isActive must be a boolean');
      user.isActive = body.isActive;
    }
    try {
      await this.dataSource.transaction(async (manager) => {
        // A role change can invalidate existing assignments:
        // user → keep at most the earliest; admin roles → none are allowed.
        if (roleChanged) {
          const rows = await manager.find(StoreAssignment, {
            where: { userId: user.id },
            order: { createdAt: 'ASC' },
          });
          const keep = user.role === UserRole.USER ? rows.slice(0, 1) : user.role === UserRole.SUPERVISOR ? rows : [];
          const drop = rows.filter((row) => !keep.includes(row));
          if (drop.length)
            await manager.delete(StoreAssignment, { id: In(drop.map((row) => row.id)) });
        }
        await manager.save(user);
      });
    } catch (e) {
      if (e instanceof QueryFailedError && e.message.includes('Duplicate'))
        throw new ConflictException('email is already registered');
      throw e;
    }
    return this.findOne(id);
  }

  private validatePosition(
    position: string | null | undefined,
    caller: User,
  ): UserPosition | null {
    if (caller.role !== UserRole.ADMIN && caller.role !== UserRole.SUPER_ADMIN)
      throw new ForbiddenException('Only admins can assign user positions');
    if (position === undefined || position === null) return null;
    if (!POSITIONS.includes(position as UserPosition))
      throw new BadRequestException(
        `position must be one of: ${POSITIONS.join(', ')}`,
      );
    return position as UserPosition;
  }

  async remove(id: string, caller: User): Promise<void> {
    if (id === caller.id)
      throw new ForbiddenException('You cannot delete your own account');
    const target = await this.findOne(id);
    if (target.role === UserRole.SUPER_ADMIN && caller.role !== UserRole.SUPER_ADMIN)
      throw new ForbiddenException('Only a super admin can delete a super admin');
    if (caller.role === UserRole.ADMIN && target.role === UserRole.ADMIN)
      throw new ForbiddenException('Admins cannot delete another admin account');
    if (caller.role === UserRole.SUPERVISOR) {
      if (target.role !== UserRole.USER)
        throw new ForbiddenException('Supervisors can only delete user accounts');
      const mine = await this.assignedStoreIds(caller.id);
      if (!target.assignments.some((a) => mine.includes(a.storeId)))
        throw new ForbiddenException('This user is not assigned to one of your stores');
    }
    const result = await this.users.delete({ id });
    if (!result.affected) throw new NotFoundException(`User ${id} not found`);
  }
}
