import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import argon2 from 'argon2';
import type { AdminUserQueryDto, CreateAdminUserDto, UpdateAdminUserDto } from './admin-user.dto.js';
import { Role, User, UserDocument, UserStatus } from './user.schema.js';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly users: Model<UserDocument>) {}

  async createSelfRegistered(input: { name: string; email: string; passwordHash: string }) {
    try {
      return await this.users.create({
        ...input,
        email: input.email.toLowerCase(),
        role: Role.EMPLOYEE,
        status: UserStatus.ACTIVE,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Unable to create account with the supplied details');
      }
      throw error;
    }
  }

  findByEmailWithPassword(email: string) {
    return this.users.findOne({ email: email.toLowerCase() }).select('+passwordHash').exec();
  }

  findActiveById(id: string) {
    return this.users.findOne({ _id: id, status: UserStatus.ACTIVE }).exec();
  }

  findById(id: string) { return this.users.findById(id).exec(); }

  async list(query: AdminUserQueryDto) {
    const filter: Record<string, unknown> = {};
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.search) filter.$or = [
      { name: { $regex: escapeRegex(query.search), $options: 'i' } },
      { email: { $regex: escapeRegex(query.search), $options: 'i' } },
    ];
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.users.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).exec(),
      this.users.countDocuments(filter),
    ]);
    return { items, page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) };
  }

  async createManaged(input: CreateAdminUserDto) {
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
    try {
      return await this.users.create({ name: input.name.trim(), email: input.email.toLowerCase(), passwordHash, role: input.role, departmentId: input.departmentId ?? null, status: UserStatus.ACTIVE });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException('Unable to create user with the supplied details');
      throw error;
    }
  }

  updateManaged(id: string, input: UpdateAdminUserDto) {
    return this.users.findByIdAndUpdate(id, { $set: input }, { returnDocument: 'after', runValidators: true }).exec();
  }

  disable(id: string) {
    return this.users.findByIdAndUpdate(id, { $set: { status: UserStatus.DISABLED } }, { returnDocument: 'after' }).exec();
  }

  assignDepartment(id: string, departmentId: string) {
    return this.users.findOneAndUpdate(
      { _id: id, role: Role.MANAGER, status: UserStatus.ACTIVE },
      { $set: { departmentId } },
      { returnDocument: 'after', runValidators: true },
    ).exec();
  }

  unassignDepartment(id: string, departmentId: string) {
    return this.users.findOneAndUpdate(
      { _id: id, departmentId },
      { $set: { departmentId: null } },
      { returnDocument: 'after', runValidators: true },
    ).exec();
  }
}

function escapeRegex(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
