import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role, UserStatus } from './user.schema.js';
import { UsersService } from './users.service.js';
import { CreateDepartmentDto, UpdateDepartmentDto } from './department.dto.js';
import { Department, DepartmentDocument, DepartmentStatus } from './department.schema.js';

@Injectable()
export class DepartmentsService {
  constructor(@InjectModel(Department.name) private readonly departments: Model<DepartmentDocument>, private readonly users: UsersService) {}
  list() { return this.departments.find().sort({ status: 1, name: 1 }).exec(); }
  findById(id: string) { return this.departments.findById(id).exec(); }
  async create(input: CreateDepartmentDto) {
    await this.assertManager(input.managerId);
    let department: DepartmentDocument | null = null;
    try {
      department = await this.departments.create({ name: input.name.trim(), code: input.code.toUpperCase(), managerId: input.managerId ?? null });
      if (input.managerId) {
        const manager = await this.users.assignDepartment(input.managerId, department.id);
        if (!manager) throw new BadRequestException('managerId must reference an active manager');
      }
      return department;
    }
    catch (error) {
      if (department) await this.departments.deleteOne({ _id: department._id }).exec();
      if ((error as { code?: number }).code === 11000) throw new ConflictException('Department name or code already exists');
      throw error;
    }
  }
  async update(id: string, input: UpdateDepartmentDto) {
    await this.assertManager(input.managerId, id);
    const before = await this.departments.findById(id).exec();
    if (!before) return null;
    const update: Record<string, unknown> = {};
    if (input.name !== undefined) update.name = input.name.trim();
    if (input.code !== undefined) update.code = input.code.toUpperCase();
    if (input.managerId !== undefined) update.managerId = input.managerId;
    try {
      const department = await this.departments.findByIdAndUpdate(id, { $set: update }, { returnDocument: 'after', runValidators: true }).exec();
      if (department && input.managerId !== undefined) {
        if (input.managerId) {
          const manager = await this.users.assignDepartment(input.managerId, department.id);
          if (!manager) throw new BadRequestException('managerId must reference an active manager');
        }
        const previousManagerId = before.managerId?.toString();
        if (previousManagerId && previousManagerId !== input.managerId) {
          await this.users.unassignDepartment(previousManagerId, department.id);
        }
      }
      return department;
    }
    catch (error) {
      await this.departments.findByIdAndUpdate(id, {
        $set: { name: before.name, code: before.code, managerId: before.managerId },
      }, { runValidators: true }).exec();
      if ((error as { code?: number }).code === 11000) throw new ConflictException('Department name or code already exists');
      throw error;
    }
  }
  async archive(id: string) {
    const department = await this.departments.findByIdAndUpdate(id, { $set: { status: DepartmentStatus.ARCHIVED } }, { returnDocument: 'after' }).exec();
    if (department?.managerId) await this.users.unassignDepartment(department.managerId.toString(), department.id);
    return department;
  }
  private async assertManager(id?: string | null, departmentId?: string) {
    if (!id) return;
    const user = await this.users.findById(id);
    if (!user || user.role !== Role.MANAGER || user.status !== UserStatus.ACTIVE) throw new BadRequestException('managerId must reference an active manager');
    const existingAssignment = await this.departments.findOne({ managerId: id, status: DepartmentStatus.ACTIVE, ...(departmentId ? { _id: { $ne: departmentId } } : {}) }).exec();
    if (existingAssignment) throw new ConflictException('This manager is already assigned to another active department');
  }
}
