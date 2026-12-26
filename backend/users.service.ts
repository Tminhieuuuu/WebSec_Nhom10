import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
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
}
